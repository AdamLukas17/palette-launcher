package com.droid.gbooklauncher.ui.components

import androidx.compose.ui.graphics.Color
import com.droid.gbooklauncher.model.PaletteItem
import com.droid.gbooklauncher.model.ResultCategory
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Curated semantic icon colors tuned for both light and dark Liquid Glass surfaces.
 *
 * The 7 default categories map 1-to-1 to the 7 chromatic swatches below, plus [GRAY]
 * is available as an optional neutral choice in Settings for users who prefer muted icons.
 */
enum class SemanticIconColor(
    val label: String,
    val lightTintArgb: Long,
    val darkTintArgb: Long
) {
    BLUE("Blue", lightTintArgb = 0xFF2563EB, darkTintArgb = 0xFF60A5FA),
    GREEN("Green", lightTintArgb = 0xFF16A34A, darkTintArgb = 0xFF4ADE80),
    ORANGE("Orange", lightTintArgb = 0xFFEA580C, darkTintArgb = 0xFFFB923C),
    ROSE("Rose", lightTintArgb = 0xFFDB2777, darkTintArgb = 0xFFF472B6),
    VIOLET("Violet", lightTintArgb = 0xFF7C3AED, darkTintArgb = 0xFFA78BFA),
    AMBER("Amber", lightTintArgb = 0xFFD97706, darkTintArgb = 0xFFFBBF24),
    TEAL("Teal", lightTintArgb = 0xFF0D9488, darkTintArgb = 0xFF2DD4BF),
    GRAY("Neutral", lightTintArgb = 0xFF64748B, darkTintArgb = 0xFF94A3B8);

    fun foregroundColor(isDarkSurface: Boolean): Color =
        Color(if (isDarkSurface) darkTintArgb else lightTintArgb)

    fun containerColor(isDarkSurface: Boolean): Color =
        foregroundColor(isDarkSurface).copy(alpha = if (isDarkSurface) 0.18f else 0.13f)

    fun borderColor(isDarkSurface: Boolean): Color =
        foregroundColor(isDarkSurface).copy(alpha = if (isDarkSurface) 0.28f else 0.22f)

    fun toResolvedTint(): ResolvedIconTint = ResolvedIconTint(
        lightTintArgb = lightTintArgb,
        darkTintArgb = darkTintArgb,
        hexString = argbToHex(lightTintArgb),
        presetSwatch = this
    )

    companion object {
        fun fromNameOrNull(name: String?): SemanticIconColor? =
            entries.firstOrNull { it.name.equals(name, ignoreCase = true) }
    }
}

/**
 * Resolved light/dark adaptive icon tint supporting both built-in [SemanticIconColor]
 * presets and arbitrary user-picked / generated `#RRGGBB` hex colors.
 */
data class ResolvedIconTint(
    val lightTintArgb: Long,
    val darkTintArgb: Long,
    val hexString: String,
    val presetSwatch: SemanticIconColor? = null
) {
    fun foregroundColor(isDarkSurface: Boolean): Color =
        Color(if (isDarkSurface) darkTintArgb else lightTintArgb)

    fun containerColor(isDarkSurface: Boolean): Color =
        foregroundColor(isDarkSurface).copy(alpha = if (isDarkSurface) 0.18f else 0.13f)

    fun borderColor(isDarkSurface: Boolean): Color =
        foregroundColor(isDarkSurface).copy(alpha = if (isDarkSurface) 0.28f else 0.22f)
}

/**
 * Strictly capped 7 semantic result-type groups used for icon coloring and Settings customization.
 */
enum class ResultIconCategory(
    val label: String,
    val examples: String,
    val previewIconKey: String,
    val defaultColor: SemanticIconColor
) {
    DOCUMENTS(
        label = "Documents & Web",
        examples = "PDF, DOCX, MD, TXT, Notes, Web",
        previewIconKey = "description",
        defaultColor = SemanticIconColor.BLUE
    ),
    SPREADSHEETS(
        label = "Spreadsheets & Data",
        examples = "CSV, XLSX, TSV, Calculator, Units",
        previewIconKey = "spreadsheet",
        defaultColor = SemanticIconColor.GREEN
    ),
    MEDIA(
        label = "Video & Audio",
        examples = "MP4, MOV, MKV, MP3, WAV, Streams",
        previewIconKey = "video",
        defaultColor = SemanticIconColor.ORANGE
    ),
    IMAGES(
        label = "Images & Design",
        examples = "PNG, JPG, SVG, Color & Visual Tools",
        previewIconKey = "image",
        defaultColor = SemanticIconColor.ROSE
    ),
    CODE(
        label = "Code & Extensions",
        examples = "KT, TS, JSON, Dev Tools & Extensions",
        previewIconKey = "code",
        defaultColor = SemanticIconColor.VIOLET
    ),
    FOLDERS(
        label = "Folders & Archives",
        examples = "Folders, ZIP, TAR, APK",
        previewIconKey = "folder",
        defaultColor = SemanticIconColor.AMBER
    ),
    SYSTEM(
        label = "System & Utilities",
        examples = "Settings, Shortcuts, Commands, Other",
        previewIconKey = "settings",
        defaultColor = SemanticIconColor.TEAL
    );

    fun resolvedColor(overrides: Map<String, String>): SemanticIconColor {
        return SemanticIconColor.fromNameOrNull(overrides[name]) ?: defaultColor
    }

    fun resolvedTint(overrides: Map<String, String>): ResolvedIconTint {
        return resolveIconTintForRawValue(overrides[name], defaultColor)
    }
}

