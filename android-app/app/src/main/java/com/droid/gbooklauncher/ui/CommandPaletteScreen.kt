package com.droid.gbooklauncher.ui

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.util.LruCache
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.VectorConverter
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.InsertDriveFile
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.Apps
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.BatteryChargingFull
import androidx.compose.material.icons.rounded.Bluetooth
import androidx.compose.material.icons.rounded.BrightnessHigh
import androidx.compose.material.icons.rounded.Calculate
import androidx.compose.material.icons.rounded.Category
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.Contrast
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Extension
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.FolderZip
import androidx.compose.material.icons.rounded.FontDownload
import androidx.compose.material.icons.rounded.Gradient
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Keyboard
import androidx.compose.material.icons.rounded.Movie
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.PictureAsPdf
import androidx.compose.material.icons.rounded.PlayCircle
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Storage
import androidx.compose.material.icons.rounded.Straighten
import androidx.compose.material.icons.rounded.SwapHoriz
import androidx.compose.material.icons.rounded.TableChart
import androidx.compose.material.icons.rounded.TextFields
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.Wifi
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.VerticalDivider
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isAltPressed
import androidx.compose.ui.input.key.isCtrlPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.droid.gbooklauncher.model.ActionTarget
import com.droid.gbooklauncher.model.PaletteAction
import com.droid.gbooklauncher.model.PaletteItem
import com.droid.gbooklauncher.model.ToastMessage
import com.droid.gbooklauncher.plugin.LoadedPlugin
import com.droid.gbooklauncher.security.PrivacySettings
import com.droid.gbooklauncher.ui.components.ActionSheetOverlay
import com.droid.gbooklauncher.ui.components.MarkdownPreviewPane
import com.droid.gbooklauncher.ui.components.PixelGoogleGIcon
import com.droid.gbooklauncher.ui.components.PluginManagerView
import com.droid.gbooklauncher.ui.components.QuickKeyEditorDialog
import com.droid.gbooklauncher.ui.components.ThemeEditorView
import com.droid.gbooklauncher.ui.components.resolveEffectiveIconKey
import com.droid.gbooklauncher.ui.components.resolveResultIconTint
import com.droid.gbooklauncher.ui.theme.SavedIconPalette
import com.droid.gbooklauncher.ui.theme.AnimationSpeed
import com.droid.gbooklauncher.ui.theme.LeadingIconStyle
import com.droid.gbooklauncher.ui.theme.PaletteThemeConfig
import com.droid.gbooklauncher.ui.theme.ThemePreset
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

internal object AppIconCache {
    private val cache = LruCache<String, ImageBitmap>(64)

    fun get(pkg: String): ImageBitmap? = cache.get(pkg)
    fun put(pkg: String, bmp: ImageBitmap) {
        cache.put(pkg, bmp)
    }
    fun clear() {
        cache.evictAll()
    }
}

