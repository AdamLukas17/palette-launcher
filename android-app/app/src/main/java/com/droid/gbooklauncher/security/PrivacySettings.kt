package com.droid.gbooklauncher.security

import android.content.Context
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.net.InetAddress
import java.net.URI
import java.util.Locale

@Serializable
data class PrivacySettings(
    val offlinePrivacyMode: Boolean = false,
    val blockScreenCapture: Boolean = false,
    val skipSensitiveFilePreviews: Boolean = true,
    val enforceHttpsOnly: Boolean = true
)

interface PrivacyStore {
    val settings: StateFlow<PrivacySettings>
    fun update(transform: (PrivacySettings) -> PrivacySettings)
    fun replace(newSettings: PrivacySettings)
}

class InMemoryPrivacyStore(
    initial: PrivacySettings = PrivacySettings()
) : PrivacyStore {
    private val _settings = MutableStateFlow(initial)
    override val settings: StateFlow<PrivacySettings> = _settings.asStateFlow()

    override fun update(transform: (PrivacySettings) -> PrivacySettings) {
        _settings.value = transform(_settings.value)
    }

    override fun replace(newSettings: PrivacySettings) {
        _settings.value = newSettings
    }
}

class AndroidPrivacyRepository(
    context: Context
) : PrivacyStore {
    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
        coerceInputValues = true
    }

    private val _settings = MutableStateFlow(loadSaved())
    override val settings: StateFlow<PrivacySettings> = _settings.asStateFlow()

    override fun update(transform: (PrivacySettings) -> PrivacySettings) {
        val next = transform(_settings.value)
        _settings.value = next
        persist(next)
    }

    override fun replace(newSettings: PrivacySettings) {
        _settings.value = newSettings
        persist(newSettings)
    }

    private fun loadSaved(): PrivacySettings {
        val raw = prefs.getString(KEY_JSON, null) ?: return PrivacySettings()
        return try {
            json.decodeFromString<PrivacySettings>(raw)
        } catch (_: Exception) {
            PrivacySettings()
        }
    }

    private fun persist(value: PrivacySettings) {
        try {
            prefs.edit().putString(KEY_JSON, json.encodeToString(value)).apply()
        } catch (_: Exception) {
            // Ignore serialization errors
        }
    }

    companion object {
        private const val PREFS_NAME = "palette_privacy_prefs"
        private const val KEY_JSON = "privacy_settings_v1"
    }
}

/**
 * Pure-Kotlin security guardrails for plugin network requests and local file previews.
 */
object SecurityGuardrails {

    private val sensitiveNameTokens = listOf(
        ".env", "secret", "credential", "password", "passwd", "token", "private_key",
        "id_rsa", "id_ed25519", "id_ecdsa", "keystore", "api_key", "apikey", "master.key"
    )

    private val sensitiveExtensions = setOf(
        "pem", "key", "jks", "p12", "pfx", "kdbx", "gpg", "asc", "ppk"
    )

    private val safeIntentActions = setOf(
        "android.intent.action.SEND",
        "android.intent.action.INSERT",
        "android.intent.action.SET_TIMER",
        "android.intent.action.SET_ALARM",
        "android.intent.action.POWER_USAGE_SUMMARY",
        "android.intent.action.DIAL",
        "android.intent.action.VIEW",
        "android.provider.MediaStore.RECORD_SOUND"
    )

    private val safeWebSchemes = setOf("https", "http")
    private val safeExternalSchemes = setOf("https", "http", "mailto", "tel", "geo")

    /**
     * Validates an external URL before dispatching `Intent.ACTION_VIEW`, blocking
     * dangerous schemes (`file://`, `content://`, `intent://`, `javascript:`).
     */
    fun isSafeExternalUrl(rawUrl: String, webOnly: Boolean = false): Boolean {
        val trimmed = rawUrl.trim()
        if (trimmed.isEmpty()) return false
        return try {
            val scheme = URI(trimmed).scheme?.lowercase(Locale.US) ?: return false
            if (webOnly) scheme in safeWebSchemes else scheme in safeExternalSchemes
        } catch (_: Exception) {
            false
        }
    }

