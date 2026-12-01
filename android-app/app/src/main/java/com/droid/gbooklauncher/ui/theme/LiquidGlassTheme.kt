package com.droid.gbooklauncher.ui.theme

import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

private val FallbackDarkColors = darkColorScheme(
    primary = Color(0xFF9ECAFF),
    onPrimary = Color(0xFF003258),
    primaryContainer = Color(0xFF00497D),
    onPrimaryContainer = Color(0xFFD1E4FF),
    secondary = Color(0xFFBBC7DB),
    onSecondary = Color(0xFF253140),
    secondaryContainer = Color(0xFF3B4858),
    onSecondaryContainer = Color(0xFFD7E3F7),
    tertiary = Color(0xFFD6BEE4),
    surface = Color(0xFF10141A),
    surfaceContainer = Color(0xFF171C24),
    surfaceContainerHigh = Color(0xFF1E242E),
    surfaceContainerHighest = Color(0xFF282F3B),
    onSurface = Color(0xFFE2E6EE),
    onSurfaceVariant = Color(0xFFC2C7D0),
    outline = Color(0xFF8C9199),
    outlineVariant = Color(0xFF42474E)
)

private val FallbackLightColors = lightColorScheme(
    primary = Color(0xFF0061A4),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFD1E4FF),
    onPrimaryContainer = Color(0xFF001D36),
    secondary = Color(0xFF535F70),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFD7E3F7),
    onSecondaryContainer = Color(0xFF101C2B),
    surface = Color(0xFFF8F9FF),
    surfaceContainer = Color(0xFFEEF2F9),
    surfaceContainerHigh = Color(0xFFE7ECF5),
    surfaceContainerHighest = Color(0xFFDFE5F0),
    onSurface = Color(0xFF191C20),
    onSurfaceVariant = Color(0xFF43474E),
    outline = Color(0xFF73777F),
    outlineVariant = Color(0xFFC3C7CF)
)

private val PaletteTypography = Typography(
    headlineSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 20.sp,
        lineHeight = 26.sp,
        letterSpacing = (-0.2).sp
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 15.sp,
        lineHeight = 20.sp
    ),
    titleSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 13.sp,
        lineHeight = 18.sp
    ),
    bodyLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 16.sp,
        lineHeight = 22.sp
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 13.sp,
        lineHeight = 18.sp
    ),
    bodySmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 12.sp,
        lineHeight = 16.sp
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 11.sp,
        lineHeight = 14.sp,
        letterSpacing = 0.3.sp
    ),
    labelSmall = TextStyle(
        fontFamily = FontFamily.Monospace,
        fontWeight = FontWeight.Medium,
        fontSize = 10.sp,
        lineHeight = 13.sp
    )
)

@Composable
fun LiquidGlassTheme(
    themeConfig: PaletteThemeConfig = PaletteThemeConfig(),
    content: @Composable () -> Unit
) {
    val systemDark = isSystemInDarkTheme()
    val useDark = when (themeConfig.colorMode) {
        ThemeColorMode.SYSTEM -> systemDark
        ThemeColorMode.DARK -> true
        ThemeColorMode.LIGHT -> false
    }

    val context = LocalContext.current
    val baseScheme = if (
        themeConfig.accent == AccentColorOption.DYNAMIC &&
        themeConfig.preset == ThemePreset.LIQUID_GLASS &&
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
    ) {
        if (useDark) dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
    } else {
        buildPresetBaseScheme(themeConfig.preset, useDark)
    }

    val finalScheme = applyAccentOverride(baseScheme, themeConfig.accent, useDark)

    MaterialTheme(
        colorScheme = finalScheme,
        typography = PaletteTypography,
        content = content
    )
}

