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
import com.example.appname.app.AppContainer
import com.example.appname.plays.JoinCore
import com.example.appname.plays.ReadSnapshot
import com.example.appname.plays.ReadState
import com.example.appname.plays.ShareJson
import com.example.appname.ui.screens.ClassCodeContent
import com.example.appname.ui.screens.JoinField
import com.example.appname.ui.screens.PhoneOnlyScreen
import com.example.appname.ui.screens.ReadScreenContent
import com.example.appname.ui.screens.RoomShareCard
import com.example.appname.ui.theme.AppTheme
import com.github.takahirom.roborazzi.captureRoboImage
import io.mockk.mockk
import java.io.File
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Renders Join (PLAYS-DESIGN §12.1 rules 2 and 2a): Record's field, the share card as the Here sheet sets it, the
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

    @Test fun recordsJoinField() = shoot("join-field") {
        CompositionLocalProvider(LocalAppContainer provides mockk<AppContainer>(relaxed = true)) {
            Column(Modifier.fillMaxWidth()) {
                JoinField()
                SectionHeader("Yours")
            }
        }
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
