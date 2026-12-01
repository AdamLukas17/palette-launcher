package com.droid.gbooklauncher.ui.components

import java.util.Locale
import kotlin.math.roundToInt

data class ParsedGradientSpec(
    val isRadial: Boolean,
    val angleDeg: Float,
    val colorsArgb: List<Int>
)

data class ParsedCubicBezier(
    val x1: Float,
    val y1: Float,
    val x2: Float,
    val y2: Float,
    val durationMs: Int
)

data class ParsedDimensionSpec(
    val width: Float,
    val height: Float,
    val unitLabel: String
)

data class ParsedGridSpec(
    val canvasWidth: Int,
    val columns: Int,
    val gutter: Int,
    val margin: Int
)

data class ParsedRadiusPair(
    val outerRadius: Float,
    val padding: Float
)

data class ParsedGlassSpec(
    val isConcentric: Boolean,
    val fillColorsArgb: List<Int>,
    val fillAlpha: Float,
    val borderColorArgb: Int,
    val blurPx: Int,
    val saturationPct: Int,
    val radiusPx: Float,
    val isDarkSurface: Boolean,
    val outerRadius: Float,
    val padding: Float
)

data class ParsedShadowSpec(
    val elevationDp: Float,
    val cornerRadiusDp: Float,
    val isBrutalist: Boolean,
    val isInset: Boolean,
    val offsetX: Float,
    val offsetY: Float,
    val blurPx: Float,
    val shadowColorArgb: Int
)

data class ParsedSvgSpec(
    val paths: List<String>,
    val isStroke: Boolean,
    val strokeWidth: Float
)

data class ParsedCvdProfileRow(
    val profileName: String,
    val colorsArgb: List<Int>,
    val status: String
)

data class ParsedM3Roles(
    val primary: Int,
    val onPrimary: Int,
    val primaryContainer: Int,
    val onPrimaryContainer: Int,
    val surface: Int
)

/**
 * Pure JVM-testable parser that extracts structured visual parameters (hex palettes,
 * rgba/glass recipes, shadows, gradients, cubic-bezier curves, dimensions, grids,
 * concentric radii, SVG paths, and image paths) from designer extension Markdown so
 * [DesignerVisualStudioSection] updates faithfully whenever the user clicks between items.
 */
object DesignerVisualParser {

