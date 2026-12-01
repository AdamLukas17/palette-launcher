package com.droid.gbooklauncher

import com.droid.gbooklauncher.ui.components.DesignerVisualParser
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DesignerVisualParserTest {

    @Test
    fun extractsHexColorsGradientsAndCubicBezier() {
        val gradMd = """
            # Aurora Gradient
            ```css
            background: linear-gradient(135deg, #3B82F6, #8B5CF6, #EC4899);
            ```
        """.trimIndent()
        val grad = DesignerVisualParser.extractGradient(gradMd)
        assertNotNull(grad)
        assertEquals(135f, grad!!.angleDeg, 0.01f)
        assertEquals(3, grad.colorsArgb.size)
        assertEquals("#3B82F6", DesignerVisualParser.formatHex(grad.colorsArgb[0]))

        val easeMd = "Material 3 Emphasized — `cubic-bezier(0.2, 0.0, 0.0, 1.0)` over 500ms"
        val curve = DesignerVisualParser.extractCubicBezier(easeMd)
        assertNotNull(curve)
        assertEquals(0.2f, curve!!.x1, 0.001f)
        assertEquals(500, curve.durationMs)
    }

    @Test
    fun extractsDimensionsGridRadiiAndSvgPaths() {
        val dims = DesignerVisualParser.extractDimensions("YouTube Thumbnail", "1280 × 720 px (16:9)")
        assertNotNull(dims)
        assertEquals(1280f, dims!!.width, 0.01f)
        assertEquals(720f, dims.height, 0.01f)

        val grid = DesignerVisualParser.extractGridSpec("Desktop 1440 Grid", "12 columns, gutter 24px, margin 80px")
        assertEquals(1440, grid.canvasWidth)
        assertEquals(12, grid.columns)
        assertEquals(24, grid.gutter)
        assertEquals(80, grid.margin)

        val radius = DesignerVisualParser.extractRadiusPair("Concentric 24/8", "Outer: 24px, Padding: 8px")
        assertEquals(24f, radius.outerRadius, 0.01f)
        assertEquals(8f, radius.padding, 0.01f)

        val svgMd = """<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>"""
        val svg = DesignerVisualParser.extractSvgSpec(svgMd)
        assertNotNull(svg)
        assertEquals(2, svg!!.paths.size)
        assertTrue(svg.isStroke)
        assertEquals(2f, svg.strokeWidth, 0.01f)
    }

    @Test
    fun extractsDistinctGlassAndShadowPresets() {
        val darkGlassMd = """
            # Frosted Dark
            ```css
            background: rgba(15, 23, 42, 0.68);
            backdrop-filter: blur(24px) saturate(160%);
            border: 1px solid rgba(255, 255, 255, 0.14);
            border-radius: 24px;
            ```
        """.trimIndent()
        val darkGlass = DesignerVisualParser.extractGlassSpec("Frosted Dark", darkGlassMd)
        assertTrue(darkGlass.isDarkSurface)
        assertEquals(24, darkGlass.blurPx)
        assertEquals(160, darkGlass.saturationPct)
        assertEquals(24f, darkGlass.radiusPx, 0.01f)

        val pillGlassMd = """
            # Crystal Pill
            ```css
            background: rgba(255, 255, 255, 0.42);
            backdrop-filter: blur(16px) saturate(200%);
            border-radius: 9999px;
            ```
        """.trimIndent()
        val pillGlass = DesignerVisualParser.extractGlassSpec("Crystal Pill", pillGlassMd)
        assertEquals(9999f, pillGlass.radiusPx, 0.01f)
        assertEquals(16, pillGlass.blurPx)

        val brutalistShadow = DesignerVisualParser.extractShadowSpec(
            "Neo-Brutalist Hard Shadow",
            "box-shadow: 6px 6px 0px #0F172A;"
        )
        assertTrue(brutalistShadow.isBrutalist)
        assertEquals(6f, brutalistShadow.offsetX, 0.01f)
        assertEquals(6f, brutalistShadow.offsetY, 0.01f)

        assertEquals(24f, DesignerVisualParser.extractPrimaryPixelSize("24dp", "24dp -> 48px")!!, 0.01f)

        val cvdMd = """
            | **Protanopia** | `#766C42` vs `#C6B355` | 36.9 | 2.50:1 | **Safe** |
            | **Deuteranopia** | `#A0913E` vs `#B5A766` | 12.8 | 1.31:1 | **Collision** |
        """.trimIndent()
        val cvdRows = DesignerVisualParser.extractCvdProfiles("Error Red vs Success Green (#EF4444 vs #22C55E)", cvdMd)
        assertEquals(3, cvdRows.size)
        assertEquals("Normal", cvdRows[0].profileName)
        assertEquals("Collision", cvdRows[2].status)

        val concentricGlass = DesignerVisualParser.extractGlassSpec(
            "Inner Radius: 16px  (Outer 24px − Padding 8px)",
            "Outer: 24px, Padding: 8px"
        )
        assertTrue(concentricGlass.isConcentric)
    }
}
