package com.droid.gbooklauncher

import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.ShapeDrawable
import android.graphics.drawable.shapes.RoundRectShape
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.util.TypedValue
import android.view.Display
import android.view.Gravity
import android.view.MotionEvent
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.unit.dp
import androidx.lifecycle.lifecycleScope
import com.droid.gbooklauncher.action.AndroidActionExecutor
import com.droid.gbooklauncher.backup.PaletteBackupManager
import com.droid.gbooklauncher.evaluator.InlineEvaluator
import com.droid.gbooklauncher.plugin.QuickJsPluginHost
import com.droid.gbooklauncher.search.SearchEngine
import com.droid.gbooklauncher.search.SystemActionsProvider
import com.droid.gbooklauncher.search.WebBangProvider
import com.droid.gbooklauncher.ui.AppIconCache
import com.droid.gbooklauncher.ui.CommandPaletteScreen
import com.droid.gbooklauncher.ui.PaletteMode
import com.droid.gbooklauncher.ui.PaletteUiEvent
import com.droid.gbooklauncher.ui.PaletteViewModel
import com.droid.gbooklauncher.ui.components.VisualPreviewCache
import com.droid.gbooklauncher.ui.theme.LiquidGlassTheme
import com.droid.gbooklauncher.ui.theme.PaletteThemeConfig
import java.util.function.Consumer
import kotlin.math.min

/**
 * Translucent, hardware-blurred floating Command Palette Activity for Googlebook OS.
 *
 * Dynamically applies user-configured Liquid Glass blur radius, backdrop dim, and
 * rounded corner radius from [AndroidThemeRepository] in real time while preserving
 * single-relayout 120fps expansion and collapse.
 */
class LauncherActivity : ComponentActivity() {

    private lateinit var viewModel: PaletteViewModel
    private lateinit var backupManager: PaletteBackupManager
    private val isCrossWindowBlurEnabledState = mutableStateOf(false)
    private val isWindowTransitioningState = mutableStateOf(false)
    private var blurEnabledListener: Consumer<Boolean>? = null
    private var resumedAtUptimeMs: Long = 0L

    private var targetWindowWidthPx: Int = 0
    private var compactWindowHeightPx: Int = 0
    private var expandedWindowHeightPx: Int = 0
    private var expandedWindowHeightDp: Float = EXPANDED_HEIGHT_DP
    private var currentWindowHeightPx: Int = 0
    private var isWindowCurrentlyExpanded: Boolean = false
    private var activeThemeConfig: PaletteThemeConfig = PaletteThemeConfig()
    private var lastAppliedCornerRadiusDp: Float = -1f
    private var lastAppliedBgBlurPx: Int = -1
    private var lastAppliedBehindBlurPx: Int = -1

    private val openExtensionsFolderLauncher =
        registerForActivityResult(ActivityResultContracts.OpenDocumentTree()) { uri ->
            if (uri != null) {
                try {
                    contentResolver.takePersistableUriPermission(
                        uri,
                        Intent.FLAG_GRANT_READ_URI_PERMISSION
                    )
                } catch (_: SecurityException) {
                    // Proceed with transient permission if persistable grant is unsupported
                }
                viewModel.onExtensionsFolderSelected(uri.toString())
            }
        }

