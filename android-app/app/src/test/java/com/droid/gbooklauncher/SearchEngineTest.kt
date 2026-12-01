package com.droid.gbooklauncher

import com.droid.gbooklauncher.evaluator.InlineEvaluator
import com.droid.gbooklauncher.model.ActionTarget
import com.droid.gbooklauncher.model.PaletteAction
import com.droid.gbooklauncher.model.PaletteItem
import com.droid.gbooklauncher.model.ResultCategory
import com.droid.gbooklauncher.plugin.LoadedPlugin
import com.droid.gbooklauncher.plugin.PluginManifest
import com.droid.gbooklauncher.plugin.PluginRegistry
import com.droid.gbooklauncher.plugin.PluginReloadSummary
import com.droid.gbooklauncher.search.AppSearchProvider
import com.droid.gbooklauncher.search.FileSearchProvider
import com.droid.gbooklauncher.search.SearchEngine
import com.droid.gbooklauncher.search.SystemActionsProvider
import com.droid.gbooklauncher.search.WebBangProvider
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class SearchEngineTest {

    private class FakeAppProvider(private val items: List<PaletteItem>) : AppSearchProvider {
        override suspend fun search(query: String, limit: Int): List<PaletteItem> =
            items.filter { it.title.contains(query, ignoreCase = true) }.take(limit)

        override suspend fun refreshIndex() = Unit
    }

    private class FakeFileProvider(private val items: List<PaletteItem>) : FileSearchProvider {
        override suspend fun search(query: String, limit: Int): List<PaletteItem> =
            items.filter { it.title.contains(query, ignoreCase = true) }.take(limit)
    }

    private class FakePluginRegistry(
        override val loadedPlugins: List<LoadedPlugin>
    ) : PluginRegistry {
        override val extensionsFolderLabel: String = "/mock/extensions"
        override suspend fun reloadPlugins() = PluginReloadSummary(loadedPlugins, 5L, extensionsFolderLabel)
        override fun findByKeyword(keyword: String) =
            loadedPlugins.firstOrNull { it.manifest.keyword.equals(keyword, ignoreCase = true) }

        override fun findById(pluginId: String) =
            loadedPlugins.firstOrNull { it.manifest.id == pluginId }

        override fun getPreferences(pluginId: String) = emptyMap<String, String>()
        override fun setPreference(pluginId: String, key: String, value: String) = Unit
        override suspend fun setCustomExtensionsTreeUri(uriString: String?) = reloadPlugins()
    }

    private val ghPlugin = LoadedPlugin(
        manifest = PluginManifest(
            id = "github-search",
            name = "GitHub Search",
            keyword = "gh",
            description = "Search GitHub repositories",
            permissions = listOf("network")
        ),
        scriptCode = "",
        sourceLabel = "github-search"
    )

    private val engine = SearchEngine(
        inlineEvaluator = InlineEvaluator(),
        appProvider = FakeAppProvider(
            listOf(
                PaletteItem(
                    id = "app-chrome",
                    title = "Chrome",
                    subtitle = "com.android.chrome",
                    category = ResultCategory.APP,
                    score = 900,
                    actions = listOf(PaletteAction("Open Chrome", "↵", ActionTarget.LaunchApp("com.android.chrome")))
                )
            )
        ),
        fileProvider = FakeFileProvider(
            listOf(
                PaletteItem(
                    id = "file-1",
                    title = "architecture-notes.md",
                    subtitle = "Documents/",
                    category = ResultCategory.FILE,
                    score = 650,
                    actions = emptyList()
                )
            )
        ),
        systemActionsProvider = SystemActionsProvider(),
        webBangProvider = WebBangProvider(),
        pluginRegistry = FakePluginRegistry(listOf(ghPlugin))
    )

    @Test
    fun calculatorRanksFirstForMathExpressions() = runTest {
        val results = engine.search("(185 * 1.6) / 2")
        assertTrue(results.isNotEmpty())
        assertEquals(ResultCategory.CALCULATOR, results.first().category)
        assertEquals("148", results.first().title)
    }

    @Test
    fun webBangMatchesGoogleAndYoutubePrefixes() = runTest {
        val google = engine.search("g kotlin coroutines")
        assertEquals(ResultCategory.WEB_BANG, google.first().category)
        assertTrue(google.first().title.contains("Google Search"))

        val youtube = engine.search("yt jetpack compose")
        assertEquals(ResultCategory.WEB_BANG, youtube.first().category)
        assertTrue(youtube.first().title.contains("YouTube"))
    }

    @Test
    fun builtInCommandsAndPluginsSurfaceForKeywords() = runTest {
        val reload = engine.search("reload")
        assertTrue(reload.any { it.id == "cmd-reload" })

        val extensions = engine.search("extensions")
        assertTrue(extensions.any { it.id == "cmd-extensions" })

        val shortcuts = engine.search("shortcuts")
        assertTrue(shortcuts.any { it.id == "cmd-shortcuts" })

        val pluginMatch = engine.search("gh")
        assertTrue(pluginMatch.any { it.id == "plugin-entry-github-search" })
    }
}
