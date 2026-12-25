package com.example.appname.ui

import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.example.appname.ui.screens.SoundDock
import com.example.appname.ui.screens.StudioGate
import com.example.appname.ui.theme.AppTheme
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], qualifiers = "w412dp-h915dp-xhdpi")
class SoundDockTest {
    @get:Rule val compose = createComposeRule()

    // MEASURES (design): the Sound part records with the one round record control from the first press, as web and Apple
    // EXPECTS: docs/PLAYS-DESIGN.md "the one round record control"
    // IF RED (3): put the round control back; a person would meet a different button on a phone than on the web
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/screens/SoundScreen.kt: `"Record this cue"` -> `"Perform it"`
    @Test fun `the sound dock records with the round control from the first press`() {
        var presses = 0
        compose.setContent {
            AppTheme {
                SoundDock(
                    headline = "Cue 1 of 3", hasCue = true, recording = false, gate = StudioGate.Ready,
                    check = null, onAnswer = {}, failure = null, onBoard = {}, onPrevious = {}, onNext = {}, onRecord = { presses++ },
                )
            }
        }
        compose.onNodeWithText("Perform it").assertDoesNotExist()
        compose.onNodeWithText("Record").assertExists()
        compose.onNodeWithContentDescription("Record this cue").performClick()
        assertEquals(1, presses)
    }
}
