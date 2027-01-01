package com.example.appname.ui

import android.graphics.Bitmap
import android.graphics.Canvas
import android.view.View
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.unit.dp
import com.example.appname.app.AppContainer
import com.example.appname.data.LabelItem
import com.example.appname.data.LabelKind
import com.example.appname.plays.LinePart
import com.example.appname.plays.OpenPart
import com.example.appname.plays.PlayScript
import com.example.appname.plays.ReadCore
import com.example.appname.plays.ReadSnapshot
import com.example.appname.plays.ReadState
import com.example.appname.plays.ScriptLine
import com.example.appname.plays.ShareJson
import com.example.appname.plays.ReadClass
import com.example.appname.ui.screens.CastingBoardContent
import com.example.appname.ui.screens.HereSheet
import com.example.appname.ui.screens.InvitePartRow
import com.example.appname.ui.screens.PairContent
import com.example.appname.ui.screens.PhoneOnlyScreen
import com.example.appname.ui.screens.ReadScreenContent
import com.example.appname.ui.screens.lineText
import com.example.appname.ui.screens.playPage
import com.example.appname.ui.theme.AppTheme
import io.mockk.mockk
import com.example.appname.plays.ProductionStore
import com.example.appname.plays.ReadClassWire
import com.example.appname.plays.ReadJoined
import com.example.appname.plays.ReadRecord
import com.example.appname.plays.ReadSession
import com.example.appname.plays.ReadWire
import com.example.appname.plays.temporaryRoot
import com.example.appname.ui.screens.RoomSeam
import com.example.appname.ui.screens.TakesContent
import io.mockk.coEvery
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The plain screen defects a second reader found on the Android pictures of January 1, 2027, each measured on what is drawn. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w412dp-h900dp-xhdpi")
class PlainScreensTest {
    @get:Rule val compose = createComposeRule()

    private val speech = ScriptLine("l2", ScriptLine.Kind.Speech, "CLAP", listOf(LinePart.Say("This is _the_ room, sir.")))
    private val direction = ScriptLine("l1", ScriptLine.Kind.Direction, source = "_Enter MR. CLAPBOARD._")
    private val script = PlayScript(
        id = "fixture", revision = "r1", kind = "stage", title = "A Tender Attachment",
        source = PlayScript.Source("Fixture", "https://example.org"), rights = PlayScript.Rights("script_source_cleared"),
        roles = listOf(PlayScript.Role("CLAP", 1, 5)), lines = listOf(direction, speech),
    )

    private fun snap() = ShareJson.decodeFromString(
        ReadSnapshot.serializer(),
        """{"type":"snapshot","code":"7K3M9Q","kind":"class","mode":"read","script_id":"fixture","script_revision":"r1","cursor":"l2","cursor_gen":2,"generation":4,
        "locked":false,"ended":false,"leader":"teacher","leader_name":"Ms. Ortiz","read_open":false,"waiting_for_leader":false,"you":{"id":"tv","role":"screen","leads":false,"owner":false},
        "next_mine":null,"reads_now":{"part":"role:CLAP","seat":"s2","members":["d2"]},"members":[],"present":3,"claims":{},"seats":[],"assignments":[],"done":[],"server_time":1763500000000}""",
    )

    private var view: View? = null

    private fun show(content: @Composable () -> Unit) {
        compose.setContent {
            view = LocalView.current
            AppTheme(darkTheme = false) {
                CompositionLocalProvider(LocalAppContainer provides mockk<AppContainer>(relaxed = true)) { content() }
            }
        }
        compose.waitForIdle()
    }

