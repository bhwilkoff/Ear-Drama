package com.example.appname.ui.screens

import android.content.Context
import com.example.appname.plays.OwnCue
import com.example.appname.data.EpisodeRow
import com.example.appname.data.TranscriptFollow
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.draw.drawBehind
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.material3.TextButton
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.interaction.collectIsDraggedAsState
import androidx.compose.foundation.clickable
import androidx.compose.foundation.background
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.runtime.remember
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import com.example.appname.ui.ClaimTvFocus
import com.example.appname.ui.LocalIsTelevision
import com.example.appname.ui.tvFocusMark
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.appname.data.Transcript
import com.example.appname.ui.CenteredBox
import com.example.appname.ui.EmptyMessage
import com.example.appname.ui.LoadableContent
import com.example.appname.ui.LocalAppContainer
import com.example.appname.ui.episodeTitle
import com.example.appname.ui.rememberCatalogQuery
import com.example.appname.ui.theme.Spacing

private sealed interface TranscriptLoad {
    data object Loading : TranscriptLoad
    data class Loaded(val text: String) : TranscriptLoad
    data class Timed(val cues: List<OwnCue>) : TranscriptLoad
    data class Failed(val offline: Boolean) : TranscriptLoad
}

/**
 * R16, text is a peer of sound: archive.org's automatic transcript, fetched
 * from its own URL when opened (never bundled), as plain selectable text at
 * the body size, so font scaling applies.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TranscriptScreen(id: String, onBack: () -> Unit) {
    val container = LocalAppContainer.current
    val detail by rememberCatalogQuery(id) { db -> db.episodeDetail(id) }
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(Transcript.LABEL) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                },
            )
        },
    ) { padding ->
        LoadableContent(detail, Modifier.padding(padding)) { d ->
            val url = d?.transcriptUrl
            if (d == null || url == null) {
                EmptyMessage("This episode has no transcript.", Modifier.padding(padding))
                return@LoadableContent
            }
            val context = LocalContext.current
            var attempt by rememberSaveable { mutableIntStateOf(0) }
            val load by produceState<TranscriptLoad>(TranscriptLoad.Loading, url, attempt) {
                value = TranscriptLoad.Loading
                // No times, or times that cannot be had: the plain text, and no word about why.
                val cues = try {
                    container.api.transcriptCues(url)
                } catch (e: kotlinx.coroutines.CancellationException) {
                    throw e
                } catch (_: Exception) {
                    null
                }
                value = if (cues != null) TranscriptLoad.Timed(cues) else try {
                    TranscriptLoad.Loaded(container.api.text(url))
                } catch (e: kotlinx.coroutines.CancellationException) {
                    throw e
                } catch (_: Throwable) {
                    TranscriptLoad.Failed(offline = !isOnline(context))
                }
            }
            when (val state = load) {
                TranscriptLoad.Loading -> CenteredBox(Modifier.padding(padding)) {
                    CircularProgressIndicator(Modifier.semantics { contentDescription = "Loading" })
                }
                is TranscriptLoad.Failed -> CenteredBox(Modifier.padding(padding)) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(
                            if (state.offline) "You are offline." else "The transcript did not load.",
                            style = MaterialTheme.typography.bodyMedium,
                            textAlign = TextAlign.Center,
                        )
                        Spacer(Modifier.height(Spacing.S4.dp))
                        Button(onClick = { attempt++ }) { Text("Try again") }
                    }
                }
                is TranscriptLoad.Timed -> TimedTranscript(d.episode, url, d.recordings.firstOrNull()?.url, state.cues, Modifier.padding(padding))
                is TranscriptLoad.Loaded -> if (LocalIsTelevision.current) {
                    TvTranscript(episodeTitle(d.episode), Transcript.lines(state.text), Modifier.padding(padding))
                } else Column(
                    Modifier
                        .fillMaxSize()
                        .padding(padding)
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp),
                ) {
                    Text(
                        episodeTitle(d.episode),
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Spacer(Modifier.height(Spacing.S3.dp))
                    SelectionContainer {
                        Text(
                            Transcript.lines(state.text).joinToString("\n"),
                            style = MaterialTheme.typography.bodyMedium,
                            modifier = Modifier.widthIn(max = 680.dp),
                        )
                    }
                }
            }
        }
    }
}

/**
 * The words follow the voice (§4.7a, WEB-DESIGN §4.5a): the cues as rows (a TV: paragraphs of four), the one said
 * marked and kept in view. The person's own drag (a TV: Up or Down) stops that until Back to the line, and a row
 * pressed plays from there.
 */
