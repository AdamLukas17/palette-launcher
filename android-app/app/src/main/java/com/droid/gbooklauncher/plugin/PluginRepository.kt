package com.droid.gbooklauncher.plugin

import android.content.Context
import android.net.Uri
import androidx.documentfile.provider.DocumentFile
import com.droid.gbooklauncher.security.SecureCrypto
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import java.io.File

interface PluginRegistry {
    val loadedPlugins: List<LoadedPlugin>
    val extensionsFolderLabel: String
    suspend fun reloadPlugins(): PluginReloadSummary
    fun findByKeyword(keyword: String): LoadedPlugin?
    fun findById(pluginId: String): LoadedPlugin?
    fun getPreferences(pluginId: String): Map<String, String>
    fun setPreference(pluginId: String, key: String, value: String)
    fun getFavoritePluginIds(): Set<String> = emptySet()
    fun toggleFavoritePlugin(pluginId: String): Set<String> = emptySet()
    fun setFavoritePluginIds(ids: Set<String>) = Unit
    fun getCustomQuickKeys(): Map<String, String> = emptyMap()
    fun setCustomQuickKey(pluginId: String, letter: String?): Map<String, String> = emptyMap()
    fun setCustomQuickKeys(map: Map<String, String>) = Unit
    fun getCustomAliases(): Map<String, String> = emptyMap()
    fun setCustomAlias(pluginId: String, alias: String?): Map<String, String> = emptyMap()
    fun setCustomAliases(map: Map<String, String>) = Unit
    fun findByQuickKey(letter: String): LoadedPlugin? = null
    suspend fun setCustomExtensionsTreeUri(uriString: String?): PluginReloadSummary
}