enum class IconPaletteStyle(val label: String) {
    BALANCED("Balanced"),
    PASTEL("Pastel"),
    WARM("Warm"),
    COOL("Cool"),
    VIVID("Vivid")
}

data class BuiltInIconPalette(
    val id: String,
    val name: String,
    val colors: Map<String, String>
)

val BUILT_IN_ICON_PALETTES: List<BuiltInIconPalette> = listOf(
    BuiltInIconPalette(
        id = "builtin-default",
        name = "Default",
        colors = emptyMap()
    ),
    BuiltInIconPalette(
        id = "builtin-pastel",
        name = "Pastel",
        colors = mapOf(
            ResultIconCategory.DOCUMENTS.name to "#6B9DFC",
            ResultIconCategory.SPREADSHEETS.name to "#5EC495",
            ResultIconCategory.MEDIA.name to "#F09B67",
            ResultIconCategory.IMAGES.name to "#EA89B7",
            ResultIconCategory.CODE.name to "#A78BFA",
            ResultIconCategory.FOLDERS.name to "#EAB95D",
            ResultIconCategory.SYSTEM.name to "#5BBAB5"
        )
    ),
    BuiltInIconPalette(
        id = "builtin-nord",
        name = "Nord",
        colors = mapOf(
            ResultIconCategory.DOCUMENTS.name to "#5E81AC",
            ResultIconCategory.SPREADSHEETS.name to "#8FBC8F",
            ResultIconCategory.MEDIA.name to "#D08770",
            ResultIconCategory.IMAGES.name to "#B48EAD",
            ResultIconCategory.CODE.name to "#81A1C1",
            ResultIconCategory.FOLDERS.name to "#EBCB8B",
            ResultIconCategory.SYSTEM.name to "#88C0D0"
        )
    ),
    BuiltInIconPalette(
        id = "builtin-earth",
        name = "Earth",
        colors = mapOf(
            ResultIconCategory.DOCUMENTS.name to "#4E6E81",
            ResultIconCategory.SPREADSHEETS.name to "#658B68",
            ResultIconCategory.MEDIA.name to "#C96A47",
            ResultIconCategory.IMAGES.name to "#B86675",
            ResultIconCategory.CODE.name to "#7C678A",
            ResultIconCategory.FOLDERS.name to "#C69343",
            ResultIconCategory.SYSTEM.name to "#527E78"
        )
    ),
    BuiltInIconPalette(
        id = "builtin-neon",
        name = "Neon",
        colors = mapOf(
            ResultIconCategory.DOCUMENTS.name to "#00A3FF",
            ResultIconCategory.SPREADSHEETS.name to "#00D66F",
            ResultIconCategory.MEDIA.name to "#FF6B00",
            ResultIconCategory.IMAGES.name to "#FF2E93",
            ResultIconCategory.CODE.name to "#A855F7",
            ResultIconCategory.FOLDERS.name to "#F5B800",
            ResultIconCategory.SYSTEM.name to "#00D4DD"
        )
    ),
    BuiltInIconPalette(
        id = "builtin-mono",
        name = "Mono",
        colors = ResultIconCategory.entries.associate { it.name to SemanticIconColor.GRAY.name }
    )
)

/**
 * Generates a cohesive 7-color icon palette map (`ResultIconCategory.name -> "#RRGGBB"`)
 * anchored to [seedHex] (or [seedHueDegrees]) using perceptual HSL harmony spacing.
 */
