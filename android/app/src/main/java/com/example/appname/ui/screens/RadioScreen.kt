package com.example.appname.ui.screens

import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.border
import androidx.compose.foundation.background
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material.icons.filled.Sensors
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ListItem
import androidx.compose.material3.ListItemDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.appname.data.EpisodeDetail
import com.example.appname.data.labelItem
import com.example.appname.radio.RadioClock
import com.example.appname.radio.RadioEvening
import com.example.appname.radio.RadioLoad
import com.example.appname.radio.RadioSlot
import com.example.appname.radio.Station
import com.example.appname.radio.StationClock
import com.example.appname.ui.CenteredBox
import com.example.appname.ui.ClaimTvFocus
import com.example.appname.ui.EmptyMessage
import com.example.appname.ui.Haptic
import com.example.appname.ui.LocalAppContainer
import com.example.appname.ui.LocalIsTelevision
import com.example.appname.ui.LocalOnline
import com.example.appname.ui.RadioDownloadButton
import com.example.appname.ui.OFFLINE_LINE
import com.example.appname.ui.STATIONS_MEMO
import com.example.appname.ui.ScreenMemo
import com.example.appname.ui.episodeTitle
import com.example.appname.ui.rememberHaptics
import com.example.appname.ui.playButtonColors
import com.example.appname.ui.theme.OnAir
import com.example.appname.ui.theme.Spacing
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Arrangement
import com.example.appname.ui.GrammarRow
import com.example.appname.ui.PictureWindow
import com.example.appname.ui.SeriesKeyWindow
import com.example.appname.ui.tvFocusMark
import java.time.Instant
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** How often the slot on the air is re-read from the clock. */
private const val REPAINT_MS = 15_000L

