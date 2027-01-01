package com.example.appname.ui.screens

import androidx.core.content.edit
import androidx.compose.material.icons.filled.ClosedCaptionOff
import androidx.compose.material.icons.filled.ClosedCaption
import androidx.compose.foundation.clickable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.foundation.gestures.LocalBringIntoViewSpec
import androidx.compose.foundation.gestures.BringIntoViewSpec
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bedtime
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.FormatQuote
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.automirrored.filled.QueueMusic
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.BottomSheetDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.ListItem
import androidx.compose.material3.VerticalDivider
import androidx.compose.ui.platform.testTag
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconToggleButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.media3.cast.MediaRouteButton
import androidx.media3.common.util.UnstableApi
import com.example.appname.playback.CastRoute
import com.example.appname.playback.NowPlaying
import com.example.appname.playback.NowPlayingStatus
import com.example.appname.playback.PlaybackEngine
import com.example.appname.playback.SleepMode
import com.example.appname.playback.SleepState
import com.example.appname.together.RoomStatus
import com.example.appname.data.EpisodeRow
import com.example.appname.data.Transcript
import com.example.appname.data.labelItem
import com.example.appname.data.backer
import com.example.appname.data.hourET
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import com.example.appname.navigation.SiteLinks
import com.example.appname.ui.ArtCredit
import com.example.appname.ui.QueueToggle
import com.example.appname.ui.TextLink
import com.example.appname.ui.episodeShareTitle
import com.example.appname.ui.EventLine
import com.example.appname.ui.GrammarRow
import com.example.appname.ui.PictureWindow
import com.example.appname.ui.ClaimTvFocus
import com.example.appname.ui.LocalIsTelevision
import com.example.appname.ui.Loadable
import com.example.appname.ui.NowPlayingArt
import com.example.appname.ui.RadioAssets
import com.example.appname.data.RadioPrefs
import com.example.appname.ui.shareLink
import androidx.compose.material.icons.filled.Share
import androidx.compose.foundation.layout.heightIn
import com.example.appname.ui.RadioMenu
import com.example.appname.ui.NowPlayingPeople
import com.example.appname.ui.LocalAppContainer
import com.example.appname.ui.tvFocusMark
import com.example.appname.ui.rememberCatalogQuery
import com.example.appname.ui.SectionHeader
import com.example.appname.ui.episodeTitle
import com.example.appname.ui.formatAirDate
import com.example.appname.ui.formatClock
import com.example.appname.ui.theme.OnAir
import com.example.appname.ui.theme.Spacing

/** §4.13: true while this device is a guest in a room, which listens and never drives. */
@Composable
internal fun rememberIsRoomGuest(): Boolean {
    val room by LocalAppContainer.current.together.status.collectAsState()
    return (room as? RoomStatus.In)?.isHost == false
}

/** The bar above the tabs while an episode is loaded; tapping it opens the player sheet. */
@Composable
fun MiniPlayer(onExpand: () -> Unit) {
    val engine = LocalAppContainer.current.playback
    val now by engine.state.collectAsState()
    val episode = now.episode ?: return
    val title = episodeTitle(episode)
    Surface(color = MaterialTheme.colorScheme.surfaceContainerHigh, tonalElevation = 2.dp) {
        Column {
            if (now.playWhenReady && now.buffering && !now.isPlaying) {
                LinearProgressIndicator(Modifier.fillMaxWidth().semantics { contentDescription = "Loading" }, color = OnAir.colors.play)
            } else if (now.durationMs > 0) {
                LinearProgressIndicator(
                    progress = { (now.positionMs.toFloat() / now.durationMs).coerceIn(0f, 1f) },
                    modifier = Modifier.fillMaxWidth(),
                    color = OnAir.colors.play,
                )
            }
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                GrammarRow(
                    title = title,
                    visual = { m -> PictureWindow(episode.seriesWindowArt, episode.seriesName, episode.seriesGenre, m, label = episode.labelItem()) },
                    onOpen = onExpand,
                    modifier = Modifier.weight(1f),
                    sub = if (now.problem != null) listOf(now.problem) else listOf(episode.seriesName, formatAirDate(episode.airDate)),
                    description = "Now playing: $title, ${episode.seriesName}",
                    openLabel = "Open player",
                )
                CastButton()
                // A guest's Play and Pause are their own (Decision 067): pause holds, play catches up.
                PlayPauseButton(now, engine, filled = false, enabled = true)
            }
        }
    }
}