@Composable
fun CommandPaletteScreen(
    uiState: PaletteUiState,
    isBlurEnabled: Boolean,
    themeConfig: PaletteThemeConfig = PaletteThemeConfig(),
    privacySettings: PrivacySettings = PrivacySettings(),
    compactHeight: Dp = 64.dp,
    expandedHeight: Dp = 540.dp,
    onBeforeExpand: () -> Unit = {},
    onAfterExpandSettled: () -> Unit = {},
    onBeforeCollapse: () -> Unit = {},
    onAfterCollapseSettled: () -> Unit = {},
    onQueryChanged: (String) -> Unit,
    onMoveSelection: (Int) -> Unit,
    onSelectIndex: (Int) -> Unit,
    onTabPressed: () -> Unit,
    onEnterPressed: () -> Unit,
    onToggleActionSheet: () -> Unit,
    onCloseActionSheet: () -> Unit,
    onEscapePressed: () -> Unit,
    onBackspaceEmpty: () -> Unit,
    onExitSpecialMode: () -> Unit,
    onExecuteAction: (PaletteAction) -> Unit,
    onOpenPlugin: (LoadedPlugin) -> Unit,
    onToggleFavoritePlugin: (String) -> Unit = {},
    onSetPluginQuickKey: (pluginId: String, letter: String?) -> Unit = { _, _ -> },
    onSetPluginAlias: (pluginId: String, alias: String?) -> Unit = { _, _ -> },
    onSavePluginShortcuts: (pluginId: String, letter: String?, alias: String?) -> Unit = { _, _, _ -> },
    onClearPluginShortcuts: (pluginId: String) -> Unit = {},
    onCloseQuickKeyEditor: () -> Unit = {},
    onToggleFavoriteActivePlugin: () -> Boolean = { false },
    onOpenQuickKeyEditorActivePlugin: () -> Boolean = { false },
    onOpenSettingsActivePlugin: () -> Boolean = { false },
    onLaunchFavoriteSlot: (Int) -> Boolean = { false },
    onLaunchCustomQuickKey: (String) -> Boolean = { false },
    onReloadPlugins: () -> Unit,
    onSelectExtensionsFolder: () -> Unit,
    onManageFileAccess: () -> Unit = {},
    onOpenKeyboardSettings: () -> Unit = {},
    onOpenAppInfo: () -> Unit = {},
    onOpenThemeEditor: () -> Unit = {},
    onApplyThemePreset: (ThemePreset) -> Unit = {},
    onUpdateTheme: ((PaletteThemeConfig) -> PaletteThemeConfig) -> Unit = {},
    onResetTheme: () -> Unit = {},
    onUpdatePrivacy: ((PrivacySettings) -> PrivacySettings) -> Unit = {},
    onExportBackup: () -> Unit = {},
    onImportBackup: () -> Unit = {},
    getPluginPreferences: (String) -> Map<String, String>,
    onSavePluginPreference: (pluginId: String, key: String, value: String) -> Unit,
    modifier: Modifier = Modifier
) {
    val focusRequester = remember { FocusRequester() }
    val listState = rememberLazyListState()
    val animatedHeight = remember { Animatable(compactHeight, Dp.VectorConverter) }

    LaunchedEffect(Unit) {
        try {
            focusRequester.requestFocus()
        } catch (_: Exception) {
            // Safe fallback if window focus is not ready yet
        }
    }

    LaunchedEffect(uiState.quickKeyEditorPluginId) {
        if (uiState.quickKeyEditorPluginId == null &&
            uiState.mode !is PaletteMode.PluginManager &&
            uiState.mode !is PaletteMode.ThemeEditor
        ) {
            try {
                focusRequester.requestFocus()
            } catch (_: Exception) {
                // Safe fallback
            }
        }
    }

    LaunchedEffect(uiState.isExpanded, expandedHeight, themeConfig.animationSpeed) {
        if (uiState.isExpanded) {
            onBeforeExpand()
            if (themeConfig.animationSpeed == AnimationSpeed.INSTANT) {
                animatedHeight.snapTo(expandedHeight)
            } else {
                // Wait 1 frame so WindowManager commits the expanded surface before spring motion starts
                withFrameNanos { }
                animatedHeight.animateTo(
                    targetValue = expandedHeight,
                    animationSpec = spring(
                        dampingRatio = 0.85f,
                        stiffness = themeConfig.animationSpeed.stiffness
                    )
                )
            }
            onAfterExpandSettled()
        } else if (animatedHeight.value > compactHeight) {
            onBeforeCollapse()
            if (themeConfig.animationSpeed == AnimationSpeed.INSTANT) {
                animatedHeight.snapTo(compactHeight)
            } else {
                animatedHeight.animateTo(
                    targetValue = compactHeight,
                    animationSpec = spring(
                        dampingRatio = 0.85f,
                        stiffness = themeConfig.animationSpeed.stiffness
                    )
                )
            }
            onAfterCollapseSettled()
        }
    }

    LaunchedEffect(uiState.selectedIndex, uiState.items.size) {
        if (uiState.items.isNotEmpty() && uiState.selectedIndex in uiState.items.indices) {
            listState.animateScrollToItem(uiState.selectedIndex)
        }
    }

    val showBody = uiState.isExpanded || animatedHeight.value > compactHeight + 2.dp
    val expandedBodyTotalHeight = (expandedHeight - compactHeight).coerceAtLeast(220.dp)
    val cornerRadius by animateDpAsState(
        targetValue = if (showBody) {
            themeConfig.cornerStyle.expandedRadiusDp.dp
        } else {
            themeConfig.cornerStyle.collapsedRadiusDp.dp
        },
        animationSpec = spring(dampingRatio = 0.88f, stiffness = 1000f),
        label = "pillCornerRadius"
    )
    val cardShape = RoundedCornerShape(cornerRadius)
    val surfaceAlpha = if (isBlurEnabled) {
        themeConfig.glassOpacity
    } else {
        themeConfig.glassOpacity.coerceAtLeast(0.92f)
    }
    val glassSurfaceColor = MaterialTheme.colorScheme.surfaceContainerHigh.copy(alpha = surfaceAlpha)
    val specularBorderBrush = Brush.verticalGradient(
        colors = listOf(
            Color.White.copy(alpha = themeConfig.borderGlow),
            MaterialTheme.colorScheme.outlineVariant.copy(alpha = (themeConfig.borderGlow * 0.65f).coerceIn(0f, 1f))
        )
    )

    val subtleTopSheen = Brush.verticalGradient(
        colors = listOf(
            Color.White.copy(alpha = if (isBlurEnabled) themeConfig.borderGlow * 0.28f else 0.04f),
            Color.Transparent
        )
    )

    Box(
        modifier = modifier
            .widthIn(max = 780.dp)
            .fillMaxSize()
            .onPreviewKeyEvent { keyEvent ->
                if (keyEvent.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false

                // While inline Quick Key & Alias dialog is open, only Escape is intercepted here
                if (uiState.quickKeyEditorPluginId != null) {
                    if (keyEvent.key == Key.Escape) {
                        onCloseQuickKeyEditor()
                        return@onPreviewKeyEvent true
                    }
                    return@onPreviewKeyEvent false
                }

                // Instant Quick Keys: Alt+1..9 (top ★ favorites) & Alt+A..Z (custom extension hotkeys)
                val allowQuickKeys = uiState.mode !is PaletteMode.PluginManager &&
                    uiState.mode !is PaletteMode.ThemeEditor
                if (allowQuickKeys && keyEvent.isAltPressed && !keyEvent.isCtrlPressed) {
                    val slotIdx = keyToFavoriteSlotIndex(keyEvent.key)
                    if (slotIdx != null) {
                        return@onPreviewKeyEvent onLaunchFavoriteSlot(slotIdx)
                    }
                    val letter = keyToAsciiLetter(keyEvent.key)
                    if (letter != null) {
                        return@onPreviewKeyEvent onLaunchCustomQuickKey(letter)
                    }
                }

                // Direct Extension Control Shortcuts (also discoverable in Ctrl+K Action Sheet)
                if (allowQuickKeys && keyEvent.isCtrlPressed && !keyEvent.isAltPressed) {
                    when (keyEvent.key) {
                        Key.F -> if (onToggleFavoriteActivePlugin()) return@onPreviewKeyEvent true
                        Key.H -> if (onOpenQuickKeyEditorActivePlugin()) return@onPreviewKeyEvent true
                        Key.Comma -> if (onOpenSettingsActivePlugin()) return@onPreviewKeyEvent true
                        Key.R -> {
                            onReloadPlugins()
                            return@onPreviewKeyEvent true
                        }
                    }
                }

                when {
                    keyEvent.key == Key.DirectionDown -> {
                        onMoveSelection(+1)
                        true
                    }
                    keyEvent.key == Key.DirectionUp -> {
                        onMoveSelection(-1)
                        true
                    }
                    keyEvent.key == Key.Tab -> {
                        onTabPressed()
                        true
                    }
                    (keyEvent.key == Key.K && keyEvent.isCtrlPressed) ||
                        ((keyEvent.key == Key.Enter || keyEvent.key == Key.NumPadEnter) && keyEvent.isAltPressed) -> {
                        onToggleActionSheet()
                        true
                    }
                    keyEvent.key == Key.Enter || keyEvent.key == Key.NumPadEnter -> {
                        onEnterPressed()
                        true
                    }
                    keyEvent.key == Key.Escape -> {
                        onEscapePressed()
                        true
                    }
                    keyEvent.key == Key.Backspace && uiState.query.isEmpty() && uiState.mode !is PaletteMode.Root -> {
                        onBackspaceEmpty()
                        true
                    }
                    else -> false
                }
            },
        contentAlignment = Alignment.TopCenter
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .height(animatedHeight.value)
                .clip(cardShape)
                .background(glassSurfaceColor)
                .background(subtleTopSheen)
                .border(width = 1.dp, brush = specularBorderBrush, shape = cardShape)
        ) {
            // 1. Pixel-Style Floating Command Search Bar
            SearchHeaderBar(
                uiState = uiState,
                themeConfig = themeConfig,
                focusRequester = focusRequester,
                onQueryChanged = onQueryChanged,
                onExitSpecialMode = onExitSpecialMode
            )

            // 2. Fixed-layout Expandable Content revealed smoothly from top inside clipped card
            if (showBody) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f)
                        .clipToBounds()
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .wrapContentHeight(align = Alignment.Top, unbounded = true)
                            .height(expandedBodyTotalHeight)
                    ) {
                        HorizontalDivider(
                            color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.28f)
                        )

                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .weight(1f)
                        ) {
                            when (uiState.mode) {
                                is PaletteMode.PluginManager -> {
                                    PluginManagerView(
                                        plugins = uiState.loadedPlugins,
                                        favoritePluginIds = uiState.favoritePluginIds,
                                        customQuickKeys = uiState.customQuickKeys,
                                        customAliases = uiState.customAliases,
                                        folderLabel = uiState.extensionsFolderLabel,
                                        initialFilter = uiState.pluginManagerInitialFilter,
                                        hasAllFilesAccess = uiState.hasAllFilesAccess,
                                        privacySettings = privacySettings,
                                        categoryIconColors = themeConfig.categoryIconColors,
                                        savedIconPalettes = themeConfig.savedIconPalettes,
                                        onApplyIconPaletteColors = { colors ->
                                            onUpdateTheme { it.copy(categoryIconColors = colors) }
                                        },
                                        onSelectCategoryIconRawColor = { category, rawValue ->
                                            onUpdateTheme { cfg ->
                                                val next = cfg.categoryIconColors.toMutableMap()
                                                if (rawValue.isNullOrBlank()) {
                                                    next.remove(category.name)
                                                } else {
                                                    next[category.name] = rawValue
                                                }
                                                cfg.copy(categoryIconColors = next)
                                            }
                                        },
                                        onSaveCustomIconPalette = { name, colors ->
                                            onUpdateTheme { cfg ->
                                                val newPalette = SavedIconPalette(
                                                    id = "pal_${System.currentTimeMillis()}",
                                                    name = name,
                                                    colors = colors
                                                )
                                                cfg.copy(savedIconPalettes = cfg.savedIconPalettes + newPalette)
                                            }
                                        },
                                        onDeleteCustomIconPalette = { paletteId ->
                                            onUpdateTheme { cfg ->
                                                cfg.copy(
                                                    savedIconPalettes = cfg.savedIconPalettes.filterNot { it.id == paletteId }
                                                )
                                            }
                                        },
                                        onResetCategoryIconColors = {
                                            onUpdateTheme { it.copy(categoryIconColors = emptyMap()) }
                                        },
                                        getPreferences = getPluginPreferences,
                                        onSavePreference = onSavePluginPreference,
                                        onOpenPlugin = onOpenPlugin,
                                        onToggleFavorite = onToggleFavoritePlugin,
                                        onSetQuickKey = onSetPluginQuickKey,
                                        onSetAlias = onSetPluginAlias,
                                        onSelectFolder = onSelectExtensionsFolder,
                                        onReloadPlugins = onReloadPlugins,
                                        onManageFileAccess = onManageFileAccess,
                                        onOpenKeyboardSettings = onOpenKeyboardSettings,
                                        onOpenAppInfo = onOpenAppInfo,
                                        onOpenThemeEditor = onOpenThemeEditor,
                                        onUpdatePrivacy = onUpdatePrivacy,
                                        onExportBackup = onExportBackup,
                                        onImportBackup = onImportBackup
                                    )
                                }
                                is PaletteMode.ThemeEditor -> {
                                    ThemeEditorView(
                                        themeConfig = themeConfig,
                                        onApplyPreset = onApplyThemePreset,
                                        onUpdateTheme = onUpdateTheme,
                                        onResetDefaults = onResetTheme,
                                        onExportBackup = onExportBackup,
                                        onImportBackup = onImportBackup
                                    )
                                }
                                else -> {
                                    ResultsBody(
                                        uiState = uiState,
                                        themeConfig = themeConfig,
                                        listState = listState,
                                        onSelectIndex = onSelectIndex,
                                        onActivateItem = { idx ->
                                            onSelectIndex(idx)
                                            val action = uiState.items.getOrNull(idx)?.actions?.firstOrNull()
                                            if (action != null) onExecuteAction(action)
                                        },
                                        onCopyText = { text ->
                                            onExecuteAction(
                                                PaletteAction(
                                                    title = "Copy",
                                                    target = ActionTarget.CopyText(text, "Copied $text")
                                                )
                                            )
                                        },
                                        onSetQuery = onQueryChanged
                                    )
                                }
                            }

                            // Floating Material 3 Action Sheet (`Ctrl + K` / `Alt + Enter`)
                            androidx.compose.animation.AnimatedVisibility(
                                visible = uiState.isActionSheetOpen && uiState.activeActions.isNotEmpty(),
                                enter = fadeIn(),
                                exit = fadeOut(),
                                modifier = Modifier
                                    .align(Alignment.BottomEnd)
                                    .padding(12.dp)
                            ) {
                                ActionSheetOverlay(
                                    itemTitle = uiState.selectedItem?.title
                                        ?: (uiState.mode as? PaletteMode.PluginMode)?.plugin?.manifest?.name
                                        ?: "Actions",
                                    actions = uiState.activeActions,
                                    selectedIndex = uiState.actionSheetIndex,
                                    onActionClicked = onExecuteAction,
                                    onDismiss = onCloseActionSheet
                                )
                            }

                            // Inline Quick Key (`Alt+A–Z`) & Alias Editor Modal (`Ctrl + K` / `Ctrl + H`)
                            val editorPlugin = remember(uiState.quickKeyEditorPluginId, uiState.loadedPlugins) {
                                val id = uiState.quickKeyEditorPluginId ?: return@remember null
                                uiState.loadedPlugins.firstOrNull { it.manifest.id == id }
                            }
                            if (editorPlugin != null) {
                                val editorFavSlot = remember(
                                    editorPlugin.manifest.id,
                                    uiState.loadedPlugins,
                                    uiState.favoritePluginIds
                                ) {
                                    if (editorPlugin.manifest.id !in uiState.favoritePluginIds) null
                                    else {
                                        val idx = uiState.loadedPlugins
                                            .filter { it.manifest.id in uiState.favoritePluginIds }
                                            .sortedBy { it.manifest.name.lowercase() }
                                            .indexOfFirst { it.manifest.id == editorPlugin.manifest.id }
                                        if (idx in 0..8) idx + 1 else null
                                    }
                                }
                                QuickKeyEditorDialog(
                                    plugin = editorPlugin,
                                    allPlugins = uiState.loadedPlugins,
                                    currentQuickKey = uiState.customQuickKeys[editorPlugin.manifest.id],
                                    currentAlias = uiState.customAliases[editorPlugin.manifest.id],
                                    favoriteSlot = editorFavSlot,
                                    customQuickKeys = uiState.customQuickKeys,
                                    customAliases = uiState.customAliases,
                                    onSave = { letter, alias ->
                                        onSavePluginShortcuts(editorPlugin.manifest.id, letter, alias)
                                    },
                                    onClear = {
                                        onClearPluginShortcuts(editorPlugin.manifest.id)
                                    },
                                    onDismiss = onCloseQuickKeyEditor
                                )
                            }
                        }

                        // 3. Footer Bar with Active Hints & Shortcut Badges
                        if (themeConfig.showFooterHints) {
                            HorizontalDivider(
                                color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.25f)
                            )
                            FooterBar(
                                uiState = uiState,
                                onRunPrimary = onEnterPressed,
                                onToggleActions = onToggleActionSheet
                            )
                        }
                    }
                }
            }
        }

        // Floating Toast Notification Pill
        AnimatedVisibility(
            visible = uiState.toast != null,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(top = 12.dp, end = 16.dp)
        ) {
            uiState.toast?.let { toast ->
                ToastPill(toast = toast)
            }
        }
    }
}

