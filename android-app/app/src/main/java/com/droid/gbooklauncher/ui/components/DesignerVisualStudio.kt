package com.droid.gbooklauncher.ui.components

import android.graphics.Color as AndroidColor
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.SwapHoriz
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.droid.gbooklauncher.colorpicker.ColorFormatUtils
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin

private val HUE_WHEEL_COLORS = listOf(
    Color.Red, Color.Yellow, Color.Green,
    Color.Cyan, Color.Blue, Color.Magenta, Color.Red
)

private val THIRDS_DASH_EFFECT = PathEffect.dashPathEffect(floatArrayOf(6f, 6f), 0f)

/**
 * Renders live, interactive native Compose GUI previews tailored to Palette's
 * designer extensions directly inside the right-hand split pane.
 */
@Composable
fun DesignerVisualStudioSection(
    pluginId: String,
    itemTitle: String,
    markdown: String,
    onCopyText: (String) -> Unit,
    onSetQuery: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    when (pluginId) {
        "color-picker", "color-palette-gen", "material3-tonal" -> {
            InteractiveColorWheelStudio(
                pluginId = pluginId,
                markdown = markdown,
                title = itemTitle,
                onCopyText = onCopyText,
                onApplyHexToQuery = onSetQuery,
                modifier = modifier
            )
        }
        "color-blindness-sim" -> {
            LiveCvdComparisonCard(
                title = itemTitle,
                markdown = markdown,
                onCopyText = onCopyText,
                modifier = modifier
            )
        }
        "wcag-contrast" -> {
            InteractiveContrastPreviewCard(
                title = itemTitle,
                markdown = markdown,
                onCopyText = onCopyText,
                modifier = modifier
            )
        }
        "gradient-builder" -> {
            InteractiveGradientStudio(
                title = itemTitle,
                markdown = markdown,
                onCopyText = onCopyText,
                modifier = modifier
            )
        }
        "pixel-ruler", "unit-converter-design" -> {
            InteractiveVisualRulerCard(
                title = itemTitle,
                markdown = markdown,
                onCopyText = onCopyText,
                modifier = modifier
            )
        }
        "aspect-ratio-calc", "device-frames" -> {
            InteractiveFrameRatioVisualizer(
                title = itemTitle,
                markdown = markdown,
                onCopyText = onCopyText,
                modifier = modifier
            )
        }
        "grid-spacing-calc" -> {
            InteractiveGridVisualizer(
                title = itemTitle,
                markdown = markdown,
                modifier = modifier
            )
        }
        "type-scale-gen", "font-pairings" -> {
            LiveTypographySpecimenCard(
                pluginId = pluginId,
                title = itemTitle,
                markdown = markdown,
                modifier = modifier
            )
        }
        "shadow-elevation-gen" -> {
            InteractiveShadowElevationStage(
                title = itemTitle,
                markdown = markdown,
                onCopyText = onCopyText,
                modifier = modifier
            )
        }
        "glassmorphism-tokens" -> {
            InteractiveGlassAndRadiusStudio(
                title = itemTitle,
                markdown = markdown,
                onCopyText = onCopyText,
                modifier = modifier
            )
        }
        "motion-easing-curves" -> {
            InteractiveEasingCurvePlayground(
                title = itemTitle,
                markdown = markdown,
                onCopyText = onCopyText,
                modifier = modifier
            )
        }
        "svg-icon-search" -> {
            LiveSvgIconStage(
                title = itemTitle,
                markdown = markdown,
                onCopyText = onCopyText,
                modifier = modifier
            )
        }
    }
}

@Composable
private fun StudioCardFrame(
    label: String,
    trailing: @Composable (() -> Unit)? = null,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surfaceContainerHighest.copy(alpha = 0.52f),
        border = BorderStroke(0.75.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f))
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = label,
                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                    color = MaterialTheme.colorScheme.primary
                )
                trailing?.invoke()
            }
            content()
        }
    }
}

@Composable
private fun StudioActionChip(
    text: String,
    highlighted: Boolean = false,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(999.dp))
            .background(
                if (highlighted) MaterialTheme.colorScheme.primary.copy(alpha = 0.22f)
                else MaterialTheme.colorScheme.surface.copy(alpha = 0.65f)
            )
            .border(
                width = 0.75.dp,
                color = if (highlighted) MaterialTheme.colorScheme.primary.copy(alpha = 0.55f)
                else MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f),
                shape = RoundedCornerShape(999.dp)
            )
            .clickable { onClick() }
            .padding(horizontal = 9.dp, vertical = 4.dp)
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Medium),
            color = if (highlighted) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
        )
    }
}

