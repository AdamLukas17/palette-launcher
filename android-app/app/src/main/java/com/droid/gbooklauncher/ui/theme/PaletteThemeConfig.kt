package com.droid.gbooklauncher.ui.theme

import kotlinx.serialization.Serializable

@Serializable
enum class ThemePreset(
    val displayName: String,
    val tagline: String,
    val previewBgArgb: Long,
    val previewAccentArgb: Long
) {
    LIQUID_GLASS("Liquid Glass", "Frosted glass + Material You", 0xFF1C2430, 0xFF8AB4F8),
    PIXEL_PURE("Pixel Pure", "Crisp stadium pill", 0xFFE9EEF6, 0xFF4285F4),
    MIDNIGHT_OLED("Midnight OLED", "Deep black + sapphire", 0xFF0A0C10, 0xFF60A5FA),
    AURORA_FROST("Aurora Frost", "Twilight indigo + orchid", 0xFF1A1430, 0xFFD0BCFF),
    SOLAR_PAPER("Solar Paper", "Warm frosted light", 0xFFF5EFE6, 0xFFC25E28),
    TERMINAL_NOIR("Terminal Noir", "Dev dark + emerald", 0xFF0D1117, 0xFF4ADE80)
}

@Serializable
enum class ThemeColorMode(val label: String) {
    SYSTEM("System"),
    DARK("Dark"),
    LIGHT("Light")
}

@Serializable
enum class AccentColorOption(
    val label: String,
    val swatchArgb: Long?
) {
    DYNAMIC("Dynamic", null),
    BLUE("Sapphire", 0xFF4285F4),
    VIOLET("Orchid", 0xFFA855F7),
    EMERALD("Emerald", 0xFF10B981),
    CORAL("Coral", 0xFFF97316),
    AMBER("Amber", 0xFFF59E0B),
    ROSE("Rose", 0xFFF43F5E),
    MONOCHROME("Mono", 0xFF94A3B8)
}

@Serializable
enum class CornerStyle(
    val label: String,
    val collapsedRadiusDp: Float,
    val expandedRadiusDp: Float
) {
    PILL("Pill", 32f, 24f),
    ROUNDED("Rounded", 22f, 18f),
    SHARP("Sharp", 12f, 12f)
}

@Serializable
enum class RowDensity(
    val label: String,
    val verticalPaddingDp: Int
) {
    COMPACT("Compact", 6),
    COMFORTABLE("Comfortable", 9),
    SPACIOUS("Spacious", 13)
}

@Serializable
enum class LeadingIconStyle(val label: String) {
    PIXEL_G("Pixel G"),
    SEARCH("Search"),
    COMMAND(">_")
}

@Serializable
enum class AnimationSpeed(
    val label: String,
    val stiffness: Float
) {
    INSTANT("Instant", 10_000f),
    SNAPPY("Snappy", 1_050f),
    FLUID("Fluid", 520f)
}

@Serializable
data class SavedIconPalette(
    val id: String,
    val name: String,
    val colors: Map<String, String>
)

@Serializable
data class PaletteThemeConfig(
    val preset: ThemePreset = ThemePreset.LIQUID_GLASS,
    val colorMode: ThemeColorMode = ThemeColorMode.SYSTEM,
    val accent: AccentColorOption = AccentColorOption.DYNAMIC,
    val glassOpacity: Float = 0.78f,
    val blurRadius: Int = 80,
    val backdropDim: Float = 0.18f,
    val borderGlow: Float = 0.38f,
    val cornerStyle: CornerStyle = CornerStyle.PILL,
    val rowDensity: RowDensity = RowDensity.COMFORTABLE,
    val leadingIcon: LeadingIconStyle = LeadingIconStyle.PIXEL_G,
    val animationSpeed: AnimationSpeed = AnimationSpeed.SNAPPY,
    val showPreviewPane: Boolean = true,
    val showFooterHints: Boolean = true,
    val customPlaceholder: String = "Search apps, files, or web…",
    val categoryIconColors: Map<String, String> = emptyMap(),
    val savedIconPalettes: List<SavedIconPalette> = emptyList()
) {
    fun clamped(): PaletteThemeConfig = copy(
        glassOpacity = glassOpacity.coerceIn(0.45f, 1.0f),
        blurRadius = blurRadius.coerceIn(0, 120),
        backdropDim = backdropDim.coerceIn(0.0f, 0.60f),
        borderGlow = borderGlow.coerceIn(0.0f, 1.0f)
    )

    companion object {
        fun forPreset(preset: ThemePreset): PaletteThemeConfig = when (preset) {
            ThemePreset.LIQUID_GLASS -> PaletteThemeConfig(
                preset = preset,
                colorMode = ThemeColorMode.SYSTEM,
                accent = AccentColorOption.DYNAMIC,
                glassOpacity = 0.78f,
                blurRadius = 80,
                backdropDim = 0.18f,
                borderGlow = 0.38f,
                cornerStyle = CornerStyle.PILL,
                leadingIcon = LeadingIconStyle.PIXEL_G
            )
            ThemePreset.PIXEL_PURE -> PaletteThemeConfig(
                preset = preset,
                colorMode = ThemeColorMode.LIGHT,
                accent = AccentColorOption.BLUE,
                glassOpacity = 0.92f,
                blurRadius = 48,
                backdropDim = 0.14f,
                borderGlow = 0.25f,
                cornerStyle = CornerStyle.PILL,
                leadingIcon = LeadingIconStyle.PIXEL_G,
                customPlaceholder = ""
            )
            ThemePreset.MIDNIGHT_OLED -> PaletteThemeConfig(
                preset = preset,
                colorMode = ThemeColorMode.DARK,
                accent = AccentColorOption.BLUE,
                glassOpacity = 0.88f,
                blurRadius = 72,
                backdropDim = 0.32f,
                borderGlow = 0.28f,
                cornerStyle = CornerStyle.ROUNDED,
                leadingIcon = LeadingIconStyle.PIXEL_G
            )
            ThemePreset.AURORA_FROST -> PaletteThemeConfig(
                preset = preset,
                colorMode = ThemeColorMode.DARK,
                accent = AccentColorOption.VIOLET,
                glassOpacity = 0.72f,
                blurRadius = 96,
                backdropDim = 0.22f,
                borderGlow = 0.50f,
                cornerStyle = CornerStyle.PILL,
                leadingIcon = LeadingIconStyle.PIXEL_G
            )
            ThemePreset.SOLAR_PAPER -> PaletteThemeConfig(
                preset = preset,
                colorMode = ThemeColorMode.LIGHT,
                accent = AccentColorOption.CORAL,
                glassOpacity = 0.90f,
                blurRadius = 56,
                backdropDim = 0.12f,
                borderGlow = 0.30f,
                cornerStyle = CornerStyle.ROUNDED,
                leadingIcon = LeadingIconStyle.SEARCH
            )
            ThemePreset.TERMINAL_NOIR -> PaletteThemeConfig(
                preset = preset,
                colorMode = ThemeColorMode.DARK,
                accent = AccentColorOption.EMERALD,
                glassOpacity = 0.92f,
                blurRadius = 40,
                backdropDim = 0.35f,
                borderGlow = 0.32f,
                cornerStyle = CornerStyle.SHARP,
                rowDensity = RowDensity.COMPACT,
                leadingIcon = LeadingIconStyle.COMMAND,
                customPlaceholder = "Run command, app, or file…"
            )
        }
    }
}
