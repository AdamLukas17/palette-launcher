package com.droid.gbooklauncher.search

import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.database.ContentObserver
import android.os.Environment
import android.os.FileObserver
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.webkit.MimeTypeMap
import com.droid.gbooklauncher.model.ActionTarget
import com.droid.gbooklauncher.model.FilePreviewInfo
import com.droid.gbooklauncher.model.PaletteAction
import com.droid.gbooklauncher.model.PaletteItem
import com.droid.gbooklauncher.model.ResultCategory
import com.droid.gbooklauncher.security.InMemoryPrivacyStore
import com.droid.gbooklauncher.security.PrivacyStore
import com.droid.gbooklauncher.security.SecurityGuardrails
import com.droid.gbooklauncher.ui.components.VisualPreviewCache
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.File
import java.text.SimpleDateFormat
import java.util.ArrayDeque
import java.util.Date
import java.util.Locale

data class LocalFileEntry(
    val name: String,
    val absolutePath: String,
    val relativePath: String,
    val isDirectory: Boolean,
    val sizeBytes: Long,
    val lastModifiedMs: Long,
    val childCount: Int = 0
)

/**
 * Pure-Kotlin incremental directory index using per-directory `lastModified()` caching.
 *
 * Only directories whose modification timestamp changed (or that are newly discovered)
 * are re-listed via `listFiles()`; unchanged subtrees reuse cached entries in microseconds.
 */
class IncrementalFileIndex(
    private val maxDepth: Int = 5,
    private val maxEntries: Int = 8_000,
    private val skipDirectoryNames: Set<String> = DEFAULT_SKIP_DIRS
) {
    private data class CachedDir(
        val lastModifiedMs: Long,
        val directEntries: List<LocalFileEntry>,
        val childDirs: List<File>
    )

    private val dirCache = HashMap<String, CachedDir>()

    @Volatile
    var snapshot: List<LocalFileEntry> = emptyList()
        private set

    var lastRescannedDirCount: Int = 0
        private set

    var lastCacheHitDirCount: Int = 0
        private set

    /**
     * Incrementally synchronizes [rootDir]. Returns `true` if any directory changed
     * (files added, removed, or renamed) and the [snapshot] was updated.
     */
    @Synchronized
    fun sync(rootDir: File, forceFullRescan: Boolean = false): Boolean {
        if (!rootDir.exists() || !rootDir.canRead()) {
            val hadData = snapshot.isNotEmpty()
            dirCache.clear()
            snapshot = emptyList()
            return hadData
        }

        if (forceFullRescan) {
            dirCache.clear()
        }

        val rootPath = rootDir.absolutePath.trimEnd('/')
        val visitedDirPaths = HashSet<String>(256)
        val newEntries = ArrayList<LocalFileEntry>(snapshot.size.coerceAtLeast(256))
        val queue = ArrayDeque<Pair<File, Int>>()
        queue.add(rootDir to 0)

        var anyChanged = false
        var rescanned = 0
        var cacheHits = 0

        while (queue.isNotEmpty() && newEntries.size < maxEntries) {
            val (dir, depth) = queue.removeFirst()
            if (depth > maxDepth) continue
            val dirPath = dir.absolutePath
            if (!visitedDirPaths.add(dirPath)) continue

            val currentMtime = dir.lastModified()
            val cached = dirCache[dirPath]

            val dirData = if (cached != null && cached.lastModifiedMs == currentMtime) {
                cacheHits++
                cached
            } else {
                rescanned++
                anyChanged = true
                scanDirectory(dir, rootPath).also { dirCache[dirPath] = it }
            }

            for (entry in dirData.directEntries) {
                if (newEntries.size >= maxEntries) break
                newEntries.add(entry)
            }

            if (depth < maxDepth) {
                for (childDir in dirData.childDirs) {
                    queue.add(childDir to (depth + 1))
                }
            }
        }

        // Evict deleted/unvisited directories from cache
        val removedStale = dirCache.keys.retainAll(visitedDirPaths)
        if (removedStale) {
            anyChanged = true
        }

        lastRescannedDirCount = rescanned
        lastCacheHitDirCount = cacheHits

        if (anyChanged || snapshot.isEmpty()) {
            snapshot = newEntries
        }
        return anyChanged
    }

    @Synchronized
    fun clear() {
        dirCache.clear()
        snapshot = emptyList()
    }

    private fun scanDirectory(dir: File, rootPath: String): CachedDir {
        val mtime = dir.lastModified()
        val children = try {
            dir.listFiles()
        } catch (_: SecurityException) {
            null
        } ?: return CachedDir(mtime, emptyList(), emptyList())

        val direct = ArrayList<LocalFileEntry>(children.size)
        val subdirs = ArrayList<File>()

        for (child in children) {
            val name = child.name
            if (name.startsWith(".")) continue
            val isDir = child.isDirectory
            if (isDir && name in skipDirectoryNames) continue

            val absPath = child.absolutePath
            val relPath = absPath.removePrefix(rootPath).trimStart('/')

            direct.add(
                LocalFileEntry(
                    name = name,
                    absolutePath = absPath,
                    relativePath = relPath,
                    isDirectory = isDir,
                    sizeBytes = if (isDir) 0L else child.length(),
                    lastModifiedMs = child.lastModified(),
                    childCount = -1
                )
            )
            if (isDir) {
                subdirs.add(child)
            }
        }

        return CachedDir(mtime, direct, subdirs)
    }

    companion object {
        val DEFAULT_SKIP_DIRS = setOf(
            "Android", ".git", ".gradle", ".idea", ".cache", ".npm", ".gemini",
            "node_modules", "build", "dist", "__pycache__", ".thumbnails"
        )
    }
}

