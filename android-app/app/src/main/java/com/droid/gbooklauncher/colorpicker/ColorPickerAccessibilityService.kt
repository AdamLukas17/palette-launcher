package com.droid.gbooklauncher.colorpicker

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.graphics.Bitmap
import android.os.Handler
import android.os.Looper
import android.view.Display
import android.view.accessibility.AccessibilityEvent

/**
 * Minimal, privacy-first AccessibilityService used exclusively to invoke Android's
 * official `takeScreenshot(displayId, ...)` API (API 30+) when the user explicitly
 * launches Palette's Color Picker.
 *
 * - Subscribes to ZERO accessibility events (`accessibilityEventTypes` omitted)
 * - `canRetrieveWindowContent="false"` and `canPerformGestures="false"`
 * - Screenshots stay strictly in RAM and are never written to disk
 * - Captures whichever display Palette / the mouse cursor is currently active on
 *   without triggering the MediaProjection "Choose display / Share" prompt.
 */
class ColorPickerAccessibilityService : AccessibilityService() {

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // Intentionally no-op: this service never monitors UI events or text.
    }

    override fun onInterrupt() {
        // No-op
    }

    override fun onUnbind(intent: Intent?): Boolean {
        if (instance === this) {
            instance = null
        }
        return super.onUnbind(intent)
    }

    override fun onDestroy() {
        if (instance === this) {
            instance = null
        }
        super.onDestroy()
    }

    private fun captureInternal(
        displayId: Int,
        allowIntervalRetry: Boolean,
        allowDefaultFallback: Boolean,
        onSuccess: (Bitmap) -> Unit,
        onFailure: (Int, String) -> Unit
    ) {
        try {
            takeScreenshot(
                displayId,
                mainExecutor,
                object : TakeScreenshotCallback {
                    override fun onSuccess(screenshot: ScreenshotResult) {
                        val softwareBitmap = try {
                            val hwBuffer = screenshot.hardwareBuffer
                            val colorSpace = screenshot.colorSpace
                            val hwBitmap = Bitmap.wrapHardwareBuffer(hwBuffer, colorSpace)
                            val copy = hwBitmap?.copy(Bitmap.Config.ARGB_8888, false)
                            hwBitmap?.recycle()
                            hwBuffer.close()
                            copy
                        } catch (_: Exception) {
                            null
                        }

                        if (softwareBitmap != null) {
                            onSuccess(softwareBitmap)
                        } else {
                            onFailure(-1, "Failed to read screenshot pixels")
                        }
                    }

                    override fun onFailure(errorCode: Int) {
                        when {
                            errorCode == ERROR_TAKE_SCREENSHOT_INTERVAL_TIME_SHORT && allowIntervalRetry -> {
                                mainHandler.postDelayed({
                                    captureInternal(
                                        displayId = displayId,
                                        allowIntervalRetry = false,
                                        allowDefaultFallback = allowDefaultFallback,
                                        onSuccess = onSuccess,
                                        onFailure = onFailure
                                    )
                                }, INTERVAL_RETRY_DELAY_MS)
                            }
                            errorCode == ERROR_TAKE_SCREENSHOT_INVALID_DISPLAY &&
                                allowDefaultFallback &&
                                displayId != Display.DEFAULT_DISPLAY -> {
                                captureInternal(
                                    displayId = Display.DEFAULT_DISPLAY,
                                    allowIntervalRetry = allowIntervalRetry,
                                    allowDefaultFallback = false,
                                    onSuccess = onSuccess,
                                    onFailure = onFailure
                                )
                            }
                            else -> {
                                val reason = when (errorCode) {
                                    ERROR_TAKE_SCREENSHOT_NO_ACCESSIBILITY_ACCESS ->
                                        "Accessibility screenshot permission not active"
                                    ERROR_TAKE_SCREENSHOT_INTERVAL_TIME_SHORT ->
                                        "Wait a second before picking another color"
                                    ERROR_TAKE_SCREENSHOT_INVALID_DISPLAY ->
                                        "Unable to capture this display directly"
                                    else -> "Instant capture failed (code $errorCode)"
                                }
                                onFailure(errorCode, reason)
                            }
                        }
                    }
                }
            )
        } catch (e: Exception) {
            onFailure(-2, e.message ?: "Instant capture error")
        }
    }

    companion object {
        private const val INTERVAL_RETRY_DELAY_MS = 1_050L
        private val mainHandler = Handler(Looper.getMainLooper())

        @Volatile
        private var instance: ColorPickerAccessibilityService? = null

        fun isEnabled(): Boolean = instance != null

        fun captureDisplay(
            displayId: Int,
            onSuccess: (Bitmap) -> Unit,
            onFailure: (Int, String) -> Unit
        ) {
            val service = instance
            if (service == null) {
                onFailure(ERROR_TAKE_SCREENSHOT_NO_ACCESSIBILITY_ACCESS, "Instant mode not enabled")
                return
            }
            service.captureInternal(
                displayId = displayId,
                allowIntervalRetry = true,
                allowDefaultFallback = true,
                onSuccess = onSuccess,
                onFailure = onFailure
            )
        }
    }
}
