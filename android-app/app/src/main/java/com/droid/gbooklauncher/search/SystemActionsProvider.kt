package com.droid.gbooklauncher.search

import android.content.Intent
import android.provider.Settings
import com.droid.gbooklauncher.model.ActionTarget
import com.droid.gbooklauncher.model.BuiltInCommand
import com.droid.gbooklauncher.model.PaletteAction
import com.droid.gbooklauncher.model.PaletteItem
import com.droid.gbooklauncher.model.ResultCategory

data class ShortcutEntry(
    val keys: String,
    val title: String,
    val category: String,
    val description: String
)

/**
 * Built-in system quick actions, Googlebook OS keyboard shortcut reference
 * (`shortcuts` command), and command-palette maintenance commands (`reload`, `extensions`).
 */
class SystemActionsProvider {

    private data class QuickSettingDef(
        val id: String,
        val title: String,
        val subtitle: String,
        val keywords: List<String>,
        val intentAction: String,
        val iconKey: String
    )

    private val quickSettings = listOf(
        QuickSettingDef(
            id = "sys-wifi",
            title = "Wi-Fi Settings",
            subtitle = "Toggle wireless networks and inspect connections",
            keywords = listOf("wifi", "wi-fi", "network", "internet", "wireless"),
            intentAction = Settings.ACTION_WIFI_SETTINGS,
            iconKey = "wifi"
        ),
        QuickSettingDef(
            id = "sys-bluetooth",
            title = "Bluetooth Settings",
            subtitle = "Pair headphones, keyboards, mice, and accessories",
            keywords = listOf("bluetooth", "bt", "pair", "headphones", "audio"),
            intentAction = Settings.ACTION_BLUETOOTH_SETTINGS,
            iconKey = "bluetooth"
        ),
        QuickSettingDef(
            id = "sys-display",
            title = "Display & External Monitors",
            subtitle = "Adjust brightness, refresh rate, dark theme, and scaling",
            keywords = listOf("display", "screen", "brightness", "monitor", "dark mode", "resolution"),
            intentAction = Settings.ACTION_DISPLAY_SETTINGS,
            iconKey = "brightness"
        ),
        QuickSettingDef(
            id = "sys-keyboard",
            title = "Keyboard Shortcuts & Input",
            subtitle = "Configure physical keyboard mappings and Action + Caps Lock bindings",
            keywords = listOf("keyboard", "shortcuts", "action", "keymap", "input", "remap"),
            intentAction = Settings.ACTION_HARD_KEYBOARD_SETTINGS,
            iconKey = "keyboard"
        ),
        QuickSettingDef(
            id = "sys-sound",
            title = "Sound & Audio Output",
            subtitle = "Manage media volume, mic input, and audio routing",
            keywords = listOf("sound", "volume", "audio", "speaker", "mute"),
            intentAction = Settings.ACTION_SOUND_SETTINGS,
            iconKey = "volume"
        ),
        QuickSettingDef(
            id = "sys-battery",
            title = "Battery & Power Saver",
            subtitle = "Inspect battery usage and toggle power saver mode",
            keywords = listOf("battery", "power", "saver", "charging", "energy"),
            intentAction = Intent.ACTION_POWER_USAGE_SUMMARY,
            iconKey = "battery"
        ),
        QuickSettingDef(
            id = "sys-storage",
            title = "Storage Manager",
            subtitle = "Review disk usage, downloads, and cached files",
            keywords = listOf("storage", "disk", "space", "files", "cleanup"),
            intentAction = Settings.ACTION_INTERNAL_STORAGE_SETTINGS,
            iconKey = "storage"
        ),
        QuickSettingDef(
            id = "sys-settings",
            title = "System Settings",
            subtitle = "Open Android / Googlebook OS Settings",
            keywords = listOf("settings", "preferences", "system", "config"),
            intentAction = Settings.ACTION_SETTINGS,
            iconKey = "settings"
        )
    )