/* --------------------------------------------------------------------------
 * 1. Interactive HSV Color Wheel & Clickable Swatch Studio
 * -------------------------------------------------------------------------- */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun InteractiveColorWheelStudio(
    pluginId: String,
    markdown: String,
    title: String,
    onCopyText: (String) -> Unit,
    onApplyHexToQuery: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val selectionKey = "$title|$markdown"
    val extractedColors = remember(selectionKey) {
        DesignerVisualParser.extractHexColors("$title\n$markdown", maxCount = 14)
    }
    val m3Roles = remember(pluginId, selectionKey) {
        if (pluginId == "material3-tonal") DesignerVisualParser.extractM3Roles(markdown) else null
    }
    val initialArgb = extractedColors.firstOrNull() ?: 0xFF3B82F6.toInt()
    val initialHsv = remember(selectionKey, initialArgb) {
        FloatArray(3).also { AndroidColor.colorToHSV(initialArgb, it) }
    }

    var hue by remember(selectionKey) { mutableFloatStateOf(initialHsv[0]) }
    var sat by remember(selectionKey) { mutableFloatStateOf(initialHsv[1]) }
    var value by remember(selectionKey) { mutableFloatStateOf(initialHsv[2]) }

    val pickedArgb = AndroidColor.HSVToColor(floatArrayOf(hue, sat, value))
    val pickedHex = ColorFormatUtils.argbToHex(pickedArgb)
    val pickedRgb = ColorFormatUtils.argbToRgbString(pickedArgb)
    val pickedHsl = ColorFormatUtils.argbToHslString(pickedArgb)

    val studioLabel = when {
        pluginId == "color-picker" && extractedColors.isEmpty() -> "Quick Color Wheel · Enter for Eyedropper"
        pluginId == "material3-tonal" -> "Material 3 Theme · ${title.take(22)}"
        else -> "Color Wheel & Swatches · ${title.take(20)}"
    }

    StudioCardFrame(
        label = studioLabel,
        trailing = {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                StudioActionChip(text = "Use in Search", onClick = { onApplyHexToQuery(pickedHex) })
                StudioActionChip(text = "Copy $pickedHex", highlighted = true, onClick = { onCopyText(pickedHex) })
            }
        },
        modifier = modifier
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Draggable HSV Color Wheel Canvas
            Box(
                modifier = Modifier
                    .size(116.dp)
                    .pointerInput(Unit) {
                        fun updateFromOffset(pos: Offset) {
                            val cx = size.width / 2f
                            val cy = size.height / 2f
                            val maxR = min(cx, cy).coerceAtLeast(1f)
                            val dx = pos.x - cx
                            val dy = pos.y - cy
                            val angleDeg = ((atan2(dy, dx) * 180.0 / PI) + 360.0) % 360.0
                            val dist = (hypot(dx, dy) / maxR).coerceIn(0f, 1f)
                            hue = angleDeg.toFloat()
                            sat = dist
                        }
                        detectTapGestures { offset -> updateFromOffset(offset) }
                    }
                    .pointerInput(Unit) {
                        fun updateFromOffset(pos: Offset) {
                            val cx = size.width / 2f
                            val cy = size.height / 2f
                            val maxR = min(cx, cy).coerceAtLeast(1f)
                            val dx = pos.x - cx
                            val dy = pos.y - cy
                            val angleDeg = ((atan2(dy, dx) * 180.0 / PI) + 360.0) % 360.0
                            val dist = (hypot(dx, dy) / maxR).coerceIn(0f, 1f)
                            hue = angleDeg.toFloat()
                            sat = dist
                        }
                        detectDragGestures { change, _ ->
                            change.consume()
                            updateFromOffset(change.position)
                        }
                    }
            ) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    val radius = size.minDimension / 2f
                    val center = Offset(size.width / 2f, size.height / 2f)

                    // Full hue spectrum sweep
                    drawCircle(
                        brush = Brush.sweepGradient(HUE_WHEEL_COLORS, center = center),
                        radius = radius,
                        center = center
                    )
                    // Radial white saturation blend at center
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(Color.White, Color.Transparent),
                            center = center,
                            radius = radius
                        ),
                        radius = radius,
                        center = center
                    )
                    // Value/brightness dimming overlay
                    if (value < 0.99f) {
                        drawCircle(
                            color = Color.Black.copy(alpha = (1f - value).coerceIn(0f, 0.92f)),
                            radius = radius,
                            center = center
                        )
                    }
                    // Subtle rim
                    drawCircle(
                        color = Color.White.copy(alpha = 0.45f),
                        radius = radius,
                        center = center,
                        style = Stroke(width = 1.5.dp.toPx())
                    )

                    // Active thumb indicator
                    val rad = (hue * PI / 180.0)
                    val thumbX = center.x + (cos(rad) * sat * radius).toFloat()
                    val thumbY = center.y + (sin(rad) * sat * radius).toFloat()
                    val thumbCenter = Offset(thumbX, thumbY)
                    drawCircle(Color.Black.copy(alpha = 0.55f), radius = 8.dp.toPx(), center = thumbCenter)
                    drawCircle(Color(pickedArgb), radius = 6.dp.toPx(), center = thumbCenter)
                    drawCircle(Color.White, radius = 6.5.dp.toPx(), center = thumbCenter, style = Stroke(width = 2.dp.toPx()))
                }
            }

            // Live Swatch Readout + Brightness Slider
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(34.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(Color(pickedArgb))
                            .border(1.dp, Color.White.copy(alpha = 0.45f), RoundedCornerShape(10.dp))
                            .clickable { onCopyText(pickedHex) }
                    )
                    Column {
                        Text(
                            text = pickedHex,
                            style = MaterialTheme.typography.titleSmall.copy(
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold
                            ),
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = pickedRgb,
                            style = MaterialTheme.typography.labelSmall.copy(fontFamily = FontFamily.Monospace),
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Text(
                            text = pickedHsl,
                            style = MaterialTheme.typography.labelSmall.copy(fontFamily = FontFamily.Monospace),
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = "L",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Slider(
                        value = value,
                        onValueChange = { value = it },
                        valueRange = 0.08f..1f,
                        modifier = Modifier
                            .weight(1f)
                            .height(24.dp),
                        colors = SliderDefaults.colors(
                            thumbColor = Color(pickedArgb),
                            activeTrackColor = MaterialTheme.colorScheme.primary
                        )
                    )
                }
            }
        }

        // Mini live Material 3 UI surface preview for material3-tonal
        if (m3Roles != null) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(Color(m3Roles.surface))
                    .border(0.75.dp, Color.Black.copy(alpha = 0.08f), RoundedCornerShape(12.dp))
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(Color(m3Roles.primary))
                        .clickable { onCopyText(ColorFormatUtils.argbToHex(m3Roles.primary)) }
                        .padding(horizontal = 12.dp, vertical = 5.dp)
                ) {
                    Text(
                        text = "Primary",
                        color = Color(m3Roles.onPrimary),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .background(Color(m3Roles.primaryContainer))
                        .clickable { onCopyText(ColorFormatUtils.argbToHex(m3Roles.primaryContainer)) }
                        .padding(horizontal = 10.dp, vertical = 5.dp)
                ) {
                    Text(
                        text = "Container",
                        color = Color(m3Roles.onPrimaryContainer),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Medium
                    )
                }
                Spacer(modifier = Modifier.weight(1f))
                Text(
                    text = ColorFormatUtils.argbToHex(m3Roles.primary),
                    color = Color(0xFF334155),
                    fontSize = 10.sp,
                    fontFamily = FontFamily.Monospace
                )
            }
        }

        // Clickable Swatch Palette Strip extracted from Markdown
        if (extractedColors.size >= 2) {
            FlowRow(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                extractedColors.forEach { argb ->
                    val hex = ColorFormatUtils.argbToHex(argb)
                    val darkText = ColorFormatUtils.shouldUseDarkTextOn(argb)
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(Color(argb))
                            .border(0.75.dp, Color.White.copy(alpha = 0.35f), RoundedCornerShape(8.dp))
                            .clickable {
                                val hsv = FloatArray(3)
                                AndroidColor.colorToHSV(argb, hsv)
                                hue = hsv[0]
                                sat = hsv[1]
                                value = hsv[2]
                                onCopyText(hex)
                            }
                            .padding(horizontal = 8.dp, vertical = 5.dp)
                    ) {
                        Text(
                            text = hex,
                            fontSize = 10.sp,
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.SemiBold,
                            color = if (darkText) Color(0xFF0F172A) else Color.White
                        )
                    }
                }
            }
        }
    }
}

/* --------------------------------------------------------------------------
 * 1b. Side-by-Side Color Blindness Simulation Stage
 * -------------------------------------------------------------------------- */
