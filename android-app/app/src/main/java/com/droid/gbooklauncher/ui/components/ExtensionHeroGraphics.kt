package com.droid.gbooklauncher.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val HERO_DASH = PathEffect.dashPathEffect(floatArrayOf(8f, 6f), 0f)
private val HERO_DOTS = PathEffect.dashPathEffect(floatArrayOf(4f, 6f), 0f)

@Composable
internal fun RenderExtensionHeroGraphic(
    spec: ExtensionHeroSpec,
    modifier: Modifier = Modifier
) {
    val m = modifier.padding(top = 18.dp)
    when (spec.graphicId) {
        ExtensionHeroGraphicId.AI_QUICK_ASK -> AiPrismHero(m)
        ExtensionHeroGraphicId.APP_WORKSPACES -> AppWorkspacesHero(m)
        ExtensionHeroGraphicId.ASPECT_RATIO_CALC -> AspectRatioHero(m)
        ExtensionHeroGraphicId.CLIPBOARD_HISTORY -> ClipboardStackHero(m)
        ExtensionHeroGraphicId.COLOR_BLINDNESS_SIM -> CvdLensesHero(m)
        ExtensionHeroGraphicId.COLOR_PALETTE_GEN -> PaletteRampHero(m)
        ExtensionHeroGraphicId.COLOR_PICKER -> EyedropperWheelHero(m)
        ExtensionHeroGraphicId.CURRENCY_CONVERTER -> CurrencyExchangeHero(m)
        ExtensionHeroGraphicId.DATE_COUNTDOWN -> CountdownFlipHero(m)
        ExtensionHeroGraphicId.DESIGN_TOKEN_HELPER -> TokenNodesHero(m)
        ExtensionHeroGraphicId.DEV_TOOLBOX -> DevToolboxHero(m)
        ExtensionHeroGraphicId.DEVICE_FRAMES -> DeviceSilhouettesHero(m)
        ExtensionHeroGraphicId.DICTIONARY -> DictionaryLexiconHero(m)
        ExtensionHeroGraphicId.EMOJI_PICKER -> EmojiTrayHero(m)
        ExtensionHeroGraphicId.EXPENSE_SPLITTER -> ExpensePieHero(m)
        ExtensionHeroGraphicId.FOCUS_SOUNDSCAPES -> SoundscapeRipplesHero(m)
        ExtensionHeroGraphicId.FONT_PAIRINGS -> FontPairHero(m)
        ExtensionHeroGraphicId.GITHUB_SEARCH -> GitBranchHero(m)
        ExtensionHeroGraphicId.GLASSMORPHISM_TOKENS -> FrostedGlassHero(m)
        ExtensionHeroGraphicId.GRADIENT_BUILDER -> AuroraGradientHero(m)
        ExtensionHeroGraphicId.GRID_SPACING_CALC -> ColumnGridHero(m)
        ExtensionHeroGraphicId.HABIT_TRACKER -> HabitHeatmapHero(m)
        ExtensionHeroGraphicId.HTTP_CHEATSHEET -> HttpStatusHero(m)
        ExtensionHeroGraphicId.IMAGE_INSPECTOR -> ImageLandscapeHero(m)
        ExtensionHeroGraphicId.KITCHEN_SCALER -> KitchenCupHero(m)
        ExtensionHeroGraphicId.MATERIAL3_TONAL -> Material3MiniUiHero(m)
        ExtensionHeroGraphicId.MEDIA_CONTROLLER -> MediaTransportHero(m)
        ExtensionHeroGraphicId.MOTION_EASING_CURVES -> EasingBezierHero(m)
        ExtensionHeroGraphicId.PACKAGE_FLIGHT_TRACKER -> FlightRouteHero(m)
        ExtensionHeroGraphicId.PACKAGE_SEARCH -> PackageCubeHero(m)
        ExtensionHeroGraphicId.PIXEL_RULER -> PixelRulerHero(m)
        ExtensionHeroGraphicId.POMODORO_TIMERS -> PomodoroRingHero(m)
        ExtensionHeroGraphicId.QR_HANDOFF -> QrHandoffHero(m)
        ExtensionHeroGraphicId.QUICK_BOOKMARKS -> BookmarksRibbonHero(m)
        ExtensionHeroGraphicId.QUICK_CALENDAR -> MiniCalendarGridHero(m)
        ExtensionHeroGraphicId.QUICK_CONTACTS -> ContactsAvatarsHero(m)
        ExtensionHeroGraphicId.QUICK_NOTES -> StickyNoteHero(m)
        ExtensionHeroGraphicId.QUICK_REPLIES -> ReplyBubblesHero(m)
        ExtensionHeroGraphicId.QUICK_TASKS -> TasksChecklistHero(m)
        ExtensionHeroGraphicId.QUICK_TRANSLATOR -> TranslateCardsHero(m)
        ExtensionHeroGraphicId.READING_LIST -> ReadingStackHero(m)
        ExtensionHeroGraphicId.RECENT_DOWNLOADS -> DownloadsTrayHero(m)
        ExtensionHeroGraphicId.REGEX_TESTER -> RegexHighlightHero(m)
        ExtensionHeroGraphicId.SCREEN_PRESETS -> BrightnessSunHero(m)
        ExtensionHeroGraphicId.SHADOW_ELEVATION_GEN -> LayeredShadowHero(m)
        ExtensionHeroGraphicId.SITE_SEARCH -> SiteBangLensHero(m)
        ExtensionHeroGraphicId.SMART_PLACEHOLDER -> SkeletonCardHero(m)
        ExtensionHeroGraphicId.SVG_ICON_SEARCH -> SvgGlyphGridHero(m)
        ExtensionHeroGraphicId.SYSTEM_DIAGNOSTICS -> SystemMetersHero(m)
        ExtensionHeroGraphicId.TEXT_FORMATTER -> TextCaseHero(m)
        ExtensionHeroGraphicId.TEXT_MEASURE_METER -> ReadabilityBandHero(m)
        ExtensionHeroGraphicId.TEXT_SNIPPETS -> SnippetMacroHero(m)
        ExtensionHeroGraphicId.TYPE_SCALE_GEN -> TypeStairsHero(m)
        ExtensionHeroGraphicId.UNIT_CONVERTER_DESIGN -> DesignUnitsHero(m)
        ExtensionHeroGraphicId.UNIX_TIMESTAMP -> EpochDigitalHero(m)
        ExtensionHeroGraphicId.URL_CLEANER -> UrlStripperHero(m)
        ExtensionHeroGraphicId.UUID_PASSWORD_GEN -> SecretShieldHero(m)
        ExtensionHeroGraphicId.VOICE_MEMO -> VoiceWaveformHero(m)
        ExtensionHeroGraphicId.WCAG_CONTRAST -> ContrastSpecimenHero(m)
        ExtensionHeroGraphicId.WEATHER_GLANCE -> WeatherSunCloudHero(m)
        ExtensionHeroGraphicId.WIKIPEDIA_READER -> WikiArticleHero(m)
        ExtensionHeroGraphicId.WORKSPACE_CREATE -> WorkspaceCreateTilesHero(m)
        ExtensionHeroGraphicId.WORLD_CLOCK -> DualWorldClocksHero(m)
        ExtensionHeroGraphicId.CUSTOM_EXTENSION -> CustomExtensionHero(spec.accent, m)
    }
}

