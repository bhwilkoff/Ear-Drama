package com.example.appname.ui

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.Density
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import com.example.appname.plays.JoinCore
import com.example.appname.plays.ReadSnapshot
import com.example.appname.plays.ReadState
import com.example.appname.plays.ShareJson
import com.example.appname.ui.screens.ClassCodeContent
import com.example.appname.ui.screens.JoinContent
import com.example.appname.ui.screens.PhoneOnlyScreen
import com.example.appname.ui.screens.ReadScreenContent
import com.example.appname.ui.screens.RoomShareCard
import com.example.appname.ui.theme.AppTheme
import com.github.takahirom.roborazzi.captureRoboImage
import java.io.File
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Renders Join (PLAYS-DESIGN §12.1 rules 2 and 2a): the Join with a code sheet, the share card as the Here sheet sets it, the
 * class's Show code on a phone and a tablet, the shared screen's corner on a TV, and a TV's answer to a link it cannot
 * serve, light and dark. Runs only when GRAMMAR_RENDER_DIR names a directory (android-read-frames.yml sets it).
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w360dp-h740dp-xhdpi")
class JoinRenderTest {
    @get:Rule val compose = createComposeRule()
    private lateinit var out: File

    @Before fun setUp() {
        val dir = System.getenv("GRAMMAR_RENDER_DIR")
        assumeTrue("GRAMMAR_RENDER_DIR not set", !dir.isNullOrBlank())
        out = File(dir!!).apply { mkdirs() }
        System.setProperty("roborazzi.test.record", "true")
    }

    private fun shoot(name: String, content: @Composable () -> Unit) {
        var dark by mutableStateOf(false)
        compose.setContent { AppTheme(darkTheme = dark) { Surface(color = MaterialTheme.colorScheme.background) { content() } } }
        listOf(false, true).forEach { d ->
            dark = d
            repeat(20) { compose.mainClock.advanceTimeBy(50); Thread.sleep(10) }
            compose.waitForIdle()
            compose.onRoot().captureRoboImage(File(out, "$name-${if (dark) "dark" else "light"}.png").path)
        }
    }

    private val screenSnap = ShareJson.decodeFromString(
        ReadSnapshot.serializer(),
        """{"type":"snapshot","code":"KLS456","kind":"class","mode":"read","script_id":"fixture","script_revision":"r1","cursor":"l1","cursor_gen":2,"generation":4,
        "locked":false,"ended":false,"leader":"teacher","leader_name":"Ms. Ortiz","read_open":false,"waiting_for_leader":false,"you":{"id":"tv","role":"screen","leads":false,"owner":false},
        "next_mine":null,"reads_now":{"part":"role:TOM","seat":"s2","members":["d2"]},"members":[],"present":9,"claims":{},"seats":[],"assignments":[],"done":[],"server_time":1763500000000}""",
    )

    private val reading = "Read a play aloud with others. The code is six letters and numbers, from whoever started it."
    private val klass = "Open the parts you were given. The code is eight letters and numbers, from your teacher."

    private fun sheet(name: String, fontScale: Float) {
        shoot(name) {
            val density = LocalDensity.current
            CompositionLocalProvider(LocalDensity provides Density(density.density, fontScale)) {
                JoinContent("7K3 M9Q", busy = false, refusal = null, onTyped = {}, onJoin = {}, Modifier.verticalScroll(rememberScrollState()))
            }
        }
        compose.onNodeWithText(reading).assertExists()
        compose.onNodeWithText(klass).assertExists()
    }

    // MEASURES (design): a person reads what a reading and a class are and sees Join on one sheet
    // IF RED (2): fix before merging; a code would be asked for with no way to send it or no word on what it is
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/screens/JoinScreens.kt: `        if (!short) entry()` -> ``
    // EXPECTS: docs/ANDROID-DESIGN.md "so it clears the keyboard"
    // RUN: GRAMMAR_RENDER_DIR=/tmp/frames ./gradlew :app:testDebugUnitTest --tests '*JoinRenderTest'
    @Test fun theJoinSheet() {
        sheet("join-sheet", 1f)
        compose.onNodeWithTag("join-go").assertIsDisplayed()
    }

    // MEASURES (design): with text at twice the size, both descriptions are on the sheet and Join can still be reached
    // IF RED (2): fix before merging; large-text readers would lose Join or the words
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/screens/JoinScreens.kt: `        if (!short) entry()` -> ``
    // EXPECTS: docs/ANDROID-DESIGN.md "so it clears the keyboard"
    // RUN: GRAMMAR_RENDER_DIR=/tmp/frames ./gradlew :app:testDebugUnitTest --tests '*JoinRenderTest'
    @Test fun theJoinSheetWithLargeText() {
        sheet("join-sheet-large", 2f)
        compose.onNodeWithTag("join-go").performScrollTo().assertIsDisplayed()
    }

    // A phone on its side has about 140 dp above the keyboard: the field and Join lead, the words follow.
    // MEASURES (design): on a phone on its side, Join stands ahead of the words, so the keyboard does not cover it
    // IF RED (2): fix before merging; a person in a room could not tap Join
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/screens/JoinScreens.kt: `containerSize.height.toDp() } < 480.dp` -> `containerSize.height.toDp() } < 0.dp`
    // EXPECTS: docs/ANDROID-DESIGN.md "field and Join stand side by side"
    // RUN: GRAMMAR_RENDER_DIR=/tmp/frames ./gradlew :app:testDebugUnitTest --tests '*JoinRenderTest'
    @Test @Config(sdk = [35], qualifiers = "w800dp-h360dp-land-xhdpi") fun theJoinSheetSideways() {
        sheet("join-sheet-sideways", 1f)
        val join = compose.onNodeWithTag("join-go").fetchSemanticsNode().boundsInRoot
        val words = compose.onNodeWithText(reading).fetchSemanticsNode().boundsInRoot
        assertTrue("Join (bottom ${join.bottom}) is not above the words (top ${words.top})", join.bottom <= words.top)
    }

    @Test fun theHereSheetsCard() = shoot("join-card-room") {
        Column(Modifier.fillMaxWidth().padding(16.dp)) {
            Text("Here", style = MaterialTheme.typography.headlineSmall)
            RoomShareCard("7K3M9Q", null, Modifier.fillMaxWidth())
        }
    }

    @Test fun showCodeOnAPhone() = shoot("join-card-class") { ClassCodeContent("Period 3", "ABCD2345") {} }

    @Config(sdk = [35], qualifiers = "w1280dp-h800dp-mdpi")
    @Test fun showCodeOnATablet() = shoot("join-card-class-tablet") { ClassCodeContent("Period 3", "ABCD2345") {} }

    @Config(sdk = [35], qualifiers = "w960dp-h540dp-xhdpi")
    @Test fun theSharedScreensCornerOnATv() = shoot("join-screen-tv") {
        CompositionLocalProvider(LocalIsTelevision provides true) {
            Column(Modifier.height(540.dp)) { ReadScreenContent(ReadState(snapshot = screenSnap), null, onLeave = {}, klass = "ABCD2345") }
        }
    }

    @Config(sdk = [35], qualifiers = "w960dp-h540dp-xhdpi")
    @Test fun aTvSaysWhereToOpenALink() = shoot("join-tv-refusal") {
        CompositionLocalProvider(LocalIsTelevision provides true) { PhoneOnlyScreen(JoinCore.address(JoinCore.SITE, "parts"), {}) }
    }
}
