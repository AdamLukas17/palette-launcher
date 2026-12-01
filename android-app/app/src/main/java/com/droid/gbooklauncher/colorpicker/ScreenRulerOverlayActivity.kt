package com.droid.gbooklauncher.colorpicker

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.media.projection.MediaProjectionConfig
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.Display
import android.view.KeyEvent
import android.view.WindowManager
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Straighten
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.isSecondaryPressed
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import com.droid.gbooklauncher.plugin.QuickJsPluginHost
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Full-screen interactive Pixel Ruler & Spacing Inspector overlay for Palette.
 *
 * Shares [ColorPickerAccessibilityService] for instant zero-prompt capture on the active
 * display (falling back to MediaProjection if Accessibility is not enabled), lets the user
 * drag between any two points on screen to measure exact px / dp / diagonal / aspect ratio
 * with full-screen alignment guides, and copies + saves measurements to `pixel-ruler` history.
 */
class ScreenRulerOverlayActivity : ComponentActivity(), ScreenCaptureSession.Listener {

    private var activeBitmapState by mutableStateOf<Bitmap?>(null)
    private var showInstantSetupState by mutableStateOf(false)
    private var startPixelState by mutableStateOf<Pair<Int, Int>?>(null)
    private var endPixelState by mutableStateOf<Pair<Int, Int>?>(null)
    private var copyFormatState by mutableStateOf(RulerCopyFormat.PX)
    private var targetDisplayId: Int = Display.DEFAULT_DISPLAY
    private var waitingForAccessibility = false

    private val screenCaptureConsentLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            if (result.resultCode == Activity.RESULT_OK && result.data != null) {
                val data = result.data!!
                lifecycleScope.launch {
                    delay(CAPTURE_SETTLE_DELAY_MS)
                    startSingleFrameCapture(result.resultCode, data)
                }
            } else {
                finish()
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.setLayout(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT
        )

        ScreenCaptureSession.setListener(this)

        val currentDisplayId = try {
            display?.displayId ?: Display.DEFAULT_DISPLAY
        } catch (_: Exception) {
            Display.DEFAULT_DISPLAY
        }
        targetDisplayId = intent?.getIntExtra(EXTRA_DISPLAY_ID, currentDisplayId) ?: currentDisplayId
        val density = resources.displayMetrics.density.coerceAtLeast(1f)

        setContent {
            val bitmap = activeBitmapState
            val showSetup = showInstantSetupState
            when {
                bitmap != null -> {
                    PixelRulerScreen(
                        bitmap = bitmap,
                        density = density,
                        startPixel = startPixelState,
                        endPixel = endPixelState,
                        copyFormat = copyFormatState,
                        onSelectionUpdated = { start, end ->
                            startPixelState = start
                            endPixelState = end
                        },
                        onFormatChanged = { copyFormatState = it },
                        onClear = {
                            startPixelState = null
                            endPixelState = null
                        },
                        onCopyAndFinish = { copyCurrentMeasurementAndFinish(density) },
                        onCancel = { finish() }
                    )
                }
                showSetup -> {
                    RulerInstantSetupDialog(
                        onOpenAccessibilitySettings = { openAccessibilitySettings() },
                        onOpenAppInfo = { openAppInfoSettings() },
                        onUseShareDialogOnce = {
                            showInstantSetupState = false
                            requestScreenCaptureConsent()
                        },
                        onCancel = { finish() }
                    )
                }
            }
        }

        if (ColorPickerAccessibilityService.isEnabled()) {
            captureViaInstantAccessibility()
        } else {
            showInstantSetupState = true
        }
    }

    override fun onResume() {
        super.onResume()
        if (waitingForAccessibility && ColorPickerAccessibilityService.isEnabled()) {
            waitingForAccessibility = false
            showInstantSetupState = false
            captureViaInstantAccessibility()
        }
    }