@Composable
private fun HeroPill(text: String, bg: Color, fg: Color = Color.White, mono: Boolean = false) {
    Text(
        text = text,
        color = fg,
        fontSize = 10.sp,
        fontFamily = if (mono) FontFamily.Monospace else FontFamily.Default,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier
            .clip(RoundedCornerShape(7.dp))
            .background(bg)
            .padding(horizontal = 7.dp, vertical = 3.dp)
    )
}

/* 1. ai-quick-ask */
@Composable
private fun AiPrismHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Canvas(modifier = Modifier.size(58.dp)) {
            val cx = size.width / 2f
            val cy = size.height / 2f
            val r = size.minDimension * 0.46f
            val star = Path().apply {
                moveTo(cx, cy - r)
                quadraticTo(cx, cy, cx + r, cy)
                quadraticTo(cx, cy, cx, cy + r)
                quadraticTo(cx, cy, cx - r, cy)
                quadraticTo(cx, cy, cx, cy - r)
                close()
            }
            drawPath(star, Brush.linearGradient(listOf(Color(0xFF38BDF8), Color(0xFFC084FC), Color(0xFFF472B6))))
        }
        Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
            HeroPill("Ask Gemini · GPT · Claude", Color.White.copy(alpha = 0.16f))
            Text("Instant prompt dispatch & answers", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp)
        }
    }
}

/* 2. app-workspaces */
@Composable
private fun AppWorkspacesHero(modifier: Modifier) {
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
        listOf("Docs" to Color(0xFF60A5FA), "Figma" to Color(0xFFF472B6), "Calendar" to Color(0xFF34D399)).forEach { (label, dot) ->
            Column(
                modifier = Modifier
                    .weight(1f)
                    .height(60.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(Color.White.copy(alpha = 0.14f))
                    .border(0.75.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(10.dp))
                    .padding(7.dp),
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                Box(Modifier.size(8.dp).clip(CircleShape).background(dot))
                Text(label, color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

/* 3. aspect-ratio-calc */
@Composable
private fun AspectRatioHero(modifier: Modifier) {
    Canvas(modifier = modifier) {
        val cx = size.width / 2f
        val cy = size.height / 2f
        val w16 = size.width * 0.78f
        val h16 = (size.height * 0.84f).coerceAtMost(w16 * 9f / 16f)
        drawRoundRect(Color(0x2838BDF8), Offset(cx - w16 / 2f, cy - h16 / 2f), Size(w16, h16), CornerRadius(6.dp.toPx(), 6.dp.toPx()))
        drawRoundRect(Color(0xFF38BDF8), Offset(cx - w16 / 2f, cy - h16 / 2f), Size(w16, h16), CornerRadius(6.dp.toPx(), 6.dp.toPx()), style = Stroke(1.6.dp.toPx()))
        val h45 = h16 * 0.88f
        val w45 = h45 * 4f / 5f
        drawRoundRect(Color(0xFFFBBF24), Offset(cx - w45 / 2f, cy - h45 / 2f), Size(w45, h45), CornerRadius(4.dp.toPx(), 4.dp.toPx()), style = Stroke(1.4.dp.toPx(), pathEffect = HERO_DASH))
    }
}

/* 4. clipboard-history */
@Composable
private fun ClipboardStackHero(modifier: Modifier) {
    Box(modifier = modifier, contentAlignment = Alignment.Center) {
        Box(
            Modifier.padding(top = 14.dp).fillMaxWidth(0.76f).height(46.dp)
                .clip(RoundedCornerShape(10.dp)).background(Color.White.copy(alpha = 0.12f))
        )
        Box(
            Modifier.padding(top = 6.dp).fillMaxWidth(0.84f).height(48.dp)
                .clip(RoundedCornerShape(10.dp)).background(Color.White.copy(alpha = 0.20f))
        )
        Row(
            Modifier.fillMaxWidth(0.92f).height(48.dp)
                .clip(RoundedCornerShape(10.dp)).background(Color(0xDD0F172A))
                .border(1.dp, Color(0xFF2DD4BF).copy(alpha = 0.7f), RoundedCornerShape(10.dp))
                .padding(horizontal = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text("Encrypted 24h Clip Vault", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            HeroPill("AES-256", Color(0xFF0D9488), mono = true)
        }
    }
}

/* 5. color-blindness-sim */
@Composable
private fun CvdLensesHero(modifier: Modifier) {
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
        listOf(
            Triple("Normal", Color(0xFFEF4444), Color(0xFF22C55E)),
            Triple("Deutan", Color(0xFFA0913E), Color(0xFFB5A766)),
            Triple("Tritan", Color(0xFFF03E61), Color(0xFF5EB7D4))
        ).forEach { (label, c1, c2) ->
            Column(modifier = Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                    Box(Modifier.size(22.dp).clip(CircleShape).background(c1).border(1.dp, Color.White.copy(alpha = 0.5f), CircleShape))
                    Box(Modifier.size(22.dp).clip(CircleShape).background(c2).border(1.dp, Color.White.copy(alpha = 0.5f), CircleShape))
                }
                Text(label, color = Color.White.copy(alpha = 0.85f), fontSize = 10.sp, fontWeight = FontWeight.Medium)
            }
        }
    }
}

/* 6. color-palette-gen */
@Composable
private fun PaletteRampHero(modifier: Modifier) {
    val stops = listOf("100" to Color(0xFFE0E7FF), "300" to Color(0xFFA5B4FC), "500" to Color(0xFF6366F1), "700" to Color(0xFF4338CA), "900" to Color(0xFF312E81))
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(5.dp), verticalAlignment = Alignment.CenterVertically) {
        stops.forEach { (step, color) ->
            Box(
                modifier = Modifier
                    .weight(1f)
                    .height(58.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(color)
                    .border(0.75.dp, Color.White.copy(alpha = 0.35f), RoundedCornerShape(10.dp)),
                contentAlignment = Alignment.BottomCenter
            ) {
                Text(step, color = if (step == "100" || step == "300") Color(0xFF1E1B4B) else Color.White, fontSize = 9.sp, fontFamily = FontFamily.Monospace, modifier = Modifier.padding(bottom = 4.dp))
            }
        }
    }
}

/* 7. color-picker */
@Composable
private fun EyedropperWheelHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Canvas(modifier = Modifier.size(68.dp)) {
            val r = size.minDimension / 2f
            val c = Offset(size.width / 2f, size.height / 2f)
            drawCircle(
                Brush.sweepGradient(listOf(Color.Red, Color.Yellow, Color.Green, Color.Cyan, Color.Blue, Color.Magenta, Color.Red), center = c),
                radius = r,
                center = c
            )
            drawCircle(Color(0xFF0F172A), radius = r * 0.44f, center = c)
            drawCircle(Color(0xFF38BDF8), radius = r * 0.24f, center = c)
            drawCircle(Color.White, radius = r, center = c, style = Stroke(2.dp.toPx()))
        }
        Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
            HeroPill("#38BDF8  ·  11×11 Loupe", Color.Black.copy(alpha = 0.36f), mono = true)
            Text("Zero-prompt active monitor picker", color = Color.White.copy(alpha = 0.85f), fontSize = 11.sp)
        }
    }
}

/* 8. currency-converter */
@Composable
private fun CurrencyExchangeHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Box(
            Modifier.weight(1f).height(52.dp).clip(RoundedCornerShape(12.dp)).background(Color.White.copy(alpha = 0.16f)),
            contentAlignment = Alignment.Center
        ) { Text("$100 USD", color = Color.White, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, fontSize = 13.sp) }
        Text("⇄", color = Color(0xFF34D399), fontSize = 20.sp, fontWeight = FontWeight.Bold)
        Box(
            Modifier.weight(1f).height(52.dp).clip(RoundedCornerShape(12.dp)).background(Color(0xFF10B981).copy(alpha = 0.32f))
                .border(1.dp, Color(0xFF34D399), RoundedCornerShape(12.dp)),
            contentAlignment = Alignment.Center
        ) { Text("€92.40 EUR", color = Color.White, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, fontSize = 13.sp) }
    }
}