fun generateIconPalette(
    seedHex: String? = null,
    style: IconPaletteStyle = IconPaletteStyle.BALANCED,
    seedHueDegrees: Float? = null
): Map<String, String> {
    val parsedSeed = parseCustomHexArgb(seedHex)
    val seedHsl = parsedSeed?.let { rgbToHsl(it) }
    val baseHue = when {
        seedHsl != null -> seedHsl[0]
        seedHueDegrees != null -> normalizeHue(seedHueDegrees)
        else -> 215f
    }

    val categories = ResultIconCategory.entries
    return buildMap {
        categories.forEachIndexed { index, category ->
            val (hue, sat, light) = when (style) {
                IconPaletteStyle.BALANCED -> {
                    val h = normalizeHue(baseHue + index * 51.4f)
                    val s = (seedHsl?.get(1) ?: 0.72f).coerceIn(0.58f, 0.82f)
                    Triple(h, s, 0.50f)
                }
                IconPaletteStyle.PASTEL -> {
                    val h = normalizeHue(baseHue + index * 51.4f)
                    Triple(h, 0.54f, 0.62f)
                }
                IconPaletteStyle.WARM -> {
                    val warmAnchors = listOf(8f, 24f, 40f, 345f, 326f, 52f, 16f)
                    val offset = (baseHue % 36f) - 18f
                    val h = normalizeHue(warmAnchors[index % warmAnchors.size] + offset)
                    Triple(h, 0.72f, 0.52f)
                }
                IconPaletteStyle.COOL -> {
                    val coolAnchors = listOf(212f, 162f, 192f, 248f, 274f, 178f, 228f)
                    val offset = (baseHue % 32f) - 16f
                    val h = normalizeHue(coolAnchors[index % coolAnchors.size] + offset)
                    Triple(h, 0.66f, 0.52f)
                }
                IconPaletteStyle.VIVID -> {
                    val h = normalizeHue(baseHue + index * 51.4f)
                    Triple(h, 0.88f, 0.52f)
                }
            }
            put(category.name, argbToHex(hslToArgb(hue, sat, light)))
        }
    }
}

/**
 * Parses a `#RGB` or `#RRGGBB` string into a full `0xFFRRGGBB` ARGB Long, or `null` if invalid.
 */
fun parseCustomHexArgb(raw: String?): Long? {
    if (raw.isNullOrBlank()) return null
    val cleaned = raw.trim().removePrefix("#")
    val expanded = when (cleaned.length) {
        3 -> buildString {
            for (ch in cleaned) {
                append(ch)
                append(ch)
            }
        }
        6 -> cleaned
        else -> return null
    }
    if (!expanded.all { it in '0'..'9' || it in 'a'..'f' || it in 'A'..'F' }) return null
    val rgb = expanded.toLongOrNull(16) ?: return null
    return 0xFF000000L or rgb
}

fun argbToHex(argb: Long): String {
    val rgb = (argb and 0xFFFFFFL).toInt()
    return String.format("#%06X", rgb)
}

fun resolveIconTintForRawValue(
    rawValue: String?,
    fallback: SemanticIconColor
): ResolvedIconTint {
    SemanticIconColor.fromNameOrNull(rawValue)?.let { return it.toResolvedTint() }
    val customArgb = parseCustomHexArgb(rawValue) ?: return fallback.toResolvedTint()
    val hsl = rgbToHsl(customArgb)
    val lightArgb = hslToArgb(hsl[0], hsl[1].coerceAtMost(0.90f), hsl[2].coerceIn(0.30f, 0.48f))
    val darkArgb = hslToArgb(hsl[0], hsl[1].coerceAtMost(0.92f), hsl[2].coerceIn(0.60f, 0.76f))
    return ResolvedIconTint(
        lightTintArgb = lightArgb,
        darkTintArgb = darkArgb,
        hexString = argbToHex(customArgb),
        presetSwatch = null
    )
}

/** Pure-Kotlin RGB -> HSL (`[hue 0..360, sat 0..1, light 0..1]`). */
fun rgbToHsl(argb: Long): FloatArray {
    val r = ((argb shr 16) and 0xFFL) / 255f
    val g = ((argb shr 8) and 0xFFL) / 255f
    val b = (argb and 0xFFL) / 255f
    val maxC = max(r, max(g, b))
    val minC = min(r, min(g, b))
    val delta = maxC - minC
    val l = (maxC + minC) / 2f
    val s = if (delta < 1e-5f) 0f else delta / (1f - abs(2f * l - 1f))
    val h = when {
        delta < 1e-5f -> 0f
        maxC == r -> 60f * (((g - b) / delta) % 6f)
        maxC == g -> 60f * (((b - r) / delta) + 2f)
        else -> 60f * (((r - g) / delta) + 4f)
    }
    return floatArrayOf(normalizeHue(h), s.coerceIn(0f, 1f), l.coerceIn(0f, 1f))
}