    val googlebookShortcuts: List<ShortcutEntry> = listOf(
        ShortcutEntry("Action + Caps Lock", "Open Command Palette", "Launcher", "Summon the Command Palette from anywhere"),
        ShortcutEntry("Alt + 1–9", "Launch Favorite Extension 1–9", "Palette", "Instantly open your top 9 ★ favorite extensions in one keypress"),
        ShortcutEntry("Alt + A–Z", "Custom Extension Quick Key", "Palette", "Launch any extension assigned a custom Alt+Key shortcut in Settings"),
        ShortcutEntry("↓ / ↑", "Browse All Extensions", "Palette", "Cycle through all installed extensions (★ favorites first) from an empty search bar"),
        ShortcutEntry("Ctrl + K", "Open Action Sheet", "Palette", "Favorite, assign Quick Key, configure, or run secondary actions on any extension or item"),
        ShortcutEntry("Ctrl + F", "Pin / Unpin Favorite Extension", "Palette", "Instantly toggle ★ favorite status on the highlighted or active extension"),
        ShortcutEntry("Ctrl + H", "Assign Extension Quick Key & Alias", "Palette", "Open the inline Quick Key (Alt+A–Z) & short alias editor for the selected extension"),
        ShortcutEntry("Ctrl + ,", "Configure Extension in Settings", "Palette", "Jump straight to the selected extension's preferences & API keys in Settings"),
        ShortcutEntry("Tab", "Autocomplete / Enter Plugin", "Palette", "Autocomplete command or jump into Plugin Mode"),
        ShortcutEntry("Esc", "Back / Dismiss Palette", "Palette", "Exit Plugin Mode first, or close the floating window"),
        ShortcutEntry("Alt + Tab", "Switch Windows", "Windowing", "Cycle between open desktop windows"),
        ShortcutEntry("Action + [", "Snap Window Left", "Windowing", "Dock active window to the left half of the screen"),
        ShortcutEntry("Action + ]", "Snap Window Right", "Windowing", "Dock active window to the right half of the screen"),
        ShortcutEntry("Action + =", "Maximize / Restore Window", "Windowing", "Toggle desktop window maximization"),
        ShortcutEntry("Action + Enter", "Fullscreen Window", "Windowing", "Expand active app into immersive fullscreen"),
        ShortcutEntry("Action + L", "Lock Screen", "System", "Immediately lock your Googlebook"),
        ShortcutEntry("Ctrl + Shift + S", "Screenshot Region", "Capture", "Capture a selected area or active window"),
        ShortcutEntry("Action + V", "Clipboard History", "Productivity", "Browse recently copied items"),
        ShortcutEntry("Action + N", "Notifications & Quick Settings", "System", "Open notification shade and quick toggles"),
        ShortcutEntry("Action + B", "Open Browser", "Apps", "Launch default desktop browser")
    )

