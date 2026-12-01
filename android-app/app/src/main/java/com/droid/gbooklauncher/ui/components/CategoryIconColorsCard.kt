package com.droid.gbooklauncher.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.ColorLens
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Movie
import androidx.compose.material.icons.rounded.RestartAlt
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material.icons.rounded.TableChart
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.droid.gbooklauncher.ui.theme.SavedIconPalette
import kotlin.random.Random

/**
 * Interactive settings section allowing users to:
 *  - Pick from 6 curated 7-color palettes (Default, Pastel, Nord, Earth, Neon, Mono)
 *  - Generate harmonious 7-color palettes from any seed hex or 1-tap shuffle
 *  - Fine-tune any of the 7 result types with 8 quick swatches or an inline Hex + Hue/Saturation picker
 *  - Save, apply, and delete their own named custom icon palettes
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun CategoryIconColorsCard(
    categoryIconColors: Map<String, String>,
    savedIconPalettes: List<SavedIconPalette> = emptyList(),
    onApplyPaletteColors: (Map<String, String>) -> Unit,
    onSelectCategoryRawColor: (ResultIconCategory, String?) -> Unit,
    onSaveCustomPalette: (name: String, colors: Map<String, String>) -> Unit = { _, _ -> },
    onDeleteCustomPalette: (paletteId: String) -> Unit = {},
    onResetCategoryColors: () -> Unit,
    modifier: Modifier = Modifier
) {
    val isDarkSurface = MaterialTheme.colorScheme.surface.luminance() < 0.5f
    val hasOverrides = categoryIconColors.isNotEmpty()

    var showGenerator by remember { mutableStateOf(false) }
    var showSaveForm by remember { mutableStateOf(false) }
    var seedHexDraft by remember { mutableStateOf("") }
    var selectedStyle by remember { mutableStateOf(IconPaletteStyle.BALANCED) }
    var saveNameDraft by remember { mutableStateOf("") }
    var editingCategory by remember { mutableStateOf<ResultIconCategory?>(null) }

    val rainbowRingBrush = remember {
        Brush.sweepGradient(
            listOf(
                Color(0xFFEF4444),
                Color(0xFFF59E0B),
                Color(0xFF22C55E),
                Color(0xFF3B82F6),
                Color(0xFFA855F7),
                Color(0xFFEC4899),
                Color(0xFFEF4444)
            )
        )
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(MaterialTheme.colorScheme.surfaceContainerHighest.copy(alpha = 0.6f))
            .border(
                width = 1.dp,
                color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f),
                shape = RoundedCornerShape(16.dp)
            )
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        // 1. Header + Quick Actions (Shuffle, Generate, Save Palette, Reset)
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Icon Colors by Type",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.primary
                )
                Text(
                    text = "Choose a palette, generate one, or tap any type's color ring to customize",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            if (hasOverrides) {
                Spacer(modifier = Modifier.width(6.dp))
                TextButton(onClick = {
                    editingCategory = null
                    onResetCategoryColors()
                }) {
                    Icon(
                        imageVector = Icons.Rounded.RestartAlt,
                        contentDescription = null,
                        modifier = Modifier.size(15.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Reset", style = MaterialTheme.typography.labelMedium)
                }
            }
        }

        // Toolbar row: Shuffle, Palette Generator toggle, Save Current Palette toggle
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            FilledTonalButton(
                onClick = {
                    val randomHue = Random.nextFloat() * 360f
                    onApplyPaletteColors(
                        generateIconPalette(
                            seedHex = null,
                            style = selectedStyle,
                            seedHueDegrees = randomHue
                        )
                    )
                },
                shape = RoundedCornerShape(10.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.Shuffle,
                    contentDescription = null,
                    modifier = Modifier.size(15.dp)
                )
                Spacer(modifier = Modifier.width(5.dp))
                Text("Shuffle", style = MaterialTheme.typography.labelMedium)
            }

            OutlinedButton(
                onClick = {
                    showGenerator = !showGenerator
                    if (showGenerator) showSaveForm = false
                },
                shape = RoundedCornerShape(10.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.AutoAwesome,
                    contentDescription = null,
                    modifier = Modifier.size(15.dp)
                )
                Spacer(modifier = Modifier.width(5.dp))
                Text(
                    if (showGenerator) "Hide Generator" else "Generate Palette",
                    style = MaterialTheme.typography.labelMedium
                )
            }

            OutlinedButton(
                onClick = {
                    showSaveForm = !showSaveForm
                    if (showSaveForm) showGenerator = false
                },
                shape = RoundedCornerShape(10.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.Add,
                    contentDescription = null,
                    modifier = Modifier.size(15.dp)
                )
                Spacer(modifier = Modifier.width(5.dp))
                Text("Save Palette", style = MaterialTheme.typography.labelMedium)
            }
        }

        // 2. Collapsible Seed & Harmony Palette Generator
        AnimatedVisibility(visible = showGenerator) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.55f))
                    .border(
                        width = 0.75.dp,
                        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f),
                        shape = RoundedCornerShape(12.dp)
                    )
                    .padding(10.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = "Harmony Generator — pick a style and optional seed hex",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    IconPaletteStyle.entries.forEach { style ->
                        val active = style == selectedStyle
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(
                                    if (active) MaterialTheme.colorScheme.primaryContainer
                                    else MaterialTheme.colorScheme.surfaceContainerHigh
                                )
                                .clickable {
                                    selectedStyle = style
                                    onApplyPaletteColors(
                                        generateIconPalette(
                                            seedHex = seedHexDraft.takeIf { it.isNotBlank() },
                                            style = style,
                                            seedHueDegrees = Random.nextFloat() * 360f
                                        )
                                    )
                                }
                                .padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = style.label,
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal
                                ),
                                color = if (active) {
                                    MaterialTheme.colorScheme.onPrimaryContainer
                                } else {
                                    MaterialTheme.colorScheme.onSurfaceVariant
                                }
                            )
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    val parsedSeed = parseCustomHexArgb(seedHexDraft)
                    if (parsedSeed != null) {
                        Box(
                            modifier = Modifier
                                .size(24.dp)
                                .clip(CircleShape)
                                .background(Color(parsedSeed))
                                .border(1.dp, Color.White.copy(alpha = 0.6f), CircleShape)
                        )
                    }
                    OutlinedTextField(
                        value = seedHexDraft,
                        onValueChange = { raw ->
                            seedHexDraft = raw.filter { it == '#' || it in '0'..'9' || it in 'a'..'f' || it in 'A'..'F' }.take(7)
                        },
                        label = { Text("Seed Hex (optional)", style = MaterialTheme.typography.labelSmall) },
                        placeholder = { Text("#3B82F6", style = MaterialTheme.typography.bodySmall) },
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                    FilledTonalButton(
                        onClick = {
                            onApplyPaletteColors(
                                generateIconPalette(
                                    seedHex = seedHexDraft.takeIf { it.isNotBlank() },
                                    style = selectedStyle,
                                    seedHueDegrees = Random.nextFloat() * 360f
                                )
                            )
                        },
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text("Generate", style = MaterialTheme.typography.labelMedium)
                    }
                }
            }
        }

        // 3. Collapsible Save Custom Palette Form
        AnimatedVisibility(visible = showSaveForm) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.55f))
                    .border(
                        width = 0.75.dp,
                        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f),
                        shape = RoundedCornerShape(12.dp)
                    )
                    .padding(10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(
                    value = saveNameDraft,
                    onValueChange = { saveNameDraft = it.take(24) },
                    label = { Text("Custom Palette Name", style = MaterialTheme.typography.labelSmall) },
                    placeholder = { Text("e.g. Studio Frost", style = MaterialTheme.typography.bodySmall) },
                    singleLine = true,
                    modifier = Modifier.weight(1f)
                )
                FilledTonalButton(
                    onClick = {
                        val trimmed = saveNameDraft.trim()
                        if (trimmed.isNotEmpty()) {
                            // Snapshot all 7 resolved hexes so saved palette stays consistent
                            val snapshot = ResultIconCategory.entries.associate { cat ->
                                val raw = categoryIconColors[cat.name]
                                cat.name to (raw ?: cat.defaultColor.name)
                            }
                            onSaveCustomPalette(trimmed, snapshot)
                            saveNameDraft = ""
                            showSaveForm = false
                        }
                    },
                    enabled = saveNameDraft.trim().isNotEmpty(),
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Text("Save", style = MaterialTheme.typography.labelMedium)
                }
            }
        }

        // 4. Built-In Presets & User-Saved Palettes Strip (with 7-dot preview)
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            BUILT_IN_ICON_PALETTES.forEach { preset ->
                val isSelected = isPaletteMatching(categoryIconColors, preset.colors)
                IconPaletteChip(
                    name = preset.name,
                    colors = preset.colors,
                    isDarkSurface = isDarkSurface,
                    selected = isSelected,
                    onClick = { onApplyPaletteColors(preset.colors) }
                )
            }
            savedIconPalettes.forEach { saved ->
                val isSelected = isPaletteMatching(categoryIconColors, saved.colors)
                IconPaletteChip(
                    name = saved.name,
                    colors = saved.colors,
                    isDarkSurface = isDarkSurface,
                    selected = isSelected,
                    onClick = { onApplyPaletteColors(saved.colors) },
                    onDelete = { onDeleteCustomPalette(saved.id) }
                )
            }
        }

        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.25f))

        // 5. Seven Semantic Result-Type Rows + Inline Custom Color Picker
        ResultIconCategory.entries.forEachIndexed { idx, category ->
            val resolvedTint = category.resolvedTint(categoryIconColors)
            val badgeShape = RoundedCornerShape(8.dp)
            val isEditingThis = editingCategory == category

            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(8.dp))
                            .clickable {
                                editingCategory = if (isEditingThis) null else category
                            }
                            .padding(end = 4.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(30.dp)
                                .clip(badgeShape)
                                .background(resolvedTint.containerColor(isDarkSurface))
                                .border(0.5.dp, resolvedTint.borderColor(isDarkSurface), badgeShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = previewIconForCategory(category),
                                contentDescription = category.label,
                                tint = resolvedTint.foregroundColor(isDarkSurface),
                                modifier = Modifier.size(17.dp)
                            )
                        }

                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = category.label,
                                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium),
                                color = MaterialTheme.colorScheme.onSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = category.examples,
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }

                    Spacer(modifier = Modifier.width(6.dp))

                    Row(
                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        SemanticIconColor.entries.forEach { swatch ->
                            val isSelected = resolvedTint.presetSwatch == swatch
                            val dotColor = swatch.foregroundColor(isDarkSurface)
                            Box(
                                modifier = Modifier
                                    .size(20.dp)
                                    .clip(CircleShape)
                                    .background(dotColor)
                                    .border(
                                        width = if (isSelected) 2.dp else 0.75.dp,
                                        color = if (isSelected) {
                                            Color.White
                                        } else {
                                            Color.Black.copy(alpha = 0.18f)
                                        },
                                        shape = CircleShape
                                    )
                                    .clickable {
                                        val value = if (swatch == category.defaultColor) null else swatch.name
                                        onSelectCategoryRawColor(category, value)
                                    },
                                contentAlignment = Alignment.Center
                            ) {
                                if (isSelected) {
                                    Icon(
                                        imageVector = Icons.Rounded.Check,
                                        contentDescription = "${category.label}: ${swatch.label}",
                                        tint = if (isDarkSurface) Color(0xFF0F172A) else Color.White,
                                        modifier = Modifier.size(12.dp)
                                    )
                                }
                            }
                        }

                        // Custom Hex / HSL Picker trigger button
                        val isCustomActive = resolvedTint.presetSwatch == null
                        Box(
                            modifier = Modifier
                                .size(22.dp)
                                .clip(CircleShape)
                                .background(
                                    if (isCustomActive) resolvedTint.foregroundColor(isDarkSurface)
                                    else MaterialTheme.colorScheme.surfaceContainerHigh
                                )
                                .border(
                                    width = if (isEditingThis || isCustomActive) 2.dp else 1.5.dp,
                                    brush = rainbowRingBrush,
                                    shape = CircleShape
                                )
                                .clickable {
                                    editingCategory = if (isEditingThis) null else category
                                },
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.ColorLens,
                                contentDescription = "Custom color for ${category.label}",
                                tint = if (isCustomActive) {
                                    if (isDarkSurface) Color(0xFF0F172A) else Color.White
                                } else {
                                    MaterialTheme.colorScheme.onSurfaceVariant
                                },
                                modifier = Modifier.size(12.dp)
                            )
                        }
                    }
                }

                // Inline Custom Hex + Hue / Saturation Editor
                AnimatedVisibility(visible = isEditingThis) {
                    CustomCategoryColorEditor(
                        category = category,
                        currentTint = resolvedTint,
                        isDarkSurface = isDarkSurface,
                        onColorChanged = { hex -> onSelectCategoryRawColor(category, hex) },
                        onClose = { editingCategory = null }
                    )
                }
            }

            if (idx < ResultIconCategory.entries.lastIndex) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.16f))
            }
        }
    }
}

@Composable
private fun IconPaletteChip(
    name: String,
    colors: Map<String, String>,
    isDarkSurface: Boolean,
    selected: Boolean,
    onClick: () -> Unit,
    onDelete: (() -> Unit)? = null
) {
    val shape = RoundedCornerShape(10.dp)
    Row(
        modifier = Modifier
            .clip(shape)
            .background(
                if (selected) MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.85f)
                else MaterialTheme.colorScheme.surface.copy(alpha = 0.50f)
            )
            .border(
                width = if (selected) 1.25.dp else 0.75.dp,
                color = if (selected) {
                    MaterialTheme.colorScheme.primary.copy(alpha = 0.65f)
                } else {
                    MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f)
                },
                shape = shape
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 9.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
            ResultIconCategory.entries.forEach { cat ->
                val tint = cat.resolvedTint(colors)
                Box(
                    modifier = Modifier
                        .size(7.dp)
                        .clip(CircleShape)
                        .background(tint.foregroundColor(isDarkSurface))
                )
            }
        }
        Text(
            text = name,
            style = MaterialTheme.typography.labelSmall.copy(
                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium
            ),
            color = if (selected) {
                MaterialTheme.colorScheme.onPrimaryContainer
            } else {
                MaterialTheme.colorScheme.onSurface
            },
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        if (onDelete != null) {
            Icon(
                imageVector = Icons.Rounded.Close,
                contentDescription = "Delete $name",
                tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.75f),
                modifier = Modifier
                    .size(13.dp)
                    .clip(CircleShape)
                    .clickable(onClick = onDelete)
            )
        }
    }
}

@Composable
private fun CustomCategoryColorEditor(
    category: ResultIconCategory,
    currentTint: ResolvedIconTint,
    isDarkSurface: Boolean,
    onColorChanged: (String) -> Unit,
    onClose: () -> Unit
) {
    val initialHsl = remember(category.name, currentTint.hexString) {
        rgbToHsl(parseCustomHexArgb(currentTint.hexString) ?: currentTint.lightTintArgb)
    }
    var hue by remember(category.name, currentTint.hexString) { mutableFloatStateOf(initialHsl[0]) }
    var sat by remember(category.name, currentTint.hexString) { mutableFloatStateOf(initialHsl[1].coerceIn(0.05f, 1f)) }
    var hexDraft by remember(category.name, currentTint.hexString) { mutableStateOf(currentTint.hexString) }

    val hueSpectrumBrush = remember {
        Brush.horizontalGradient(
            listOf(
                Color(0xFFFF3B30),
                Color(0xFFFFCC00),
                Color(0xFF34C759),
                Color(0xFF00C7BE),
                Color(0xFF007AFF),
                Color(0xFFAF52DE),
                Color(0xFFFF2D55),
                Color(0xFFFF3B30)
            )
        )
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.55f))
            .border(
                width = 0.75.dp,
                color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f),
                shape = RoundedCornerShape(10.dp)
            )
            .padding(horizontal = 10.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedTextField(
                value = hexDraft,
                onValueChange = { raw ->
                    val clean = raw.filter { it == '#' || it in '0'..'9' || it in 'a'..'f' || it in 'A'..'F' }.take(7)
                    hexDraft = clean
                    val parsed = parseCustomHexArgb(clean)
                    if (parsed != null) {
                        val nextHsl = rgbToHsl(parsed)
                        hue = nextHsl[0]
                        sat = nextHsl[1]
                        onColorChanged(argbToHex(parsed))
                    }
                },
                label = { Text("Custom Hex", style = MaterialTheme.typography.labelSmall) },
                singleLine = true,
                modifier = Modifier.width(140.dp)
            )

            Box(
                modifier = Modifier
                    .weight(1f)
                    .height(10.dp)
                    .clip(RoundedCornerShape(100))
                    .background(hueSpectrumBrush)
            )

            TextButton(onClick = onClose) {
                Text("Done", style = MaterialTheme.typography.labelMedium)
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(
                text = "Hue ${hue.toInt()}°",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.width(64.dp)
            )
            Slider(
                value = hue,
                onValueChange = { nextHue ->
                    hue = nextHue
                    val hex = argbToHex(hslToArgb(nextHue, sat, 0.52f))
                    hexDraft = hex
                    onColorChanged(hex)
                },
                valueRange = 0f..359f,
                modifier = Modifier.weight(1f)
            )
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(
                text = "Sat ${(sat * 100).toInt()}%",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.width(64.dp)
            )
            Slider(
                value = sat,
                onValueChange = { nextSat ->
                    sat = nextSat
                    val hex = argbToHex(hslToArgb(hue, nextSat, 0.52f))
                    hexDraft = hex
                    onColorChanged(hex)
                },
                valueRange = 0.05f..1f,
                modifier = Modifier.weight(1f)
            )
        }
    }
}

private fun isPaletteMatching(
    current: Map<String, String>,
    candidate: Map<String, String>
): Boolean {
    return ResultIconCategory.entries.all { cat ->
        val a = cat.resolvedTint(current)
        val b = cat.resolvedTint(candidate)
        a.hexString.equals(b.hexString, ignoreCase = true)
    }
}

private fun previewIconForCategory(category: ResultIconCategory): ImageVector = when (category) {
    ResultIconCategory.DOCUMENTS -> Icons.Rounded.Description
    ResultIconCategory.SPREADSHEETS -> Icons.Rounded.TableChart
    ResultIconCategory.MEDIA -> Icons.Rounded.Movie
    ResultIconCategory.IMAGES -> Icons.Rounded.Image
    ResultIconCategory.CODE -> Icons.Rounded.Code
    ResultIconCategory.FOLDERS -> Icons.Rounded.Folder
    ResultIconCategory.SYSTEM -> Icons.Rounded.Settings
}
