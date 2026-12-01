package com.droid.gbooklauncher.colorpicker

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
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
import androidx.compose.foundation.border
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
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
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
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.PointerType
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
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Full-screen interactive Eyedropper & Magnifying Loupe Activity for Palette.
 *
 * Supports:
 * - [ACTION_PICK_SCREEN_COLOR]: Captures a single frame via Android MediaProjection
 *   (in-memory only, immediately stops projection & foreground service) and lets the
 *   user hover/drag/nudge to sample any pixel on screen.
 * - [ACTION_PICK_IMAGE_COLOR]: Opens an image via SAF and runs the exact same
 *   pixel-accurate magnifying loupe over the selected image.
 */
class ColorPickerOverlayActivity : ComponentActivity(), ScreenCaptureSession.Listener {

    private var activeBitmapState by mutableStateOf<Bitmap?>(null)
    private var showInstantSetupPromptState by mutableStateOf(false)
    private var activeSourceState by mutableStateOf("screen")
    private var sampledXState by mutableIntStateOf(0)
    private var sampledYState by mutableIntStateOf(0)
    private var copyFormatState by mutableStateOf(ColorCopyFormat.HEX)
    private var targetDisplayId: Int = Display.DEFAULT_DISPLAY
    private var waitingForAccessibilityEnable = false
    private var hasPicked = false

