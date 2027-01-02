package com.example.appname.shots

import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.view.inspector.WindowInspector
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.node.RootForTest
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import androidx.lifecycle.lifecycleScope
import com.example.appname.account.KeystoreSessionStore
import com.example.appname.account.StoredAccount
import com.example.appname.app.AppContainer
import com.example.appname.app.AppNameApplication
import com.example.appname.navigation.InboxRequest
import com.example.appname.navigation.LocalPlayerMuted
import com.example.appname.plays.FindCore
import com.example.appname.plays.MicCheckState
import com.example.appname.plays.PlayLibraryFeed
import com.example.appname.plays.ReadSeatCard
import com.example.appname.plays.ReadSession
import com.example.appname.ui.AppRoot
import com.example.appname.ui.DownloadsScreen
import com.example.appname.ui.ExportRow
import com.example.appname.ui.ListenTogetherSheet
import com.example.appname.ui.LocalAppContainer
import com.example.appname.ui.SeatCardsPrint
import com.example.appname.ui.SignInSheet
import com.example.appname.ui.SiteLinkRows
import com.example.appname.ui.VoicePickerSheet
import com.example.appname.ui.VoicesSheet
import com.example.appname.ui.rememberCast
import com.example.appname.ui.rememberDeviceVoices
import com.example.appname.ui.screens.CastingBoardScreen
import com.example.appname.ui.screens.ClassCodeDialog
import com.example.appname.ui.screens.ClassPageScreen
import com.example.appname.ui.screens.ClassPickScreen
import com.example.appname.ui.screens.DramaScreen
import com.example.appname.ui.screens.EarScreen
import com.example.appname.ui.screens.InvitationScreen
import com.example.appname.ui.screens.JoinContent
import com.example.appname.ui.screens.JoinSheet
import com.example.appname.ui.screens.LIST_HISTORY
import com.example.appname.ui.screens.LibraryListScreen
import com.example.appname.ui.screens.MarkEditSheet
import com.example.appname.ui.screens.MicCheckPanel
import com.example.appname.ui.screens.OwnAddScreen
import com.example.appname.ui.screens.OwnPartsScreen
import com.example.appname.ui.screens.PartsScreen
import com.example.appname.ui.screens.PersonScreen
import com.example.appname.ui.screens.PhoneOnlyScreen
import com.example.appname.ui.screens.PlayCollectionScreen
import com.example.appname.ui.screens.PlayFiltersSheet
import com.example.appname.ui.screens.PlayProductionsScreen
import com.example.appname.ui.screens.PlayScenesScreen
import com.example.appname.ui.screens.PlayerQueuePane
import com.example.appname.ui.screens.ProductionScreen
import com.example.appname.ui.screens.ReadAlongPanel
import com.example.appname.ui.screens.ReadHandover
import com.example.appname.ui.screens.ReadPairScreen
import com.example.appname.ui.screens.ReadRoomScreen
import com.example.appname.ui.screens.ReadScreenScreen
import com.example.appname.ui.screens.ReaderScreen
import com.example.appname.ui.screens.ScriptScreen
import com.example.appname.ui.screens.SeatCardsSheet
import com.example.appname.ui.screens.SoundScreen
import com.example.appname.ui.screens.TranscriptScreen
import com.example.appname.ui.screens.YoursScreen
import com.example.appname.ui.VoicesStepSheet
import com.example.appname.plays.ShareLink
import com.example.appname.ui.theme.AppTheme
import java.io.File
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonObject

/**
 * The capture build's screens that no launch door reaches (`APP_SHOW`, tools/shots.json): each is the app's own composable,
 * fed invented data, as apple/Shots/Gallery.swift does for the Apple build. `APP_DO` then presses controls by their words,
 * one after another (`press:Marks`), so a sheet behind a button is the sheet the app opens. An unknown name, or a control that
 * is not there, is said in full view, so the picture is refused and never reads as the screen.
 */
