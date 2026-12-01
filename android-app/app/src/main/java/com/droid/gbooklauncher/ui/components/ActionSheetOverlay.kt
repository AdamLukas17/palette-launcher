package com.droid.gbooklauncher.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Keyboard
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.droid.gbooklauncher.model.ActionTarget
import com.droid.gbooklauncher.model.PaletteAction
import com.droid.gbooklauncher.plugin.LoadedPlugin

@Composable
fun ActionSheetOverlay(
    itemTitle: String,
    actions: List<PaletteAction>,
    selectedIndex: Int,
    onActionClicked: (PaletteAction) -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier
) {
    val sheetShape = RoundedCornerShape(18.dp)
    val scrollState = rememberScrollState()
    val specularBrush = Brush.verticalGradient(
        colors = listOf(
            Color.White.copy(alpha = 0.35f),
            MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.30f)
        )
    )

    Surface(
        modifier = modifier
            .widthIn(min = 290.dp, max = 380.dp)
            .clip(sheetShape)
            .border(1.dp, specularBrush, sheetShape),
        color = MaterialTheme.colorScheme.surfaceContainerHighest.copy(alpha = 0.96f),
        tonalElevation = 8.dp,
        shadowElevation = 16.dp,
        shape = sheetShape
    ) {
        Column(modifier = Modifier.padding(vertical = 8.dp)) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = itemTitle,
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = "Esc",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .background(MaterialTheme.colorScheme.surfaceContainerHigh)
                        .clickable { onDismiss() }
                        .padding(horizontal = 6.dp, vertical = 2.dp)
                )
            }

            HorizontalDivider(
                modifier = Modifier.padding(vertical = 4.dp),
                color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f)
            )

            Column(
                modifier = Modifier
                    .heightIn(max = 310.dp)
                    .verticalScroll(scrollState)
            ) {
                actions.forEachIndexed { idx, action ->
                    // Subtle separator before appended extension-level controls when inside PluginMode
                    if (idx > 0 &&
                        action.target is ActionTarget.ToggleFavoritePlugin &&
                        actions[idx - 1].target !is ActionTarget.EnterPlugin
                    ) {
                        HorizontalDivider(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp),
                            color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.30f)
                        )
                    }

                    val isSelected = idx == selectedIndex
                    val rowBg = if (isSelected) {
                        MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.78f)
                    } else {
                        Color.Transparent
                    }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 8.dp, vertical = 2.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(rowBg)
                            .clickable { onActionClicked(action) }
                            .padding(horizontal = 10.dp, vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = action.title,
                            style = MaterialTheme.typography.bodyMedium,
                            color = if (isSelected) {
                                MaterialTheme.colorScheme.onSecondaryContainer
                            } else {
                                MaterialTheme.colorScheme.onSurface
                            },
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        if (!action.shortcut.isNullOrBlank()) {
                            Spacer(modifier = Modifier.width(10.dp))
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.55f))
                                    .padding(horizontal = 6.dp, vertical = 2.dp)
                            ) {
                                Text(
                                    text = action.shortcut,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

/**
 * Inline Liquid Glass modal for assigning a custom Quick Key (`Alt+A–Z`) and/or short
 * keyword alias (`<alias>␣`) directly from `Ctrl+K` or `Ctrl+H` without leaving Palette.
 */
@Composable
fun QuickKeyEditorDialog(
    plugin: LoadedPlugin,
    allPlugins: List<LoadedPlugin>,
    currentQuickKey: String?,
    currentAlias: String?,
    favoriteSlot: Int?,
    customQuickKeys: Map<String, String>,
    customAliases: Map<String, String>,
    onSave: (letter: String?, alias: String?) -> Unit,
    onClear: () -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier
) {
    var quickKeyDraft by remember(plugin.manifest.id, currentQuickKey) {
        mutableStateOf(currentQuickKey.orEmpty())
    }
    var aliasDraft by remember(plugin.manifest.id, currentAlias) {
        mutableStateOf(currentAlias.orEmpty())
    }
    val keyFocusRequester = remember { FocusRequester() }

    LaunchedEffect(plugin.manifest.id) {
        try {
            keyFocusRequester.requestFocus()
        } catch (_: Exception) {
            // Safe fallback
        }
    }

    val normalizedKey = quickKeyDraft.trim().uppercase().take(1).takeIf { it.isNotEmpty() }
    val normalizedAlias = aliasDraft.trim().lowercase().takeIf { it.isNotEmpty() }

    val conflictingKeyPlugin = remember(normalizedKey, customQuickKeys, allPlugins, plugin.manifest.id) {
        if (normalizedKey == null) null
        else {
            val conflictId = customQuickKeys.entries
                .firstOrNull { (id, letter) -> id != plugin.manifest.id && letter.equals(normalizedKey, ignoreCase = true) }
                ?.key
            conflictId?.let { id -> allPlugins.firstOrNull { it.manifest.id == id }?.manifest?.name ?: id }
        }
    }

    val conflictingAliasPlugin = remember(normalizedAlias, customAliases, allPlugins, plugin.manifest.id) {
        if (normalizedAlias == null) null
        else {
            allPlugins.firstOrNull { other ->
                other.manifest.id != plugin.manifest.id && (
                    other.manifest.keyword.equals(normalizedAlias, ignoreCase = true) ||
                        customAliases[other.manifest.id].equals(normalizedAlias, ignoreCase = true)
                    )
            }?.manifest?.name
        }
    }

    val commitSave = {
        onSave(normalizedKey, normalizedAlias)
    }

    val dialogShape = RoundedCornerShape(20.dp)
    val specularBrush = Brush.verticalGradient(
        colors = listOf(
            Color.White.copy(alpha = 0.38f),
            MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.30f)
        )
    )

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(Color.Black.copy(alpha = 0.34f))
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onDismiss
            )
            .onPreviewKeyEvent { keyEvent ->
                if (keyEvent.type == KeyEventType.KeyDown && keyEvent.key == Key.Escape) {
                    onDismiss()
                    true
                } else {
                    false
                }
            },
        contentAlignment = Alignment.Center
    ) {
        Surface(
            modifier = Modifier
                .widthIn(min = 340.dp, max = 440.dp)
                .padding(horizontal = 20.dp)
                .clip(dialogShape)
                .border(1.dp, specularBrush, dialogShape)
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    onClick = {}
                ),
            color = MaterialTheme.colorScheme.surfaceContainerHighest.copy(alpha = 0.98f),
            tonalElevation = 10.dp,
            shadowElevation = 20.dp,
            shape = dialogShape
        ) {
            Column(
                modifier = Modifier.padding(horizontal = 18.dp, vertical = 16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Keyboard,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(18.dp)
                        )
                        Column {
                            Text(
                                text = "Quick Key & Alias",
                                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = plugin.manifest.name,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        if (favoriteSlot != null) {
                            Text(
                                text = "★ Alt+$favoriteSlot",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onPrimaryContainer,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(MaterialTheme.colorScheme.primaryContainer)
                                    .padding(horizontal = 6.dp, vertical = 3.dp)
                            )
                        }
                        Text(
                            text = "${plugin.manifest.keyword} ",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(MaterialTheme.colorScheme.surfaceContainerHigh)
                                .padding(horizontal = 6.dp, vertical = 3.dp)
                        )
                    }
                }

                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedTextField(
                        value = quickKeyDraft,
                        onValueChange = { raw ->
                            quickKeyDraft = raw.filter { it.isLetter() }.takeLast(1).uppercase()
                        },
                        label = { Text("Quick Key (Alt+)", style = MaterialTheme.typography.labelSmall) },
                        placeholder = { Text("A–Z", style = MaterialTheme.typography.bodySmall) },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                        keyboardActions = KeyboardActions(onDone = { commitSave() }),
                        modifier = Modifier
                            .width(136.dp)
                            .focusRequester(keyFocusRequester)
                    )
                    OutlinedTextField(
                        value = aliasDraft,
                        onValueChange = { raw ->
                            aliasDraft = raw.lowercase().filter { it in 'a'..'z' || it in '0'..'9' || it == '-' || it == '_' }.take(12)
                        },
                        label = { Text("Short Alias (+Space)", style = MaterialTheme.typography.labelSmall) },
                        placeholder = { Text("e.g. ${plugin.manifest.keyword.take(2)}", style = MaterialTheme.typography.bodySmall) },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                        keyboardActions = KeyboardActions(onDone = { commitSave() }),
                        modifier = Modifier.weight(1f)
                    )
                }

                if (conflictingKeyPlugin != null) {
                    Text(
                        text = "Alt+$normalizedKey is currently bound to $conflictingKeyPlugin — saving will reassign it.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.tertiary
                    )
                }
                if (conflictingAliasPlugin != null) {
                    Text(
                        text = "Alias '$normalizedAlias' is already used by $conflictingAliasPlugin — saving will reassign it.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.tertiary
                    )
                }

                Text(
                    text = "Tip: Press Alt+${normalizedKey ?: "X"} anytime Palette is open to jump straight into ${plugin.manifest.name}.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    val hasAny = !currentQuickKey.isNullOrBlank() ||
                        !currentAlias.isNullOrBlank() ||
                        quickKeyDraft.isNotBlank() ||
                        aliasDraft.isNotBlank()
                    TextButton(
                        onClick = onClear,
                        enabled = hasAny
                    ) {
                        Text("Clear")
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = onDismiss,
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Text("Cancel")
                        }
                        FilledTonalButton(
                            onClick = commitSave,
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Text("Save")
                        }
                    }
                }
            }
        }
    }
}