    private fun captureViaInstantAccessibility() {
        lifecycleScope.launch {
            delay(INSTANT_CAPTURE_SETTLE_MS)
            ColorPickerAccessibilityService.captureDisplay(
                displayId = targetDisplayId,
                onSuccess = { bitmap -> presentBitmap(bitmap) },
                onFailure = { _, reason ->
                    Toast.makeText(
                        this@ScreenRulerOverlayActivity,
                        "$reason — falling back to share dialog",
                        Toast.LENGTH_SHORT
                    ).show()
                    requestScreenCaptureConsent()
                }
            )
        }
    }

    private fun requestScreenCaptureConsent() {
        try {
            val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            val captureIntent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                mpm.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay())
            } else {
                mpm.createScreenCaptureIntent()
            }
            screenCaptureConsentLauncher.launch(captureIntent)
        } catch (e: Exception) {
            Toast.makeText(this, "Screen capture unavailable: ${e.message}", Toast.LENGTH_SHORT).show()
            finish()
        }
    }

    private fun startSingleFrameCapture(resultCode: Int, data: Intent) {
        val bounds = windowManager.maximumWindowMetrics.bounds
        val width = bounds.width().coerceAtLeast(1)
        val height = bounds.height().coerceAtLeast(1)
        val dpi = resources.displayMetrics.densityDpi.coerceAtLeast(160)

        val serviceIntent = Intent(this, ScreenCaptureService::class.java).apply {
            putExtra(ScreenCaptureService.EXTRA_RESULT_CODE, resultCode)
            putExtra(ScreenCaptureService.EXTRA_DATA, data)
            putExtra(ScreenCaptureService.EXTRA_WIDTH, width)
            putExtra(ScreenCaptureService.EXTRA_HEIGHT, height)
            putExtra(ScreenCaptureService.EXTRA_DENSITY_DPI, dpi)
        }
        try {
            ContextCompat.startForegroundService(this, serviceIntent)
        } catch (e: Exception) {
            Toast.makeText(this, "Could not start capture: ${e.message}", Toast.LENGTH_SHORT).show()
            finish()
        }
    }

    override fun onCaptureSuccess(bitmap: Bitmap) {
        presentBitmap(bitmap)
    }

    override fun onCaptureFailure(message: String) {
        Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
        finish()
    }

    private fun presentBitmap(bitmap: Bitmap) {
        activeBitmapState?.let { old ->
            if (old !== bitmap && !old.isRecycled) old.recycle()
        }
        activeBitmapState = bitmap
        val insetsController = WindowCompat.getInsetsController(window, window.decorView)
        insetsController.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        insetsController.hide(WindowInsetsCompat.Type.systemBars())
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.action == KeyEvent.ACTION_DOWN) {
            when (event.keyCode) {
                KeyEvent.KEYCODE_ESCAPE -> {
                    finish()
                    return true
                }
                KeyEvent.KEYCODE_ENTER,
                KeyEvent.KEYCODE_NUMPAD_ENTER,
                KeyEvent.KEYCODE_SPACE -> {
                    if (startPixelState != null && endPixelState != null) {
                        copyCurrentMeasurementAndFinish(resources.displayMetrics.density.coerceAtLeast(1f))
                        return true
                    }
                }
                KeyEvent.KEYCODE_TAB -> {
                    val values = RulerCopyFormat.entries
                    copyFormatState = values[(copyFormatState.ordinal + 1) % values.size]
                    return true
                }
                KeyEvent.KEYCODE_DEL,
                KeyEvent.KEYCODE_C -> {
                    startPixelState = null
                    endPixelState = null
                    return true
                }
            }
        }
        return super.dispatchKeyEvent(event)
    }

    private fun copyCurrentMeasurementAndFinish(density: Float) {
        val start = startPixelState ?: return
        val end = endPixelState ?: return
        val measurement = RulerMathUtils.computeMeasurement(
            x1 = start.first,
            y1 = start.second,
            x2 = end.first,
            y2 = end.second,
            density = density
        )
        val formatted = RulerMathUtils.formatForCopy(measurement, copyFormatState)

        try {
            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("Palette Ruler", formatted))
        } catch (_: Exception) {
        }

        try {
            val prefs = getSharedPreferences(
                QuickJsPluginHost.storagePrefsName(RulerMathUtils.PLUGIN_ID),
                Context.MODE_PRIVATE
            )
            val existing = prefs.getString(RulerMathUtils.STORAGE_KEY_HISTORY, null)
            val updated = RulerMathUtils.appendMeasurementToHistory(existing, measurement)
            prefs.edit().putString(RulerMathUtils.STORAGE_KEY_HISTORY, updated).apply()
        } catch (_: Exception) {
        }

        Toast.makeText(this, "Copied $formatted", Toast.LENGTH_SHORT).show()
        finish()
    }

    private fun openAccessibilitySettings() {
        waitingForAccessibility = true
        try {
            startActivity(
                Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
            )
            Toast.makeText(
                this,
                "Enable 'Palette Color Picker' for instant zero-prompt ruler & eyedropper",
                Toast.LENGTH_LONG
            ).show()
        } catch (_: Exception) {
            Toast.makeText(this, "Cannot open Accessibility Settings", Toast.LENGTH_SHORT).show()
        }
    }

    private fun openAppInfoSettings() {
        try {
            startActivity(
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                    data = Uri.fromParts("package", packageName, null)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
            )
            Toast.makeText(
                this,
                "Tap ⋮ top-right → Allow restricted settings, then return to Accessibility",
                Toast.LENGTH_LONG
            ).show()
        } catch (_: Exception) {
            Toast.makeText(this, "Cannot open App Info", Toast.LENGTH_SHORT).show()
        }
    }

    override fun onDestroy() {
        ScreenCaptureSession.setListener(null)
        activeBitmapState?.let { bmp ->
            if (!bmp.isRecycled) bmp.recycle()
        }
        activeBitmapState = null
        super.onDestroy()
    }

    companion object {
        const val ACTION_MEASURE_SCREEN = "com.droid.gbooklauncher.ACTION_MEASURE_SCREEN"
        const val EXTRA_DISPLAY_ID = "target_display_id"
        private const val INSTANT_CAPTURE_SETTLE_MS = 220L
        private const val CAPTURE_SETTLE_DELAY_MS = 320L
    }
}