@Composable
private fun LiveCvdComparisonCard(
    title: String,
    markdown: String,
    onCopyText: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val selectionKey = "$title|$markdown"
    val profiles = remember(selectionKey) { DesignerVisualParser.extractCvdProfiles(title, markdown) }
    if (profiles.isEmpty()) return

    StudioCardFrame(
        label = "Color Vision Simulation · ${title.take(24)}",
        modifier = modifier
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            profiles.forEach { row ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.65f))
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = row.profileName,
                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                        color = MaterialTheme.colorScheme.onSurface,
                        modifier = Modifier.width(86.dp),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )

                    Row(
                        modifier = Modifier.weight(1f),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        row.colorsArgb.forEach { argb ->
                            val hex = ColorFormatUtils.argbToHex(argb)
                            val darkText = ColorFormatUtils.shouldUseDarkTextOn(argb)
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(7.dp))
                                    .background(Color(argb))
                                    .border(0.75.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(7.dp))
                                    .clickable { onCopyText(hex) }
                                    .padding(vertical = 4.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = hex,
                                    fontSize = 10.sp,
                                    fontFamily = FontFamily.Monospace,
                                    fontWeight = FontWeight.SemiBold,
                                    color = if (darkText) Color(0xFF0F172A) else Color.White
                                )
                            }
                        }
                    }

                    val badgeColor = when (row.status) {
                        "Collision" -> Color(0xFFDC2626)
                        "Caution" -> Color(0xFFD97706)
                        "Safe" -> Color(0xFF16A34A)
                        else -> MaterialTheme.colorScheme.primary
                    }
                    Text(
                        text = row.status,
                        color = Color.White,
                        fontSize = 9.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .background(badgeColor.copy(alpha = 0.88f))
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                    )
                }
            }
        }
    }
}

/* --------------------------------------------------------------------------
 * 2. Live WCAG Contrast Preview Card
 * -------------------------------------------------------------------------- */
@Composable
private fun InteractiveContrastPreviewCard(
    title: String,
    markdown: String,
    onCopyText: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val colors = remember(title, markdown) {
        DesignerVisualParser.extractHexColors("$title\n$markdown", maxCount = 4)
    }
    var swapped by remember(title, markdown) { mutableStateOf(false) }

    val baseFg = colors.getOrNull(0) ?: 0xFF0F172A.toInt()
    val baseBg = colors.getOrNull(1) ?: 0xFFFFFFFF.toInt()
    val fgArgb = if (swapped) baseBg else baseFg
    val bgArgb = if (swapped) baseFg else baseBg
    val ratio = ColorFormatUtils.contrastRatio(fgArgb, bgArgb)
    val passAA = ratio >= 4.5
    val passAAA = ratio >= 7.0
    val passLarge = ratio >= 3.0
    val fgHex = ColorFormatUtils.argbToHex(fgArgb)
    val bgHex = ColorFormatUtils.argbToHex(bgArgb)

    StudioCardFrame(
        label = "Live Contrast Preview",
        trailing = {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                StudioActionChip(text = "⇄ Swap", onClick = { swapped = !swapped })
                StudioActionChip(
                    text = String.format("%.2f:1", ratio),
                    highlighted = passAA,
                    onClick = { onCopyText("$fgHex on $bgHex (${String.format("%.2f", ratio)}:1)") }
                )
            }
        },
        modifier = modifier
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(Color(bgArgb))
                .border(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.4f), RoundedCornerShape(12.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Aa Heading 22pt",
                    color = Color(fgArgb),
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold
                )
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .background(Color(fgArgb))
                        .padding(horizontal = 10.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = "Button",
                        color = Color(bgArgb),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
            Text(
                text = "Body copy sample at 13sp — $fgHex on $bgHex for quick visual legibility check.",
                color = Color(fgArgb),
                fontSize = 12.sp,
                lineHeight = 16.sp
            )
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                ContrastPassBadge("AA Normal", passAA)
                ContrastPassBadge("AA Large", passLarge)
                ContrastPassBadge("AAA", passAAA)
            }
        }
    }
}

@Composable
private fun ContrastPassBadge(label: String, passed: Boolean) {
    val bg = if (passed) Color(0xFF16A34A).copy(alpha = 0.88f) else Color(0xFFDC2626).copy(alpha = 0.85f)
    Text(
        text = if (passed) "✓ $label" else "✕ $label",
        color = Color.White,
        fontSize = 10.sp,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier
            .clip(RoundedCornerShape(6.dp))
            .background(bg)
            .padding(horizontal = 7.dp, vertical = 2.dp)
    )
}

/* --------------------------------------------------------------------------
 * 3. Interactive Gradient Studio
 * -------------------------------------------------------------------------- */
@Composable
private fun InteractiveGradientStudio(
    title: String,
    markdown: String,
    onCopyText: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val selectionKey = "$title|$markdown"
    val parsed = remember(selectionKey) { DesignerVisualParser.extractGradient(markdown) }
    val stops = parsed?.colorsArgb ?: listOf(0xFF3B82F6.toInt(), 0xFF8B5CF6.toInt())
    var angleDeg by remember(selectionKey) { mutableFloatStateOf(parsed?.angleDeg ?: 135f) }
    var isRadial by remember(selectionKey) { mutableStateOf(parsed?.isRadial ?: false) }

    val hexList = stops.map { ColorFormatUtils.argbToHex(it) }
    val cssOutput = if (isRadial) {
        "background: radial-gradient(circle, ${hexList.joinToString(", ")});"
    } else {
        "background: linear-gradient(${angleDeg.roundToInt()}deg, ${hexList.joinToString(", ")});"
    }

    StudioCardFrame(
        label = "Live Gradient Canvas",
        trailing = {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                StudioActionChip(
                    text = if (isRadial) "Radial" else "Linear ${angleDeg.roundToInt()}°",
                    onClick = { isRadial = !isRadial }
                )
                StudioActionChip(
                    text = "Copy CSS",
                    highlighted = true,
                    onClick = { onCopyText(cssOutput) }
                )
            }
        },
        modifier = modifier
    ) {
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(104.dp)
                .clip(RoundedCornerShape(12.dp))
                .border(1.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(12.dp))
        ) {
            val composeColors = stops.map { Color(it) }
            val brush = if (isRadial) {
                Brush.radialGradient(
                    colors = composeColors,
                    center = Offset(size.width / 2f, size.height / 2f),
                    radius = size.maxDimension * 0.65f
                )
            } else {
                val rad = Math.toRadians(angleDeg.toDouble() - 90.0)
                val dx = cos(rad).toFloat() * size.width * 0.5f
                val dy = sin(rad).toFloat() * size.height * 0.5f
                val cx = size.width / 2f
                val cy = size.height / 2f
                Brush.linearGradient(
                    colors = composeColors,
                    start = Offset(cx - dx, cy - dy),
                    end = Offset(cx + dx, cy + dy)
                )
            }
            drawRect(brush = brush)
        }

        if (!isRadial) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = "Angle",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Slider(
                    value = angleDeg,
                    onValueChange = { angleDeg = it },
                    valueRange = 0f..360f,
                    modifier = Modifier
                        .weight(1f)
                        .height(24.dp)
                )
                Text(
                    text = "${angleDeg.roundToInt()}°",
                    style = MaterialTheme.typography.labelSmall.copy(fontFamily = FontFamily.Monospace),
                    color = MaterialTheme.colorScheme.onSurface
                )
            }
        }

        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            stops.forEach { argb ->
                val hex = ColorFormatUtils.argbToHex(argb)
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.7f))
                        .clickable { onCopyText(hex) }
                        .padding(horizontal = 7.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(12.dp)
                            .clip(CircleShape)
                            .background(Color(argb))
                    )
                    Text(
                        text = hex,
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }
            }
        }
    }
}

