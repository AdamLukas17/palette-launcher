package com.droid.gbooklauncher.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.droid.gbooklauncher.model.FilePreviewInfo

private sealed interface MdBlock {
    data class Heading(val level: Int, val text: String) : MdBlock
    data class Paragraph(val text: String) : MdBlock
    data class Bullet(val text: String) : MdBlock
    data class Quote(val text: String) : MdBlock
    data class CodeBlock(val code: String) : MdBlock
    data class Table(val headers: List<String>, val rows: List<List<String>>) : MdBlock
    data object Divider : MdBlock
}

@Composable
fun MarkdownPreviewPane(
    markdown: String,
    colorSwatchArgb: Long? = null,
    filePreview: FilePreviewInfo? = null,
    activePluginId: String? = null,
    previewedPluginId: String? = null,
    previewedPluginKeyword: String = "",
    previewedPluginFavorite: Boolean = false,
    selectedItemTitle: String = "",
    onCopyText: (String) -> Unit = {},
    onSetQuery: (String) -> Unit = {},
    modifier: Modifier = Modifier
) {
    val blocks = remember(markdown) { parseMarkdownBlocks(markdown) }
    val inferredImagePreview = remember(filePreview, activePluginId, markdown) {
        if (filePreview != null) {
            filePreview
        } else if (activePluginId == "image-inspector" || activePluginId == "recent-downloads") {
            DesignerVisualParser.extractImagePath(markdown)?.let { path ->
                val ext = path.substringAfterLast('.', "").lowercase()
                val mime = when (ext) {
                    "pdf" -> "application/pdf"
                    "mp4", "mkv", "webm", "mov" -> "video/$ext"
                    else -> "image/*"
                }
                FilePreviewInfo(
                    absolutePath = path,
                    mimeType = mime,
                    isDirectory = false
                )
            }
        } else {
            null
        }
    }
    val scrollState = rememberScrollState()
    LaunchedEffect(markdown, inferredImagePreview) {
        scrollState.scrollTo(0)
    }
    val codeBg = MaterialTheme.colorScheme.surfaceContainerHighest.copy(alpha = 0.75f)
    val codeFg = MaterialTheme.colorScheme.primary
    val primaryColor = MaterialTheme.colorScheme.primary
    val onSurface = MaterialTheme.colorScheme.onSurface
    val onSurfaceVariant = MaterialTheme.colorScheme.onSurfaceVariant

    Column(
        modifier = modifier
            .verticalScroll(scrollState)
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        if (inferredImagePreview != null) {
            val handledFullView = FileVisualPreviewSection(filePreview = inferredImagePreview)
            if (handledFullView) {
                return@Column
            }
            Spacer(modifier = Modifier.height(2.dp))
        }

        if (previewedPluginId != null) {
            ExtensionHeroPreviewCard(
                pluginId = previewedPluginId,
                keyword = previewedPluginKeyword,
                isFavorite = previewedPluginFavorite
            )
        } else if (activePluginId != null) {
            DesignerVisualStudioSection(
                pluginId = activePluginId,
                itemTitle = selectedItemTitle,
                markdown = markdown,
                onCopyText = onCopyText,
                onSetQuery = onSetQuery
            )
        }

        if (colorSwatchArgb != null) {
            val swatchColor = Color(colorSwatchArgb.toInt())
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(76.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(swatchColor)
                    .border(
                        width = 1.dp,
                        color = Color.White.copy(alpha = 0.35f),
                        shape = RoundedCornerShape(16.dp)
                    )
            )
            Spacer(modifier = Modifier.height(4.dp))
        }

        for (block in blocks) {
            when (block) {
                is MdBlock.Heading -> {
                    val style = when (block.level) {
                        1 -> MaterialTheme.typography.headlineSmall
                        2 -> MaterialTheme.typography.titleMedium
                        else -> MaterialTheme.typography.titleSmall
                    }
                    Text(
                        text = renderInline(block.text, codeBg, codeFg),
                        style = style,
                        color = onSurface
                    )
                }
                is MdBlock.Paragraph -> {
                    Text(
                        text = renderInline(block.text, codeBg, codeFg),
                        style = MaterialTheme.typography.bodyMedium,
                        color = onSurface.copy(alpha = 0.9f),
                        lineHeight = 20.sp
                    )
                }
                is MdBlock.Bullet -> {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.Top
                    ) {
                        Text(
                            text = "•",
                            style = MaterialTheme.typography.bodyMedium,
                            color = primaryColor,
                            modifier = Modifier.padding(end = 8.dp)
                        )
                        Text(
                            text = renderInline(block.text, codeBg, codeFg),
                            style = MaterialTheme.typography.bodyMedium,
                            color = onSurface.copy(alpha = 0.9f),
                            lineHeight = 19.sp
                        )
                    }
                }
                is MdBlock.Quote -> {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.35f))
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .width(3.dp)
                                .height(18.dp)
                                .clip(RoundedCornerShape(2.dp))
                                .background(primaryColor)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = renderInline(block.text, codeBg, codeFg),
                            style = MaterialTheme.typography.bodySmall,
                            color = onSurfaceVariant
                        )
                    }
                }
                is MdBlock.CodeBlock -> {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(codeBg)
                            .border(
                                width = 0.75.dp,
                                color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f),
                                shape = RoundedCornerShape(12.dp)
                            )
                            .padding(horizontal = 12.dp, vertical = 10.dp)
                    ) {
                        Text(
                            text = block.code,
                            style = MaterialTheme.typography.bodySmall.copy(
                                fontFamily = FontFamily.Monospace,
                                lineHeight = 17.sp
                            ),
                            color = onSurface
                        )
                    }
                }
                is MdBlock.Table -> {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(codeBg.copy(alpha = 0.65f))
                            .border(
                                width = 0.75.dp,
                                color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f),
                                shape = RoundedCornerShape(12.dp)
                            )
                    ) {
                        if (block.headers.isNotEmpty()) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.35f))
                                    .padding(horizontal = 10.dp, vertical = 7.dp),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                block.headers.forEach { h ->
                                    Text(
                                        text = renderInline(h, codeBg, codeFg),
                                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                                        color = onSurface,
                                        modifier = Modifier.weight(1f)
                                    )
                                }
                            }
                        }
                        block.rows.forEachIndexed { rIdx, rowCells ->
                            if (rIdx > 0 || block.headers.isNotEmpty()) {
                                HorizontalDivider(
                                    color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.22f)
                                )
                            }
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 10.dp, vertical = 6.dp),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                val cols = maxOf(block.headers.size, rowCells.size).coerceAtLeast(1)
                                for (c in 0 until cols) {
                                    val cell = rowCells.getOrElse(c) { "" }
                                    Text(
                                        text = renderInline(cell, codeBg, codeFg),
                                        style = MaterialTheme.typography.bodySmall,
                                        color = onSurface.copy(alpha = 0.9f),
                                        modifier = Modifier.weight(1f)
                                    )
                                }
                            }
                        }
                    }
                }
                is MdBlock.Divider -> {
                    HorizontalDivider(
                        modifier = Modifier.padding(vertical = 4.dp),
                        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f)
                    )
                }
            }
        }
    }
}

