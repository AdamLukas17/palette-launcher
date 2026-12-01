package com.droid.gbooklauncher

import com.droid.gbooklauncher.action.ActionOutcome
import com.droid.gbooklauncher.action.ActionPerformer
import com.droid.gbooklauncher.evaluator.InlineEvaluator
import com.droid.gbooklauncher.model.ActionTarget
import com.droid.gbooklauncher.model.BuiltInCommand
import com.droid.gbooklauncher.model.PaletteAction
import com.droid.gbooklauncher.model.PaletteItem
import com.droid.gbooklauncher.model.ResultCategory
import com.droid.gbooklauncher.plugin.LoadedPlugin
import com.droid.gbooklauncher.plugin.PluginManifest
import com.droid.gbooklauncher.plugin.PluginRegistry
import com.droid.gbooklauncher.plugin.PluginReloadSummary
import com.droid.gbooklauncher.plugin.PluginRuntime
import com.droid.gbooklauncher.plugin.PluginViewResult
import com.droid.gbooklauncher.search.AppSearchProvider
import com.droid.gbooklauncher.search.FileSearchProvider
import com.droid.gbooklauncher.search.SearchEngine
import com.droid.gbooklauncher.search.SystemActionsProvider
import com.droid.gbooklauncher.search.WebBangProvider
import com.droid.gbooklauncher.ui.PaletteMode
import com.droid.gbooklauncher.ui.PaletteUiEvent
import com.droid.gbooklauncher.ui.PaletteViewModel
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class PaletteViewModelTest {

    private val notePlugin = LoadedPlugin(
        manifest = PluginManifest(
            id = "quick-notes",
            name = "Quick Notes",
            keyword = "note",
            description = "Persistent Markdown scratchpad",
            permissions = listOf("storage")
        ),
        scriptCode = "",
        sourceLabel = "quick-notes"
    )

    private class FakeRegistry(
        private val plugins: List<LoadedPlugin>,
        private var favorites: Set<String> = emptySet()
    ) : PluginRegistry {
        private var quickKeys = mutableMapOf<String, String>()
        private var aliases = mutableMapOf<String, String>()

        override val loadedPlugins: List<LoadedPlugin> get() = plugins
        override val extensionsFolderLabel: String = "/test/extensions"
        override suspend fun reloadPlugins() = PluginReloadSummary(plugins, 7L, extensionsFolderLabel)
        override fun findByKeyword(keyword: String): LoadedPlugin? {
            val target = keyword.trim().lowercase()
            val aliasPluginId = aliases.entries.firstOrNull { it.value == target }?.key
            if (aliasPluginId != null) return findById(aliasPluginId)
            return plugins.firstOrNull { it.manifest.keyword.equals(target, ignoreCase = true) }
        }

        override fun findById(pluginId: String) = plugins.firstOrNull { it.manifest.id == pluginId }
        override fun getPreferences(pluginId: String) = emptyMap<String, String>()
        override fun setPreference(pluginId: String, key: String, value: String) = Unit
        override fun getFavoritePluginIds(): Set<String> = favorites
        override fun toggleFavoritePlugin(pluginId: String): Set<String> {
            favorites = if (pluginId in favorites) favorites - pluginId else favorites + pluginId
            return favorites
        }
        override fun setFavoritePluginIds(ids: Set<String>) {
            favorites = ids
        }
        override fun getCustomQuickKeys(): Map<String, String> = quickKeys.toMap()
        override fun setCustomQuickKey(pluginId: String, letter: String?): Map<String, String> {
            val norm = letter?.trim()?.uppercase()?.firstOrNull { it in 'A'..'Z' }?.toString()
            if (norm == null) quickKeys.remove(pluginId) else {
                quickKeys.entries.removeAll { it.value == norm && it.key != pluginId }
                quickKeys[pluginId] = norm
            }
            return quickKeys.toMap()
        }
        override fun getCustomAliases(): Map<String, String> = aliases.toMap()
        override fun setCustomAlias(pluginId: String, alias: String?): Map<String, String> {
            val norm = alias?.trim()?.lowercase()?.ifEmpty { null }
            if (norm == null) aliases.remove(pluginId) else {
                aliases.entries.removeAll { it.value == norm && it.key != pluginId }
                aliases[pluginId] = norm
            }
            return aliases.toMap()
        }
        override fun findByQuickKey(letter: String): LoadedPlugin? {
            val norm = letter.trim().uppercase()
            val id = quickKeys.entries.firstOrNull { it.value == norm }?.key ?: return null
            return findById(id)
        }
        override suspend fun setCustomExtensionsTreeUri(uriString: String?) = reloadPlugins()
    }

    private class FakeRuntime : PluginRuntime {
        var lastCallbackId: String? = null
        override suspend fun executeSearch(
            plugin: LoadedPlugin,
            query: String,
            preferences: Map<String, String>,
            onToast: (String, Boolean) -> Unit
        ): PluginViewResult {
            return PluginViewResult.ListView(
                placeholder = "Type a note...",
                items = listOf(
                    PaletteItem(
                        id = "note-add",
                        title = "Save Note: $query",
                        category = ResultCategory.PLUGIN,
                        detailMarkdown = "# Draft\n\n$query",
                        actions = listOf(
                            PaletteAction(
                                title = "Save Note",
                                shortcut = "↵",
                                target = ActionTarget.PluginCallback(plugin.manifest.id, "add:$query")
                            )
                        )
                    )
                )
            )
        }

        override suspend fun executeAction(
            plugin: LoadedPlugin,
            handlerId: String,
            query: String,
            preferences: Map<String, String>,
            onToast: (String, Boolean) -> Unit
        ): PluginViewResult {
            lastCallbackId = handlerId
            onToast("Note saved", false)
            return PluginViewResult.ListView(emptyList(), "Type a note...")
        }
    }

    private class FakeActionPerformer : ActionPerformer {
        val performed = mutableListOf<ActionTarget>()
        override fun perform(target: ActionTarget): ActionOutcome {
            performed.add(target)
            return ActionOutcome(succeeded = true, toastMessage = "Done")
        }
    }

    @Test
    fun typingKeywordSpaceEntersPluginModeAndEscapeHierarchyWorks() = runTest {
        val registry = FakeRegistry(listOf(notePlugin))
        val runtime = FakeRuntime()
        val performer = FakeActionPerformer()
        val appProvider = object : AppSearchProvider {
            override suspend fun search(query: String, limit: Int) = emptyList<PaletteItem>()
            override suspend fun refreshIndex() = Unit
        }
        val fileProvider = object : FileSearchProvider {
            override suspend fun search(query: String, limit: Int) = emptyList<PaletteItem>()
        }
        val sysProvider = SystemActionsProvider()
        val engine = SearchEngine(
            InlineEvaluator(),
            appProvider,
            fileProvider,
            sysProvider,
            WebBangProvider(),
            registry
        )
        val vm = PaletteViewModel(
            engine,
            appProvider,
            fileProvider,
            sysProvider,
            registry,
            runtime,
            performer,
            this
        )

        val emittedEvents = mutableListOf<PaletteUiEvent>()
        val collectJob = launch { vm.events.collect { emittedEvents.add(it) } }

        vm.initialize()
        advanceUntilIdle()

        // Entering "note " transitions to Plugin Mode
        vm.onQueryChanged("note buy milk")
        advanceUntilIdle()

        assertTrue(vm.uiState.value.mode is PaletteMode.PluginMode)
        assertEquals("buy milk", vm.uiState.value.query)
        assertEquals(1, vm.uiState.value.items.size)

        // Ctrl+K opens Action Sheet
        vm.toggleActionSheet()
        assertTrue(vm.uiState.value.isActionSheetOpen)

        // First Esc closes Action Sheet
        assertTrue(vm.onEscapePressed())
        assertFalse(vm.uiState.value.isActionSheetOpen)
        assertTrue(vm.uiState.value.mode is PaletteMode.PluginMode)

        // Enter runs plugin callback
        vm.onEnterPressed()
        advanceUntilIdle()
        assertEquals("add:buy milk", runtime.lastCallbackId)

        // Second Esc exits Plugin Mode back to Root
        assertTrue(vm.onEscapePressed())
        assertEquals(PaletteMode.Root, vm.uiState.value.mode)

        // Third Esc at Root dismisses the window
        assertFalse(vm.onEscapePressed())
        advanceUntilIdle()
        assertTrue(emittedEvents.contains(PaletteUiEvent.DismissWindow))

        collectJob.cancel()
    }

    @Test
    fun arrowKeysOnEmptySearchBarCycleFavoriteExtensionsAndLaunch() = runTest {
        val colorPlugin = LoadedPlugin(
            manifest = PluginManifest(
                id = "color-picker",
                name = "Color Picker",
                keyword = "color",
                description = "Pick colors from screen",
                permissions = listOf("storage")
            ),
            scriptCode = "",
            sourceLabel = "color-picker"
        )
        val nonFavPlugin = LoadedPlugin(
            manifest = PluginManifest(
                id = "weather-glance",
                name = "Weather Glance",
                keyword = "wx",
                description = "Weather forecast"
            ),
            scriptCode = "",
            sourceLabel = "weather-glance"
        )

        val registry = FakeRegistry(
            plugins = listOf(notePlugin, colorPlugin, nonFavPlugin),
            favorites = setOf("quick-notes", "color-picker")
        )
        val runtime = FakeRuntime()
        val performer = FakeActionPerformer()
        val appProvider = object : AppSearchProvider {
            override suspend fun search(query: String, limit: Int) = emptyList<PaletteItem>()
            override suspend fun refreshIndex() = Unit
        }
        val fileProvider = object : FileSearchProvider {
            override suspend fun search(query: String, limit: Int) = emptyList<PaletteItem>()
        }
        val sysProvider = SystemActionsProvider()
        val engine = SearchEngine(
            InlineEvaluator(),
            appProvider,
            fileProvider,
            sysProvider,
            WebBangProvider(),
            registry
        )
        val vm = PaletteViewModel(
            engine,
            appProvider,
            fileProvider,
            sysProvider,
            registry,
            runtime,
            performer,
            this
        )

        vm.initialize()
        advanceUntilIdle()

        // Initially collapsed with no items
        assertTrue(vm.uiState.value.items.isEmpty())

        // Down arrow opens all extensions with Favorites pinned at top:
        // Color Picker (★, 0), Quick Notes (★, 1), Weather Glance (2)
        vm.moveSelection(+1)
        assertEquals(3, vm.uiState.value.items.size)
        assertEquals(0, vm.uiState.value.selectedIndex)
        assertEquals("Color Picker", vm.uiState.value.selectedItem?.title)

        // Down arrow cycles to Quick Notes (★)
        vm.moveSelection(+1)
        assertEquals(1, vm.uiState.value.selectedIndex)
        assertEquals("Quick Notes", vm.uiState.value.selectedItem?.title)

        // Down arrow continues into non-favorite Weather Glance
        vm.moveSelection(+1)
        assertEquals(2, vm.uiState.value.selectedIndex)
        assertEquals("Weather Glance", vm.uiState.value.selectedItem?.title)

        // Down arrow wraps back to top favorite Color Picker
        vm.moveSelection(+1)
        assertEquals(0, vm.uiState.value.selectedIndex)
        assertEquals("Color Picker", vm.uiState.value.selectedItem?.title)

        // Up arrow wraps to last item (Weather Glance), then Up to Quick Notes
        vm.moveSelection(-1)
        assertEquals(2, vm.uiState.value.selectedIndex)
        assertEquals("Weather Glance", vm.uiState.value.selectedItem?.title)
        vm.moveSelection(-1)
        assertEquals(1, vm.uiState.value.selectedIndex)
        assertEquals("Quick Notes", vm.uiState.value.selectedItem?.title)

        // Enter launches the selected extension
        vm.onEnterPressed()
        advanceUntilIdle()
        assertTrue(vm.uiState.value.mode is PaletteMode.PluginMode)
        assertEquals("quick-notes", (vm.uiState.value.mode as PaletteMode.PluginMode).plugin.manifest.id)

        // Esc exits Plugin Mode to collapsed Root; Up arrow opens at last extension
        assertTrue(vm.onEscapePressed())
        assertTrue(vm.uiState.value.items.isEmpty())
        vm.moveSelection(-1)
        assertEquals(2, vm.uiState.value.selectedIndex)
        assertEquals("Weather Glance", vm.uiState.value.selectedItem?.title)

        // Esc collapses extensions drawer cleanly
        assertTrue(vm.onEscapePressed())
        assertTrue(vm.uiState.value.items.isEmpty())

        // Alt+1 launches 1st favorite (Color Picker), Alt+2 launches 2nd favorite (Quick Notes)
        assertTrue(vm.launchFavoriteSlot(0))
        advanceUntilIdle()
        assertEquals("color-picker", (vm.uiState.value.mode as PaletteMode.PluginMode).plugin.manifest.id)

        assertTrue(vm.launchFavoriteSlot(1))
        advanceUntilIdle()
        assertEquals("quick-notes", (vm.uiState.value.mode as PaletteMode.PluginMode).plugin.manifest.id)
        assertFalse(vm.launchFavoriteSlot(5))

        // Custom Alt+C Quick Key and custom alias 'c '
        vm.setPluginQuickKey("color-picker", "c")
        vm.setPluginAlias("color-picker", "c")
        assertTrue(vm.launchCustomQuickKey("C"))
        advanceUntilIdle()
        assertEquals("color-picker", (vm.uiState.value.mode as PaletteMode.PluginMode).plugin.manifest.id)

        vm.exitSpecialMode()
        vm.onQueryChanged("c #3B82F6")
        advanceUntilIdle()
        assertTrue(vm.uiState.value.mode is PaletteMode.PluginMode)
        assertEquals("color-picker", (vm.uiState.value.mode as PaletteMode.PluginMode).plugin.manifest.id)
        assertEquals("#3B82F6", vm.uiState.value.query)
    }

    @Test
    fun ctrlKActionsOnExtensionsSupportFavoriteQuickKeyClearAndSettings() = runTest {
        val colorPlugin = LoadedPlugin(
            manifest = PluginManifest(
                id = "color-picker",
                name = "Color Picker",
                description = "Pick any pixel color",
                keyword = "color"
            ),
            scriptCode = "",
            sourceLabel = "color-picker"
        )
        val weatherPlugin = LoadedPlugin(
            manifest = PluginManifest(
                id = "weather-glance",
                name = "Weather Glance",
                description = "Instant weather forecast",
                keyword = "weather"
            ),
            scriptCode = "",
            sourceLabel = "weather-glance"
        )

        val registry = FakeRegistry(
            plugins = listOf(weatherPlugin, colorPlugin),
            favorites = setOf("color-picker")
        )
        val runtime = FakeRuntime()
        val performer = FakeActionPerformer()
        val appProvider = object : AppSearchProvider {
            override suspend fun search(query: String, limit: Int) = emptyList<PaletteItem>()
            override suspend fun refreshIndex() = Unit
        }
        val fileProvider = object : FileSearchProvider {
            override suspend fun search(query: String, limit: Int) = emptyList<PaletteItem>()
        }
        val sysProvider = SystemActionsProvider()
        val engine = SearchEngine(
            InlineEvaluator(),
            appProvider,
            fileProvider,
            sysProvider,
            WebBangProvider(),
            registry
        )
        val vm = PaletteViewModel(
            engine,
            appProvider,
            fileProvider,
            sysProvider,
            registry,
            runtime,
            performer,
            this
        )

        vm.initialize()
        advanceUntilIdle()

        // Open browse list and highlight non-favorite Weather Glance (index 1)
        vm.moveSelection(+1)
        vm.moveSelection(+1)
        assertEquals("Weather Glance", vm.uiState.value.selectedItem?.title)

        // Open Ctrl+K Action Sheet and verify rich controls
        vm.toggleActionSheet()
        assertTrue(vm.uiState.value.isActionSheetOpen)
        val rootActions = vm.uiState.value.activeActions
        assertTrue(rootActions.any { it.target is ActionTarget.EnterPlugin })
        assertTrue(rootActions.any { it.target is ActionTarget.ToggleFavoritePlugin })
        assertTrue(rootActions.any { it.target is ActionTarget.OpenQuickKeyEditor })
        assertTrue(rootActions.any { it.target is ActionTarget.CopyText })
        assertTrue(rootActions.any { it.target is ActionTarget.OpenPluginInSettings })
        assertTrue(rootActions.any { it.target == ActionTarget.RunBuiltInCommand(BuiltInCommand.RELOAD_PLUGINS) })
        assertFalse(rootActions.any { it.target is ActionTarget.ClearPluginShortcuts })

        // Pin Weather Glance via Ctrl+K ToggleFavoritePlugin action -> refreshes list in-place
        val favAction = rootActions.first { it.target is ActionTarget.ToggleFavoritePlugin }
        vm.executeAction(favAction)
        assertTrue("weather-glance" in vm.uiState.value.favoritePluginIds)
        assertEquals("Weather Glance", vm.uiState.value.selectedItem?.title)
        assertTrue(vm.uiState.value.selectedItem?.accessories?.contains("★") == true)
        assertTrue(vm.uiState.value.activeActions.any { it.title.contains("Remove from Favorites") })

        // Open Quick Key Editor via Ctrl+K action and test Escape closing it
        val quickKeyAction = vm.uiState.value.activeActions.first { it.target is ActionTarget.OpenQuickKeyEditor }
        vm.executeAction(quickKeyAction)
        assertEquals("weather-glance", vm.uiState.value.quickKeyEditorPluginId)
        assertTrue(vm.onEscapePressed())
        assertNull(vm.uiState.value.quickKeyEditorPluginId)

        // Save Quick Key & Alias -> refreshes badges and unlocks Clear action
        vm.savePluginShortcuts("weather-glance", "w", "wx")
        assertEquals("W", vm.uiState.value.customQuickKeys["weather-glance"])
        assertEquals("wx", vm.uiState.value.customAliases["weather-glance"])
        assertTrue(vm.uiState.value.selectedItem?.accessories?.contains("Alt+W") == true)
        assertTrue(vm.uiState.value.activeActions.any { it.target is ActionTarget.ClearPluginShortcuts })

        // Clear Quick Key & Alias via Ctrl+K action
        val clearAction = vm.uiState.value.activeActions.first { it.target is ActionTarget.ClearPluginShortcuts }
        vm.executeAction(clearAction)
        assertNull(vm.uiState.value.customQuickKeys["weather-glance"])
        assertNull(vm.uiState.value.customAliases["weather-glance"])
        assertFalse(vm.uiState.value.activeActions.any { it.target is ActionTarget.ClearPluginShortcuts })

        // Enter PluginMode and verify Ctrl+K appends extension-level controls after item actions
        vm.enterPluginMode(weatherPlugin)
        advanceUntilIdle()
        val pluginModeActions = vm.uiState.value.activeActions
        assertTrue(pluginModeActions.any { it.target is ActionTarget.ToggleFavoritePlugin })
        assertTrue(pluginModeActions.any { it.target is ActionTarget.OpenQuickKeyEditor })
        assertTrue(pluginModeActions.any { it.target is ActionTarget.OpenPluginInSettings })
        assertFalse(vm.uiState.value.primaryAction?.target is ActionTarget.ToggleFavoritePlugin)

        // Configure in Palette Settings pre-filters PluginManager to Weather Glance
        val settingsAction = pluginModeActions.first { it.target is ActionTarget.OpenPluginInSettings }
        vm.executeAction(settingsAction)
        assertTrue(vm.uiState.value.mode is PaletteMode.PluginManager)
        assertEquals("Weather Glance", vm.uiState.value.pluginManagerInitialFilter)
    }
}
