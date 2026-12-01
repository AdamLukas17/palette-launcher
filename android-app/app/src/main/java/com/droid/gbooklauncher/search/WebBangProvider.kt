package com.droid.gbooklauncher.search

import com.droid.gbooklauncher.model.ActionTarget
import com.droid.gbooklauncher.model.PaletteAction
import com.droid.gbooklauncher.model.PaletteItem
import com.droid.gbooklauncher.model.ResultCategory
import java.net.URLEncoder
import java.nio.charset.StandardCharsets
import java.util.Locale

data class WebBang(
    val prefix: String,
    val name: String,
    val urlTemplate: String,
    val description: String,
    val iconKey: String = "public"
)

/**
 * Instant web search bang prefixes (`g `, `yt `, `gh `, `wiki `, `mdn `).
 */
class WebBangProvider {

    val bangs: List<WebBang> = listOf(
        WebBang("g", "Google Search", "https://www.google.com/search?q=%s", "Search Google Web"),
        WebBang("yt", "YouTube", "https://www.youtube.com/results?search_query=%s", "Search YouTube videos", "play_circle"),
        WebBang("gh", "GitHub Web", "https://github.com/search?q=%s", "Search repositories & code on GitHub.com", "code"),
        WebBang("wiki", "Wikipedia", "https://en.wikipedia.org/wiki/Special:Search?search=%s", "Search Wikipedia articles", "menu_book"),
        WebBang("mdn", "MDN Web Docs", "https://developer.mozilla.org/en-US/search?q=%s", "Search MDN documentation", "code")
    )

    fun match(rawQuery: String): List<PaletteItem> {
        val trimmedStart = rawQuery.trimStart()
        if (trimmedStart.isEmpty()) return emptyList()

        val spaceIdx = trimmedStart.indexOf(' ')
        if (spaceIdx > 0) {
            val prefix = trimmedStart.substring(0, spaceIdx).lowercase(Locale.US)
            val terms = trimmedStart.substring(spaceIdx + 1).trim()
            val bang = bangs.firstOrNull { it.prefix == prefix } ?: return emptyList()
            if (terms.isEmpty()) {
                return listOf(
                    PaletteItem(
                        id = "bang-prompt-${bang.prefix}",
                        title = "Search ${bang.name}…",
                        subtitle = "Type your query after '${bang.prefix} ' and press Enter",
                        category = ResultCategory.WEB_BANG,
                        score = 1050,
                        accessories = listOf("${bang.prefix} ", "Web"),
                        iconKey = bang.iconKey,
                        autocompleteText = "${bang.prefix} ",
                        actions = listOf(
                            PaletteAction(
                                title = "Open ${bang.name}",
                                shortcut = "↵",
                                target = ActionTarget.OpenUrl(bang.urlTemplate.replace("%s", ""))
                            )
                        )
                    )
                )
            }

            val encoded = URLEncoder.encode(terms, StandardCharsets.UTF_8.name())
            val url = bang.urlTemplate.replace("%s", encoded)
            return listOf(
                PaletteItem(
                    id = "bang-${bang.prefix}-$terms",
                    title = "Search ${bang.name} for \"$terms\"",
                    subtitle = url,
                    category = ResultCategory.WEB_BANG,
                    score = 1150,
                    accessories = listOf(bang.name, "↵"),
                    iconKey = bang.iconKey,
                    actions = listOf(
                        PaletteAction(
                            title = "Open in Browser",
                            shortcut = "↵",
                            target = ActionTarget.OpenUrl(url)
                        ),
                        PaletteAction(
                            title = "Copy Search URL",
                            shortcut = "Ctrl+C",
                            target = ActionTarget.CopyText(url, "Copied search URL")
                        )
                    )
                )
            )
        }

        // Prefix hint when user types just "g", "yt", "wiki", etc.
        val lower = trimmedStart.lowercase(Locale.US)
        return bangs.mapNotNull { bang ->
            if (bang.prefix == lower) {
                PaletteItem(
                    id = "bang-hint-${bang.prefix}",
                    title = bang.name,
                    subtitle = "${bang.description} — press Tab or Space to search",
                    category = ResultCategory.WEB_BANG,
                    score = 620,
                    accessories = listOf("${bang.prefix} ", "Tab"),
                    iconKey = bang.iconKey,
                    autocompleteText = "${bang.prefix} ",
                    actions = listOf(
                        PaletteAction(
                            title = "Open ${bang.name}",
                            shortcut = "↵",
                            target = ActionTarget.OpenUrl(bang.urlTemplate.replace("%s", ""))
                        )
                    )
                )
            } else {
                null
            }
        }
    }

    /**
     * Fallback Google search option shown at the bottom when a user types a non-empty query.
     */
    fun fallbackGoogleSearch(query: String): PaletteItem? {
        val trimmed = query.trim()
        if (trimmed.length < 2) return null
        val encoded = URLEncoder.encode(trimmed, StandardCharsets.UTF_8.name())
        val url = "https://www.google.com/search?q=$encoded"
        return PaletteItem(
            id = "bang-fallback-google",
            title = "Search Google for \"$trimmed\"",
            subtitle = "Open web search in browser",
            category = ResultCategory.WEB_BANG,
            score = 10,
            accessories = listOf("Google", "↵"),
            iconKey = "public",
            actions = listOf(
                PaletteAction(
                    title = "Search Google",
                    shortcut = "↵",
                    target = ActionTarget.OpenUrl(url)
                ),
                PaletteAction(
                    title = "Copy Search URL",
                    shortcut = "Ctrl+C",
                    target = ActionTarget.CopyText(url, "Copied URL")
                )
            )
        )
    }
}