@Composable
internal fun PlayPauseButton(now: NowPlaying, engine: PlaybackEngine, filled: Boolean, enabled: Boolean, modifier: Modifier = Modifier) {
    val loading = now.playWhenReady && now.buffering && !now.isPlaying
    val icon = if (now.isPlaying || loading) Icons.Filled.Pause else Icons.Filled.PlayArrow
    val label = if (loading) "Loading" else if (now.isPlaying) "Pause" else "Play"
    if (filled) {
        FilledIconButton(
            onClick = engine::togglePlay,
            enabled = enabled,
            modifier = modifier.size(72.dp),
            colors = IconButtonDefaults.filledIconButtonColors(
                containerColor = OnAir.colors.play,
                contentColor = OnAir.colors.onPlay,
            ),
        ) {
            Box(contentAlignment = Alignment.Center) {
                if (loading) CircularProgressIndicator(Modifier.size(60.dp), color = OnAir.colors.onPlay, strokeWidth = 3.dp)
                Icon(icon, contentDescription = label, modifier = Modifier.size(40.dp))
            }
        }
    } else {
        IconButton(onClick = engine::togglePlay, enabled = enabled, modifier = modifier.tvFocusMark(CircleShape)) {
            Box(contentAlignment = Alignment.Center) {
                if (loading) CircularProgressIndicator(Modifier.size(36.dp), color = OnAir.colors.play, strokeWidth = 2.dp)
                Icon(icon, contentDescription = label, tint = if (enabled) OnAir.colors.play else LocalContentColor.current)
            }
        }
    }
}