/* --------------------------------------------------------------------------
 * 4. Interactive Visual Pixel Ruler & Spacing Visualizer
 * -------------------------------------------------------------------------- */
@Composable
private fun InteractiveVisualRulerCard(
    title: String,
    markdown: String,
    onCopyText: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val selectionKey = "$title|$markdown"
    val initialPx = remember(selectionKey) {
        (DesignerVisualParser.extractPrimaryPixelSize(title, markdown) ?: 48f).coerceIn(4f, 320f)
    }
    val density = LocalDensity.current.density.coerceAtLeast(1f)
    var rulerPx by remember(selectionKey) { mutableFloatStateOf(initialPx) }
    val dpVal = (rulerPx / density).roundToInt()
    val remVal = rulerPx / 16f

    StudioCardFrame(
        label = "Visual Ruler & Spacing Scale",
        trailing = {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                StudioActionChip(text = "${rulerPx.roundToInt()}px", highlighted = true, onClick = {
                    onCopyText("${rulerPx.roundToInt()}px")
                })
                StudioActionChip(text = "${dpVal}dp", onClick = {
                    onCopyText("${dpVal}dp")
                })
            }
        },
        modifier = modifier
    ) {
        val primary = MaterialTheme.colorScheme.primary
        val tickColor = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.55f)

        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(68.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.65f))
                .border(0.75.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f), RoundedCornerShape(10.dp))
        ) {
            // Precision tick marks across top edge (every 8px / major every 40px)
            val stepPx = 8.dp.toPx()
            var x = 0f
            var idx = 0
            while (x <= size.width) {
                val isMajor = idx % 5 == 0
                drawLine(
                    color = tickColor,
                    start = Offset(x, 0f),
                    end = Offset(x, if (isMajor) 14.dp.toPx() else 7.dp.toPx()),
                    strokeWidth = if (isMajor) 1.5f else 1f
                )
                x += stepPx
                idx++
            }

            // Proportional visual spacing bar
            val barWidth = ((rulerPx / 320f) * (size.width - 24.dp.toPx())).coerceIn(6f, size.width - 24.dp.toPx())
            val barTop = 26.dp.toPx()
            val barH = 26.dp.toPx()
            drawRoundRect(
                color = primary.copy(alpha = 0.28f),
                topLeft = Offset(12.dp.toPx(), barTop),
                size = Size(barWidth, barH),
                cornerRadius = CornerRadius(6.dp.toPx(), 6.dp.toPx())
            )
            drawRoundRect(
                color = primary,
                topLeft = Offset(12.dp.toPx(), barTop),
                size = Size(barWidth, barH),
                cornerRadius = CornerRadius(6.dp.toPx(), 6.dp.toPx()),
                style = Stroke(width = 1.6.dp.toPx())
            )
        }

        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Slider(
                value = rulerPx,
                onValueChange = { rulerPx = it },
                valueRange = 4f..320f,
                modifier = Modifier
                    .weight(1f)
                    .height(24.dp)
            )
            Text(
                text = String.format("%.2frem", remVal),
                style = MaterialTheme.typography.labelSmall.copy(fontFamily = FontFamily.Monospace),
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

/* --------------------------------------------------------------------------
 * 5. Interactive Aspect Ratio & Device Frame Blueprint
 * -------------------------------------------------------------------------- */
@Composable
private fun InteractiveFrameRatioVisualizer(
    title: String,
    markdown: String,
    onCopyText: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val spec = remember(title, markdown) {
        DesignerVisualParser.extractDimensions(title, markdown)
            ?: ParsedDimensionSpec(16f, 9f, "ratio")
    }
    var showThirds by remember { mutableStateOf(true) }
    val aspect = (spec.width / spec.height).coerceIn(0.25f, 4.0f)
    val dimLabel = if (spec.unitLabel == "ratio") {
        "${spec.width.toInt()}:${spec.height.toInt()}"
    } else {
        "${spec.width.toInt()} × ${spec.height.toInt()} ${spec.unitLabel}"
    }

    StudioCardFrame(
        label = "Frame · ${title.take(26)}",
        trailing = {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                StudioActionChip(
                    text = if (showThirds) "Thirds On" else "Thirds Off",
                    highlighted = showThirds,
                    onClick = { showThirds = !showThirds }
                )
                StudioActionChip(text = dimLabel, onClick = { onCopyText(dimLabel) })
            }
        },
        modifier = modifier
    ) {
        val primary = MaterialTheme.colorScheme.primary
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(112.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(Color(0xFF0E1420))
        ) {
            val pad = 16.dp.toPx()
            val availW = (size.width - pad * 2).coerceAtLeast(24f)
            val availH = (size.height - pad * 2).coerceAtLeast(24f)
            val frameW: Float
            val frameH: Float
            if (availW / availH > aspect) {
                frameH = availH
                frameW = frameH * aspect
            } else {
                frameW = availW
                frameH = frameW / aspect
            }
            val left = (size.width - frameW) / 2f
            val top = (size.height - frameH) / 2f

            drawRoundRect(
                color = primary.copy(alpha = 0.22f),
                topLeft = Offset(left, top),
                size = Size(frameW, frameH),
                cornerRadius = CornerRadius(6.dp.toPx(), 6.dp.toPx())
            )
            drawRoundRect(
                color = Color(0xFF60A5FA),
                topLeft = Offset(left, top),
                size = Size(frameW, frameH),
                cornerRadius = CornerRadius(6.dp.toPx(), 6.dp.toPx()),
                style = Stroke(width = 1.6.dp.toPx())
            )

            if (showThirds) {
                val guide = Color.White.copy(alpha = 0.3f)
                for (i in 1..2) {
                    val x = left + frameW * (i / 3f)
                    val y = top + frameH * (i / 3f)
                    drawLine(guide, Offset(x, top), Offset(x, top + frameH), 1f, pathEffect = THIRDS_DASH_EFFECT)
                    drawLine(guide, Offset(left, y), Offset(left + frameW, y), 1f, pathEffect = THIRDS_DASH_EFFECT)
                }
            }
        }
    }
}

/* --------------------------------------------------------------------------
 * 6. Interactive Responsive Column Grid Visualizer
 * -------------------------------------------------------------------------- */