/**
 * Stations (ANDROID-DESIGN §4.10): a row a station, Tonight in 19xx first and
 * then the genre stations, each with what is on now and Listen live; then the
 * evening published for the listener's own date as a list of its slots on the
 * one clock. On a TV every slot is a focus stop and the first Listen live
 * takes focus on entry (§9.2).
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RadioScreen(onOpenEpisode: (String) -> Unit, onBack: () -> Unit) {
    val container = LocalAppContainer.current
    val online = LocalOnline.current
    val haptics = rememberHaptics()
    var now by remember { mutableStateOf(Instant.now()) }
    LaunchedEffect(Unit) {
        while (true) {
            delay(REPAINT_MS)
            now = Instant.now()
        }
    }
    val date = RadioClock.localDate(now)
    val dbVersion by container.catalog.dbVersion.collectAsState()
    var attempt by remember { mutableIntStateOf(0) }
    // Decision 067: the year the listener picked for today, or null for the published one.
    var picked by rememberSaveable(date) { mutableStateOf<String?>(null) }
    val load by produceState<RadioLoad>(RadioLoad.Loading, date, dbVersion, attempt, picked) {
        if (value is RadioLoad.Failed) value = RadioLoad.Loading
        value = RadioLoad.load(
            fetch = { container.api.tonight() },
            db = { container.catalog.awaitDb() },
            date = date,
            picked = picked,
        )
    }
    // A missing or unreachable stations file leaves Tonight alone, as before any station existed.
    // Home just read the same file: start from its copy so Listen live is known from the first frame.
    val stations by produceState(ScreenMemo.get<List<Station>>(STATIONS_MEMO) ?: emptyList(), attempt) {
        value = try {
            container.api.stations().also { ScreenMemo.put(STATIONS_MEMO, it) }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            println("[Radio] stations.json unreachable: ${e.message}")
            emptyList()
        }
    }
    val failed = load is RadioLoad.Failed
    LaunchedEffect(failed) { if (failed) haptics(Haptic.Error) }

    Scaffold(topBar = { BackBar(onBack, "Stations") }) { padding ->
        when (val state = load) {
            RadioLoad.Loading -> CenteredBox(Modifier.padding(padding)) {
                CircularProgressIndicator(Modifier.semantics { contentDescription = "Loading" })
            }
            RadioLoad.Nothing -> if (stations.isNotEmpty()) {
                val first = remember { FocusRequester() }
                ClaimTvFocus(first, stations.size)
                LazyColumn(Modifier.padding(padding).fillMaxSize()) { stationRows(null, stations, now, first) }
            } else {
                EmptyMessage("No evening is published for today.", Modifier.padding(padding))
            }
            RadioLoad.Failed -> CenteredBox(Modifier.padding(padding)) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        if (online) "Tonight could not load." else OFFLINE_LINE,
                        style = MaterialTheme.typography.bodyMedium,
                        textAlign = TextAlign.Center,
                    )
                    Spacer(Modifier.height(Spacing.S4.dp))
                    Button(onClick = { attempt += 1 }) { Text("Try again") }
                }
            }
            is RadioLoad.Evening -> Evening(state.evening, stations, now, Modifier.padding(padding), onOpenEpisode) {
                picked = it
            }
        }
    }
}

@Composable
private fun Evening(
    evening: RadioEvening,
    stations: List<Station>,
    now: Instant,
    modifier: Modifier,
    onOpenEpisode: (String) -> Unit,
    onPickYear: (String) -> Unit,
) {
    val container = LocalAppContainer.current
    val television = LocalIsTelevision.current
    val uri = LocalUriHandler.current
    val liveDay by container.live.day.collectAsState()
    val day = evening.day
    val slots = day.slots
    val onAir = RadioClock.onAir(slots, now)
    val isLive = liveDay == day

    val liveButton = remember { FocusRequester() }
    val firstSlot = remember { FocusRequester() }
    val canListen = stationActions(evening, stations, now).any { it }
    ClaimTvFocus(if (canListen) liveButton else firstSlot, canListen)

    val entries = RadioClock.entries(slots) { evening.detail(it) == null }
    var openRuns by remember { mutableStateOf(setOf<String>()) }
    val list = rememberLazyListState()
    val scroll = rememberCoroutineScope()
    LazyColumn(modifier.fillMaxSize(), state = list) {
        // Tonight's row and the stations come first, so the schedule's heading is the item after them.
        stationRows(evening, stations, now, liveButton) { scroll.launch { list.animateScrollToItem(stations.size + 1) } }
        item(key = "header") {
            Column(Modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp)) {
                Text(
                    "Tonight in ${day.year}",
                    style = MaterialTheme.typography.headlineSmall,
                    modifier = Modifier.semantics { heading() },
                )
                Text(RadioClock.longDate(day.evening), style = MaterialTheme.typography.bodyMedium)
                day.stationLine?.let {
                    Text(it, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                if (evening.choices.size > 1) {
                    YearMenu(evening.day.evening, evening.choices) { year ->
                        if (isLive) container.live.stop()
                        onPickYear(year)
                    }
                }
                RadioDownloadButton(slots, { evening.details })
            }
        }
        entries.forEach { entry ->
            when (entry) {
                is RadioClock.Entry.One -> item(key = slots[entry.index].utcStart.toString()) {
                    val index = entry.index
                    val slot = slots[index]
                    val detail = evening.detail(slot)
                    SlotRow(
                        slot = slot,
                        zone = evening.zone,
                        detail = detail,
                        isNow = index == onAir.index,
                        television = television,
                        modifier = if (entry === entries.first()) Modifier.focusRequester(firstSlot) else Modifier,
                        onOpen = { detail?.let { onOpenEpisode(it.episode.id) } },
                        onPlay = {
                            if (detail != null) {
                                container.live.stop()
                                container.playback.play(detail.episode, startMs = 0)
                            }
                        },
                    )
                }
                is RadioClock.Entry.Run -> {
                    val run = entry.indices.map { slots[it] }
                    val key = run.first().utcStart.toString()
                    val isOpen = key in openRuns
                    item(key = "run-$key") {
                        val (span, note) = RadioClock.runLabel(run)
                        val now = onAir.index?.let { it in entry.indices } == true
                        TextButton(
                            onClick = { openRuns = if (isOpen) openRuns - key else openRuns + key },
                            contentPadding = PaddingValues(0.dp),
                            modifier = Modifier
                                .padding(horizontal = Spacing.S4.dp)
                                // A run of gaps can be the evening's first stop: the TV's fallback focus lands here then.
                                .then(if (entry === entries.first()) Modifier.focusRequester(firstSlot) else Modifier)
                                .tvFocusMark()
                                .semantics { selected = isOpen },
                        ) {
                            Text(
                                "$span \u00B7 $note" + if (now) " \u00B7 Now" else "",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                    if (isOpen) {
                        run.forEach { slot ->
                            item(key = slot.utcStart.toString()) {
                                SlotRow(
                                    slot = slot, zone = evening.zone, detail = null, isNow = false,
                                    television = television, modifier = Modifier, onOpen = {}, onPlay = {},
                                )
                            }
                        }
                    }
                }
            }
        }
        day.witnessLine?.let { line ->
            item(key = "witness") {
                val url = day.witness?.url
                val link = !television && url != null
                Text(
                    "Schedule: $line",
                    style = MaterialTheme.typography.labelMedium,
                    color = if (link) OnAir.colors.link else MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier
                        .then(if (link) Modifier.clickable { uri.openUri(url) }.minimumInteractiveComponentSize() else Modifier)
                        .padding(horizontal = Spacing.S4.dp, vertical = Spacing.S3.dp),
                )
            }
        }
    }
}

/** Which rows of [stationRows] can listen live now, in order: Tonight's (when [evening] is set), then each station's. */
private fun stationActions(evening: RadioEvening?, stations: List<Station>, now: Instant): List<Boolean> =
    listOfNotNull(evening?.let { e ->
        val onAir = RadioClock.onAir(e.day.slots, now)
        if (onAir.phase == RadioClock.Phase.After) e.firstPlayable != null
        else onAir.index?.let { e.detail(e.day.slots[it]) } != null
    }) +
        stations.map { StationClock.onNow(it.slots, now)?.slot?.playableEpisode != null }

