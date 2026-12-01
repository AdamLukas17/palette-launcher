package com.droid.gbooklauncher.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * 63 unique hero graphic identifiers — one dedicated vector illustration for every
 * built-in Palette extension, plus [CUSTOM_EXTENSION] for user-loaded plugins.
 */
enum class ExtensionHeroGraphicId {
    AI_QUICK_ASK,
    APP_WORKSPACES,
    ASPECT_RATIO_CALC,
    CLIPBOARD_HISTORY,
    COLOR_BLINDNESS_SIM,
    COLOR_PALETTE_GEN,
    COLOR_PICKER,
    CURRENCY_CONVERTER,
    DATE_COUNTDOWN,
    DESIGN_TOKEN_HELPER,
    DEV_TOOLBOX,
    DEVICE_FRAMES,
    DICTIONARY,
    EMOJI_PICKER,
    EXPENSE_SPLITTER,
    FOCUS_SOUNDSCAPES,
    FONT_PAIRINGS,
    GITHUB_SEARCH,
    GLASSMORPHISM_TOKENS,
    GRADIENT_BUILDER,
    GRID_SPACING_CALC,
    HABIT_TRACKER,
    HTTP_CHEATSHEET,
    IMAGE_INSPECTOR,
    KITCHEN_SCALER,
    MATERIAL3_TONAL,
    MEDIA_CONTROLLER,
    MOTION_EASING_CURVES,
    PACKAGE_FLIGHT_TRACKER,
    PACKAGE_SEARCH,
    PIXEL_RULER,
    POMODORO_TIMERS,
    QR_HANDOFF,
    QUICK_BOOKMARKS,
    QUICK_CALENDAR,
    QUICK_CONTACTS,
    QUICK_NOTES,
    QUICK_REPLIES,
    QUICK_TASKS,
    QUICK_TRANSLATOR,
    READING_LIST,
    RECENT_DOWNLOADS,
    REGEX_TESTER,
    SCREEN_PRESETS,
    SHADOW_ELEVATION_GEN,
    SITE_SEARCH,
    SMART_PLACEHOLDER,
    SVG_ICON_SEARCH,
    SYSTEM_DIAGNOSTICS,
    TEXT_FORMATTER,
    TEXT_MEASURE_METER,
    TEXT_SNIPPETS,
    TYPE_SCALE_GEN,
    UNIT_CONVERTER_DESIGN,
    UNIX_TIMESTAMP,
    URL_CLEANER,
    UUID_PASSWORD_GEN,
    VOICE_MEMO,
    WCAG_CONTRAST,
    WEATHER_GLANCE,
    WIKIPEDIA_READER,
    WORKSPACE_CREATE,
    WORLD_CLOCK,
    CUSTOM_EXTENSION
}

data class ExtensionHeroSpec(
    val graphicId: ExtensionHeroGraphicId,
    val gradientStart: Color,
    val gradientEnd: Color,
    val accent: Color,
    val categoryLabel: String
)

object ExtensionHeroRegistry {

