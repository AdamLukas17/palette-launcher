package com.droid.gbooklauncher.evaluator

import com.droid.gbooklauncher.model.ActionTarget
import com.droid.gbooklauncher.model.PaletteAction
import com.droid.gbooklauncher.model.PaletteItem
import com.droid.gbooklauncher.model.ResultCategory
import java.math.BigDecimal
import java.math.RoundingMode
import java.util.Locale
import kotlin.math.PI
import kotlin.math.E
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.ln
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.round
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.math.tan

/**
 * Pure-Kotlin instant evaluator for:
 *  - Hex color codes (#RGB, #RRGGBB, #AARRGGBB) with live swatch & RGB/HSL conversions
 *  - Common unit conversions (length, mass, temperature, data, volume, speed, time)
 *  - Arithmetic expressions ((185 * 1.6) / 2, sqrt(144), 2^10, etc.)
 */
class InlineEvaluator {

    fun evaluate(rawQuery: String): PaletteItem? {
        val query = rawQuery.trim()
        if (query.isEmpty()) return null

        evaluateHexColor(query)?.let { return it }
        evaluateUnitConversion(query)?.let { return it }
        evaluateMathExpression(query)?.let { return it }
        return null
    }

    // -------------------------------------------------------------------------
    // 1. Hex Color Evaluator
    // -------------------------------------------------------------------------

    private val hexRegex = Regex("^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$")

    internal fun evaluateHexColor(query: String): PaletteItem? {
        val match = hexRegex.matchEntire(query) ?: return null
        val hex = match.groupValues[1].uppercase(Locale.US)

        val (a, r, g, b) = when (hex.length) {
            3 -> {
                val rN = hex[0].digitToInt(16) * 17
                val gN = hex[1].digitToInt(16) * 17
                val bN = hex[2].digitToInt(16) * 17
                intArrayOf(255, rN, gN, bN)
            }
            6 -> {
                val rN = hex.substring(0, 2).toInt(16)
                val gN = hex.substring(2, 4).toInt(16)
                val bN = hex.substring(4, 6).toInt(16)
                intArrayOf(255, rN, gN, bN)
            }
            8 -> {
                val aN = hex.substring(0, 2).toInt(16)
                val rN = hex.substring(2, 4).toInt(16)
                val gN = hex.substring(4, 6).toInt(16)
                val bN = hex.substring(6, 8).toInt(16)
                intArrayOf(aN, rN, gN, bN)
            }
            else -> return null
        }

        val argb: Long = ((a.toLong() and 0xFF) shl 24) or
            ((r.toLong() and 0xFF) shl 16) or
            ((g.toLong() and 0xFF) shl 8) or
            (b.toLong() and 0xFF)

        val canonicalHex = if (hex.length == 8) {
            String.format(Locale.US, "#%02X%02X%02X%02X", a, r, g, b)
        } else {
            String.format(Locale.US, "#%02X%02X%02X", r, g, b)
        }
        val rgbText = if (a < 255) {
            String.format(Locale.US, "rgba(%d, %d, %d, %.2f)", r, g, b, a / 255.0)
        } else {
            "rgb($r, $g, $b)"
        }
        val (h, s, l) = rgbToHsl(r, g, b)
        val hslText = "hsl($h, $s%, $l%)"
        val kotlinColor = String.format(Locale.US, "Color(0x%08X)", argb)

        val detailMarkdown = buildString {
            appendLine("# Color $canonicalHex")
            appendLine()
            appendLine("- **HEX:** `$canonicalHex`")
            appendLine("- **RGB:** `$rgbText`")
            appendLine("- **HSL:** `$hslText`")
            appendLine("- **Compose:** `$kotlinColor`")
            appendLine()
            appendLine("Press **Enter** to copy `$canonicalHex`, or **Ctrl+K** for RGB/HSL/Compose formats.")
        }

        return PaletteItem(
            id = "eval-color-$canonicalHex",
            title = canonicalHex,
            subtitle = "$rgbText  ·  $hslText",
            category = ResultCategory.CALCULATOR,
            score = 1200,
            accessories = listOf("Color"),
            detailMarkdown = detailMarkdown,
            colorSwatchArgb = argb,
            iconKey = "palette",
            actions = listOf(
                PaletteAction(
                    title = "Copy HEX ($canonicalHex)",
                    shortcut = "↵",
                    target = ActionTarget.CopyText(canonicalHex, "Copied $canonicalHex")
                ),
                PaletteAction(
                    title = "Copy RGB ($rgbText)",
                    shortcut = "Ctrl+R",
                    target = ActionTarget.CopyText(rgbText, "Copied $rgbText")
                ),
                PaletteAction(
                    title = "Copy HSL ($hslText)",
                    shortcut = "Ctrl+H",
                    target = ActionTarget.CopyText(hslText, "Copied $hslText")
                ),
                PaletteAction(
                    title = "Copy Compose Color",
                    shortcut = "Ctrl+M",
                    target = ActionTarget.CopyText(kotlinColor, "Copied $kotlinColor")
                )
            )
        )
    }

