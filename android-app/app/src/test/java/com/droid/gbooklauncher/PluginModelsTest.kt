package com.droid.gbooklauncher

import com.droid.gbooklauncher.plugin.LoadedPlugin
import com.droid.gbooklauncher.plugin.PluginJson
import com.droid.gbooklauncher.plugin.PluginManifest
import com.droid.gbooklauncher.plugin.PluginViewResult
import com.droid.gbooklauncher.plugin.PluginViewResultDto
import com.droid.gbooklauncher.plugin.toDomain
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PluginModelsTest {

    @Test
    fun parsesManifestAndViewResultContracts() {
        val manifestJson = """
            {
              "id": "github-search",
              "name": "GitHub Search",
              "keyword": "gh",
              "description": "Search GitHub repos",
              "permissions": ["network", "clipboard"],
              "preferences": [
                { "key": "github_token", "title": "Token", "type": "password", "required": false }
              ]
            }
        """.trimIndent()

        val manifest = PluginJson.decodeFromString<PluginManifest>(manifestJson)
        assertEquals("github-search", manifest.id)
        assertEquals("gh", manifest.keyword)
        assertEquals(listOf("network", "clipboard"), manifest.permissions)
        assertEquals(1, manifest.preferences.size)

        val resultJson = """
            {
              "type": "list",
              "placeholder": "Search repos...",
              "items": [
                {
                  "id": "1",
                  "title": "JetBrains/kotlin",
                  "subtitle": "The Kotlin Programming Language",
                  "accessories": ["★ 50.1k", "Kotlin"],
                  "detailMarkdown": "# Kotlin",
                  "actions": [
                    { "title": "Open", "shortcut": "↵", "onAction": { "type": "openUrl", "url": "https://github.com/JetBrains/kotlin" } },
                    { "title": "Copy", "onAction": { "type": "copy", "text": "git clone https://github.com/JetBrains/kotlin.git" } }
                  ]
                }
              ]
            }
        """.trimIndent()

        val plugin = LoadedPlugin(manifest, "", "github-search")
        val view = PluginJson.decodeFromString<PluginViewResultDto>(resultJson).toDomain(plugin)
        assertTrue(view is PluginViewResult.ListView)
        val listView = view as PluginViewResult.ListView
        assertEquals(1, listView.items.size)
        assertEquals("JetBrains/kotlin", listView.items.first().title)
        assertEquals(2, listView.items.first().actions.size)
    }
}