@Composable
private fun PixelRulerScreen(
    bitmap: Bitmap,
    density: Float,
    startPixel: Pair<Int, Int>?,
    endPixel: Pair<Int, Int>?,
    copyFormat: RulerCopyFormat,
    onSelectionUpdated: (Pair<Int, Int>, Pair<Int, Int>) -> Unit,
    onFormatChanged: (RulerCopyFormat) -> Unit,
    onClear: () -> Unit,
    onCopyAndFinish: () -> Unit,
    onCancel: () -> Unit
) {
    val imageBitmap = remember(bitmap) { bitmap.asImageBitmap() }
    var viewportSize by remember { mutableStateOf(IntSize.Zero) }
    var hoverScreenPos by remember { mutableStateOf<Offset?>(null) }
    var isDragging by remember { mutableStateOf(false) }

    val imageRect = remember(viewportSize, bitmap.width, bitmap.height) {
        if (viewportSize.width <= 0 || viewportSize.height <= 0 || bitmap.width <= 0 || bitmap.height <= 0) {
            Rect.Zero
        } else {
            val scale = min(
                viewportSize.width.toFloat() / bitmap.width.toFloat(),
                viewportSize.height.toFloat() / bitmap.height.toFloat()
            )
            val drawW = bitmap.width * scale
            val drawH = bitmap.height * scale
            val left = (viewportSize.width - drawW) / 2f
            val top = (viewportSize.height - drawH) / 2f
            Rect(left, top, left + drawW, top + drawH)
        }
    }

    fun screenToPixel(pos: Offset): Pair<Int, Int> {
        if (imageRect.width <= 0f || imageRect.height <= 0f) return 0 to 0
        val nx = ((pos.x - imageRect.left) / imageRect.width).coerceIn(0f, 1f)
        val ny = ((pos.y - imageRect.top) / imageRect.height).coerceIn(0f, 1f)
        return (nx * bitmap.width).roundToInt().coerceIn(0, bitmap.width) to
            (ny * bitmap.height).roundToInt().coerceIn(0, bitmap.height)
    }

    fun pixelToScreen(px: Int, py: Int): Offset {
        if (imageRect.width <= 0f || imageRect.height <= 0f || bitmap.width <= 0 || bitmap.height <= 0) {
            return Offset.Zero
        }
        return Offset(
            x = imageRect.left + (px.toFloat() / bitmap.width) * imageRect.width,
            y = imageRect.top + (py.toFloat() / bitmap.height) * imageRect.height
        )
    }

    val activeMeasurement = remember(startPixel, endPixel, density) {
        if (startPixel != null && endPixel != null) {
            RulerMathUtils.computeMeasurement(
                x1 = startPixel.first,
                y1 = startPixel.second,
                x2 = endPixel.first,
                y2 = endPixel.second,
                density = density
            )
        } else {
            null
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF0A0D14))
            .onSizeChanged { viewportSize = it }
            .pointerInput(bitmap, imageRect) {
                awaitPointerEventScope {
                    var dragStartPx: Pair<Int, Int>? = null
                    while (true) {
                        val event = awaitPointerEvent()
                        val change = event.changes.firstOrNull() ?: continue
                        hoverScreenPos = change.position

                        when (event.type) {
                            PointerEventType.Press -> {
                                if (event.buttons.isSecondaryPressed) {
                                    onCancel()
                                    continue
                                }
                                val px = screenToPixel(change.position)
                                dragStartPx = px
                                isDragging = true
                                onSelectionUpdated(px, px)
                            }
                            PointerEventType.Move -> {
                                val start = dragStartPx
                                if (isDragging && start != null) {
                                    val cur = screenToPixel(change.position)
                                    onSelectionUpdated(start, cur)
                                }
                            }
                            PointerEventType.Release -> {
                                val start = dragStartPx
                                if (isDragging && start != null) {
                                    val end = screenToPixel(change.position)
                                    onSelectionUpdated(start, end)
                                }
                                isDragging = false
                            }
                            else -> Unit
                        }
                    }
                }
            }
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            if (imageRect.width > 0f && imageRect.height > 0f) {
                drawImage(
                    image = imageBitmap,
                    dstOffset = IntOffset(imageRect.left.roundToInt(), imageRect.top.roundToInt()),
                    dstSize = IntSize(imageRect.width.roundToInt(), imageRect.height.roundToInt())
                )
            }

            val dash = PathEffect.dashPathEffect(floatArrayOf(10f, 8f), 0f)

            // Full-screen faint hover alignment crosshair before/outside dragging
            val hover = hoverScreenPos
            if (hover != null && !isDragging && startPixel == null) {
                val guideColor = Color(0xAA38BDF8)
                drawLine(
                    color = guideColor,
                    start = Offset(0f, hover.y),
                    end = Offset(size.width, hover.y),
                    strokeWidth = 1.2f,
                    pathEffect = dash
                )
                drawLine(
                    color = guideColor,
                    start = Offset(hover.x, 0f),
                    end = Offset(hover.x, size.height),
                    strokeWidth = 1.2f,
                    pathEffect = dash
                )
            }

            if (startPixel != null && endPixel != null) {
                val p1 = pixelToScreen(startPixel.first, startPixel.second)
                val p2 = pixelToScreen(endPixel.first, endPixel.second)
                val left = min(p1.x, p2.x)
                val right = max(p1.x, p2.x)
                val top = min(p1.y, p2.y)
                val bottom = max(p1.y, p2.y)
                val boxW = (right - left).coerceAtLeast(1f)
                val boxH = (bottom - top).coerceAtLeast(1f)

                // Full-screen dashed alignment guides from all 4 box edges
                val edgeGuideColor = Color(0x8838BDF8)
                drawLine(edgeGuideColor, Offset(left, 0f), Offset(left, size.height), 1f, pathEffect = dash)
                drawLine(edgeGuideColor, Offset(right, 0f), Offset(right, size.height), 1f, pathEffect = dash)
                drawLine(edgeGuideColor, Offset(0f, top), Offset(size.width, top), 1f, pathEffect = dash)
                drawLine(edgeGuideColor, Offset(0f, bottom), Offset(size.width, bottom), 1f, pathEffect = dash)

                // Translucent selection box
                drawRect(
                    color = Color(0x303B82F6),
                    topLeft = Offset(left, top),
                    size = Size(boxW, boxH)
                )
                drawRect(
                    color = Color(0xFF38BDF8),
                    topLeft = Offset(left, top),
                    size = Size(boxW, boxH),
                    style = Stroke(width = 2.dp.toPx())
                )

                // Diagonal distance vector
                drawLine(
                    color = Color(0xCCFBBF24),
                    start = p1,
                    end = p2,
                    strokeWidth = 1.4.dp.toPx(),
                    pathEffect = dash
                )

                // Anchor dots at start & end
                drawCircle(Color.White, radius = 5.dp.toPx(), center = p1)
                drawCircle(Color(0xFF2563EB), radius = 3.2.dp.toPx(), center = p1)
                drawCircle(Color.White, radius = 5.dp.toPx(), center = p2)
                drawCircle(Color(0xFFF59E0B), radius = 3.2.dp.toPx(), center = p2)
            }
        }

        // Top Floating Liquid Glass Measurement HUD
        Surface(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .padding(top = 18.dp, start = 16.dp, end = 16.dp),
            shape = RoundedCornerShape(999.dp),
            color = Color(0xEB111622),
            shadowElevation = 12.dp,
            border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = 0.16f))
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 9.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.Straighten,
                    contentDescription = null,
                    tint = Color(0xFF38BDF8),
                    modifier = Modifier.size(18.dp)
                )

                if (activeMeasurement != null) {
                    Column {
                        Text(
                            text = "${activeMeasurement.widthPx} × ${activeMeasurement.heightPx} px  (${activeMeasurement.widthDp} × ${activeMeasurement.heightDp} dp)",
                            color = Color.White,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            fontFamily = FontFamily.Monospace
                        )
                        Text(
                            text = "Diag ${activeMeasurement.diagonalPx}px  •  Ratio ${activeMeasurement.aspectRatio}  •  (${activeMeasurement.x1},${activeMeasurement.y1})→(${activeMeasurement.x2},${activeMeasurement.y2})",
                            color = Color(0xFFB8C4D8),
                            fontSize = 11.sp,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                } else {
                    Text(
                        text = "Drag anywhere to measure px & dp spacing",
                        color = Color(0xFFE2E8F0),
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium
                    )
                }

                Spacer(modifier = Modifier.width(4.dp))

                // Format Switcher (px / dp / CSS)
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(Color.White.copy(alpha = 0.08f))
                        .padding(2.dp),
                    horizontalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    RulerCopyFormat.entries.forEach { fmt ->
                        val selected = fmt == copyFormat
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(if (selected) Color(0xFF3B82F6) else Color.Transparent)
                                .clickable { onFormatChanged(fmt) }
                                .padding(horizontal = 9.dp, vertical = 4.dp)
                        ) {
                            Text(
                                text = fmt.label,
                                color = if (selected) Color.White else Color(0xFFCBD5E1),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Medium
                            )
                        }
                    }
                }

                if (activeMeasurement != null) {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(Color(0xFF2563EB))
                            .clickable { onCopyAndFinish() }
                            .padding(horizontal = 10.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.ContentCopy,
                            contentDescription = "Copy measurement",
                            tint = Color.White,
                            modifier = Modifier.size(14.dp)
                        )
                        Text(
                            text = "Copy",
                            color = Color.White,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium
                        )
                    }

                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .clip(CircleShape)
                            .background(Color.White.copy(alpha = 0.10f))
                            .clickable { onClear() },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Refresh,
                            contentDescription = "Clear measurement",
                            tint = Color(0xFFE2E8F0),
                            modifier = Modifier.size(15.dp)
                        )
                    }
                }

                Box(
                    modifier = Modifier
                        .size(28.dp)
                        .clip(CircleShape)
                        .background(Color.White.copy(alpha = 0.10f))
                        .clickable { onCancel() },
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Close,
                        contentDescription = "Close ruler",
                        tint = Color(0xFFE2E8F0),
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }

        // Bottom Hint Pill
        Surface(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(bottom = 18.dp),
            shape = RoundedCornerShape(999.dp),
            color = Color(0xCC0F141F),
            border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = 0.12f))
        ) {
            Text(
                text = "Drag to measure  •  Enter copies  •  Tab switches px/dp/CSS  •  C clears  •  Esc closes",
                color = Color(0xFFCBD5E1),
                fontSize = 11.sp,
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp)
            )
        }
    }
}

