package com.example.appname.ui.screens

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import android.view.accessibility.AccessibilityManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.example.appname.plays.AudioRoute
import com.example.appname.plays.MicCheck
import com.example.appname.plays.MicCheckState
import com.example.appname.plays.DeviceLiveAudio
import com.example.appname.plays.PartID
import com.example.appname.plays.RecordingSession
import com.example.appname.plays.RecordingSession.Mode
import com.example.appname.plays.RecordingSession.Phase
import com.example.appname.plays.SystemStandInVoice
import com.example.appname.plays.TakeAudio
import com.example.appname.ui.rememberCast
import com.example.appname.ui.rememberDeviceVoices
import com.example.appname.ui.Haptic
import com.example.appname.ui.LocalAppContainer
import com.example.appname.ui.recordButtonColors
import com.example.appname.ui.rememberHaptics
import com.example.appname.ui.theme.Spacing
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private enum class Preflight { Ready, MicrophoneDenied }

/**
 * Recording one part in one of three modes (PLAYS-DESIGN §2.3-2.4, owner ruling 4, ANDROID-DESIGN
 * §4.9b): Run through, Line by line, Step. The cue line plays labeled when the device voice reads it,
 * the performer's line stands on their part's board, and one round control records. A keyboard or
 * remote drives it too: Space or the headset key records, stops or pauses, Enter keeps the take and
 * moves on, the arrow keys move by line (§7).
 */
@Composable
fun RecordingScreen(productionId: String, part: PartID, onBack: () -> Unit, startLine: String? = null) {
    val container = LocalAppContainer.current
    val plays = container.plays
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val haptics = rememberHaptics()
    val script = rememberCastScript(productionId)
    var session by remember { mutableStateOf<RecordingSession?>(null) }
    var voice by remember { mutableStateOf<SystemStandInVoice?>(null) }
    val voices = rememberDeviceVoices()
    val castHandle = rememberCast(voices, script, productionId)
    var preflight by remember { mutableStateOf(Preflight.Ready) }
    val audio = remember { DeviceLiveAudio(context) }
    val mic = MicCheck.session
    val check by mic.state.collectAsState()
    var failure by remember { mutableStateOf<String?>(null) }
    var announcing by remember { mutableStateOf(false) }
    var index by remember { mutableIntStateOf(0) }

    DisposableEffect(Unit) {
        plays.store.hold(productionId)
        onDispose {
            mic.cancel(audio)
            session?.end()
            voice?.close()
            plays.store.release(productionId)
            plays.leftStudio(productionId)
        }
    }

    /** The microphone is asked for here, at the moment of recording, never at launch. */
    fun open() {
        val production = plays.store.production(productionId) ?: return
        val cast = script ?: return
        val voiceCast = castHandle?.cast ?: return
        preflight = Preflight.Ready
        if (container.playback.state.value.isPlaying) container.playback.togglePlay()
        val standIn = voice ?: SystemStandInVoice(context, voiceCast).also { voice = it }
        val accessibility = context.getSystemService(AccessibilityManager::class.java)
        val s = RecordingSession(
            production, cast, part, plays.store, audio,
            com.example.appname.plays.KokoroStandIn(voiceCast, standIn) { text, id, speed -> if (com.example.appname.BuildConfig.KOKORO_VOICES) container.kokoro.render(cast.id, text, id, speed) else null },
            announce = {
                // TalkBack speaks through the speaker the microphone hears, so it
                // says "Your line" before listening starts and nothing while it listens.
                if (accessibility?.isTouchExplorationEnabled == true) {
                    announcing = true
                    delay(1_200)
                }
            },
        )
        s.setMode(RecordingSession.Mode.remembered(context))
        session = s
        index = (if (startLine != null) s.lines.indexOfFirst { it.id == startLine } else s.lines.indexOfFirst { production.usableTake(it.id) == null }).coerceAtLeast(0)
        scope.launch { s.begin() }
    }

    /** The check takes the screen first when it is due (PLAYS-DESIGN §4.3); its way on opens the session. */
    fun begin() {
        failure = null
        if (mic.needed(audio.inputKey())) {
            try { mic.open(audio) } catch (e: Exception) { failure = e.message ?: "The microphone could not be opened." }
            return
        }
        open()
    }

    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) begin() else preflight = Preflight.MicrophoneDenied
    }

    fun start() {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            begin()
        } else {
            permission.launch(Manifest.permission.RECORD_AUDIO)
        }
    }

    val s = session
    val phase = s?.phase?.collectAsState()?.value
    val inRecorder = s != null && s.started
    val route by rememberRoute(audio, check != null)
    Scaffold(topBar = { if (!inRecorder) BackBar(onBack, part.title) }) { padding ->
        Column(Modifier.fillMaxSize().padding(padding)) {
            when {
                s != null && s.started -> Prompter(
                    session = s,
                    index = index,
                    announcing = announcing,
                    onIndex = { index = it.coerceIn(0, (s.lines.size - 1).coerceAtLeast(0)) },
                    onAnnounced = { announcing = false },
                    refusal = null,
                    loadWave = { take ->
                        withContext(Dispatchers.IO) {
                            runCatching {
                                takePeaks(TakeAudio.read(plays.store.takeFile(s.production.value, take)).first)
                            }.getOrNull()
                        }
                    },
                    onClose = {
                        s.end()
                        onBack()
                    },
                    onDone = {
                        // Done closes the recorder and changes no state (PLAYS-DESIGN §2.13 rule 5).
                        s.end()
                        onBack()
                    },
                    haptics = haptics,
                )
                else -> StartPanel(
                    preflight = preflight,
                    failure = failure ?: (phase as? Phase.Failed)?.message,
                    check = check,
                    route = route,
                    onStart = { start() },
                    onAnswer = { if (mic.answer(audio)) open() },
                    onSettings = {
                        context.startActivity(
                            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null)),
                        )
                    },
                )
            }
        }
    }
}