    private fun rgbToHsl(r: Int, g: Int, b: Int): Triple<Int, Int, Int> {
        val rf = r / 255.0
        val gf = g / 255.0
        val bf = b / 255.0
        val maxVal = max(rf, max(gf, bf))
        val minVal = min(rf, min(gf, bf))
        val delta = maxVal - minVal
        val l = (maxVal + minVal) / 2.0

        val s = if (delta == 0.0) {
            0.0
        } else {
            delta / (1.0 - abs(2.0 * l - 1.0))
        }

        val h = when {
            delta == 0.0 -> 0.0
            maxVal == rf -> 60.0 * (((gf - bf) / delta) % 6.0)
            maxVal == gf -> 60.0 * (((bf - rf) / delta) + 2.0)
            else -> 60.0 * (((rf - gf) / delta) + 4.0)
        }.let { if (it < 0) it + 360.0 else it }

        return Triple(
            round(h).toInt(),
            round(s * 100.0).toInt(),
            round(l * 100.0).toInt()
        )
    }

    // -------------------------------------------------------------------------
    // 2. Unit Conversion Evaluator
    // -------------------------------------------------------------------------

    private val conversionRegex = Regex(
        pattern = "^(-?\\d+(?:\\.\\d+)?)\\s*([a-zA-Z°/]+)\\s+(?:to|in|->|as)\\s+([a-zA-Z°/]+)$",
        option = RegexOption.IGNORE_CASE
    )

    private enum class Dimension { LENGTH, MASS, TEMPERATURE, DATA, VOLUME, SPEED, TIME }

    private data class UnitDef(
        val dimension: Dimension,
        val displaySymbol: String,
        val toBaseFactor: Double = 1.0
    )