@Composable
private fun InteractiveGridVisualizer(
    title: String,
    markdown: String,
    modifier: Modifier = Modifier
) {
    val selectionKey = "$title|$markdown"
    val isSpacingToken = title.contains("--space-", ignoreCase = true) ||
        title.contains("Spacing Scale", ignoreCase = true)

    if (isSpacingToken) {
        val selectedPx = remember(selectionKey) {
            DesignerVisualParser.extractPrimaryPixelSize(title, markdown)?.roundToInt()?.coerceIn(4, 96) ?: 16
        }
        val steps = listOf(4, 8, 12, 16, 24, 32, 48, 64, 96)
        val primary = MaterialTheme.colorScheme.primary

        StudioCardFrame(
            label = "4pt / 8pt Spacing Rhythm · ${selectedPx}px",
            modifier = modifier
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                steps.forEach { step ->
                    val isCurrent = step == selectedPx
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "${step}px",
                            fontSize = 10.sp,
                            fontFamily = FontFamily.Monospace,
                            fontWeight = if (isCurrent) FontWeight.Bold else FontWeight.Normal,
                            color = if (isCurrent) primary else MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.width(34.dp)
                        )
                        Box(
                            modifier = Modifier
                                .fillMaxWidth((step / 96f).coerceIn(0.05f, 1f))
                                .height(if (isCurrent) 11.dp else 7.dp)
                                .clip(RoundedCornerShape(4.dp))
                                .background(
                                    if (isCurrent) primary else primary.copy(alpha = 0.26f)
                                )
                        )
                    }
                }
            }
        }
        return
    }

    val parsed = remember(selectionKey) { DesignerVisualParser.extractGridSpec(title, markdown) }
    var activeCols by remember(selectionKey) { mutableIntStateOf(parsed.columns) }

    StudioCardFrame(
        label = "Grid · ${parsed.canvasWidth}px (${activeCols}c · ${parsed.gutter}g · ${parsed.margin}m)",
        trailing = {
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                listOf(4, 8, 12).forEach { cols ->
                    StudioActionChip(
                        text = "${cols}c",
                        highlighted = activeCols == cols,
                        onClick = { activeCols = cols }
                    )
                }
            }
        },
        modifier = modifier
    ) {
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(84.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.7f))
                .border(0.75.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f), RoundedCornerShape(10.dp))
        ) {
            val scale = size.width / parsed.canvasWidth.toFloat().coerceAtLeast(320f)
            val marginPx = (parsed.margin * scale).coerceIn(4f, size.width * 0.2f)
            val gutterPx = (parsed.gutter * scale).coerceIn(2f, 14f)
            val contentW = (size.width - marginPx * 2f).coerceAtLeast(20f)
            val colW = ((contentW - gutterPx * (activeCols - 1)) / activeCols).coerceAtLeast(3f)

            // Margin shading
            drawRect(Color(0x1E6366F1), Offset.Zero, Size(marginPx, size.height))
            drawRect(Color(0x1E6366F1), Offset(size.width - marginPx, 0f), Size(marginPx, size.height))

            // Figma-style translucent coral columns
            var x = marginPx
            for (i in 0 until activeCols) {
                drawRect(
                    color = Color(0x40F43F5E),
                    topLeft = Offset(x, 0f),
                    size = Size(colW, size.height)
                )
                drawRect(
                    color = Color(0x88F43F5E),
                    topLeft = Offset(x, 0f),
                    size = Size(colW, size.height),
                    style = Stroke(width = 0.8f)
                )
                x += colW + gutterPx
            }
        }
    }
}

/* --------------------------------------------------------------------------
 * 7. Live Modular Typography Specimen
 * -------------------------------------------------------------------------- */