private fun buildPresetBaseScheme(preset: ThemePreset, dark: Boolean): ColorScheme {
    if (!dark) {
        return when (preset) {
            ThemePreset.SOLAR_PAPER -> FallbackLightColors.copy(
                surface = Color(0xFFFAF6EE),
                surfaceContainer = Color(0xFFF3ECE0),
                surfaceContainerHigh = Color(0xFFEDE4D4),
                surfaceContainerHighest = Color(0xFFE4D9C6),
                onSurface = Color(0xFF231D17),
                onSurfaceVariant = Color(0xFF5B5146),
                outlineVariant = Color(0xFFCBBFAF)
            )
            ThemePreset.PIXEL_PURE -> FallbackLightColors.copy(
                surface = Color(0xFFF6F8FC),
                surfaceContainer = Color(0xFFEEF2F8),
                surfaceContainerHigh = Color(0xFFEAEFF5),
                surfaceContainerHighest = Color(0xFFE0E6F0),
                onSurface = Color(0xFF1A1C1E),
                onSurfaceVariant = Color(0xFF474B52)
            )
            else -> FallbackLightColors
        }
    }

    return when (preset) {
        ThemePreset.MIDNIGHT_OLED -> FallbackDarkColors.copy(
            surface = Color(0xFF07080B),
            surfaceContainer = Color(0xFF0C0F14),
            surfaceContainerHigh = Color(0xFF10141C),
            surfaceContainerHighest = Color(0xFF171D28),
            onSurface = Color(0xFFECEFF4),
            onSurfaceVariant = Color(0xFFA0A8B8),
            outlineVariant = Color(0xFF2C3444)
        )
        ThemePreset.AURORA_FROST -> FallbackDarkColors.copy(
            surface = Color(0xFF130F24),
            surfaceContainer = Color(0xFF1A1432),
            surfaceContainerHigh = Color(0xFF221B40),
            surfaceContainerHighest = Color(0xFF2D2452),
            onSurface = Color(0xFFEDE8FF),
            onSurfaceVariant = Color(0xFFC5BBE0),
            outlineVariant = Color(0xFF4B3F72)
        )
        ThemePreset.TERMINAL_NOIR -> FallbackDarkColors.copy(
            surface = Color(0xFF0B0E14),
            surfaceContainer = Color(0xFF11161F),
            surfaceContainerHigh = Color(0xFF161B22),
            surfaceContainerHighest = Color(0xFF21262D),
            onSurface = Color(0xFFE6EDF3),
            onSurfaceVariant = Color(0xFF8B949E),
            outlineVariant = Color(0xFF30363D)
        )
        else -> FallbackDarkColors
    }
}

private fun applyAccentOverride(
    base: ColorScheme,
    accent: AccentColorOption,
    dark: Boolean
): ColorScheme {
    val swatchLong = accent.swatchArgb ?: return base
    val seed = Color(swatchLong.toInt())

    return if (dark) {
        val primary = lerp(seed, Color.White, 0.34f)
        val primaryContainer = lerp(seed, Color(0xFF0D1117), 0.62f)
        val onPrimaryContainer = lerp(seed, Color.White, 0.78f)
        val secondaryContainer = lerp(seed, base.surfaceContainerHighest, 0.72f)
        val onSecondaryContainer = lerp(seed, Color.White, 0.82f)
        base.copy(
            primary = primary,
            onPrimary = Color(0xFF09131F),
            primaryContainer = primaryContainer,
            onPrimaryContainer = onPrimaryContainer,
            secondaryContainer = secondaryContainer,
            onSecondaryContainer = onSecondaryContainer
        )
    } else {
        val primary = lerp(seed, Color.Black, 0.14f)
        val primaryContainer = lerp(seed, Color.White, 0.78f)
        val onPrimaryContainer = lerp(seed, Color.Black, 0.65f)
        val secondaryContainer = lerp(seed, Color.White, 0.84f)
        val onSecondaryContainer = lerp(seed, Color.Black, 0.62f)
        base.copy(
            primary = primary,
            onPrimary = Color.White,
            primaryContainer = primaryContainer,
            onPrimaryContainer = onPrimaryContainer,
            secondaryContainer = secondaryContainer,
            onSecondaryContainer = onSecondaryContainer
        )
    }
}
