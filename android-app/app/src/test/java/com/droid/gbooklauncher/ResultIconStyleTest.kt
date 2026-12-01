package com.droid.gbooklauncher

import com.droid.gbooklauncher.model.FilePreviewInfo
import com.droid.gbooklauncher.model.PaletteItem
import com.droid.gbooklauncher.model.ResultCategory
import com.droid.gbooklauncher.ui.components.BUILT_IN_ICON_PALETTES
import com.droid.gbooklauncher.ui.components.IconPaletteStyle
import com.droid.gbooklauncher.ui.components.ResultIconCategory
import com.droid.gbooklauncher.ui.components.SemanticIconColor
import com.droid.gbooklauncher.ui.components.classifyResultIconCategory
import com.droid.gbooklauncher.ui.components.classifyResultIconColor
import com.droid.gbooklauncher.ui.components.generateIconPalette
import com.droid.gbooklauncher.ui.components.parseCustomHexArgb
import com.droid.gbooklauncher.ui.components.resolveEffectiveIconKey
import com.droid.gbooklauncher.ui.components.resolveResultIconTint
import com.droid.gbooklauncher.ui.theme.InMemoryThemeStore
import com.droid.gbooklauncher.ui.theme.SavedIconPalette
import com.droid.gbooklauncher.ui.theme.ThemePreset
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ResultIconStyleTest {

    @Test
    fun defaultCategoriesAreStrictlyCappedAtSevenDistinctColors() {
        assertEquals(7, ResultIconCategory.entries.size)
        val defaultColors = ResultIconCategory.entries.map { it.defaultColor }.toSet()
        assertEquals(7, defaultColors.size)
        assertEquals(7, defaultColors.map { it.lightTintArgb }.toSet().size)
        assertEquals(7, defaultColors.map { it.darkTintArgb }.toSet().size)
    }

    @Test
    fun classifiesFilesByTypeIntoSevenSensibleColors() {
        // 1. Blue — Documents & PDFs
        assertEquals(SemanticIconColor.BLUE, classifyResultIconColor(fileItem("QuarterlyReport.pdf", "application/pdf")))
        assertEquals(SemanticIconColor.BLUE, classifyResultIconColor(fileItem("MeetingNotes.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")))
        assertEquals(SemanticIconColor.BLUE, classifyResultIconColor(fileItem("README.md", "text/markdown")))

        // 2. Green — Spreadsheets (CSV/XLSX) & Data
        assertEquals(SemanticIconColor.GREEN, classifyResultIconColor(fileItem("expenses.csv", "text/csv")))
        assertEquals(SemanticIconColor.GREEN, classifyResultIconColor(fileItem("budget.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")))
        assertEquals("spreadsheet", resolveEffectiveIconKey(fileItem("expenses.csv", "text/csv")))

        // 3. Orange — Videos & Audio
        assertEquals(SemanticIconColor.ORANGE, classifyResultIconColor(fileItem("demo.mp4", "video/mp4")))
        assertEquals(SemanticIconColor.ORANGE, classifyResultIconColor(fileItem("podcast.mp3", "audio/mpeg")))
        assertEquals("video", resolveEffectiveIconKey(fileItem("demo.mp4", "video/mp4")))
        assertEquals("audio", resolveEffectiveIconKey(fileItem("podcast.mp3", "audio/mpeg")))

        // 4. Rose — Images & Visual Design
        assertEquals(SemanticIconColor.ROSE, classifyResultIconColor(fileItem("screenshot.png", "image/png")))
        assertEquals(SemanticIconColor.ROSE, classifyResultIconColor(fileItem("logo.svg", "image/svg+xml")))

        // 5. Violet — Source Code & Extensions
        assertEquals(SemanticIconColor.VIOLET, classifyResultIconColor(fileItem("MainActivity.kt", "text/plain")))
        assertEquals(SemanticIconColor.VIOLET, classifyResultIconColor(fileItem("manifest.json", "application/json")))

        // 6. Amber — Folders & Archives
        val folderItem = PaletteItem(
            id = "folder-1",
            title = "Downloads",
            category = ResultCategory.FILE,
            filePreview = FilePreviewInfo(absolutePath = "/storage/emulated/0/Download", isDirectory = true),
            iconKey = "folder"
        )
        assertEquals(SemanticIconColor.AMBER, classifyResultIconColor(folderItem))
        assertEquals(SemanticIconColor.AMBER, classifyResultIconColor(fileItem("release.zip", "application/zip")))
        assertEquals("archive", resolveEffectiveIconKey(fileItem("release.zip", "application/zip")))

        // 7. Teal — System Actions, Shortcuts & Generic Fallback Files
        val wifiItem = PaletteItem(
            id = "sys-wifi",
            title = "Wi-Fi Settings",
            category = ResultCategory.SYSTEM_ACTION,
            iconKey = "wifi"
        )
        assertEquals(SemanticIconColor.TEAL, classifyResultIconColor(wifiItem))
        assertEquals(SemanticIconColor.TEAL, classifyResultIconColor(fileItem("unknown.bin", "application/octet-stream")))
    }

    @Test
    fun customCategoryColorOverridesApplyAndSurvivePresetSwitch() {
        val csv = fileItem("sales.csv", "text/csv")
        val doc = fileItem("notes.md", "text/markdown")
        assertEquals(ResultIconCategory.SPREADSHEETS, classifyResultIconCategory(csv))
        assertEquals(ResultIconCategory.DOCUMENTS, classifyResultIconCategory(doc))

        val overrides = mapOf(
            ResultIconCategory.SPREADSHEETS.name to SemanticIconColor.VIOLET.name,
            ResultIconCategory.DOCUMENTS.name to SemanticIconColor.GRAY.name
        )
        assertEquals(SemanticIconColor.VIOLET, classifyResultIconColor(csv, overrides))
        assertEquals(SemanticIconColor.GRAY, classifyResultIconColor(doc, overrides))
        // Non-overridden categories keep their defaults
        assertEquals(SemanticIconColor.ORANGE, classifyResultIconColor(fileItem("clip.mp4", "video/mp4"), overrides))

        // ThemeStore preserves custom category icon colors across theme presets, clears on reset
        val store = InMemoryThemeStore()
        store.update { it.copy(categoryIconColors = overrides) }
        store.applyPreset(ThemePreset.MIDNIGHT_OLED)
        assertEquals(overrides, store.themeConfig.value.categoryIconColors)

        store.reset()
        assertEquals(emptyMap<String, String>(), store.themeConfig.value.categoryIconColors)
    }

    @Test
    fun generatesCustomHexPalettesAndPersistsSavedPalettes() {
        // Built-in presets cover all 7 categories cleanly
        assertTrue(BUILT_IN_ICON_PALETTES.size >= 6)

        // Hex parser accepts #RGB and #RRGGBB, rejects invalid strings
        assertEquals(0xFFFF5500L, parseCustomHexArgb("#F50"))
        assertEquals(0xFF3B82F6L, parseCustomHexArgb("#3B82F6"))
        assertNull(parseCustomHexArgb("not-a-color"))

        // Harmony generator creates valid #RRGGBB colors for all 7 categories across every style
        for (style in IconPaletteStyle.entries) {
            val generated = generateIconPalette(seedHex = "#3B82F6", style = style)
            assertEquals(7, generated.size)
            for (cat in ResultIconCategory.entries) {
                val hex = generated[cat.name]
                assertNotNull(hex)
                assertNotNull(parseCustomHexArgb(hex))
            }
        }

        // Custom hex resolves with adaptive light/dark tint and no presetSwatch
        val csv = fileItem("sales.csv", "text/csv")
        val resolved = resolveResultIconTint(csv, mapOf(ResultIconCategory.SPREADSHEETS.name to "#FF6B6B"))
        assertEquals("#FF6B6B", resolved.hexString)
        assertNull(resolved.presetSwatch)

        // Saved custom palettes survive theme preset switching
        val saved = SavedIconPalette(
            id = "pal_1",
            name = "My Studio",
            colors = generateIconPalette(seedHex = "#10B981", style = IconPaletteStyle.PASTEL)
        )
        val store = InMemoryThemeStore()
        store.update { it.copy(savedIconPalettes = listOf(saved), categoryIconColors = saved.colors) }
        store.applyPreset(ThemePreset.AURORA_FROST)
        assertEquals(listOf(saved), store.themeConfig.value.savedIconPalettes)
        assertEquals(saved.colors, store.themeConfig.value.categoryIconColors)
    }

    @Test
    fun classifiesNonFileCategoriesConsistently() {
        val calc = PaletteItem(id = "calc", title = "42", category = ResultCategory.CALCULATOR, iconKey = "calculate")
        val web = PaletteItem(id = "web", title = "Google", category = ResultCategory.WEB_BANG, iconKey = "public")
        val ext = PaletteItem(id = "ext", title = "AI Quick Ask", category = ResultCategory.PLUGIN, iconKey = "extension")
        val designExt = PaletteItem(id = "ext2", title = "Gradient Studio", category = ResultCategory.PLUGIN, iconKey = "gradient")

        assertEquals(SemanticIconColor.GREEN, classifyResultIconColor(calc))
        assertEquals(SemanticIconColor.BLUE, classifyResultIconColor(web))
        assertEquals(SemanticIconColor.VIOLET, classifyResultIconColor(ext))
        assertEquals(SemanticIconColor.ROSE, classifyResultIconColor(designExt))
    }

    private fun fileItem(name: String, mime: String): PaletteItem = PaletteItem(
        id = "file-$name",
        title = name,
        category = ResultCategory.FILE,
        filePreview = FilePreviewInfo(
            absolutePath = "/storage/emulated/0/Download/$name",
            mimeType = mime,
            isDirectory = false
        ),
        iconKey = "insert_drive_file"
    )
}