/** Pure-Kotlin HSL (`hue 0..360, sat 0..1, light 0..1`) -> `0xFFRRGGBB`. */
fun hslToArgb(hue: Float, saturation: Float, lightness: Float): Long {
    val h = normalizeHue(hue)
    val s = saturation.coerceIn(0f, 1f)
    val l = lightness.coerceIn(0f, 1f)
    val c = (1f - abs(2f * l - 1f)) * s
    val x = c * (1f - abs((h / 60f) % 2f - 1f))
    val m = l - c / 2f
    val (r1, g1, b1) = when {
        h < 60f -> Triple(c, x, 0f)
        h < 120f -> Triple(x, c, 0f)
        h < 180f -> Triple(0f, c, x)
        h < 240f -> Triple(0f, x, c)
        h < 300f -> Triple(x, 0f, c)
        else -> Triple(c, 0f, x)
    }
    val r = ((r1 + m) * 255f).roundToInt().coerceIn(0, 255)
    val g = ((g1 + m) * 255f).roundToInt().coerceIn(0, 255)
    val b = ((b1 + m) * 255f).roundToInt().coerceIn(0, 255)
    return 0xFF000000L or (r.toLong() shl 16) or (g.toLong() shl 8) or b.toLong()
}

private fun normalizeHue(hue: Float): Float {
    val m = hue % 360f
    return if (m < 0f) m + 360f else m
}

private val SPREADSHEET_EXTS = setOf(
    "csv", "tsv", "xls", "xlsx", "xlsm", "ods", "numbers", "sql", "sqlite", "db", "parquet"
)
private val VIDEO_EXTS = setOf(
    "mp4", "mov", "mkv", "webm", "avi", "m4v", "wmv", "flv", "3gp", "mpeg", "mpg"
)
private val AUDIO_EXTS = setOf(
    "mp3", "wav", "flac", "m4a", "ogg", "aac", "opus", "wma", "aiff"
)
private val IMAGE_EXTS = setOf(
    "png", "jpg", "jpeg", "webp", "gif", "svg", "heic", "heif", "avif", "bmp", "ico",
    "tif", "tiff", "psd", "fig", "ai", "sketch"
)
private val DOCUMENT_EXTS = setOf(
    "pdf", "doc", "docx", "txt", "md", "markdown", "rtf", "odt", "pages",
    "ppt", "pptx", "key", "epub", "tex"
)
private val CODE_EXTS = setOf(
    "kt", "kts", "java", "ts", "tsx", "js", "jsx", "mjs", "cjs", "py", "json", "xml",
    "yaml", "yml", "toml", "html", "htm", "css", "scss", "less", "sh", "bash", "zsh",
    "rs", "go", "c", "h", "cpp", "hpp", "cs", "rb", "php", "swift", "dart", "gradle",
    "properties", "ini", "env"
)
private val ARCHIVE_EXTS = setOf(
    "zip", "tar", "gz", "tgz", "bz2", "xz", "7z", "rar", "apk", "aab", "dmg", "iso"
)

/**
 * Classifies any [PaletteItem] into one of the 7 [ResultIconCategory] groups based on
 * file metadata (directory flag, MIME type, file extension), semantic icon key, and result category.
 */