    fun specFor(pluginId: String): ExtensionHeroSpec = when (pluginId) {
        "ai-quick-ask" -> ExtensionHeroSpec(ExtensionHeroGraphicId.AI_QUICK_ASK, Color(0xFF1E1B4B), Color(0xFF4338CA), Color(0xFF38BDF8), "AI Assistant")
        "app-workspaces" -> ExtensionHeroSpec(ExtensionHeroGraphicId.APP_WORKSPACES, Color(0xFF0F172A), Color(0xFF1D4ED8), Color(0xFF60A5FA), "Workspaces")
        "aspect-ratio-calc" -> ExtensionHeroSpec(ExtensionHeroGraphicId.ASPECT_RATIO_CALC, Color(0xFF0B1120), Color(0xFF1E3A8A), Color(0xFF38BDF8), "Crop & Ratio")
        "clipboard-history" -> ExtensionHeroSpec(ExtensionHeroGraphicId.CLIPBOARD_HISTORY, Color(0xFF1E293B), Color(0xFF0F766E), Color(0xFF2DD4BF), "Clipboard")
        "color-blindness-sim" -> ExtensionHeroSpec(ExtensionHeroGraphicId.COLOR_BLINDNESS_SIM, Color(0xFF172554), Color(0xFF581C87), Color(0xFFC084FC), "Vision Sim")
        "color-palette-gen" -> ExtensionHeroSpec(ExtensionHeroGraphicId.COLOR_PALETTE_GEN, Color(0xFF312E81), Color(0xFF6D28D9), Color(0xFFA78BFA), "Color Scales")
        "color-picker" -> ExtensionHeroSpec(ExtensionHeroGraphicId.COLOR_PICKER, Color(0xFF1E3A8A), Color(0xFF7C3AED), Color(0xFF38BDF8), "Eyedropper")
        "currency-converter" -> ExtensionHeroSpec(ExtensionHeroGraphicId.CURRENCY_CONVERTER, Color(0xFF064E3B), Color(0xFF047857), Color(0xFF34D399), "Finance")
        "date-countdown" -> ExtensionHeroSpec(ExtensionHeroGraphicId.DATE_COUNTDOWN, Color(0xFF7C2D12), Color(0xFFC2410C), Color(0xFFFDBA74), "Countdown")
        "design-token-helper" -> ExtensionHeroSpec(ExtensionHeroGraphicId.DESIGN_TOKEN_HELPER, Color(0xFF0F172A), Color(0xFF3730A3), Color(0xFF818CF8), "Design Tokens")
        "dev-toolbox" -> ExtensionHeroSpec(ExtensionHeroGraphicId.DEV_TOOLBOX, Color(0xFF090D16), Color(0xFF1E293B), Color(0xFF22D3EE), "Dev Toolbox")
        "device-frames" -> ExtensionHeroSpec(ExtensionHeroGraphicId.DEVICE_FRAMES, Color(0xFF111827), Color(0xFF1E40AF), Color(0xFF60A5FA), "Device Sizes")
        "dictionary" -> ExtensionHeroSpec(ExtensionHeroGraphicId.DICTIONARY, Color(0xFF292524), Color(0xFF57534E), Color(0xFFFCD34D), "Dictionary")
        "emoji-picker" -> ExtensionHeroSpec(ExtensionHeroGraphicId.EMOJI_PICKER, Color(0xFF701A75), Color(0xFFDB2777), Color(0xFFFDE047), "Emoji")
        "expense-splitter" -> ExtensionHeroSpec(ExtensionHeroGraphicId.EXPENSE_SPLITTER, Color(0xFF065F46), Color(0xFF15803D), Color(0xFF86EFAC), "Expenses")
        "focus-soundscapes" -> ExtensionHeroSpec(ExtensionHeroGraphicId.FOCUS_SOUNDSCAPES, Color(0xFF134E4A), Color(0xFF1E3A8A), Color(0xFF5EEAD4), "Ambience")
        "font-pairings" -> ExtensionHeroSpec(ExtensionHeroGraphicId.FONT_PAIRINGS, Color(0xFF1C1917), Color(0xFF44403C), Color(0xFFFBBF24), "Font Pairs")
        "github-search" -> ExtensionHeroSpec(ExtensionHeroGraphicId.GITHUB_SEARCH, Color(0xFF0D1117), Color(0xFF21262D), Color(0xFF58A6FF), "GitHub")
        "glassmorphism-tokens" -> ExtensionHeroSpec(ExtensionHeroGraphicId.GLASSMORPHISM_TOKENS, Color(0xFF3730A3), Color(0xFFBE185D), Color(0xFFF9A8D4), "Liquid Glass")
        "gradient-builder" -> ExtensionHeroSpec(ExtensionHeroGraphicId.GRADIENT_BUILDER, Color(0xFF0284C7), Color(0xFF9333EA), Color(0xFFF472B6), "Gradients")
        "grid-spacing-calc" -> ExtensionHeroSpec(ExtensionHeroGraphicId.GRID_SPACING_CALC, Color(0xFF1E1B4B), Color(0xFF881337), Color(0xFFFB7185), "Layout Grid")
        "habit-tracker" -> ExtensionHeroSpec(ExtensionHeroGraphicId.HABIT_TRACKER, Color(0xFF052E16), Color(0xFF166534), Color(0xFF4ADE80), "Habits")
        "http-cheatsheet" -> ExtensionHeroSpec(ExtensionHeroGraphicId.HTTP_CHEATSHEET, Color(0xFF0F172A), Color(0xFF334155), Color(0xFF34D399), "HTTP Codes")
        "image-inspector" -> ExtensionHeroSpec(ExtensionHeroGraphicId.IMAGE_INSPECTOR, Color(0xFF0C4A6E), Color(0xFF1E3A8A), Color(0xFF38BDF8), "Image Assets")
        "kitchen-scaler" -> ExtensionHeroSpec(ExtensionHeroGraphicId.KITCHEN_SCALER, Color(0xFF78350F), Color(0xFFB45309), Color(0xFFFDE68A), "Cooking")
        "material3-tonal" -> ExtensionHeroSpec(ExtensionHeroGraphicId.MATERIAL3_TONAL, Color(0xFF1E3A8A), Color(0xFF0F766E), Color(0xFF93C5FD), "Material 3")
        "media-controller" -> ExtensionHeroSpec(ExtensionHeroGraphicId.MEDIA_CONTROLLER, Color(0xFF4C1D95), Color(0xFF9D174D), Color(0xFFF472B6), "Media Keys")
        "motion-easing-curves" -> ExtensionHeroSpec(ExtensionHeroGraphicId.MOTION_EASING_CURVES, Color(0xFF1E1B4B), Color(0xFF701A75), Color(0xFF38BDF8), "Motion")
        "package-flight-tracker" -> ExtensionHeroSpec(ExtensionHeroGraphicId.PACKAGE_FLIGHT_TRACKER, Color(0xFF0C4A6E), Color(0xFF0369A1), Color(0xFF7DD3FC), "Tracking")
        "package-search" -> ExtensionHeroSpec(ExtensionHeroGraphicId.PACKAGE_SEARCH, Color(0xFF450A0A), Color(0xFF991B1B), Color(0xFFFCA5A5), "Registries")
        "pixel-ruler" -> ExtensionHeroSpec(ExtensionHeroGraphicId.PIXEL_RULER, Color(0xFF0B1120), Color(0xFF0E7490), Color(0xFF38BDF8), "Pixel Ruler")
        "pomodoro-timers" -> ExtensionHeroSpec(ExtensionHeroGraphicId.POMODORO_TIMERS, Color(0xFF7F1D1D), Color(0xFF9A3412), Color(0xFFFCA5A5), "Pomodoro")
        "qr-handoff" -> ExtensionHeroSpec(ExtensionHeroGraphicId.QR_HANDOFF, Color(0xFF111827), Color(0xFF312E81), Color(0xFFA5B4FC), "Handoff")
        "quick-bookmarks" -> ExtensionHeroSpec(ExtensionHeroGraphicId.QUICK_BOOKMARKS, Color(0xFF1E3A8A), Color(0xFF2563EB), Color(0xFFFDE047), "Bookmarks")
        "quick-calendar" -> ExtensionHeroSpec(ExtensionHeroGraphicId.QUICK_CALENDAR, Color(0xFF1D4ED8), Color(0xFF0284C7), Color(0xFFBAE6FD), "Calendar")
        "quick-contacts" -> ExtensionHeroSpec(ExtensionHeroGraphicId.QUICK_CONTACTS, Color(0xFF0F766E), Color(0xFF0284C7), Color(0xFF5EEAD4), "Contacts")
        "quick-notes" -> ExtensionHeroSpec(ExtensionHeroGraphicId.QUICK_NOTES, Color(0xFF713F12), Color(0xFFA16207), Color(0xFFFEF08A), "Scratchpad")
        "quick-replies" -> ExtensionHeroSpec(ExtensionHeroGraphicId.QUICK_REPLIES, Color(0xFF1E40AF), Color(0xFF4F46E5), Color(0xFF93C5FD), "Replies")
        "quick-tasks" -> ExtensionHeroSpec(ExtensionHeroGraphicId.QUICK_TASKS, Color(0xFF064E3B), Color(0xFF0F766E), Color(0xFF34D399), "Tasks")
        "quick-translator" -> ExtensionHeroSpec(ExtensionHeroGraphicId.QUICK_TRANSLATOR, Color(0xFF1D4ED8), Color(0xFF0891B2), Color(0xFF67E8F9), "Translate")
        "reading-list" -> ExtensionHeroSpec(ExtensionHeroGraphicId.READING_LIST, Color(0xFF3B0764), Color(0xFF6B21A8), Color(0xFFD8B4FE), "Read Later")
        "recent-downloads" -> ExtensionHeroSpec(ExtensionHeroGraphicId.RECENT_DOWNLOADS, Color(0xFF0F172A), Color(0xFF0369A1), Color(0xFF38BDF8), "Downloads")
        "regex-tester" -> ExtensionHeroSpec(ExtensionHeroGraphicId.REGEX_TESTER, Color(0xFF1E1B4B), Color(0xFF0F172A), Color(0xFFFBBF24), "Regex")
        "screen-presets" -> ExtensionHeroSpec(ExtensionHeroGraphicId.SCREEN_PRESETS, Color(0xFF1E293B), Color(0xFF92400E), Color(0xFFFCD34D), "Display")
        "shadow-elevation-gen" -> ExtensionHeroSpec(ExtensionHeroGraphicId.SHADOW_ELEVATION_GEN, Color(0xFF1E293B), Color(0xFF475569), Color(0xFFCBD5E1), "Elevation")
        "site-search" -> ExtensionHeroSpec(ExtensionHeroGraphicId.SITE_SEARCH, Color(0xFF1E3A8A), Color(0xFF4338CA), Color(0xFF93C5FD), "Site Search")
        "smart-placeholder" -> ExtensionHeroSpec(ExtensionHeroGraphicId.SMART_PLACEHOLDER, Color(0xFF1F2937), Color(0xFF4B5563), Color(0xFFD1D5DB), "Mock Copy")
        "svg-icon-search" -> ExtensionHeroSpec(ExtensionHeroGraphicId.SVG_ICON_SEARCH, Color(0xFF1E1B4B), Color(0xFF0E7490), Color(0xFF67E8F9), "SVG Icons")
        "system-diagnostics" -> ExtensionHeroSpec(ExtensionHeroGraphicId.SYSTEM_DIAGNOSTICS, Color(0xFF0F172A), Color(0xFF1E293B), Color(0xFFA78BFA), "Diagnostics")
        "text-formatter" -> ExtensionHeroSpec(ExtensionHeroGraphicId.TEXT_FORMATTER, Color(0xFF312E81), Color(0xFF475569), Color(0xFFC4B5FD), "Text Case")
        "text-measure-meter" -> ExtensionHeroSpec(ExtensionHeroGraphicId.TEXT_MEASURE_METER, Color(0xFF1E293B), Color(0xFF065F46), Color(0xFF34D399), "Readability")
        "text-snippets" -> ExtensionHeroSpec(ExtensionHeroGraphicId.TEXT_SNIPPETS, Color(0xFF1E293B), Color(0xFF3730A3), Color(0xFF818CF8), "Snippets")
        "type-scale-gen" -> ExtensionHeroSpec(ExtensionHeroGraphicId.TYPE_SCALE_GEN, Color(0xFF18181B), Color(0xFF3F3F46), Color(0xFFFBBF24), "Type Scale")
        "unit-converter-design" -> ExtensionHeroSpec(ExtensionHeroGraphicId.UNIT_CONVERTER_DESIGN, Color(0xFF0F172A), Color(0xFF155E75), Color(0xFF22D3EE), "Design Units")
        "unix-timestamp" -> ExtensionHeroSpec(ExtensionHeroGraphicId.UNIX_TIMESTAMP, Color(0xFF090D16), Color(0xFF14532D), Color(0xFF4ADE80), "Timestamps")
        "url-cleaner" -> ExtensionHeroSpec(ExtensionHeroGraphicId.URL_CLEANER, Color(0xFF064E3B), Color(0xFF0E7490), Color(0xFF5EEAD4), "URL Privacy")
        "uuid-password-gen" -> ExtensionHeroSpec(ExtensionHeroGraphicId.UUID_PASSWORD_GEN, Color(0xFF1E1B4B), Color(0xFF111827), Color(0xFF34D399), "Secrets & IDs")
        "voice-memo" -> ExtensionHeroSpec(ExtensionHeroGraphicId.VOICE_MEMO, Color(0xFF450A0A), Color(0xFF881337), Color(0xFFFB7185), "Voice Memo")
        "wcag-contrast" -> ExtensionHeroSpec(ExtensionHeroGraphicId.WCAG_CONTRAST, Color(0xFF0F172A), Color(0xFF1E3A8A), Color(0xFF4ADE80), "Accessibility")
        "weather-glance" -> ExtensionHeroSpec(ExtensionHeroGraphicId.WEATHER_GLANCE, Color(0xFF0369A1), Color(0xFF0284C7), Color(0xFFFDE047), "Weather")
        "wikipedia-reader" -> ExtensionHeroSpec(ExtensionHeroGraphicId.WIKIPEDIA_READER, Color(0xFF1F2937), Color(0xFF374151), Color(0xFFE5E7EB), "Knowledge")
        "workspace-create" -> ExtensionHeroSpec(ExtensionHeroGraphicId.WORKSPACE_CREATE, Color(0xFF1E3A8A), Color(0xFF065F46), Color(0xFFFDE047), "Create Doc")
        "world-clock" -> ExtensionHeroSpec(ExtensionHeroGraphicId.WORLD_CLOCK, Color(0xFF172554), Color(0xFF312E81), Color(0xFFFCD34D), "World Time")
        else -> ExtensionHeroSpec(ExtensionHeroGraphicId.CUSTOM_EXTENSION, Color(0xFF1E293B), Color(0xFF4F46E5), Color(0xFF93C5FD), "Extension")
    }
}