/**
 * The stations row (§4.10): Tonight first, then each genre station, each with
 * what is on now and one Listen live. [first] lands on the first row that can
 * listen, for the TV's focus on entry. A station's episodes are resolved only
 * when someone tunes in.
 */
private fun LazyListScope.stationRows(evening: RadioEvening?, stations: List<Station>, now: Instant, first: FocusRequester, toSchedule: (() -> Unit)? = null) {
    val actions = stationActions(evening, stations, now)
    val firstAction = actions.indexOfFirst { it }
    var row = 0
    if (evening != null) {
        val index = row++
        item(key = "station-tonight") {
            val container = LocalAppContainer.current
            val liveDay by container.live.day.collectAsState()
            val slots = evening.day.slots
            val onAir = RadioClock.onAir(slots, now)
            val slot = onAir.index?.let { slots[it] }
            val note = when (onAir.phase) {
                RadioClock.Phase.Before -> slots.firstOrNull()?.let { "Starts at ${RadioClock.clock(it.utcStart)}" }
                RadioClock.Phase.After -> RadioClock.end(slots)?.let { "Ended at ${RadioClock.clock(it)}" }
                RadioClock.Phase.During -> slot?.takeIf { evening.detail(it) == null }?.let { RadioClock.gapNote(it) }
            }
            StationRow(
                name = "Tonight in ${evening.day.year}",
                genre = null,
                slot = slot?.takeIf { evening.detail(it) != null },
                note = note,
                isLive = liveDay == evening.day,
                canListen = actions[index],
                startOver = onAir.phase == RadioClock.Phase.After,
                toSchedule = toSchedule.takeIf { onAir.phase == RadioClock.Phase.Before },
                modifier = if (index == firstAction) Modifier.focusRequester(first) else Modifier,
                onListen = {
                    if (onAir.phase == RadioClock.Phase.After) {
                        evening.firstPlayable?.let {
                            container.live.stop()
                            container.playback.play(it.episode, startMs = 0)
                        }
                    } else {
                        container.live.tuneIn(evening)
                    }
                },
                onStop = { container.live.pauseAndStop() },
            )
        }
    }
    stations.forEach { station ->
        val index = row++
        item(key = "station-${station.genre}") {
            val container = LocalAppContainer.current
            val scope = rememberCoroutineScope()
            val liveStation by container.live.station.collectAsState()
            val on = StationClock.onNow(station.slots, now)
            StationRow(
                name = station.name,
                genre = station.genre,
                slot = on?.slot,
                note = if (on?.slot?.playableEpisode == null) RadioClock.stationGap(station.slots, now) else null,
                isLive = liveStation == station.genre,
                canListen = actions[index],
                modifier = if (index == firstAction) Modifier.focusRequester(first) else Modifier,
                onListen = {
                    scope.launch {
                        val slots = StationClock.ahead(station.slots, Instant.now())
                        val details = StationClock.details(slots, container.catalog.awaitDb())
                        container.live.tuneIn(station, slots, details)
                    }
                },
                onStop = { container.live.pauseAndStop() },
                download = {
                    RadioDownloadButton(StationClock.ahead(station.slots, now), { StationClock.details(StationClock.ahead(station.slots, now), container.catalog.awaitDb()) })
                },
            )
        }
    }
}

/**
 * A station as the grammar's row: its show's window (the picture, else the star, else the title
 * block), the station's name, an event line of what is on, and Listen live or Listening live.
 */
