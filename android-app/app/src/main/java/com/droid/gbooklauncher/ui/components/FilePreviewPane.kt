package com.droid.gbooklauncher.ui.components

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.pdf.PdfRenderer
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.util.LruCache
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.InsertDriveFile
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.PictureAsPdf
import androidx.compose.material.icons.rounded.PlayCircle
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.droid.gbooklauncher.model.FilePreviewInfo
import com.droid.gbooklauncher.search.MediaStoreFileSearchProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.util.Locale

internal data class DecodedVisualPreview(
    val bitmap: ImageBitmap,
    val badgeText: String? = null
)

internal data class FolderChildPreview(
    val name: String,
    val isDirectory: Boolean,
    val sizeLabel: String,
    val ext: String
)

internal data class LoadedFolderPreview(
    val folderName: String,
    val totalCount: Int,
    val thumbnails: List<ImageBitmap>,
    val children: List<FolderChildPreview>
)

internal object VisualPreviewCache {
    private val mediaCache = LruCache<String, DecodedVisualPreview>(20)
    private val thumbCache = LruCache<String, ImageBitmap>(48)
    private val folderCache = LruCache<String, LoadedFolderPreview>(16)

    fun getMedia(key: String): DecodedVisualPreview? = mediaCache.get(key)
    fun putMedia(key: String, value: DecodedVisualPreview) {
        mediaCache.put(key, value)
    }

    fun getThumb(key: String): ImageBitmap? = thumbCache.get(key)
    fun putThumb(key: String, bmp: ImageBitmap) {
        thumbCache.put(key, bmp)
    }

    fun getFolder(key: String): LoadedFolderPreview? = folderCache.get(key)
    fun putFolder(key: String, folder: LoadedFolderPreview) {
        folderCache.put(key, folder)
    }

    fun invalidateFolders() {
        folderCache.evictAll()
    }

    fun clear() {
        mediaCache.evictAll()
        thumbCache.evictAll()
        folderCache.evictAll()
    }
}

private val IMAGE_EXTENSIONS = setOf("png", "jpg", "jpeg", "webp", "gif", "bmp", "heic", "heif")
private val VIDEO_EXTENSIONS = setOf("mp4", "mkv", "webm", "mov", "avi", "m4v")

/**
 * Renders live visual previews for images (e.g. screenshots), PDFs (page 1),
 * videos (keyframe thumbnail), and folders (thumbnail strip of contained images +
 * structured directory listing) inside the right-hand split pane.
 *
 * Returns `true` when it rendered a complete standalone view (such as Folder preview)
 * so the caller can skip redundant plain-text Markdown below it.
 */
@Composable
fun FileVisualPreviewSection(
    filePreview: FilePreviewInfo,
    modifier: Modifier = Modifier
): Boolean {
    if (filePreview.isDirectory && !filePreview.absolutePath.isNullOrBlank()) {
        FolderVisualPreview(
            folderPath = filePreview.absolutePath,
            modifier = modifier
        )
        return true
    }

    val isImage = isImageFile(filePreview)
    val isPdf = isPdfFile(filePreview)
    val isVideo = isVideoFile(filePreview)

    if (!isImage && !isPdf && !isVideo) {
        return false
    }

    val context = LocalContext.current
    val cacheKey = filePreview.absolutePath ?: filePreview.contentUri ?: return false

    val loaded by produceState<DecodedVisualPreview?>(
        initialValue = VisualPreviewCache.getMedia(cacheKey),
        key1 = cacheKey
    ) {
        if (value == null) {
            val decoded = withContext(Dispatchers.IO) {
                when {
                    isImage -> decodeImagePreview(context, filePreview, maxSidePx = 960)
                    isPdf -> decodePdfFirstPage(context, filePreview, maxWidthPx = 760)
                    isVideo -> decodeVideoFrame(context, filePreview)
                    else -> null
                }
            }
            if (decoded != null) {
                VisualPreviewCache.putMedia(cacheKey, decoded)
                value = decoded
            }
        }
    }

    val frameShape = RoundedCornerShape(16.dp)
    Box(
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = 160.dp, max = 250.dp)
            .clip(frameShape)
            .background(
                if (isPdf) Color.White.copy(alpha = 0.96f)
                else MaterialTheme.colorScheme.surfaceContainerHighest.copy(alpha = 0.65f)
            )
            .border(
                width = 1.dp,
                color = Color.White.copy(alpha = 0.25f),
                shape = frameShape
            ),
        contentAlignment = Alignment.Center
    ) {
        val preview = loaded
        if (preview != null) {
            Image(
                bitmap = preview.bitmap,
                contentDescription = "File preview",
                contentScale = ContentScale.Fit,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 140.dp, max = 250.dp)
                    .padding(if (isPdf) 4.dp else 0.dp)
            )

            if (!preview.badgeText.isNullOrBlank()) {
                Text(
                    text = preview.badgeText,
                    style = MaterialTheme.typography.labelSmall,
                    color = Color.White,
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .padding(8.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(Color.Black.copy(alpha = 0.62f))
                        .padding(horizontal = 8.dp, vertical = 3.dp)
                )
            }
        } else {
            CircularProgressIndicator(
                modifier = Modifier.size(22.dp),
                strokeWidth = 2.dp,
                color = MaterialTheme.colorScheme.primary
            )
        }
    }

    return false
}