/** The player (R18): position, skip back 15 and forward 30, speed, and the sleep timer, all here. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PlayerSheet(
    onDismiss: () -> Unit,
    onOpenEpisode: (String) -> Unit,
    onOpenSeries: (String) -> Unit = {},
    onOpenTranscript: (String) -> Unit,
    onListenTogether: () -> Unit,
    onOpenPerson: (String) -> Unit = {},
) {
    val engine = LocalAppContainer.current.playback
    val now by engine.state.collectAsState()
    val room by LocalAppContainer.current.together.status.collectAsState()
    // The controls come back on handoff.
    val guest = rememberIsRoomGuest()
    val episode = now.episode
    val hasTranscript by rememberCatalogQuery(episode?.id) { db ->
        episode?.let { db.episodeDetail(it.id)?.transcriptUrl } != null
    }
    val broadcast by rememberCatalogQuery(episode?.id) { db -> episode?.let { db.episodeDetail(it.id) } }
    // Decision 069: the episode's face, else the series', else its typographic card.
    val face by rememberCatalogQuery(episode?.id) { db ->
        episode?.let { db.episodeDetail(it.id)?.face ?: it.seriesFace }
    }
    val wide = with(LocalDensity.current) { LocalWindowInfo.current.containerSize.width.toDp() } >= PLAYER_PANES_FROM.dp
    // RADIOS-DESIGN §4.2, §10: with Radio on, Now Playing is the radio, full screen; Off brings this sheet back.
    val context = androidx.compose.ui.platform.LocalContext.current
    val radioReady = remember { RadioAssets.data(context).also { RadioPrefs.init(context) } != null }
    val radioOn = RadioPrefs.state.collectAsState().value.on
    if (episode != null && radioOn && radioReady) {
        RadioModeScreen(onClose = onDismiss, onOpenEpisode = onOpenEpisode, onListenTogether = onListenTogether)
        return
    }
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        sheetMaxWidth = if (wide) androidx.compose.ui.unit.Dp.Unspecified else BottomSheetDefaults.SheetMaxWidth,
    ) {
        if (episode == null) {
            Box(Modifier.padding(Spacing.S6.dp)) { Text("Nothing is playing.") }
            return@ModalBottomSheet
        }
        // The sheet is a screen of its own: without this, the keys that led here stop Play from taking the D-pad.
        LaunchedEffect(Unit) { com.example.appname.ui.TvFocusClock.screenOpened() }
        val playerScroll = rememberScrollState()
        // Captions (§4.7a): a TV's, off by default and remembered; offered only once the times were read.
        val captionUrl = (broadcast as? Loadable.Ready)?.value?.takeIf { it.episode.id == episode.id }?.transcriptUrl
        val captionCues = rememberTranscriptCues(if (LocalIsTelevision.current) captionUrl else null)
        val captionStore = remember { context.getSharedPreferences("player", android.content.Context.MODE_PRIVATE) }
        var captions by remember { mutableStateOf(captionStore.getBoolean("captions", false)) }
        val tv = LocalIsTelevision.current
        val head: @Composable () -> Unit = {
        Column(
            Modifier.fillMaxWidth().padding(horizontal = Spacing.S4.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            // The top row (RADIOS-DESIGN §8.1, ANDROID-DESIGN §5.3): the transcript, Radio and Share, never player verbs.
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End, verticalAlignment = Alignment.CenterVertically) {
                if ((hasTranscript as? Loadable.Ready)?.value == true) {
                    IconButton(onClick = { onOpenTranscript(episode.id) }, modifier = Modifier.tvFocusMark(CircleShape)) {
                        Icon(Icons.Filled.FormatQuote, contentDescription = Transcript.LABEL)
                    }
                }
                if (!tv) {
                    RadioMenu()
                    IconButton(onClick = { context.shareLink(episodeShareTitle(episode), SiteLinks.episode(episode.id)) }) {
                        Icon(Icons.Filled.Share, contentDescription = "Share ${episodeShareTitle(episode)}")
                    }
                }
            }
            // R11a: full width, no taller than 44 % of the screen, so Play stays on the first screen;
            // on a short screen it gives up height until Add to queue and Share are in view too (N4b).
            val shown = (face as? Loadable.Ready)?.value ?: episode.seriesFace
            val art = episode.seriesWindowArt ?: shown?.art
            val screenH = with(LocalDensity.current) { LocalWindowInfo.current.containerSize.height.toDp() }
            val maxSide = minOf(screenH * 0.44f, screenH - 560.dp).coerceAtLeast(160.dp)
            Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                NowPlayingArt(art, episode.seriesName, episode.seriesGenre, label = episode.labelItem(), maxSide = maxSide)
                // Shown larger than a page's head, so a credited portrait carries its credit (Decision 069).
                art?.credit?.let { ArtCredit(it, art.evidence) }
                if (captions && captionUrl != null && captionCues != null) TvCaptions(captionUrl, captionCues, now.url, now.positionMs)
            }
            Spacer(Modifier.height(Spacing.S3.dp))
            Column(Modifier.fillMaxWidth()) {
                Text(
                    episodeTitle(episode),
                    style = MaterialTheme.typography.headlineSmall,
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.tvFocusMark()
                        .clickable(onClickLabel = "Open episode") { onOpenEpisode(episode.id) },
                )
                TextLink(
                    episode.seriesName,
                    onClick = { onOpenSeries(episode.seriesKey) },
                )
                // The episode page's facts (bible B12): date, hour, network, sponsor or Sustaining.
                val airDate = formatAirDate(episode.airDate)
                val facts = (broadcast as? Loadable.Ready)?.value
                EventLine(listOf(airDate, airDate?.let { hourET(facts?.airTime) }, episode.network, facts?.let { backer(it.sponsor, it.sustaining) }))
            }
        }
        }
        val transport: @Composable () -> Unit = {
        val playPause = remember { FocusRequester() }
        Column(
            Modifier.fillMaxWidth().padding(horizontal = Spacing.S4.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            val live = LocalAppContainer.current.live
            val liveDay by live.day.collectAsState()
            val liveStation by live.station.collectAsState()
            val onAir = liveDay != null || liveStation != null
            val armed = now.sleep as? SleepState.Armed
            val status = NowPlayingStatus.line(
                loading = now.playWhenReady && now.buffering && !now.isPlaying,
                problem = now.problem,
                onAir = onAir,
                station = liveStation?.let { com.example.appname.data.DisplayVocabulary.genreName(it) },
                others = ((room as? RoomStatus.In)?.members ?: 1) - 1,
                sleep = NowPlayingStatus.sleepText(
                    armed != null,
                    armed?.mode == SleepMode.EndOfEpisode,
                    now.sleepRemainingMs?.let { formatClock(it) },
                ),
            )
            if (status != null) {
                Row(Modifier.padding(top = Spacing.S2.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        status.text,
                        style = MaterialTheme.typography.labelMedium,
                        color = if (status.retry) MaterialTheme.colorScheme.error else LocalContentColor.current,
                        modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                    )
                    if (status.retry) {
                        TextButton(onClick = engine::togglePlay, modifier = Modifier.tvFocusMark()) { Text("Try again") }
                    }
                }
            }
            PositionSlider(now, engine, enabled = NowPlayingStatus.seekable(guest, onAir))
            // On a TV the sheet takes the D-pad on Play or Pause (§9.2); every control wears the ring.
            ClaimTvFocus(playPause, episode.id)
            Row(
                horizontalArrangement = Arrangement.spacedBy(Spacing.S6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                IconButton(onClick = engine::skipBack, enabled = NowPlayingStatus.seekable(guest, onAir), modifier = Modifier.size(56.dp).tvFocusMark(CircleShape)) {
                    Icon(
                        painterResource(androidx.media3.session.R.drawable.media3_icon_skip_back_15),
                        contentDescription = "Back 15 seconds",
                        modifier = Modifier.size(32.dp),
                    )
                }
                PlayPauseButton(now, engine, filled = true, enabled = true, modifier = Modifier.focusRequester(playPause).tvFocusMark(CircleShape))
                IconButton(onClick = engine::skipForward, enabled = NowPlayingStatus.seekable(guest, onAir), modifier = Modifier.size(56.dp).tvFocusMark(CircleShape)) {
                    Icon(
                        painterResource(androidx.media3.session.R.drawable.media3_icon_skip_forward_30),
                        contentDescription = "Forward 30 seconds",
                        modifier = Modifier.size(32.dp),
                    )
                }
            }
            PlayerOptionsRow(
                now, engine, guest, room is RoomStatus.In, onListenTogether, Modifier.padding(vertical = Spacing.S4.dp),
                captions = if (captionCues != null) captions else null,
                onCaptions = { captions = !captions; captionStore.edit { putBoolean("captions", captions) } },
            )
            Row(
                Modifier.fillMaxWidth().padding(bottom = Spacing.S3.dp),
                horizontalArrangement = Arrangement.spacedBy(Spacing.S3.dp, Alignment.CenterHorizontally),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                QueueToggle(episode.id, folded = false)
            }
            if (now.upNext.isNotEmpty() && (!wide || tv)) {
                var queueOpen by remember { mutableStateOf(false) }
                TextButton(onClick = { queueOpen = true }, modifier = Modifier.tvFocusMark()) {
                    Icon(Icons.AutoMirrored.Filled.QueueMusic, contentDescription = null)
                    Spacer(Modifier.size(Spacing.S2.dp))
                    Text("Up next")
                }
                if (queueOpen) {
                    ModalBottomSheet(onDismissRequest = { queueOpen = false }, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
                        PlayerQueuePane(now.upNext, onPlay = { engine.play(it); queueOpen = false })
                    }
                }
            }
            // Decision 067: at an arc's last part the next story is offered, never started by itself.
            val story = now.nextStory
            if (story != null && !guest) {
                OutlinedButton(
                    onClick = { engine.play(story) },
                    modifier = Modifier.padding(bottom = Spacing.S3.dp).tvFocusMark()
                        .semantics { contentDescription = "Next story: ${episodeTitle(story)}" },
                ) {
                    Icon(Icons.Filled.SkipNext, contentDescription = null)
                    Spacer(Modifier.size(Spacing.S2.dp))
                    Text("Next story")
                }
            }
        }
        }
        // D3-9: under the controls, each hidden when it has nothing.
        val people: @Composable () -> Unit = {
        NowPlayingPeople(
            episode,
            onOpenPerson = onOpenPerson,
            onOpenEpisode = onOpenEpisode,
            onPlay = { engine.play(it) },
            modifier = Modifier.padding(bottom = Spacing.S4.dp),
        )
        }
        val controls: @Composable () -> Unit = { head(); transport(); people() }
        if (tv && wide) {
            // §5.3: a TV's screen is short and wide, so the picture and its facts stand beside the controls and Play
            // is on the first screen with them; Up next is a button, never an empty column. A TV's usual scroll puts
            // the focused control 30 percent down, which pushed the picture off the top: here it moves only as far
            // as the focused control needs.
            @OptIn(ExperimentalFoundationApi::class)
            CompositionLocalProvider(LocalBringIntoViewSpec provides object : BringIntoViewSpec {}) {
                Column(Modifier.fillMaxWidth().navigationBarsPadding().verticalScroll(playerScroll)) {
                    Row(Modifier.fillMaxWidth()) {
                        Box(Modifier.weight(1f)) { head() }
                        Box(Modifier.weight(1f)) { transport() }
                    }
                    people()
                }
            }
        } else if (wide) {
            Row(Modifier.fillMaxWidth().navigationBarsPadding()) {
                Column(Modifier.weight(1f).verticalScroll(playerScroll)) { controls() }
                VerticalDivider()
                PlayerQueuePane(now.upNext, onPlay = { engine.play(it) }, modifier = Modifier.weight(1f))
            }
        } else {
            Column(Modifier.fillMaxWidth().navigationBarsPadding().verticalScroll(playerScroll)) { controls() }
        }
    }
}

/**
 * The options row (RADIOS-DESIGN §8.1, ANDROID-DESIGN §5.3; owner 2026-11-29: "The controls are extremely crowded on
 * this view."): at most five equal slots, each a fifth of the row and at least 48 dp tall: Speed (its value), Sleep,
 * Level volume, Listen together, Cast. A TV has no Cast or top row, so Radio takes the fifth slot there (§8.1).
 */
