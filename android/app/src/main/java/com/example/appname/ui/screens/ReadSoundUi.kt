package com.example.appname.ui.screens

import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.VolumeShaper
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.appname.ui.LocalAppContainer
import com.example.appname.ui.theme.Spacing
import com.example.appname.plays.PlayScript
import com.example.appname.plays.ReadCore
import com.example.appname.plays.ReadSnapshot
import com.example.appname.plays.ReadSound
import com.example.appname.plays.SoundCore
import com.example.appname.plays.SoundPack
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

// The Sound seat (PLAYS-DESIGN §12.2): the holder's pads on their own device, and the shared screen that plays them.

/** The pads, Stop, Add a sound, and Done. A press only names a pack sound to the room. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun RoomSoundPads(
    snap: ReadSnapshot,
    script: PlayScript,
    screen: Boolean,
    added: MutableMap<Int, List<String>>,
    onPress: (String?) -> Unit,
    onPads: (List<String>) -> Unit,
    onDone: () -> Unit,
) {
    val plays = LocalAppContainer.current.plays
    var attempt by remember { mutableIntStateOf(0) }
    val state by produceState<SoundPack.State?>(null, attempt) { value = null; value = withContext(Dispatchers.IO) { plays.soundPack.manifest() } }
    var adding by remember { mutableStateOf(false) }
    val pack = (state as? SoundPack.State.Ready)?.pack
    val scene = ReadSound.scene(script, snap.cursor)
    val pads = ReadCore.scenePads(ReadSound.placed(script, snap.productionId?.let { plays.store.findShared(it) }, scene), added[scene.first].orEmpty())
    // The screen fetches the scene's pads from what the room holds.
    LaunchedEffect(pads) { if (pads != snap.pads) onPads(pads) }

    Column(Modifier.fillMaxWidth().semantics { contentDescription = "Sound" }, verticalArrangement = Arrangement.spacedBy(Spacing.S1.dp)) {
        if (pack == null) {
            if (state == null) {
                CircularProgressIndicator(Modifier.semantics { contentDescription = "Loading sounds" })
            } else {
                Text("Sounds are not available.", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.error)
                OutlinedButton(onClick = { attempt += 1 }) { Text("Try again") }
            }
            TextButton(onClick = onDone) { Text("Done") }
            return@Column
        }
        if (!screen) Text("Add a screen to hear them.", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (pads.isNotEmpty()) {
            FlowRow(
                Modifier.heightIn(max = 220.dp).verticalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp), verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp),
            ) {
                pads.forEach { id ->
                    FilledTonalButton(onClick = { onPress(id) }, enabled = screen && id in snap.pads, modifier = Modifier.width(104.dp).heightIn(min = 64.dp), shape = MaterialTheme.shapes.medium) {
                        Text(pack.cues.firstOrNull { it.id == id }?.title ?: id, textAlign = TextAlign.Center)
                    }
                }
            }
        }
        FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
            OutlinedButton(onClick = { onPress(null) }, enabled = screen) { Text("Stop") }
            OutlinedButton(onClick = { adding = true }, enabled = pads.size < ReadCore.MAX_PADS) { Text("Add a sound") }
            TextButton(onClick = onDone) { Text("Done") }
        }
    }
    if (adding && pack != null) {
        var query by remember { mutableStateOf("") }
        val found = SoundCore.search(pack.cues, query).filter { it.id !in pads }
        AlertDialog(
            onDismissRequest = { adding = false },
            title = { Text("Add a sound") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
                    OutlinedTextField(query, { query = it }, Modifier.fillMaxWidth(), label = { Text("Search sounds") }, singleLine = true)
                    if (found.isEmpty()) Text("No sound by that name.", style = MaterialTheme.typography.labelMedium)
                    LazyColumn(Modifier.heightIn(max = 320.dp)) {
                        items(found, key = { it.id }) { cue ->
                            TextButton(onClick = { added[scene.first] = added[scene.first].orEmpty() + cue.id; adding = false }, modifier = Modifier.fillMaxWidth()) { Text(cue.title) }
                        }
                    }
                }
            },
            confirmButton = { TextButton(onClick = { adding = false }) { Text("Cancel") } },
        )
    }
}

/** The shared screen's pads: each scene's files are fetched as the room names them, and each press plays once. */
@Composable
internal fun ScreenPads(snap: ReadSnapshot?) {
    val plays = LocalAppContainer.current.plays
    val scope = rememberCoroutineScope()
    val playing = remember { mutableListOf<MediaPlayer>() }
    var seen by remember { mutableStateOf<Int?>(null) }
    var stops by remember { mutableIntStateOf(0) }

    fun stop(fade: Boolean) {
        stops += 1
        val was = playing.toList()
        playing.clear()
        if (!fade) { was.forEach { it.release() }; return }
        val down = VolumeShaper.Configuration.Builder().setDuration(ReadSound.FADE_MS).setCurve(floatArrayOf(0f, 1f), floatArrayOf(1f, 0f)).build()
        was.forEach { runCatching { it.createVolumeShaper(down).apply(VolumeShaper.Operation.PLAY) } }
        scope.launch { delay(ReadSound.FADE_MS); was.forEach { it.release() } }
    }

    suspend fun file(id: String) = withContext(Dispatchers.IO) {
        val pack = (plays.soundPack.manifest() as? SoundPack.State.Ready)?.pack ?: return@withContext null
        val cue = pack.cues.firstOrNull { it.id == id } ?: return@withContext null
        runCatching { plays.soundPack.fetchCue(pack, cue) }.getOrNull() ?: return@withContext null
        cue to plays.soundPack.file(pack, cue)
    }

    LaunchedEffect(snap?.pads) { snap?.pads.orEmpty().forEach { file(it) } }
    LaunchedEffect(snap) {
        val s = snap ?: return@LaunchedEffect
        val step = ReadSound.step(s, seen)
        seen = step.seen
        if (step.silence) { stop(fade = false); return@LaunchedEffect }
        step.presses.forEach { press ->
            if (press == null) { stop(fade = true); return@forEach }
            val at = stops
            // On the composition's scope, so the next snapshot never cancels a sound still being fetched.
            scope.launch {
                val (cue, f) = file(press) ?: return@launch
                if (at != stops) return@launch
                val player = runCatching {
                    MediaPlayer().apply {
                        setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
                        setDataSource(f.path)
                        isLooping = cue.loop
                        prepare()
                        start()
                    }
                }.getOrNull() ?: return@launch
                playing += player
                player.setOnCompletionListener { playing -= it; it.release() }
            }
        }
    }
    DisposableEffect(Unit) { onDispose { stop(fade = false) } }
}
