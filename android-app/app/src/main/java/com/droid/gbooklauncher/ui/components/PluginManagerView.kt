package com.droid.gbooklauncher.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Extension
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.Keyboard
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material.icons.rounded.StarOutline
import androidx.compose.material.icons.rounded.Storage
import androidx.compose.material.icons.rounded.Upload
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.droid.gbooklauncher.plugin.LoadedPlugin
import com.droid.gbooklauncher.security.PrivacySettings
import com.droid.gbooklauncher.ui.theme.SavedIconPalette

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun PluginManagerView(
    plugins: List<LoadedPlugin>,
    favoritePluginIds: Set<String> = emptySet(),
    customQuickKeys: Map<String, String> = emptyMap(),
    customAliases: Map<String, String> = emptyMap(),
    folderLabel: String,
    initialFilter: String = "",
    hasAllFilesAccess: Boolean,
    privacySettings: PrivacySettings = PrivacySettings(),
    categoryIconColors: Map<String, String> = emptyMap(),
    savedIconPalettes: List<SavedIconPalette> = emptyList(),
    onApplyIconPaletteColors: (Map<String, String>) -> Unit = {},
    onSelectCategoryIconRawColor: (ResultIconCategory, String?) -> Unit = { _, _ -> },
    onSaveCustomIconPalette: (name: String, colors: Map<String, String>) -> Unit = { _, _ -> },
    onDeleteCustomIconPalette: (paletteId: String) -> Unit = {},
    onResetCategoryIconColors: () -> Unit = {},
    getPreferences: (String) -> Map<String, String>,
    onSavePreference: (pluginId: String, key: String, value: String) -> Unit,
    onOpenPlugin: (LoadedPlugin) -> Unit,
    onToggleFavorite: (pluginId: String) -> Unit = {},
    onSetQuickKey: (pluginId: String, letter: String?) -> Unit = { _, _ -> },
    onSetAlias: (pluginId: String, alias: String?) -> Unit = { _, _ -> },
    onSelectFolder: () -> Unit,
    onReloadPlugins: () -> Unit,
    onManageFileAccess: () -> Unit,
    onOpenKeyboardSettings: () -> Unit,
    onOpenAppInfo: () -> Unit,
    onOpenThemeEditor: () -> Unit = {},
    onUpdatePrivacy: ((PrivacySettings) -> PrivacySettings) -> Unit = {},
    onExportBackup: () -> Unit = {},
    onImportBackup: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    var pluginFilter by remember(initialFilter) { mutableStateOf(initialFilter) }
    val managerListState = rememberLazyListState()

    LaunchedEffect(initialFilter) {
        if (initialFilter.isNotBlank()) {
            managerListState.scrollToItem(5)
        }
    }
    val favoriteSlotById = remember(plugins, favoritePluginIds) {
        plugins
            .filter { it.manifest.id in favoritePluginIds }
            .sortedBy { it.manifest.name.lowercase() }
            .take(9)
            .mapIndexed { idx, p -> p.manifest.id to (idx + 1) }
            .toMap()
    }
    val filteredPlugins = remember(plugins, pluginFilter, favoritePluginIds, customAliases, customQuickKeys) {
        val q = pluginFilter.trim().lowercase()
        val matching = if (q.isEmpty()) plugins
        else plugins.filter {
            it.manifest.name.lowercase().contains(q) ||
                it.manifest.keyword.lowercase().contains(q) ||
                (customAliases[it.manifest.id]?.lowercase()?.contains(q) == true) ||
                (customQuickKeys[it.manifest.id]?.lowercase()?.contains(q) == true) ||
                it.manifest.description.lowercase().contains(q)
        }
        matching.sortedWith(
            compareByDescending<LoadedPlugin> { it.manifest.id in favoritePluginIds }
                .thenBy { it.manifest.name.lowercase() }
        )
    }
    val favoritePlugins = remember(filteredPlugins, favoritePluginIds) {
        filteredPlugins.filter { it.manifest.id in favoritePluginIds }
    }
    val otherPlugins = remember(filteredPlugins, favoritePluginIds) {
        filteredPlugins.filter { it.manifest.id !in favoritePluginIds }
    }

    LazyColumn(
        state = managerListState,
        modifier = modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        // 1. Palette Quick Settings Card (File Access, Keyboard Shortcut, App Info)
        item(key = "palette-system-settings") {
            Column(
                modifier = Modifier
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
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Palette Settings",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.primary
                        )
                        Text(
                            text = if (hasAllFilesAccess) {
                                "Local file & folder indexing: Active (auto-synced)"
                            } else {
                                "Local file & folder indexing: Permission required"
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                    FilledTonalButton(
                        onClick = onManageFileAccess,
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Storage,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (hasAllFilesAccess) "File Access" else "Enable Files",
                            style = MaterialTheme.typography.labelMedium
                        )
                    }
                }

                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    FilledTonalButton(
                        onClick = onOpenThemeEditor,
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Palette,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Theme & Appearance", style = MaterialTheme.typography.labelMedium)
                    }

                    OutlinedButton(
                        onClick = onOpenKeyboardSettings,
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Keyboard,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Bind Shortcut (Action + Caps Lock)", style = MaterialTheme.typography.labelMedium)
                    }

                    OutlinedButton(
                        onClick = onOpenAppInfo,
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Settings,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Android App Info", style = MaterialTheme.typography.labelMedium)
                    }
                }
            }
        }

        // 1b. Icon Colors by Result Type (7 semantic categories + custom palette generator)
        item(key = "palette-icon-colors") {
            CategoryIconColorsCard(
                categoryIconColors = categoryIconColors,
                savedIconPalettes = savedIconPalettes,
                onApplyPaletteColors = onApplyIconPaletteColors,
                onSelectCategoryRawColor = onSelectCategoryIconRawColor,
                onSaveCustomPalette = onSaveCustomIconPalette,
                onDeleteCustomPalette = onDeleteCustomIconPalette,
                onResetCategoryColors = onResetCategoryIconColors
            )
        }

        // 1c. Portable Backup & Migration Card (Move theme, settings & data to a new computer)
        item(key = "palette-backup-migration") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(MaterialTheme.colorScheme.surfaceContainerHighest.copy(alpha = 0.6f))
                    .border(
                        width = 1.dp,
                        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f),
                        shape = RoundedCornerShape(16.dp)
                    )
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = "Backup & Migration",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.primary
                )
                Text(
                    text = "Export your theme, privacy settings, notes, bookmarks, snippets, habits & workspaces to a portable .palette.json file (API keys & clipboard history are excluded).",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    FilledTonalButton(
                        onClick = onExportBackup,
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Upload,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Save Backup File", style = MaterialTheme.typography.labelMedium)
                    }
                    OutlinedButton(
                        onClick = onImportBackup,
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Download,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Restore Backup", style = MaterialTheme.typography.labelMedium)
                    }
                }
            }
        }

        // 1c. Privacy & Security Guardrails Card
        item(key = "palette-privacy-guardrails") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(MaterialTheme.colorScheme.surfaceContainerHighest.copy(alpha = 0.6f))
                    .border(
                        width = 1.dp,
                        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f),
                        shape = RoundedCornerShape(16.dp)
                    )
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Lock,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(16.dp)
                    )
                    Text(
                        text = "Privacy & Security (AES-256 Keystore Active)",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.primary
                    )
                }

                PrivacyToggleItem(
                    title = "Offline Privacy Mode",
                    subtitle = "Block all outbound network calls from extensions",
                    checked = privacySettings.offlinePrivacyMode,
                    onCheckedChange = { v -> onUpdatePrivacy { it.copy(offlinePrivacyMode = v) } }
                )
                PrivacyToggleItem(
                    title = "Hide Sensitive File Previews",
                    subtitle = "Skip inline text preview for .env, keys, tokens & credentials",
                    checked = privacySettings.skipSensitiveFilePreviews,
                    onCheckedChange = { v -> onUpdatePrivacy { it.copy(skipSensitiveFilePreviews = v) } }
                )
                PrivacyToggleItem(
                    title = "Block Screen Capture (FLAG_SECURE)",
                    subtitle = "Prevent screenshots & screen-sharing across all Palette views",
                    checked = privacySettings.blockScreenCapture,
                    onCheckedChange = { v -> onUpdatePrivacy { it.copy(blockScreenCapture = v) } }
                )
                PrivacyToggleItem(
                    title = "Enforce HTTPS-Only for Plugins",
                    subtitle = "Block cleartext HTTP and local/private LAN SSRF requests",
                    checked = privacySettings.enforceHttpsOnly,
                    onCheckedChange = { v -> onUpdatePrivacy { it.copy(enforceHttpsOnly = v) } }
                )
            }
        }

        // 2. Extensions Directory Bar
        item(key = "extensions-dir-header") {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(MaterialTheme.colorScheme.surfaceContainerHighest.copy(alpha = 0.6f))
                    .border(
                        width = 1.dp,
                        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f),
                        shape = RoundedCornerShape(16.dp)
                    )
                    .padding(horizontal = 14.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Extensions Directory",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Text(
                        text = folderLabel.ifBlank { "Internal app extensions/" },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Spacer(modifier = Modifier.width(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(
                        onClick = onReloadPlugins,
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Refresh,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Reload", style = MaterialTheme.typography.labelMedium)
                    }
                    FilledTonalButton(
                        onClick = onSelectFolder,
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.FolderOpen,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Select Folder", style = MaterialTheme.typography.labelMedium)
                    }
                }
            }
        }

        // 3. Installed QuickJS Plugins Filter + Quick Keys Hint
        item(key = "plugin-filter-bar") {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = "Quick Keys: Press Alt+1–9 for your top 9 ★ favorites, or tap the keyboard icon on any extension to assign Alt+A–Z or a short alias.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(horizontal = 4.dp)
                )
                OutlinedTextField(
                    value = pluginFilter,
                    onValueChange = { pluginFilter = it },
                    label = {
                        Text(
                            "Filter ${plugins.size} installed extensions by name, keyword, or alias…",
                            style = MaterialTheme.typography.labelSmall
                        )
                    },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        if (filteredPlugins.isEmpty()) {
            item(key = "no-plugins") {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = if (plugins.isEmpty()) {
                            "No QuickJS plugins found in the active extensions directory."
                        } else {
                            "No extensions match \"$pluginFilter\"."
                        },
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        } else {
            if (favoritePlugins.isNotEmpty()) {
                item(key = "section-favorites") {
                    Text(
                        text = "★ Favorites (${favoritePlugins.size})",
                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                        color = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.padding(start = 4.dp, top = 4.dp)
                    )
                }
                items(favoritePlugins, key = { "fav-${it.manifest.id}" }) { plugin ->
                    PluginCard(
                        plugin = plugin,
                        isFavorite = true,
                        favoriteSlot = favoriteSlotById[plugin.manifest.id],
                        customQuickKey = customQuickKeys[plugin.manifest.id],
                        customAlias = customAliases[plugin.manifest.id],
                        initialPrefs = remember(plugin.manifest.id) { getPreferences(plugin.manifest.id) },
                        onSavePreference = { key, value ->
                            onSavePreference(plugin.manifest.id, key, value)
                        },
                        onToggleFavorite = { onToggleFavorite(plugin.manifest.id) },
                        onSetQuickKey = { letter -> onSetQuickKey(plugin.manifest.id, letter) },
                        onSetAlias = { alias -> onSetAlias(plugin.manifest.id, alias) },
                        onOpenPlugin = { onOpenPlugin(plugin) }
                    )
                }
                if (otherPlugins.isNotEmpty()) {
                    item(key = "section-all-extensions") {
                        Text(
                            text = "All Extensions (${otherPlugins.size})",
                            style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(start = 4.dp, top = 6.dp)
                        )
                    }
                }
            }
            items(otherPlugins, key = { it.manifest.id }) { plugin ->
                PluginCard(
                    plugin = plugin,
                    isFavorite = false,
                    favoriteSlot = null,
                    customQuickKey = customQuickKeys[plugin.manifest.id],
                    customAlias = customAliases[plugin.manifest.id],
                    initialPrefs = remember(plugin.manifest.id) { getPreferences(plugin.manifest.id) },
                    onSavePreference = { key, value ->
                        onSavePreference(plugin.manifest.id, key, value)
                    },
                    onToggleFavorite = { onToggleFavorite(plugin.manifest.id) },
                    onSetQuickKey = { letter -> onSetQuickKey(plugin.manifest.id, letter) },
                    onSetAlias = { alias -> onSetAlias(plugin.manifest.id, alias) },
                    onOpenPlugin = { onOpenPlugin(plugin) }
                )
            }
        }
    }
}