/* 9. date-countdown */
@Composable
private fun CountdownFlipHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Box(
            Modifier.size(width = 64.dp, height = 58.dp).clip(RoundedCornerShape(12.dp)).background(Color.White),
            contentAlignment = Alignment.Center
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text("14", color = Color(0xFF9A3412), fontSize = 22.sp, fontWeight = FontWeight.ExtraBold)
                Text("DAYS", color = Color(0xFF78350F), fontSize = 9.sp, fontWeight = FontWeight.Bold)
            }
        }
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("Business Days & Deadlines", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            Text("Countdowns & date math", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp)
        }
    }
}

/* 10. design-token-helper */
@Composable
private fun TokenNodesHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
        HeroPill("--sys-primary", Color.Black.copy(alpha = 0.38f), Color(0xFF818CF8), mono = true)
        Text("→", color = Color.White, fontWeight = FontWeight.Bold)
        HeroPill("Color/Primary", Color.White.copy(alpha = 0.22f), mono = true)
    }
}

/* 11. dev-toolbox */
@Composable
private fun DevToolboxHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        listOf("{ JSON }", "Base64", "SHA-256", "JWT").forEach { tag ->
            Box(
                Modifier.weight(1f).height(46.dp).clip(RoundedCornerShape(10.dp))
                    .background(Color.Black.copy(alpha = 0.38f))
                    .border(0.75.dp, Color(0xFF22D3EE).copy(alpha = 0.45f), RoundedCornerShape(10.dp)),
                contentAlignment = Alignment.Center
            ) {
                Text(tag, color = Color(0xFF22D3EE), fontFamily = FontFamily.Monospace, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

/* 12. device-frames */
@Composable
private fun DeviceSilhouettesHero(modifier: Modifier) {
    Canvas(modifier = modifier) {
        val cy = size.height * 0.56f
        val stroke = Stroke(1.6.dp.toPx())
        // Laptop
        drawRoundRect(Color.White.copy(alpha = 0.14f), Offset(10.dp.toPx(), cy - 22.dp.toPx()), Size(72.dp.toPx(), 42.dp.toPx()), CornerRadius(5.dp.toPx(), 5.dp.toPx()))
        drawRoundRect(Color(0xFF60A5FA), Offset(10.dp.toPx(), cy - 22.dp.toPx()), Size(72.dp.toPx(), 42.dp.toPx()), CornerRadius(5.dp.toPx(), 5.dp.toPx()), style = stroke)
        drawLine(Color(0xFF93C5FD), Offset(4.dp.toPx(), cy + 23.dp.toPx()), Offset(88.dp.toPx(), cy + 23.dp.toPx()), 2.dp.toPx(), StrokeCap.Round)
        // Tablet
        drawRoundRect(Color.White.copy(alpha = 0.16f), Offset(104.dp.toPx(), cy - 20.dp.toPx()), Size(34.dp.toPx(), 44.dp.toPx()), CornerRadius(5.dp.toPx(), 5.dp.toPx()))
        drawRoundRect(Color.White.copy(alpha = 0.85f), Offset(104.dp.toPx(), cy - 20.dp.toPx()), Size(34.dp.toPx(), 44.dp.toPx()), CornerRadius(5.dp.toPx(), 5.dp.toPx()), style = stroke)
        // Phone
        drawRoundRect(Color.White.copy(alpha = 0.22f), Offset(152.dp.toPx(), cy - 14.dp.toPx()), Size(20.dp.toPx(), 38.dp.toPx()), CornerRadius(4.dp.toPx(), 4.dp.toPx()))
        drawRoundRect(Color(0xFF38BDF8), Offset(152.dp.toPx(), cy - 14.dp.toPx()), Size(20.dp.toPx(), 38.dp.toPx()), CornerRadius(4.dp.toPx(), 4.dp.toPx()), style = stroke)
    }
}

/* 13. dictionary */
@Composable
private fun DictionaryLexiconHero(modifier: Modifier) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("palette", color = Color.White, fontFamily = FontFamily.Serif, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            Text("/ˈpæl.ɪt/", color = Color(0xFFFCD34D), fontFamily = FontFamily.Monospace, fontSize = 11.sp)
            HeroPill("noun", Color.White.copy(alpha = 0.16f))
        }
        Text("A curated range of colors, tools, or commands.", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp, fontStyle = FontStyle.Italic)
    }
}

/* 14. emoji-picker */
@Composable
private fun EmojiTrayHero(modifier: Modifier) {
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        listOf("✨", "🚀", "🎨", "🔥", "⚡").forEach { e ->
            Box(
                Modifier.weight(1f).height(50.dp).clip(RoundedCornerShape(12.dp)).background(Color.White.copy(alpha = 0.18f)),
                contentAlignment = Alignment.Center
            ) { Text(e, fontSize = 21.sp) }
        }
    }
}

/* 15. expense-splitter */
@Composable
private fun ExpensePieHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Canvas(modifier = Modifier.size(58.dp)) {
            drawArc(Color(0xFF34D399), 0f, 145f, true)
            drawArc(Color(0xFF60A5FA), 145f, 115f, true)
            drawArc(Color(0xFFFBBF24), 260f, 100f, true)
            drawCircle(Color(0xFF065F46), radius = size.minDimension * 0.25f)
        }
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("$124.50  ÷  4", color = Color.White, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, fontSize = 16.sp)
            Text("$31.13 each · CSV export", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp)
        }
    }
}