@Composable
private fun LiveTypographySpecimenCard(
    pluginId: String,
    title: String,
    markdown: String,
    modifier: Modifier = Modifier
) {
    val selectionKey = "$title|$markdown"
    val ratio = remember(selectionKey) {
        Regex("1\\.\\d{2,3}").find("$title $markdown")?.value?.toFloatOrNull()?.coerceIn(1.06f, 1.62f)
            ?: 1.25f
    }
    val vibeLabel = remember(selectionKey) {
        Regex("\\*\\*Vibe:\\*\\*\\s*([^\\n]+)").find(markdown)?.groupValues?.getOrNull(1)?.trim()
    }
    val useSerifHeading = remember(selectionKey) {
        pluginId == "font-pairings" && listOf("serif", "editorial", "luxury", "playfair", "merriweather", "fraunces", "lora", "newsreader")
            .any { "$title $markdown".contains(it, ignoreCase = true) }
    }
    val useMonoHeading = remember(selectionKey) {
        pluginId == "font-pairings" && listOf("brutalist", "mono", "jetbrains", "space mono")
            .any { "$title $markdown".contains(it, ignoreCase = true) }
    }
    val headingFamily = when {
        useSerifHeading -> FontFamily.Serif
        useMonoHeading -> FontFamily.Monospace
        else -> FontFamily.SansSerif
    }

    StudioCardFrame(
        label = if (pluginId == "font-pairings") {
            "Font Mood · ${vibeLabel ?: title.take(22)}"
        } else {
            "Modular Type Scale · ${title.take(24)}"
        },
        modifier = modifier
    ) {
        val h1Size = (13f * ratio * ratio).coerceIn(18f, 28f)
        val h2Size = (13f * ratio).coerceIn(15f, 21f)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.65f))
                .padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Text(
                text = if (pluginId == "font-pairings") title else "Design with clarity.",
                fontFamily = headingFamily,
                fontSize = h1Size.sp,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = if (pluginId == "font-pairings") {
                    "${vibeLabel ?: "Curated"} pairing · Heading + Body contrast"
                } else {
                    "Scale ${ratio}× · H1 ${h1Size.roundToInt()}sp / H2 ${h2Size.roundToInt()}sp / Body 13sp"
                },
                fontFamily = headingFamily,
                fontSize = h2Size.sp,
                fontWeight = FontWeight.Medium,
                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.86f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = "Body copy at 13sp demonstrates comfortable reading flow, contrast, and vertical spacing between display titles and interface details.",
                fontSize = 12.sp,
                lineHeight = 17.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

/* --------------------------------------------------------------------------
 * 8. Interactive Shadow & Elevation Stage
 * -------------------------------------------------------------------------- */
@Composable
private fun InteractiveShadowElevationStage(
    title: String,
    markdown: String,
    onCopyText: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val selectionKey = "$title|$markdown"
    val spec = remember(selectionKey) { DesignerVisualParser.extractShadowSpec(title, markdown) }
    var darkStage by remember(selectionKey) {
        mutableStateOf(
            title.contains("Glow", ignoreCase = true) ||
                title.contains("Dark", ignoreCase = true)
        )
    }
    var elevationDp by remember(selectionKey) {
        mutableFloatStateOf(spec.elevationDp.coerceIn(0f, 24f))
    }
    val glowColor = Color(spec.shadowColorArgb)
    val shape = RoundedCornerShape(spec.cornerRadiusDp.dp)
    val stageLabel = when {
        spec.isBrutalist -> "Hard Offset (${spec.offsetX.toInt()}px, ${spec.offsetY.toInt()}px)"
        spec.isInset -> "Inner Inset Shadow"
        else -> "Elevation ${elevationDp.roundToInt()}dp"
    }
    val copyOut = when {
        spec.isBrutalist -> "box-shadow: ${spec.offsetX.toInt()}px ${spec.offsetY.toInt()}px 0px ${DesignerVisualParser.formatHex(spec.shadowColorArgb)};"
        spec.isInset -> "box-shadow: inset 0 2px 6px rgba(15, 23, 42, 0.14);"
        else -> "Modifier.shadow(elevation = ${elevationDp.roundToInt()}.dp, shape = RoundedCornerShape(${spec.cornerRadiusDp.roundToInt()}.dp))"
    }

    StudioCardFrame(
        label = "Live Shadow Stage · ${title.take(26)}",
        trailing = {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                StudioActionChip(
                    text = if (darkStage) "Dark Stage" else "Light Stage",
                    onClick = { darkStage = !darkStage }
                )
                StudioActionChip(
                    text = if (spec.isBrutalist) "Brutalist" else if (spec.isInset) "Inset" else "${elevationDp.roundToInt()}dp",
                    highlighted = true,
                    onClick = { onCopyText(copyOut) }
                )
            }
        },
        modifier = modifier
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(112.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(if (darkStage) Color(0xFF0F172A) else Color(0xFFF1F5F9)),
            contentAlignment = Alignment.Center
        ) {
            if (spec.isBrutalist) {
                // Hard offset solid shadow block + crisp thick-bordered card
                Box {
                    Box(
                        modifier = Modifier
                            .offset(
                                x = spec.offsetX.coerceIn(-12f, 12f).dp,
                                y = spec.offsetY.coerceIn(-12f, 12f).dp
                            )
                            .width(184.dp)
                            .height(60.dp)
                            .clip(shape)
                            .background(glowColor)
                    )
                    Box(
                        modifier = Modifier
                            .width(184.dp)
                            .height(60.dp)
                            .clip(shape)
                            .background(if (darkStage) Color(0xFF1E293B) else Color.White)
                            .border(2.dp, glowColor, shape),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = stageLabel,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (darkStage) Color.White else Color(0xFF0F172A)
                        )
                    }
                }
            } else if (spec.isInset) {
                // Recessed inner-shadow well
                Box(
                    modifier = Modifier
                        .width(190.dp)
                        .height(60.dp)
                        .clip(shape)
                        .background(
                            Brush.verticalGradient(
                                colors = if (darkStage) {
                                    listOf(Color(0xFF090D16), Color(0xFF1A2233))
                                } else {
                                    listOf(Color(0xFFDDE4EE), Color(0xFFF8FAFC))
                                }
                            )
                        )
                        .border(
                            width = 1.5.dp,
                            brush = Brush.verticalGradient(
                                listOf(
                                    Color.Black.copy(alpha = if (darkStage) 0.55f else 0.22f),
                                    Color.White.copy(alpha = if (darkStage) 0.12f else 0.85f)
                                )
                            ),
                            shape = shape
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = stageLabel,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (darkStage) Color(0xFFCBD5E1) else Color(0xFF334155)
                    )
                }
            } else {
                // Multi-elevation soft ambient + spot shadow (or colored glow)
                Box(
                    modifier = Modifier
                        .width(184.dp)
                        .height(60.dp)
                        .shadow(
                            elevation = elevationDp.coerceAtLeast(1f).dp,
                            shape = shape,
                            ambientColor = glowColor,
                            spotColor = glowColor
                        )
                        .clip(shape)
                        .background(if (darkStage) Color(0xFF1E293B) else Color.White)
                        .border(
                            width = 0.75.dp,
                            color = if (darkStage) glowColor.copy(alpha = 0.35f) else Color.Black.copy(alpha = 0.06f),
                            shape = shape
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = stageLabel,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (darkStage) Color.White else Color(0xFF0F172A)
                    )
                }
            }
        }

        if (!spec.isBrutalist && !spec.isInset) {
            Slider(
                value = elevationDp,
                onValueChange = { elevationDp = it },
                valueRange = 1f..24f,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(24.dp)
            )
        }
    }
}

/* --------------------------------------------------------------------------
 * 9. Interactive Glassmorphism & Concentric Border Radius Studio
 * -------------------------------------------------------------------------- */