private fun parseMarkdownBlocks(markdown: String): List<MdBlock> {
    val lines = markdown.replace("\r\n", "\n").split("\n")
    val blocks = mutableListOf<MdBlock>()
    var i = 0
    while (i < lines.size) {
        val line = lines[i]
        val trimmed = line.trim()
        when {
            trimmed.isEmpty() -> i++
            trimmed.startsWith("```") -> {
                val codeLines = mutableListOf<String>()
                i++
                while (i < lines.size && !lines[i].trim().startsWith("```")) {
                    codeLines.add(lines[i])
                    i++
                }
                if (i < lines.size) i++
                blocks.add(MdBlock.CodeBlock(codeLines.joinToString("\n")))
            }
            trimmed == "---" || trimmed == "***" -> {
                blocks.add(MdBlock.Divider)
                i++
            }
            trimmed.startsWith("### ") -> {
                blocks.add(MdBlock.Heading(3, trimmed.removePrefix("### ").trim()))
                i++
            }
            trimmed.startsWith("## ") -> {
                blocks.add(MdBlock.Heading(2, trimmed.removePrefix("## ").trim()))
                i++
            }
            trimmed.startsWith("# ") -> {
                blocks.add(MdBlock.Heading(1, trimmed.removePrefix("# ").trim()))
                i++
            }
            trimmed.startsWith("> ") -> {
                blocks.add(MdBlock.Quote(trimmed.removePrefix("> ").trim()))
                i++
            }
            trimmed.startsWith("- ") || trimmed.startsWith("* ") -> {
                blocks.add(MdBlock.Bullet(trimmed.substring(2).trim()))
                i++
            }
            trimmed.startsWith("|") && trimmed.endsWith("|") &&
                i + 1 < lines.size && isTableSeparatorRow(lines[i + 1].trim()) -> {
                val headers = parseTableRow(trimmed)
                i += 2
                val rows = mutableListOf<List<String>>()
                while (i < lines.size) {
                    val rowLine = lines[i].trim()
                    if (!rowLine.startsWith("|") || !rowLine.endsWith("|")) break
                    rows.add(parseTableRow(rowLine))
                    i++
                }
                blocks.add(MdBlock.Table(headers, rows))
            }
            else -> {
                val para = mutableListOf(trimmed)
                i++
                while (i < lines.size) {
                    val next = lines[i].trim()
                    if (next.isEmpty() || next.startsWith("#") || next.startsWith("```") ||
                        next.startsWith("- ") || next.startsWith("* ") ||
                        next.startsWith("> ") || next == "---" ||
                        (next.startsWith("|") && next.endsWith("|"))
                    ) {
                        break
                    }
                    para.add(next)
                    i++
                }
                blocks.add(MdBlock.Paragraph(para.joinToString(" ")))
            }
        }
    }
    return blocks
}

