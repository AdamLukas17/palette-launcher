package com.droid.gbooklauncher.colorpicker

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Looper
import com.droid.gbooklauncher.R
import java.util.concurrent.atomic.AtomicBoolean

/**
 * In-memory handoff channel between [ScreenCaptureService] and [ColorPickerOverlayActivity].
 *
 * Captured screenshots never touch disk and are cleared as soon as the picker closes.
 */
object ScreenCaptureSession {
    interface Listener {
        fun onCaptureSuccess(bitmap: Bitmap)
        fun onCaptureFailure(message: String)
    }

    private val mainHandler = Handler(Looper.getMainLooper())

    @Volatile
    private var listener: Listener? = null

    fun setListener(l: Listener?) {
        listener = l
    }

    fun deliverBitmap(bitmap: Bitmap) {
        mainHandler.post {
            val target = listener
            if (target != null) {
                target.onCaptureSuccess(bitmap)
            } else {
                bitmap.recycle()
            }
        }
    }

    fun deliverError(message: String) {
        mainHandler.post {
            listener?.onCaptureFailure(message)
        }
    }
}

/**
 * Short-lived Android 14+ compliant `mediaProjection` foreground service that captures
 * a single screen frame in RAM and immediately stops MediaProjection + itself.
 */
class ScreenCaptureService : Service() {

    private var mediaProjection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var imageReader: ImageReader? = null
    private var captureThread: HandlerThread? = null
    private val mainHandler = Handler(Looper.getMainLooper())
    private val finished = AtomicBoolean(false)

