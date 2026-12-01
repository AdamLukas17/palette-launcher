package com.droid.gbooklauncher.ui

import com.droid.gbooklauncher.action.ActionPerformer
import com.droid.gbooklauncher.model.ActionTarget
import com.droid.gbooklauncher.model.BuiltInCommand
import com.droid.gbooklauncher.model.PaletteAction
import com.droid.gbooklauncher.model.PaletteItem
import com.droid.gbooklauncher.model.ToastMessage
import com.droid.gbooklauncher.plugin.LoadedPlugin
import com.droid.gbooklauncher.plugin.PluginRegistry
import com.droid.gbooklauncher.plugin.PluginRuntime
import com.droid.gbooklauncher.plugin.PluginViewResult
import com.droid.gbooklauncher.search.AppSearchProvider
import com.droid.gbooklauncher.search.FileSearchProvider
import com.droid.gbooklauncher.search.SearchEngine
import com.droid.gbooklauncher.search.SystemActionsProvider
import com.droid.gbooklauncher.security.InMemoryPrivacyStore
import com.droid.gbooklauncher.security.PrivacySettings
import com.droid.gbooklauncher.security.PrivacyStore
import com.droid.gbooklauncher.ui.theme.InMemoryThemeStore
import com.droid.gbooklauncher.ui.theme.PaletteThemeConfig
import com.droid.gbooklauncher.ui.theme.ThemePreset
import com.droid.gbooklauncher.ui.theme.ThemeStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

sealed interface PaletteMode {
    data object Root : PaletteMode
    data class PluginMode(
        val plugin: LoadedPlugin,
        val placeholder: String? = null
    ) : PaletteMode
    data object PluginManager : PaletteMode
    data object ThemeEditor : PaletteMode
    data object ShortcutsView : PaletteMode
}

sealed interface PaletteUiEvent {
    data object DismissWindow : PaletteUiEvent
    data object LaunchFolderPicker : PaletteUiEvent
    data object LaunchBackupExport : PaletteUiEvent
    data object LaunchBackupImport : PaletteUiEvent
}

data class PaletteUiState(
    val mode: PaletteMode = PaletteMode.Root,
    val query: String = "",
    val items: List<PaletteItem> = emptyList(),
    val selectedIndex: Int = 0,
    val isLoading: Boolean = false,
    val isActionSheetOpen: Boolean = false,
    val actionSheetIndex: Int = 0,
    val quickKeyEditorPluginId: String? = null,
    val pluginManagerInitialFilter: String = "",
    val standaloneDetailMarkdown: String? = null,
    val standaloneDetailActions: List<PaletteAction> = emptyList(),
    val loadedPlugins: List<LoadedPlugin> = emptyList(),
    val favoritePluginIds: Set<String> = emptySet(),
    val customQuickKeys: Map<String, String> = emptyMap(),
    val customAliases: Map<String, String> = emptyMap(),
    val extensionsFolderLabel: String = "",
    val hasAllFilesAccess: Boolean = false,
    val toast: ToastMessage? = null
) {
    val selectedItem: PaletteItem?
        get() = items.getOrNull(selectedIndex)

    val primaryAction: PaletteAction?
        get() = if (standaloneDetailMarkdown != null && standaloneDetailActions.isNotEmpty()) {
            standaloneDetailActions.firstOrNull()
        } else {
            selectedItem?.actions?.firstOrNull()
        }

    val activePluginIdForShortcuts: String?
        get() = when (mode) {
            is PaletteMode.PluginMode -> mode.plugin.manifest.id
            is PaletteMode.Root -> (selectedItem?.actions?.firstOrNull()?.target as? ActionTarget.EnterPlugin)?.pluginId
            else -> null
        }

    val activeActions: List<PaletteAction>
        get() {
            val baseActions = if (standaloneDetailMarkdown != null && standaloneDetailActions.isNotEmpty()) {
                standaloneDetailActions
            } else {
                selectedItem?.actions.orEmpty()
            }

            val targetPlugin = when (mode) {
                is PaletteMode.PluginMode -> mode.plugin
                is PaletteMode.Root -> {
                    val enterTarget = selectedItem?.actions?.firstOrNull()?.target as? ActionTarget.EnterPlugin
                    enterTarget?.let { target ->
                        loadedPlugins.firstOrNull { it.manifest.id == target.pluginId }
                    }
                }
                else -> null
            } ?: return baseActions

            val defaultExtensionActions = buildDefaultExtensionActions(
                plugin = targetPlugin,
                isFavorite = targetPlugin.manifest.id in favoritePluginIds,
                customQuickKey = customQuickKeys[targetPlugin.manifest.id],
                customAlias = customAliases[targetPlugin.manifest.id],
                includePluginNameInLabels = mode is PaletteMode.PluginMode,
                includeTriggerAndReload = mode is PaletteMode.Root
            )

            return buildList {
                addAll(baseActions)
                for (defaultAction in defaultExtensionActions) {
                    if (none { it.target == defaultAction.target }) {
                        add(defaultAction)
                    }
                }
            }
        }

    val activeDetailMarkdown: String?
        get() = standaloneDetailMarkdown ?: selectedItem?.detailMarkdown

    val isExpanded: Boolean
        get() = mode !is PaletteMode.Root ||
            items.isNotEmpty() ||
            isLoading ||
            standaloneDetailMarkdown != null ||
            quickKeyEditorPluginId != null
}