@Composable
internal fun PlayerOptionsRow(
    now: NowPlaying,
    engine: PlaybackEngine,
    guest: Boolean,
    inRoom: Boolean,
    onListenTogether: () -> Unit,
    modifier: Modifier = Modifier,
    onMenu: (String, Boolean) -> Unit = { _, _ -> },
    /** A TV's Captions toggle: its state, or null when there is nothing to caption. */
    captions: Boolean? = null,
    onCaptions: () -> Unit = {},
) {
    val tv = LocalIsTelevision.current
    val slot = Modifier.heightIn(min = 48.dp)
    Row(modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Box(slot.weight(1f), contentAlignment = Alignment.Center) { SpeedMenu(now.speed, engine, enabled = !guest) { onMenu("speed", it) } }
        Box(slot.weight(1f), contentAlignment = Alignment.Center) { SleepMenu(now, engine) { onMenu("sleep", it) } }
        Box(slot.weight(1f), contentAlignment = Alignment.Center) { LevelToggle(engine, enabled = !now.remote) }
        Box(slot.weight(1f), contentAlignment = Alignment.Center) {
            IconButton(onClick = onListenTogether, modifier = Modifier.tvFocusMark(CircleShape)) {
                Icon(
                    Icons.Filled.Groups,
                    contentDescription = "Listen together",
                    tint = if (inRoom) MaterialTheme.colorScheme.primary else LocalContentColor.current,
                )
            }
        }
        if (captions != null) {
            Box(slot.weight(1f), contentAlignment = Alignment.Center) {
                IconToggleButton(checked = captions, onCheckedChange = { onCaptions() }, modifier = Modifier.tvFocusMark(CircleShape)) {
                    Icon(if (captions) Icons.Filled.ClosedCaption else Icons.Filled.ClosedCaptionOff, contentDescription = "Captions")
                }
            }
        }
        Box(slot.weight(1f), contentAlignment = Alignment.Center) {
            if (tv) RadioMenu { onMenu("radio", it) } else CastButton()
        }
    }
}

