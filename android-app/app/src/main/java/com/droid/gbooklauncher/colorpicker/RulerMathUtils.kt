package com.droid.gbooklauncher.colorpicker

import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.util.Locale
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.roundToInt

enum class RulerCopyFormat(val label: String) {
    PX("px"),
    DP("dp"),
    CSS("CSS")
}

@Serializable
data class RulerMeasurement(
    val widthPx: Int,
    val heightPx: Int,
    val widthDp: Int,
    val heightDp: Int,
    val diagonalPx: Int,
    val aspectRatio: String,
    val x1: Int,
    val y1: Int,
    val x2: Int,
    val y2: Int,
    val measuredAt: Long = 0L
)

/**
 * Pure JVM-testable geometry, dp conversion, aspect-ratio simplification, and
 * measurement history storage shared between [ScreenRulerOverlayActivity] and
 * the bundled `pixel-ruler` extension.
 */
object RulerMathUtils {

    const val PLUGIN_ID = "pixel-ruler"
    const val STORAGE_KEY_HISTORY = "recent_measurements"
    private const val MAX_HISTORY = 25

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    fun computeMeasurement(
        x1: Int,
        y1: Int,
        x2: Int,
        y2: Int,
        density: Float,
        measuredAt: Long = System.currentTimeMillis()
    ): RulerMeasurement {
        val wPx = abs(x2 - x1)
        val hPx = abs(y2 - y1)
        val safeDensity = density.coerceAtLeast(0.5f)
        val wDp = (wPx / safeDensity).roundToInt()
        val hDp = (hPx / safeDensity).roundToInt()
        val diagPx = hypot(wPx.toDouble(), hPx.toDouble()).roundToInt()

        return RulerMeasurement(
            widthPx = wPx,
            heightPx = hPx,
            widthDp = wDp,
            heightDp = hDp,
            diagonalPx = diagPx,
            aspectRatio = formatAspectRatio(wPx, hPx),
            x1 = x1,
            y1 = y1,
            x2 = x2,
            y2 = y2,
            measuredAt = measuredAt
        )
    }

    fun formatAspectRatio(width: Int, height: Int): String {
        if (width <= 0 || height <= 0) return "—"
        val g = gcd(width, height)
        val rw = width / g
        val rh = height / g
        return if (rw <= 24 && rh <= 24) {
            "$rw:$rh"
        } else {
            String.format(Locale.US, "%.2f:1", width.toDouble() / height.toDouble())
        }
    }

    fun formatForCopy(m: RulerMeasurement, format: RulerCopyFormat): String = when (format) {
        RulerCopyFormat.PX -> when {
            m.heightPx == 0 -> "${m.widthPx}px"
            m.widthPx == 0 -> "${m.heightPx}px"
            else -> "${m.widthPx} × ${m.heightPx} px"
        }
        RulerCopyFormat.DP -> when {
            m.heightDp == 0 -> "${m.widthDp}dp"
            m.widthDp == 0 -> "${m.heightDp}dp"
            else -> "${m.widthDp} × ${m.heightDp} dp"
        }
        RulerCopyFormat.CSS -> "width: ${m.widthPx}px; height: ${m.heightPx}px;"
    }

    fun parseHistory(existingJson: String?): List<RulerMeasurement> {
        if (existingJson.isNullOrBlank()) return emptyList()
        return try {
            json.decodeFromString<List<RulerMeasurement>>(existingJson)
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun appendMeasurementToHistory(
        existingJson: String?,
        measurement: RulerMeasurement
    ): String {
        val existing = parseHistory(existingJson)
        val updated = (listOf(measurement) + existing).take(MAX_HISTORY)
        return json.encodeToString(updated)
    }

    private fun gcd(a: Int, b: Int): Int {
        var x = abs(a)
        var y = abs(b)
        while (y != 0) {
            val t = x % y
            x = y
            y = t
        }
        return x.coerceAtLeast(1)
    }
}