private fun keyToFavoriteSlotIndex(key: Key): Int? = when (key) {
    Key.One, Key.NumPad1 -> 0
    Key.Two, Key.NumPad2 -> 1
    Key.Three, Key.NumPad3 -> 2
    Key.Four, Key.NumPad4 -> 3
    Key.Five, Key.NumPad5 -> 4
    Key.Six, Key.NumPad6 -> 5
    Key.Seven, Key.NumPad7 -> 6
    Key.Eight, Key.NumPad8 -> 7
    Key.Nine, Key.NumPad9 -> 8
    else -> null
}

private fun keyToAsciiLetter(key: Key): String? = when (key) {
    Key.A -> "A"
    Key.B -> "B"
    Key.C -> "C"
    Key.D -> "D"
    Key.E -> "E"
    Key.F -> "F"
    Key.G -> "G"
    Key.H -> "H"
    Key.I -> "I"
    Key.J -> "J"
    Key.K -> "K"
    Key.L -> "L"
    Key.M -> "M"
    Key.N -> "N"
    Key.O -> "O"
    Key.P -> "P"
    Key.Q -> "Q"
    Key.R -> "R"
    Key.S -> "S"
    Key.T -> "T"
    Key.U -> "U"
    Key.V -> "V"
    Key.W -> "W"
    Key.X -> "X"
    Key.Y -> "Y"
    Key.Z -> "Z"
    else -> null
}