class GalleryActivity : ComponentActivity() {
    private val container get() = (application as AppNameApplication).container
    private val failure = mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val name = intent.getStringExtra("APP_SHOW").orEmpty()
        if (name in SIGNED_IN) signIn()
        ShotsServer.roomMode = if (name == "TakesSheet") "record" else "read"
        setContent {
            AppTheme(darkTheme = isSystemInDarkTheme(), television = false) {
                CompositionLocalProvider(LocalAppContainer provides container, LocalPlayerMuted provides true) {
                    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                        val scene by produceState<(@Composable () -> Unit)?>(null) {
                            value = try {
                                scene(name, container)
                            } catch (e: Exception) {
                                failure.value = "$name: $e"
                                null
                            }
                        }
                        scene?.invoke()
                        failure.value?.let { Text("NO SUCH SCREEN: $it", Modifier.systemBarsPadding().padding(16.dp)) }
                    }
                }
            }
        }
        intent.getStringExtra("APP_DO")?.let { steps ->
            lifecycleScope.launch { steps.split(';').forEach { press(it.removePrefix("press:")) } }
        }
    }

    /** A made-up account, kept where the app keeps its own. ShotsSeam removes it at the next launch. */
    private fun signIn() {
        val now = System.currentTimeMillis()
        val later = now + 86_400_000L
        KeystoreSessionStore(File(noBackupFilesDir, "account.bin"))
            .save(StoredAccount("shots", later, "shots", later, "u-sam", "google", mergePending = false, lastSyncAt = now))
    }

    private suspend fun press(label: String) {
        repeat(40) {
            delay(500)
            if (click(label)) {
                delay(800)
                return
            }
            // A narrow window keeps some of a bar's actions behind More.
            if (it == 12 && click("More")) delay(500)
            // A phone held sideways has not drawn a row that is further down the list.
            if (it in 4..10) scroll()
        }
        failure.value = "no control says $label"
    }

    private fun click(label: String): Boolean {
        val nodes = WindowInspector.getGlobalWindowViews().flatMap(::roots).asReversed().flatMap(::walk)
        fun words(n: SemanticsNode) =
            n.config.getOrNull(SemanticsProperties.Text).orEmpty().map { it.text } +
                n.config.getOrNull(SemanticsProperties.ContentDescription).orEmpty()
        // A disabled control takes the press and does nothing (Listen through before its voices load): wait for it.
        val can = nodes.filter { it.config.getOrNull(SemanticsActions.OnClick) != null && SemanticsProperties.Disabled !in it.config }
        val found = can.firstOrNull { n -> words(n).any { it.equals(label, ignoreCase = true) } }
            ?: can.firstOrNull { n -> words(n).any { it.contains(label, ignoreCase = true) } }
        return found?.config?.getOrNull(SemanticsActions.OnClick)?.action?.invoke() ?: false
    }

    private fun scroll() {
        WindowInspector.getGlobalWindowViews().flatMap(::roots).flatMap(::walk)
            .forEach { it.config.getOrNull(SemanticsActions.ScrollBy)?.action?.invoke(0f, 300f) }
    }

    private fun roots(view: View): List<SemanticsNode> = when (view) {
        is RootForTest -> listOf(view.semanticsOwner.rootSemanticsNode)
        is ViewGroup -> (0 until view.childCount).flatMap { roots(view.getChildAt(it)) }
        else -> emptyList()
    }

    private fun walk(node: SemanticsNode): List<SemanticsNode> = listOf(node) + node.children.flatMap(::walk)

    /** What [name] draws, once its invented data is in place. */
    private suspend fun scene(name: String, c: AppContainer): @Composable () -> Unit {
        val back: () -> Unit = {}
        suspend fun script() = checkNotNull(c.plays.script(PLAY)) { "the bundled play is missing" }
        // A library lists a production only once it holds a take or a share, so each is marked shared.
        suspend fun production() = c.plays.store.create(script()).id.also { c.plays.store.setShare(it, ShareLink("shots-$it")) }
        suspend fun own() = c.plays.own.create(
            "The Lunch Counter",
            "ANNA: Is this seat taken?\nBEN: Only by my hat.\nANNA: Then your hat may order first.\n(A BELL RINGS.)\nBEN: It always has the soup.",
        ).id
        suspend fun episode(id: String) = checkNotNull(c.catalog.awaitDb()?.episodeDetail(id)) { "no episode $id" }.episode
        suspend fun room() {
            val session = ReadSession(c.readWire, lifecycleScope, after = c.appScope)
            session.join(ShotsServer.ROOM_CODE, JsonObject(emptyMap()))
            ReadHandover.hold(session)
        }
        return when (name) {
            "AccountSheet" -> app(InboxRequest.Tab("Library"))
            "SignInSheet" -> ({ SignInSheet("Sign in to take a part") {} })
            "YoursScreen" -> {
                production()
                production()
                ({ YoursScreen(back) {} })
            }
            "PlayCollectionScreen" -> {
                ShotsServer.published = true
                ({ PlayCollectionScreen("ten-minutes", back, {}, {}) })
            }
            "VoicesStepSheet" -> ({ VoicesStepSheet {} })
            "PlayScenesScreen" -> ({ PlayScenesScreen(2, back) { _, _ -> } })
            "LibraryListScreen" -> {
                listOf(EPISODE, "studioone|1947-09-23", "heartsinharmony|1947-09-22").forEach {
                    c.user.save(episode(it).id, 600_000L, 1_800_000L)
                }
                ({ LibraryListScreen(LIST_HISTORY, back) {} })
            }
            "PlayProductionsScreen" -> {
                production()
                ({ PlayProductionsScreen(PLAY, back) {} })
            }
            "DownloadsScreen" -> ({ DownloadsScreen(back, {}, {}) })
            "OwnAddScreen" -> ({ OwnAddScreen(back) {} })
            "OwnPartsScreen", "OwnBottomSheet" -> {
                val id = own()
                ({ OwnPartsScreen(id, back) {} })
            }
            "EarScreen" -> ({ EarScreen(EPISODE, back) {} })
            "PersonScreen" -> ({ PersonScreen("otrr:801", back, {}) })
            "InvitationScreen" -> {
                c.sharing.hold("A".repeat(43))
                ({ InvitationScreen(back) {} })
            }
            "DramaScreen" -> ({ DramaScreen("d0", back) })
            "ReadScreenScreen" -> ({ ReadScreenScreen(ShotsServer.ROOM_CODE, back) })
            "ReadPairScreen" -> ({ ReadPairScreen(back) })
            "ClassPageScreen" -> ({ ClassPageScreen("C1", back, { _, _ -> }, {}, {}) })
            "ClassPickScreen" -> ({ ClassPickScreen("C1", back) {} })
            "CastingBoardScreen" -> ({ CastingBoardScreen("C1", "P1", back) })
            "PartsScreen" -> ({ PartsScreen(back) { _, _, _, _ -> } })
            "PhoneOnlyScreen" -> ({ PhoneOnlyScreen("eardrama.org/parts", back) })
            "TranscriptScreen" -> ({ TranscriptScreen(EPISODE, back) })
            "ScriptScreen" -> ({ ScriptScreen(PLAY, back, {}) })
            "ProductionScreen" -> {
                val id = production()
                ({ ProductionScreen(id, back, {}) })
            }
            "SoundScreen" -> {
                val id = production()
                ({ SoundScreen(id, back) })
            }
            "ClassCodeDialog" -> ({ ClassCodeDialog("Room 7 Radio", "ABCD2345") {} })
            "ContentsSheet", "SearchSheet", "TextSheet", "NotebookSheet" -> ({ ReaderScreen(PLAY, null, onBack = back) })
            "ExportRow" -> ({ Page { ExportRow() } })
            "HereSheet", "TakesSheet" -> {
                room()
                ({ ReadRoomScreen(ShotsServer.ROOM_CODE, back, {}) })
            }
            "JoinContent, entry" -> ({ Page { JoinContent("", false, null, {}, {}) } })
            "JoinSheet" -> ({ JoinSheet {} })
            "ListenTogetherSheet" -> ({ ListenTogetherSheet("") {} })
            "MarkEditSheet" -> ({ MarkEditSheet("note", AnnotatedString("a tender attachment"), "Say this slowly", {}, {}) })
            "PlayFiltersSheet" -> {
                c.plays.loadRows()
                val ready = c.plays.rows.first { it is PlayLibraryFeed.Rows.Ready } as PlayLibraryFeed.Rows.Ready
                ({ PlayFiltersSheet(ready.rows, FindCore.facets(ready.facets), FindCore.State(), {}, {}) })
            }
            "SeatCardsSheet" -> {
                val cards = SeatCardsPrint.Cards(
                    "Room 7 Radio",
                    "ABCD2345",
                    listOf(ReadSeatCard("S1", "Sam Rivera", "4821"), ReadSeatCard("S2", "Maya Chen", "9057"), ReadSeatCard("S3", "Noah Brooks", "3316")),
                )
                ({ SeatCardsSheet(cards, {}, {}, {}) })
            }
            "VoicesSheet", "VoicePickerSheet" -> {
                val play = script()
                ({
                    val handle = rememberCast(rememberDeviceVoices(), play, null)
                    if (handle != null && name == "VoicesSheet") VoicesSheet(handle, play, {}, {})
                    if (handle != null && name == "VoicePickerSheet") VoicePickerSheet(handle, play, play.castParts.first().id) {}
                })
            }
            "MiniPlayer" -> {
                c.playback.play(episode(EPISODE))
                app()
            }
            "PlayerQueuePane" -> {
                val next = listOf("studioone|1947-09-23", "heartsinharmony|1947-09-22", "jackbennyprogram|1949-12-18").map { episode(it) }
                ({ Page { PlayerQueuePane(next, {}) } })
            }
            "ReadAlongPanel" -> {
                val play = script()
                // The app's callers set these two in from the sides; the panels carry no margin of their own.
                ({ Page { Box(Modifier.padding(horizontal = 16.dp)) { ReadAlongPanel(play, play.lines[3].id, true) } } })
            }
            "MicCheckPanel" -> {
                val check = MicCheckState("Sam Rivera", List(40) { 0.2f + (it % 7) * 0.1f }, ready = true)
                ({ Page { Box(Modifier.padding(horizontal = 16.dp)) { MicCheckPanel(check, null, {}) } } })
            }
            "SiteLinkRows" -> ({ Page { SiteLinkRows() } })
            else -> error("unknown name")
        }
    }

    private fun app(vararg requests: InboxRequest): @Composable () -> Unit = {
        val inbox = remember { mutableStateListOf(*requests) }
        AppRoot(container = container, inbox = inbox, muted = true)
    }

    /** A part with no window of its own, on an empty page inside the system bars. */
    @Composable
    private fun Page(content: @Composable () -> Unit) {
        Column(Modifier.fillMaxSize().systemBarsPadding().padding(vertical = 16.dp)) { content() }
    }

    private companion object {
        const val PLAY = "gut-47826"
        const val EPISODE = "suspense|1949-06-09"
        val SIGNED_IN = setOf("AccountSheet", "ClassPageScreen", "ClassPickScreen", "CastingBoardScreen", "HereSheet", "TakesSheet")
    }
}