@Composable
private fun InteractiveGlassAndRadiusStudio(
    title: String,
    markdown: String,
    onCopyText: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val selectionKey = "$title|$markdown"
    val spec = remember(selectionKey) { DesignerVisualParser.extractGlassSpec(title, markdown) }

    if (spec.isConcentric) {
        var outerRadius by remember(selectionKey) { mutableFloatStateOf(spec.outerRadius) }
        var paddingDp by remember(selectionKey) { mutableFloatStateOf(spec.padding) }
        val innerRadius = max(0f, outerRadius - paddingDp)
        val cssOut = "/* Concentric: outer ${outerRadius.roundToInt()}px, pad ${paddingDp.roundToInt()}px -> inner ${innerRadius.roundToInt()}px */\nborder-radius: ${innerRadius.roundToInt()}px;"

        StudioCardFrame(
            label = "Concentric Border Radius Visualizer",
            trailing = {
                StudioActionChip(
                    text = "Copy Inner ${innerRadius.roundToInt()}px",
                    highlighted = true,
                    onClick = { onCopyText(cssOut) }
                )
            },
            modifier = modifier
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(108.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(
                        Brush.linearGradient(
                            listOf(Color(0xFF4F46E5), Color(0xFFEC4899), Color(0xFFF59E0B))
                        )
                    )
                    .padding(10.dp),
                contentAlignment = Alignment.Center
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth(0.88f)
                        .fillMaxHeight()
                        .clip(RoundedCornerShape(outerRadius.dp))
                        .background(Color.White.copy(alpha = 0.24f))
                        .border(1.2.dp, Color.White.copy(alpha = 0.58f), RoundedCornerShape(outerRadius.dp))
                        .padding(paddingDp.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .clip(RoundedCornerShape(innerRadius.dp))
                            .background(Color.White.copy(alpha = 0.34f))
                            .border(1.dp, Color.White.copy(alpha = 0.65f), RoundedCornerShape(innerRadius.dp)),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "Outer ${outerRadius.roundToInt()} − Pad ${paddingDp.roundToInt()} = Inner ${innerRadius.roundToInt()}px",
                            color = Color.White,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Outer ${outerRadius.roundToInt()}px", fontSize = 10.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Slider(
                        value = outerRadius,
                        onValueChange = { outerRadius = it },
                        valueRange = 4f..40f,
                        modifier = Modifier.height(22.dp)
                    )
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text("Padding ${paddingDp.roundToInt()}px", fontSize = 10.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Slider(
                        value = paddingDp,
                        onValueChange = { paddingDp = it },
                        valueRange = 0f..24f,
                        modifier = Modifier.height(22.dp)
                    )
                }
            }
        }
        return
    }

    // Live Glass Recipe Preview — faithfully updates for every preset clicked!
    var liveAlpha by remember(selectionKey) { mutableFloatStateOf(spec.fillAlpha) }
    val isFullPill = spec.radiusPx >= 999f
    var liveRadius by remember(selectionKey) {
        mutableFloatStateOf(if (isFullPill) 40f else spec.radiusPx.coerceIn(4f, 40f))
    }

    val shape = if (isFullPill || liveRadius >= 39.5f) {
        RoundedCornerShape(50)
    } else {
        RoundedCornerShape(liveRadius.dp)
    }
    val baseFillColors = spec.fillColorsArgb.map { argb ->
        val r = (argb shr 16) and 0xFF
        val g = (argb shr 8) and 0xFF
        val b = argb and 0xFF
        Color(r / 255f, g / 255f, b / 255f, liveAlpha.coerceIn(0.08f, 0.96f))
    }
    val borderColor = Color(spec.borderColorArgb)
    val radiusCss = if (isFullPill || liveRadius >= 39.5f) "9999px" else "${liveRadius.roundToInt()}px"
    val c0 = spec.fillColorsArgb.first()
    val cssFill = "rgba(${(c0 shr 16) and 0xFF}, ${(c0 shr 8) and 0xFF}, ${c0 and 0xFF}, ${String.format("%.2f", liveAlpha)})"
    val liveCss = "background: $cssFill;\nbackdrop-filter: blur(${spec.blurPx}px) saturate(${spec.saturationPct}%);\nborder-radius: $radiusCss;"

    StudioCardFrame(
        label = "Live Glass Preview · ${title.take(24)}",
        trailing = {
            StudioActionChip(
                text = "Copy CSS",
                highlighted = true,
                onClick = { onCopyText(liveCss) }
            )
        },
        modifier = modifier
    ) {
        // Colorful backdrop with geometric accent orbs so translucency & tint show clearly
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(114.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(
                    Brush.linearGradient(
                        if (spec.isDarkSurface) {
                            listOf(Color(0xFF1E1B4B), Color(0xFF0F766E), Color(0xFF312E81))
                        } else {
                            listOf(Color(0xFF60A5FA), Color(0xFFC084FC), Color(0xFFF472B6))
                        }
                    )
                ),
            contentAlignment = Alignment.Center
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                drawCircle(
                    color = Color(0x88FDE047),
                    radius = size.height * 0.42f,
                    center = Offset(size.width * 0.2f, size.height * 0.25f)
                )
                drawCircle(
                    color = Color(0x8838BDF8),
                    radius = size.height * 0.48f,
                    center = Offset(size.width * 0.82f, size.height * 0.78f)
                )
            }

            // Actual Glass Card / Pill matching the selected preset
            val cardModifier = if (isFullPill) {
                Modifier
                    .fillMaxWidth(0.84f)
                    .height(50.dp)
            } else if (title.contains("HUD", ignoreCase = true)) {
                Modifier
                    .fillMaxWidth(0.86f)
                    .height(54.dp)
            } else {
                Modifier
                    .fillMaxWidth(0.84f)
                    .height(78.dp)
            }

            Box(
                modifier = cardModifier
                    .clip(shape)
                    .then(
                        if (baseFillColors.size >= 2) {
                            Modifier.background(Brush.linearGradient(baseFillColors))
                        } else {
                            Modifier.background(baseFillColors.first())
                        }
                    )
                    .border(
                        width = 1.25.dp,
                        brush = Brush.verticalGradient(
                            listOf(
                                borderColor.copy(alpha = (borderColor.alpha * 1.15f).coerceIn(0.18f, 0.95f)),
                                borderColor.copy(alpha = (borderColor.alpha * 0.35f).coerceIn(0.08f, 0.55f))
                            )
                        ),
                        shape = shape
                    )
                    .padding(horizontal = 14.dp, vertical = 8.dp),
                contentAlignment = Alignment.Center
            ) {
                val inkColor = if (spec.isDarkSurface) Color.White else Color(0xFF0F172A)
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = title,
                        color = inkColor,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "Blur ${spec.blurPx}px · Sat ${spec.saturationPct}% · Alpha ${(liveAlpha * 100).roundToInt()}%",
                        color = inkColor.copy(alpha = 0.78f),
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace
                    )
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text("Opacity ${(liveAlpha * 100).roundToInt()}%", fontSize = 10.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Slider(
                    value = liveAlpha,
                    onValueChange = { liveAlpha = it },
                    valueRange = 0.12f..0.92f,
                    modifier = Modifier.height(22.dp)
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text("Radius $radiusCss", fontSize = 10.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Slider(
                    value = liveRadius,
                    onValueChange = { liveRadius = it },
                    valueRange = 4f..40f,
                    modifier = Modifier.height(22.dp)
                )
            }
        }
    }
}

/* --------------------------------------------------------------------------
 * 10. Interactive Animated Easing Curve & Motion Playground
 * -------------------------------------------------------------------------- */
@Composable
private fun InteractiveEasingCurvePlayground(
    title: String,
    markdown: String,
    onCopyText: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val selectionKey = "$title|$markdown"
    val curve = remember(selectionKey) {
        DesignerVisualParser.extractCubicBezier("$title\n$markdown")
            ?: ParsedCubicBezier(0.2f, 0f, 0f, 1f, 400)
    }
    var durationMs by remember(selectionKey) { mutableIntStateOf(curve.durationMs) }
    var playTrigger by remember(selectionKey) { mutableIntStateOf(1) }
    val progress = remember { Animatable(0f) }

    LaunchedEffect(selectionKey, playTrigger, curve, durationMs) {
        progress.snapTo(0f)
        progress.animateTo(
            targetValue = 1f,
            animationSpec = tween(
                durationMillis = durationMs,
                easing = CubicBezierEasing(curve.x1, curve.y1, curve.x2, curve.y2)
            )
        )
    }

    val bezierCss = String.format(
        "cubic-bezier(%.2f, %.2f, %.2f, %.2f)",
        curve.x1, curve.y1, curve.x2, curve.y2
    )

    StudioCardFrame(
        label = "Live Easing Curve & Motion",
        trailing = {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                StudioActionChip(
                    text = "${durationMs}ms",
                    onClick = {
                        durationMs = when (durationMs) {
                            250 -> 450
                            450 -> 800
                            else -> 250
                        }
                        playTrigger++
                    }
                )
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(MaterialTheme.colorScheme.primary)
                        .clickable { playTrigger++ }
                        .padding(horizontal = 9.dp, vertical = 4.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.PlayArrow,
                            contentDescription = "Replay animation",
                            tint = MaterialTheme.colorScheme.onPrimary,
                            modifier = Modifier.size(13.dp)
                        )
                        Text(
                            text = "Play",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.onPrimary
                        )
                    }
                }
            }
        },
        modifier = modifier
    ) {
        val primary = MaterialTheme.colorScheme.primary
        val gridLineColor = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.25f)

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            // Mathematical Cubic Bezier Curve Graph
            Canvas(
                modifier = Modifier
                    .size(92.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.7f))
                    .border(0.75.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f), RoundedCornerShape(10.dp))
                    .clickable { playTrigger++ }
            ) {
                val pad = 12.dp.toPx()
                val w = size.width - pad * 2f
                val h = size.height - pad * 2f
                fun pt(nx: Float, ny: Float) = Offset(pad + nx * w, pad + (1f - ny) * h)

                // Diagonal reference line
                drawLine(gridLineColor, pt(0f, 0f), pt(1f, 1f), strokeWidth = 1f)

                // Control handle tangent lines
                val p0 = pt(0f, 0f)
                val p1 = pt(curve.x1, curve.y1.coerceIn(-0.25f, 1.25f))
                val p2 = pt(curve.x2, curve.y2.coerceIn(-0.25f, 1.25f))
                val p3 = pt(1f, 1f)
                drawLine(Color(0x99F59E0B), p0, p1, strokeWidth = 1.2f)
                drawLine(Color(0x99EC4899), p3, p2, strokeWidth = 1.2f)

                // Bezier curve path
                val path = Path().apply {
                    moveTo(p0.x, p0.y)
                    cubicTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y)
                }
                drawPath(path, color = primary, style = Stroke(width = 2.4.dp.toPx(), cap = StrokeCap.Round))

                // Control handle dots
                drawCircle(Color(0xFFF59E0B), radius = 3.2.dp.toPx(), center = p1)
                drawCircle(Color(0xFFEC4899), radius = 3.2.dp.toPx(), center = p2)
            }

            // Live Animated Motion Track
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = bezierCss,
                    style = MaterialTheme.typography.labelSmall.copy(
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Medium
                    ),
                    color = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.clickable { onCopyText(bezierCss) }
                )

                Canvas(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(32.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.7f))
                        .clickable { playTrigger++ }
                ) {
                    val dotR = 11.dp.toPx()
                    val travel = (size.width - dotR * 2f - 8.dp.toPx()).coerceAtLeast(1f)
                    val cx = dotR + 4.dp.toPx() + progress.value.coerceIn(0f, 1f) * travel
                    val cy = size.height / 2f

                    drawLine(
                        color = primary.copy(alpha = 0.25f),
                        start = Offset(dotR + 4.dp.toPx(), cy),
                        end = Offset(size.width - dotR - 4.dp.toPx(), cy),
                        strokeWidth = 3.dp.toPx(),
                        cap = StrokeCap.Round
                    )
                    drawCircle(color = primary, radius = dotR, center = Offset(cx, cy))
                }

                Text(
                    text = "Tap Play or track to feel easing",
                    fontSize = 10.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}

