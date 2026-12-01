package com.droid.gbooklauncher

import com.droid.gbooklauncher.colorpicker.RulerCopyFormat
import com.droid.gbooklauncher.colorpicker.RulerMathUtils
import org.junit.Assert.assertEquals
import org.junit.Test

class RulerMathUtilsTest {

    @Test
    fun computesDimensionsDpDiagonalAndAspectRatio() {
        val m = RulerMathUtils.computeMeasurement(
            x1 = 100,
            y1 = 200,
            x2 = 420,
            y2 = 380,
            density = 2.0f,
            measuredAt = 1234L
        )
        assertEquals(320, m.widthPx)
        assertEquals(180, m.heightPx)
        assertEquals(160, m.widthDp)
        assertEquals(90, m.heightDp)
        assertEquals(367, m.diagonalPx)
        assertEquals("16:9", m.aspectRatio)

        assertEquals("320 × 180 px", RulerMathUtils.formatForCopy(m, RulerCopyFormat.PX))
        assertEquals("160 × 90 dp", RulerMathUtils.formatForCopy(m, RulerCopyFormat.DP))
        assertEquals("width: 320px; height: 180px;", RulerMathUtils.formatForCopy(m, RulerCopyFormat.CSS))
    }

    @Test
    fun appendsAndParsesMeasurementHistory() {
        val m1 = RulerMathUtils.computeMeasurement(0, 0, 100, 100, 1f, 1000L)
        val m2 = RulerMathUtils.computeMeasurement(10, 20, 90, 60, 2f, 2000L)
        val json1 = RulerMathUtils.appendMeasurementToHistory(null, m1)
        val json2 = RulerMathUtils.appendMeasurementToHistory(json1, m2)
        val parsed = RulerMathUtils.parseHistory(json2)
        assertEquals(2, parsed.size)
        assertEquals(80, parsed[0].widthPx)
        assertEquals("2:1", parsed[0].aspectRatio)
        assertEquals(100, parsed[1].widthPx)
        assertEquals("1:1", parsed[1].aspectRatio)
    }
}
