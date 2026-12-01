package com.droid.gbooklauncher

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.hasSetTextAction
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class LauncherActivityRobolectricTest {

    @get:Rule
    val composeRule = createAndroidComposeRule<LauncherActivity>()

    @Test
    fun launcherActivityRendersVisibleFloatingPaletteAndEvaluatesInput() {
        composeRule.waitForIdle()
        assertFalse(composeRule.activity.isFinishing)
        assertTrue(composeRule.activity.window.attributes.width > 0)

        composeRule.onNodeWithContentDescription("Search").assertIsDisplayed()
        composeRule.onNode(hasSetTextAction()).performTextInput("(185 * 1.6) / 2")
        composeRule.waitUntil(timeoutMillis = 3_000L) {
            composeRule.onAllNodesWithText("148").fetchSemanticsNodes().isNotEmpty()
        }
        composeRule.onNodeWithText("148").assertIsDisplayed()
    }
}
