package com.droid.gbooklauncher.search

import com.droid.gbooklauncher.evaluator.InlineEvaluator
import com.droid.gbooklauncher.model.ActionTarget
import com.droid.gbooklauncher.model.PaletteAction
import com.droid.gbooklauncher.model.PaletteItem
import com.droid.gbooklauncher.model.ResultCategory
import com.droid.gbooklauncher.plugin.LoadedPlugin
import com.droid.gbooklauncher.plugin.PluginRegistry
import kotlinx.coroutines.async
import kotlinx.coroutines.supervisorScope
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Concurrent, low-latency root search engine merging:
 *  1. Instant inline calculator, unit converter & hex color evaluator
 *  2. Installed TypeScript plugins (matching keyword, name, or description)
 *  3. Built-in commands (`reload`, `extensions`, `shortcuts`)
 *  4. Web search bangs (`g `, `yt `, `gh `, `wiki `, `mdn `)
 *  5. Installed Android apps (PackageManager)
 *  6. Local files & documents (MediaStore)
 *  7. System quick actions (Wi-Fi, Bluetooth, Display, Keyboard Shortcuts, etc.)
 */
class SearchEngine(
    private val inlineEvaluator: InlineEvaluator,
    private val appProvider: AppSearchProvider,
    private val fileProvider: FileSearchProvider,
    private val systemActionsProvider: SystemActionsProvider,
    private val webBangProvider: WebBangProvider,
    private val pluginRegistry: PluginRegistry
) {

    suspend fun search(rawQuery: String): List<PaletteItem> = supervisorScope {
        val query = rawQuery.trim()
        if (query.isEmpty()) return@supervisorScope emptyList()

        val evalDeferred = async { runCatching { inlineEvaluator.evaluate(query) }.getOrNull() }
        val bangsDeferred = async { runCatching { webBangProvider.match(rawQuery) }.getOrDefault(emptyList()) }
        val commandsDeferred = async { runCatching { systemActionsProvider.searchBuiltInCommands(query) }.getOrDefault(emptyList()) }
        val pluginsDeferred = async { runCatching { matchPlugins(query) }.getOrDefault(emptyList()) }
        val appsDeferred = async { runCatching { appProvider.search(query, limit = 8) }.getOrDefault(emptyList()) }
        val filesDeferred = async {
            runCatching {
                withTimeoutOrNull(250L) { fileProvider.search(query, limit = 8) }.orEmpty()
            }.getOrDefault(emptyList())
        }
        val systemDeferred = async { runCatching { systemActionsProvider.searchSystemActions(query) }.getOrDefault(emptyList()) }

        val merged = mutableListOf<PaletteItem>()

        evalDeferred.await()?.let { merged.add(it) }
        merged.addAll(bangsDeferred.await())
        merged.addAll(commandsDeferred.await())
        merged.addAll(pluginsDeferred.await())
        merged.addAll(appsDeferred.await())
        merged.addAll(filesDeferred.await())
        merged.addAll(systemDeferred.await())

        // Add fallback Google web search if no explicit web bang matched
        val hasBang = merged.any { it.category == ResultCategory.WEB_BANG }
        if (!hasBang) {
            webBangProvider.fallbackGoogleSearch(query)?.let { merged.add(it) }
        }

        merged
            .distinctBy { it.id }
            .sortedByDescending { it.score }
            .take(18)
    }

    /**
     * Returns all installed extensions ordered with ★ Favorites pinned at the top
     * (alphabetically), followed by all remaining extensions (alphabetically).
     */
    fun browseAllPluginItems(): List<PaletteItem> {
        val plugins = pluginRegistry.loadedPlugins
        if (plugins.isEmpty()) return emptyList()
        val favorites = pluginRegistry.getFavoritePluginIds()
        val quickKeys = pluginRegistry.getCustomQuickKeys()
        val aliases = pluginRegistry.getCustomAliases()

        val sorted = plugins.sortedWith(
            compareByDescending<LoadedPlugin> { it.manifest.id in favorites }
                .thenBy { it.manifest.name.lowercase() }
        )
        var favCounter = 0
        return sorted.mapIndexed { index, plugin ->
            val isFav = plugin.manifest.id in favorites
            val favSlot = if (isFav && favCounter < 9) (++favCounter) else null
            plugin.toLauncherItem(
                score = 1000 - index,
                isFavorite = isFav,
                favoriteSlot = favSlot,
                customQuickKey = quickKeys[plugin.manifest.id],
                customAlias = aliases[plugin.manifest.id]
            )
        }
    }

    fun favoritePluginItems(): List<PaletteItem> {
        val plugins = pluginRegistry.loadedPlugins
        if (plugins.isEmpty()) return emptyList()
        val favorites = pluginRegistry.getFavoritePluginIds()
        if (favorites.isEmpty()) return emptyList()
        val quickKeys = pluginRegistry.getCustomQuickKeys()
        val aliases = pluginRegistry.getCustomAliases()

        return plugins
            .filter { it.manifest.id in favorites }
            .sortedBy { it.manifest.name.lowercase() }
            .mapIndexed { index, plugin ->
                plugin.toLauncherItem(
                    score = 1000 - index,
                    isFavorite = true,
                    favoriteSlot = if (index < 9) index + 1 else null,
                    customQuickKey = quickKeys[plugin.manifest.id],
                    customAlias = aliases[plugin.manifest.id]
                )
            }
    }

    private fun matchPlugins(query: String): List<PaletteItem> {
        val plugins = pluginRegistry.loadedPlugins
        if (plugins.isEmpty()) return emptyList()
        val favorites = pluginRegistry.getFavoritePluginIds()
        val quickKeys = pluginRegistry.getCustomQuickKeys()
        val aliases = pluginRegistry.getCustomAliases()
        val favoriteSlotMap = plugins
            .filter { it.manifest.id in favorites }
            .sortedBy { it.manifest.name.lowercase() }
            .take(9)
            .mapIndexed { idx, p -> p.manifest.id to (idx + 1) }
            .toMap()

        return plugins.mapNotNull { plugin ->
            val customAlias = aliases[plugin.manifest.id]
            val aliasScore = customAlias?.let { FuzzyMatcher.score(query, it)?.plus(260) }
            val kwScore = FuzzyMatcher.score(query, plugin.manifest.keyword)?.let { it + 240 }
            val nameScore = FuzzyMatcher.score(query, plugin.manifest.name)?.let { it + 160 }
            val descScore = FuzzyMatcher.score(query, plugin.manifest.description)?.let { it - 40 }
            val best = listOfNotNull(aliasScore, kwScore, nameScore, descScore).maxOrNull()
                ?: return@mapNotNull null

            val isFavorite = plugin.manifest.id in favorites
            plugin.toLauncherItem(
                score = if (isFavorite) best + 60 else best,
                isFavorite = isFavorite,
                favoriteSlot = favoriteSlotMap[plugin.manifest.id],
                customQuickKey = quickKeys[plugin.manifest.id],
                customAlias = customAlias
            )
        }
    }

    private fun LoadedPlugin.toLauncherItem(
        score: Int,
        isFavorite: Boolean,
        favoriteSlot: Int? = null,
        customQuickKey: String? = null,
        customAlias: String? = null
    ): PaletteItem {
        val highlights = extensionHighlightsFor(manifest.id, manifest.keyword)
        val privacyLabel = if ("network" in manifest.permissions) {
            if (manifest.allowedDomains.isNotEmpty()) {
                "Online (locked to ${manifest.allowedDomains.joinToString(", ")})"
            } else {
                "Online"
            }
        } else {
            "100% Offline & On-Device"
        }

        val shortcutsSummary = buildList {
            if (!customQuickKey.isNullOrBlank()) add("`Alt+$customQuickKey`")
            if (favoriteSlot != null) add("`Alt+$favoriteSlot`")
            if (!customAlias.isNullOrBlank()) add("`$customAlias <query>`")
        }

        val detailMd = buildString {
            appendLine("# ${manifest.name}")
            appendLine()
            appendLine(manifest.description)
            appendLine()
            if (highlights.features.isNotEmpty()) {
                appendLine("### What You Can Do")
                for (bullet in highlights.features) {
                    appendLine("- $bullet")
                }
                appendLine()
            }
            if (highlights.examples.isNotEmpty()) {
                appendLine("### Quick Examples")
                for (ex in highlights.examples) {
                    appendLine("- `$ex`")
                }
                appendLine()
            }
            if (shortcutsSummary.isNotEmpty()) {
                appendLine("- **Quick Keys:** ${shortcutsSummary.joinToString(" · ")}")
            }
            appendLine("- **Trigger:** `${manifest.keyword} <query>`  ·  **Privacy:** $privacyLabel")
            appendLine("- Press **Enter** to launch, or **Ctrl+K** to favorite, assign a Quick Key, or configure.")
        }

        val activeTrigger = customAlias ?: manifest.keyword
        val acc = buildList {
            if (isFavorite) add("★")
            if (!customQuickKey.isNullOrBlank()) {
                add("Alt+$customQuickKey")
            } else if (favoriteSlot != null) {
                add("Alt+$favoriteSlot")
            }
            add("$activeTrigger ")
        }

        return PaletteItem(
            id = "plugin-entry-${manifest.id}",
            title = manifest.name,
            subtitle = manifest.description,
            category = ResultCategory.PLUGIN,
            score = score,
            accessories = acc,
            detailMarkdown = detailMd,
            iconKey = manifest.icon ?: "extension",
            autocompleteText = "$activeTrigger ",
            // Host-level Ctrl+K controls (Favorite, Quick Key/Alias, Settings, Reload) are
            // injected automatically by PaletteUiState.activeActions for every extension.
            actions = listOf(
                PaletteAction(
                    title = "Open ${manifest.name}",
                    shortcut = "↵",
                    target = ActionTarget.EnterPlugin(pluginId = manifest.id)
                )
            )
        )
    }

    private data class ExtensionHighlights(
        val features: List<String>,
        val examples: List<String>
    )

    private fun extensionHighlightsFor(id: String, kw: String): ExtensionHighlights = when (id) {
        "color-picker" -> ExtensionHighlights(
            features = listOf(
                "Zero-prompt 11×11 pixel-zoom eyedropper on your active monitor",
                "Interactive HSV color wheel + live HEX, RGB, HSL & Compose conversion",
                "Automatically saves picked colors to local history"
            ),
            examples = listOf("$kw ", "$kw #3B82F6", "$kw rgb(16, 185, 129)")
        )
        "pixel-ruler" -> ExtensionHighlights(
            features = listOf(
                "Drag anywhere on screen to measure exact px, dp, diagonal & ratio",
                "Full-screen dashed alignment guides + interactive ruler scale",
                "Saves recent measurements for quick re-copying"
            ),
            examples = listOf("$kw ", "$kw 320x180", "$kw 48")
        )
        "wcag-contrast" -> ExtensionHighlights(
            features = listOf(
                "Live typography & button contrast preview with AA / AAA pass badges",
                "Auto-calculates the closest passing shade when a pair fails",
                "One-click foreground/background swap"
            ),
            examples = listOf("$kw #3B82F6 #FFFFFF", "$kw #1E293B", "$kw amber white")
        )
        "color-palette-gen" -> ExtensionHighlights(
            features = listOf(
                "Generates 50–950 shade ramps + complementary, analogous & triadic harmonies",
                "Clickable swatch chips + interactive color wheel",
                "Exports CSS variables, Tailwind config & Compose Kotlin tokens"
            ),
            examples = listOf("$kw #6366F1", "$kw emerald")
        )
        "gradient-builder" -> ExtensionHighlights(
            features = listOf(
                "Live linear & radial gradient canvas with 0°–360° angle scrubber",
                "8 curated design aesthetics + custom multi-stop parsing",
                "Copies CSS background, Tailwind classes & Compose Brush"
            ),
            examples = listOf("$kw aurora", "$kw 135deg #3B82F6 #8B5CF6", "$kw radial #F43F5E #F59E0B")
        )
        "color-blindness-sim" -> ExtensionHighlights(
            features = listOf(
                "Side-by-side Protanopia, Deuteranopia, Tritanopia & Achromatopsia preview",
                "Flags risky red/green or low-ΔE pair collisions",
                "Includes Okabe-Ito CVD-safe palette alternatives"
            ),
            examples = listOf("$kw #EF4444 #22C55E", "$kw #3B82F6")
        )
        "material3-tonal" -> ExtensionHighlights(
            features = listOf(
                "Full 29-role Light & Dark Material 3 scheme from any brand seed",
                "Live mini M3 Primary / Container / Surface UI preview",
                "Exports Jetpack Compose ColorScheme, CSS vars & JSON tokens"
            ),
            examples = listOf("$kw #1A73E8", "$kw sage")
        )
        "glassmorphism-tokens" -> ExtensionHighlights(
            features = listOf(
                "Live frosted glass preview with interactive opacity & radius sliders",
                "Concentric border-radius calculator (Outer − Padding = Inner)",
                "Exports CSS backdrop-filter, Tailwind & Compose modifiers"
            ),
            examples = listOf("$kw frosted", "$kw 24 8", "$kw pill")
        )
        "shadow-elevation-gen" -> ExtensionHighlights(
            features = listOf(
                "Live Light/Dark elevation stage with 1dp–24dp interactive slider",
                "Soft Apple cards, M3 Levels 1–5, Inset wells, Glows & Neo-Brutalist",
                "Copies CSS box-shadow, Tailwind & Compose shadow modifiers"
            ),
            examples = listOf("$kw apple", "$kw #3B82F6", "$kw brutalist")
        )
        "motion-easing-curves" -> ExtensionHighlights(
            features = listOf(
                "Live Cubic Bezier curve graph + animated motion track playground",
                "Material 3 Expressive, Apple/iOS Spring & standard CSS easings",
                "Copies CSS cubic-bezier, Compose spring() & SwiftUI .spring()"
            ),
            examples = listOf("$kw emphasized", "$kw spring", "$kw snappy")
        )
        "grid-spacing-calc" -> ExtensionHighlights(
            features = listOf(
                "Visual Figma-style column grid + 4pt/8pt spacing rhythm ladder",
                "Detects subpixel column widths and suggests exact margins",
                "Copies ready-to-use CSS Grid & Flexbox layout code"
            ),
            examples = listOf("$kw 1440 12 24 80", "$kw 390 4 16 16", "$kw 8pt")
        )
        "aspect-ratio-calc", "device-frames" -> ExtensionHighlights(
            features = listOf(
                "Visual frame blueprint with toggleable Rule-of-Thirds overlay",
                "Instant scaled dimensions, safe areas & Golden Ratio math",
                "One-tap copy for W×H, CSS aspect-ratio & common export sizes"
            ),
            examples = if (id == "device-frames") {
                listOf("$kw youtube", "$kw pixel", "$kw instagram")
            } else {
                listOf("$kw 1920 4:5", "$kw 1920x1080", "$kw golden")
            }
        )
        "type-scale-gen", "font-pairings" -> ExtensionHighlights(
            features = listOf(
                "Live typography hierarchy & pairing mood preview",
                "Modular ratios (1.067–1.618) and 20 curated Google Fonts pairings",
                "Exports CSS :root scales, Compose Typography & HTML <link> tags"
            ),
            examples = if (id == "font-pairings") {
                listOf("$kw editorial", "$kw saas", "$kw minimal")
            } else {
                listOf("$kw 16 1.25", "$kw golden", "$kw fourth")
            }
        )
        "svg-icon-search" -> ExtensionHighlights(
            features = listOf(
                "Live vector icon preview at 16dp, 24dp & 38dp on Light & Dark tiles",
                "50 crisp geometric UI icons built in completely offline",
                "Copies inline <svg>, Android VectorDrawable XML & Compose Icon"
            ),
            examples = listOf("$kw arrow", "$kw search", "$kw spark")
        )
        "image-inspector", "recent-downloads" -> ExtensionHighlights(
            features = listOf(
                "Live decoded image, PDF & video thumbnails in the split pane",
                "Inspects file size, age, folder & optimization tips",
                "Opens directly on your active monitor or launches Eyedropper"
            ),
            examples = listOf("$kw ", "$kw png", "$kw screenshot")
        )
        "pomodoro-timers", "focus-soundscapes" -> ExtensionHighlights(
            features = listOf(
                "Starts timers immediately in the background with zero confirmation UI",
                "Natural-language durations + saved presets & ambient streams",
                "Pairs cleanly with Do Not Disturb focus sessions"
            ),
            examples = if (id == "pomodoro-timers") {
                listOf("$kw 25m focus", "$kw 10m tea", "$kw 90s stretch")
            } else {
                listOf("$kw lofi", "$kw rain", "$kw timer")
            }
        )
        "habit-tracker", "quick-tasks", "quick-notes" -> ExtensionHighlights(
            features = listOf(
                "Toggle checkmarks, add entries & track progress without leaving Palette",
                "Keeps your cursor position steady as you check off items",
                "Stored locally on-device with full backup support"
            ),
            examples = listOf("$kw ", "$kw add New item")
        )
        else -> ExtensionHighlights(
            features = listOf(
                "Fast keyboard-first workflow launched straight from Palette",
                "Opens actions and links directly on your active monitor"
            ),
            examples = listOf("$kw ")
        )
    }
}
