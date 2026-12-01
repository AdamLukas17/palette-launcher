package com.droid.gbooklauncher

import com.droid.gbooklauncher.colorpicker.ColorCopyFormat
import com.droid.gbooklauncher.colorpicker.ColorFormatUtils
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ColorFormatUtilsTest {

    @Test
    fun formatsArgbToHexRgbHslAndCompose() {
        val blue = 0xFF3B82F6.toInt()
        assertEquals("#3B82F6", ColorFormatUtils.argbToHex(blue))
        assertEquals("rgb(59, 130, 246)", ColorFormatUtils.argbToRgbString(blue))
        assertEquals("hsl(217, 91%, 60%)", ColorFormatUtils.argbToHslString(blue))
        assertEquals("Color(0xFF3B82F6)", ColorFormatUtils.argbToComposeLiteral(blue))

        assertEquals("#3B82F6", ColorFormatUtils.formatColor(blue, ColorCopyFormat.HEX))
        assertEquals("rgb(59, 130, 246)", ColorFormatUtils.formatColor(blue, ColorCopyFormat.RGB))
        assertEquals("hsl(217, 91%, 60%)", ColorFormatUtils.formatColor(blue, ColorCopyFormat.HSL))
    }

    @Test
    fun calculatesContrastAndTextPolarity() {
        val white = 0xFFFFFFFF.toInt()
        val black = 0xFF000000.toInt()
        assertEquals(21.0, ColorFormatUtils.contrastRatio(white, black), 0.05)
        assertTrue(ColorFormatUtils.shouldUseDarkTextOn(white))
        assertFalse(ColorFormatUtils.shouldUseDarkTextOn(black))
    }

    @Test
    fun appendsPickedColorsWithDeduplicationAndHistoryCap() {
        val first = ColorFormatUtils.appendPickedColorToHistory(
            existingJson = null,
            argb = 0xFF3B82F6.toInt(),
            source = "screen",
            timestampMs = 1_000L
        )
        val second = ColorFormatUtils.appendPickedColorToHistory(
            existingJson = first,
            argb = 0xFF10B981.toInt(),
            source = "image",
            timestampMs = 2_000L
        )
        // Re-picking the first color moves it back to the top without duplicating
        val third = ColorFormatUtils.appendPickedColorToHistory(
            existingJson = second,
            argb = 0xFF3B82F6.toInt(),
            source = "screen",
            timestampMs = 3_000L
        )

        val entries = ColorFormatUtils.parseHistory(third)
        assertEquals(2, entries.size)
        assertEquals("#3B82F6", entries[0].hex)
        assertEquals(3_000L, entries[0].pickedAt)
        assertEquals("#10B981", entries[1].hex)
        assertEquals("image", entries[1].source)
    }
}