    fun searchBuiltInCommands(query: String): List<PaletteItem> {
        val trimmed = query.trim().lowercase()
        val items = mutableListOf<PaletteItem>()

        // reload command
        FuzzyMatcher.score(trimmed, "reload")?.let { s ->
            items.add(
                PaletteItem(
                    id = "cmd-reload",
                    title = "Reload Plugins",
                    subtitle = "Hot-reload all TypeScript plugins from the extensions directory (<50ms)",
                    category = ResultCategory.COMMAND,
                    score = s + 220,
                    accessories = listOf("reload", "↵"),
                    iconKey = "refresh",
                    autocompleteText = "reload",
                    detailMarkdown = "# Hot-Reload Plugins\n\nRe-scans the active extensions folder (`manifest.json` + `index.js`) and refreshes the QuickJS registry in under 50ms without restarting the launcher.",
                    actions = listOf(
                        PaletteAction(
                            title = "Reload All Plugins Now",
                            shortcut = "↵",
                            target = ActionTarget.RunBuiltInCommand(BuiltInCommand.RELOAD_PLUGINS)
                        )
                    )
                )
            )
        }

        // Palette Settings & Extensions manager command
        val extScore = listOfNotNull(
            FuzzyMatcher.score(trimmed, "palette settings"),
            FuzzyMatcher.score(trimmed, "palette")?.let { it + 10 },
            FuzzyMatcher.score(trimmed, "settings")?.let { it + 15 },
            FuzzyMatcher.score(trimmed, "preferences"),
            FuzzyMatcher.score(trimmed, "extensions"),
            FuzzyMatcher.score(trimmed, "plugins")?.let { it - 10 }
        ).maxOrNull()
        if (extScore != null) {
            items.add(
                PaletteItem(
                    id = "cmd-extensions",
                    title = "Palette Settings & Extensions",
                    subtitle = "File access, keyboard shortcuts, extensions folder, and plugin preferences",
                    category = ResultCategory.COMMAND,
                    score = extScore + 220,
                    accessories = listOf("Settings", "↵"),
                    iconKey = "settings",
                    autocompleteText = "settings",
                    detailMarkdown = "# Palette Settings\n\n- **File & Folder Search:** Manage Android All Files Access & re-index storage.\n- **Keyboard Shortcuts:** Open system shortcut settings to bind `Action + Caps Lock`.\n- **Extensions & Plugins:** Inspect permissions, set tokens (e.g. GitHub PAT), hot-reload, or choose a custom extensions folder.",
                    actions = listOf(
                        PaletteAction(
                            title = "Open Palette Settings",
                            shortcut = "↵",
                            target = ActionTarget.RunBuiltInCommand(BuiltInCommand.OPEN_PLUGIN_MANAGER)
                        ),
                        PaletteAction(
                            title = "Change Extensions Folder",
                            shortcut = "Ctrl+O",
                            target = ActionTarget.RunBuiltInCommand(BuiltInCommand.PICK_EXTENSIONS_FOLDER)
                        ),
                        PaletteAction(
                            title = "Reload Plugins & Files",
                            shortcut = "Ctrl+R",
                            target = ActionTarget.RunBuiltInCommand(BuiltInCommand.RELOAD_PLUGINS)
                        )
                    )
                )
            )
        }

        // Theme & Appearance Studio command
        val themeScore = listOfNotNull(
            FuzzyMatcher.score(trimmed, "theme"),
            FuzzyMatcher.score(trimmed, "themes"),
            FuzzyMatcher.score(trimmed, "appearance"),
            FuzzyMatcher.score(trimmed, "customize"),
            FuzzyMatcher.score(trimmed, "blur"),
            FuzzyMatcher.score(trimmed, "glass")
        ).maxOrNull()
        if (themeScore != null) {
            items.add(
                PaletteItem(
                    id = "cmd-theme",
                    title = "Theme & Appearance",
                    subtitle = "Customize presets, glass opacity, blur, accent colors, corners, icon & behavior",
                    category = ResultCategory.COMMAND,
                    score = themeScore + 230,
                    accessories = listOf("theme", "↵"),
                    iconKey = "palette",
                    autocompleteText = "theme",
                    detailMarkdown = "# Theme & Appearance Studio\n\nCustomize Palette live with instant preview:\n\n- **6 Curated Presets:** Liquid Glass, Pixel Pure, Midnight OLED, Aurora Frost, Solar Paper, Terminal Noir\n- **Live Sliders:** Glass Opacity, Hardware Blur Radius, Backdrop Dim, Specular Border Glow\n- **Shape & Behavior:** Pill / Rounded / Sharp corners, Pixel G / Search / `>_` icon, row density, animation speed, split preview & footer toggles",
                    actions = listOf(
                        PaletteAction(
                            title = "Open Theme & Appearance",
                            shortcut = "↵",
                            target = ActionTarget.RunBuiltInCommand(BuiltInCommand.OPEN_THEME_EDITOR)
                        )
                    )
                )
            )
        }

        // Export / Save Backup command
        val exportScore = listOfNotNull(
            FuzzyMatcher.score(trimmed, "backup"),
            FuzzyMatcher.score(trimmed, "export"),
            FuzzyMatcher.score(trimmed, "save theme"),
            FuzzyMatcher.score(trimmed, "migrate")
        ).maxOrNull()
        if (exportScore != null) {
            items.add(
                PaletteItem(
                    id = "cmd-export-backup",
                    title = "Export Palette Backup (.palette.json)",
                    subtitle = "Save theme, privacy settings, notes, bookmarks, snippets & habits to migrate",
                    category = ResultCategory.COMMAND,
                    score = exportScore + 225,
                    accessories = listOf("backup", "↵"),
                    iconKey = "storage",
                    autocompleteText = "backup",
                    detailMarkdown = "# Export Portable Backup\n\nCreates a `.palette.json` file containing:\n- **Theme & Appearance** (presets, glass opacity, blur, corners, icon, density)\n- **Privacy Settings**\n- **Extension Data** (notes, tasks, bookmarks, snippets, habits, workspaces, contacts)\n\n> Ephemeral clipboard history and API keys are **excluded** for security.",
                    actions = listOf(
                        PaletteAction(
                            title = "Save Backup File…",
                            shortcut = "↵",
                            target = ActionTarget.RunBuiltInCommand(BuiltInCommand.EXPORT_BACKUP)
                        )
                    )
                )
            )
        }

        // Import / Restore Backup command
        val importScore = listOfNotNull(
            FuzzyMatcher.score(trimmed, "restore"),
            FuzzyMatcher.score(trimmed, "import"),
            FuzzyMatcher.score(trimmed, "load backup")
        ).maxOrNull()
        if (importScore != null) {
            items.add(
                PaletteItem(
                    id = "cmd-import-backup",
                    title = "Restore Palette Backup (.palette.json)",
                    subtitle = "Import saved theme, settings & extension data from a backup file",
                    category = ResultCategory.COMMAND,
                    score = importScore + 225,
                    accessories = listOf("restore", "↵"),
                    iconKey = "folder_open",
                    autocompleteText = "restore",
                    detailMarkdown = "# Restore Portable Backup\n\nPick a previously exported `.palette.json` file to restore your theme, privacy preferences, and extension data immediately on a new computer.",
                    actions = listOf(
                        PaletteAction(
                            title = "Choose Backup File…",
                            shortcut = "↵",
                            target = ActionTarget.RunBuiltInCommand(BuiltInCommand.IMPORT_BACKUP)
                        )
                    )
                )
            )
        }

        // shortcuts command
        val shortcutScore = listOfNotNull(
            FuzzyMatcher.score(trimmed, "shortcuts"),
            FuzzyMatcher.score(trimmed, "hotkeys")?.let { it - 20 },
            FuzzyMatcher.score(trimmed, "cheatsheet")?.let { it - 30 }
        ).maxOrNull()
        if (shortcutScore != null) {
            items.add(
                PaletteItem(
                    id = "cmd-shortcuts",
                    title = "Googlebook OS Keyboard Shortcuts",
                    subtitle = "Instant reference for windowing, system, and palette hotkeys",
                    category = ResultCategory.SHORTCUT,
                    score = shortcutScore + 210,
                    accessories = listOf("shortcuts", "Action + Caps Lock"),
                    iconKey = "keyboard",
                    autocompleteText = "shortcuts",
                    detailMarkdown = buildShortcutsSummaryMarkdown(),
                    actions = listOf(
                        PaletteAction(
                            title = "Browse All Keyboard Shortcuts",
                            shortcut = "↵",
                            target = ActionTarget.RunBuiltInCommand(BuiltInCommand.OPEN_SHORTCUTS)
                        ),
                        PaletteAction(
                            title = "Open System Keyboard Settings",
                            shortcut = "Ctrl+S",
                            target = ActionTarget.OpenIntent(Settings.ACTION_HARD_KEYBOARD_SETTINGS)
                        )
                    )
                )
            )
        }

        return items
    }