@Composable
private fun FolderVisualPreview(
    folderPath: String,
    modifier: Modifier = Modifier
) {
    val folderData by produceState<LoadedFolderPreview?>(
        initialValue = VisualPreviewCache.getFolder(folderPath),
        key1 = folderPath
    ) {
        if (value == null) {
            val loaded = withContext(Dispatchers.IO) {
                loadFolderPreview(folderPath)
            }
            VisualPreviewCache.putFolder(folderPath, loaded)
            value = loaded
        }
    }

    val data = folderData
    if (data == null) {
        Box(
            modifier = modifier
                .fillMaxWidth()
                .height(140.dp),
            contentAlignment = Alignment.Center
        ) {
            CircularProgressIndicator(
                modifier = Modifier.size(22.dp),
                strokeWidth = 2.dp,
                color = MaterialTheme.colorScheme.primary
            )
        }
        return
    }

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        // Folder Title & Path Header
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.7f)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Rounded.Folder,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onPrimaryContainer,
                    modifier = Modifier.size(20.dp)
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "${data.folderName}/",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = if (data.totalCount == 1) "1 item" else "${data.totalCount} items",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        // Visual Thumbnail Strip when folder contains images/screenshots
        if (data.thumbnails.isNotEmpty()) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                data.thumbnails.forEach { thumb ->
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .aspectRatio(1.15f)
                            .clip(RoundedCornerShape(10.dp))
                            .background(MaterialTheme.colorScheme.surfaceContainerHighest.copy(alpha = 0.7f))
                            .border(
                                width = 0.75.dp,
                                color = Color.White.copy(alpha = 0.25f),
                                shape = RoundedCornerShape(10.dp)
                            )
                    ) {
                        Image(
                            bitmap = thumb,
                            contentDescription = null,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize()
                        )
                    }
                }
                // Fill remaining slots cleanly if fewer than 4 thumbnails so sizing stays balanced
                if (data.thumbnails.size in 1..2) {
                    Spacer(modifier = Modifier.weight((3 - data.thumbnails.size).toFloat()))
                }
            }
        }

        // Structured Folder Contents List
        if (data.children.isEmpty()) {
            Text(
                text = "Folder is empty",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        } else {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(MaterialTheme.colorScheme.surfaceContainerHighest.copy(alpha = 0.45f))
                    .border(
                        width = 0.75.dp,
                        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.28f),
                        shape = RoundedCornerShape(14.dp)
                    )
                    .padding(vertical = 6.dp, horizontal = 10.dp),
                verticalArrangement = Arrangement.spacedBy(5.dp)
            ) {
                data.children.forEach { child ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = when {
                                child.isDirectory -> Icons.Rounded.Folder
                                child.ext in IMAGE_EXTENSIONS -> Icons.Rounded.Image
                                child.ext == "pdf" -> Icons.Rounded.PictureAsPdf
                                child.ext in VIDEO_EXTENSIONS -> Icons.Rounded.PlayCircle
                                child.ext in setOf("md", "markdown", "txt") -> Icons.Rounded.Description
                                child.ext in setOf("kt", "ts", "js", "py", "json", "java") -> Icons.Rounded.Code
                                else -> Icons.AutoMirrored.Rounded.InsertDriveFile
                            },
                            contentDescription = null,
                            tint = if (child.isDirectory) {
                                MaterialTheme.colorScheme.primary
                            } else {
                                MaterialTheme.colorScheme.onSurfaceVariant
                            },
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = if (child.isDirectory) "${child.name}/" else child.name,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        if (child.sizeLabel.isNotEmpty()) {
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = child.sizeLabel,
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
                if (data.totalCount > data.children.size) {
                    Text(
                        text = "+ ${data.totalCount - data.children.size} more items",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.padding(top = 2.dp)
                    )
                }
            }
        }
    }
}