    private val units: Map<String, UnitDef> = mapOf(
        // Length (base: meter)
        "mm" to UnitDef(Dimension.LENGTH, "mm", 0.001),
        "millimeter" to UnitDef(Dimension.LENGTH, "mm", 0.001),
        "millimeters" to UnitDef(Dimension.LENGTH, "mm", 0.001),
        "cm" to UnitDef(Dimension.LENGTH, "cm", 0.01),
        "centimeter" to UnitDef(Dimension.LENGTH, "cm", 0.01),
        "centimeters" to UnitDef(Dimension.LENGTH, "cm", 0.01),
        "m" to UnitDef(Dimension.LENGTH, "m", 1.0),
        "meter" to UnitDef(Dimension.LENGTH, "m", 1.0),
        "meters" to UnitDef(Dimension.LENGTH, "m", 1.0),
        "km" to UnitDef(Dimension.LENGTH, "km", 1000.0),
        "kilometer" to UnitDef(Dimension.LENGTH, "km", 1000.0),
        "kilometers" to UnitDef(Dimension.LENGTH, "km", 1000.0),
        "in" to UnitDef(Dimension.LENGTH, "in", 0.0254),
        "inch" to UnitDef(Dimension.LENGTH, "in", 0.0254),
        "inches" to UnitDef(Dimension.LENGTH, "in", 0.0254),
        "ft" to UnitDef(Dimension.LENGTH, "ft", 0.3048),
        "foot" to UnitDef(Dimension.LENGTH, "ft", 0.3048),
        "feet" to UnitDef(Dimension.LENGTH, "ft", 0.3048),
        "yd" to UnitDef(Dimension.LENGTH, "yd", 0.9144),
        "yard" to UnitDef(Dimension.LENGTH, "yd", 0.9144),
        "yards" to UnitDef(Dimension.LENGTH, "yd", 0.9144),
        "mi" to UnitDef(Dimension.LENGTH, "mi", 1609.344),
        "mile" to UnitDef(Dimension.LENGTH, "mi", 1609.344),
        "miles" to UnitDef(Dimension.LENGTH, "mi", 1609.344),

        // Mass (base: kilogram)
        "mg" to UnitDef(Dimension.MASS, "mg", 1e-6),
        "g" to UnitDef(Dimension.MASS, "g", 0.001),
        "gram" to UnitDef(Dimension.MASS, "g", 0.001),
        "grams" to UnitDef(Dimension.MASS, "g", 0.001),
        "kg" to UnitDef(Dimension.MASS, "kg", 1.0),
        "kilogram" to UnitDef(Dimension.MASS, "kg", 1.0),
        "kilograms" to UnitDef(Dimension.MASS, "kg", 1.0),
        "oz" to UnitDef(Dimension.MASS, "oz", 0.028349523125),
        "ounce" to UnitDef(Dimension.MASS, "oz", 0.028349523125),
        "ounces" to UnitDef(Dimension.MASS, "oz", 0.028349523125),
        "lb" to UnitDef(Dimension.MASS, "lb", 0.45359237),
        "lbs" to UnitDef(Dimension.MASS, "lb", 0.45359237),
        "pound" to UnitDef(Dimension.MASS, "lb", 0.45359237),
        "pounds" to UnitDef(Dimension.MASS, "lb", 0.45359237),

        // Temperature
        "c" to UnitDef(Dimension.TEMPERATURE, "°C"),
        "°c" to UnitDef(Dimension.TEMPERATURE, "°C"),
        "celsius" to UnitDef(Dimension.TEMPERATURE, "°C"),
        "f" to UnitDef(Dimension.TEMPERATURE, "°F"),
        "°f" to UnitDef(Dimension.TEMPERATURE, "°F"),
        "fahrenheit" to UnitDef(Dimension.TEMPERATURE, "°F"),
        "k" to UnitDef(Dimension.TEMPERATURE, "K"),
        "kelvin" to UnitDef(Dimension.TEMPERATURE, "K"),

        // Data (base: byte, decimal/binary standard 1024)
        "b" to UnitDef(Dimension.DATA, "B", 1.0),
        "byte" to UnitDef(Dimension.DATA, "B", 1.0),
        "bytes" to UnitDef(Dimension.DATA, "B", 1.0),
        "kb" to UnitDef(Dimension.DATA, "KB", 1024.0),
        "mb" to UnitDef(Dimension.DATA, "MB", 1024.0 * 1024.0),
        "gb" to UnitDef(Dimension.DATA, "GB", 1024.0 * 1024.0 * 1024.0),
        "tb" to UnitDef(Dimension.DATA, "TB", 1024.0 * 1024.0 * 1024.0 * 1024.0),

        // Volume (base: liter)
        "ml" to UnitDef(Dimension.VOLUME, "mL", 0.001),
        "l" to UnitDef(Dimension.VOLUME, "L", 1.0),
        "liter" to UnitDef(Dimension.VOLUME, "L", 1.0),
        "liters" to UnitDef(Dimension.VOLUME, "L", 1.0),
        "gal" to UnitDef(Dimension.VOLUME, "gal", 3.785411784),
        "gallon" to UnitDef(Dimension.VOLUME, "gal", 3.785411784),
        "gallons" to UnitDef(Dimension.VOLUME, "gal", 3.785411784),
        "cup" to UnitDef(Dimension.VOLUME, "cup", 0.2365882365),
        "cups" to UnitDef(Dimension.VOLUME, "cup", 0.2365882365),
        "floz" to UnitDef(Dimension.VOLUME, "fl oz", 0.0295735295625),

        // Speed (base: m/s)
        "m/s" to UnitDef(Dimension.SPEED, "m/s", 1.0),
        "mps" to UnitDef(Dimension.SPEED, "m/s", 1.0),
        "km/h" to UnitDef(Dimension.SPEED, "km/h", 1.0 / 3.6),
        "kph" to UnitDef(Dimension.SPEED, "km/h", 1.0 / 3.6),
        "kmh" to UnitDef(Dimension.SPEED, "km/h", 1.0 / 3.6),
        "mph" to UnitDef(Dimension.SPEED, "mph", 0.44704),
        "knot" to UnitDef(Dimension.SPEED, "kn", 0.514444),
        "knots" to UnitDef(Dimension.SPEED, "kn", 0.514444),

        // Time (base: seconds)
        "ms" to UnitDef(Dimension.TIME, "ms", 0.001),
        "s" to UnitDef(Dimension.TIME, "s", 1.0),
        "sec" to UnitDef(Dimension.TIME, "s", 1.0),
        "seconds" to UnitDef(Dimension.TIME, "s", 1.0),
        "min" to UnitDef(Dimension.TIME, "min", 60.0),
        "mins" to UnitDef(Dimension.TIME, "min", 60.0),
        "minutes" to UnitDef(Dimension.TIME, "min", 60.0),
        "hr" to UnitDef(Dimension.TIME, "hr", 3600.0),
        "hrs" to UnitDef(Dimension.TIME, "hr", 3600.0),
        "hour" to UnitDef(Dimension.TIME, "hr", 3600.0),
        "hours" to UnitDef(Dimension.TIME, "hr", 3600.0),
        "day" to UnitDef(Dimension.TIME, "days", 86400.0),
        "days" to UnitDef(Dimension.TIME, "days", 86400.0)
    )