@Composable
private fun RulerInstantSetupDialog(
    onOpenAccessibilitySettings: () -> Unit,
    onOpenAppInfo: () -> Unit,
    onUseShareDialogOnce: () -> Unit,
    onCancel: () -> Unit
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black.copy(alpha = 0.42f))
            .clickable { onCancel() },
        contentAlignment = Alignment.Center
    ) {
        Surface(
            modifier = Modifier
                .padding(24.dp)
                .widthIn(max = 460.dp)
                .clickable(enabled = false) { },
            shape = RoundedCornerShape(24.dp),
            color = Color(0xF5131824),
            shadowElevation = 20.dp,
            border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = 0.14f))
        ) {
            Column(
                modifier = Modifier.padding(22.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .clip(CircleShape)
                            .background(Color(0xFF38BDF8).copy(alpha = 0.2f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Bolt,
                            contentDescription = null,
                            tint = Color(0xFF38BDF8),
                            modifier = Modifier.size(20.dp)
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Instant Pixel Ruler Mode",
                            color = Color.White,
                            fontSize = 16.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        Text(
                            text = "Measure on your active monitor with zero prompts",
                            color = Color(0xFF94A3B8),
                            fontSize = 12.sp
                        )
                    }
                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .clip(CircleShape)
                            .background(Color.White.copy(alpha = 0.08f))
                            .clickable { onCancel() },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Close,
                            contentDescription = "Cancel",
                            tint = Color(0xFFCBD5E1),
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }

                Text(
                    text = "Enable 'Palette Color Picker' once in Android Accessibility Settings to unlock zero-prompt screen capture for both Color Picker and Pixel Ruler on whichever monitor your mouse is on.",
                    color = Color(0xFFCBD5E1),
                    fontSize = 13.sp,
                    lineHeight = 18.sp
                )

                Button(
                    onClick = onOpenAccessibilitySettings,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color(0xFF3B82F6),
                        contentColor = Color.White
                    )
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Settings,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Open Accessibility Settings (One-Time)", fontWeight = FontWeight.Medium)
                }

                OutlinedButton(
                    onClick = onOpenAppInfo,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = 0.16f)),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFFE2E8F0))
                ) {
                    Text(
                        text = "Toggle greyed out? Open App Info (⋮ → Allow restricted settings)",
                        fontSize = 12.sp
                    )
                }

                Spacer(modifier = Modifier.height(2.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    TextButton(onClick = onUseShareDialogOnce) {
                        Text("Use Share Dialog Once", color = Color(0xFF93C5FD), fontSize = 13.sp)
                    }
                    TextButton(onClick = onCancel) {
                        Text("Cancel", color = Color(0xFF94A3B8), fontSize = 13.sp)
                    }
                }
            }
        }
    }
}