/* 16. focus-soundscapes */
@Composable
private fun SoundscapeRipplesHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Canvas(modifier = Modifier.size(62.dp)) {
            val c = Offset(size.width / 2f, size.height / 2f)
            drawCircle(Color(0x445EEAD4), radius = size.minDimension * 0.48f, center = c, style = Stroke(1.5.dp.toPx()))
            drawCircle(Color(0x885EEAD4), radius = size.minDimension * 0.34f, center = c, style = Stroke(2.dp.toPx()))
            drawCircle(Color(0xFF5EEAD4), radius = size.minDimension * 0.18f, center = c)
        }
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("Lo-Fi · Rain · Brown Noise", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            Text("Ambient audio + instant 25m sprint", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp)
        }
    }
}

/* 17. font-pairings */
@Composable
private fun FontPairHero(modifier: Modifier) {
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(
            Modifier.weight(1f).height(56.dp).clip(RoundedCornerShape(10.dp)).background(Color.White.copy(alpha = 0.14f)),
            contentAlignment = Alignment.Center
        ) { Text("Aa", color = Color(0xFFFBBF24), fontFamily = FontFamily.Serif, fontSize = 24.sp, fontWeight = FontWeight.Bold) }
        Box(
            Modifier.weight(1f).height(56.dp).clip(RoundedCornerShape(10.dp)).background(Color.White.copy(alpha = 0.14f)),
            contentAlignment = Alignment.Center
        ) { Text("Ag", color = Color.White, fontFamily = FontFamily.SansSerif, fontSize = 22.sp, fontWeight = FontWeight.Medium) }
        Box(
            Modifier.weight(1f).height(56.dp).clip(RoundedCornerShape(10.dp)).background(Color.White.copy(alpha = 0.14f)),
            contentAlignment = Alignment.Center
        ) { Text("{}", color = Color(0xFF93C5FD), fontFamily = FontFamily.Monospace, fontSize = 20.sp, fontWeight = FontWeight.Bold) }
    }
}

/* 18. github-search */
@Composable
private fun GitBranchHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Canvas(modifier = Modifier.size(width = 76.dp, height = 56.dp)) {
            val y1 = size.height * 0.3f
            val y2 = size.height * 0.72f
            drawLine(Color(0xFF58A6FF), Offset(10f, y1), Offset(size.width - 10f, y1), 2.5.dp.toPx(), StrokeCap.Round)
            val branch = Path().apply {
                moveTo(24f, y1)
                cubicTo(36f, y1, 34f, y2, 52f, y2)
                lineTo(size.width - 14f, y2)
            }
            drawPath(branch, Color(0xFF3FB950), style = Stroke(2.2.dp.toPx(), cap = StrokeCap.Round))
            drawCircle(Color(0xFF58A6FF), 5.dp.toPx(), Offset(18f, y1))
            drawCircle(Color(0xFF58A6FF), 5.dp.toPx(), Offset(size.width - 14f, y1))
            drawCircle(Color(0xFF3FB950), 5.dp.toPx(), Offset(size.width - 14f, y2))
        }
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("org/repository", color = Color.White, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            HeroPill("★ 12.4k  ·  Kotlin", Color.White.copy(alpha = 0.14f))
        }
    }
}

/* 19. glassmorphism-tokens */
@Composable
private fun FrostedGlassHero(modifier: Modifier) {
    Box(modifier = modifier, contentAlignment = Alignment.Center) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawCircle(Color(0x99FDE047), radius = 26.dp.toPx(), center = Offset(size.width * 0.24f, size.height * 0.4f))
            drawCircle(Color(0x9938BDF8), radius = 30.dp.toPx(), center = Offset(size.width * 0.74f, size.height * 0.65f))
        }
        Box(
            Modifier.fillMaxWidth(0.8f).height(54.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(Color.White.copy(alpha = 0.28f))
                .border(1.2.dp, Color.White.copy(alpha = 0.72f), RoundedCornerShape(16.dp)),
            contentAlignment = Alignment.Center
        ) { Text("Blur 24px · Concentric Radii", color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 12.sp) }
    }
}

/* 20. gradient-builder */
@Composable
private fun AuroraGradientHero(modifier: Modifier) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .background(Brush.linearGradient(listOf(Color(0xFF38BDF8), Color(0xFF818CF8), Color(0xFFF472B6), Color(0xFFFBBF24))))
            .border(1.dp, Color.White.copy(alpha = 0.45f), RoundedCornerShape(14.dp)),
        contentAlignment = Alignment.Center
    ) { HeroPill("135°  CSS + Compose Brush", Color.Black.copy(alpha = 0.36f), mono = true) }
}

/* 21. grid-spacing-calc */
@Composable
private fun ColumnGridHero(modifier: Modifier) {
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(5.dp), verticalAlignment = Alignment.CenterVertically) {
        repeat(8) {
            Box(
                Modifier.weight(1f).height(56.dp).clip(RoundedCornerShape(5.dp))
                    .background(Color(0x52FB7185))
                    .border(0.75.dp, Color(0xAAFDA4AF), RoundedCornerShape(5.dp))
            )
        }
    }
}

/* 22. habit-tracker */
@Composable
private fun HabitHeatmapHero(modifier: Modifier) {
    val intensities = listOf(0.35f, 0.75f, 1.0f, 0.55f, 1.0f, 0.85f, 1.0f)
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            intensities.forEach { a ->
                Box(
                    Modifier.weight(1f).height(34.dp).clip(RoundedCornerShape(7.dp))
                        .background(Color(0xFF4ADE80).copy(alpha = a))
                )
            }
        }
        Text("7-day streak · Daily check-ins", color = Color.White.copy(alpha = 0.85f), fontSize = 11.sp)
    }
}

/* 23. http-cheatsheet */
@Composable
private fun HttpStatusHero(modifier: Modifier) {
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
        listOf("200" to Color(0xFF16A34A), "301" to Color(0xFF2563EB), "404" to Color(0xFFD97706), "500" to Color(0xFFDC2626)).forEach { (code, col) ->
            Box(
                Modifier.weight(1f).height(48.dp).clip(RoundedCornerShape(10.dp)).background(col),
                contentAlignment = Alignment.Center
            ) { Text(code, color = Color.White, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.ExtraBold, fontSize = 14.sp) }
        }
    }
}

/* 24. image-inspector */
@Composable
private fun ImageLandscapeHero(modifier: Modifier) {
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        drawRoundRect(Color.White.copy(alpha = 0.14f), Offset.Zero, Size(w, h), CornerRadius(12.dp.toPx(), 12.dp.toPx()))
        drawCircle(Color(0xFFFDE047), radius = 10.dp.toPx(), center = Offset(w * 0.22f, h * 0.34f))
        val mtn = Path().apply {
            moveTo(w * 0.06f, h * 0.90f)
            lineTo(w * 0.36f, h * 0.32f)
            lineTo(w * 0.60f, h * 0.68f)
            lineTo(w * 0.78f, h * 0.42f)
            lineTo(w * 0.95f, h * 0.90f)
            close()
        }
        drawPath(mtn, Color(0xFF38BDF8).copy(alpha = 0.78f))
    }
}