interface FileSearchProvider {
    suspend fun search(query: String, limit: Int = 8): List<PaletteItem>
    suspend fun refreshIndex(forceFullRescan: Boolean = false): Boolean = false
    fun hasAllFilesAccess(): Boolean = false
    fun startWatching(onFilesChanged: () -> Unit = {}) = Unit
    fun stopWatching() = Unit
}

/**
 * High-speed, auto-updating local file & folder search provider for Googlebook OS:
 *  - Uses [IncrementalFileIndex] (per-directory `lastModified()` caching) so checking for
 *    new/renamed/deleted files across the entire storage tree takes only a few milliseconds.
 *  - Registers zero-polling OS push observers:
 *      1. [ContentObserver] on `MediaStore.Files` (instant notifications for screenshots,
 *         browser downloads, camera photos, and MediaStore documents).
 *      2. Linux kernel `inotify` [FileObserver] on key directories (`Download`, `Documents`,
 *         `Pictures`, `Pictures/Screenshots`, `DCIM`, `DCIM/Screenshots`, `Code_Projects`, root)
 *         for instant notifications even when files are created by terminal/IDE tools.
 */
class MediaStoreFileSearchProvider(
    private val context: Context,
    private val privacyStore: PrivacyStore = InMemoryPrivacyStore()
) : FileSearchProvider {

    private val fileIndex = IncrementalFileIndex()
    private val refreshMutex = Mutex()
    private val watcherScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    @Volatile
    private var lastHasAllFilesAccess: Boolean = false

    @Volatile
    private var isDirty: Boolean = true

    @Volatile
    private var lastSyncUptimeMs: Long = 0L

    private var mediaObserver: ContentObserver? = null
    private var fileObserver: FileObserver? = null
    private var debounceSyncJob: Job? = null
    private var onFilesChangedCallback: (() -> Unit)? = null

    private val textPreviewExtensions = setOf(
        "md", "markdown", "txt", "json", "kt", "kts", "java", "ts", "tsx", "js", "mjs",
        "py", "sh", "xml", "yml", "yaml", "toml", "csv", "log", "properties"
    )

    override fun hasAllFilesAccess(): Boolean = try {
        Environment.isExternalStorageManager()
    } catch (_: Throwable) {
        false
    }

    override fun startWatching(onFilesChanged: () -> Unit) {
        onFilesChangedCallback = onFilesChanged
        registerMediaStoreObserver()
        registerKernelFileObserver()
    }

    override fun stopWatching() {
        debounceSyncJob?.cancel()
        debounceSyncJob = null
        onFilesChangedCallback = null

        mediaObserver?.let { obs ->
            try {
                context.contentResolver.unregisterContentObserver(obs)
            } catch (_: Exception) {
                // Ignore unregister errors
            }
        }
        mediaObserver = null

        try {
            fileObserver?.stopWatching()
        } catch (_: Exception) {
            // Ignore stopWatching errors
        }
        fileObserver = null
    }

    private fun registerMediaStoreObserver() {
        if (mediaObserver != null) return
        val observer = object : ContentObserver(Handler(Looper.getMainLooper())) {
            override fun onChange(selfChange: Boolean) {
                scheduleIncrementalRefresh()
            }
        }
        try {
            context.contentResolver.registerContentObserver(
                MediaStore.Files.getContentUri("external"),
                true,
                observer
            )
            mediaObserver = observer
        } catch (_: Exception) {
            // Ignore if MediaStore observer cannot be registered
        }
    }

    private fun registerKernelFileObserver() {
        if (fileObserver != null) return
        if (!hasAllFilesAccess()) return
        val rootDir = Environment.getExternalStorageDirectory() ?: return
        if (!rootDir.exists() || !rootDir.canRead()) return

        val watchedDirs = listOf(
            rootDir,
            File(rootDir, "Download"),
            File(rootDir, "Downloads"),
            File(rootDir, "Documents"),
            File(rootDir, "Pictures"),
            File(rootDir, "Pictures/Screenshots"),
            File(rootDir, "DCIM"),
            File(rootDir, "DCIM/Screenshots"),
            File(rootDir, "Movies"),
            File(rootDir, "Code_Projects")
        ).filter { it.isDirectory && it.canRead() }.distinctBy { it.absolutePath }

        if (watchedDirs.isEmpty()) return

        val mask = FileObserver.CREATE or
            FileObserver.DELETE or
            FileObserver.MOVED_TO or
            FileObserver.MOVED_FROM or
            FileObserver.CLOSE_WRITE

        try {
            val observer = object : FileObserver(watchedDirs, mask) {
                override fun onEvent(event: Int, path: String?) {
                    if (path != null && path.startsWith(".")) return
                    scheduleIncrementalRefresh()
                }
            }
            observer.startWatching()
            fileObserver = observer
        } catch (_: Exception) {
            // Fallback cleanly to onResume incremental sync
        }
    }

    private fun scheduleIncrementalRefresh() {
        isDirty = true
        debounceSyncJob?.cancel()
        debounceSyncJob = watcherScope.launch {
            delay(300L)
            val changed = refreshIndex(forceFullRescan = false)
            if (changed) {
                onFilesChangedCallback?.invoke()
            }
        }
    }

    override suspend fun refreshIndex(forceFullRescan: Boolean): Boolean =
        withContext(Dispatchers.IO) {
            refreshMutex.withLock {
                val granted = hasAllFilesAccess()
                val permissionJustGranted = granted && !lastHasAllFilesAccess
                lastHasAllFilesAccess = granted

                if (!granted) {
                    fileIndex.clear()
                    return@withLock false
                }

                // Register inotify watcher once All Files Access has been granted
                if (permissionJustGranted || fileObserver == null) {
                    registerKernelFileObserver()
                }

                val rootDir = Environment.getExternalStorageDirectory() ?: return@withLock false
                val changed = fileIndex.sync(
                    rootDir = rootDir,
                    forceFullRescan = forceFullRescan || permissionJustGranted
                )
                isDirty = false
                lastSyncUptimeMs = android.os.SystemClock.uptimeMillis()

                if (changed) {
                    VisualPreviewCache.invalidateFolders()
                }
                changed
            }
        }

    override suspend fun search(query: String, limit: Int): List<PaletteItem> =
        withContext(Dispatchers.IO) {
            val trimmed = query.trim()
            if (trimmed.length < 2) return@withContext emptyList()

            val granted = hasAllFilesAccess()
            val nowMs = android.os.SystemClock.uptimeMillis()
            val isStale = (nowMs - lastSyncUptimeMs) > STALE_SYNC_INTERVAL_MS

            if (granted && (fileIndex.snapshot.isEmpty() || !lastHasAllFilesAccess || isDirty || isStale)) {
                refreshIndex(forceFullRescan = false)
            }

            if (granted) {
                val results = searchIndexedEntries(trimmed, limit)
                if (results.isNotEmpty()) return@withContext results
            }

            val mediaResults = queryMediaStore(trimmed, limit)
            if (granted) {
                return@withContext mediaResults
            }

            val out = mediaResults.toMutableList()
            val lower = trimmed.lowercase(Locale.US)
            val isExplicitFileIntent = lower in setOf(
                "file", "files", "folder", "folders", "storage", "downloads", "documents"
            )
            val permissionScore = if (isExplicitFileIntent) 950 else 35
            out.add(buildEnableFileSearchItem(trimmed, permissionScore))
            out
        }

    private fun searchIndexedEntries(query: String, limit: Int): List<PaletteItem> {
        return fileIndex.snapshot
            .asSequence()
            .mapNotNull { entry ->
                val nameScore = FuzzyMatcher.score(query, entry.name)
                val pathScore = FuzzyMatcher.score(query, entry.relativePath)?.let { (it * 0.65).toInt() }
                val best = listOfNotNull(nameScore, pathScore).maxOrNull() ?: return@mapNotNull null
                val boosted = if (entry.isDirectory && nameScore != null) best + 25 else best
                entry to boosted
            }
            .sortedWith(
                compareByDescending<Pair<LocalFileEntry, Int>> { it.second }
                    .thenByDescending { it.first.lastModifiedMs }
            )
            .take(limit)
            .map { (entry, score) -> entry.toPaletteItem(score) }
            .toList()
    }

    private fun LocalFileEntry.toPaletteItem(score: Int): PaletteItem {
        val dateLabel = formatEpochMillis(lastModifiedMs)
        if (isDirectory) {
            val resolvedCount = if (childCount >= 0) {
                childCount
            } else {
                try {
                    File(absolutePath).list()?.count { !it.startsWith(".") } ?: 0
                } catch (_: Exception) {
                    0
                }
            }
            val countLabel = if (resolvedCount == 1) "1 item" else "$resolvedCount items"
            val parentRel = relativePath.substringBeforeLast('/', "").ifEmpty { "Internal Storage" }
            val previewMd = buildFolderMarkdown(this.copy(childCount = resolvedCount))
            return PaletteItem(
                id = "folder-$absolutePath",
                title = name,
                subtitle = parentRel,
                category = ResultCategory.FILE,
                score = score,
                accessories = listOf("Folder", countLabel),
                detailMarkdown = previewMd,
                filePreview = FilePreviewInfo(
                    absolutePath = absolutePath,
                    mimeType = "vnd.android.document/directory",
                    isDirectory = true
                ),
                iconKey = "folder",
                actions = listOf(
                    PaletteAction(
                        title = "Open Folder in Files",
                        shortcut = "↵",
                        target = ActionTarget.OpenLocalFolder(
                            relativePath = relativePath,
                            absolutePath = absolutePath
                        )
                    ),
                    PaletteAction(
                        title = "Copy Folder Path",
                        shortcut = "Ctrl+C",
                        target = ActionTarget.CopyText(absolutePath, "Copied $absolutePath")
                    )
                )
            )
        }

        val ext = name.substringAfterLast('.', "").lowercase(Locale.US)
        val mime = guessMime(ext)
        val sizeLabel = formatFileSize(sizeBytes)
        val parentRel = relativePath.substringBeforeLast('/', "").ifEmpty { "Internal Storage" }
        val iconKey = iconForFile(ext, mime)
        val detailMd = buildFileMarkdown(this, ext, mime, sizeLabel, dateLabel)

        return PaletteItem(
            id = "localfile-$absolutePath",
            title = name,
            subtitle = parentRel,
            category = ResultCategory.FILE,
            score = score,
            accessories = listOf(sizeLabel, dateLabel).filter { it.isNotEmpty() },
            detailMarkdown = detailMd,
            filePreview = FilePreviewInfo(
                absolutePath = absolutePath,
                mimeType = mime,
                isDirectory = false
            ),
            iconKey = iconKey,
            actions = listOf(
                PaletteAction(
                    title = "Open File",
                    shortcut = "↵",
                    target = ActionTarget.OpenLocalFile(
                        absolutePath = absolutePath,
                        mimeType = mime
                    )
                ),
                PaletteAction(
                    title = "Share File",
                    shortcut = "Ctrl+S",
                    target = ActionTarget.ShareLocalFile(
                        absolutePath = absolutePath,
                        mimeType = mime,
                        title = name
                    )
                ),
                PaletteAction(
                    title = "Open Containing Folder",
                    shortcut = "Ctrl+O",
                    target = ActionTarget.OpenLocalFolder(
                        relativePath = relativePath.substringBeforeLast('/', ""),
                        absolutePath = File(absolutePath).parent ?: absolutePath
                    )
                ),
                PaletteAction(
                    title = "Copy Full Path",
                    shortcut = "Ctrl+C",
                    target = ActionTarget.CopyText(absolutePath, "Copied $absolutePath")
                )
            )
        )
    }

    private fun buildFolderMarkdown(entry: LocalFileEntry): String {
        val dir = File(entry.absolutePath)
        val children = try {
            dir.listFiles()
                ?.filter { !it.name.startsWith(".") }
                ?.sortedWith(compareByDescending<File> { it.isDirectory }.thenBy { it.name.lowercase() })
                .orEmpty()
        } catch (_: Exception) {
            emptyList()
        }

        return buildString {
            appendLine("# ${entry.name}/")
            appendLine()
            appendLine("- **Path:** `${entry.relativePath}`")
            appendLine("- **Items:** ${children.size}")
            appendLine("- **Modified:** ${formatEpochMillis(entry.lastModifiedMs)}")
            if (children.isNotEmpty()) {
                appendLine()
                appendLine("## Contents")
                children.take(12).forEach { child ->
                    val label = if (child.isDirectory) "**${child.name}/**" else child.name
                    appendLine("- $label")
                }
                if (children.size > 12) {
                    appendLine("- … and ${children.size - 12} more")
                }
            }
        }
    }

    private fun buildFileMarkdown(
        entry: LocalFileEntry,
        ext: String,
        mime: String,
        sizeLabel: String,
        dateLabel: String
    ): String {
        return buildString {
            appendLine("# ${entry.name}")
            appendLine()
            appendLine("- **Path:** `${entry.relativePath}`")
            appendLine("- **Type:** `$mime`")
            appendLine("- **Size:** $sizeLabel")
            if (dateLabel.isNotEmpty()) {
                appendLine("- **Modified:** $dateLabel")
            }
            if (ext in textPreviewExtensions && entry.sizeBytes in 1..65_536) {
                val hideSensitive = privacyStore.settings.value.skipSensitiveFilePreviews &&
                    SecurityGuardrails.isSensitiveFileName(entry.name)
                if (hideSensitive) {
                    appendLine()
                    appendLine("---")
                    appendLine("> Content preview hidden for sensitive file (`${entry.name}`). Press **Enter** to open directly.")
                } else {
                    val excerpt = try {
                        File(entry.absolutePath).readText().trim().take(1200)
                    } catch (_: Exception) {
                        ""
                    }
                    if (excerpt.isNotEmpty()) {
                        appendLine()
                        appendLine("---")
                        if (ext == "md" || ext == "markdown") {
                            appendLine(excerpt)
                        } else {
                            appendLine("```")
                            appendLine(excerpt)
                            appendLine("```")
                        }
                    }
                }
            }
        }
    }

    private fun buildEnableFileSearchItem(query: String, score: Int): PaletteItem {
        return PaletteItem(
            id = "action-enable-all-files",
            title = "Enable Local File & Folder Search",
            subtitle = "Grant All Files Access in Settings to search \"$query\" on disk",
            category = ResultCategory.FILE,
            score = score,
            accessories = listOf("Permission", "↵"),
            iconKey = "folder_open",
            detailMarkdown = buildString {
                appendLine("# Local File & Folder Search")
                appendLine()
                appendLine("Android restricts apps from scanning PDFs, Markdown files, Downloads, Documents, and folders until **All files access** is enabled.")
                appendLine()
                appendLine("1. Press **Enter** to open Android's All Files Access toggle for **Palette**.")
                appendLine("2. Enable **Allow access to manage all files**.")
                appendLine("3. Return here — files and folders stay automatically synced via kernel `inotify` + `MediaStore` observers.")
            },
            actions = listOf(
                PaletteAction(
                    title = "Grant All Files Access",
                    shortcut = "↵",
                    target = ActionTarget.OpenAllFilesSettings
                )
            )
        )
    }

    private fun queryMediaStore(trimmed: String, limit: Int): List<PaletteItem> {
        val results = mutableListOf<Pair<PaletteItem, Int>>()
        val uri = MediaStore.Files.getContentUri("external")
        val projection = arrayOf(
            MediaStore.Files.FileColumns._ID,
            MediaStore.Files.FileColumns.DISPLAY_NAME,
            MediaStore.Files.FileColumns.MIME_TYPE,
            MediaStore.Files.FileColumns.SIZE,
            MediaStore.Files.FileColumns.DATE_MODIFIED,
            MediaStore.Files.FileColumns.RELATIVE_PATH
        )

        val selection = "${MediaStore.Files.FileColumns.DISPLAY_NAME} LIKE ?"
        val selectionArgs = arrayOf("%$trimmed%")
        val sortOrder = "${MediaStore.Files.FileColumns.DATE_MODIFIED} DESC"

        try {
            context.contentResolver.query(
                uri,
                projection,
                selection,
                selectionArgs,
                sortOrder
            )?.use { cursor ->
                val idCol = cursor.getColumnIndexOrThrow(MediaStore.Files.FileColumns._ID)
                val nameCol = cursor.getColumnIndexOrThrow(MediaStore.Files.FileColumns.DISPLAY_NAME)
                val mimeCol = cursor.getColumnIndexOrThrow(MediaStore.Files.FileColumns.MIME_TYPE)
                val sizeCol = cursor.getColumnIndexOrThrow(MediaStore.Files.FileColumns.SIZE)
                val dateCol = cursor.getColumnIndexOrThrow(MediaStore.Files.FileColumns.DATE_MODIFIED)
                val relCol = cursor.getColumnIndexOrThrow(MediaStore.Files.FileColumns.RELATIVE_PATH)

                var scanned = 0
                while (cursor.moveToNext() && scanned < 60) {
                    scanned++
                    val id = cursor.getLong(idCol)
                    val name = cursor.getString(nameCol) ?: continue
                    val ext = name.substringAfterLast('.', "").lowercase(Locale.US)
                    val mime = cursor.getString(mimeCol) ?: guessMime(ext)
                    val matchScore = FuzzyMatcher.score(trimmed, name) ?: continue
                    val sizeBytes = cursor.getLong(sizeCol)
                    val modifiedSec = cursor.getLong(dateCol)
                    val relPath = cursor.getString(relCol).orEmpty()
                    val contentUri = ContentUris.withAppendedId(uri, id).toString()

                    val sizeLabel = formatFileSize(sizeBytes)
                    val dateLabel = formatEpochMillis(modifiedSec * 1000L)

                    val item = PaletteItem(
                        id = "file-$id",
                        title = name,
                        subtitle = relPath.ifEmpty { mime },
                        category = ResultCategory.FILE,
                        score = matchScore,
                        accessories = listOf(sizeLabel, dateLabel).filter { it.isNotEmpty() },
                        detailMarkdown = "# $name\n\n- **Location:** `${relPath.ifEmpty { "Shared Storage" }}`\n- **Size:** $sizeLabel",
                        filePreview = FilePreviewInfo(
                            contentUri = contentUri,
                            mimeType = mime,
                            isDirectory = false
                        ),
                        iconKey = iconForFile(ext, mime),
                        actions = listOf(
                            PaletteAction(
                                title = "Open File",
                                shortcut = "↵",
                                target = ActionTarget.OpenIntent(
                                    action = Intent.ACTION_VIEW,
                                    dataUri = contentUri,
                                    mimeType = mime
                                )
                            ),
                            PaletteAction(
                                title = "Share File",
                                shortcut = "Ctrl+S",
                                target = ActionTarget.ShareFile(
                                    uriString = contentUri,
                                    mimeType = mime,
                                    title = name
                                )
                            )
                        )
                    )
                    results.add(item to matchScore)
                }
            }
        } catch (_: Exception) {
            return emptyList()
        }

        return results
            .sortedByDescending { it.second }
            .take(limit)
            .map { it.first }
    }

    private fun iconForFile(ext: String, mime: String): String = when {
        mime == "application/pdf" || ext == "pdf" -> "picture_as_pdf"
        mime.startsWith("image/") || ext in setOf("png", "jpg", "jpeg", "webp", "gif", "svg", "heic", "avif") -> "image"
        mime.startsWith("video/") || ext in setOf("mp4", "mov", "mkv", "webm", "avi", "m4v", "wmv") -> "video"
        mime.startsWith("audio/") || ext in setOf("mp3", "wav", "flac", "m4a", "ogg", "aac", "opus") -> "audio"
        mime.contains("csv") || mime.contains("spreadsheet") || mime.contains("excel") ||
            ext in setOf("csv", "tsv", "xls", "xlsx", "xlsm", "ods", "numbers", "sql", "sqlite", "db") -> "spreadsheet"
        mime.contains("zip") || mime.contains("archive") ||
            ext in setOf("zip", "tar", "gz", "tgz", "bz2", "xz", "7z", "rar", "apk", "aab") -> "archive"
        ext in setOf("md", "markdown", "txt", "doc", "docx", "rtf", "odt", "pages", "ppt", "pptx", "epub") -> "description"
        ext in setOf("kt", "kts", "java", "ts", "tsx", "js", "jsx", "mjs", "py", "json", "xml", "yaml", "yml", "toml", "html", "css", "sh", "rs", "go", "c", "cpp") -> "code"
        else -> "insert_drive_file"
    }

    private fun guessMime(ext: String): String {
        if (ext.isEmpty()) return "*/*"
        val systemMime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext)
        if (!systemMime.isNullOrBlank()) return systemMime
        return when (ext) {
            "pdf" -> "application/pdf"
            "csv" -> "text/csv"
            "tsv" -> "text/tab-separated-values"
            "xls", "xlsx" -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            "doc", "docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            "ppt", "pptx" -> "application/vnd.openxmlformats-officedocument.presentationml.presentation"
            "md", "markdown" -> "text/markdown"
            "txt", "kt", "kts", "ts", "tsx", "js", "jsx", "mjs", "py", "sh", "toml", "yaml", "yml", "rs", "go" -> "text/plain"
            "json" -> "application/json"
            "mp4", "m4v" -> "video/mp4"
            "mov" -> "video/quicktime"
            "mkv" -> "video/x-matroska"
            "webm" -> "video/webm"
            "mp3" -> "audio/mpeg"
            "wav" -> "audio/wav"
            "flac" -> "audio/flac"
            "ogg" -> "audio/ogg"
            "zip" -> "application/zip"
            "apk" -> "application/vnd.android.package-archive"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "webp" -> "image/webp"
            "svg" -> "image/svg+xml"
            else -> "*/*"
        }
    }

    companion object {
        private const val STALE_SYNC_INTERVAL_MS = 30_000L

        fun formatFileSize(bytes: Long): String {
            if (bytes < 1024) return "$bytes B"
            val kb = bytes / 1024.0
            if (kb < 1024) return String.format(Locale.US, "%.1f KB", kb)
            val mb = kb / 1024.0
            if (mb < 1024) return String.format(Locale.US, "%.1f MB", mb)
            val gb = mb / 1024.0
            return String.format(Locale.US, "%.2f GB", gb)
        }

        fun formatEpochMillis(epochMillis: Long): String {
            if (epochMillis <= 0L) return ""
            val formatter = SimpleDateFormat("MMM d, yyyy", Locale.US)
            return formatter.format(Date(epochMillis))
        }
    }
}
