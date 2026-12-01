package com.droid.gbooklauncher

import com.droid.gbooklauncher.search.IncrementalFileIndex
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files

class IncrementalFileIndexTest {

    @Test
    fun detectsNewFilesAndSkipsUnchangedDirectories() {
        val root = Files.createTempDirectory("gbook-index-test").toFile()
        try {
            val screenshotsDir = File(root, "Screenshots").apply { mkdirs() }
            val docsDir = File(root, "Documents").apply { mkdirs() }
            File(screenshotsDir, "shot1.png").writeBytes(byteArrayOf(1, 2, 3))
            File(docsDir, "notes.md").writeText("# Hello")

            val index = IncrementalFileIndex()

            // Initial cold scan
            assertTrue(index.sync(root))
            assertTrue(index.snapshot.any { it.name == "shot1.png" })
            assertTrue(index.snapshot.any { it.name == "notes.md" })
            assertEquals(3, index.lastRescannedDirCount)
            assertEquals(0, index.lastCacheHitDirCount)

            // No changes -> 100% cache hits, 0 rescans
            assertFalse(index.sync(root))
            assertEquals(0, index.lastRescannedDirCount)
            assertEquals(3, index.lastCacheHitDirCount)

            // Add a brand-new screenshot and advance directory mtime deterministically
            val shot2 = File(screenshotsDir, "shot2.png").apply { writeBytes(byteArrayOf(4, 5, 6)) }
            val mtimeAfterAdd = screenshotsDir.lastModified() + 2_000L
            screenshotsDir.setLastModified(mtimeAfterAdd)

            assertTrue(index.sync(root))
            assertTrue(index.snapshot.any { it.name == "shot2.png" })
            // Only Screenshots/ was rescanned; root & Documents/ were cache hits!
            assertEquals(1, index.lastRescannedDirCount)
            assertEquals(2, index.lastCacheHitDirCount)

            // Delete shot2 -> detected automatically
            assertTrue(shot2.delete())
            screenshotsDir.setLastModified(mtimeAfterAdd + 2_000L)
            assertTrue(index.sync(root))
            assertFalse(index.snapshot.any { it.name == "shot2.png" })
        } finally {
            root.deleteRecursively()
        }
    }
}