/**
 * Host-level default `Ctrl + K` controls injected automatically for every extension
 * (built-in or user-installed), so individual extensions never need to implement
 * favorite toggling, Quick Key / alias assignment, or settings links themselves.
 */
internal fun buildDefaultExtensionActions(
    plugin: LoadedPlugin,
    isFavorite: Boolean,
    customQuickKey: String?,
    customAlias: String?,
    includePluginNameInLabels: Boolean,
    includeTriggerAndReload: Boolean
): List<PaletteAction> {
    val pluginId = plugin.manifest.id
    val pluginName = plugin.manifest.name
    val activeTrigger = customAlias ?: plugin.manifest.keyword
    val quickKeyLabel = when {
        !customQuickKey.isNullOrBlank() && !customAlias.isNullOrBlank() ->
            "Edit Quick Key (Alt+$customQuickKey) & Alias ($customAlias)"
        !customQuickKey.isNullOrBlank() ->
            "Edit Quick Key (Alt+$customQuickKey) & Alias"
        !customAlias.isNullOrBlank() ->
            "Assign Quick Key & Edit Alias ($customAlias)"
        else ->
            "Assign Quick Key (Alt+A–Z) & Alias"
    }

    return buildList {
        add(
            PaletteAction(
                title = when {
                    isFavorite && includePluginNameInLabels -> "☆ Remove $pluginName from Favorites"
                    !isFavorite && includePluginNameInLabels -> "★ Pin $pluginName to Favorites"
                    isFavorite -> "☆ Remove from Favorites"
                    else -> "★ Pin to Favorites"
                },
                shortcut = "Ctrl+F",
                target = ActionTarget.ToggleFavoritePlugin(pluginId)
            )
        )
        add(
            PaletteAction(
                title = quickKeyLabel,
                shortcut = "Ctrl+H",
                target = ActionTarget.OpenQuickKeyEditor(pluginId)
            )
        )
        if (!customQuickKey.isNullOrBlank() || !customAlias.isNullOrBlank()) {
            add(
                PaletteAction(
                    title = "Clear Custom Quick Key & Alias",
                    target = ActionTarget.ClearPluginShortcuts(pluginId)
                )
            )
        }
        if (includeTriggerAndReload) {
            add(
                PaletteAction(
                    title = "Copy Trigger Keyword ($activeTrigger)",
                    target = ActionTarget.CopyText(
                        text = "$activeTrigger ",
                        toastMessage = "Copied trigger '$activeTrigger '"
                    )
                )
            )
        }
        add(
            PaletteAction(
                title = if (includePluginNameInLabels) {
                    "Configure $pluginName in Settings"
                } else {
                    "Configure in Palette Settings"
                },
                shortcut = "Ctrl+,",
                target = ActionTarget.OpenPluginInSettings(
                    pluginId = pluginId,
                    filterQuery = pluginName
                )
            )
        )
        if (includeTriggerAndReload) {
            add(
                PaletteAction(
                    title = "Reload Extensions",
                    shortcut = "Ctrl+R",
                    target = ActionTarget.RunBuiltInCommand(BuiltInCommand.RELOAD_PLUGINS)
                )
            )
        }
    }
}

/**
 * Pure JVM-testable ViewModel coordinating unified search, QuickJS plugin execution,
 * full keyboard navigation, Action Sheet state, and hot plugin reloading.
 */