    private val HEX_REGEX = Regex("#([0-9A-Fa-f]{6})\\b")
    private val RGBA_REGEX = Regex(
        "rgba?\\(\\s*(\\d{1,3})\\s*,\\s*(\\d{1,3})\\s*,\\s*(\\d{1,3})(?:\\s*,\\s*([0-9.]+))?\\s*\\)",
        RegexOption.IGNORE_CASE
    )
    private val COMPOSE_HEX_REGEX = Regex("0x([0-9A-Fa-f]{8})\\b")
    private val ANGLE_REGEX = Regex("(\\d{1,3})\\s*deg", RegexOption.IGNORE_CASE)
    private val BEZIER_REGEX = Regex(
        "cubic-bezier\\(\\s*([+-]?\\d*\\.?\\d+)\\s*,\\s*([+-]?\\d*\\.?\\d+)\\s*,\\s*([+-]?\\d*\\.?\\d+)\\s*,\\s*([+-]?\\d*\\.?\\d+)\\s*\\)",
        RegexOption.IGNORE_CASE
    )
    private val DURATION_REGEX = Regex("(\\d{2,4})\\s*ms\\b", RegexOption.IGNORE_CASE)
    private val DIM_REGEX = Regex("(\\d{2,5}(?:\\.\\d+)?)\\s*[×xX]\\s*(\\d{2,5}(?:\\.\\d+)?)\\s*(px|dp|pt|mm|in)?")
    private val SINGLE_UNIT_REGEX = Regex("\\b(\\d{1,4}(?:\\.\\d+)?)\\s*(px|dp|rem|pt)\\b", RegexOption.IGNORE_CASE)
    private val RATIO_REGEX = Regex("\\b(\\d{1,2}(?:\\.\\d+)?)\\s*:\\s*(\\d{1,2}(?:\\.\\d+)?)\\b")
    private val SVG_PATH_D_REGEX = Regex("""<path\b[^>]*\bd="([^"]+)"""", RegexOption.IGNORE_CASE)
    private val SVG_STROKE_WIDTH_REGEX = Regex("""stroke-width="([0-9.]+)"""", RegexOption.IGNORE_CASE)
    private val FILE_PATH_REGEX = Regex(
        """(/storage/emulated/\d+/[^\s`"'|]+\.(?:png|jpe?g|webp|gif|bmp|heic|pdf|mp4|mkv|webm|mov))""",
        RegexOption.IGNORE_CASE
    )

    fun extractHexColors(text: String, maxCount: Int = 16): List<Int> {
        val seen = LinkedHashSet<Int>()
        for (match in HEX_REGEX.findAll(text)) {
            val hex = match.groupValues[1]
            val parsed = hex.toLongOrNull(16) ?: continue
            val argb = (0xFF000000L or parsed).toInt()
            seen.add(argb)
            if (seen.size >= maxCount) break
        }
        return seen.toList()
    }

    fun extractRgbaColors(text: String, maxCount: Int = 8): List<Int> {
        val out = mutableListOf<Int>()
        for (match in RGBA_REGEX.findAll(text)) {
            val r = match.groupValues[1].toIntOrNull()?.coerceIn(0, 255) ?: continue
            val g = match.groupValues[2].toIntOrNull()?.coerceIn(0, 255) ?: continue
            val b = match.groupValues[3].toIntOrNull()?.coerceIn(0, 255) ?: continue
            val aFloat = match.groupValues.getOrNull(4)?.toFloatOrNull()?.coerceIn(0f, 1f) ?: 1f
            val a = (aFloat * 255f).roundToInt().coerceIn(0, 255)
            val argb = (a shl 24) or (r shl 16) or (g shl 8) or b
            out.add(argb)
            if (out.size >= maxCount) break
        }
        return out
    }

    fun formatHex(argb: Int): String {
        val r = (argb shr 16) and 0xFF
        val g = (argb shr 8) and 0xFF
        val b = argb and 0xFF
        return String.format(Locale.US, "#%02X%02X%02X", r, g, b)
    }

    fun extractGradient(text: String): ParsedGradientSpec? {
        val hexColors = extractHexColors(text, maxCount = 6)
        val colors = if (hexColors.size >= 2) hexColors else extractRgbaColors(text, maxCount = 6)
        if (colors.size < 2) return null
        val isRadial = text.contains("radial-gradient", ignoreCase = true) ||
            text.contains("radialGradient", ignoreCase = true)
        val angle = ANGLE_REGEX.find(text)?.groupValues?.getOrNull(1)?.toFloatOrNull() ?: 135f
        return ParsedGradientSpec(
            isRadial = isRadial,
            angleDeg = angle.coerceIn(0f, 360f),
            colorsArgb = colors
        )
    }

    fun extractCubicBezier(text: String): ParsedCubicBezier? {
        val m = BEZIER_REGEX.find(text)
        val duration = DURATION_REGEX.find(text)?.groupValues?.getOrNull(1)?.toIntOrNull()
            ?.coerceIn(120, 1200) ?: 350
        if (m != null) {
            val x1 = m.groupValues[1].toFloatOrNull() ?: 0.2f
            val y1 = m.groupValues[2].toFloatOrNull() ?: 0f
            val x2 = m.groupValues[3].toFloatOrNull() ?: 0f
            val y2 = m.groupValues[4].toFloatOrNull() ?: 1f
            return ParsedCubicBezier(
                x1 = x1.coerceIn(0f, 1f),
                y1 = y1.coerceIn(-0.5f, 1.5f),
                x2 = x2.coerceIn(0f, 1f),
                y2 = y2.coerceIn(-0.5f, 1.5f),
                durationMs = duration
            )
        }
        if (text.contains("linear", ignoreCase = true)) {
            return ParsedCubicBezier(0f, 0f, 1f, 1f, duration)
        }
        return null
    }

    fun extractDimensions(title: String, markdown: String): ParsedDimensionSpec? {
        val combined = "$title\n$markdown"
        val dimMatch = DIM_REGEX.find(combined)
        if (dimMatch != null) {
            val w = dimMatch.groupValues[1].toFloatOrNull()
            val h = dimMatch.groupValues[2].toFloatOrNull()
            if (w != null && h != null && w > 0f && h > 0f) {
                val unit = dimMatch.groupValues[3].ifBlank { "px" }
                return ParsedDimensionSpec(w, h, unit)
            }
        }
        val ratioMatch = RATIO_REGEX.find(combined)
        if (ratioMatch != null) {
            val rw = ratioMatch.groupValues[1].toFloatOrNull()
            val rh = ratioMatch.groupValues[2].toFloatOrNull()
            if (rw != null && rh != null && rw > 0f && rh > 0f) {
                return ParsedDimensionSpec(rw, rh, "ratio")
            }
        }
        return null
    }

    fun extractPrimaryPixelSize(title: String, markdown: String): Float? {
        val dims = extractDimensions(title, markdown)
        if (dims != null && dims.unitLabel != "ratio") {
            return dims.width
        }
        val m = SINGLE_UNIT_REGEX.find("$title\n$markdown") ?: return null
        val value = m.groupValues[1].toFloatOrNull() ?: return null
        return when (m.groupValues[2].lowercase(Locale.US)) {
            "rem" -> value * 16f
            "pt" -> value * 1.333f
            else -> value
        }
    }

    fun extractGridSpec(title: String, markdown: String): ParsedGridSpec {
        val combined = "$title\n$markdown"
        val cols = Regex("(\\d{1,2})\\s*(?:col|column)", RegexOption.IGNORE_CASE)
            .find(combined)?.groupValues?.getOrNull(1)?.toIntOrNull()?.coerceIn(2, 16) ?: 12
        val width = Regex("(?:canvas|width|viewport)[^\\d]{0,16}(\\d{3,4})", RegexOption.IGNORE_CASE)
            .find(combined)?.groupValues?.getOrNull(1)?.toIntOrNull()?.coerceIn(320, 3840)
            ?: Regex("\\b(1440|1280|1024|834|768|390|375)\\b").find(combined)?.value?.toIntOrNull()
            ?: 1440
        val gutter = Regex("gutter[^\\d]{0,16}(\\d{1,3})", RegexOption.IGNORE_CASE)
            .find(combined)?.groupValues?.getOrNull(1)?.toIntOrNull()?.coerceIn(4, 64) ?: 24
        val margin = Regex("margin[^\\d]{0,16}(\\d{1,3})", RegexOption.IGNORE_CASE)
            .find(combined)?.groupValues?.getOrNull(1)?.toIntOrNull()?.coerceIn(0, 160) ?: 48
        return ParsedGridSpec(width, cols, gutter, margin)
    }

    fun extractRadiusPair(title: String, markdown: String): ParsedRadiusPair {
        val combined = "$title\n$markdown"
        val outer = Regex("outer[^\\d]{0,20}(\\d{1,3})", RegexOption.IGNORE_CASE)
            .find(combined)?.groupValues?.getOrNull(1)?.toFloatOrNull()?.coerceIn(4f, 48f) ?: 24f
        val pad = Regex("padding[^\\d]{0,20}(\\d{1,3})", RegexOption.IGNORE_CASE)
            .find(combined)?.groupValues?.getOrNull(1)?.toFloatOrNull()?.coerceIn(0f, 32f) ?: 8f
        return ParsedRadiusPair(outer, pad)
    }

    fun extractGlassSpec(title: String, markdown: String): ParsedGlassSpec {
        val combined = "$title\n$markdown"
        val isConcentric = title.contains("Concentric", ignoreCase = true) ||
            title.contains("Inner Radius", ignoreCase = true) ||
            title.contains("Outer ", ignoreCase = true) ||
            (markdown.contains("Outer Radius", ignoreCase = true) &&
                markdown.contains("Inner Radius", ignoreCase = true))

        val radiusPair = extractRadiusPair(title, markdown)

        // Extract `background: ...;` line from CSS block or `Surface Fill` table row
        val bgLine = Regex("background:\\s*([^;\\n]+)", RegexOption.IGNORE_CASE)
            .find(markdown)?.groupValues?.getOrNull(1)
            ?: Regex("Surface Fill[^\\n]*", RegexOption.IGNORE_CASE).find(markdown)?.value
            ?: ""
        val bgColors = extractRgbaColors(bgLine, maxCount = 4).ifEmpty {
            COMPOSE_HEX_REGEX.find(markdown)?.groupValues?.getOrNull(1)?.toLongOrNull(16)
                ?.let { listOf(it.toInt()) }
                ?: listOf(0x94FFFFFF.toInt())
        }

        val firstAlpha = (((bgColors.first() ushr 24) and 0xFF) / 255f).coerceIn(0.12f, 0.95f)

        val borderLine = Regex("border:\\s*([^;\\n]+)", RegexOption.IGNORE_CASE)
            .find(markdown)?.groupValues?.getOrNull(1)
            ?: Regex("Specular Border[^\\n]*", RegexOption.IGNORE_CASE).find(markdown)?.value
            ?: ""
        val borderColor = extractRgbaColors(borderLine, maxCount = 1).firstOrNull()
            ?: 0x99FFFFFF.toInt()

        val blurPx = Regex("blur\\((\\d{1,3})px\\)", RegexOption.IGNORE_CASE)
            .find(markdown)?.groupValues?.getOrNull(1)?.toIntOrNull()
            ?: Regex("(\\d{1,3})px\\s*Blur", RegexOption.IGNORE_CASE)
                .find(combined)?.groupValues?.getOrNull(1)?.toIntOrNull()
            ?: 24

        val satPct = Regex("saturate\\((\\d{2,3})%\\)", RegexOption.IGNORE_CASE)
            .find(markdown)?.groupValues?.getOrNull(1)?.toIntOrNull()
            ?: 180

        val radiusPx = Regex("border-radius:\\s*(\\d{1,4})px", RegexOption.IGNORE_CASE)
            .find(markdown)?.groupValues?.getOrNull(1)?.toFloatOrNull()
            ?: Regex("Corner Radius[^\\d]{0,16}(\\d{1,4})px", RegexOption.IGNORE_CASE)
                .find(markdown)?.groupValues?.getOrNull(1)?.toFloatOrNull()
            ?: 24f

        val c0 = bgColors.first()
        val avgLum = (((c0 shr 16) and 0xFF) * 0.299 +
            ((c0 shr 8) and 0xFF) * 0.587 +
            (c0 and 0xFF) * 0.114) / 255.0
        val isDark = avgLum < 0.52 ||
            title.contains("Dark", ignoreCase = true) ||
            title.contains("HUD", ignoreCase = true)

        return ParsedGlassSpec(
            isConcentric = isConcentric,
            fillColorsArgb = bgColors,
            fillAlpha = firstAlpha,
            borderColorArgb = borderColor,
            blurPx = blurPx,
            saturationPct = satPct,
            radiusPx = radiusPx,
            isDarkSurface = isDark,
            outerRadius = radiusPair.outerRadius,
            padding = radiusPair.padding
        )
    }

    fun extractShadowSpec(title: String, markdown: String): ParsedShadowSpec {
        val combined = "$title\n$markdown"
        val isBrutalist = combined.contains("Brutalist", ignoreCase = true) ||
            combined.contains("Hard Shadow", ignoreCase = true)
        val isInset = combined.contains("Inset", ignoreCase = true)

        val elevationDp = Regex("elevation\\s*=\\s*(\\d{1,2})\\.dp", RegexOption.IGNORE_CASE)
            .find(markdown)?.groupValues?.getOrNull(1)?.toFloatOrNull()
            ?: when {
                isBrutalist -> 0f
                isInset -> 0f
                title.contains("Level 1", ignoreCase = true) -> 1f
                title.contains("Level 2", ignoreCase = true) -> 3f
                title.contains("Level 3", ignoreCase = true) -> 6f
                title.contains("Level 4", ignoreCase = true) -> 8f
                title.contains("Level 5", ignoreCase = true) -> 12f
                title.contains("Modal", ignoreCase = true) -> 18f
                title.contains("Popover", ignoreCase = true) -> 10f
                else -> 8f
            }

        val cornerRadiusDp = Regex("RoundedCornerShape\\((\\d{1,2})\\.dp\\)", RegexOption.IGNORE_CASE)
            .find(markdown)?.groupValues?.getOrNull(1)?.toFloatOrNull()
            ?: if (isBrutalist) 8f else 16f

        val layerMatch = Regex(
            "(?:inset\\s+)?(-?\\d{1,2})(?:px)?\\s+(-?\\d{1,2})(?:px)?\\s+(\\d{1,3})(?:px)?"
        ).find(markdown.substringAfter("box-shadow", markdown))
        val offsetX = layerMatch?.groupValues?.getOrNull(1)?.toFloatOrNull()
            ?: if (isBrutalist) 6f else 0f
        val offsetY = layerMatch?.groupValues?.getOrNull(2)?.toFloatOrNull()
            ?: if (isBrutalist) 6f else elevationDp
        val blurPx = layerMatch?.groupValues?.getOrNull(3)?.toFloatOrNull()
            ?: if (isBrutalist) 0f else elevationDp * 2.5f

        val hexAccent = extractHexColors(combined, maxCount = 1).firstOrNull()
        val composeAccent = COMPOSE_HEX_REGEX.find(markdown)?.groupValues?.getOrNull(1)?.toLongOrNull(16)?.toInt()
        val rgbaAccent = extractRgbaColors(markdown, maxCount = 1).firstOrNull()
        val rawColor = hexAccent ?: composeAccent ?: rgbaAccent ?: 0xFF0F172A.toInt()
        // Force opaque RGB so Compose shadow ambient/spot colors remain clearly visible
        val shadowColor = (0xFF000000L or (rawColor.toLong() and 0x00FFFFFFL)).toInt()

        return ParsedShadowSpec(
            elevationDp = elevationDp.coerceIn(0f, 28f),
            cornerRadiusDp = cornerRadiusDp.coerceIn(0f, 28f),
            isBrutalist = isBrutalist,
            isInset = isInset,
            offsetX = offsetX,
            offsetY = offsetY,
            blurPx = blurPx,
            shadowColorArgb = shadowColor
        )
    }

    fun extractCvdProfiles(title: String, markdown: String): List<ParsedCvdProfileRow> {
        val rows = mutableListOf<ParsedCvdProfileRow>()
        val originalColors = extractHexColors(title, maxCount = 2).ifEmpty {
            extractHexColors(markdown.lineSequence().take(4).joinToString("\n"), maxCount = 2)
        }
        if (originalColors.isNotEmpty()) {
            rows.add(ParsedCvdProfileRow("Normal", originalColors, "Base"))
        }

        val targetProfiles = listOf("Protanopia", "Deuteranopia", "Tritanopia", "Achromatopsia")
        for (line in markdown.lineSequence()) {
            val matchedProfile = targetProfiles.firstOrNull { line.contains(it, ignoreCase = true) }
                ?: continue
            val hexes = extractHexColors(line, maxCount = 2)
            if (hexes.isEmpty()) continue
            val status = when {
                line.contains("Collision", ignoreCase = true) -> "Collision"
                line.contains("Caution", ignoreCase = true) -> "Caution"
                line.contains("Safe", ignoreCase = true) -> "Safe"
                else -> "Sim"
            }
            rows.add(ParsedCvdProfileRow(matchedProfile, hexes, status))
        }
        return rows
    }

    fun extractM3Roles(markdown: String): ParsedM3Roles? {
        fun findRoleHex(roleName: String): Int? {
            val regex = Regex("\\b$roleName\\b[^#\\n]{0,30}#([0-9A-Fa-f]{6})\\b")
            val hex = regex.find(markdown)?.groupValues?.getOrNull(1) ?: return null
            val parsed = hex.toLongOrNull(16) ?: return null
            return (0xFF000000L or parsed).toInt()
        }
        val primary = findRoleHex("primary") ?: return null
        val onPrimary = findRoleHex("onPrimary") ?: 0xFFFFFFFF.toInt()
        val container = findRoleHex("primaryContainer") ?: primary
        val onContainer = findRoleHex("onPrimaryContainer") ?: 0xFF0F172A.toInt()
        val surface = findRoleHex("surface") ?: 0xFFF8FAFC.toInt()
        return ParsedM3Roles(primary, onPrimary, container, onContainer, surface)
    }

    fun extractSvgSpec(markdown: String): ParsedSvgSpec? {
        val paths = SVG_PATH_D_REGEX.findAll(markdown).map { it.groupValues[1] }.toList()
        if (paths.isEmpty()) return null
        val isStroke = markdown.contains("""fill="none"""", ignoreCase = true) ||
            markdown.contains("stroke=", ignoreCase = true)
        val strokeW = SVG_STROKE_WIDTH_REGEX.find(markdown)?.groupValues?.getOrNull(1)
            ?.toFloatOrNull()?.coerceIn(0.8f, 4f) ?: 2f
        return ParsedSvgSpec(paths = paths, isStroke = isStroke, strokeWidth = strokeW)
    }

    fun extractImagePath(markdown: String): String? {
        return FILE_PATH_REGEX.find(markdown)?.groupValues?.getOrNull(1)
    }
}
