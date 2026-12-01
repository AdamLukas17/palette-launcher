package com.droid.gbooklauncher

import com.droid.gbooklauncher.backup.PaletteBackupBundle
import com.droid.gbooklauncher.security.PrivacySettings
import com.droid.gbooklauncher.security.SecurityGuardrails
import com.droid.gbooklauncher.ui.theme.PaletteThemeConfig
import com.droid.gbooklauncher.ui.theme.ThemePreset
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SecurityAndBackupTest {

    @Test
    fun outboundUrlGuardrailsBlockOfflineHttpSsrfAndDisallowedDomains() {
        val defaults = PrivacySettings()

        // Allowed HTTPS domain
        assertNull(
            SecurityGuardrails.validateOutboundUrl(
                "https://api.github.com/search/repositories?q=kotlin",
                defaults,
                allowedDomains = listOf("api.github.com")
            )
        )

        // Disallowed domain
        assertNotNull(
            SecurityGuardrails.validateOutboundUrl(
                "https://evil.example.com/steal",
                defaults,
                allowedDomains = listOf("api.github.com")
            )
        )

        // Cleartext HTTP blocked by default
        assertNotNull(
            SecurityGuardrails.validateOutboundUrl("http://api.github.com/test", defaults)
        )

        // SSRF to localhost & private LAN blocked even when HTTPS
        assertNotNull(SecurityGuardrails.validateOutboundUrl("https://127.0.0.1/admin", defaults))
        assertNotNull(SecurityGuardrails.validateOutboundUrl("https://localhost:8080/api", defaults))
        assertNotNull(SecurityGuardrails.validateOutboundUrl("https://192.168.1.1/router", defaults))
        assertNotNull(SecurityGuardrails.validateOutboundUrl("https://10.0.0.5/internal", defaults))
        assertNotNull(SecurityGuardrails.validateOutboundUrl("https://169.254.169.254/latest", defaults))

        // Offline Privacy Mode blocks everything
        val offline = defaults.copy(offlinePrivacyMode = true)
        assertNotNull(SecurityGuardrails.validateOutboundUrl("https://api.github.com/repos", offline))
    }

    @Test
    fun sensitiveFilenameFilterCatchesKeysAndEnvFiles() {
        assertTrue(SecurityGuardrails.isSensitiveFileName(".env"))
        assertTrue(SecurityGuardrails.isSensitiveFileName(".env.production"))
        assertTrue(SecurityGuardrails.isSensitiveFileName("credentials.json"))
        assertTrue(SecurityGuardrails.isSensitiveFileName("id_rsa"))
        assertTrue(SecurityGuardrails.isSensitiveFileName("release.jks"))
        assertTrue(SecurityGuardrails.isSensitiveFileName("server.pem"))
        assertTrue(SecurityGuardrails.isSensitiveFileName("vault.kdbx"))

        assertFalse(SecurityGuardrails.isSensitiveFileName("README.md"))
        assertFalse(SecurityGuardrails.isSensitiveFileName("meeting-notes.txt"))
        assertFalse(SecurityGuardrails.isSensitiveFileName("Screenshot_2026.png"))
    }

    @Test
    fun portableBackupBundleRoundTripsThemePrivacyAndPluginData() {
        val bundle = PaletteBackupBundle(
            exportedAtIso = "2026-12-01T12:00:00Z",
            themeConfig = PaletteThemeConfig.forPreset(ThemePreset.AURORA_FROST),
            privacySettings = PrivacySettings(
                offlinePrivacyMode = true,
                blockScreenCapture = true
            ),
            favoritePluginIds = listOf("habit-tracker", "quick-notes"),
            customQuickKeys = mapOf("color-picker" to "C", "pixel-ruler" to "R"),
            customAliases = mapOf("color-picker" to "c", "pixel-ruler" to "r"),
            pluginData = mapOf(
                "quick-notes" to mapOf("quick_notes_v1" to "[{\"id\":\"1\",\"text\":\"hello\"}]"),
                "habit-tracker" to mapOf("habits_v1" to "[]")
            )
        )

        val encoded = Json.encodeToString(bundle)
        val decoded = Json.decodeFromString<PaletteBackupBundle>(encoded)
        assertEquals(bundle, decoded)
    }

    @Test
    fun blocksUnsafeExternalUrlSchemesAndRestrictedIntents() {
        // Safe URL schemes
        assertTrue(SecurityGuardrails.isSafeExternalUrl("https://github.com/example/repo"))
        assertTrue(SecurityGuardrails.isSafeExternalUrl("http://localhost:3000"))
        assertTrue(SecurityGuardrails.isSafeExternalUrl("mailto:user@example.com"))
        assertTrue(SecurityGuardrails.isSafeExternalUrl("https://example.com", webOnly = true))
        assertFalse(SecurityGuardrails.isSafeExternalUrl("mailto:user@example.com", webOnly = true))

        // Dangerous URL schemes blocked
        assertFalse(SecurityGuardrails.isSafeExternalUrl("file:///data/data/com.droid.gbooklauncher/shared_prefs/secret.xml"))
        assertFalse(SecurityGuardrails.isSafeExternalUrl("intent://scan/#Intent;scheme=zxing;end"))
        assertFalse(SecurityGuardrails.isSafeExternalUrl("content://com.android.contacts/data"))
        assertFalse(SecurityGuardrails.isSafeExternalUrl("javascript:alert(1)"))

        // Safe intents
        assertTrue(SecurityGuardrails.isSafeIntent("android.settings.WIFI_SETTINGS"))
        assertTrue(SecurityGuardrails.isSafeIntent("android.intent.action.SET_TIMER"))
        assertTrue(SecurityGuardrails.isSafeIntent("android.intent.action.SEND"))
        assertTrue(SecurityGuardrails.isSafeIntent("com.droid.gbooklauncher.action.PICK_SCREEN_COLOR"))

        // Destructive / privileged intents blocked
        assertFalse(SecurityGuardrails.isSafeIntent("android.intent.action.DELETE"))
        assertFalse(SecurityGuardrails.isSafeIntent("android.intent.action.UNINSTALL_PACKAGE"))
        assertFalse(SecurityGuardrails.isSafeIntent("android.intent.action.INSTALL_PACKAGE"))
        assertFalse(SecurityGuardrails.isSafeIntent("android.intent.action.CALL"))
        assertFalse(SecurityGuardrails.isSafeIntent("android.intent.action.VIEW", "file:///etc/passwd"))
        assertFalse(SecurityGuardrails.isSafeIntent("android.intent.action.VIEW", "intent://evil"))
    }
}