private fun isImageFile(info: FilePreviewInfo): Boolean {
    if (info.mimeType.startsWith("image/", ignoreCase = true)) return true
    val ext = info.absolutePath?.substringAfterLast('.', "")?.lowercase(Locale.US).orEmpty()
    return ext in IMAGE_EXTENSIONS
}

private fun isPdfFile(info: FilePreviewInfo): Boolean {
    if (info.mimeType.equals("application/pdf", ignoreCase = true)) return true
    val ext = info.absolutePath?.substringAfterLast('.', "")?.lowercase(Locale.US).orEmpty()
    return ext == "pdf"
}

private fun isVideoFile(info: FilePreviewInfo): Boolean {
    if (info.mimeType.startsWith("video/", ignoreCase = true)) return true
    val ext = info.absolutePath?.substringAfterLast('.', "")?.lowercase(Locale.US).orEmpty()
    return ext in VIDEO_EXTENSIONS
}

private fun decodeImagePreview(
    context: Context,
    info: FilePreviewInfo,
    maxSidePx: Int
): DecodedVisualPreview? {
    return try {
        val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        decodeBounds(context, info, boundsOpts)
        val origW = boundsOpts.outWidth
        val origH = boundsOpts.outHeight
        if (origW <= 0 || origH <= 0) return null

        val decodeOpts = BitmapFactory.Options().apply {
            inSampleSize = computeInSampleSize(origW, origH, maxSidePx)
            inPreferredConfig = Bitmap.Config.ARGB_8888
        }
        val bmp = decodeBitmap(context, info, decodeOpts) ?: return null
        DecodedVisualPreview(
            bitmap = bmp.asImageBitmap(),
            badgeText = "$origW × $origH"
        )
    } catch (_: Exception) {
        null
    }
}

private fun decodeBounds(context: Context, info: FilePreviewInfo, opts: BitmapFactory.Options) {
    val path = info.absolutePath
    if (!path.isNullOrBlank()) {
        BitmapFactory.decodeFile(path, opts)
        return
    }
    val uriStr = info.contentUri ?: return
    context.contentResolver.openInputStream(Uri.parse(uriStr))?.use { stream ->
        BitmapFactory.decodeStream(stream, null, opts)
    }
}

private fun decodeBitmap(context: Context, info: FilePreviewInfo, opts: BitmapFactory.Options): Bitmap? {
    val path = info.absolutePath
    if (!path.isNullOrBlank()) {
        return BitmapFactory.decodeFile(path, opts)
    }
    val uriStr = info.contentUri ?: return null
    return context.contentResolver.openInputStream(Uri.parse(uriStr))?.use { stream ->
        BitmapFactory.decodeStream(stream, null, opts)
    }
}

private fun computeInSampleSize(width: Int, height: Int, maxSide: Int): Int {
    var sample = 1
    while (width / (sample * 2) >= maxSide || height / (sample * 2) >= maxSide) {
        sample *= 2
    }
    return sample
}

