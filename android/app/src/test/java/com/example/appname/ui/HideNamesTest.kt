package com.example.appname.ui

import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import com.example.appname.plays.OwnSounds
import com.example.appname.plays.SoundCore
import com.example.appname.ui.screens.BoardActions
import com.example.appname.ui.screens.BoardModel
import com.example.appname.ui.screens.InCueRow
import com.example.appname.ui.screens.PackUi
import com.example.appname.ui.screens.SoundBoard
import com.example.appname.ui.theme.AppTheme
import java.io.File
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], qualifiers = "w412dp-h2000dp-xhdpi")
class HideNamesTest {
    @get:Rule val compose = createComposeRule()

    private val pack = SoundCore.readManifest(Json.parseToJsonElement(File("../../tools/fixtures/sounds/sounds.json").readText()).jsonObject)
    private val titles = pack.cues.map { it.title }

    private fun said(node: SemanticsNode): List<String> =
        node.config.getOrNull(SemanticsProperties.Text).orEmpty().map { it.text } +
            node.config.getOrNull(SemanticsProperties.ContentDescription).orEmpty() +
            node.children.flatMap { said(it) }

    private fun named(): List<String> {
        val all = said(compose.onRoot().fetchSemanticsNode())
        return titles.filter { t -> all.any { t in it } }
    }

    // MEASURES (feature): with Hide sound names on, no row says or speaks a sound's title, and Show name reveals that one row only
    // IF RED (2): hold the merge; the listening game would give its own answers away
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/screens/SoundBoard.kt: `fun masked(key: String) = hide && key !in shown` -> `fun masked(key: String) = false`
    @Test fun `hidden names stay hidden until each is shown`() {
        val model = BoardModel(
            headline = "Cue 1 of 1", words = "a peal of thunder", silent = false,
            inCue = listOf(InCueRow("C1", titles[0], "0:01 · After")), selected = null, untilLabel = null, laneDuckDb = -12.0,
            query = "thunder", category = null, pack = PackUi.Ready(pack.cues, pack.categories, here = pack.categories.map { it.id }.toSet()),
            inCueIds = emptySet(), mine = emptyList<OwnSounds.Sound>(),
        )
        compose.setContent { AppTheme { SoundBoard(model, BoardActions()) } }
        assertTrue(named().isNotEmpty())
        compose.onNodeWithText("Hide sound names").performClick()
        compose.waitForIdle()
        assertEquals(emptyList<String>(), named())
        compose.onNodeWithContentDescription("Play Sound 2").assertExists()
        compose.onNodeWithContentDescription("Show the name of Sound 2").performClick()
        compose.waitForIdle()
        assertEquals(listOf(titles[1]), named())
    }
}
