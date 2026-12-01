package com.droid.gbooklauncher

import com.droid.gbooklauncher.ui.components.ExtensionHeroGraphicId
import com.droid.gbooklauncher.ui.components.ExtensionHeroRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class ExtensionCardPreviewTest {

    @Test
    fun everyBundledExtensionHasAUniqueDedicatedHeroGraphic() {
        val assetsDir = File("src/main/assets/extensions")
        assertTrue("Bundled extensions directory should exist", assetsDir.isDirectory)

        val bundledIds = assetsDir.listFiles()
            ?.filter { it.isDirectory && File(it, "manifest.json").isFile }
            ?.map { it.name }
            ?.sorted()
            .orEmpty()

        assertEquals(63, bundledIds.size)

        val seenGraphics = mutableMapOf<ExtensionHeroGraphicId, String>()
        for (id in bundledIds) {
            val spec = ExtensionHeroRegistry.specFor(id)
            assertNotEquals(
                "Extension '$id' must have a dedicated hero graphic (not CUSTOM_EXTENSION)",
                ExtensionHeroGraphicId.CUSTOM_EXTENSION,
                spec.graphicId
            )
            val previous = seenGraphics.put(spec.graphicId, id)
            assertEquals(
                "Duplicate hero graphic ${spec.graphicId} shared between '$previous' and '$id'",
                null,
                previous
            )
        }
        assertEquals(63, seenGraphics.size)
    }
}