/* 25. kitchen-scaler */
@Composable
private fun KitchenCupHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(
            Modifier.size(width = 62.dp, height = 56.dp).clip(RoundedCornerShape(12.dp))
                .background(Color(0xFFFDE68A).copy(alpha = 0.24f))
                .border(1.5.dp, Color(0xFFFDE68A), RoundedCornerShape(12.dp)),
            contentAlignment = Alignment.Center
        ) { Text("×2.5", color = Color(0xFFFDE68A), fontWeight = FontWeight.ExtraBold, fontSize = 16.sp) }
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("250g  →  625g", color = Color.White, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, fontSize = 15.sp)
            Text("Cups · Grams · Temp °C/°F", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp)
        }
    }
}

/* 26. material3-tonal */
@Composable
private fun Material3MiniUiHero(modifier: Modifier) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .background(Color(0xFFF8FAFC).copy(alpha = 0.92f))
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        HeroPill("Primary", Color(0xFF1A73E8))
        HeroPill("Container", Color(0xFFD3E3FD), Color(0xFF041E49))
        Spacer(Modifier.weight(1f))
        Text("29 M3 Roles", color = Color(0xFF334155), fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
    }
}

/* 27. media-controller */
@Composable
private fun MediaTransportHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceEvenly) {
        listOf("⏮", "▶", "⏭", "🔊").forEachIndexed { idx, sym ->
            Box(
                Modifier.size(if (idx == 1) 52.dp else 42.dp).clip(CircleShape)
                    .background(if (idx == 1) Color(0xFFF472B6) else Color.White.copy(alpha = 0.16f)),
                contentAlignment = Alignment.Center
            ) { Text(sym, color = Color.White, fontSize = if (idx == 1) 20.sp else 16.sp) }
        }
    }
}

/* 28. motion-easing-curves */
@Composable
private fun EasingBezierHero(modifier: Modifier) {
    Canvas(modifier = modifier) {
        val pad = 8.dp.toPx()
        val w = size.width - pad * 2f
        val h = size.height - pad * 2f
        val p0 = Offset(pad, pad + h)
        val p1 = Offset(pad + w * 0.2f, pad + h)
        val p2 = Offset(pad + w * 0.1f, pad)
        val p3 = Offset(pad + w, pad)
        drawLine(Color.White.copy(alpha = 0.22f), p0, p3, 1.2f, pathEffect = HERO_DASH)
        drawLine(Color(0x99FBBF24), p0, p1, 1.5f)
        drawLine(Color(0x99F472B6), p3, p2, 1.5f)
        val curve = Path().apply {
            moveTo(p0.x, p0.y)
            cubicTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y)
        }
        drawPath(curve, Color(0xFF38BDF8), style = Stroke(3.dp.toPx(), cap = StrokeCap.Round))
        drawCircle(Color(0xFFFBBF24), 4.dp.toPx(), p1)
        drawCircle(Color(0xFFF472B6), 4.dp.toPx(), p2)
    }
}

/* 29. package-flight-tracker */
@Composable
private fun FlightRouteHero(modifier: Modifier) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("SFO", color = Color.White, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, fontSize = 14.sp)
            Text("✈  - - - - -  ●", color = Color(0xFF7DD3FC), fontSize = 13.sp, fontWeight = FontWeight.Bold)
            Text("NYC", color = Color.White, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, fontSize = 14.sp)
        }
        Text("UPS · FedEx · USPS · Live Flights", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp)
    }
}

/* 30. package-search */
@Composable
private fun PackageCubeHero(modifier: Modifier) {
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(7.dp), verticalAlignment = Alignment.CenterVertically) {
        listOf("npm", "PyPI", "Maven", "crates").forEach { reg ->
            Box(
                Modifier.weight(1f).height(48.dp).clip(RoundedCornerShape(10.dp))
                    .background(Color.White.copy(alpha = 0.16f))
                    .border(0.75.dp, Color(0xFFFCA5A5).copy(alpha = 0.5f), RoundedCornerShape(10.dp)),
                contentAlignment = Alignment.Center
            ) { Text(reg, color = Color.White, fontFamily = FontFamily.Monospace, fontSize = 11.sp, fontWeight = FontWeight.Bold) }
        }
    }
}

/* 31. pixel-ruler */
@Composable
private fun PixelRulerHero(modifier: Modifier) {
    Canvas(modifier = modifier) {
        val left = 8.dp.toPx()
        val top = 6.dp.toPx()
        val w = size.width - 16.dp.toPx()
        val h = size.height - 12.dp.toPx()
        drawLine(Color(0x8838BDF8), Offset(left, 0f), Offset(left, size.height), 1f, pathEffect = HERO_DASH)
        drawLine(Color(0x8838BDF8), Offset(left + w, 0f), Offset(left + w, size.height), 1f, pathEffect = HERO_DASH)
        drawRoundRect(Color(0x3338BDF8), Offset(left, top), Size(w, h), CornerRadius(8.dp.toPx(), 8.dp.toPx()))
        drawRoundRect(Color(0xFF38BDF8), Offset(left, top), Size(w, h), CornerRadius(8.dp.toPx(), 8.dp.toPx()), style = Stroke(1.6.dp.toPx()))
        var x = left + 10.dp.toPx()
        var idx = 0
        while (x < left + w - 6.dp.toPx()) {
            val th = if (idx % 4 == 0) 12.dp.toPx() else 6.dp.toPx()
            drawLine(Color.White.copy(alpha = 0.88f), Offset(x, top), Offset(x, top + th), 1.4f)
            x += 8.dp.toPx()
            idx++
        }
    }
}

/* 32. pomodoro-timers */
@Composable
private fun PomodoroRingHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Canvas(modifier = Modifier.size(62.dp)) {
            drawCircle(Color.White.copy(alpha = 0.2f), style = Stroke(6.dp.toPx()))
            drawArc(Color(0xFFFCA5A5), -90f, 255f, false, style = Stroke(6.dp.toPx(), cap = StrokeCap.Round))
        }
        Column {
            Text("25:00", color = Color.White, fontSize = 22.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold)
            Text("Starts immediately (skip UI)", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp)
        }
    }
}

/* 33. qr-handoff */
@Composable
private fun QrHandoffHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Canvas(Modifier.size(62.dp).clip(RoundedCornerShape(10.dp)).background(Color.White).padding(7.dp)) {
            val s = size.minDimension / 7f
            fun finder(cx: Int, cy: Int) {
                drawRect(Color(0xFF0F172A), Offset(cx * s, cy * s), Size(s * 2.5f, s * 2.5f), style = Stroke(s * 0.55f))
                drawRect(Color(0xFF0F172A), Offset((cx + 0.8f) * s, (cy + 0.8f) * s), Size(s * 0.9f, s * 0.9f))
            }
            finder(0, 0); finder(4, 0); finder(0, 4)
            drawRect(Color(0xFF0F172A), Offset(3.5f * s, 3.5f * s), Size(s, s))
            drawRect(Color(0xFF0F172A), Offset(5f * s, 5f * s), Size(s, s))
        }
        Column {
            Text("On-Device Handoff", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
            Text("Quick Share · Zero cloud QR", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp)
        }
    }
}