@Composable
private fun SearchHeaderBar(
    uiState: PaletteUiState,
    themeConfig: PaletteThemeConfig,
    focusRequester: FocusRequester,
    onQueryChanged: (String) -> Unit,
    onExitSpecialMode: () -> Unit
) {
    val iconTint = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.82f)

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(64.dp)
            .padding(horizontal = 22.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        // Customizable Leading Icon (Pixel G, Search Lens, or >_ Command Prompt)
        when (themeConfig.leadingIcon) {
            LeadingIconStyle.PIXEL_G -> PixelGoogleGIcon(size = 24.dp)
            LeadingIconStyle.SEARCH -> Icon(
                imageVector = Icons.Rounded.Search,
                contentDescription = "Search",
                tint = MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(23.dp)
            )
            LeadingIconStyle.COMMAND -> Text(
                text = ">_",
                style = MaterialTheme.typography.titleMedium.copy(
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp
                ),
                color = MaterialTheme.colorScheme.primary
            )
        }

        Spacer(modifier = Modifier.width(14.dp))

        // Material 3 Mode Chip Pill (Plugin Mode / Settings / Theme / Shortcuts)
        when (val mode = uiState.mode) {
            is PaletteMode.PluginMode -> {
                ModeChipPill(
                    label = mode.plugin.manifest.name,
                    keyword = mode.plugin.manifest.keyword,
                    onClear = onExitSpecialMode
                )
                Spacer(modifier = Modifier.width(10.dp))
            }
            is PaletteMode.PluginManager -> {
                ModeChipPill(
                    label = "Settings",
                    keyword = "Palette",
                    onClear = onExitSpecialMode
                )
                Spacer(modifier = Modifier.width(10.dp))
            }
            is PaletteMode.ThemeEditor -> {
                ModeChipPill(
                    label = "Theme",
                    keyword = themeConfig.preset.displayName,
                    onClear = onExitSpecialMode
                )
                Spacer(modifier = Modifier.width(10.dp))
            }
            is PaletteMode.ShortcutsView -> {
                ModeChipPill(
                    label = "Shortcuts",
                    keyword = "Action+Caps",
                    onClear = onExitSpecialMode
                )
                Spacer(modifier = Modifier.width(10.dp))
            }
            is PaletteMode.Root -> Unit
        }

        val placeholder = when (val mode = uiState.mode) {
            is PaletteMode.Root -> themeConfig.customPlaceholder
            is PaletteMode.PluginMode -> mode.placeholder ?: "Search ${mode.plugin.manifest.name}…"
            is PaletteMode.PluginManager -> "Palette Settings & Extensions (Esc to return)"
            is PaletteMode.ThemeEditor -> "Customize Palette theme & behavior (Esc to return)"
            is PaletteMode.ShortcutsView -> "Filter Googlebook OS keyboard shortcuts…"
        }

        Box(
            modifier = Modifier.weight(1f),
            contentAlignment = Alignment.CenterStart
        ) {
            if (uiState.query.isEmpty() && placeholder.isNotEmpty()) {
                Text(
                    text = placeholder,
                    style = MaterialTheme.typography.bodyLarge.copy(fontSize = 17.sp),
                    color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.55f),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            BasicTextField(
                value = uiState.query,
                onValueChange = onQueryChanged,
                enabled = uiState.mode !is PaletteMode.PluginManager && uiState.mode !is PaletteMode.ThemeEditor,
                singleLine = true,
                textStyle = MaterialTheme.typography.bodyLarge.copy(
                    fontSize = 17.sp,
                    color = MaterialTheme.colorScheme.onSurface
                ),
                cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
                modifier = Modifier
                    .fillMaxWidth()
                    .focusRequester(focusRequester)
            )
        }

        if (uiState.isLoading) {
            Spacer(modifier = Modifier.width(10.dp))
            CircularProgressIndicator(
                modifier = Modifier.size(18.dp),
                strokeWidth = 2.dp,
                color = MaterialTheme.colorScheme.primary
            )
        } else if (uiState.query.isNotEmpty()) {
            Spacer(modifier = Modifier.width(8.dp))
            Box(
                modifier = Modifier
                    .size(34.dp)
                    .clip(CircleShape)
                    .clickable { onQueryChanged("") },
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Rounded.Close,
                    contentDescription = "Clear query",
                    tint = iconTint,
                    modifier = Modifier.size(20.dp)
                )
            }
        }
    }
}