    private val exportBackupLauncher =
        registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
            if (uri != null) {
                try {
                    val payload = backupManager.exportToJson()
                    contentResolver.openOutputStream(uri)?.bufferedWriter()?.use { it.write(payload) }
                    viewModel.showToast("Saved portable Palette backup")
                } catch (e: Exception) {
                    viewModel.showToast("Backup export failed: ${e.message}", isError = true)
                }
            }
        }

    private val importBackupLauncher =
        registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
            if (uri != null) {
                try {
                    val raw = contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
                    if (raw.isNullOrBlank()) {
                        viewModel.showToast("Selected backup file is empty", isError = true)
                    } else {
                        val summary = backupManager.importFromJson(raw)
                        viewModel.refreshFavoritePlugins()
                        val extLabel = if (summary.restoredPluginCount == 1) "extension" else "extensions"
                        viewModel.showToast("Restored theme, settings & ${summary.restoredPluginCount} $extLabel")
                    }
                } catch (e: Exception) {
                    viewModel.showToast("Invalid backup file: ${e.message}", isError = true)
                }
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        applyTopSlideTransitions()

        computeWindowMetrics()

        val appContext = applicationContext
        val runtime = PaletteRuntimeContainer.get(appContext)
        val themeRepository = runtime.themeRepository
        val privacyRepository = runtime.privacyRepository
        activeThemeConfig = themeRepository.themeConfig.value

        val appProvider = runtime.appProvider
        val fileProvider = runtime.fileProvider
        val systemActionsProvider = SystemActionsProvider()
        val webBangProvider = WebBangProvider()
        val pluginRepository = runtime.pluginRepository
        val pluginHost = QuickJsPluginHost(
            context = appContext,
            privacyStore = privacyRepository,
            activeDisplayIdProvider = {
                try {
                    display?.displayId ?: Display.DEFAULT_DISPLAY
                } catch (_: Exception) {
                    Display.DEFAULT_DISPLAY
                }
            },
            httpClient = runtime.httpClient
        )
        val actionExecutor = AndroidActionExecutor(this)
        val searchEngine = SearchEngine(
            inlineEvaluator = InlineEvaluator(),
            appProvider = appProvider,
            fileProvider = fileProvider,
            systemActionsProvider = systemActionsProvider,
            webBangProvider = webBangProvider,
            pluginRegistry = pluginRepository
        )

        backupManager = PaletteBackupManager(
            context = appContext,
            themeStore = themeRepository,
            privacyStore = privacyRepository,
            pluginRegistry = pluginRepository
        )

        viewModel = PaletteViewModel(
            searchEngine = searchEngine,
            appProvider = appProvider,
            fileProvider = fileProvider,
            systemActionsProvider = systemActionsProvider,
            pluginRegistry = pluginRepository,
            pluginRuntime = pluginHost,
            actionPerformer = actionExecutor,
            scope = lifecycleScope,
            themeStore = themeRepository,
            privacyStore = privacyRepository
        )
        viewModel.initialize()

        setContent {
            val uiState by viewModel.uiState.collectAsState()
            val themeConfig by viewModel.themeConfig.collectAsState()
            val privacySettings by viewModel.privacySettings.collectAsState()
            val isBlurEnabled by isCrossWindowBlurEnabledState
            val isWindowTransitioning by isWindowTransitioningState

            // Live-sync window blur radius, backdrop dim, and corner radius whenever user edits theme
            LaunchedEffect(themeConfig) {
                activeThemeConfig = themeConfig
                applyLiveThemeToWindow(themeConfig)
            }

            // Automatically protect sensitive views (Settings/API tokens, Clipboard History) with FLAG_SECURE
            LaunchedEffect(privacySettings.blockScreenCapture, uiState.mode) {
                val isSensitiveView = uiState.mode is PaletteMode.PluginManager ||
                    (uiState.mode is PaletteMode.PluginMode &&
                        (uiState.mode as PaletteMode.PluginMode).plugin.manifest.id == "clipboard-history")
                if (privacySettings.blockScreenCapture || isSensitiveView) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
                }
            }

            LaunchedEffect(Unit) {
                viewModel.events.collect { event ->
                    when (event) {
                        PaletteUiEvent.DismissWindow -> finish()
                        PaletteUiEvent.LaunchFolderPicker -> openExtensionsFolderLauncher.launch(null)
                        PaletteUiEvent.LaunchBackupExport ->
                            exportBackupLauncher.launch(backupManager.suggestedBackupFileName())
                        PaletteUiEvent.LaunchBackupImport ->
                            importBackupLauncher.launch(arrayOf("application/json", "*/*"))
                    }
                }
            }

            LiquidGlassTheme(themeConfig = themeConfig) {
                CommandPaletteScreen(
                    uiState = uiState,
                    isBlurEnabled = isBlurEnabled && !isWindowTransitioning,
                    themeConfig = themeConfig,
                    privacySettings = privacySettings,
                    compactHeight = COMPACT_HEIGHT_DP.dp,
                    expandedHeight = expandedWindowHeightDp.dp,
                    onBeforeExpand = { prepareWindowForExpansion() },
                    onAfterExpandSettled = { finishWindowExpansion() },
                    onBeforeCollapse = { prepareWindowForCollapse() },
                    onAfterCollapseSettled = { finishWindowCollapse() },
                    onQueryChanged = viewModel::onQueryChanged,
                    onMoveSelection = viewModel::moveSelection,
                    onSelectIndex = viewModel::onSelectIndex,
                    onTabPressed = viewModel::onTabPressed,
                    onEnterPressed = viewModel::onEnterPressed,
                    onToggleActionSheet = viewModel::toggleActionSheet,
                    onCloseActionSheet = viewModel::closeActionSheet,
                    onEscapePressed = { viewModel.onEscapePressed() },
                    onBackspaceEmpty = viewModel::onBackspaceWhenEmpty,
                    onExitSpecialMode = viewModel::exitSpecialMode,
                    onExecuteAction = viewModel::executeAction,
                    onOpenPlugin = { plugin -> viewModel.enterPluginMode(plugin) },
                    onToggleFavoritePlugin = viewModel::toggleFavoritePlugin,
                    onSetPluginQuickKey = viewModel::setPluginQuickKey,
                    onSetPluginAlias = viewModel::setPluginAlias,
                    onSavePluginShortcuts = viewModel::savePluginShortcuts,
                    onClearPluginShortcuts = viewModel::clearPluginShortcuts,
                    onCloseQuickKeyEditor = viewModel::closeQuickKeyEditor,
                    onToggleFavoriteActivePlugin = viewModel::toggleFavoriteForActivePlugin,
                    onOpenQuickKeyEditorActivePlugin = viewModel::openQuickKeyEditorForActivePlugin,
                    onOpenSettingsActivePlugin = viewModel::openSettingsForActivePlugin,
                    onLaunchFavoriteSlot = viewModel::launchFavoriteSlot,
                    onLaunchCustomQuickKey = viewModel::launchCustomQuickKey,
                    onReloadPlugins = viewModel::reloadPlugins,
                    onSelectExtensionsFolder = viewModel::requestFolderPicker,
                    onManageFileAccess = viewModel::openAllFilesSettings,
                    onOpenKeyboardSettings = viewModel::openKeyboardShortcutSettings,
                    onOpenAppInfo = { viewModel.openPaletteAppInfo(packageName) },
                    onOpenThemeEditor = viewModel::openThemeEditor,
                    onApplyThemePreset = viewModel::applyThemePreset,
                    onUpdateTheme = viewModel::updateTheme,
                    onResetTheme = viewModel::resetTheme,
                    onUpdatePrivacy = viewModel::updatePrivacySettings,
                    onExportBackup = viewModel::requestExportBackup,
                    onImportBackup = viewModel::requestImportBackup,
                    getPluginPreferences = viewModel::getPluginPreferences,
                    onSavePluginPreference = viewModel::savePluginPreference
                )
            }
        }

        configureLiquidGlassWindow()
    }

    override fun onStart() {
        super.onStart()
        if (::viewModel.isInitialized) {
            viewModel.onWindowStarted()
        }
    }

    override fun onResume() {
        super.onResume()
        resumedAtUptimeMs = SystemClock.uptimeMillis()
        if (::viewModel.isInitialized) {
            viewModel.onWindowResumed()
        }
    }

    override fun onStop() {
        if (::viewModel.isInitialized) {
            viewModel.onWindowStopped()
        }
        super.onStop()
    }

    @Suppress("DEPRECATION")
    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        if (level >= android.content.ComponentCallbacks2.TRIM_MEMORY_BACKGROUND) {
            VisualPreviewCache.clear()
            AppIconCache.clear()
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        resumedAtUptimeMs = SystemClock.uptimeMillis()
        viewModel.exitSpecialMode()
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (SystemClock.uptimeMillis() - resumedAtUptimeMs < TOUCH_OUTSIDE_GRACE_MS) {
            return true
        }
        return super.onTouchEvent(event)
    }

    override fun finish() {
        super.finish()
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            @Suppress("DEPRECATION")
            overridePendingTransition(R.anim.palette_stay, R.anim.palette_slide_up_out)
        }
    }

    private fun applyTopSlideTransitions() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            overrideActivityTransition(
                OVERRIDE_TRANSITION_OPEN,
                R.anim.palette_slide_down_in,
                R.anim.palette_stay
            )
            overrideActivityTransition(
                OVERRIDE_TRANSITION_CLOSE,
                R.anim.palette_stay,
                R.anim.palette_slide_up_out
            )
        } else {
            @Suppress("DEPRECATION")
            overridePendingTransition(R.anim.palette_slide_down_in, R.anim.palette_stay)
        }
    }

    override fun onDestroy() {
        if (::viewModel.isInitialized) {
            viewModel.shutdown()
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            blurEnabledListener?.let { listener ->
                try {
                    windowManager.removeCrossWindowBlurEnabledListener(listener)
                } catch (_: Exception) {
                    // Ignore teardown errors
                }
            }
        }
        super.onDestroy()
    }

    private fun computeWindowMetrics() {
        val bounds = try {
            windowManager.maximumWindowMetrics.bounds
        } catch (_: Exception) {
            null
        }
        val displayWidthPx = bounds?.width() ?: resources.displayMetrics.widthPixels
        val displayHeightPx = bounds?.height() ?: resources.displayMetrics.heightPixels

        val maxCardWidthPx = dpToPx(780f).toInt()
        val marginPx = dpToPx(32f).toInt()
        targetWindowWidthPx = min(
            maxCardWidthPx,
            (displayWidthPx - marginPx).coerceAtLeast(dpToPx(320f).toInt())
        )

        compactWindowHeightPx = dpToPx(COMPACT_HEIGHT_DP).toInt()
        val maxAllowedHeightPx = (displayHeightPx - dpToPx(140f).toInt())
            .coerceAtLeast(dpToPx(320f).toInt())
        expandedWindowHeightPx = min(dpToPx(EXPANDED_HEIGHT_DP).toInt(), maxAllowedHeightPx)
        expandedWindowHeightDp = expandedWindowHeightPx / resources.displayMetrics.density
    }

    private fun configureLiquidGlassWindow() {
        setFinishOnTouchOutside(true)
        window.setWindowAnimations(R.style.Animation_GbookLauncher_SlideFromTop)
        updateWindowCornerRadius(activeThemeConfig.cornerStyle.collapsedRadiusDp)

        currentWindowHeightPx = compactWindowHeightPx
        window.setLayout(targetWindowWidthPx, compactWindowHeightPx)
        window.attributes = window.attributes.apply {
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            y = dpToPx(72f).toInt()
            dimAmount = activeThemeConfig.backdropDim
        }
        if (activeThemeConfig.backdropDim > 0.01f) {
            window.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
        } else {
            window.clearFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            try {
                isCrossWindowBlurEnabledState.value = windowManager.isCrossWindowBlurEnabled
                applyWindowBlur(
                    enabled = isCrossWindowBlurEnabledState.value,
                    includeBackgroundBlur = true
                )
                val listener = Consumer<Boolean> { enabled ->
                    runOnUiThread {
                        isCrossWindowBlurEnabledState.value = enabled
                        applyWindowBlur(
                            enabled = enabled,
                            includeBackgroundBlur = !isWindowTransitioningState.value
                        )
                    }
                }
                blurEnabledListener = listener
                windowManager.addCrossWindowBlurEnabledListener(listener)
            } catch (_: Exception) {
                isCrossWindowBlurEnabledState.value = false
            }
        }
    }

    private fun applyLiveThemeToWindow(config: PaletteThemeConfig) {
        val radiusDp = if (isWindowCurrentlyExpanded) {
            config.cornerStyle.expandedRadiusDp
        } else {
            config.cornerStyle.collapsedRadiusDp
        }
        updateWindowCornerRadius(radiusDp)

        window.attributes = window.attributes.apply {
            dimAmount = config.backdropDim
        }
        if (config.backdropDim > 0.01f) {
            window.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
        } else {
            window.clearFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
        }

        applyWindowBlur(
            enabled = isCrossWindowBlurEnabledState.value,
            includeBackgroundBlur = !isWindowTransitioningState.value
        )
    }

    private fun prepareWindowForExpansion() {
        isWindowCurrentlyExpanded = true
        isWindowTransitioningState.value = true
        applyWindowBlur(enabled = isCrossWindowBlurEnabledState.value, includeBackgroundBlur = false)
        updateWindowCornerRadius(activeThemeConfig.cornerStyle.expandedRadiusDp)
        setWindowHeightIfChanged(expandedWindowHeightPx)
    }

    private fun finishWindowExpansion() {
        isWindowTransitioningState.value = false
        applyWindowBlur(enabled = isCrossWindowBlurEnabledState.value, includeBackgroundBlur = true)
    }

    private fun prepareWindowForCollapse() {
        isWindowCurrentlyExpanded = false
        isWindowTransitioningState.value = true
        applyWindowBlur(enabled = isCrossWindowBlurEnabledState.value, includeBackgroundBlur = false)
    }

    private fun finishWindowCollapse() {
        updateWindowCornerRadius(activeThemeConfig.cornerStyle.collapsedRadiusDp)
        setWindowHeightIfChanged(compactWindowHeightPx)
        isWindowTransitioningState.value = false
        applyWindowBlur(enabled = isCrossWindowBlurEnabledState.value, includeBackgroundBlur = true)
    }

    private fun updateWindowCornerRadius(radiusDp: Float) {
        if (lastAppliedCornerRadiusDp == radiusDp) return
        lastAppliedCornerRadiusDp = radiusDp
        val cornerRadiusPx = dpToPx(radiusDp)
        val radii = FloatArray(8) { cornerRadiusPx }
        val roundedBackground = ShapeDrawable(RoundRectShape(radii, null, null)).apply {
            paint.color = Color.argb(1, 0, 0, 0)
        }
        window.setBackgroundDrawable(roundedBackground)
    }

    private fun setWindowHeightIfChanged(newHeightPx: Int) {
        if (currentWindowHeightPx == newHeightPx) return
        currentWindowHeightPx = newHeightPx
        window.setLayout(targetWindowWidthPx, newHeightPx)
    }

    private fun applyWindowBlur(enabled: Boolean, includeBackgroundBlur: Boolean) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
        val desiredBlur = activeThemeConfig.blurRadius.coerceIn(0, 120)
        val targetBgBlur = if (enabled && desiredBlur > 0 && includeBackgroundBlur) desiredBlur else 0
        val targetBehindBlur = if (enabled && desiredBlur > 0) {
            (desiredBlur * 0.30f).toInt().coerceIn(0, 40)
        } else {
            0
        }
        if (targetBgBlur == lastAppliedBgBlurPx && targetBehindBlur == lastAppliedBehindBlurPx) {
            return
        }
        lastAppliedBgBlurPx = targetBgBlur
        lastAppliedBehindBlurPx = targetBehindBlur
        try {
            if (targetBehindBlur > 0 || targetBgBlur > 0) {
                window.addFlags(WindowManager.LayoutParams.FLAG_BLUR_BEHIND)
                window.setBackgroundBlurRadius(targetBgBlur)
                window.attributes = window.attributes.apply {
                    blurBehindRadius = targetBehindBlur
                }
            } else {
                window.clearFlags(WindowManager.LayoutParams.FLAG_BLUR_BEHIND)
                window.setBackgroundBlurRadius(0)
                window.attributes = window.attributes.apply {
                    blurBehindRadius = 0
                }
            }
        } catch (_: Exception) {
            isCrossWindowBlurEnabledState.value = false
        }
    }

    private fun dpToPx(dp: Float): Float {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            dp,
            resources.displayMetrics
        )
    }

    companion object {
        private const val TOUCH_OUTSIDE_GRACE_MS = 350L
        private const val COMPACT_HEIGHT_DP = 64f
        private const val EXPANDED_HEIGHT_DP = 540f
    }
}