    private fun texts(): List<AnnotatedString> = compose.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.Text), useUnmergedTree = true)
        .fetchSemanticsNodes().flatMap { it.config.getOrNull(SemanticsProperties.Text).orEmpty() }

    private fun italic(text: AnnotatedString, word: String): Boolean {
        val at = text.text.indexOf(word)
        return text.spanStyles.any { it.item.fontStyle == FontStyle.Italic && it.start <= at && it.end >= at + word.length }
    }

    private fun bitmap(): Bitmap {
        val v = view!!
        val bitmap = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888)
        compose.runOnUiThread { v.draw(Canvas(bitmap)) }
        return bitmap
    }

    private var pageWidth by mutableStateOf(320.dp)

    // MEASURES (design): on a phone, every button of a play's page (Record this, Read, Read together, Print) is whole and big enough to press
    // EXPECTS: docs/DESIGN-COPY-REVIEW.md "nothing cut off, covered, or too small to press"
    // IF RED (2): fix before merging; Print is a sliver nobody can press
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/screens/PlaysScreens.kt: `ReadTogetherButton(script, fit.folded)` -> `ReadTogetherButton(script)`
    @Test fun `a play's page holds its buttons on a phone`() {
        show { Box(Modifier.width(pageWidth)) { LazyColumn { playPage(script, television = false, onOpenProduction = {}, onRead = {}) } } }
        listOf(320.dp, 360.dp, 412.dp).forEach { w ->
            pageWidth = w
            compose.waitForIdle()
            val px = with(compose.density) { w.toPx() }
            val floor = with(compose.density) { 40.dp.toPx() - 1 }
            val row = listOf("Read A Tender Attachment", "Print A Tender Attachment", "Read together")
            row.forEach { name ->
                val nodes = compose.onAllNodes(hasClickAction()).fetchSemanticsNodes()
                val button = nodes.first { n ->
                    (n.config.getOrNull(SemanticsProperties.ContentDescription).orEmpty() + n.config.getOrNull(SemanticsProperties.Text).orEmpty().map { it.text })
                        .any { it == name }
                }.boundsInRoot
                assertTrue("$name at $w: $button", button.width >= floor && button.height >= floor && button.right <= px + 1)
            }
        }
    }

    // MEASURES (feature): a long line in Takes keeps all its words, so the screen ends it with an ellipsis and TalkBack reads it whole
    // EXPECTS: docs/DESIGN-COPY-REVIEW.md "nothing cut off"
    // IF RED (2): fix before merging; lines stop in the middle of a word
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/screens/ReaderRoom.kt: `orEmpty().replace("_", "")` -> `orEmpty().take(80)`
    @Test fun `a long line in Takes is not cut mid-word`() {
        val long = "O, it is! This is the mysterious abode of my runaway son. Well, I don't see anything _very_ inviting here."
        val takes = script.copy(lines = listOf(ScriptLine("l2", ScriptLine.Kind.Speech, "CLAP", listOf(LinePart.Say(long)))))
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
        val room = snap()
        val wire = mockk<ReadWire>(relaxed = true)
        coEvery { wire.poll(any(), any()) } returns room
        val session = ReadSession(wire, scope)
        session.adopt(ReadJoined(room, "key", "poll"))
        session.pause()
        val store = ProductionStore(temporaryRoot())
        val record = ReadRecord(wire, session, store, takes, scope, engineFor = { error("no microphone here") })
        val seam = RoomSeam(session, record, mockk<ReadClassWire>(relaxed = true), scope, {}, {})
        show { TakesContent(seam, room, takes, takes.lines.map { it.id to it.part.raw }, null, null, store, {}) }
        val words = texts().map { it.text }
        assertTrue(words.toString(), long.replace("_", "") in words)
    }

    @Config(sdk = [35], qualifiers = "w891dp-h411dp-xhdpi")
    // MEASURES (design): held sideways, "3 here" shows the whole QR code, the code to type, and Share link without scrolling
    // EXPECTS: docs/DESIGN-COPY-REVIEW.md "nothing cut off"
    // IF RED (2): fix before merging; a friend cannot be let in from a sideways phone
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/screens/JoinScreens.kt: `skipPartiallyExpanded = true)) {` -> `skipPartiallyExpanded = false)) {`
    @Test fun `the Here sheet is whole on a phone held sideways`() {
        show { HereSheet(snap(), null, null, {}, {}) }
        compose.onNodeWithContentDescription("QR code for eardrama.org/read").assertIsDisplayed()
        compose.onNodeWithText("Share link").assertIsDisplayed()
        val floor = with(compose.density) { 411.dp.toPx() }
        val button = compose.onNodeWithText("Share link").fetchSemanticsNode()
        assertTrue("Share link is below the window: ${button.positionOnScreen}", button.positionOnScreen.y + button.size.height <= floor)
        assertEquals("the QR code is cut off", compose.onNodeWithContentDescription("QR code for eardrama.org/read").fetchSemanticsNode().size.height.toFloat(),
            compose.onNodeWithContentDescription("QR code for eardrama.org/read").fetchSemanticsNode().boundsInRoot.height, 1f)
    }

    // MEASURES (design): the shared reading screen draws printed italics as italics and shows no underscore
    // EXPECTS: docs/WEB-DESIGN.md "Printed `_italic_` marks are drawn as italics, never"
    // IF RED (2): fix before merging; a room reads raw markup from the big screen
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/screens/ReadScreens.kt: `printed(ScriptReading.drawn(line, spokenOnly = line.spokenText.isNotBlank())),` -> `line.spokenText.ifEmpty { line.source.orEmpty() },`
    @Test fun `the shared reading screen draws italics`() {
        show { ReadScreenContent(ReadState(snapshot = snap()), script) }
        val drawn = texts()
        assertTrue(drawn.none { '_' in it.text })
        assertTrue(italic(drawn.first { "Enter MR. CLAPBOARD" in it.text }, "Enter MR. CLAPBOARD"))
        assertTrue(italic(drawn.first { "room, sir" in it.text }, "the"))
    }

    // MEASURES (design): the sound screen's script draws printed italics as italics and shows no underscore
    // EXPECTS: docs/WEB-DESIGN.md "Printed `_italic_` marks are drawn as italics, never"
    // IF RED (2): fix before merging
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/ScriptReading.kt: `val italic = run.kind != RunKind.Say` -> `val italic = false`
    @Test fun `the sound screen's lines draw italics`() {
        val said = lineText(speech, Color.Black, Color.Gray)
        val stage = lineText(direction, Color.Black, Color.Gray)
        assertEquals("This is the room, sir.", said.text)
        assertTrue(italic(said, "the"))
        assertEquals("Enter MR. CLAPBOARD.", stage.text)
        assertTrue(italic(stage, "Enter MR. CLAPBOARD."))
    }

    // MEASURES (copy): the TV's instruction names only what an Android leader can see, whose Add a screen is under More
    // EXPECTS: docs/ANDROID-DESIGN.md "**Add a screen** (type the code a TV shows"
    // IF RED (2): fix before merging; a leader hunts for a Reading menu that is not there
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/screens/ReadScreens.kt: `"On the leader's device, choose Add a screen."` -> `"On the leader's device: Reading, then Add a screen."`
    @Test fun `the pairing screen names no menu the leader lacks`() {
        show { PairContent("4T7M2K", null, {}) }
        val words = texts().map { it.text }
        assertTrue(words.any { "Add a screen" in it })
        assertTrue(words.none { "Reading," in it })
    }

    // MEASURES (copy): the phone-only screen's list takes the Oxford comma
    // EXPECTS: docs/DESIGN-COPY-REVIEW.md "the Oxford comma"
    // IF RED (2): fix before merging
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/screens/JoinScreens.kt: `"Open this on a phone, tablet, or computer."` -> `"Open this on a phone, tablet or computer."`
    @Test fun `the phone-only screen has the Oxford comma`() {
        show { PhoneOnlyScreen("eardrama.org/parts", {}) }
        assertTrue(texts().none { Regex("\\w+, \\w+ (or|and) \\w+").containsMatchIn(it.text) })
    }

    // MEASURES (design): the initial on a held part's colored circle can be read
    // EXPECTS: docs/platforms/design-system.md "`color.onGenre` is the text on a mark used as a fill"
    // IF RED (2): fix before merging; who holds a part is a gray smudge
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/screens/OpenPlaysScreens.kt: `color = onMark, maxLines = 1)` -> `color = muted, maxLines = 1)`
    @Test fun `an invitation's initials stand out from their circles`() {
        var mark = Color.Unspecified
        show {
            Box(Modifier.background(Color.White)) {
                mark = partMark(script, com.example.appname.plays.PartID.role("CLAP"))!!
                InvitePartRow(OpenPart("role:CLAP", 1, "done", "Sam Rivera"), script, false, false, false, false, emptySet(), {}, {})
            }
        }
        val drawn = bitmap()
        // The circle is 48 dp, 16 dp in from the side and centered in the 64 dp row; its middle half holds the letter.
        val d = compose.density.density
        var best = 1f
        for (x in (28 * d).toInt() until (52 * d).toInt()) for (y in (20 * d).toInt() until (44 * d).toInt()) {
            val (hi, lo) = listOf(Color(drawn.getPixel(x, y)).luminance(), mark.luminance()).sortedDescending()
            best = maxOf(best, (hi + 0.05f) / (lo + 0.05f))
        }
        assertTrue("contrast $best", best >= 4.5f)
    }

    // MEASURES (design): the casting board's headings start at the same side margin as its buttons
    // EXPECTS: docs/DESIGN-COPY-REVIEW.md "columns that do not line up"
    // IF RED (2): fix before merging
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/screens/ReadScreens.kt: `SectionHeader("Parts", Modifier.bleed())` -> `SectionHeader("Parts")`
    @Test fun `the casting board has one side margin`() {
        val facts = ReadClass.Facts(script)
        show { CastingBoardContent(facts, listOf(ReadCore.Seat("s1", "Ada")), emptyList(), null, false, {}, { _, _ -> }, { _, _, _ -> }, {}, {}, {}) }
        val button = compose.onNodeWithText("Fill evenly").fetchSemanticsNode().boundsInRoot.left
        listOf("Seats", "Ada", "Parts", "CLAP").forEach { word ->
            val left = compose.onNodeWithText(word, useUnmergedTree = true).fetchSemanticsNode().boundsInRoot.left
            assertEquals("$word starts apart from the buttons", button, left, 1f)
        }
    }

    // MEASURES (design): a show's drawn label stays inside a window that is wider than it is tall, so it never runs into the name under it
    // EXPECTS: docs/DESIGN-COPY-REVIEW.md "nothing cut off, covered"
    // IF RED (2): fix before merging; the art's frame crosses the show's name on Home
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/Grammar.kt: `if (square) Modifier.clip(WindowShape)` -> `if (true) Modifier.fillMaxSize().clip(WindowShape)`
    @Test fun `a wide window's label stays inside it`() {
        show {
            Box(Modifier.size(300.dp, 320.dp).background(Color.White), contentAlignment = Alignment.Center) {
                PictureWindow(null, "Jack Benny Program", "comedy", Modifier.size(300.dp, 200.dp))
            }
        }
        val drawn = bitmap()
        val d = compose.density.density
        listOf(30, 290).forEach { y ->
            (10 until 290 step 10).forEach { x -> assertEquals("drawn outside the window at $x, $y", -1, drawn.getPixel((x * d).toInt(), (y * d).toInt())) }
        }
    }
}