/* 34. quick-bookmarks */
@Composable
private fun BookmarksRibbonHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Canvas(modifier = Modifier.size(width = 36.dp, height = 50.dp)) {
            val ribbon = Path().apply {
                moveTo(0f, 0f)
                lineTo(size.width, 0f)
                lineTo(size.width, size.height)
                lineTo(size.width / 2f, size.height * 0.72f)
                lineTo(0f, size.height)
                close()
            }
            drawPath(ribbon, Color(0xFFFDE047))
        }
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("Instant Saved Sites", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
            Text("Tag, search & open on active monitor", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp)
        }
    }
}

/* 35. quick-calendar */
@Composable
private fun MiniCalendarGridHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Column(
            Modifier.clip(RoundedCornerShape(10.dp)).background(Color.White.copy(alpha = 0.16f)).padding(6.dp),
            verticalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            repeat(3) { r ->
                Row(horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                    repeat(5) { c ->
                        val active = r == 1 && c == 2
                        Box(
                            Modifier.size(11.dp).clip(RoundedCornerShape(3.dp))
                                .background(if (active) Color(0xFFFDE047) else Color.White.copy(alpha = 0.35f))
                        )
                    }
                }
            }
        }
        Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text("Tomorrow 2pm Sync", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            Text("Natural-language event composer", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp)
        }
    }
}

/* 36. quick-contacts */
@Composable
private fun ContactsAvatarsHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        listOf("A" to Color(0xFF38BDF8), "M" to Color(0xFF34D399), "J" to Color(0xFFF472B6)).forEach { (init, bg) ->
            Box(
                Modifier.size(44.dp).clip(CircleShape).background(bg).border(1.5.dp, Color.White, CircleShape),
                contentAlignment = Alignment.Center
            ) { Text(init, color = Color(0xFF0F172A), fontWeight = FontWeight.ExtraBold, fontSize = 16.sp) }
        }
        Column {
            Text("VIP Contacts", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            Text("Email · SMS · Call", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp)
        }
    }
}

/* 37. quick-notes */
@Composable
private fun StickyNoteHero(modifier: Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(Color(0xFFFEF08A).copy(alpha = 0.92f))
            .padding(horizontal = 12.dp, vertical = 9.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Text("# Quick Scratchpad", color = Color(0xFF422006), fontWeight = FontWeight.Bold, fontSize = 12.sp)
        Text("• Encrypted local Markdown notes\n• Paste clipboard directly into a note", color = Color(0xFF713F12), fontSize = 10.sp, lineHeight = 14.sp)
    }
}

/* 38. quick-replies */
@Composable
private fun ReplyBubblesHero(modifier: Modifier) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Box(
            Modifier.clip(RoundedCornerShape(topStart = 12.dp, topEnd = 12.dp, bottomEnd = 12.dp))
                .background(Color.White.copy(alpha = 0.20f)).padding(horizontal = 10.dp, vertical = 5.dp)
        ) { Text("Running 5 minutes late!", color = Color.White, fontSize = 11.sp) }
        Box(
            Modifier.align(Alignment.End)
                .clip(RoundedCornerShape(topStart = 12.dp, topEnd = 12.dp, bottomStart = 12.dp))
                .background(Color(0xFF60A5FA)).padding(horizontal = 10.dp, vertical = 5.dp)
        ) { Text("Sounds great — see you soon", color = Color(0xFF0F172A), fontSize = 11.sp, fontWeight = FontWeight.SemiBold) }
    }
}

/* 39. quick-tasks */
@Composable
private fun TasksChecklistHero(modifier: Modifier) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(5.dp)) {
        listOf("☑  Finalize Palette v2 icons" to 1f, "☑  Review contrast tokens" to 1f, "☐  Publish release notes" to 0.7f).forEach { (txt, a) ->
            Text(txt, color = Color.White.copy(alpha = a), fontSize = 12.sp, fontWeight = FontWeight.Medium)
        }
    }
}

/* 40. quick-translator */
@Composable
private fun TranslateCardsHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Column(Modifier.weight(1f).clip(RoundedCornerShape(10.dp)).background(Color.White.copy(alpha = 0.16f)).padding(8.dp)) {
            Text("EN", color = Color(0xFF67E8F9), fontSize = 9.sp, fontWeight = FontWeight.Bold)
            Text("Hello world", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        }
        Text("→", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 16.sp)
        Column(Modifier.weight(1f).clip(RoundedCornerShape(10.dp)).background(Color.White.copy(alpha = 0.24f)).padding(8.dp)) {
            Text("ES", color = Color(0xFFFDE047), fontSize = 9.sp, fontWeight = FontWeight.Bold)
            Text("Hola mundo", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        }
    }
}

/* 41. reading-list */
@Composable
private fun ReadingStackHero(modifier: Modifier) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            HeroPill("4 min read", Color(0xFFD8B4FE), Color(0xFF3B0764))
            Text("Saved Articles Queue", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
        }
        Box(Modifier.fillMaxWidth(0.85f).height(7.dp).clip(RoundedCornerShape(4.dp)).background(Color.White.copy(alpha = 0.35f)))
        Box(Modifier.fillMaxWidth(0.60f).height(7.dp).clip(RoundedCornerShape(4.dp)).background(Color.White.copy(alpha = 0.22f)))
    }
}

/* 42. recent-downloads */
@Composable
private fun DownloadsTrayHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(
            Modifier.size(50.dp).clip(RoundedCornerShape(12.dp)).background(Color(0xFF38BDF8).copy(alpha = 0.25f))
                .border(1.2.dp, Color(0xFF38BDF8), RoundedCornerShape(12.dp)),
            contentAlignment = Alignment.Center
        ) { Text("↓", color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.Bold) }
        Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                HeroPill("PNG", Color.White.copy(alpha = 0.18f), mono = true)
                HeroPill("PDF", Color.White.copy(alpha = 0.18f), mono = true)
                HeroPill("MP4", Color.White.copy(alpha = 0.18f), mono = true)
            }
            Text("Live thumbnails & instant open", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp)
        }
    }
}

/* 43. regex-tester */
@Composable
private fun RegexHighlightHero(modifier: Modifier) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        HeroPill("/\\d{3}-\\d{4}/g", Color.Black.copy(alpha = 0.4f), Color(0xFFFBBF24), mono = true)
        Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("Call ", color = Color.White.copy(alpha = 0.7f), fontFamily = FontFamily.Monospace, fontSize = 11.sp)
            HeroPill("555-0194", Color(0xFF16A34A), mono = true)
            Text(" match ✓", color = Color(0xFF4ADE80), fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
        }
    }
}