    internal fun evaluateUnitConversion(query: String): PaletteItem? {
        val match = conversionRegex.matchEntire(query) ?: return null
        val value = match.groupValues[1].toDoubleOrNull() ?: return null
        val fromKey = match.groupValues[2].lowercase(Locale.US)
        val toKey = match.groupValues[3].lowercase(Locale.US)

        val fromUnit = units[fromKey] ?: return null
        val toUnit = units[toKey] ?: return null
        if (fromUnit.dimension != toUnit.dimension) return null

        val converted = if (fromUnit.dimension == Dimension.TEMPERATURE) {
            convertTemperature(value, fromUnit.displaySymbol, toUnit.displaySymbol)
        } else {
            (value * fromUnit.toBaseFactor) / toUnit.toBaseFactor
        }

        if (!converted.isFinite()) return null

        val formattedResult = formatNumber(converted, maxScale = 4)
        val formattedInput = formatNumber(value, maxScale = 4)
        val displayValue = "$formattedResult ${toUnit.displaySymbol}"

        return PaletteItem(
            id = "eval-unit-$query",
            title = displayValue,
            subtitle = "$formattedInput ${fromUnit.displaySymbol} = $displayValue",
            category = ResultCategory.CALCULATOR,
            score = 1200,
            accessories = listOf("Convert", "↵ Copy"),
            iconKey = "swap_horiz",
            actions = listOf(
                PaletteAction(
                    title = "Copy Result ($displayValue)",
                    shortcut = "↵",
                    target = ActionTarget.CopyText(displayValue, "Copied $displayValue")
                ),
                PaletteAction(
                    title = "Copy Number Only ($formattedResult)",
                    shortcut = "Ctrl+C",
                    target = ActionTarget.CopyText(formattedResult, "Copied $formattedResult")
                )
            )
        )
    }

    private fun convertTemperature(value: Double, from: String, to: String): Double {
        val celsius = when (from) {
            "°C" -> value
            "°F" -> (value - 32.0) * 5.0 / 9.0
            "K" -> value - 273.15
            else -> return Double.NaN
        }
        return when (to) {
            "°C" -> celsius
            "°F" -> celsius * 9.0 / 5.0 + 32.0
            "K" -> celsius + 273.15
            else -> Double.NaN
        }
    }

    // -------------------------------------------------------------------------
    // 3. Arithmetic Expression Parser & Evaluator
    // -------------------------------------------------------------------------

    private val allowedMathChars = Regex("^[0-9a-zA-Z.+\\-*/%^()\\s,]+$")
    private val hasOperatorOrFunction = Regex("[+\\-*/%^()]|\\b(sqrt|sin|cos|tan|abs|round|floor|ceil|log|ln|pi|e)\\b", RegexOption.IGNORE_CASE)

    internal fun evaluateMathExpression(query: String): PaletteItem? {
        if (!allowedMathChars.matches(query)) return null
        if (!hasOperatorOrFunction.containsMatchIn(query)) return null
        // Avoid interpreting plain English words like "chrome" or "notes" as math
        if (query.all { it.isLetter() || it.isWhitespace() } &&
            query.lowercase(Locale.US) !in setOf("pi", "e")
        ) {
            return null
        }

        val value = try {
            ExpressionParser(query).parse()
        } catch (_: IllegalArgumentException) {
            return null
        }

        if (!value.isFinite()) return null

        val formatted = formatNumber(value, maxScale = 6)
        return PaletteItem(
            id = "eval-math-$query",
            title = formatted,
            subtitle = "$query = $formatted",
            category = ResultCategory.CALCULATOR,
            score = 1200,
            accessories = listOf("Calculator", "↵ Copy"),
            iconKey = "calculate",
            actions = listOf(
                PaletteAction(
                    title = "Copy Result ($formatted)",
                    shortcut = "↵",
                    target = ActionTarget.CopyText(formatted, "Copied $formatted")
                ),
                PaletteAction(
                    title = "Copy Full Equation",
                    shortcut = "Ctrl+C",
                    target = ActionTarget.CopyText("$query = $formatted", "Copied equation")
                )
            )
        )
    }