    /**
     * Allowlists safe Android intent actions that extensions may request, preventing
     * untrusted third-party extensions from invoking destructive or privileged intents.
     */
    fun isSafeIntent(action: String, dataUri: String? = null): Boolean {
        val cleanAction = action.trim()
        val actionAllowed = cleanAction.startsWith("android.settings.") ||
            cleanAction.startsWith("com.droid.gbooklauncher.") ||
            cleanAction in safeIntentActions
        if (!actionAllowed) return false

        if (!dataUri.isNullOrBlank()) {
            val lower = dataUri.trim().lowercase(Locale.US)
            if (lower.startsWith("file:") || lower.startsWith("intent:") || lower.startsWith("javascript:")) {
                return false
            }
            if (cleanAction == "android.intent.action.VIEW" && !isSafeExternalUrl(dataUri)) {
                return false
            }
        }
        return true
    }

    fun isSensitiveFileName(fileName: String): Boolean {
        val lower = fileName.lowercase(Locale.US)
        val ext = lower.substringAfterLast('.', "")
        if (ext in sensitiveExtensions) return true
        return sensitiveNameTokens.any { token -> lower.contains(token) }
    }

    /**
     * Validates an outbound plugin URL against:
     *  - Global Offline Privacy Mode
     *  - HTTPS-only policy
     *  - SSRF protection (blocks localhost, loopback, link-local, and RFC1918 private networks)
     *  - Optional per-plugin `allowedDomains` allowlist
     *
     * Returns `null` if allowed, or an error reason string if blocked.
     */
    fun validateOutboundUrl(
        rawUrl: String,
        privacySettings: PrivacySettings,
        allowedDomains: List<String> = emptyList()
    ): String? {
        if (privacySettings.offlinePrivacyMode) {
            return "Blocked by Offline Privacy Mode (enable network in Palette Settings)"
        }

        val uri = try {
            URI(rawUrl.trim())
        } catch (_: Exception) {
            return "Malformed URL"
        }

        val scheme = uri.scheme?.lowercase(Locale.US).orEmpty()
        if (privacySettings.enforceHttpsOnly && scheme != "https") {
            return "Only HTTPS requests are permitted by privacy policy"
        }
        if (scheme != "https" && scheme != "http") {
            return "Unsupported URL scheme: $scheme"
        }

        val host = uri.host?.lowercase(Locale.US)?.trimEnd('.') ?: return "URL missing host"

        if (isPrivateOrLocalHost(host)) {
            return "Blocked request to local/private network host: $host"
        }

        if (allowedDomains.isNotEmpty()) {
            val permitted = allowedDomains.any { domain ->
                val clean = domain.lowercase(Locale.US).trim().trimEnd('.')
                host == clean || host.endsWith(".$clean")
            }
            if (!permitted) {
                return "Host '$host' is not in plugin's allowedDomains allowlist"
            }
        }

        return null
    }

    internal fun isPrivateOrLocalHost(host: String): Boolean {
        val h = host.lowercase(Locale.US).removeSurrounding("[", "]")
        if (h == "localhost" || h.endsWith(".localhost") || h.endsWith(".local")) {
            return true
        }
        // Check literal IPv4 / IPv6 addresses without triggering DNS on hostnames
        val isIpLiteral = h.all { it.isDigit() || it == '.' } || h.contains(':')
        if (!isIpLiteral) return false

        return try {
            val addr = InetAddress.getByName(h)
            addr.isLoopbackAddress ||
                addr.isSiteLocalAddress ||
                addr.isLinkLocalAddress ||
                addr.isAnyLocalAddress ||
                addr.isMulticastAddress ||
                isUniqueLocalIpv6(addr.address)
        } catch (_: Exception) {
            true
        }
    }

    private fun isUniqueLocalIpv6(bytes: ByteArray): Boolean {
        if (bytes.size != 16) return false
        val first = bytes[0].toInt() and 0xFF
        return (first and 0xFE) == 0xFC
    }
}