@Composable
private fun StartPanel(
    preflight: Preflight,
    failure: String?,
    check: MicCheckState?,
    route: AudioRoute,
    onStart: () -> Unit,
    onAnswer: () -> Unit,
    onSettings: () -> Unit,
) {
    Column(
        Modifier.fillMaxSize().padding(Spacing.S6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(Spacing.S4.dp, Alignment.CenterVertically),
    ) {
        when {
            check != null -> MicCheckPanel(check, route, onStart = onAnswer)
            preflight == Preflight.Ready -> {
                Button(onClick = onStart, colors = recordButtonColors()) {
                    Icon(Icons.Filled.Mic, contentDescription = null)
                    Text("Start recording", Modifier.padding(start = Spacing.S2.dp))
                }
            }
            preflight == Preflight.MicrophoneDenied -> {
                Text("Ear Drama needs the microphone to record your part.", textAlign = TextAlign.Center, style = MaterialTheme.typography.bodyMedium)
                OutlinedButton(onClick = onSettings) { Text("Open settings") }
            }
        }
        failure?.let { ErrorLine(it) }
    }
}

/** Feeds the stateless recorder from the session's flows and carries its actions back to the session. */
@Composable
private fun Prompter(
    session: RecordingSession,
    index: Int,
    announcing: Boolean,
    onIndex: (Int) -> Unit,
    onAnnounced: () -> Unit,
    refusal: String?,
    loadWave: suspend (com.example.appname.plays.Take) -> FloatArray?,
    onClose: () -> Unit,
    onDone: () -> Unit,
    haptics: (Haptic) -> Unit,
) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    val phase by session.phase.collectAsState()
    val production by session.production.collectAsState()
    val mode by session.mode.collectAsState()
    val run by session.run.collectAsState()
    val lit by session.lit.collectAsState()
    val overrun by session.overrun.collectAsState()
    val lines = session.lines
    if (lines.isEmpty()) {
        Text("No lines in this part.", Modifier.padding(Spacing.S6.dp), style = MaterialTheme.typography.bodyMedium)
        return
    }
    var rate by remember { mutableFloatStateOf(session.standInRate) }
    val levels = remember { mutableStateListOf<Float>() }
    var seconds by remember { mutableIntStateOf(0) }
    val listening = phase is Phase.Listening
    LaunchedEffect(listening) {
        levels.clear()
        seconds = 0
        if (!listening) return@LaunchedEffect
        var elapsed = 0
        while (true) {
            delay(60)
            levels.add(session.level.value)
            if (levels.size > 48) levels.removeAt(0)
            elapsed += 60
            seconds = elapsed / 1_000
        }
    }
    LaunchedEffect(phase) {
        if (phase is Phase.Listening) haptics(Haptic.Selection) else onAnnounced()
    }
    // A run moves through the part's lines by itself: the screen follows the line being listened to, or the next own line after the cue.
    LaunchedEffect(phase, run) {
        val ph = phase
        if (run == null) return@LaunchedEffect
        val target = when {
            ph is Phase.Listening -> ph.lineID
            ph is Phase.Cue && ph.run -> {
                val at = session.script.lines.indexOfFirst { it.id == ph.lineID }
                lines.firstOrNull { l -> session.script.lines.indexOfFirst { it.id == l.id } > at }?.id
            }
            else -> null
        }
        target?.let { id -> onIndex(lines.indexOfFirst { it.id == id }) }
    }
    val at = index.coerceIn(0, lines.size - 1)
    val current = lines[at]
    val running = run != null && phase !is Phase.RunReview && phase !is Phase.Failed

    fun primary() {
        when {
            running -> session.pause()
            listening -> session.stopListening()
            phase is Phase.Cue -> session.cancel()
            session.isBusy -> Unit
            mode == Mode.Run -> scope.launch { session.runThrough(current.id) }
            else -> scope.launch { session.record(current.id) }
        }
    }
    fun keep() {
        if (session.isBusy) return
        if (at + 1 < lines.size) onIndex(at + 1) else session.setMode(mode)
    }
    val ui = RecorderUi(
        script = session.script,
        part = session.part,
        production = production,
        phase = phase,
        mode = mode,
        runTakes = session.runTakes().let { if (run == null) emptyList() else it },
        running = run != null,
        index = at,
        levels = levels.toList(),
        seconds = seconds,
        announcing = announcing,
        rate = rate,
        refusal = refusal,
        lit = lit,
        overrun = overrun,
    )
    val actions = RecorderActions(
        onClose = onClose,
        onMode = { if (session.setMode(it)) { it.remember(context); haptics(Haptic.Selection) } },
        onSelect = { onIndex(it); haptics(Haptic.Selection) },
        onMove = { step -> if (!session.isBusy) onIndex(at + step) },
        onRecord = { primary() },
        onStop = { primary() },
        onCancel = { primary() },
        onRunFrom = { primary() },
        onPause = { primary() },
        onKeep = { keep() },
        onAgain = { id -> scope.launch { session.record(id) } },
        onWithCue = { take -> scope.launch { session.playWithCue(take) } },
        onPlayTake = { take -> scope.launch { session.playTake(take) } },
        onChoose = { take -> session.choose(take) },
        onCue = { id -> scope.launch { session.playCue(id) } },
        onRunUp = { scope.launch { session.record(current.id, runUp = true) } },
        onHearRead = { scope.launch { session.hearItRead(current.id) } },
        onRate = { rate = it; session.standInRate = it },
        onKeepRun = { session.keepRun() },
        onDiscardRun = { session.discardRun() },
        onDone = onDone,
        loadWave = loadWave,
    )
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { runCatching { focus.requestFocus() } }
    RecorderView(
        ui, actions,
        Modifier
            .focusRequester(focus)
            .focusable()
            .onPreviewKeyEvent { event ->
                if (event.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                when (event.key) {
                    Key.Spacebar, Key.HeadsetHook, Key.MediaPlayPause -> { primary(); true }
                    Key.Enter, Key.NumPadEnter -> { if (phase is Phase.Review) keep(); true }
                    Key.DirectionLeft, Key.DirectionUp -> { if (!session.isBusy && run == null && at > 0) onIndex(at - 1); true }
                    Key.DirectionRight, Key.DirectionDown -> { if (!session.isBusy && run == null) onIndex(at + 1); true }
                    else -> false
                }
            },
    )
}
