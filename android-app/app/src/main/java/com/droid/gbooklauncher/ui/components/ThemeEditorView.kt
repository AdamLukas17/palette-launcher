package com.droid.gbooklauncher.ui.components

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
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.RestartAlt
import androidx.compose.material.icons.rounded.Upload
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.droid.gbooklauncher.ui.theme.AccentColorOption
import com.droid.gbooklauncher.ui.theme.AnimationSpeed
import com.droid.gbooklauncher.ui.theme.CornerStyle
import com.droid.gbooklauncher.ui.theme.LeadingIconStyle
import com.droid.gbooklauncher.ui.theme.PaletteThemeConfig
import com.droid.gbooklauncher.ui.theme.RowDensity
import com.droid.gbooklauncher.ui.theme.SavedIconPalette
import com.droid.gbooklauncher.ui.theme.ThemeColorMode
import com.droid.gbooklauncher.ui.theme.ThemePreset
import kotlin.math.roundToInt

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ThemeEditorView(
    themeConfig: PaletteThemeConfig,
    onApplyPreset: (ThemePreset) -> Unit,
    onUpdateTheme: ((PaletteThemeConfig) -> PaletteThemeConfig) -> Unit,
    onResetDefaults: () -> Unit,
    onExportBackup: () -> Unit = {},
    onImportBackup: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // 1. Curated Theme Presets
        item(key = "theme-presets") {
            SectionCard(
                title = "Theme Presets",
                trailing = {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        FilledTonalButton(
                            onClick = onExportBackup,
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Upload,
                                contentDescription = null,
                                modifier = Modifier.size(15.dp)
                            )
                            Spacer(modifier = Modifier.width(5.dp))
                            Text("Save Backup", style = MaterialTheme.typography.labelMedium)
                        }
                        OutlinedButton(
                            onClick = onImportBackup,
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Text("Import", style = MaterialTheme.typography.labelMedium)
                        }
                        OutlinedButton(
                            onClick = onResetDefaults,
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.RestartAlt,
                                contentDescription = null,
                                modifier = Modifier.size(15.dp)
                            )
                            Spacer(modifier = Modifier.width(5.dp))
                            Text("Reset", style = MaterialTheme.typography.labelMedium)
                        }
                    }
                }
            ) {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    ThemePreset.entries.forEach { preset ->
                        PresetChipCard(
                            preset = preset,
                            selected = themeConfig.preset == preset,
                            onClick = { onApplyPreset(preset) }
                        )
                    }
                }
            }
        }

        // 2. Color Mode & Accent Swatches
        item(key = "theme-colors") {
            SectionCard(title = "Color Mode & Accent") {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    ThemeColorMode.entries.forEach { mode ->
                        ChoicePill(
                            label = mode.label,
                            selected = themeConfig.colorMode == mode,
                            onClick = { onUpdateTheme { it.copy(colorMode = mode) } },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))

                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    AccentColorOption.entries.forEach { option ->
                        AccentSwatchCircle(
                            option = option,
                            selected = themeConfig.accent == option,
                            onClick = { onUpdateTheme { it.copy(accent = option) } }
                        )
                    }
                }
            }
        }

        // 2b. Semantic Icon Colors by Result Type (7 categories + custom palette generator)
        item(key = "theme-icon-colors") {
            CategoryIconColorsCard(
                categoryIconColors = themeConfig.categoryIconColors,
                savedIconPalettes = themeConfig.savedIconPalettes,
                onApplyPaletteColors = { colors ->
                    onUpdateTheme { it.copy(categoryIconColors = colors) }
                },
                onSelectCategoryRawColor = { category, rawValue ->
                    onUpdateTheme { cfg ->
                        val next = cfg.categoryIconColors.toMutableMap()
                        if (rawValue.isNullOrBlank()) {
                            next.remove(category.name)
                        } else {
                            next[category.name] = rawValue
                        }
                        cfg.copy(categoryIconColors = next)
                    }
                },
                onSaveCustomPalette = { name, colors ->
                    onUpdateTheme { cfg ->
                        val newPalette = SavedIconPalette(
                            id = "pal_${System.currentTimeMillis()}",
                            name = name,
                            colors = colors
                        )
                        cfg.copy(savedIconPalettes = cfg.savedIconPalettes + newPalette)
                    }
                },
                onDeleteCustomPalette = { paletteId ->
                    onUpdateTheme { cfg ->
                        cfg.copy(
                            savedIconPalettes = cfg.savedIconPalettes.filterNot { it.id == paletteId }
                        )
                    }
                },
                onResetCategoryColors = {
                    onUpdateTheme { it.copy(categoryIconColors = emptyMap()) }
                }
            )
        }

        // 3. Liquid Glass Surface & Hardware Blur Sliders
        item(key = "theme-glass-sliders") {
            SectionCard(title = "Liquid Glass & Blur") {
                ThemeSliderRow(
                    label = "Glass Opacity",
                    valueText = "${(themeConfig.glassOpacity * 100).roundToInt()}%",
                    value = themeConfig.glassOpacity,
                    valueRange = 0.45f..1.0f,
                    onValueChange = { v -> onUpdateTheme { it.copy(glassOpacity = v) } }
                )

                ThemeSliderRow(
                    label = "Hardware Blur Radius",
                    valueText = "${themeConfig.blurRadius}px",
                    value = themeConfig.blurRadius.toFloat(),
                    valueRange = 0f..120f,
                    onValueChange = { v -> onUpdateTheme { it.copy(blurRadius = v.roundToInt()) } }
                )

                ThemeSliderRow(
                    label = "Backdrop Dim",
                    valueText = "${(themeConfig.backdropDim * 100).roundToInt()}%",
                    value = themeConfig.backdropDim,
                    valueRange = 0f..0.60f,
                    onValueChange = { v -> onUpdateTheme { it.copy(backdropDim = v) } }
                )

                ThemeSliderRow(
                    label = "Specular Border Glow",
                    valueText = "${(themeConfig.borderGlow * 100).roundToInt()}%",
                    value = themeConfig.borderGlow,
                    valueRange = 0f..1.0f,
                    onValueChange = { v -> onUpdateTheme { it.copy(borderGlow = v) } }
                )
            }
        }

        // 4. Geometry, Icon & Density
        item(key = "theme-geometry") {
            SectionCard(title = "Shape, Icon & Density") {
                LabeledChoiceRow(
                    label = "Corner Style",
                    options = CornerStyle.entries.map { it.label to (themeConfig.cornerStyle == it) },
                    onSelect = { idx ->
                        onUpdateTheme { it.copy(cornerStyle = CornerStyle.entries[idx]) }
                    }
                )

                Spacer(modifier = Modifier.height(8.dp))

                LabeledChoiceRow(
                    label = "Leading Icon",
                    options = LeadingIconStyle.entries.map { it.label to (themeConfig.leadingIcon == it) },
                    onSelect = { idx ->
                        onUpdateTheme { it.copy(leadingIcon = LeadingIconStyle.entries[idx]) }
                    }
                )

                Spacer(modifier = Modifier.height(8.dp))

                LabeledChoiceRow(
                    label = "Row Density",
                    options = RowDensity.entries.map { it.label to (themeConfig.rowDensity == it) },
                    onSelect = { idx ->
                        onUpdateTheme { it.copy(rowDensity = RowDensity.entries[idx]) }
                    }
                )
            }
        }

        // 5. Behavior & Motion
        item(key = "theme-behavior") {
            SectionCard(title = "Motion & Behavior") {
                LabeledChoiceRow(
                    label = "Expansion Motion",
                    options = AnimationSpeed.entries.map { it.label to (themeConfig.animationSpeed == it) },
                    onSelect = { idx ->
                        onUpdateTheme { it.copy(animationSpeed = AnimationSpeed.entries[idx]) }
                    }
                )

                Spacer(modifier = Modifier.height(8.dp))

                ToggleRow(
                    title = "Split Preview Pane",
                    subtitle = "Show live image, folder, PDF, and Markdown previews on the right",
                    checked = themeConfig.showPreviewPane,
                    onCheckedChange = { checked ->
                        onUpdateTheme { it.copy(showPreviewPane = checked) }
                    }
                )

                ToggleRow(
                    title = "Footer Shortcut Bar",
                    subtitle = "Show keyboard hints (↵, Ctrl+K, Esc) along the bottom edge",
                    checked = themeConfig.showFooterHints,
                    onCheckedChange = { checked ->
                        onUpdateTheme { it.copy(showFooterHints = checked) }
                    }
                )

                Spacer(modifier = Modifier.height(6.dp))

                OutlinedTextField(
                    value = themeConfig.customPlaceholder,
                    onValueChange = { text ->
                        onUpdateTheme { it.copy(customPlaceholder = text) }
                    },
                    label = {
                        Text(
                            "Search bar placeholder (leave blank for pure Pixel pill)",
                            style = MaterialTheme.typography.labelSmall
                        )
                    },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
    }
}

@Composable
private fun SectionCard(
    title: String,
    trailing: (@Composable () -> Unit)? = null,
    content: @Composable () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(MaterialTheme.colorScheme.surfaceContainerHighest.copy(alpha = 0.55f))
            .border(
                width = 1.dp,
                color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.32f),
                shape = RoundedCornerShape(16.dp)
            )
            .padding(horizontal = 14.dp, vertical = 12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                color = MaterialTheme.colorScheme.primary
            )
            trailing?.invoke()
        }
        Spacer(modifier = Modifier.height(10.dp))
        content()
    }
}