    private val screenCaptureConsentLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            if (result.resultCode == Activity.RESULT_OK && result.data != null) {
                val projectionData = result.data!!
                lifecycleScope.launch {
                    // Wait briefly while transparent so the system consent sheet finishes fading out
                    delay(CAPTURE_SETTLE_DELAY_MS)
                    startSingleFrameCapture(result.resultCode, projectionData)
                }
            } else {
                finish()
            }
        }

    private val imagePickerLauncher =
        registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
            if (uri == null) {
                finish()
                return@registerForActivityResult
            }
            lifecycleScope.launch {
                val decoded = decodeSampledBitmap(uri)
                if (decoded != null) {
                    presentBitmapForPicking(decoded, source = "image")
                } else {
                    Toast.makeText(
                        this@ColorPickerOverlayActivity,
                        "Could not open image for color picking",
                        Toast.LENGTH_SHORT
                    ).show()
                    finish()
                }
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

        setContent {
            val bitmap = activeBitmapState
            val showSetup = showInstantSetupPromptState
            when {
                bitmap != null -> {
                    EyedropperScreen(
                        bitmap = bitmap,
                        pixelX = sampledXState,
                        pixelY = sampledYState,
                        copyFormat = copyFormatState,
                        onSampleChanged = { x, y ->
                            sampledXState = x.coerceIn(0, bitmap.width - 1)
                            sampledYState = y.coerceIn(0, bitmap.height - 1)
                        },
                        onFormatChanged = { copyFormatState = it },
                        onPickConfirmed = { pickAndFinish() },
                        onCancel = { finish() }
                    )
                }
                showSetup -> {
                    InstantModeSetupDialog(
                        onOpenAccessibilitySettings = { openAccessibilitySettings() },
                        onOpenAppInfo = { openAppInfoSettings() },
                        onUseShareDialogOnce = {
                            showInstantSetupPromptState = false
                            requestScreenCaptureConsent()
                        },
                        onCancel = { finish() }
                    )
                }
            }
        }

        when (intent?.action) {
            ACTION_PICK_IMAGE_COLOR -> imagePickerLauncher.launch(arrayOf("image/*"))
            else -> beginScreenColorPick()
        }
    }

    override fun onResume() {
        super.onResume()
        if (waitingForAccessibilityEnable && ColorPickerAccessibilityService.isEnabled()) {
            waitingForAccessibilityEnable = false
            showInstantSetupPromptState = false
            captureViaInstantAccessibility()
        }
    }

    private fun beginScreenColorPick() {
        if (ColorPickerAccessibilityService.isEnabled()) {
            captureViaInstantAccessibility()
        } else {
            showInstantSetupPromptState = true
        }
    }

    private fun captureViaInstantAccessibility() {
        lifecycleScope.launch {
            // Brief settle delay while completely transparent so Palette's exit animation clears
            delay(INSTANT_CAPTURE_SETTLE_MS)
            ColorPickerAccessibilityService.captureDisplay(
                displayId = targetDisplayId,
                onSuccess = { bitmap ->
                    presentBitmapForPicking(bitmap, source = "screen")
                },
                onFailure = { _, reason ->
                    Toast.makeText(
                        this@ColorPickerOverlayActivity,
                        "$reason — falling back to share dialog",
                        Toast.LENGTH_SHORT
                    ).show()
                    requestScreenCaptureConsent()
                }
            )
        }
    }

    private fun openAccessibilitySettings() {
        waitingForAccessibilityEnable = true
        try {
            val settingsIntent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(settingsIntent)
            Toast.makeText(
                this,
                "Enable 'Palette Color Picker' for instant zero-prompt eyedropper",
                Toast.LENGTH_LONG
            ).show()
        } catch (e: Exception) {
            Toast.makeText(this, "Cannot open Accessibility Settings", Toast.LENGTH_SHORT).show()
        }
    }

    private fun openAppInfoSettings() {
        try {
            val infoIntent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.fromParts("package", packageName, null)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(infoIntent)
            Toast.makeText(
                this,
                "Tap ⋮ top-right → Allow restricted settings, then return to Accessibility",
                Toast.LENGTH_LONG
            ).show()
        } catch (_: Exception) {
            Toast.makeText(this, "Cannot open App Info", Toast.LENGTH_SHORT).show()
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
            Toast.makeText(this, "Could not start screen capture: ${e.message}", Toast.LENGTH_SHORT).show()
            finish()
        }
    }

    override fun onCaptureSuccess(bitmap: Bitmap) {
        presentBitmapForPicking(bitmap, source = "screen")
    }

    override fun onCaptureFailure(message: String) {
        Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
        finish()
    }

    private fun presentBitmapForPicking(bitmap: Bitmap, source: String) {
        activeBitmapState?.let { old ->
            if (old !== bitmap && !old.isRecycled) old.recycle()
        }
        activeSourceState = source
        sampledXState = bitmap.width / 2
        sampledYState = bitmap.height / 2
        activeBitmapState = bitmap

        val insetsController = WindowCompat.getInsetsController(window, window.decorView)
        insetsController.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        insetsController.hide(WindowInsetsCompat.Type.systemBars())
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val bitmap = activeBitmapState
        if (event.action == KeyEvent.ACTION_DOWN) {
            when (event.keyCode) {
                KeyEvent.KEYCODE_ESCAPE -> {
                    finish()
                    return true
                }
                KeyEvent.KEYCODE_ENTER,
                KeyEvent.KEYCODE_NUMPAD_ENTER,
                KeyEvent.KEYCODE_SPACE -> {
                    if (bitmap != null) {
                        pickAndFinish()
                        return true
                    }
                }
                KeyEvent.KEYCODE_TAB -> {
                    val values = ColorCopyFormat.entries
                    copyFormatState = values[(copyFormatState.ordinal + 1) % values.size]
                    return true
                }
                KeyEvent.KEYCODE_DPAD_LEFT -> if (bitmap != null) {
                    val step = if (event.isShiftPressed) 10 else 1
                    sampledXState = (sampledXState - step).coerceIn(0, bitmap.width - 1)
                    return true
                }
                KeyEvent.KEYCODE_DPAD_RIGHT -> if (bitmap != null) {
                    val step = if (event.isShiftPressed) 10 else 1
                    sampledXState = (sampledXState + step).coerceIn(0, bitmap.width - 1)
                    return true
                }
                KeyEvent.KEYCODE_DPAD_UP -> if (bitmap != null) {
                    val step = if (event.isShiftPressed) 10 else 1
                    sampledYState = (sampledYState - step).coerceIn(0, bitmap.height - 1)
                    return true
                }
                KeyEvent.KEYCODE_DPAD_DOWN -> if (bitmap != null) {
                    val step = if (event.isShiftPressed) 10 else 1
                    sampledYState = (sampledYState + step).coerceIn(0, bitmap.height - 1)
                    return true
                }
            }
        }
        return super.dispatchKeyEvent(event)
    }

    private fun pickAndFinish() {
        if (hasPicked) return
        val bitmap = activeBitmapState ?: return
        if (bitmap.isRecycled) return
        hasPicked = true

        val x = sampledXState.coerceIn(0, bitmap.width - 1)
        val y = sampledYState.coerceIn(0, bitmap.height - 1)
        val argb = bitmap.getPixel(x, y)
        val formatted = ColorFormatUtils.formatColor(argb, copyFormatState)

        try {
            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("Palette Color", formatted))
        } catch (_: Exception) {
        }

        // Save picked color into the bundled color-picker extension's local storage
        try {
            val prefs = getSharedPreferences(
                QuickJsPluginHost.storagePrefsName(ColorFormatUtils.PLUGIN_ID),
                Context.MODE_PRIVATE
            )
            val existing = prefs.getString(ColorFormatUtils.STORAGE_KEY_HISTORY, null)
            val updated = ColorFormatUtils.appendPickedColorToHistory(
                existingJson = existing,
                argb = argb,
                source = activeSourceState
            )
            prefs.edit().putString(ColorFormatUtils.STORAGE_KEY_HISTORY, updated).apply()
        } catch (_: Exception) {
        }

        Toast.makeText(this, "Copied $formatted", Toast.LENGTH_SHORT).show()
        finish()
    }

    private suspend fun decodeSampledBitmap(uri: Uri): Bitmap? = withContext(Dispatchers.IO) {
        try {
            val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            contentResolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream, null, boundsOpts)
            }
            val rawW = boundsOpts.outWidth
            val rawH = boundsOpts.outHeight
            if (rawW <= 0 || rawH <= 0) return@withContext null

            var sampleSize = 1
            val maxDim = 3840
            while (rawW / sampleSize > maxDim || rawH / sampleSize > maxDim) {
                sampleSize *= 2
            }

            val decodeOpts = BitmapFactory.Options().apply {
                inSampleSize = sampleSize
                inPreferredConfig = Bitmap.Config.ARGB_8888
            }
            contentResolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream, null, decodeOpts)
            }
        } catch (_: Exception) {
            null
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
        const val ACTION_PICK_SCREEN_COLOR = "com.droid.gbooklauncher.ACTION_PICK_SCREEN_COLOR"
        const val ACTION_PICK_IMAGE_COLOR = "com.droid.gbooklauncher.ACTION_PICK_IMAGE_COLOR"
        const val EXTRA_DISPLAY_ID = "target_display_id"
        private const val INSTANT_CAPTURE_SETTLE_MS = 220L
        private const val CAPTURE_SETTLE_DELAY_MS = 320L
    }
}

