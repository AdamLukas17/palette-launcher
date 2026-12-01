package com.droid.gbooklauncher

import com.droid.gbooklauncher.evaluator.InlineEvaluator
import com.droid.gbooklauncher.model.ActionTarget
import com.droid.gbooklauncher.model.ResultCategory
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class InlineEvaluatorTest {

    private val evaluator = InlineEvaluator()

    @Test
    fun evaluatesArithmeticExpressions() {
        val item = evaluator.evaluate("(185 * 1.6) / 2")
        assertNotNull(item)
        assertEquals("148", item!!.title)
        assertEquals(ResultCategory.CALCULATOR, item.category)
        val primaryTarget = item.actions.first().target as ActionTarget.CopyText
        assertEquals("148", primaryTarget.text)

        assertEquals("12", evaluator.evaluate("sqrt(144)")?.title)
        assertEquals("1024", evaluator.evaluate("2^10")?.title)
        assertEquals("-5", evaluator.evaluate("10 - 15")?.title)
    }

    @Test
    fun rejectsDivisionByZeroAndPlainWords() {
        assertNull(evaluator.evaluate("10 / 0"))
        assertNull(evaluator.evaluate("chrome"))
        assertNull(evaluator.evaluate("notes"))
        assertNull(evaluator.evaluate(""))
    }

    @Test
    fun evaluatesUnitConversions() {
        val miles = evaluator.evaluate("10 miles to km")
        assertNotNull(miles)
        assertEquals("16.0934 km", miles!!.title)

        val temp = evaluator.evaluate("72 f to c")
        assertNotNull(temp)
        assertEquals("22.2222 °C", temp!!.title)

        val data = evaluator.evaluate("512 mb to gb")
        assertNotNull(data)
        assertEquals("0.5 GB", data!!.title)

        // Incompatible dimensions must return null
        assertNull(evaluator.evaluate("10 km to kg"))
    }

    @Test
    fun evaluatesHexColorWithSwatchAndConversions() {
        val color = evaluator.evaluate("#FF5722")
        assertNotNull(color)
        assertEquals("#FF5722", color!!.title)
        assertEquals(0xFFFF5722L, color.colorSwatchArgb)
        assertTrue(color.subtitle!!.contains("rgb(255, 87, 34)"))
        assertTrue(color.detailMarkdown!!.contains("hsl("))

        val shortHex = evaluator.evaluate("#0f8")
        assertNotNull(shortHex)
        assertEquals("#00FF88", shortHex!!.title)
    }
}