/** The window width (dp) from which the player is two panes (ANDROID-DESIGN §5.3; the reader's and the studio's own switch). */
internal const val PLAYER_PANES_FROM = 860

/** What plays next, beside the player: the engine's own queue, each row's title and show, a tap playing it (ANDROID-DESIGN §5.3). */
@Composable
internal fun PlayerQueuePane(upNext: List<EpisodeRow>, onPlay: (EpisodeRow) -> Unit, modifier: Modifier = Modifier) {
    androidx.compose.foundation.lazy.LazyColumn(modifier.fillMaxWidth().testTag("player-queue")) {
        item(key = "h") { SectionHeader("Up next") }
        items(upNext.size, key = { "u:" + upNext[it].id + ":" + it }) { i ->
            val row = upNext[i]
            ListItem(
                headlineContent = { Text(episodeTitle(row), maxLines = 2, overflow = TextOverflow.Ellipsis) },
                supportingContent = { Text(row.seriesName, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                modifier = Modifier.tvFocusMark().clickable(onClickLabel = "Play") { onPlay(row) },
            )
        }
    }
}

/**
 * Another speaker or screen (CastRoute): Google's own Cast button, shown only
 * while a receiver is on the network, never on a TV. On Android 13+ it opens
 * the system output switcher; the button carries its own label.
 */
@androidx.annotation.OptIn(UnstableApi::class)
@Composable
internal fun CastButton() {
    if (LocalIsTelevision.current) return
    val available by CastRoute.available.collectAsState()
    if (available) MediaRouteButton(Modifier.size(48.dp))
}

/** Decision 067: volume leveled on the device as it plays, on by default; this turns it off and on. */
@Composable
internal fun LevelToggle(engine: PlaybackEngine, enabled: Boolean = true) {
    val on by engine.leveling.collectAsState()
    IconToggleButton(
        checked = on,
        onCheckedChange = engine::setLeveling,
        enabled = enabled,
        modifier = Modifier.tvFocusMark().semantics { stateDescription = if (on) "On" else "Off" },
    ) {
        Icon(
            Icons.Filled.GraphicEq,
            contentDescription = "Level volume",
            tint = if (on) MaterialTheme.colorScheme.secondary else LocalContentColor.current,
        )
    }
}

@Composable
internal fun PositionSlider(now: NowPlaying, engine: PlaybackEngine, enabled: Boolean, tint: androidx.compose.ui.graphics.Color = OnAir.colors.play) {
    var dragging by remember { mutableStateOf(false) }
    var dragValue by remember { mutableFloatStateOf(0f) }
    val duration = now.durationMs.coerceAtLeast(1)
    val shown = if (dragging) dragValue else now.positionMs.toFloat().coerceIn(0f, duration.toFloat())
    Column(Modifier.fillMaxWidth().padding(top = Spacing.S4.dp)) {
        Slider(
            value = shown,
            onValueChange = { dragging = true; dragValue = it },
            onValueChangeFinished = { engine.seekTo(dragValue.toLong()); dragging = false },
            valueRange = 0f..duration.toFloat(),
            enabled = enabled && now.durationMs > 0,
            colors = SliderDefaults.colors(thumbColor = tint, activeTrackColor = tint),
            modifier = Modifier.semantics {
                contentDescription = "Position"
                stateDescription = "${formatClock(shown.toLong())} of ${formatClock(now.durationMs)}"
            },
        )
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(formatClock(shown.toLong()), style = MaterialTheme.typography.bodySmall)
            Text(
                if (now.durationMs > 0) "-" + formatClock(now.durationMs - shown.toLong()) else "",
                style = MaterialTheme.typography.bodySmall,
            )
        }
    }
}

private fun speedLabel(speed: Float): String =
    java.math.BigDecimal(speed.toString()).stripTrailingZeros().toPlainString() + "×"

@Composable
internal fun SpeedMenu(speed: Float, engine: PlaybackEngine, enabled: Boolean, onOpenChange: (Boolean) -> Unit = {}) {
    var open by remember { mutableStateOf(false) }
    val currentOnOpen by androidx.compose.runtime.rememberUpdatedState(onOpenChange)
    LaunchedEffect(open) { currentOnOpen(open) }
    // A room's drift nudge (0.97, 1.03) is not a speed anyone chose; the label shows the chosen one.
    val shown = PlaybackEngine.SPEEDS.minBy { kotlin.math.abs(it - speed) }
    Box {
        TextButton(
            onClick = { open = true },
            enabled = enabled,
            modifier = Modifier.tvFocusMark().semantics { contentDescription = "Playback speed, ${speedLabel(shown)}" },
        ) { Text(speedLabel(shown)) }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            PlaybackEngine.SPEEDS.forEach { s ->
                DropdownMenuItem(
                    text = { Text(speedLabel(s)) },
                    onClick = { engine.chooseSpeed(s); open = false },
                    leadingIcon = if (s == shown) ({ Icon(Icons.Filled.Check, contentDescription = null) }) else null,
                )
            }
        }
    }
}

