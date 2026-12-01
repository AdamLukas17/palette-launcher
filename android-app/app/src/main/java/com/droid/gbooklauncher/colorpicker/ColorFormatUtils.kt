package com.droid.gbooklauncher.colorpicker

import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.util.Locale
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt

enum class ColorCopyFormat(val label: String) {
    HEX("HEX"),
    RGB("RGB"),
    HSL("HSL")
}

@Serializable
data class PickedColorEntry(
    val hex: String,
    val r: Int,
    val g: Int,
    val b: Int,
    val rgb: String,
    val hsl: String,
    val source: String = "screen",
    val pickedAt: Long = 0L
)

/**
 * Pure JVM-testable color formatting, WCAG contrast calculation, and picked-color
 * history JSON serialization shared between [ColorPickerOverlayActivity] and the
 * bundled `color-picker` extension.
 */
object ColorFormatUtils {

    const val PLUGIN_ID = "color-picker"
    const val STORAGE_KEY_HISTORY = "picked_colors"
    private const val MAX_HISTORY_ENTRIES = 30

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    fun red(argb: Int): Int = (argb shr 16) and 0xFF
    fun green(argb: Int): Int = (argb shr 8) and 0xFF
    fun blue(argb: Int): Int = argb and 0xFF

    fun argbToHex(argb: Int): String {
        return String.format(Locale.US, "#%02X%02X%02X", red(argb), green(argb), blue(argb))
    }

    fun argbToRgbString(argb: Int): String {
        return "rgb(${red(argb)}, ${green(argb)}, ${blue(argb)})"
    }

    fun argbToHslTriple(argb: Int): Triple<Int, Int, Int> {
        val r = red(argb) / 255.0
        val g = green(argb) / 255.0
        val b = blue(argb) / 255.0

        val maxVal = max(r, max(g, b))
        val minVal = min(r, min(g, b))
        val delta = maxVal - minVal
        val l = (maxVal + minVal) / 2.0

        val s = if (delta == 0.0) {
            0.0
        } else {
            delta / (1.0 - abs(2.0 * l - 1.0))
        }

        val hDeg = when {
            delta == 0.0 -> 0.0
            maxVal == r -> 60.0 * (((g - b) / delta) % 6.0)
            maxVal == g -> 60.0 * (((b - r) / delta) + 2.0)
            else -> 60.0 * (((r - g) / delta) + 4.0)
        }
        val normalizedH = ((hDeg % 360.0) + 360.0) % 360.0

        return Triple(
            normalizedH.roundToInt() % 360,
            (s * 100.0).roundToInt().coerceIn(0, 100),
            (l * 100.0).roundToInt().coerceIn(0, 100)
        )
    }

    fun argbToHslString(argb: Int): String {
        val (h, s, l) = argbToHslTriple(argb)
        return "hsl($h, $s%, $l%)"
    }

    fun argbToComposeLiteral(argb: Int): String {
        return String.format(Locale.US, "Color(0xFF%02X%02X%02X)", red(argb), green(argb), blue(argb))
    }

    fun formatColor(argb: Int, format: ColorCopyFormat): String = when (format) {
        ColorCopyFormat.HEX -> argbToHex(argb)
        ColorCopyFormat.RGB -> argbToRgbString(argb)
        ColorCopyFormat.HSL -> argbToHslString(argb)
    }

    fun relativeLuminance(argb: Int): Double {
        fun linearize(channel: Int): Double {
            val srgb = channel / 255.0
            return if (srgb <= 0.03928) srgb / 12.92 else ((srgb + 0.055) / 1.055).pow(2.4)
        }
        val r = linearize(red(argb))
        val g = linearize(green(argb))
        val b = linearize(blue(argb))
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }

    fun contrastRatio(fgArgb: Int, bgArgb: Int): Double {
        val l1 = relativeLuminance(fgArgb)
        val l2 = relativeLuminance(bgArgb)
        val lighter = max(l1, l2)
        val darker = min(l1, l2)
        return (lighter + 0.05) / (darker + 0.05)
    }

    fun shouldUseDarkTextOn(backgroundArgb: Int): Boolean {
        return relativeLuminance(backgroundArgb) > 0.42
    }

    fun parseHistory(existingJson: String?): List<PickedColorEntry> {
        if (existingJson.isNullOrBlank()) return emptyList()
        return try {
            json.decodeFromString<List<PickedColorEntry>>(existingJson)
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun appendPickedColorToHistory(
        existingJson: String?,
        argb: Int,
        source: String = "screen",
        timestampMs: Long = System.currentTimeMillis()
    ): String {
        val hex = argbToHex(argb)
        val entry = PickedColorEntry(
            hex = hex,
            r = red(argb),
            g = green(argb),
            b = blue(argb),
            rgb = argbToRgbString(argb),
            hsl = argbToHslString(argb),
            source = source,
            pickedAt = timestampMs
        )
        val existing = parseHistory(existingJson)
            .filterNot { it.hex.equals(hex, ignoreCase = true) }
        val updated = (listOf(entry) + existing).take(MAX_HISTORY_ENTRIES)
        return json.encodeToString(updated)
    }
}