class PaletteViewModel(
    private val searchEngine: SearchEngine,
    private val appProvider: AppSearchProvider,
    private val fileProvider: FileSearchProvider,
    private val systemActionsProvider: SystemActionsProvider,
    private val pluginRegistry: PluginRegistry,
    private val pluginRuntime: PluginRuntime,
    private val actionPerformer: ActionPerformer,
    private val scope: CoroutineScope,
    private val themeStore: ThemeStore = InMemoryThemeStore(),
    private val privacyStore: PrivacyStore = InMemoryPrivacyStore()
) {

    private val _uiState = MutableStateFlow(PaletteUiState())
    val uiState: StateFlow<PaletteUiState> = _uiState.asStateFlow()

    val themeConfig: StateFlow<PaletteThemeConfig> = themeStore.themeConfig
    val privacySettings: StateFlow<PrivacySettings> = privacyStore.settings

    private val _events = MutableSharedFlow<PaletteUiEvent>(extraBufferCapacity = 8)
    val events: SharedFlow<PaletteUiEvent> = _events.asSharedFlow()

    private var searchJob: Job? = null
    private var toastJob: Job? = null

    fun initialize() {
        val alreadyLoaded = pluginRegistry.loadedPlugins
        if (alreadyLoaded.isNotEmpty()) {
            _uiState.update {
                it.copy(
                    loadedPlugins = alreadyLoaded,
                    favoritePluginIds = pluginRegistry.getFavoritePluginIds(),
                    customQuickKeys = pluginRegistry.getCustomQuickKeys(),
                    customAliases = pluginRegistry.getCustomAliases(),
                    extensionsFolderLabel = pluginRegistry.extensionsFolderLabel,
                    hasAllFilesAccess = fileProvider.hasAllFilesAccess()
                )
            }
        }
        scope.launch {
            launch { appProvider.refreshIndex() }
            launch { fileProvider.refreshIndex(forceFullRescan = false) }
            if (alreadyLoaded.isEmpty()) {
                val summary = pluginRegistry.reloadPlugins()
                _uiState.update {
                    it.copy(
                        loadedPlugins = summary.plugins,
                        favoritePluginIds = pluginRegistry.getFavoritePluginIds(),
                        customQuickKeys = pluginRegistry.getCustomQuickKeys(),
                        customAliases = pluginRegistry.getCustomAliases(),
                        extensionsFolderLabel = summary.sourceDescription,
                        hasAllFilesAccess = fileProvider.hasAllFilesAccess()
                    )
                }
            }
        }
    }

    fun onWindowStarted() {
        fileProvider.startWatching {
            scope.launch {
                val q = _uiState.value.query
                if (_uiState.value.mode is PaletteMode.Root && q.isNotBlank()) {
                    runRootSearch(q)
                }
            }
        }
    }

    fun onWindowStopped() {
        searchJob?.cancel()
        fileProvider.stopWatching()
    }

    fun onWindowResumed() {
        scope.launch {
            val changed = fileProvider.refreshIndex(forceFullRescan = false)
            val allFiles = fileProvider.hasAllFilesAccess()
            _uiState.update { it.copy(hasAllFilesAccess = allFiles) }
            val q = _uiState.value.query
            if (changed && _uiState.value.mode is PaletteMode.Root && q.isNotBlank()) {
                runRootSearch(q)
            }
        }
    }

    fun openAllFilesSettings() {
        executeAction(
            PaletteAction(
                title = "Manage All Files Access",
                target = ActionTarget.OpenAllFilesSettings
            )
        )
    }

    fun openKeyboardShortcutSettings() {
        executeAction(
            PaletteAction(
                title = "Keyboard Shortcuts",
                target = ActionTarget.OpenIntent(android.provider.Settings.ACTION_HARD_KEYBOARD_SETTINGS)
            )
        )
    }

    fun openPaletteAppInfo(packageName: String) {
        executeAction(
            PaletteAction(
                title = "App Info",
                target = ActionTarget.OpenAppInfo(packageName)
            )
        )
    }

    fun openThemeEditor() {
        searchJob?.cancel()
        _uiState.update {
            it.copy(
                mode = PaletteMode.ThemeEditor,
                query = "",
                items = emptyList(),
                isLoading = false,
                isActionSheetOpen = false
            )
        }
    }

    fun applyThemePreset(preset: ThemePreset) {
        themeStore.applyPreset(preset)
        showToast("Applied ${preset.displayName} theme")
    }

    fun updateTheme(transform: (PaletteThemeConfig) -> PaletteThemeConfig) {
        themeStore.update(transform)
    }

    fun resetTheme() {
        themeStore.reset()
        showToast("Reset theme to defaults")
    }

    fun updatePrivacySettings(transform: (PrivacySettings) -> PrivacySettings) {
        privacyStore.update(transform)
    }

    fun toggleFavoritePlugin(pluginId: String) {
        val updated = pluginRegistry.toggleFavoritePlugin(pluginId)
        _uiState.update { it.copy(favoritePluginIds = updated) }
        refreshVisibleRootItems(preservePluginId = pluginId)
        val pluginName = pluginRegistry.findById(pluginId)?.manifest?.name ?: pluginId
        val isNowFavorite = pluginId in updated
        showToast(if (isNowFavorite) "Pinned $pluginName to favorites" else "Removed $pluginName from favorites")
    }

    fun refreshFavoritePlugins() {
        _uiState.update {
            it.copy(
                favoritePluginIds = pluginRegistry.getFavoritePluginIds(),
                customQuickKeys = pluginRegistry.getCustomQuickKeys(),
                customAliases = pluginRegistry.getCustomAliases()
            )
        }
    }

    fun setPluginQuickKey(pluginId: String, letter: String?) {
        val updated = pluginRegistry.setCustomQuickKey(pluginId, letter)
        _uiState.update { it.copy(customQuickKeys = updated) }
        refreshVisibleRootItems(preservePluginId = pluginId)
        val pluginName = pluginRegistry.findById(pluginId)?.manifest?.name ?: pluginId
        val assigned = updated[pluginId]
        showToast(
            if (assigned != null) "Bound Alt+$assigned to $pluginName"
            else "Cleared Quick Key for $pluginName"
        )
    }

    fun setPluginAlias(pluginId: String, alias: String?) {
        val updated = pluginRegistry.setCustomAlias(pluginId, alias)
        _uiState.update { it.copy(customAliases = updated) }
        refreshVisibleRootItems(preservePluginId = pluginId)
        val pluginName = pluginRegistry.findById(pluginId)?.manifest?.name ?: pluginId
        val assigned = updated[pluginId]
        showToast(
            if (assigned != null) "Set alias '$assigned ' for $pluginName"
            else "Cleared custom alias for $pluginName"
        )
    }

    fun openQuickKeyEditor(pluginId: String) {
        _uiState.update {
            it.copy(
                quickKeyEditorPluginId = pluginId,
                isActionSheetOpen = false,
                actionSheetIndex = 0
            )
        }
    }

    fun closeQuickKeyEditor() {
        _uiState.update { it.copy(quickKeyEditorPluginId = null) }
    }

    fun savePluginShortcuts(pluginId: String, letter: String?, alias: String?) {
        val updatedKeys = pluginRegistry.setCustomQuickKey(pluginId, letter)
        val updatedAliases = pluginRegistry.setCustomAlias(pluginId, alias)
        _uiState.update {
            it.copy(
                customQuickKeys = updatedKeys,
                customAliases = updatedAliases,
                quickKeyEditorPluginId = null
            )
        }
        refreshVisibleRootItems(preservePluginId = pluginId)
        val pluginName = pluginRegistry.findById(pluginId)?.manifest?.name ?: pluginId
        val assignedKey = updatedKeys[pluginId]
        val assignedAlias = updatedAliases[pluginId]
        val summary = buildList {
            if (assignedKey != null) add("Alt+$assignedKey")
            if (assignedAlias != null) add("'$assignedAlias '")
        }
        showToast(
            if (summary.isNotEmpty()) "Saved ${summary.joinToString(" & ")} for $pluginName"
            else "Cleared shortcuts for $pluginName"
        )
    }

    fun clearPluginShortcuts(pluginId: String) {
        val updatedKeys = pluginRegistry.setCustomQuickKey(pluginId, null)
        val updatedAliases = pluginRegistry.setCustomAlias(pluginId, null)
        _uiState.update {
            it.copy(
                customQuickKeys = updatedKeys,
                customAliases = updatedAliases,
                quickKeyEditorPluginId = null
            )
        }
        refreshVisibleRootItems(preservePluginId = pluginId)
        val pluginName = pluginRegistry.findById(pluginId)?.manifest?.name ?: pluginId
        showToast("Cleared shortcuts for $pluginName")
    }

    fun openPluginInSettings(filterQuery: String = "") {
        searchJob?.cancel()
        _uiState.update {
            it.copy(
                mode = PaletteMode.PluginManager,
                pluginManagerInitialFilter = filterQuery,
                query = "",
                items = emptyList(),
                isLoading = false,
                isActionSheetOpen = false,
                actionSheetIndex = 0,
                quickKeyEditorPluginId = null,
                loadedPlugins = pluginRegistry.loadedPlugins,
                favoritePluginIds = pluginRegistry.getFavoritePluginIds(),
                customQuickKeys = pluginRegistry.getCustomQuickKeys(),
                customAliases = pluginRegistry.getCustomAliases(),
                extensionsFolderLabel = pluginRegistry.extensionsFolderLabel,
                hasAllFilesAccess = fileProvider.hasAllFilesAccess()
            )
        }
    }

    fun toggleFavoriteForActivePlugin(): Boolean {
        val pluginId = _uiState.value.activePluginIdForShortcuts ?: return false
        toggleFavoritePlugin(pluginId)
        return true
    }

    fun openQuickKeyEditorForActivePlugin(): Boolean {
        val pluginId = _uiState.value.activePluginIdForShortcuts ?: return false
        openQuickKeyEditor(pluginId)
        return true
    }

    fun openSettingsForActivePlugin(): Boolean {
        val pluginId = _uiState.value.activePluginIdForShortcuts ?: return false
        val name = pluginRegistry.findById(pluginId)?.manifest?.name ?: pluginId
        openPluginInSettings(filterQuery = name)
        return true
    }

    private fun refreshVisibleRootItems(preservePluginId: String? = null) {
        val state = _uiState.value
        if (state.mode !is PaletteMode.Root) return
        val preserveEntryId = preservePluginId?.let { "plugin-entry-$it" }
        if (state.query.isBlank()) {
            if (state.items.isNotEmpty()) {
                val refreshed = searchEngine.browseAllPluginItems()
                val nextIndex = computePreservedIndex(refreshed, preserveEntryId, state.selectedIndex)
                _uiState.update { it.copy(items = refreshed, selectedIndex = nextIndex) }
            }
            return
        }
        val currentQuery = state.query
        searchJob?.cancel()
        searchJob = scope.launch {
            val refreshed = searchEngine.search(currentQuery)
            _uiState.update { current ->
                if (current.mode !is PaletteMode.Root || current.query != currentQuery) {
                    current
                } else {
                    val nextIndex = computePreservedIndex(refreshed, preserveEntryId, current.selectedIndex)
                    current.copy(items = refreshed, selectedIndex = nextIndex, isLoading = false)
                }
            }
        }
    }

    private fun computePreservedIndex(
        items: List<PaletteItem>,
        preserveEntryId: String?,
        fallbackIndex: Int
    ): Int {
        if (items.isEmpty()) return 0
        if (preserveEntryId != null) {
            val found = items.indexOfFirst { it.id == preserveEntryId }
            if (found >= 0) return found
        }
        return fallbackIndex.coerceIn(0, items.lastIndex)
    }

    fun launchFavoriteSlot(slotIndex: Int): Boolean {
        if (slotIndex !in 0..8) return false
        val favorites = pluginRegistry.getFavoritePluginIds()
        if (favorites.isEmpty()) return false
        val ordered = pluginRegistry.loadedPlugins
            .filter { it.manifest.id in favorites }
            .sortedBy { it.manifest.name.lowercase() }
        val target = ordered.getOrNull(slotIndex) ?: return false
        enterPluginMode(target)
        return true
    }

    fun launchCustomQuickKey(letter: String): Boolean {
        val target = pluginRegistry.findByQuickKey(letter) ?: return false
        enterPluginMode(target)
        return true
    }

    fun requestExportBackup() {
        _events.tryEmit(PaletteUiEvent.LaunchBackupExport)
    }

    fun requestImportBackup() {
        _events.tryEmit(PaletteUiEvent.LaunchBackupImport)
    }

    fun shutdown() {
        fileProvider.stopWatching()
    }

    fun onQueryChanged(newQuery: String) {
        val currentState = _uiState.value

        // In Root mode, typing "<plugin_keyword> " immediately enters Plugin Mode
        if (currentState.mode is PaletteMode.Root) {
            val spaceIdx = newQuery.indexOf(' ')
            if (spaceIdx > 0) {
                val candidateKeyword = newQuery.substring(0, spaceIdx)
                val plugin = pluginRegistry.findByKeyword(candidateKeyword)
                if (plugin != null) {
                    val remainder = newQuery.substring(spaceIdx + 1)
                    enterPluginMode(plugin, remainder)
                    return
                }
            }
        }

        _uiState.update {
            it.copy(
                query = newQuery,
                selectedIndex = 0,
                isActionSheetOpen = false,
                actionSheetIndex = 0,
                standaloneDetailMarkdown = null,
                standaloneDetailActions = emptyList()
            )
        }

        when (val mode = currentState.mode) {
            is PaletteMode.Root -> runRootSearch(newQuery)
            is PaletteMode.PluginMode -> runPluginSearch(mode.plugin, newQuery)
            is PaletteMode.ShortcutsView -> {
                val filtered = systemActionsProvider.getShortcutItems(newQuery)
                _uiState.update { it.copy(items = filtered, selectedIndex = 0, isLoading = false) }
            }
            is PaletteMode.PluginManager, is PaletteMode.ThemeEditor -> Unit
        }
    }

    fun enterPluginMode(plugin: LoadedPlugin, initialQuery: String = "") {
        searchJob?.cancel()
        _uiState.update {
            it.copy(
                mode = PaletteMode.PluginMode(plugin = plugin, placeholder = "Search ${plugin.manifest.name}…"),
                query = initialQuery,
                items = emptyList(),
                selectedIndex = 0,
                isActionSheetOpen = false,
                actionSheetIndex = 0,
                quickKeyEditorPluginId = null,
                pluginManagerInitialFilter = "",
                standaloneDetailMarkdown = null,
                standaloneDetailActions = emptyList()
            )
        }
        runPluginSearch(plugin, initialQuery)
    }

    fun exitSpecialMode() {
        searchJob?.cancel()
        _uiState.update {
            it.copy(
                mode = PaletteMode.Root,
                query = "",
                items = emptyList(),
                selectedIndex = 0,
                isLoading = false,
                isActionSheetOpen = false,
                actionSheetIndex = 0,
                quickKeyEditorPluginId = null,
                pluginManagerInitialFilter = "",
                standaloneDetailMarkdown = null,
                standaloneDetailActions = emptyList()
            )
        }
    }

    fun onSelectIndex(index: Int) {
        val size = _uiState.value.items.size
        if (size == 0) return
        _uiState.update {
            it.copy(
                selectedIndex = index.coerceIn(0, size - 1),
                isActionSheetOpen = false
            )
        }
    }

    fun moveSelection(delta: Int) {
        val state = _uiState.value
        if (state.isActionSheetOpen) {
            val actions = state.activeActions
            if (actions.isEmpty()) return
            val next = (state.actionSheetIndex + delta).floorMod(actions.size)
            _uiState.update { it.copy(actionSheetIndex = next) }
            return
        }

        val count = state.items.size
        if (count == 0) {
            if (state.mode is PaletteMode.Root && state.query.isBlank()) {
                val extensionItems = searchEngine.browseAllPluginItems()
                if (extensionItems.isNotEmpty()) {
                    val initialIndex = if (delta >= 0) 0 else extensionItems.lastIndex
                    _uiState.update {
                        it.copy(
                            items = extensionItems,
                            selectedIndex = initialIndex,
                            isActionSheetOpen = false,
                            actionSheetIndex = 0
                        )
                    }
                } else {
                    showToast("No extensions installed yet")
                }
            }
            return
        }
        val next = (state.selectedIndex + delta).floorMod(count)
        _uiState.update { it.copy(selectedIndex = next) }
    }

    fun onTabPressed() {
        val state = _uiState.value
        if (state.isActionSheetOpen) return
        val item = state.selectedItem ?: return

        // If selected row is a plugin entry, Tab directly enters Plugin Mode
        val primary = item.actions.firstOrNull()?.target
        if (primary is ActionTarget.EnterPlugin) {
            val plugin = pluginRegistry.findById(primary.pluginId)
            if (plugin != null) {
                enterPluginMode(plugin, primary.initialQuery)
                return
            }
        }

        val completion = item.autocompleteText
        if (!completion.isNullOrEmpty()) {
            onQueryChanged(completion)
        }
    }

    fun onEnterPressed() {
        val state = _uiState.value
        if (state.isActionSheetOpen) {
            val action = state.activeActions.getOrNull(state.actionSheetIndex)
            _uiState.update { it.copy(isActionSheetOpen = false) }
            if (action != null) {
                executeAction(action)
            }
            return
        }

        val primaryAction = state.primaryAction ?: return
        executeAction(primaryAction)
    }

    fun toggleActionSheet() {
        val state = _uiState.value
        if (state.activeActions.isEmpty()) return
        _uiState.update {
            it.copy(
                isActionSheetOpen = !it.isActionSheetOpen,
                actionSheetIndex = 0
            )
        }
    }

    fun closeActionSheet() {
        _uiState.update { it.copy(isActionSheetOpen = false, actionSheetIndex = 0) }
    }

    /**
     * Handles Escape key hierarchy:
     *  0. Close Quick Key & Alias editor dialog if open
     *  1. Close floating Action Sheet if open
     *  2. Exit Plugin Mode / Plugin Manager / Shortcuts back to Root
     *  3. Dismiss Activity window at Root level
     */
    fun onEscapePressed(): Boolean {
        val state = _uiState.value
        if (state.quickKeyEditorPluginId != null) {
            closeQuickKeyEditor()
            return true
        }
        if (state.isActionSheetOpen) {
            closeActionSheet()
            return true
        }
        if (state.mode !is PaletteMode.Root) {
            exitSpecialMode()
            return true
        }
        if (state.query.isEmpty() && state.items.isNotEmpty()) {
            _uiState.update {
                it.copy(
                    items = emptyList(),
                    selectedIndex = 0,
                    isActionSheetOpen = false,
                    actionSheetIndex = 0
                )
            }
            return true
        }
        _events.tryEmit(PaletteUiEvent.DismissWindow)
        return false
    }

    fun onBackspaceWhenEmpty() {
        val state = _uiState.value
        if (state.query.isEmpty() && state.mode !is PaletteMode.Root) {
            exitSpecialMode()
        }
    }

    fun executeAction(action: PaletteAction) {
        _uiState.update { it.copy(isActionSheetOpen = false) }
        when (val target = action.target) {
            is ActionTarget.EnterPlugin -> {
                val plugin = pluginRegistry.findById(target.pluginId)
                if (plugin != null) {
                    enterPluginMode(plugin, target.initialQuery)
                } else {
                    showToast("Plugin not found", isError = true)
                }
            }
            is ActionTarget.PluginCallback -> {
                val plugin = pluginRegistry.findById(target.pluginId) ?: return
                runPluginCallback(plugin, target.handlerId)
            }
            is ActionTarget.ToggleFavoritePlugin -> {
                toggleFavoritePlugin(target.pluginId)
            }
            is ActionTarget.OpenQuickKeyEditor -> {
                openQuickKeyEditor(target.pluginId)
            }
            is ActionTarget.ClearPluginShortcuts -> {
                clearPluginShortcuts(target.pluginId)
            }
            is ActionTarget.OpenPluginInSettings -> {
                openPluginInSettings(filterQuery = target.filterQuery)
            }
            is ActionTarget.RunBuiltInCommand -> handleBuiltInCommand(target.command)
            else -> {
                val outcome = actionPerformer.perform(target)
                outcome.toastMessage?.let { showToast(it, isError = outcome.isError) }
                if (outcome.shouldDismissWindow) {
                    _events.tryEmit(PaletteUiEvent.DismissWindow)
                }
            }
        }
    }

    private fun handleBuiltInCommand(command: BuiltInCommand) {
        when (command) {
            BuiltInCommand.RELOAD_PLUGINS -> reloadPlugins()
            BuiltInCommand.OPEN_PLUGIN_MANAGER -> openPluginInSettings(filterQuery = "")
            BuiltInCommand.OPEN_THEME_EDITOR -> openThemeEditor()
            BuiltInCommand.OPEN_SHORTCUTS -> {
                searchJob?.cancel()
                val allShortcuts = systemActionsProvider.getShortcutItems("")
                _uiState.update {
                    it.copy(
                        mode = PaletteMode.ShortcutsView,
                        query = "",
                        items = allShortcuts,
                        selectedIndex = 0,
                        isLoading = false,
                        isActionSheetOpen = false
                    )
                }
            }
            BuiltInCommand.PICK_EXTENSIONS_FOLDER -> {
                _events.tryEmit(PaletteUiEvent.LaunchFolderPicker)
            }
            BuiltInCommand.EXPORT_BACKUP -> requestExportBackup()
            BuiltInCommand.IMPORT_BACKUP -> requestImportBackup()
        }
    }

    fun reloadPlugins() {
        scope.launch {
            launch { fileProvider.refreshIndex(forceFullRescan = true) }
            val summary = pluginRegistry.reloadPlugins()
            _uiState.update {
                it.copy(
                    loadedPlugins = summary.plugins,
                    extensionsFolderLabel = summary.sourceDescription
                )
            }
            refreshVisibleRootItems()
            val noun = if (summary.plugins.size == 1) "plugin" else "plugins"
            showToast("Reloaded ${summary.plugins.size} $noun in ${summary.elapsedMs}ms")
        }
    }

    fun requestFolderPicker() {
        _events.tryEmit(PaletteUiEvent.LaunchFolderPicker)
    }

    fun onExtensionsFolderSelected(treeUriString: String?) {
        scope.launch {
            val summary = pluginRegistry.setCustomExtensionsTreeUri(treeUriString)
            _uiState.update {
                it.copy(
                    loadedPlugins = summary.plugins,
                    extensionsFolderLabel = summary.sourceDescription
                )
            }
            showToast("Loaded ${summary.plugins.size} plugins from selected folder (${summary.elapsedMs}ms)")
        }
    }

    fun getPluginPreferences(pluginId: String): Map<String, String> {
        return pluginRegistry.getPreferences(pluginId)
    }

    fun savePluginPreference(pluginId: String, key: String, value: String) {
        pluginRegistry.setPreference(pluginId, key, value)
        showToast("Saved plugin preference")
    }

    private fun runRootSearch(query: String) {
        searchJob?.cancel()
        if (query.isBlank()) {
            _uiState.update { it.copy(items = emptyList(), selectedIndex = 0, isLoading = false) }
            return
        }

        searchJob = scope.launch {
            delay(ROOT_SEARCH_DEBOUNCE_MS)
            val results = searchEngine.search(query)
            _uiState.update {
                it.copy(
                    items = results,
                    selectedIndex = 0,
                    isLoading = false
                )
            }
        }
    }

    private fun runPluginSearch(plugin: LoadedPlugin, query: String) {
        searchJob?.cancel()
        searchJob = scope.launch {
            if (query.isNotBlank()) {
                val needsNetwork = "network" in plugin.manifest.permissions
                delay(if (needsNetwork) NETWORK_PLUGIN_DEBOUNCE_MS else LOCAL_PLUGIN_DEBOUNCE_MS)
            }
            _uiState.update { it.copy(isLoading = true) }

            val prefs = pluginRegistry.getPreferences(plugin.manifest.id)
            val result = pluginRuntime.executeSearch(
                plugin = plugin,
                query = query,
                preferences = prefs,
                onToast = { title, isError -> showToast(title, isError) }
            )
            applyPluginResult(plugin, result)
        }
    }

    private fun runPluginCallback(plugin: LoadedPlugin, handlerId: String) {
        searchJob?.cancel()
        searchJob = scope.launch {
            _uiState.update { it.copy(isLoading = true) }
            val currentQuery = _uiState.value.query
            val prefs = pluginRegistry.getPreferences(plugin.manifest.id)
            val result = pluginRuntime.executeAction(
                plugin = plugin,
                handlerId = handlerId,
                query = currentQuery,
                preferences = prefs,
                onToast = { title, isError -> showToast(title, isError) }
            )
            if (result != null) {
                val shouldClearQuery = handlerId.startsWith("add:") ||
                    handlerId.startsWith("save:") ||
                    handlerId.startsWith("pin:") ||
                    handlerId.startsWith("create:") ||
                    handlerId == "clear_all" ||
                    handlerId == "clear_history"
                if (shouldClearQuery) {
                    _uiState.update { it.copy(query = "") }
                }
                applyPluginResult(plugin, result, preserveSelection = !shouldClearQuery)
            } else {
                _uiState.update { it.copy(isLoading = false) }
            }
        }
    }

    private fun applyPluginResult(
        plugin: LoadedPlugin,
        result: PluginViewResult,
        preserveSelection: Boolean = false
    ) {
        when (result) {
            is PluginViewResult.ListView -> {
                _uiState.update { state ->
                    val updatedMode = if (state.mode is PaletteMode.PluginMode) {
                        state.mode.copy(placeholder = result.placeholder ?: state.mode.placeholder)
                    } else {
                        state.mode
                    }
                    val nextIndex = if (preserveSelection && result.items.isNotEmpty()) {
                        state.selectedIndex.coerceIn(0, result.items.lastIndex)
                    } else {
                        0
                    }
                    state.copy(
                        mode = updatedMode,
                        items = result.items,
                        selectedIndex = nextIndex,
                        isLoading = false,
                        standaloneDetailMarkdown = null,
                        standaloneDetailActions = emptyList()
                    )
                }
            }
            is PluginViewResult.DetailView -> {
                _uiState.update {
                    it.copy(
                        items = emptyList(),
                        isLoading = false,
                        standaloneDetailMarkdown = result.markdown,
                        standaloneDetailActions = result.actions
                    )
                }
            }
            is PluginViewResult.ToastView -> {
                _uiState.update { it.copy(isLoading = false) }
                showToast(result.title, isError = result.isError)
            }
            is PluginViewResult.ErrorView -> {
                _uiState.update { it.copy(isLoading = false) }
                showToast("${plugin.manifest.name}: ${result.message}", isError = true)
            }
        }
    }

    fun showToast(message: String, isError: Boolean = false) {
        val toast = ToastMessage(title = message, isError = isError)
        _uiState.update { it.copy(toast = toast) }
        toastJob?.cancel()
        toastJob = scope.launch {
            delay(2600L)
            _uiState.update { state ->
                if (state.toast?.id == toast.id) state.copy(toast = null) else state
            }
        }
    }

    private fun Int.floorMod(modulus: Int): Int {
        val r = this % modulus
        return if (r < 0) r + modulus else r
    }

    companion object {
        private const val ROOT_SEARCH_DEBOUNCE_MS = 45L
        private const val LOCAL_PLUGIN_DEBOUNCE_MS = 60L
        private const val NETWORK_PLUGIN_DEBOUNCE_MS = 200L
    }
}