    private val timeoutRunnable = Runnable {
        if (finished.compareAndSet(false, true)) {
            cleanupResources()
            ScreenCaptureSession.deliverError("Screen capture timed out")
            stopSelfCleanly()
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        ensureNotificationChannel()
        val notification = Notification.Builder(this, CHANNEL_ID)
            .setContentTitle("Palette Color Picker")
            .setContentText("Capturing screen frame…")
            .setSmallIcon(R.drawable.ic_launcher_monochrome)
            .setOngoing(true)
            .build()

        try {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
            )
        } catch (e: Exception) {
            ScreenCaptureSession.deliverError("Unable to start capture service: ${e.message}")
            stopSelf()
            return START_NOT_STICKY
        }

        if (intent == null) {
            ScreenCaptureSession.deliverError("Missing screen capture request")
            stopSelfCleanly()
            return START_NOT_STICKY
        }

        val resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, Int.MIN_VALUE)
        val projectionData: Intent? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableExtra(EXTRA_DATA, Intent::class.java)
        } else {
            @Suppress("DEPRECATION")
            intent.getParcelableExtra(EXTRA_DATA)
        }
        val width = intent.getIntExtra(EXTRA_WIDTH, 1280).coerceIn(64, 4096)
        val height = intent.getIntExtra(EXTRA_HEIGHT, 720).coerceIn(64, 4096)
        val densityDpi = intent.getIntExtra(EXTRA_DENSITY_DPI, 160).coerceIn(72, 640)

        if (projectionData == null || resultCode == Int.MIN_VALUE) {
            ScreenCaptureSession.deliverError("Screen capture permission denied")
            stopSelfCleanly()
            return START_NOT_STICKY
        }

        captureSingleFrame(resultCode, projectionData, width, height, densityDpi)
        return START_NOT_STICKY
    }

    private fun captureSingleFrame(
        resultCode: Int,
        data: Intent,
        width: Int,
        height: Int,
        densityDpi: Int
    ) {
        try {
            val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            val projection = mpm.getMediaProjection(resultCode, data)
            if (projection == null) {
                ScreenCaptureSession.deliverError("Screen capture unavailable")
                stopSelfCleanly()
                return
            }
            mediaProjection = projection

            val thread = HandlerThread("PaletteScreenCapture").apply { start() }
            captureThread = thread
            val bgHandler = Handler(thread.looper)

            // Android 14+ requires registering a MediaProjection.Callback before createVirtualDisplay()
            projection.registerCallback(
                object : MediaProjection.Callback() {
                    override fun onStop() {
                        if (finished.compareAndSet(false, true)) {
                            cleanupResources()
                            ScreenCaptureSession.deliverError("Screen capture stopped")
                            stopSelfCleanly()
                        }
                    }
                },
                bgHandler
            )

            val reader = ImageReader.newInstance(width, height, PixelFormat.RGBA_8888, 2)
            imageReader = reader

            reader.setOnImageAvailableListener({ r ->
                val image = try {
                    r.acquireLatestImage()
                } catch (_: Exception) {
                    null
                } ?: return@setOnImageAvailableListener

                if (!finished.compareAndSet(false, true)) {
                    image.close()
                    return@setOnImageAvailableListener
                }

                mainHandler.removeCallbacks(timeoutRunnable)

                val capturedBitmap = try {
                    val plane = image.planes[0]
                    val buffer = plane.buffer
                    val pixelStride = plane.pixelStride
                    val rowStride = plane.rowStride
                    val rowPadding = rowStride - pixelStride * width
                    val paddedWidth = width + if (pixelStride > 0) rowPadding / pixelStride else 0
                    val padded = Bitmap.createBitmap(paddedWidth, height, Bitmap.Config.ARGB_8888)
                    padded.copyPixelsFromBuffer(buffer)
                    if (paddedWidth == width) {
                        padded
                    } else {
                        val cropped = Bitmap.createBitmap(padded, 0, 0, width, height)
                        padded.recycle()
                        cropped
                    }
                } catch (_: Exception) {
                    null
                } finally {
                    image.close()
                }

                cleanupResources()
                if (capturedBitmap != null) {
                    ScreenCaptureSession.deliverBitmap(capturedBitmap)
                } else {
                    ScreenCaptureSession.deliverError("Failed to read screen frame")
                }
                stopSelfCleanly()
            }, bgHandler)

            virtualDisplay = projection.createVirtualDisplay(
                "PaletteColorPickerCapture",
                width,
                height,
                densityDpi,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
                reader.surface,
                null,
                bgHandler
            )

            mainHandler.postDelayed(timeoutRunnable, CAPTURE_TIMEOUT_MS)
        } catch (e: Exception) {
            if (finished.compareAndSet(false, true)) {
                cleanupResources()
                ScreenCaptureSession.deliverError("Capture error: ${e.message}")
                stopSelfCleanly()
            }
        }
    }

    private fun cleanupResources() {
        mainHandler.removeCallbacks(timeoutRunnable)
        try {
            imageReader?.setOnImageAvailableListener(null, null)
            imageReader?.close()
        } catch (_: Exception) {
        }
        imageReader = null

        try {
            virtualDisplay?.release()
        } catch (_: Exception) {
        }
        virtualDisplay = null

        try {
            mediaProjection?.stop()
        } catch (_: Exception) {
        }
        mediaProjection = null

        try {
            captureThread?.quitSafely()
        } catch (_: Exception) {
        }
        captureThread = null
    }

    private fun stopSelfCleanly() {
        mainHandler.post {
            try {
                stopForeground(STOP_FOREGROUND_REMOVE)
            } catch (_: Exception) {
            }
            stopSelf()
        }
    }

    override fun onDestroy() {
        cleanupResources()
        super.onDestroy()
    }

    private fun ensureNotificationChannel() {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (nm.getNotificationChannel(CHANNEL_ID) == null) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Palette Color Picker",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Temporary single-frame screen capture for eyedropper color picking"
                setShowBadge(false)
            }
            nm.createNotificationChannel(channel)
        }
    }

    companion object {
        private const val CHANNEL_ID = "palette_color_picker_capture"
        private const val NOTIFICATION_ID = 4102
        private const val CAPTURE_TIMEOUT_MS = 4_000L

        const val EXTRA_RESULT_CODE = "result_code"
        const val EXTRA_DATA = "projection_data"
        const val EXTRA_WIDTH = "capture_width"
        const val EXTRA_HEIGHT = "capture_height"
        const val EXTRA_DENSITY_DPI = "capture_dpi"
    }
}