/* --------------------------------------------------------------------------
 * 11. Live Vector SVG Icon Stage
 * -------------------------------------------------------------------------- */
@Composable
private fun LiveSvgIconStage(
    title: String,
    markdown: String,
    onCopyText: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val svgSpec = remember(markdown) { DesignerVisualParser.extractSvgSpec(markdown) } ?: return
    val parsedPaths = remember(svgSpec) {
        svgSpec.paths.mapNotNull { d ->
            try {
                PathParser().parsePathString(d).toPath()
            } catch (_: Exception) {
                null
            }
        }
    }
    if (parsedPaths.isEmpty()) return

    val tintOptions = listOf(
        Color(0xFF3B82F6),
        Color(0xFF10B981),
        Color(0xFFF43F5E),
        Color(0xFF8B5CF6)
    )
    var selectedTintIdx by remember { mutableIntStateOf(0) }
    val accentTint = tintOptions[selectedTintIdx]

    StudioCardFrame(
        label = "Live Vector Icon Preview (16 · 24 · 40dp)",
        trailing = {
            Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                tintOptions.forEachIndexed { idx, col ->
                    Box(
                        modifier = Modifier
                            .size(16.dp)
                            .clip(CircleShape)
                            .background(col)
                            .border(
                                width = if (idx == selectedTintIdx) 2.dp else 0.75.dp,
                                color = Color.White,
                                shape = CircleShape
                            )
                            .clickable { selectedTintIdx = idx }
                    )
                }
            }
        },
        modifier = modifier
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            // Light tile with 16dp, 24dp, 40dp sizes
            Row(
                modifier = Modifier
                    .weight(1f)
                    .height(68.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(Color(0xFFF8FAFC))
                    .border(0.75.dp, Color.Black.copy(alpha = 0.08f), RoundedCornerShape(12.dp)),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceEvenly
            ) {
                SvgPreviewCanvas(parsedPaths, svgSpec.isStroke, svgSpec.strokeWidth, Color(0xFF0F172A), Modifier.size(16.dp))
                SvgPreviewCanvas(parsedPaths, svgSpec.isStroke, svgSpec.strokeWidth, Color(0xFF0F172A), Modifier.size(24.dp))
                SvgPreviewCanvas(parsedPaths, svgSpec.isStroke, svgSpec.strokeWidth, accentTint, Modifier.size(38.dp))
            }

            // Dark tile
            Row(
                modifier = Modifier
                    .weight(1f)
                    .height(68.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(Color(0xFF0F172A))
                    .border(0.75.dp, Color.White.copy(alpha = 0.14f), RoundedCornerShape(12.dp)),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceEvenly
            ) {
                SvgPreviewCanvas(parsedPaths, svgSpec.isStroke, svgSpec.strokeWidth, Color.White, Modifier.size(16.dp))
                SvgPreviewCanvas(parsedPaths, svgSpec.isStroke, svgSpec.strokeWidth, Color.White, Modifier.size(24.dp))
                SvgPreviewCanvas(parsedPaths, svgSpec.isStroke, svgSpec.strokeWidth, accentTint, Modifier.size(38.dp))
            }
        }
    }
}

@Composable
private fun SvgPreviewCanvas(
    paths: List<Path>,
    isStroke: Boolean,
    strokeWidth: Float,
    tint: Color,
    modifier: Modifier = Modifier
) {
    Canvas(modifier = modifier) {
        val sx = size.width / 24f
        val sy = size.height / 24f
        withTransform({ scale(sx, sy, pivot = Offset.Zero) }) {
            for (path in paths) {
                if (isStroke) {
                    drawPath(
                        path = path,
                        color = tint,
                        style = Stroke(
                            width = strokeWidth,
                            cap = StrokeCap.Round,
                            join = StrokeJoin.Round
                        )
                    )
                } else {
                    drawPath(path = path, color = tint)
                }
            }
        }
    }
}