@Composable
private fun PresetChipCard(
    preset: ThemePreset,
    selected: Boolean,
    onClick: () -> Unit
) {
    val borderColor = if (selected) {
        MaterialTheme.colorScheme.primary
    } else {
        MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f)
    }
    val bgColor = if (selected) {
        MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f)
    } else {
        MaterialTheme.colorScheme.surfaceContainer.copy(alpha = 0.65f)
    }

    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(12.dp))
            .background(bgColor)
            .border(width = if (selected) 1.5.dp else 1.dp, color = borderColor, shape = RoundedCornerShape(12.dp))
            .clickable { onClick() }
            .padding(horizontal = 10.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Box(
            modifier = Modifier
                .size(22.dp)
                .clip(CircleShape)
                .background(
                    Brush.linearGradient(
                        listOf(
                            Color(preset.previewBgArgb.toInt()),
                            Color(preset.previewAccentArgb.toInt())
                        )
                    )
                )
                .border(1.dp, Color.White.copy(alpha = 0.45f), CircleShape),
            contentAlignment = Alignment.Center
        ) {
            if (selected) {
                Icon(
                    imageVector = Icons.Rounded.Check,
                    contentDescription = null,
                    tint = Color.White,
                    modifier = Modifier.size(13.dp)
                )
            }
        }
        Column {
            Text(
                text = preset.displayName,
                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = preset.tagline,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
private fun AccentSwatchCircle(
    option: AccentColorOption,
    selected: Boolean,
    onClick: () -> Unit
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier
            .clip(RoundedCornerShape(10.dp))
            .clickable { onClick() }
            .padding(horizontal = 4.dp, vertical = 2.dp)
    ) {
        val swatchBrush = if (option.swatchArgb == null) {
            Brush.sweepGradient(
                listOf(
                    Color(0xFF4285F4),
                    Color(0xFF34A853),
                    Color(0xFFFBBC05),
                    Color(0xFFEA4335),
                    Color(0xFF4285F4)
                )
            )
        } else {
            val c = Color(option.swatchArgb.toInt())
            Brush.linearGradient(listOf(c, c))
        }

        Box(
            modifier = Modifier
                .size(30.dp)
                .clip(CircleShape)
                .background(swatchBrush)
                .border(
                    width = if (selected) 2.5.dp else 1.dp,
                    color = if (selected) MaterialTheme.colorScheme.onSurface else Color.White.copy(alpha = 0.35f),
                    shape = CircleShape
                ),
            contentAlignment = Alignment.Center
        ) {
            if (selected) {
                Icon(
                    imageVector = Icons.Rounded.Check,
                    contentDescription = null,
                    tint = Color.White,
                    modifier = Modifier.size(16.dp)
                )
            } else if (option == AccentColorOption.DYNAMIC) {
                Icon(
                    imageVector = Icons.Rounded.AutoAwesome,
                    contentDescription = null,
                    tint = Color.White,
                    modifier = Modifier.size(14.dp)
                )
            }
        }
        Spacer(modifier = Modifier.height(3.dp))
        Text(
            text = option.label,
            style = MaterialTheme.typography.labelSmall,
            color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

@Composable
private fun LabeledChoiceRow(
    label: String,
    options: List<Pair<String, Boolean>>,
    onSelect: (Int) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Row(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            options.forEachIndexed { index, (text, isSelected) ->
                ChoicePill(
                    label = text,
                    selected = isSelected,
                    onClick = { onSelect(index) },
                    modifier = Modifier.weight(1f)
                )
            }
        }
    }
}

@Composable
private fun ChoicePill(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val bg = if (selected) {
        MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.85f)
    } else {
        MaterialTheme.colorScheme.surfaceContainer.copy(alpha = 0.6f)
    }
    val fg = if (selected) {
        MaterialTheme.colorScheme.onPrimaryContainer
    } else {
        MaterialTheme.colorScheme.onSurfaceVariant
    }

    Box(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .background(bg)
            .border(
                width = 1.dp,
                color = if (selected) MaterialTheme.colorScheme.primary.copy(alpha = 0.5f)
                else MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.25f),
                shape = RoundedCornerShape(10.dp)
            )
            .clickable { onClick() }
            .padding(horizontal = 10.dp, vertical = 7.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = fg,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun ThemeSliderRow(
    label: String,
    valueText: String,
    value: Float,
    valueRange: ClosedFloatingPointRange<Float>,
    onValueChange: (Float) -> Unit
) {
    Column(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = valueText,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.primary
            )
        }
        Slider(
            value = value,
            onValueChange = onValueChange,
            valueRange = valueRange,
            modifier = Modifier.fillMaxWidth()
        )
    }
}

@Composable
private fun ToggleRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        Spacer(modifier = Modifier.width(12.dp))
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange
        )
    }
}