@Composable
private fun ModeChipPill(
    label: String,
    keyword: String,
    onClear: () -> Unit
) {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(100))
            .background(MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.85f))
            .border(
                width = 1.dp,
                color = MaterialTheme.colorScheme.primary.copy(alpha = 0.35f),
                shape = RoundedCornerShape(100)
            )
            .clickable { onClear() }
            .padding(horizontal = 10.dp, vertical = 5.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
            color = MaterialTheme.colorScheme.onPrimaryContainer
        )
        Text(
            text = keyword,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.72f)
        )
        Icon(
            imageVector = Icons.Rounded.Close,
            contentDescription = "Exit mode",
            tint = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.8f),
            modifier = Modifier.size(13.dp)
        )
    }
}

@Composable
private fun ResultsBody(
    uiState: PaletteUiState,
    themeConfig: PaletteThemeConfig,
    listState: androidx.compose.foundation.lazy.LazyListState,
    onSelectIndex: (Int) -> Unit,
    onActivateItem: (Int) -> Unit,
    onCopyText: (String) -> Unit,
    onSetQuery: (String) -> Unit
) {
    val activePluginId = (uiState.mode as? PaletteMode.PluginMode)?.plugin?.manifest?.id

    if (uiState.standaloneDetailMarkdown != null && uiState.items.isEmpty()) {
        MarkdownPreviewPane(
            markdown = uiState.standaloneDetailMarkdown,
            activePluginId = activePluginId,
            onCopyText = onCopyText,
            onSetQuery = onSetQuery,
            modifier = Modifier.fillMaxSize()
        )
        return
    }

    if (uiState.items.isEmpty()) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = if (uiState.isLoading) "Running plugin…" else "No matching results",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        return
    }

    val detailMarkdown = uiState.activeDetailMarkdown
    val selectedFilePreview = uiState.selectedItem?.filePreview
    val hasDetailPane = themeConfig.showPreviewPane &&
        (!detailMarkdown.isNullOrBlank() || selectedFilePreview != null)

    Row(modifier = Modifier.fillMaxSize()) {
        // Left Pane (100% when no detail preview, 45% when Markdown / Visual preview is active)
        LazyColumn(
            state = listState,
            modifier = Modifier
                .weight(if (hasDetailPane) 0.45f else 1f)
                .fillMaxHeight()
                .padding(horizontal = 10.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            itemsIndexed(
                items = uiState.items,
                key = { index, item -> "${item.id}#$index" }
            ) { index, item ->
                PaletteResultRow(
                    item = item,
                    isSelected = index == uiState.selectedIndex,
                    compact = hasDetailPane,
                    verticalPaddingDp = themeConfig.rowDensity.verticalPaddingDp,
                    categoryIconColors = themeConfig.categoryIconColors,
                    onClick = {
                        if (index == uiState.selectedIndex) {
                            onActivateItem(index)
                        } else {
                            onSelectIndex(index)
                        }
                    }
                )
            }
        }

        // Right Split Pane (55% Visual File/Folder, Markdown, or Color Preview)
        if (hasDetailPane) {
            VerticalDivider(
                color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.28f)
            )
            val selectedTarget = uiState.selectedItem?.actions?.firstOrNull()?.target
            val previewedPluginId = (selectedTarget as? ActionTarget.EnterPlugin)?.pluginId
            val previewedKeyword = uiState.selectedItem?.autocompleteText?.trim().orEmpty()
            val previewedFavorite = previewedPluginId != null && previewedPluginId in uiState.favoritePluginIds

            MarkdownPreviewPane(
                markdown = detailMarkdown.orEmpty(),
                colorSwatchArgb = uiState.selectedItem?.colorSwatchArgb,
                filePreview = selectedFilePreview,
                activePluginId = activePluginId,
                previewedPluginId = previewedPluginId,
                previewedPluginKeyword = previewedKeyword,
                previewedPluginFavorite = previewedFavorite,
                selectedItemTitle = uiState.selectedItem?.title.orEmpty(),
                onCopyText = onCopyText,
                onSetQuery = onSetQuery,
                modifier = Modifier
                    .weight(0.55f)
                    .fillMaxHeight()
            )
        }
    }
}

