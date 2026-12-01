package com.droid.gbooklauncher.backup

import android.content.Context
import com.droid.gbooklauncher.plugin.PluginRegistry
import com.droid.gbooklauncher.plugin.QuickJsPluginHost
import com.droid.gbooklauncher.security.PrivacySettings
import com.droid.gbooklauncher.security.PrivacyStore
import com.droid.gbooklauncher.security.SecureCrypto
import com.droid.gbooklauncher.ui.theme.PaletteThemeConfig
import com.droid.gbooklauncher.ui.theme.ThemeStore
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

@Serializable
data class PaletteBackupBundle(
    val schemaVersion: Int = CURRENT_SCHEMA_VERSION,
    val exportedAtIso: String,
    val appVersion: String = "2.0.7",
    val themeConfig: PaletteThemeConfig,
    val privacySettings: PrivacySettings,
    val favoritePluginIds: List<String> = emptyList(),
    val customQuickKeys: Map<String, String> = emptyMap(),
    val customAliases: Map<String, String> = emptyMap(),
    val pluginData: Map<String, Map<String, String>> = emptyMap()
) {
    companion object {
        const val CURRENT_SCHEMA_VERSION = 1
    }
}

data class BackupImportSummary(
    val restoredPluginCount: Int,
    val exportedAtIso: String
)

/**
 * Exports and imports portable `.palette.json` migration bundles containing:
 *  - Complete Theme & Appearance configuration (presets, blur, glass opacity, corners, density, behavior)
 *  - Privacy & Security settings
 *  - Persistent user extension data (notes, tasks, bookmarks, snippets, habits, workspaces, contacts, etc.)
 *
 * By design, ephemeral clipboard history (`clipboard-history`) and secret password tokens
 * (GitHub PAT, Gemini API key) are EXCLUDED from portable backups so backup files stay safe to sync.
 */
class PaletteBackupManager(
    private val context: Context,
    private val themeStore: ThemeStore,
    private val privacyStore: PrivacyStore,
    private val pluginRegistry: PluginRegistry
) {

    private val json = Json {
        prettyPrint = true
        ignoreUnknownKeys = true
        encodeDefaults = true
        coerceInputValues = true
    }

    private val excludedPluginIds = setOf("clipboard-history")

    fun exportToJson(): String {
        val pluginData = linkedMapOf<String, Map<String, String>>()
        for (plugin in pluginRegistry.loadedPlugins) {
            val id = plugin.manifest.id
            if (id in excludedPluginIds) continue
            val prefs = context.getSharedPreferences(
                QuickJsPluginHost.storagePrefsName(id),
                Context.MODE_PRIVATE
            )
            val entries = linkedMapOf<String, String>()
            for ((k, v) in prefs.all) {
                if (v is String && v.isNotEmpty()) {
                    entries[k] = SecureCrypto.decrypt(v)
                }
            }
            if (entries.isNotEmpty()) {
                pluginData[id] = entries
            }
        }

        val isoFormatter = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US).apply {
            timeZone = TimeZone.getTimeZone("UTC")
        }

        val bundle = PaletteBackupBundle(
            schemaVersion = PaletteBackupBundle.CURRENT_SCHEMA_VERSION,
            exportedAtIso = isoFormatter.format(Date()),
            themeConfig = themeStore.themeConfig.value,
            privacySettings = privacyStore.settings.value,
            favoritePluginIds = pluginRegistry.getFavoritePluginIds().sorted(),
            customQuickKeys = pluginRegistry.getCustomQuickKeys(),
            customAliases = pluginRegistry.getCustomAliases(),
            pluginData = pluginData
        )
        return json.encodeToString(bundle)
    }

    fun importFromJson(rawJson: String): BackupImportSummary {
        val bundle = json.decodeFromString<PaletteBackupBundle>(rawJson)
        themeStore.update { bundle.themeConfig.clamped() }
        privacyStore.replace(bundle.privacySettings)
        pluginRegistry.setFavoritePluginIds(bundle.favoritePluginIds.toSet())
        pluginRegistry.setCustomQuickKeys(bundle.customQuickKeys)
        pluginRegistry.setCustomAliases(bundle.customAliases)

        var restoredPlugins = 0
        for ((pluginId, entries) in bundle.pluginData) {
            if (pluginId in excludedPluginIds || entries.isEmpty()) continue
            val prefs = context.getSharedPreferences(
                QuickJsPluginHost.storagePrefsName(pluginId),
                Context.MODE_PRIVATE
            )
            val shouldEncrypt = pluginId in QuickJsPluginHost.SENSITIVE_STORAGE_PLUGINS
            val editor = prefs.edit()
            for ((k, v) in entries) {
                editor.putString(k, if (shouldEncrypt) SecureCrypto.encrypt(v) else v)
            }
            editor.apply()
            restoredPlugins++
        }

        return BackupImportSummary(
            restoredPluginCount = restoredPlugins,
            exportedAtIso = bundle.exportedAtIso
        )
    }

    fun exportThemeOnlyJson(): String {
        return json.encodeToString(themeStore.themeConfig.value)
    }

    fun suggestedBackupFileName(): String {
        val dateStr = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
        return "palette-backup-$dateStr.palette.json"
    }
}