    private fun formatNumber(value: Double, maxScale: Int): String {
        if (value == 0.0) return "0"
        val bd = BigDecimal.valueOf(value)
            .setScale(maxScale, RoundingMode.HALF_UP)
            .stripTrailingZeros()
        return bd.toPlainString()
    }

    /**
     * Safe recursive-descent math expression parser.
     * Grammar:
     *   expr   := term (('+' | '-') term)*
     *   term   := power (('*' | '/' | '%') power)*
     *   power  := unary ('^' power)?
     *   unary  := ('+' | '-') unary | primary
     *   primary:= NUMBER | IDENT '(' expr ')' | CONST | '(' expr ')'
     */
    private class ExpressionParser(private val input: String) {
        private var pos = 0

        fun parse(): Double {
            val result = parseExpr()
            skipSpaces()
            if (pos != input.length) {
                throw IllegalArgumentException("Unexpected trailing token at $pos")
            }
            return result
        }

        private fun skipSpaces() {
            while (pos < input.length && input[pos].isWhitespace()) pos++
        }

        private fun parseExpr(): Double {
            var left = parseTerm()
            while (true) {
                skipSpaces()
                if (pos >= input.length) break
                when (input[pos]) {
                    '+' -> {
                        pos++
                        left += parseTerm()
                    }
                    '-' -> {
                        pos++
                        left -= parseTerm()
                    }
                    else -> break
                }
            }
            return left
        }

        private fun parseTerm(): Double {
            var left = parsePower()
            while (true) {
                skipSpaces()
                if (pos >= input.length) break
                when (input[pos]) {
                    '*' -> {
                        pos++
                        left *= parsePower()
                    }
                    '/' -> {
                        pos++
                        val right = parsePower()
                        if (right == 0.0) throw IllegalArgumentException("Division by zero")
                        left /= right
                    }
                    '%' -> {
                        pos++
                        val right = parsePower()
                        if (right == 0.0) throw IllegalArgumentException("Modulo by zero")
                        left %= right
                    }
                    else -> break
                }
            }
            return left
        }

        private fun parsePower(): Double {
            val base = parseUnary()
            skipSpaces()
            if (pos < input.length && input[pos] == '^') {
                pos++
                val exp = parsePower()
                return base.pow(exp)
            }
            return base
        }

        private fun parseUnary(): Double {
            skipSpaces()
            if (pos >= input.length) throw IllegalArgumentException("Unexpected end of expression")
            return when (input[pos]) {
                '+' -> {
                    pos++
                    parseUnary()
                }
                '-' -> {
                    pos++
                    -parseUnary()
                }
                else -> parsePrimary()
            }
        }

        private fun parsePrimary(): Double {
            skipSpaces()
            if (pos >= input.length) throw IllegalArgumentException("Unexpected end of expression")
            val c = input[pos]
            if (c == '(') {
                pos++
                val inner = parseExpr()
                skipSpaces()
                if (pos >= input.length || input[pos] != ')') {
                    throw IllegalArgumentException("Missing closing parenthesis")
                }
                pos++
                return inner
            }

            if (c.isDigit() || c == '.') {
                val start = pos
                while (pos < input.length && (input[pos].isDigit() || input[pos] == '.')) pos++
                val numStr = input.substring(start, pos)
                return numStr.toDoubleOrNull()
                    ?: throw IllegalArgumentException("Invalid number: $numStr")
            }

            if (c.isLetter()) {
                val start = pos
                while (pos < input.length && input[pos].isLetter()) pos++
                val ident = input.substring(start, pos).lowercase(Locale.US)
                skipSpaces()
                if (pos < input.length && input[pos] == '(') {
                    pos++
                    val arg = parseExpr()
                    skipSpaces()
                    if (pos >= input.length || input[pos] != ')') {
                        throw IllegalArgumentException("Missing ')' after function $ident")
                    }
                    pos++
                    return when (ident) {
                        "sqrt" -> sqrt(arg)
                        "sin" -> sin(arg)
                        "cos" -> cos(arg)
                        "tan" -> tan(arg)
                        "abs" -> abs(arg)
                        "round" -> round(arg)
                        "floor" -> floor(arg)
                        "ceil" -> ceil(arg)
                        "log" -> log10(arg)
                        "ln" -> ln(arg)
                        else -> throw IllegalArgumentException("Unknown function: $ident")
                    }
                }
                return when (ident) {
                    "pi" -> PI
                    "e" -> E
                    else -> throw IllegalArgumentException("Unknown identifier: $ident")
                }
            }

            throw IllegalArgumentException("Unexpected char: $c")
        }
    }
}