private fun isTableSeparatorRow(line: String): Boolean {
    if (!line.startsWith("|") || !line.endsWith("|")) return false
    val cells = parseTableRow(line)
    return cells.isNotEmpty() && cells.all { cell ->
        cell.isNotEmpty() && cell.all { it == '-' || it == ':' || it == ' ' }
    }
}

private fun parseTableRow(line: String): List<String> {
    return line
        .removePrefix("|")
        .removeSuffix("|")
        .split("|")
        .map { it.trim() }
}

private fun renderInline(text: String, codeBg: Color, codeFg: Color): AnnotatedString {
    return buildAnnotatedString {
        var idx = 0
        while (idx < text.length) {
            when {
                text.startsWith("**", idx) -> {
                    val end = text.indexOf("**", idx + 2)
                    if (end > idx + 2) {
                        pushStyle(SpanStyle(fontWeight = FontWeight.SemiBold))
                        append(text.substring(idx + 2, end))
                        pop()
                        idx = end + 2
                    } else {
                        append("**")
                        idx += 2
                    }
                }
                text[idx] == '`' -> {
                    val end = text.indexOf('`', idx + 1)
                    if (end > idx + 1) {
                        pushStyle(
                            SpanStyle(
                                fontFamily = FontFamily.Monospace,
                                background = codeBg,
                                color = codeFg,
                                fontSize = 12.sp
                            )
                        )
                        append(" ${text.substring(idx + 1, end)} ")
                        pop()
                        idx = end + 1
                    } else {
                        append('`')
                        idx++
                    }
                }
                else -> {
                    append(text[idx])
                    idx++
                }
            }
        }
    }
}