@Composable
private fun StationRow(
    name: String,
    genre: String?,
    slot: RadioSlot?,
    note: String?,
    isLive: Boolean,
    canListen: Boolean,
    modifier: Modifier,
    onListen: () -> Unit,
    onStop: () -> Unit,
    startOver: Boolean = false,
    download: (@Composable () -> Unit)? = null,
    toSchedule: (() -> Unit)? = null,
) {
    val episode = slot?.playableEpisode
    GrammarRow(
        modifier = modifier,
        title = name,
        visual = { m ->
            if (episode != null) SeriesKeyWindow(episode.id.substringBefore('|'), episode.series, m)
            else PictureWindow(null, name, genre, m)
        },
        onOpen = { if (isLive) onStop() else toSchedule?.invoke() ?: onListen() },
        opens = isLive || canListen || toSchedule != null,
        openLabel = if (isLive) "Stop" else if (toSchedule != null) "Show schedule" else if (startOver) "Replay" else "Listen live",
        description = if (isLive) "Listening live to $name" else if (toSchedule != null) "$name schedule" else if (startOver) "Replay $name from the start" else if (canListen) "Listen live to $name" else null,
        sub = listOf(episode?.series, episode?.title, note),
        trailing = trailingWith(download, when {
            isLive -> {
                {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
                        Text("Listening live", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurface, maxLines = 1)
                        Box(
                            Modifier.size(36.dp).border(1.5.dp, MaterialTheme.colorScheme.onSurface, CircleShape),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(Icons.Filled.Sensors, contentDescription = null, tint = MaterialTheme.colorScheme.onSurface, modifier = Modifier.size(20.dp))
                        }
                    }
                }
            }
            toSchedule != null -> {
                { Icon(Icons.Filled.KeyboardArrowDown, contentDescription = null, tint = MaterialTheme.colorScheme.onSurface) }
            }
            canListen && startOver -> {
                { Text("Replay", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurface) }
            }
            canListen -> {
                {
                    Box(
                        Modifier.size(36.dp).clip(CircleShape).background(MaterialTheme.colorScheme.onSurface),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(Icons.Filled.Sensors, contentDescription = null, tint = MaterialTheme.colorScheme.surface, modifier = Modifier.size(20.dp))
                    }
                }
            }
            else -> null
        }),
    )
}

/** The station's own trailing control, with the radio download beside it when there is one. */
private fun trailingWith(download: (@Composable () -> Unit)?, trailing: (@Composable () -> Unit)?): (@Composable () -> Unit)? =
    if (download == null) {
        trailing
    } else {
        val both: @Composable () -> Unit = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                download()
                trailing?.invoke()
            }
        }
        both
    }

/** Decision 067: another published year for the same date; picking one ends listening live. */
@Composable
private fun YearMenu(current: String, choices: List<String>, onPick: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box {
        TextButton(
            onClick = { open = true },
            contentPadding = PaddingValues(0.dp),
            modifier = Modifier.tvFocusMark().semantics { contentDescription = "Year ${current.take(4)}" },
        ) {
            Text("Year ${current.take(4)}")
            Icon(Icons.Filled.ArrowDropDown, contentDescription = null)
        }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            choices.forEach { choice ->
                DropdownMenuItem(
                    text = { Text(choice.take(4)) },
                    onClick = {
                        open = false
                        if (choice != current) onPick(choice)
                    },
                    modifier = Modifier.semantics { selected = choice == current },
                )
            }
        }
    }
}

/**
 * A slot on the evening's clock as the grammar's row: the series' window, the series, an event line
 * of the time and the episode, and the length, or "Now" in ink on the slot on the air. A surviving
 * slot opens its episode and, off a TV, has Play; a gap says why, never the paper's printed text
 * (R9). On a TV each row is one focus stop, gaps included.
 */
@Composable
private fun SlotRow(
    slot: RadioSlot,
    zone: String,
    detail: EpisodeDetail?,
    isNow: Boolean,
    television: Boolean,
    modifier: Modifier,
    onOpen: () -> Unit,
    onPlay: () -> Unit,
) {
    val (local, eastern) = RadioClock.timeLabel(slot, zone)
    val gap = detail == null
    val length = "${slot.lengthMin} min"
    val headline = if (detail == null) slot.knownSeries ?: RadioClock.gapNote(slot) else slot.playableEpisode?.series ?: detail.episode.seriesName
    GrammarRow(
        title = headline,
        visual = { m ->
            if (detail != null) PictureWindow(detail.episode.seriesWindowArt, detail.episode.seriesName, detail.episode.seriesGenre, m, label = detail.episode.labelItem())
            else PictureWindow(null, slot.knownSeries ?: "", null, m)
        },
        onOpen = onOpen,
        opens = !gap,
        modifier = modifier
            .semantics { selected = isNow }
            .then(if (gap && television) Modifier.tvFocusMark().focusable() else Modifier),
        sub = listOf(
            local, eastern, detail?.let { episodeTitle(it.episode) },
            RadioClock.gapNote(slot).takeIf { gap && slot.knownSeries != null }, length.takeIf { isNow },
        ),
        length = length,
        badge = "Now".takeIf { isNow },
        onPlay = if (detail != null && !television) onPlay else null,
        playDescription = detail?.let { "Play ${episodeTitle(it.episode)}, $headline" } ?: "Play",
    )
}