class AndroidPluginRepository(
    private val context: Context
) : PluginRegistry {

    private val configPrefs = context.getSharedPreferences(PREFS_CONFIG, Context.MODE_PRIVATE)
    private val pluginPrefs = context.getSharedPreferences(PREFS_PLUGIN_VALUES, Context.MODE_PRIVATE)

    @Volatile
    private var _loadedPlugins: List<LoadedPlugin> = emptyList()

    @Volatile
    private var pluginsByKeyword: Map<String, LoadedPlugin> = emptyMap()

    @Volatile
    private var pluginsById: Map<String, LoadedPlugin> = emptyMap()

    @Volatile
    private var pluginsByAlias: Map<String, LoadedPlugin> = emptyMap()

    @Volatile
    private var pluginsByQuickKey: Map<String, LoadedPlugin> = emptyMap()

    override val loadedPlugins: List<LoadedPlugin>
        get() = _loadedPlugins

    override val extensionsFolderLabel: String
        get() {
            val customUri = configPrefs.getString(KEY_CUSTOM_TREE_URI, null)
            return if (!customUri.isNullOrBlank()) {
                Uri.parse(customUri).lastPathSegment ?: customUri
            } else {
                defaultExtensionsDir().absolutePath
            }
        }

    private fun defaultExtensionsDir(): File {
        return File(context.filesDir, "extensions").apply { mkdirs() }
    }

    /**
     * Auto-extracts bundled reference plugins (`github-search` and `quick-notes`)
     * from APK assets on first launch (or if missing) so they work immediately.
     */
    private fun ensureBundledPluginsExtracted() {
        val targetRoot = defaultExtensionsDir()
        val assetManager = context.assets
        val bundledFolders = try {
            assetManager.list("extensions")?.toList().orEmpty()
        } catch (_: Exception) {
            emptyList()
        }

        val extractedVersion = configPrefs.getInt(KEY_BUNDLED_VERSION, 0)
        val forceRefresh = extractedVersion < CURRENT_BUNDLED_VERSION

        for (folder in bundledFolders) {
            val destDir = File(targetRoot, folder).apply { mkdirs() }
            val manifestFile = File(destDir, "manifest.json")
            val indexFile = File(destDir, "index.js")
            if (forceRefresh || !manifestFile.exists() || !indexFile.exists()) {
                copyAssetFile("extensions/$folder/manifest.json", manifestFile)
                copyAssetFile("extensions/$folder/index.js", indexFile)
            }
        }

        if (forceRefresh) {
            configPrefs.edit().putInt(KEY_BUNDLED_VERSION, CURRENT_BUNDLED_VERSION).apply()
        }
    }

    private fun copyAssetFile(assetPath: String, dest: File) {
        try {
            context.assets.open(assetPath).use { input ->
                dest.outputStream().use { output ->
                    input.copyTo(output)
                }
            }
        } catch (_: Exception) {
            // Skip missing optional files
        }
    }

    override suspend fun reloadPlugins(): PluginReloadSummary = withContext(Dispatchers.IO) {
        val startNanos = System.nanoTime()
        ensureBundledPluginsExtracted()

        val customUriStr = configPrefs.getString(KEY_CUSTOM_TREE_URI, null)
        val loaded = mutableListOf<LoadedPlugin>()
        val sourceDesc: String

        if (!customUriStr.isNullOrBlank()) {
            sourceDesc = extensionsFolderLabel
            val safPlugins = loadFromSafTree(Uri.parse(customUriStr))
            loaded.addAll(safPlugins)
            // Also include bundled defaults if the custom folder doesn't override them
            val existingIds = loaded.mapTo(mutableSetOf()) { it.manifest.id }
            loadFromDirectory(defaultExtensionsDir())
                .filter { it.manifest.id !in existingIds }
                .forEach { loaded.add(it) }
        } else {
            val dir = defaultExtensionsDir()
            sourceDesc = dir.absolutePath
            loaded.addAll(loadFromDirectory(dir))
        }

        val sorted = loaded.sortedBy { it.manifest.name.lowercase() }
        _loadedPlugins = sorted
        pluginsByKeyword = sorted.associateBy { it.manifest.keyword.lowercase() }
        pluginsById = sorted.associateBy { it.manifest.id }
        rebuildShortcutIndices()
        val elapsedMs = ((System.nanoTime() - startNanos) / 1_000_000L).coerceAtLeast(1L)

        PluginReloadSummary(
            plugins = sorted,
            elapsedMs = elapsedMs,
            sourceDescription = sourceDesc
        )
    }

    private fun loadFromDirectory(root: File): List<LoadedPlugin> {
        val subdirs = root.listFiles()?.filter { it.isDirectory } ?: return emptyList()
        val result = mutableListOf<LoadedPlugin>()
        for (dir in subdirs) {
            val manifestFile = File(dir, "manifest.json")
            val scriptFile = File(dir, "index.js")
            if (!manifestFile.isFile || !scriptFile.isFile) continue
            try {
                val manifest = PluginJson.decodeFromString<PluginManifest>(manifestFile.readText())
                val code = scriptFile.readText()
                result.add(
                    LoadedPlugin(
                        manifest = manifest,
                        scriptCode = code,
                        sourceLabel = dir.name
                    )
                )
            } catch (_: Exception) {
                // Ignore malformed plugin directories so healthy plugins keep loading
            }
        }
        return result
    }

    private fun loadFromSafTree(treeUri: Uri): List<LoadedPlugin> {
        val rootDoc = DocumentFile.fromTreeUri(context, treeUri) ?: return emptyList()
        val result = mutableListOf<LoadedPlugin>()

        // Support selecting either an extensions/ parent directory or a single plugin directory
        val candidates = if (rootDoc.findFile("manifest.json") != null) {
            listOf(rootDoc)
        } else {
            rootDoc.listFiles().filter { it.isDirectory }
        }

        for (dir in candidates) {
            val manifestDoc = dir.findFile("manifest.json") ?: continue
            val scriptDoc = dir.findFile("index.js") ?: continue
            try {
                val manifestText = readDocumentText(manifestDoc.uri) ?: continue
                val scriptText = readDocumentText(scriptDoc.uri) ?: continue
                val manifest = PluginJson.decodeFromString<PluginManifest>(manifestText)
                result.add(
                    LoadedPlugin(
                        manifest = manifest,
                        scriptCode = scriptText,
                        sourceLabel = dir.name ?: manifest.id
                    )
                )
            } catch (_: Exception) {
                // Skip invalid plugin folders
            }
        }
        return result
    }

    private fun readDocumentText(uri: Uri): String? {
        return context.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
    }

    override fun findByKeyword(keyword: String): LoadedPlugin? {
        val target = keyword.trim().lowercase()
        if (target.isEmpty()) return null
        return pluginsByAlias[target] ?: pluginsByKeyword[target]
    }

    override fun findById(pluginId: String): LoadedPlugin? {
        return pluginsById[pluginId]
    }

    override fun findByQuickKey(letter: String): LoadedPlugin? {
        val norm = normalizeQuickKey(letter) ?: return null
        return pluginsByQuickKey[norm]
    }

    override fun getPreferences(pluginId: String): Map<String, String> {
        val prefix = "$pluginId:"
        val map = mutableMapOf<String, String>()
        for ((k, v) in pluginPrefs.all) {
            if (k.startsWith(prefix) && v is String && v.isNotEmpty()) {
                val decrypted = SecureCrypto.decrypt(v)
                if (decrypted.isNotEmpty()) {
                    map[k.removePrefix(prefix)] = decrypted
                }
            }
        }
        return map
    }

    override fun setPreference(pluginId: String, key: String, value: String) {
        val fullKey = "$pluginId:$key"
        if (value.isEmpty()) {
            pluginPrefs.edit().remove(fullKey).apply()
        } else {
            pluginPrefs.edit().putString(fullKey, SecureCrypto.encrypt(value)).apply()
        }
    }

    override fun getFavoritePluginIds(): Set<String> {
        return configPrefs.getStringSet(KEY_FAVORITE_PLUGINS, emptySet())?.toSet() ?: emptySet()
    }

    override fun toggleFavoritePlugin(pluginId: String): Set<String> {
        val current = getFavoritePluginIds().toMutableSet()
        if (!current.add(pluginId)) {
            current.remove(pluginId)
        }
        configPrefs.edit().putStringSet(KEY_FAVORITE_PLUGINS, current).apply()
        return current
    }

    override fun setFavoritePluginIds(ids: Set<String>) {
        configPrefs.edit().putStringSet(KEY_FAVORITE_PLUGINS, ids.toSet()).apply()
    }

    override fun getCustomQuickKeys(): Map<String, String> {
        val raw = configPrefs.getString(KEY_CUSTOM_QUICK_KEYS, null) ?: return emptyMap()
        return try {
            PluginJson.decodeFromString<Map<String, String>>(raw)
        } catch (_: Exception) {
            emptyMap()
        }
    }

    override fun setCustomQuickKey(pluginId: String, letter: String?): Map<String, String> {
        val current = getCustomQuickKeys().toMutableMap()
        val norm = normalizeQuickKey(letter)
        if (norm == null) {
            current.remove(pluginId)
        } else {
            // Ensure 1-to-1 binding: clear any prior extension using this letter
            current.entries.removeAll { it.value == norm && it.key != pluginId }
            current[pluginId] = norm
        }
        persistMap(KEY_CUSTOM_QUICK_KEYS, current)
        rebuildShortcutIndices()
        return current
    }

    override fun setCustomQuickKeys(map: Map<String, String>) {
        val cleaned = linkedMapOf<String, String>()
        val used = mutableSetOf<String>()
        for ((id, letter) in map) {
            val norm = normalizeQuickKey(letter) ?: continue
            if (used.add(norm)) cleaned[id] = norm
        }
        persistMap(KEY_CUSTOM_QUICK_KEYS, cleaned)
        rebuildShortcutIndices()
    }

    override fun getCustomAliases(): Map<String, String> {
        val raw = configPrefs.getString(KEY_CUSTOM_ALIASES, null) ?: return emptyMap()
        return try {
            PluginJson.decodeFromString<Map<String, String>>(raw)
        } catch (_: Exception) {
            emptyMap()
        }
    }

    override fun setCustomAlias(pluginId: String, alias: String?): Map<String, String> {
        val current = getCustomAliases().toMutableMap()
        val norm = normalizeAlias(alias)
        if (norm == null) {
            current.remove(pluginId)
        } else {
            current.entries.removeAll { it.value == norm && it.key != pluginId }
            current[pluginId] = norm
        }
        persistMap(KEY_CUSTOM_ALIASES, current)
        rebuildShortcutIndices()
        return current
    }

    override fun setCustomAliases(map: Map<String, String>) {
        val cleaned = linkedMapOf<String, String>()
        val used = mutableSetOf<String>()
        for ((id, alias) in map) {
            val norm = normalizeAlias(alias) ?: continue
            if (used.add(norm)) cleaned[id] = norm
        }
        persistMap(KEY_CUSTOM_ALIASES, cleaned)
        rebuildShortcutIndices()
    }

    private fun persistMap(key: String, map: Map<String, String>) {
        val encoded = PluginJson.encodeToString(map)
        configPrefs.edit().putString(key, encoded).apply()
    }

    private fun rebuildShortcutIndices() {
        val byId = pluginsById
        val aliasMap = mutableMapOf<String, LoadedPlugin>()
        for ((id, alias) in getCustomAliases()) {
            val plugin = byId[id] ?: continue
            aliasMap[alias.lowercase()] = plugin
        }
        pluginsByAlias = aliasMap

        val qkMap = mutableMapOf<String, LoadedPlugin>()
        for ((id, letter) in getCustomQuickKeys()) {
            val plugin = byId[id] ?: continue
            qkMap[letter.uppercase()] = plugin
        }
        pluginsByQuickKey = qkMap
    }

    private fun normalizeQuickKey(raw: String?): String? {
        val ch = raw?.trim()?.uppercase()?.firstOrNull { it in 'A'..'Z' } ?: return null
        return ch.toString()
    }

    private fun normalizeAlias(raw: String?): String? {
        val cleaned = raw?.trim()?.lowercase()?.filter { it in 'a'..'z' || it in '0'..'9' || it == '-' || it == '_' }
            ?.take(12)
            .orEmpty()
        return cleaned.ifEmpty { null }
    }

    override suspend fun setCustomExtensionsTreeUri(uriString: String?): PluginReloadSummary {
        configPrefs.edit().apply {
            if (uriString.isNullOrBlank()) remove(KEY_CUSTOM_TREE_URI)
            else putString(KEY_CUSTOM_TREE_URI, uriString)
        }.apply()
        return reloadPlugins()
    }

    companion object {
        private const val PREFS_CONFIG = "gbook_launcher_config"
        private const val PREFS_PLUGIN_VALUES = "gbook_launcher_plugin_prefs"
        private const val KEY_CUSTOM_TREE_URI = "custom_extensions_tree_uri"
        private const val KEY_FAVORITE_PLUGINS = "favorite_plugin_ids"
        private const val KEY_CUSTOM_QUICK_KEYS = "custom_plugin_quick_keys"
        private const val KEY_CUSTOM_ALIASES = "custom_plugin_aliases"
        private const val KEY_BUNDLED_VERSION = "bundled_extensions_version"
        private const val CURRENT_BUNDLED_VERSION = 8
    }
}