@Composable
private fun InstantModeSetupDialog(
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
                            .background(Color(0xFF3B82F6).copy(alpha = 0.2f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Bolt,
                            contentDescription = null,
                            tint = Color(0xFF60A5FA),
                            modifier = Modifier.size(20.dp)
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Instant Eyedropper Mode",
                            color = Color.White,
                            fontSize = 16.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        Text(
                            text = "Skip the Display & Share prompt forever",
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
                    text = "Enable 'Palette Color Picker' once in Android Accessibility Settings to capture whichever monitor your mouse is on immediately with zero dialogs. It only captures a single temporary frame in RAM when you invoke it — it never reads text or keystrokes.",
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

@Composable
private fun EyedropperScreen(
    bitmap: Bitmap,
    pixelX: Int,
    pixelY: Int,
    copyFormat: ColorCopyFormat,
    onSampleChanged: (Int, Int) -> Unit,
    onFormatChanged: (ColorCopyFormat) -> Unit,
    onPickConfirmed: () -> Unit,
    onCancel: () -> Unit
) {
    val imageBitmap = remember(bitmap) { bitmap.asImageBitmap() }
    var viewportSize by remember { mutableStateOf(IntSize.Zero) }
    var isTouchDragging by remember { mutableStateOf(false) }

    val safeX = pixelX.coerceIn(0, (bitmap.width - 1).coerceAtLeast(0))
    val safeY = pixelY.coerceIn(0, (bitmap.height - 1).coerceAtLeast(0))
    val sampledArgb = remember(bitmap, safeX, safeY) {
        if (!bitmap.isRecycled && bitmap.width > 0 && bitmap.height > 0) {
            bitmap.getPixel(safeX, safeY)
        } else {
            0xFF000000.toInt()
        }
    }
    val hexCode = ColorFormatUtils.argbToHex(sampledArgb)
    val rgbString = ColorFormatUtils.argbToRgbString(sampledArgb)
    val activeValue = ColorFormatUtils.formatColor(sampledArgb, copyFormat)
    val swatchColor = Color(sampledArgb)

    // Compute exact rendered image rectangle inside viewport (Fit scale, centered)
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

    fun pointerToBitmapPixel(pos: Offset): Pair<Int, Int> {
        if (imageRect.width <= 0f || imageRect.height <= 0f) return safeX to safeY
        val normX = ((pos.x - imageRect.left) / imageRect.width).coerceIn(0f, 0.9999f)
        val normY = ((pos.y - imageRect.top) / imageRect.height).coerceIn(0f, 0.9999f)
        val px = (normX * bitmap.width).toInt().coerceIn(0, bitmap.width - 1)
        val py = (normY * bitmap.height).toInt().coerceIn(0, bitmap.height - 1)
        return px to py
    }

    val cursorScreenPos = remember(imageRect, safeX, safeY, bitmap.width, bitmap.height) {
        if (imageRect.width <= 0f || imageRect.height <= 0f || bitmap.width <= 0 || bitmap.height <= 0) {
            Offset.Zero
        } else {
            Offset(
                x = imageRect.left + ((safeX + 0.5f) / bitmap.width) * imageRect.width,
                y = imageRect.top + ((safeY + 0.5f) / bitmap.height) * imageRect.height
            )
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF0A0D14))
            .onSizeChanged { viewportSize = it }
            .pointerInput(bitmap, imageRect) {
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent()
                        val change = event.changes.firstOrNull() ?: continue
                        val isMouse = change.type == PointerType.Mouse

                        when (event.type) {
                            PointerEventType.Enter,
                            PointerEventType.Move -> {
                                val (px, py) = pointerToBitmapPixel(change.position)
                                onSampleChanged(px, py)
                            }
                            PointerEventType.Press -> {
                                if (isMouse && event.buttons.isSecondaryPressed) {
                                    onCancel()
                                    continue
                                }
                                val (px, py) = pointerToBitmapPixel(change.position)
                                onSampleChanged(px, py)
                                if (isMouse) {
                                    onPickConfirmed()
                                } else {
                                    isTouchDragging = true
                                }
                            }
                            PointerEventType.Release -> {
                                if (!isMouse && isTouchDragging) {
                                    isTouchDragging = false
                                    val (px, py) = pointerToBitmapPixel(change.position)
                                    onSampleChanged(px, py)
                                    onPickConfirmed()
                                }
                            }
                            else -> Unit
                        }
                    }
                }
            }
    ) {
        // Rendered screenshot + pixel-zoom magnifying loupe
        Canvas(modifier = Modifier.fillMaxSize()) {
            if (imageRect.width > 0f && imageRect.height > 0f) {
                drawImage(
                    image = imageBitmap,
                    dstOffset = IntOffset(imageRect.left.roundToInt(), imageRect.top.roundToInt()),
                    dstSize = IntSize(imageRect.width.roundToInt(), imageRect.height.roundToInt())
                )
            }

            if (viewportSize.width > 0 && viewportSize.height > 0 && !bitmap.isRecycled) {
                val loupeRadius = 74.dp.toPx()
                val offsetDist = 96.dp.toPx()

                // Position loupe cleanly away from pointer & screen edges
                val preferredX = if (cursorScreenPos.x + offsetDist + loupeRadius < size.width - 16.dp.toPx()) {
                    cursorScreenPos.x + offsetDist
                } else {
                    cursorScreenPos.x - offsetDist
                }
                val preferredY = if (cursorScreenPos.y - offsetDist - loupeRadius > 88.dp.toPx()) {
                    cursorScreenPos.y - offsetDist
                } else {
                    cursorScreenPos.y + offsetDist
                }
                val loupeCenter = Offset(
                    x = preferredX.coerceIn(loupeRadius + 16.dp.toPx(), size.width - loupeRadius - 16.dp.toPx()),
                    y = preferredY.coerceIn(loupeRadius + 88.dp.toPx(), size.height - loupeRadius - 24.dp.toPx())
                )

                // Subtle precision crosshair at cursor
                val crossLen = 10.dp.toPx()
                drawLine(
                    color = Color.Black.copy(alpha = 0.65f),
                    start = Offset(cursorScreenPos.x - crossLen, cursorScreenPos.y),
                    end = Offset(cursorScreenPos.x + crossLen, cursorScreenPos.y),
                    strokeWidth = 3f
                )
                drawLine(
                    color = Color.Black.copy(alpha = 0.65f),
                    start = Offset(cursorScreenPos.x, cursorScreenPos.y - crossLen),
                    end = Offset(cursorScreenPos.x, cursorScreenPos.y + crossLen),
                    strokeWidth = 3f
                )
                drawLine(
                    color = Color.White,
                    start = Offset(cursorScreenPos.x - crossLen, cursorScreenPos.y),
                    end = Offset(cursorScreenPos.x + crossLen, cursorScreenPos.y),
                    strokeWidth = 1.5f
                )
                drawLine(
                    color = Color.White,
                    start = Offset(cursorScreenPos.x, cursorScreenPos.y - crossLen),
                    end = Offset(cursorScreenPos.x, cursorScreenPos.y + crossLen),
                    strokeWidth = 1.5f
                )

                // Drop shadow under circular loupe
                drawCircle(
                    color = Color.Black.copy(alpha = 0.42f),
                    radius = loupeRadius + 5.dp.toPx(),
                    center = loupeCenter + Offset(0f, 4.dp.toPx())
                )

                // Clipped 11x11 zoomed pixel grid
                val gridCount = 11
                val halfGrid = gridCount / 2
                val cellSize = (loupeRadius * 2f) / gridCount
                val loupePath = Path().apply {
                    addOval(
                        Rect(
                            left = loupeCenter.x - loupeRadius,
                            top = loupeCenter.y - loupeRadius,
                            right = loupeCenter.x + loupeRadius,
                            bottom = loupeCenter.y + loupeRadius
                        )
                    )
                }

                clipPath(loupePath) {
                    drawRect(
                        color = Color(0xFF111318),
                        topLeft = Offset(loupeCenter.x - loupeRadius, loupeCenter.y - loupeRadius),
                        size = Size(loupeRadius * 2f, loupeRadius * 2f)
                    )

                    for (dy in -halfGrid..halfGrid) {
                        for (dx in -halfGrid..halfGrid) {
                            val sx = safeX + dx
                            val sy = safeY + dy
                            val cellColor = if (sx in 0 until bitmap.width && sy in 0 until bitmap.height) {
                                Color(bitmap.getPixel(sx, sy))
                            } else {
                                Color(0xFF1E222B)
                            }
                            val cellLeft = loupeCenter.x + (dx - 0.5f) * cellSize
                            val cellTop = loupeCenter.y + (dy - 0.5f) * cellSize
                            drawRect(
                                color = cellColor,
                                topLeft = Offset(cellLeft, cellTop),
                                size = Size(cellSize + 0.6f, cellSize + 0.6f)
                            )
                        }
                    }

                    // Subtle pixel grid lines
                    val gridColor = Color.White.copy(alpha = 0.16f)
                    for (i in 0..gridCount) {
                        val offset = -loupeRadius + i * cellSize
                        drawLine(
                            color = gridColor,
                            start = Offset(loupeCenter.x + offset, loupeCenter.y - loupeRadius),
                            end = Offset(loupeCenter.x + offset, loupeCenter.y + loupeRadius),
                            strokeWidth = 0.8f
                        )
                        drawLine(
                            color = gridColor,
                            start = Offset(loupeCenter.x - loupeRadius, loupeCenter.y + offset),
                            end = Offset(loupeCenter.x + loupeRadius, loupeCenter.y + offset),
                            strokeWidth = 0.8f
                        )
                    }

                    // Highlighted center target pixel box
                    val centerBoxTopLeft = Offset(
                        loupeCenter.x - cellSize / 2f,
                        loupeCenter.y - cellSize / 2f
                    )
                    drawRect(
                        color = Color.Black.copy(alpha = 0.85f),
                        topLeft = centerBoxTopLeft,
                        size = Size(cellSize, cellSize),
                        style = Stroke(width = 3.2f)
                    )
                    drawRect(
                        color = Color.White,
                        topLeft = centerBoxTopLeft,
                        size = Size(cellSize, cellSize),
                        style = Stroke(width = 1.6f)
                    )
                }

                // Sampled-color outer bezel ring + crisp border
                drawCircle(
                    color = swatchColor,
                    radius = loupeRadius,
                    center = loupeCenter,
                    style = Stroke(width = 6.dp.toPx())
                )
                drawCircle(
                    color = Color.White.copy(alpha = 0.9f),
                    radius = loupeRadius + 3.dp.toPx(),
                    center = loupeCenter,
                    style = Stroke(width = 1.4.dp.toPx())
                )
            }
        }

        // Top Floating Liquid Glass Color HUD Bar
        Surface(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .padding(top = 18.dp, start = 16.dp, end = 16.dp),
            shape = RoundedCornerShape(999.dp),
            color = Color(0xE6111622),
            shadowElevation = 12.dp,
            border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = 0.16f))
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 9.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                // Live Swatch Circle
                Box(
                    modifier = Modifier
                        .size(26.dp)
                        .clip(CircleShape)
                        .background(swatchColor)
                        .border(1.5.dp, Color.White.copy(alpha = 0.8f), CircleShape)
                )

                // Live HEX & RGB readout
                Column {
                    Text(
                        text = activeValue,
                        color = Color.White,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                        fontFamily = FontFamily.Monospace
                    )
                    Text(
                        text = if (copyFormat == ColorCopyFormat.HEX) {
                            "$rgbString  •  $safeX, $safeY"
                        } else {
                            "$hexCode  •  $safeX, $safeY"
                        },
                        color = Color(0xFFB8C4D8),
                        fontSize = 11.sp,
                        fontFamily = FontFamily.Monospace
                    )
                }

                Spacer(modifier = Modifier.width(4.dp))

                // Format Switcher Pills (HEX / RGB / HSL)
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(Color.White.copy(alpha = 0.08f))
                        .padding(2.dp),
                    horizontalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    ColorCopyFormat.entries.forEach { fmt ->
                        val selected = fmt == copyFormat
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(
                                    if (selected) Color(0xFF3B82F6) else Color.Transparent
                                )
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

                // Explicit Copy Button (handy with keyboard arrow nudging)
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(Color.White.copy(alpha = 0.14f))
                        .clickable { onPickConfirmed() }
                        .padding(horizontal = 10.dp, vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.ContentCopy,
                        contentDescription = "Copy color",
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

                // Cancel Button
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
                        contentDescription = "Cancel color picker",
                        tint = Color(0xFFE2E8F0),
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }

        // Compact Bottom Hint Pill
        Surface(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(bottom = 18.dp),
            shape = RoundedCornerShape(999.dp),
            color = Color(0xCC0F141F),
            border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = 0.12f))
        ) {
            Text(
                text = "Click or drag & release to copy  •  Arrows nudge 1px  •  Tab switches format  •  Esc cancels",
                color = Color(0xFFCBD5E1),
                fontSize = 11.sp,
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp)
            )
        }
    }
}