    fun searchSystemActions(query: String): List<PaletteItem> {
        val trimmed = query.trim()
        if (trimmed.isEmpty()) return emptyList()

        return quickSettings.mapNotNull { def ->
            val titleScore = FuzzyMatcher.score(trimmed, def.title)
            val kwScore = def.keywords.mapNotNull { FuzzyMatcher.score(trimmed, it) }.maxOrNull()
            val best = listOfNotNull(titleScore, kwScore).maxOrNull() ?: return@mapNotNull null

            PaletteItem(
                id = def.id,
                title = def.title,
                subtitle = def.subtitle,
                category = ResultCategory.SYSTEM_ACTION,
                score = best + 40,
                accessories = listOf("System"),
                iconKey = def.iconKey,
                actions = listOf(
                    PaletteAction(
                        title = "Open ${def.title}",
                        shortcut = "↵",
                        target = ActionTarget.OpenIntent(def.intentAction)
                    )
                )
            )
        }
    }

    fun getShortcutItems(filter: String = ""): List<PaletteItem> {
        val trimmed = filter.trim()
        return googlebookShortcuts
            .mapNotNull { entry ->
                val score = if (trimmed.isEmpty()) {
                    500
                } else {
                    listOfNotNull(
                        FuzzyMatcher.score(trimmed, entry.title),
                        FuzzyMatcher.score(trimmed, entry.keys),
                        FuzzyMatcher.score(trimmed, entry.category),
                        FuzzyMatcher.score(trimmed, entry.description)?.let { it - 60 }
                    ).maxOrNull()
                } ?: return@mapNotNull null

                PaletteItem(
                    id = "shortcut-${entry.keys}",
                    title = entry.title,
                    subtitle = entry.description,
                    category = ResultCategory.SHORTCUT,
                    score = score,
                    accessories = listOf(entry.keys, entry.category),
                    iconKey = "keyboard",
                    detailMarkdown = buildString {
                        appendLine("# ${entry.title}")
                        appendLine()
                        appendLine("**Shortcut:** `${entry.keys}`")
                        appendLine()
                        appendLine("**Category:** ${entry.category}")
                        appendLine()
                        appendLine(entry.description)
                    },
                    actions = listOf(
                        PaletteAction(
                            title = "Copy Shortcut (${entry.keys})",
                            shortcut = "↵",
                            target = ActionTarget.CopyText(
                                "${entry.keys} — ${entry.title}",
                                "Copied ${entry.keys}"
                            )
                        ),
                        PaletteAction(
                            title = "Open Keyboard Settings",
                            shortcut = "Ctrl+S",
                            target = ActionTarget.OpenIntent(Settings.ACTION_HARD_KEYBOARD_SETTINGS)
                        )
                    )
                )
            }
            .sortedByDescending { it.score }
    }

    private fun buildShortcutsSummaryMarkdown(): String = buildString {
        appendLine("# Googlebook OS Shortcuts")
        appendLine()
        googlebookShortcuts.take(8).forEach { s ->
            appendLine("- **`${s.keys}`** — ${s.title}")
        }
        appendLine()
        appendLine("Press **Enter** to browse and search all ${googlebookShortcuts.size} shortcuts.")
    }
}