@Composable
private fun PrivacyToggleItem(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 2.dp),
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
        Spacer(modifier = Modifier.width(10.dp))
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun PluginCard(
    plugin: LoadedPlugin,
    isFavorite: Boolean,
    favoriteSlot: Int?,
    customQuickKey: String?,
    customAlias: String?,
    initialPrefs: Map<String, String>,
    onSavePreference: (key: String, value: String) -> Unit,
    onToggleFavorite: () -> Unit,
    onSetQuickKey: (String?) -> Unit,
    onSetAlias: (String?) -> Unit,
    onOpenPlugin: () -> Unit
) {
    var showShortcutEditor by remember(plugin.manifest.id) { mutableStateOf(false) }
    var quickKeyDraft by remember(plugin.manifest.id, customQuickKey) {
        mutableStateOf(customQuickKey.orEmpty())
    }
    var aliasDraft by remember(plugin.manifest.id, customAlias) {
        mutableStateOf(customAlias.orEmpty())
    }
    val hasCustomShortcut = !customQuickKey.isNullOrBlank() || !customAlias.isNullOrBlank()

    val cardBorderColor = if (isFavorite) {
        MaterialTheme.colorScheme.primary.copy(alpha = 0.55f)
    } else {
        MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.3f)
    }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(
                if (isFavorite) MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.22f)
                else MaterialTheme.colorScheme.surfaceContainer.copy(alpha = 0.65f)
            )
            .border(
                width = 1.dp,
                color = cardBorderColor,
                shape = RoundedCornerShape(16.dp)
            )
            .padding(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.weight(1f)
            ) {
                Icon(
                    imageVector = Icons.Rounded.Extension,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.size(20.dp)
                )
                Spacer(modifier = Modifier.width(10.dp))
                Column {
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Text(
                            text = plugin.manifest.name,
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = "${plugin.manifest.keyword} ",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onPrimaryContainer,
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.8f))
                                .padding(horizontal = 6.dp, vertical = 2.dp)
                        )
                        if (favoriteSlot != null) {
                            Text(
                                text = "Alt+$favoriteSlot",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = MaterialTheme.colorScheme.onTertiaryContainer,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(MaterialTheme.colorScheme.tertiaryContainer.copy(alpha = 0.85f))
                                    .padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                        if (!customQuickKey.isNullOrBlank()) {
                            Text(
                                text = "Alt+$customQuickKey",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = MaterialTheme.colorScheme.onPrimary,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(MaterialTheme.colorScheme.primary)
                                    .padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                        if (!customAlias.isNullOrBlank()) {
                            Text(
                                text = "alias: $customAlias ",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = MaterialTheme.colorScheme.primary,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(MaterialTheme.colorScheme.primary.copy(alpha = 0.14f))
                                    .padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }
                    Text(
                        text = plugin.manifest.description,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            Spacer(modifier = Modifier.width(4.dp))
            IconButton(
                onClick = { showShortcutEditor = !showShortcutEditor },
                modifier = Modifier.size(34.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.Keyboard,
                    contentDescription = "Assign quick key or alias",
                    tint = if (showShortcutEditor || hasCustomShortcut) {
                        MaterialTheme.colorScheme.primary
                    } else {
                        MaterialTheme.colorScheme.onSurfaceVariant
                    },
                    modifier = Modifier.size(19.dp)
                )
            }
            IconButton(
                onClick = onToggleFavorite,
                modifier = Modifier.size(34.dp)
            ) {
                Icon(
                    imageVector = if (isFavorite) Icons.Rounded.Star else Icons.Rounded.StarOutline,
                    contentDescription = if (isFavorite) "Unfavorite extension" else "Favorite extension",
                    tint = if (isFavorite) Color(0xFFF5B700) else MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.size(20.dp)
                )
            }
            Spacer(modifier = Modifier.width(4.dp))
            FilledTonalButton(
                onClick = onOpenPlugin,
                shape = RoundedCornerShape(12.dp),
                contentPadding = ButtonDefaults.TextButtonContentPadding
            ) {
                Icon(
                    imageVector = Icons.Rounded.PlayArrow,
                    contentDescription = null,
                    modifier = Modifier.size(16.dp)
                )
                Spacer(modifier = Modifier.width(4.dp))
                Text("Run", style = MaterialTheme.typography.labelMedium)
            }
        }

        if (showShortcutEditor) {
            Spacer(modifier = Modifier.height(10.dp))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(MaterialTheme.colorScheme.surfaceContainerHighest.copy(alpha = 0.55f))
                    .padding(10.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedTextField(
                        value = quickKeyDraft,
                        onValueChange = { input ->
                            quickKeyDraft = input.uppercase().filter { it in 'A'..'Z' }.takeLast(1)
                        },
                        label = { Text("Quick Key (Alt+A–Z)", style = MaterialTheme.typography.labelSmall) },
                        placeholder = { Text("e.g. C") },
                        singleLine = true,
                        modifier = Modifier.weight(0.45f)
                    )
                    OutlinedTextField(
                        value = aliasDraft,
                        onValueChange = { input ->
                            aliasDraft = input.lowercase()
                                .filter { it in 'a'..'z' || it in '0'..'9' || it == '-' || it == '_' }
                                .take(12)
                        },
                        label = { Text("Short Alias (<alias>␣)", style = MaterialTheme.typography.labelSmall) },
                        placeholder = { Text("e.g. c") },
                        singleLine = true,
                        modifier = Modifier.weight(0.55f)
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.End,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (hasCustomShortcut || quickKeyDraft.isNotEmpty() || aliasDraft.isNotEmpty()) {
                        OutlinedButton(
                            onClick = {
                                quickKeyDraft = ""
                                aliasDraft = ""
                                onSetQuickKey(null)
                                onSetAlias(null)
                            },
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Close,
                                contentDescription = null,
                                modifier = Modifier.size(14.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Clear", style = MaterialTheme.typography.labelSmall)
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                    }
                    FilledTonalButton(
                        onClick = {
                            onSetQuickKey(quickKeyDraft.ifBlank { null })
                            onSetAlias(aliasDraft.ifBlank { null })
                            showShortcutEditor = false
                        },
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text("Save Shortcuts", style = MaterialTheme.typography.labelSmall)
                    }
                }
            }
        }

        if (plugin.manifest.permissions.isNotEmpty()) {
            Spacer(modifier = Modifier.height(8.dp))
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                plugin.manifest.permissions.forEach { perm ->
                    Text(
                        text = "perm:$perm",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSecondaryContainer,
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.55f))
                            .padding(horizontal = 8.dp, vertical = 3.dp)
                    )
                }
            }
        }

        if (plugin.manifest.preferences.isNotEmpty()) {
            Spacer(modifier = Modifier.height(10.dp))
            plugin.manifest.preferences.forEach { pref ->
                var draft by remember(plugin.manifest.id, pref.key) {
                    mutableStateOf(initialPrefs[pref.key].orEmpty())
                }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedTextField(
                        value = draft,
                        onValueChange = { draft = it },
                        label = { Text(pref.title, style = MaterialTheme.typography.labelSmall) },
                        singleLine = true,
                        visualTransformation = if (pref.type == "password") {
                            PasswordVisualTransformation()
                        } else {
                            VisualTransformation.None
                        },
                        modifier = Modifier.weight(1f)
                    )
                    FilledTonalButton(
                        onClick = { onSavePreference(pref.key, draft) },
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Text("Save", style = MaterialTheme.typography.labelMedium)
                    }
                }
            }
        }
    }
}