@Composable
private fun TimedTranscript(
    episode: EpisodeRow,
    url: String,
    defaultCopy: String?,
    cues: List<OwnCue>,
    modifier: Modifier,
) {
    val engine = LocalAppContainer.current.playback
    val now by engine.state.collectAsState()
    val guest = rememberIsRoomGuest()
    val tv = LocalIsTelevision.current
    val rows = remember(cues, tv) { cues.indices.chunked(if (tv) TranscriptFollow.PARAGRAPH else 1) }
    val starts = remember(cues) { cues.map { it.at?.first ?: 0L } }
    val mine = now.episode?.id == episode.id
    val read = mine && now.url?.let { TranscriptFollow.sameCopy(url, it) } == true
    val line = if (read) TranscriptFollow.line(starts, now.positionMs) else null
    val lit = line?.let { if (tv) TranscriptFollow.paragraphOf(it) else it }
    var following by rememberSaveable { mutableStateOf(true) }
    val list = rememberLazyListState()
    val dragged by list.interactionSource.collectIsDraggedAsState()
    LaunchedEffect(dragged) { if (dragged) following = false }
    val heard = remember { FocusRequester() }
    LaunchedEffect(lit, following) {
        if (following && lit != null) {
            list.animateScrollToItem(lit, -(list.layoutInfo.viewportSize.height * 2 / 5))
            // On a TV the focus goes with the line, so the next press starts from what is on screen.
            if (tv) runCatching { heard.requestFocus() }
        }
    }
    val first = remember { FocusRequester() }
    if (tv) ClaimTvFocus(first, rows.size)
    fun press(row: List<Int>) {
        // On another copy a line does nothing; a Listen Together guest's place is the host's.
        if (guest || (mine && !read)) return
        val at = starts[row.first()]
        following = true
        if (read) {
            engine.seekTo(at)
            if (!now.playWhenReady) engine.togglePlay()
        } else {
            engine.play(episode, url = defaultCopy, startMs = at)
        }
    }
    Column(modifier.fillMaxSize()) {
        Text(
            episodeTitle(episode),
            style = MaterialTheme.typography.titleMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp),
        )
        LazyColumn(
            Modifier.weight(1f).fillMaxWidth().onPreviewKeyEvent {
                if (tv && it.type == KeyEventType.KeyDown && (it.key == Key.DirectionUp || it.key == Key.DirectionDown)) following = false
                false
            },
            state = list,
            contentPadding = PaddingValues(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp),
        ) {
            itemsIndexed(rows, key = { i, _ -> i }) { i, row ->
                val isLit = i == lit
                val ink = MaterialTheme.colorScheme.primary
                Text(
                    row.joinToString(" ") { cues[it].text },
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier
                        .widthIn(max = 680.dp)
                        .fillMaxWidth()
                        .then(if (tv && i == 0) Modifier.focusRequester(first) else Modifier)
                        .then(if (tv && isLit) Modifier.focusRequester(heard) else Modifier)
                        .then(if (tv) Modifier.tvFocusMark() else Modifier)
                        // A tint and a bar, never color alone.
                        .then(
                            if (isLit) Modifier.background(MaterialTheme.colorScheme.surfaceContainerHighest)
                                .drawBehind { drawRect(ink, size = Size(3.dp.toPx(), size.height)) }
                            else Modifier,
                        )
                        .semantics { if (isLit) selected = true }
                        .clickable(onClickLabel = "Play from here") { press(row) }
                        .padding(horizontal = Spacing.S2.dp, vertical = Spacing.S1.dp),
                )
            }
        }
        if (!following && lit != null) {
            TextButton(onClick = { following = true }, modifier = Modifier.align(Alignment.CenterHorizontally).tvFocusMark()) {
                Text("Back to the line")
            }
        }
    }
}

/** A shown transcript's times for the episode on the player, or null while unread and when there are none. */
@Composable
internal fun rememberTranscriptCues(url: String?): List<OwnCue>? {
    val container = LocalAppContainer.current
    val cues by produceState<List<OwnCue>?>(null, url) {
        value = null
        value = try {
            url?.let { container.api.transcriptCues(it) }
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (_: Exception) {
            null
        }
    }
    return cues
}

/** A TV's captions under the picture: the line said and the next, only on the copy they were read from. */
@Composable
internal fun TvCaptions(url: String, cues: List<OwnCue>, playing: String?, positionMs: Long) {
    if (playing == null || !TranscriptFollow.sameCopy(url, playing)) return
    val at = TranscriptFollow.line(cues.map { it.at?.first ?: 0L }, positionMs)
    Column(Modifier.fillMaxWidth().padding(top = Spacing.S2.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        TranscriptFollow.caption(at, cues.size).forEachIndexed { index, i ->
            Text(
                cues[i].text,
                style = MaterialTheme.typography.titleMedium,
                color = if (index == 0) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
                maxLines = 2,
            )
        }
    }
}

/**
 * On a TV (§9.2) the remote has no scroll gesture and no selection, so each
 * sentence is a D-pad stop with the focus ring and the list scrolls to it;
 * the first claims focus on entry.
 */
@Composable
private fun TvTranscript(title: String, lines: List<String>, modifier: Modifier) {
    val first = remember { FocusRequester() }
    ClaimTvFocus(first, lines.size)
    LazyColumn(
        modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp),
    ) {
        item(key = "title") {
            Text(
                title,
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(bottom = Spacing.S3.dp),
            )
        }
        itemsIndexed(lines, key = { i, _ -> i }) { i, line ->
            Text(
                line,
                style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier
                    .widthIn(max = 680.dp)
                    .then(if (i == 0) Modifier.focusRequester(first) else Modifier)
                    .tvFocusMark()
                    .focusable()
                    .padding(Spacing.S1.dp),
            )
        }
    }
}

private fun isOnline(context: Context): Boolean {
    val cm = context.getSystemService(ConnectivityManager::class.java) ?: return true
    val caps = cm.getNetworkCapabilities(cm.activeNetwork) ?: return false
    return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
}
