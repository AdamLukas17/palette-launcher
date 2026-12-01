package com.droid.gbooklauncher

import com.droid.gbooklauncher.ui.theme.AccentColorOption
import com.droid.gbooklauncher.ui.theme.CornerStyle
import com.droid.gbooklauncher.ui.theme.InMemoryThemeStore
import com.droid.gbooklauncher.ui.theme.LeadingIconStyle
import com.droid.gbooklauncher.ui.theme.PaletteThemeConfig
import com.droid.gbooklauncher.ui.theme.ThemePreset
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

class PaletteThemeConfigTest {

    @Test
    fun presetApplicationAndClampingWorkCorrectly() {
        val store = InMemoryThemeStore()
        store.applyPreset(ThemePreset.TERMINAL_NOIR)

        assertEquals(ThemePreset.TERMINAL_NOIR, store.themeConfig.value.preset)
        assertEquals(AccentColorOption.EMERALD, store.themeConfig.value.accent)
        assertEquals(CornerStyle.SHARP, store.themeConfig.value.cornerStyle)
        assertEquals(LeadingIconStyle.COMMAND, store.themeConfig.value.leadingIcon)

        store.update {
            it.copy(
                glassOpacity = 0.05f,
                blurRadius = 999,
                backdropDim = -1f,
                showFooterHints = false
            )
        }
        val clamped = store.themeConfig.value
        assertEquals(0.45f, clamped.glassOpacity, 0.001f)
        assertEquals(120, clamped.blurRadius)
        assertEquals(0.0f, clamped.backdropDim, 0.001f)
        assertFalse(clamped.showFooterHints)

        val encoded = Json.encodeToString(clamped)
        val decoded = Json.decodeFromString<PaletteThemeConfig>(encoded)
        assertEquals(clamped, decoded)

        store.reset()
        assertEquals(ThemePreset.LIQUID_GLASS, store.themeConfig.value.preset)
    }
}