/* 44. screen-presets */
@Composable
private fun BrightnessSunHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Canvas(modifier = Modifier.size(56.dp)) {
            val c = Offset(size.width / 2f, size.height / 2f)
            drawCircle(Color(0xFFFCD34D), radius = 13.dp.toPx(), center = c)
            drawCircle(Color(0x66FCD34D), radius = 22.dp.toPx(), center = c, style = Stroke(3.dp.toPx(), pathEffect = HERO_DOTS))
        }
        Column {
            Text("Brightness · Night Light", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            Text("Cast, Extra Dim & Display controls", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp)
        }
    }
}

/* 45. shadow-elevation-gen */
@Composable
private fun LayeredShadowHero(modifier: Modifier) {
    Box(modifier = modifier, contentAlignment = Alignment.Center) {
        Box(Modifier.fillMaxWidth(0.74f).height(52.dp).clip(RoundedCornerShape(14.dp)).background(Color.Black.copy(alpha = 0.45f)))
        Box(
            Modifier.padding(bottom = 10.dp, end = 10.dp).fillMaxWidth(0.74f).height(52.dp)
                .clip(RoundedCornerShape(14.dp)).background(Color.White.copy(alpha = 0.94f)),
            contentAlignment = Alignment.Center
        ) { Text("Ambient · Key · Glow · Brutalist", color = Color(0xFF0F172A), fontWeight = FontWeight.SemiBold, fontSize = 11.sp) }
    }
}

/* 46. site-search */
@Composable
private fun SiteBangLensHero(modifier: Modifier) {
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
        listOf("!yt", "!mdn", "!amz", "!reddit").forEach { bang ->
            Box(
                Modifier.weight(1f).height(44.dp).clip(RoundedCornerShape(10.dp))
                    .background(Color.White.copy(alpha = 0.16f))
                    .border(0.75.dp, Color(0xFF93C5FD).copy(alpha = 0.5f), RoundedCornerShape(10.dp)),
                contentAlignment = Alignment.Center
            ) { Text(bang, color = Color.White, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, fontSize = 12.sp) }
        }
    }
}

/* 47. smart-placeholder */
@Composable
private fun SkeletonCardHero(modifier: Modifier) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(Color.White.copy(alpha = 0.12f))
            .padding(10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Box(Modifier.size(38.dp).clip(CircleShape).background(Color.White.copy(alpha = 0.35f)))
        Column(verticalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.weight(1f)) {
            Box(Modifier.fillMaxWidth(0.65f).height(9.dp).clip(RoundedCornerShape(5.dp)).background(Color.White.copy(alpha = 0.65f)))
            Box(Modifier.fillMaxWidth(0.90f).height(7.dp).clip(RoundedCornerShape(4.dp)).background(Color.White.copy(alpha = 0.32f)))
            Box(Modifier.fillMaxWidth(0.45f).height(7.dp).clip(RoundedCornerShape(4.dp)).background(Color.White.copy(alpha = 0.22f)))
        }
    }
}

/* 48. svg-icon-search */
@Composable
private fun SvgGlyphGridHero(modifier: Modifier) {
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        listOf("→", "★", "✓", "⚡", "⌘").forEach { g ->
            Box(
                Modifier.weight(1f).height(48.dp).clip(RoundedCornerShape(11.dp))
                    .background(Color.White.copy(alpha = 0.16f))
                    .border(0.75.dp, Color(0xFF67E8F9).copy(alpha = 0.45f), RoundedCornerShape(11.dp)),
                contentAlignment = Alignment.Center
            ) { Text(g, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold) }
        }
    }
}

/* 49. system-diagnostics */
@Composable
private fun SystemMetersHero(modifier: Modifier) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(7.dp)) {
        listOf("Battery" to 0.86f, "Storage" to 0.54f, "Memory" to 0.41f).forEach { (lbl, pct) ->
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(lbl, color = Color.White.copy(alpha = 0.88f), fontSize = 10.sp, modifier = Modifier.width(48.dp))
                Box(Modifier.weight(1f).height(7.dp).clip(RoundedCornerShape(999.dp)).background(Color.White.copy(alpha = 0.18f))) {
                    Box(Modifier.fillMaxWidth(pct).fillMaxHeight().clip(RoundedCornerShape(999.dp)).background(Color(0xFFA78BFA)))
                }
            }
        }
    }
}

/* 50. text-formatter */
@Composable
private fun TextCaseHero(modifier: Modifier) {
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
        listOf("camelCase", "SNAKE", "kebab-case").forEach { sample ->
            Box(
                Modifier.weight(1f).height(46.dp).clip(RoundedCornerShape(10.dp)).background(Color.White.copy(alpha = 0.16f)),
                contentAlignment = Alignment.Center
            ) { Text(sample, color = Color.White, fontFamily = FontFamily.Monospace, fontSize = 10.sp, fontWeight = FontWeight.Bold) }
        }
    }
}

/* 51. text-measure-meter */
@Composable
private fun ReadabilityBandHero(modifier: Modifier) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(modifier = Modifier.fillMaxWidth().height(16.dp).clip(RoundedCornerShape(999.dp)).background(Color.White.copy(alpha = 0.16f))) {
            Spacer(Modifier.weight(0.32f))
            Box(Modifier.weight(0.38f).fillMaxHeight().clip(RoundedCornerShape(999.dp)).background(Color(0xFF34D399)))
            Spacer(Modifier.weight(0.30f))
        }
        Text("Ideal 45–75 ch reading measure", color = Color.White.copy(alpha = 0.88f), fontSize = 11.sp, fontWeight = FontWeight.Medium)
    }
}

/* 52. text-snippets */
@Composable
private fun SnippetMacroHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        HeroPill(";sig", Color.Black.copy(alpha = 0.42f), Color(0xFF818CF8), mono = true)
        Text("→", color = Color.White, fontWeight = FontWeight.Bold)
        Box(
            Modifier.weight(1f).clip(RoundedCornerShape(9.dp)).background(Color.White.copy(alpha = 0.16f)).padding(horizontal = 9.dp, vertical = 7.dp)
        ) { Text("Reusable text expansions", color = Color.White, fontSize = 11.sp) }
    }
}

/* 53. type-scale-gen */
@Composable
private fun TypeStairsHero(modifier: Modifier) {
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.Bottom) {
        listOf("H1" to 56, "H2" to 44, "H3" to 34, "Body" to 24, "Cap" to 16).forEach { (lvl, h) ->
            Box(
                Modifier.weight(1f).height(h.dp).clip(RoundedCornerShape(topStart = 7.dp, topEnd = 7.dp))
                    .background(Color(0xFFFBBF24).copy(alpha = (h / 60f).coerceIn(0.35f, 1f))),
                contentAlignment = Alignment.Center
            ) { Text(lvl, color = Color(0xFF18181B), fontSize = 9.sp, fontWeight = FontWeight.ExtraBold) }
        }
    }
}