/**
 * Crisp, zero-bitmap vector hero preview banner rendered in the right-hand split pane
 * whenever the user cycles through extensions at Root search or in their Favorites list.
 */
@Composable
fun ExtensionHeroPreviewCard(
    pluginId: String,
    keyword: String,
    isFavorite: Boolean,
    modifier: Modifier = Modifier
) {
    val spec = ExtensionHeroRegistry.specFor(pluginId)
    val shape = RoundedCornerShape(18.dp)

    Surface(
        modifier = modifier
            .fillMaxWidth()
            .height(132.dp),
        shape = shape,
        color = Color.Transparent,
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.22f))
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Brush.linearGradient(listOf(spec.gradientStart, spec.gradientEnd)))
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                drawCircle(
                    color = spec.accent.copy(alpha = 0.22f),
                    radius = size.height * 0.72f,
                    center = Offset(size.width * 0.86f, size.height * 0.14f)
                )
            }

            RenderExtensionHeroGraphic(
                spec = spec,
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 16.dp, vertical = 14.dp)
            )

            Text(
                text = spec.categoryLabel,
                color = Color.White.copy(alpha = 0.92f),
                fontSize = 10.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .padding(10.dp)
                    .clip(RoundedCornerShape(999.dp))
                    .background(Color.Black.copy(alpha = 0.34f))
                    .padding(horizontal = 8.dp, vertical = 3.dp)
            )

            Row(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(10.dp),
                horizontalArrangement = Arrangement.spacedBy(5.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (isFavorite) {
                    Text(
                        text = "★",
                        color = Color(0xFFFDE047),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(Color.Black.copy(alpha = 0.36f))
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                    )
                }
                if (keyword.isNotBlank()) {
                    Text(
                        text = "$keyword ↵",
                        color = Color.White,
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(Color.Black.copy(alpha = 0.38f))
                            .border(0.75.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(999.dp))
                            .padding(horizontal = 8.dp, vertical = 2.dp)
                    )
                }
            }
        }
    }
}