private fun decodePdfFirstPage(
    context: Context,
    info: FilePreviewInfo,
    maxWidthPx: Int
): DecodedVisualPreview? {
    var pfd: ParcelFileDescriptor? = null
    return try {
        pfd = when {
            !info.absolutePath.isNullOrBlank() ->
                ParcelFileDescriptor.open(File(info.absolutePath), ParcelFileDescriptor.MODE_READ_ONLY)
            !info.contentUri.isNullOrBlank() ->
                context.contentResolver.openFileDescriptor(Uri.parse(info.contentUri), "r")
            else -> null
        } ?: return null

        PdfRenderer(pfd).use { renderer ->
            val pages = renderer.pageCount
            if (pages <= 0) return null
            renderer.openPage(0).use { page ->
                val scale = (maxWidthPx.toFloat() / page.width.coerceAtLeast(1)).coerceIn(0.4f, 2.0f)
                val w = (page.width * scale).toInt().coerceAtLeast(1)
                val h = (page.height * scale).toInt().coerceAtLeast(1)
                val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
                Canvas(bitmap).drawColor(android.graphics.Color.WHITE)
                page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                val label = if (pages == 1) "1 page" else "$pages pages"
                DecodedVisualPreview(bitmap = bitmap.asImageBitmap(), badgeText = label)
            }
        }
    } catch (_: Exception) {
        null
    } finally {
        try {
            pfd?.close()
        } catch (_: Exception) {
            // Ignore close errors
        }
    }
}

private fun decodeVideoFrame(
    context: Context,
    info: FilePreviewInfo
): DecodedVisualPreview? {
    val retriever = MediaMetadataRetriever()
    return try {
        when {
            !info.absolutePath.isNullOrBlank() -> retriever.setDataSource(info.absolutePath)
            !info.contentUri.isNullOrBlank() -> retriever.setDataSource(context, Uri.parse(info.contentUri))
            else -> return null
        }
        val frame = retriever.getFrameAtTime(1_000_000L, MediaMetadataRetriever.OPTION_CLOSEST_SYNC)
            ?: retriever.frameAtTime
            ?: return null
        val durationMs = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull()
        val badge = durationMs?.let { formatDuration(it) }
        DecodedVisualPreview(bitmap = frame.asImageBitmap(), badgeText = badge)
    } catch (_: Exception) {
        null
    } finally {
        try {
            retriever.release()
        } catch (_: Exception) {
            // Ignore release errors
        }
    }
}

private fun formatDuration(ms: Long): String {
    val totalSec = (ms / 1000L).coerceAtLeast(0L)
    val mins = totalSec / 60L
    val secs = totalSec % 60L
    return String.format(Locale.US, "%d:%02d", mins, secs)
}

private fun loadFolderPreview(folderPath: String): LoadedFolderPreview {
    val dir = File(folderPath)
    val allChildren = try {
        dir.listFiles()
            ?.filter { !it.name.startsWith(".") }
            ?.sortedWith(
                compareByDescending<File> { it.isDirectory }
                    .thenByDescending { it.lastModified() }
            )
            .orEmpty()
    } catch (_: Exception) {
        emptyList()
    }

    // Grab up to 4 most recent image thumbnails in the folder
    val thumbnails = mutableListOf<ImageBitmap>()
    for (file in allChildren) {
        if (thumbnails.size >= 4) break
        if (file.isDirectory) continue
        val ext = file.extension.lowercase(Locale.US)
        if (ext !in IMAGE_EXTENSIONS) continue

        val key = "thumb:${file.absolutePath}"
        val cached = VisualPreviewCache.getThumb(key)
        if (cached != null) {
            thumbnails.add(cached)
            continue
        }

        val decoded = decodeThumbnail(file.absolutePath, maxSidePx = 260)
        if (decoded != null) {
            VisualPreviewCache.putThumb(key, decoded)
            thumbnails.add(decoded)
        }
    }

    val childRows = allChildren.take(12).map { child ->
        FolderChildPreview(
            name = child.name,
            isDirectory = child.isDirectory,
            sizeLabel = if (child.isDirectory) "" else MediaStoreFileSearchProvider.formatFileSize(child.length()),
            ext = child.extension.lowercase(Locale.US)
        )
    }

    return LoadedFolderPreview(
        folderName = dir.name,
        totalCount = allChildren.size,
        thumbnails = thumbnails,
        children = childRows
    )
}

private fun decodeThumbnail(path: String, maxSidePx: Int): ImageBitmap? {
    return try {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(path, bounds)
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
        val opts = BitmapFactory.Options().apply {
            inSampleSize = computeInSampleSize(bounds.outWidth, bounds.outHeight, maxSidePx)
        }
        BitmapFactory.decodeFile(path, opts)?.asImageBitmap()
    } catch (_: Exception) {
        null
    }
}