/* 54. unit-converter-design */
@Composable
private fun DesignUnitsHero(modifier: Modifier) {
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
        listOf("16px", "1rem", "12pt", "8dp").forEach { u ->
            Box(
                Modifier.weight(1f).height(46.dp).clip(RoundedCornerShape(10.dp))
                    .background(Color(0xFF22D3EE).copy(alpha = 0.22f))
                    .border(0.75.dp, Color(0xFF22D3EE).copy(alpha = 0.6f), RoundedCornerShape(10.dp)),
                contentAlignment = Alignment.Center
            ) { Text(u, color = Color.White, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, fontSize = 11.sp) }
        }
    }
}

/* 55. unix-timestamp */
@Composable
private fun EpochDigitalHero(modifier: Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(Color.Black.copy(alpha = 0.42f))
            .padding(horizontal = 12.dp, vertical = 9.dp),
        verticalArrangement = Arrangement.spacedBy(3.dp)
    ) {
        Text("1796149225", color = Color(0xFF4ADE80), fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, fontSize = 16.sp)
        Text("2026-12-01T19:20:25Z  ·  UTC", color = Color.White.copy(alpha = 0.78f), fontFamily = FontFamily.Monospace, fontSize = 10.sp)
    }
}

/* 56. url-cleaner */
@Composable
private fun UrlStripperHero(modifier: Modifier) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(5.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("site.com/page", color = Color(0xFF5EEAD4), fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, fontSize = 12.sp)
            Text("?utm_source=ad", color = Color(0xFFFCA5A5), fontFamily = FontFamily.Monospace, fontSize = 11.sp, textDecoration = TextDecoration.LineThrough)
        }
        Text("Strips tracking params cleanly offline", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp)
    }
}

/* 57. uuid-password-gen */
@Composable
private fun SecretShieldHero(modifier: Modifier) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        HeroPill("9f8a4c2e-7b1d-4e9a-b2c0", Color.Black.copy(alpha = 0.42f), Color(0xFF34D399), mono = true)
        Text("UUID v4 · Passphrases · Strong keys", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp)
    }
}

/* 58. voice-memo */
@Composable
private fun VoiceWaveformHero(modifier: Modifier) {
    val heights = listOf(0.32f, 0.74f, 0.48f, 0.96f, 0.62f, 0.88f, 0.40f, 0.80f, 0.56f, 0.92f)
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(14.dp).clip(CircleShape).background(Color(0xFFEF4444)).border(2.dp, Color.White, CircleShape))
        Spacer(Modifier.width(4.dp))
        heights.forEach { h ->
            Box(Modifier.weight(1f).height((46 * h).dp).clip(RoundedCornerShape(999.dp)).background(Color(0xFFFB7185)))
        }
    }
}

/* 59. wcag-contrast */
@Composable
private fun ContrastSpecimenHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(
            Modifier.size(width = 68.dp, height = 56.dp).clip(RoundedCornerShape(12.dp)).background(Color.White),
            contentAlignment = Alignment.Center
        ) { Text("Aa", color = Color(0xFF0F172A), fontSize = 25.sp, fontWeight = FontWeight.ExtraBold) }
        Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                HeroPill("AAA 14.6:1", Color(0xFF16A34A))
                HeroPill("AA ✓", Color.White.copy(alpha = 0.22f))
            }
            Text("Live contrast + auto-passing shade", color = Color.White.copy(alpha = 0.85f), fontSize = 11.sp)
        }
    }
}

/* 60. weather-glance */
@Composable
private fun WeatherSunCloudHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Canvas(modifier = Modifier.size(58.dp)) {
            drawCircle(Color(0xFFFDE047), radius = 15.dp.toPx(), center = Offset(size.width * 0.42f, size.height * 0.42f))
            drawRoundRect(
                Color.White.copy(alpha = 0.92f),
                Offset(size.width * 0.26f, size.height * 0.52f),
                Size(size.width * 0.66f, 18.dp.toPx()),
                CornerRadius(12.dp.toPx(), 12.dp.toPx())
            )
        }
        Column {
            Text("72°  Clear Skies", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 16.sp)
            Text("Instant multi-city weather glance", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp)
        }
    }
}

/* 61. wikipedia-reader */
@Composable
private fun WikiArticleHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(
            Modifier.size(52.dp).clip(CircleShape).background(Color.White.copy(alpha = 0.92f)),
            contentAlignment = Alignment.Center
        ) { Text("W", color = Color(0xFF111827), fontFamily = FontFamily.Serif, fontSize = 26.sp, fontWeight = FontWeight.Bold) }
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("Encyclopedia Summaries", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            Text("Instant article previews inside Palette", color = Color.White.copy(alpha = 0.80f), fontSize = 11.sp)
        }
    }
}

/* 62. workspace-create */
@Composable
private fun WorkspaceCreateTilesHero(modifier: Modifier) {
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(7.dp), verticalAlignment = Alignment.CenterVertically) {
        listOf("+ Doc" to Color(0xFF3B82F6), "+ Sheet" to Color(0xFF10B981), "+ Slide" to Color(0xFFF59E0B)).forEach { (lbl, col) ->
            Box(
                Modifier.weight(1f).height(48.dp).clip(RoundedCornerShape(10.dp)).background(col),
                contentAlignment = Alignment.Center
            ) { Text(lbl, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp) }
        }
    }
}

/* 63. world-clock */
@Composable
private fun DualWorldClocksHero(modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Canvas(modifier = Modifier.size(56.dp)) {
            val c = Offset(size.width / 2f, size.height / 2f)
            drawCircle(Color.White.copy(alpha = 0.16f), center = c)
            drawCircle(Color.White.copy(alpha = 0.78f), center = c, style = Stroke(2.dp.toPx()))
            drawLine(Color.White, c, Offset(c.x, c.y - 15.dp.toPx()), 2.4.dp.toPx(), StrokeCap.Round)
            drawLine(Color(0xFFFCD34D), c, Offset(c.x + 12.dp.toPx(), c.y + 4.dp.toPx()), 2.dp.toPx(), StrokeCap.Round)
        }
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                HeroPill("NYC", Color.White.copy(alpha = 0.2f), mono = true)
                HeroPill("LON", Color.White.copy(alpha = 0.2f), mono = true)
                HeroPill("TYO", Color.White.copy(alpha = 0.2f), mono = true)
            }
            Text("Live global timezones & overlap", color = Color.White.copy(alpha = 0.82f), fontSize = 11.sp)
        }
    }
}

/* Custom user-installed extensions */
@Composable
private fun CustomExtensionHero(accent: Color, modifier: Modifier) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(
            Modifier.size(52.dp).clip(RoundedCornerShape(14.dp))
                .background(accent.copy(alpha = 0.28f))
                .border(1.dp, accent.copy(alpha = 0.75f), RoundedCornerShape(14.dp)),
            contentAlignment = Alignment.Center
        ) { Text("✦", color = Color.White, fontSize = 22.sp) }
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("Custom Palette Extension", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            Text("Local TypeScript / QuickJS plugin", color = Color.White.copy(alpha = 0.80f), fontSize = 11.sp)
        }
    }
}