fun classifyResultIconCategory(item: PaletteItem): ResultIconCategory {
    val fp = item.filePreview
    if (fp?.isDirectory == true) return ResultIconCategory.FOLDERS

    val mime = fp?.mimeType?.lowercase().orEmpty()
    val ext = extractFileExtension(fp?.absolutePath)
        ?: if (item.category == ResultCategory.FILE || fp != null) extractFileExtension(item.title) else null

    // 1. File / MIME-type driven classification (highest specificity)
    if (ext != null || mime.isNotEmpty()) {
        if (ext in ARCHIVE_EXTS || mime.contains("zip") || mime.contains("archive") ||
            mime == "application/vnd.android.package-archive"
        ) {
            return ResultIconCategory.FOLDERS
        }
        if (ext in SPREADSHEET_EXTS || mime.contains("csv") || mime.contains("spreadsheet") ||
            mime.contains("excel") || mime == "text/tab-separated-values"
        ) {
            return ResultIconCategory.SPREADSHEETS
        }
        if (ext in VIDEO_EXTS || ext in AUDIO_EXTS || mime.startsWith("video/") || mime.startsWith("audio/")) {
            return ResultIconCategory.MEDIA
        }
        if (ext in IMAGE_EXTS || mime.startsWith("image/")) {
            return ResultIconCategory.IMAGES
        }
        if (ext in DOCUMENT_EXTS || mime == "application/pdf" || mime.contains("word") ||
            mime.contains("document") || mime.contains("presentation") || mime == "text/markdown"
        ) {
            return ResultIconCategory.DOCUMENTS
        }
        if (ext in CODE_EXTS || mime.contains("json") || mime.contains("xml") || mime.contains("javascript")) {
            return ResultIconCategory.CODE
        }
    }

    // 2. Semantic iconKey classification (files, extensions, evaluators, web bangs, system)
    when (item.iconKey) {
        "folder", "folder_open", "archive" -> return ResultIconCategory.FOLDERS
        "spreadsheet", "calculate", "swap_horiz", "straighten" -> return ResultIconCategory.SPREADSHEETS
        "video", "audio", "play_circle", "volume" -> return ResultIconCategory.MEDIA
        "image", "palette", "auto_awesome", "contrast", "gradient", "shapes", "visibility" ->
            return ResultIconCategory.IMAGES
        "description", "notes", "picture_as_pdf", "menu_book", "public", "font_download", "text_fields" ->
            return ResultIconCategory.DOCUMENTS
        "code", "extension", "apps" -> return ResultIconCategory.CODE
        "wifi", "bluetooth", "brightness", "keyboard", "battery", "storage", "settings", "refresh" ->
            return ResultIconCategory.SYSTEM
    }

    // 3. Fallback by ResultCategory
    return when (item.category) {
        ResultCategory.CALCULATOR -> ResultIconCategory.SPREADSHEETS
        ResultCategory.WEB_BANG -> ResultIconCategory.DOCUMENTS
        ResultCategory.PLUGIN, ResultCategory.APP -> ResultIconCategory.CODE
        ResultCategory.COMMAND, ResultCategory.SYSTEM_ACTION, ResultCategory.SHORTCUT, ResultCategory.FILE ->
            ResultIconCategory.SYSTEM
    }
}

/**
 * Resolves the effective [SemanticIconColor] for any [PaletteItem] when using preset swatches.
 */
fun classifyResultIconColor(
    item: PaletteItem,
    overrides: Map<String, String> = emptyMap()
): SemanticIconColor {
    return classifyResultIconCategory(item).resolvedColor(overrides)
}

/**
 * Resolves the full light/dark adaptive [ResolvedIconTint] for any [PaletteItem], supporting
 * both built-in [SemanticIconColor] presets and custom `#RRGGBB` hex colors.
 */
fun resolveResultIconTint(
    item: PaletteItem,
    overrides: Map<String, String> = emptyMap()
): ResolvedIconTint {
    return classifyResultIconCategory(item).resolvedTint(overrides)
}

/**
 * Resolves the best semantic icon key for a [PaletteItem], inferring specific file glyph
 * keys (spreadsheet, video, audio, archive, etc.) when an extension didn't specify one.
 */
fun resolveEffectiveIconKey(item: PaletteItem): String? {
    val rawKey = item.iconKey
    if (rawKey != null && rawKey != "insert_drive_file") return rawKey

    val fp = item.filePreview
    if (fp?.isDirectory == true) return "folder"
    val mime = fp?.mimeType?.lowercase().orEmpty()
    val ext = extractFileExtension(fp?.absolutePath)
        ?: if (item.category == ResultCategory.FILE || fp != null) extractFileExtension(item.title) else null

    return when {
        ext in ARCHIVE_EXTS || mime.contains("zip") -> "archive"
        ext in SPREADSHEET_EXTS || mime.contains("csv") || mime.contains("spreadsheet") || mime.contains("excel") ->
            "spreadsheet"
        ext in VIDEO_EXTS || mime.startsWith("video/") -> "video"
        ext in AUDIO_EXTS || mime.startsWith("audio/") -> "audio"
        ext in IMAGE_EXTS || mime.startsWith("image/") -> "image"
        ext == "pdf" || mime == "application/pdf" -> "picture_as_pdf"
        ext in DOCUMENT_EXTS -> "description"
        ext in CODE_EXTS -> "code"
        else -> rawKey
    }
}

private fun extractFileExtension(pathOrName: String?): String? {
    if (pathOrName.isNullOrBlank()) return null
    val name = pathOrName.substringAfterLast('/')
    val dot = name.lastIndexOf('.')
    if (dot <= 0 || dot >= name.lastIndex) return null
    val ext = name.substring(dot + 1).lowercase()
    return ext.takeIf { it.length in 1..10 && it.all { c -> c.isLetterOrDigit() } }
}