private fun sleepLabel(mode: SleepMode): String = when (mode) {
    SleepMode.EndOfEpisode -> "End of this episode"
    is SleepMode.Minutes -> "${mode.minutes} minutes"
}

@Composable
internal fun SleepMenu(now: NowPlaying, engine: PlaybackEngine, onOpenChange: (Boolean) -> Unit = {}) {
    var open by remember { mutableStateOf(false) }
    val currentOnOpen by androidx.compose.runtime.rememberUpdatedState(onOpenChange)
    LaunchedEffect(open) { currentOnOpen(open) }
    val armed = now.sleep as? SleepState.Armed
    // RADIOS-DESIGN §8.1: a moon, and the minutes left only while they run; the label says the rest.
    val status = if (armed != null && armed.mode != SleepMode.EndOfEpisode) now.sleepRemainingMs?.let { formatClock(it) } ?: "" else ""
    Box {
        TextButton(
            onClick = { open = true },
            modifier = Modifier.tvFocusMark().semantics {
                contentDescription = if (armed == null) "Sleep timer, off" else "Sleep timer, ${sleepLabel(armed.mode)}"
            },
        ) {
            Icon(Icons.Filled.Bedtime, contentDescription = null, tint = if (armed != null) MaterialTheme.colorScheme.primary else LocalContentColor.current)
            if (status.isNotEmpty()) Text(" $status") else if (armed != null) Text(" End")
        }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            engine.sleepOptions.forEach { mode ->
                DropdownMenuItem(
                    text = { Text(sleepLabel(mode)) },
                    onClick = { engine.setSleep(mode); open = false },
                    leadingIcon = if (armed?.mode == mode) ({ Icon(Icons.Filled.Check, contentDescription = null) }) else null,
                )
            }
            if (armed != null) {
                DropdownMenuItem(text = { Text("Turn off") }, onClick = { engine.setSleep(null); open = false })
            }
        }
    }
}