@Composable
private fun PaletteResultRow(
    item: PaletteItem,
    isSelected: Boolean,
    compact: Boolean,
    verticalPaddingDp: Int = 9,
    categoryIconColors: Map<String, String> = emptyMap(),
    onClick: () -> Unit
) {
    val pillColor by animateColorAsState(
        targetValue = if (isSelected) {
            MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.65f)
        } else {
            Color.Transparent
        },
        animationSpec = spring(stiffness = Spring.StiffnessMediumLow),
        label = "rowPillColor"
    )
    val rowShape = RoundedCornerShape(14.dp)

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(rowShape)
            .background(pillColor)
            .then(
                if (isSelected) {
                    Modifier.border(
                        width = 0.75.dp,
                        color = Color.White.copy(alpha = 0.22f),
                        shape = rowShape
                    )
                } else {
                    Modifier
                }
            )
            .clickable { onClick() }
            .padding(horizontal = 12.dp, vertical = verticalPaddingDp.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        LeadingResultGraphic(
            item = item,
            categoryIconColors = categoryIconColors
        )

        Spacer(modifier = Modifier.width(12.dp))

        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = item.title,
                style = MaterialTheme.typography.titleMedium,
                color = if (isSelected) {
                    MaterialTheme.colorScheme.onSecondaryContainer
                } else {
                    MaterialTheme.colorScheme.onSurface
                },
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            if (!item.subtitle.isNullOrBlank()) {
                Text(
                    text = item.subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = if (isSelected) {
                        MaterialTheme.colorScheme.onSecondaryContainer.copy(alpha = 0.78f)
                    } else {
                        MaterialTheme.colorScheme.onSurfaceVariant
                    },
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }

        // Trailing accessory chips & keyboard shortcut badge
        val shownAccessories = if (compact) item.accessories.take(1) else item.accessories.take(2)
        if (shownAccessories.isNotEmpty()) {
            Spacer(modifier = Modifier.width(8.dp))
            Row(
                horizontalArrangement = Arrangement.spacedBy(5.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                shownAccessories.forEach { badge ->
                    Text(
                        text = badge,
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier
                            .clip(RoundedCornerShape(7.dp))
                            .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.45f))
                            .padding(horizontal = 6.dp, vertical = 3.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun LeadingResultGraphic(
    item: PaletteItem,
    categoryIconColors: Map<String, String> = emptyMap()
) {
    // Live Color Swatch for Hex Colors (#FF5722)
    if (item.colorSwatchArgb != null) {
        Box(
            modifier = Modifier
                .size(32.dp)
                .clip(CircleShape)
                .background(Color(item.colorSwatchArgb.toInt()))
                .border(1.5.dp, Color.White.copy(alpha = 0.6f), CircleShape)
        )
        return
    }

    // Real App Icon from PackageManager
    val pkg = item.appPackageName
    if (pkg != null) {
        val context = LocalContext.current
        val bitmap by produceState<ImageBitmap?>(initialValue = AppIconCache.get(pkg), pkg) {
            if (value == null) {
                val loaded = loadAppIconBitmap(context, pkg)
                if (loaded != null) {
                    AppIconCache.put(pkg, loaded)
                    value = loaded
                }
            }
        }
        val iconBmp = bitmap
        if (iconBmp != null) {
            Image(
                bitmap = iconBmp,
                contentDescription = item.title,
                modifier = Modifier
                    .size(32.dp)
                    .clip(RoundedCornerShape(8.dp))
            )
            return
        }
    }

    // Semantic 7-Color Material 3 Tonal Icon Badge (respects custom Settings overrides & hex palettes)
    val resolvedTint = resolveResultIconTint(item, categoryIconColors)
    val isDarkSurface = MaterialTheme.colorScheme.surface.luminance() < 0.5f
    val badgeShape = RoundedCornerShape(9.dp)
    Box(
        modifier = Modifier
            .size(32.dp)
            .clip(badgeShape)
            .background(resolvedTint.containerColor(isDarkSurface))
            .border(0.5.dp, resolvedTint.borderColor(isDarkSurface), badgeShape),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = iconForKey(resolveEffectiveIconKey(item)),
            contentDescription = null,
            tint = resolvedTint.foregroundColor(isDarkSurface),
            modifier = Modifier.size(18.dp)
        )
    }
}

private suspend fun loadAppIconBitmap(context: Context, packageName: String): ImageBitmap? =
    withContext(Dispatchers.IO) {
        try {
            val drawable = context.packageManager.getApplicationIcon(packageName)
            drawableToBitmap(drawable, 72)?.asImageBitmap()
        } catch (_: Exception) {
            null
        }
    }

private fun drawableToBitmap(drawable: Drawable, sizePx: Int): Bitmap? {
    if (drawable is BitmapDrawable && drawable.bitmap != null) {
        return drawable.bitmap
    }
    val bitmap = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    drawable.setBounds(0, 0, canvas.width, canvas.height)
    drawable.draw(canvas)
    return bitmap
}

private fun iconForKey(key: String?): ImageVector = when (key) {
    "calculate" -> Icons.Rounded.Calculate
    "swap_horiz" -> Icons.Rounded.SwapHoriz
    "palette" -> Icons.Rounded.Palette
    "auto_awesome" -> Icons.Rounded.AutoAwesome
    "contrast" -> Icons.Rounded.Contrast
    "gradient" -> Icons.Rounded.Gradient
    "shapes" -> Icons.Rounded.Category
    "visibility" -> Icons.Rounded.Visibility
    "font_download" -> Icons.Rounded.FontDownload
    "text_fields" -> Icons.Rounded.TextFields
    "straighten" -> Icons.Rounded.Straighten
    "apps" -> Icons.Rounded.Apps
    "picture_as_pdf" -> Icons.Rounded.PictureAsPdf
    "image" -> Icons.Rounded.Image
    "spreadsheet" -> Icons.Rounded.TableChart
    "video" -> Icons.Rounded.Movie
    "audio" -> Icons.Rounded.MusicNote
    "archive" -> Icons.Rounded.FolderZip
    "description", "notes" -> Icons.Rounded.Description
    "folder" -> Icons.Rounded.Folder
    "folder_open" -> Icons.Rounded.FolderOpen
    "insert_drive_file" -> Icons.AutoMirrored.Rounded.InsertDriveFile
    "code" -> Icons.Rounded.Code
    "public" -> Icons.Rounded.Public
    "play_circle" -> Icons.Rounded.PlayCircle
    "menu_book" -> Icons.AutoMirrored.Rounded.MenuBook
    "wifi" -> Icons.Rounded.Wifi
    "bluetooth" -> Icons.Rounded.Bluetooth
    "brightness" -> Icons.Rounded.BrightnessHigh
    "keyboard" -> Icons.Rounded.Keyboard
    "volume" -> Icons.AutoMirrored.Rounded.VolumeUp
    "battery" -> Icons.Rounded.BatteryChargingFull
    "storage" -> Icons.Rounded.Storage
    "settings" -> Icons.Rounded.Settings
    "refresh" -> Icons.Rounded.Refresh
    "extension" -> Icons.Rounded.Extension
    else -> Icons.Rounded.Search
}

@Composable
private fun FooterBar(
    uiState: PaletteUiState,
    onRunPrimary: () -> Unit,
    onToggleActions: () -> Unit
) {
    val primaryTitle = uiState.primaryAction?.title
    val hasSecondary = uiState.activeActions.size > 1
    val hasAutocomplete = !uiState.selectedItem?.autocompleteText.isNullOrBlank()

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(40.dp)
            .padding(horizontal = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(
                text = "Palette",
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.72f)
            )
            if (hasAutocomplete) {
                ShortcutHint(label = "Autocomplete", keycap = "Tab")
            }
        }

        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            if (primaryTitle != null) {
                ShortcutHint(
                    label = primaryTitle,
                    keycap = "↵",
                    onClick = onRunPrimary
                )
            }
            if (hasSecondary || uiState.activeActions.isNotEmpty()) {
                ShortcutHint(
                    label = "Actions",
                    keycap = "Ctrl+K",
                    onClick = onToggleActions
                )
            }
            ShortcutHint(
                label = if (uiState.mode is PaletteMode.Root) "Close" else "Back",
                keycap = "Esc"
            )
        }
    }
}

@Composable
private fun ShortcutHint(
    label: String,
    keycap: String,
    onClick: (() -> Unit)? = null
) {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(8.dp))
            .then(if (onClick != null) Modifier.clickable { onClick() } else Modifier)
            .padding(horizontal = 4.dp, vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Text(
            text = keycap,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurface,
            modifier = Modifier
                .clip(RoundedCornerShape(5.dp))
                .background(MaterialTheme.colorScheme.surfaceContainerHighest.copy(alpha = 0.75f))
                .padding(horizontal = 5.dp, vertical = 2.dp)
        )
    }
}

@Composable
private fun ToastPill(toast: ToastMessage) {
    val bg = if (toast.isError) {
        MaterialTheme.colorScheme.errorContainer
    } else {
        MaterialTheme.colorScheme.primaryContainer
    }
    val fg = if (toast.isError) {
        MaterialTheme.colorScheme.onErrorContainer
    } else {
        MaterialTheme.colorScheme.onPrimaryContainer
    }

    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(100))
            .background(bg)
            .border(1.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(100))
            .padding(horizontal = 12.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Icon(
            imageVector = if (toast.isError) Icons.Rounded.ErrorOutline else Icons.Rounded.CheckCircle,
            contentDescription = null,
            tint = fg,
            modifier = Modifier.size(16.dp)
        )
        Text(
            text = toast.title,
            style = MaterialTheme.typography.labelMedium,
            color = fg
        )
    }
}
