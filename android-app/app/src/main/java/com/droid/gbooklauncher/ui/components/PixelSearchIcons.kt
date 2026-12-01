package com.droid.gbooklauncher.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * Pixel smooth 4-color gradient "G" emblem drawn natively on Compose Canvas
 * so it stays razor-sharp at every display density.
 */
@Composable
fun PixelGoogleGIcon(
    modifier: Modifier = Modifier,
    size: Dp = 24.dp
) {
    Canvas(
        modifier = modifier
            .size(size)
            .semantics { contentDescription = "Search" }
    ) {
        val w = this.size.width
        val h = this.size.height
        val strokeWidth = w * 0.21f
        val inset = strokeWidth / 2f + w * 0.04f
        val arcSize = Size(w - inset * 2f, h - inset * 2f)
        val topLeft = Offset(inset, inset)
        val center = Offset(w / 2f, h / 2f)

        // Smooth Pixel gradient flowing clockwise from 3 o'clock:
        // Blue -> Green -> Yellow -> Orange/Red -> Blue
        val sweepBrush = Brush.sweepGradient(
            colorStops = arrayOf(
                0.00f to Color(0xFF4285F4), // Blue (right / crossbar)
                0.15f to Color(0xFF34A853), // Green (bottom-right)
                0.36f to Color(0xFF34A853), // Green (bottom)
                0.50f to Color(0xFFFBBC05), // Yellow (bottom-left)
                0.62f to Color(0xFFEA4335), // Red (top-left)
                0.84f to Color(0xFFEA4335), // Red (top)
                0.93f to Color(0xFF4285F4), // Blend into Blue
                1.00f to Color(0xFF4285F4)
            ),
            center = center
        )

        // Main open "G" ring (from ~2° clockwise around to ~316°)
        drawArc(
            brush = sweepBrush,
            startAngle = -2f,
            sweepAngle = 318f,
            useCenter = false,
            topLeft = topLeft,
            size = arcSize,
            style = Stroke(width = strokeWidth, cap = StrokeCap.Butt)
        )

        // Horizontal blue crossbar of the "G"
        val barTop = center.y - strokeWidth / 2f
        val barLeft = center.x + w * 0.01f
        val barRight = w - w * 0.04f
        drawRect(
            color = Color(0xFF4285F4),
            topLeft = Offset(barLeft, barTop),
            size = Size(barRight - barLeft, strokeWidth)
        )
    }
}

/**
 * Pixel 5-bar rounded audio/AI waveform icon (short, medium, tall, medium, short).
 */
@Composable
fun PixelWaveformIcon(
    tint: Color,
    modifier: Modifier = Modifier,
    size: Dp = 22.dp
) {
    Canvas(
        modifier = modifier
            .size(size)
            .semantics { contentDescription = "Voice Assist" }
    ) {
        val w = this.size.width
        val h = this.size.height
        val barWidth = w * 0.11f
        val radius = CornerRadius(barWidth / 2f, barWidth / 2f)
        val heights = floatArrayOf(0.24f, 0.56f, 0.88f, 0.56f, 0.24f)
        val xFractions = floatArrayOf(0.10f, 0.30f, 0.50f, 0.70f, 0.90f)

        for (i in heights.indices) {
            val barH = h * heights[i]
            val left = w * xFractions[i] - barWidth / 2f
            val top = (h - barH) / 2f
            drawRoundRect(
                color = tint,
                topLeft = Offset(left, top),
                size = Size(barWidth, barH),
                cornerRadius = radius
            )
        }
    }
}

/**
 * Pixel Google Lens viewfinder icon (rounded bracket frame, top camera notch,
 * center lens dot, and bottom-right accent dot).
 */
@Composable
fun PixelLensIcon(
    tint: Color,
    modifier: Modifier = Modifier,
    size: Dp = 22.dp
) {
    Canvas(
        modifier = modifier
            .size(size)
            .semantics { contentDescription = "Google Lens" }
    ) {
        val w = this.size.width
        val h = this.size.height
        val stroke = w * 0.105f
        val halfS = stroke / 2f

        val left = w * 0.10f + halfS
        val right = w * 0.90f - halfS
        val top = h * 0.19f + halfS
        val bottom = h * 0.86f - halfS
        val corner = w * 0.20f

        // Outer open frame (leaves a clean opening at bottom-right for the Lens dot)
        val framePath = Path().apply {
            // Start at right side above bottom-right opening
            moveTo(right, bottom - corner * 1.15f)
            // Up right edge to top-right corner
            lineTo(right, top + corner)
            arcTo(
                rect = Rect(right - corner * 2f, top, right, top + corner * 2f),
                startAngleDegrees = 0f,
                sweepAngleDegrees = -90f,
                forceMoveTo = false
            )
            // Top edge across to top-left corner
            lineTo(left + corner, top)
            arcTo(
                rect = Rect(left, top, left + corner * 2f, top + corner * 2f),
                startAngleDegrees = -90f,
                sweepAngleDegrees = -90f,
                forceMoveTo = false
            )
            // Down left edge to bottom-left corner
            lineTo(left, bottom - corner)
            arcTo(
                rect = Rect(left, bottom - corner * 2f, left + corner * 2f, bottom),
                startAngleDegrees = 180f,
                sweepAngleDegrees = -90f,
                forceMoveTo = false
            )
            // Bottom edge stopping before bottom-right dot
            lineTo(right - corner * 1.35f, bottom)
        }

        drawPath(
            path = framePath,
            color = tint,
            style = Stroke(width = stroke, cap = StrokeCap.Round, join = StrokeJoin.Round)
        )

        // Subtle camera top bump
        val bumpW = w * 0.30f
        val bumpH = h * 0.085f
        drawRoundRect(
            color = tint,
            topLeft = Offset((w - bumpW) / 2f, top - bumpH * 0.72f),
            size = Size(bumpW, bumpH),
            cornerRadius = CornerRadius(bumpH / 2f, bumpH / 2f)
        )

        // Center lens circle
        drawCircle(
            color = tint,
            radius = w * 0.145f,
            center = Offset(w * 0.50f, (top + bottom) / 2f)
        )

        // Bottom-right signature Lens dot
        drawCircle(
            color = tint,
            radius = w * 0.095f,
            center = Offset(right - w * 0.055f, bottom - h * 0.045f)
        )
    }
}
