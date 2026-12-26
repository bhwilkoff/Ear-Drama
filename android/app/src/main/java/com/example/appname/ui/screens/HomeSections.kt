package com.example.appname.ui.screens

import androidx.compose.ui.focus.onFocusChanged
import com.example.appname.ui.tvRemember
import com.example.appname.plays.PlayLibraryFeed
import com.example.appname.plays.SharedPlays
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.background
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Radio
import androidx.compose.material.icons.filled.Sensors
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ElevatedCard
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedCard
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import com.example.appname.data.EpisodeRow
import com.example.appname.data.HomeShelf
import com.example.appname.data.SeriesRow
import com.example.appname.radio.DialEntry
import com.example.appname.radio.HomeLive
import com.example.appname.radio.RadioClock
import com.example.appname.radio.RadioEvening
import com.example.appname.radio.RadioLoad
import com.example.appname.radio.Station
import com.example.appname.radio.StationClock
import com.example.appname.ui.EventLine
import com.example.appname.ui.Haptic
import com.example.appname.ui.LocalAppContainer
import com.example.appname.ui.LocalIsTelevision
import com.example.appname.ui.LocalOnline
import com.example.appname.ui.Loadable
import com.example.appname.ui.STATIONS_MEMO
import com.example.appname.ui.ScreenMemo
import com.example.appname.ui.SectionHeader
import com.example.appname.ui.SeriesKeyWindow
import com.example.appname.ui.ShowTile
import com.example.appname.ui.catalogProblem
import com.example.appname.ui.episodeTitle
import com.example.appname.ui.formatLength
import com.example.appname.ui.innerWidth
import com.example.appname.ui.playButtonColors
import com.example.appname.ui.rememberCatalogQuery
import com.example.appname.ui.rememberHaptics
import com.example.appname.ui.rememberNameHeight
import com.example.appname.ui.theme.OnAir
import com.example.appname.ui.theme.Spacing
import com.example.appname.ui.tvFocusMark
import java.time.Instant
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

// Home's sections (ANDROID-DESIGN §4.1, Decision 075): On the air, the three doors, the chip rows
// (Start a show, By length), and Record a play. Each has its own loading, error and offline state.

private const val REPAINT_MS = 15_000L
private val RailTileWidth = 220.dp

private sealed interface LiveLoad {
    data object Loading : LiveLoad
    data object Failed : LiveLoad
    data class Ready(val evening: RadioEvening?, val stations: List<Station>) : LiveLoad
}

private const val LIVE_MEMO = "home.live"

/** A problem in one row's own place: the line, then Try again. */
@Composable
internal fun RowProblem(text: String, onRetry: () -> Unit, modifier: Modifier = Modifier) {
    Column(
        modifier.fillMaxWidth().padding(horizontal = Spacing.S4.dp, vertical = Spacing.S3.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp),
    ) {
        Text(text, style = MaterialTheme.typography.bodyMedium, textAlign = TextAlign.Center)
        OutlinedButton(onClick = onRetry, modifier = Modifier.tvFocusMark()) { Text("Try again") }
    }
}

@Composable
internal fun RowSpinner(modifier: Modifier = Modifier) {
    Box(modifier.fillMaxWidth().height(96.dp), contentAlignment = Alignment.Center) {
        CircularProgressIndicator(Modifier.semantics { contentDescription = "Loading" })
    }
}

/**
 * On the air: tonight's slot on now, else the first genre station with a playable slot, as a
 * window and name over an event line ("{episode} · N min in"), then Listen live and All stations.
 * Absent when nothing is on. [onSettled] tells the screen whether the block is drawn, so a TV's
 * focus lands on Listen live ([liveFocus]) or, without it, on the first row.
 */
@Composable
fun OnAirBlock(
    onOpenStations: () -> Unit,
    onOpenEpisode: (String) -> Unit,
    liveFocus: FocusRequester,
    onSettled: (Boolean) -> Unit,
    onHero: (String?) -> Unit = {},
    /** The height the last Home's top block took: kept while it loads so nothing below jumps (F13). */
    reserved: Dp = 0.dp,
    onHeight: (Int) -> Unit = {},
    onSurprise: (() -> Unit)? = null,
    onHeroFocus: (Boolean) -> Unit = {},
    /** What stands between the hero and the dial (Resume); drawn whether or not anything is on. */
    between: @Composable () -> Unit = {},
) {
    val container = LocalAppContainer.current
    val online = LocalOnline.current
    val haptics = rememberHaptics()
    val scope = rememberCoroutineScope()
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
    // Back on Home, the last block draws at once while it reloads behind it.
    val load by produceState(ScreenMemo.get<LiveLoad.Ready>(LIVE_MEMO) ?: LiveLoad.Loading, date, dbVersion, attempt) {
        if (value is LiveLoad.Failed) value = LiveLoad.Loading
        // F13: a cold start draws the last Home from disk at once; the fetch below replaces it.
        if (value is LiveLoad.Loading) {
            val oldStations = container.api.keptStations()
            val oldTonight = container.api.keptTonight()
            if (oldStations != null || oldTonight != null) {
                val shown = when (val r = RadioLoad.load({ oldTonight }, { container.catalog.awaitDb() }, date)) {
                    is RadioLoad.Evening -> LiveLoad.Ready(r.evening, oldStations.orEmpty())
                    else -> LiveLoad.Ready(null, oldStations.orEmpty())
                }
                if (shown.evening != null || shown.stations.isNotEmpty()) value = shown
            }
        }
        // A stations file that is missing or unreachable leaves tonight alone (as Stations does).
        val stations = try {
            container.api.stations().also { ScreenMemo.put(STATIONS_MEMO, it) }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            println("[Home] stations.json unreachable: ${e.message}")
            emptyList()
        }
        value = when (val r = RadioLoad.load({ container.api.tonight() }, { container.catalog.awaitDb() }, date)) {
            RadioLoad.Failed -> value.takeIf { it is LiveLoad.Ready } ?: LiveLoad.Failed
            is RadioLoad.Evening -> LiveLoad.Ready(r.evening, stations)
            else -> LiveLoad.Ready(null, stations)
        }.also { if (it is LiveLoad.Ready) ScreenMemo.put(LIVE_MEMO, it) }
    }
    val state = load
    val on = (state as? LiveLoad.Ready)?.let { HomeLive.now(it.evening, it.stations, now) }
    val loading = state is LiveLoad.Loading
    LaunchedEffect(loading, on != null) { if (!loading) onSettled(on != null) }
    val failed = state is LiveLoad.Failed
    LaunchedEffect(failed) { if (failed) haptics(Haptic.Error) }
    val density = LocalDensity.current
    val liveDay by container.live.day.collectAsState()
    val liveStation by container.live.station.collectAsState()
    val stations = (state as? LiveLoad.Ready)?.stations.orEmpty()
    val heroKey = on?.slot?.playableEpisode?.id?.substringBefore('|')
    LaunchedEffect(heroKey, state is LiveLoad.Ready) { if (state is LiveLoad.Ready) onHero(heroKey) }
    val series by rememberCatalogQuery(heroKey) { db -> heroKey?.let { db.series(it) } }
    fun tune(live: HomeLive) {
        val tuned = live.station?.let { liveStation == it.genre } ?: (liveDay == live.evening?.day)
        when {
            tuned -> container.live.pauseAndStop()
            live.station != null -> scope.launch {
                val slots = StationClock.ahead(live.station.slots, Instant.now())
                val details = StationClock.details(slots, container.catalog.awaitDb())
                container.live.tuneIn(live.station, slots, details)
            }
            else -> container.live.tuneIn(live.evening!!)
        }
    }
    // between() has one call site: if it moved when the hero arrived, a TV's focused Resume card would be thrown away.
    Column {
        if (state !is LiveLoad.Ready) {
            LiveWaiting(state is LiveLoad.Failed, online, reserved) { attempt += 1 }
        } else if (on != null) {
            Column(Modifier.onSizeChanged { onHeight(with(density) { it.height.toDp().value.toInt() }) }.onFocusChanged { onHeroFocus(it.hasFocus) }) {
                OnAirHero(
                    on, now, (series as? Loadable.Ready)?.value,
                    tuned = on.station?.let { liveStation == it.genre } ?: (liveDay == on.evening?.day),
                    onTune = { tune(on) },
                    onOpenStations = onOpenStations,
                    onOpenEpisode = onOpenEpisode,
                    liveFocus = liveFocus,
                    onSurprise = onSurprise,
                )
            }
        }
        between()
        val entries = remember(stations, now) { DialEntry.entries(stations, now) }
        if (entries.isNotEmpty()) HomeDial(entries, liveStation, onTune = { e -> e.on?.let(::tune) })
    }
}

/** The hero's place before there is a block: its box while loading, a problem when it failed. */
@Composable
private fun LiveWaiting(failed: Boolean, online: Boolean, reserved: Dp, onRetry: () -> Unit) {
    // Offline, the app-wide line already says so: the block leaves instead of adding a second error.
    if (failed) {
        if (online) RowProblem("Tonight could not load.", onRetry = onRetry)
        return
    }
    // A TV draws the hero's box at once, kept height or a first guess, never a spinner (H10 contract 1).
    if (LocalIsTelevision.current) {
        Box(Modifier.fillMaxWidth().height(if (reserved > 0.dp) reserved else TV_HERO_FIRST_DP.dp).semantics { contentDescription = "Loading" })
    } else if (reserved > 0.dp) {
        Box(Modifier.fillMaxWidth().height(reserved), contentAlignment = Alignment.Center) {
            CircularProgressIndicator(Modifier.semantics { contentDescription = "Loading" })
        }
    } else {
        RowSpinner()
    }
}

/** The hero's height on a TV's very first launch, before any block has been measured and kept (ANDROID-DESIGN §9.2c). */
private const val TV_HERO_FIRST_DP = 240

private data class ShelfTiles(val rows: List<EpisodeRow>, val series: Map<String, SeriesRow>)

/**
 * A row of chips over a rail of first episodes: each chip a published shelf (Start a show, By length).
 * One shelf has no chips and heads the row "{title}: {label}"; no shelves, no row. The tile is the show
 * tile (series window, name, episode title, length) with Play on the window's corner.
 */
@Composable
fun ChipShelfRow(
    title: String,
    shelves: List<HomeShelf>,
    onOpenEpisode: (String) -> Unit,
    onOpenSeries: (String) -> Unit,
    screen: String,
    returnTo: String? = null,
    returnFocus: FocusRequester? = null,
) {
    if (shelves.isEmpty()) return
    var pickedKey by rememberSaveable(title) { mutableStateOf<String?>(null) }
    val on = shelves.firstOrNull { it.key == pickedKey } ?: shelves.first()
    val haptics = rememberHaptics()
    val container = LocalAppContainer.current
    val online = LocalOnline.current
    var attempt by remember { mutableIntStateOf(0) }
    SectionHeader(if (shelves.size == 1) "$title: ${on.label}" else title)
    if (shelves.size > 1) {
        LazyRow(
            contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = Spacing.S4.dp),
            horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp),
        ) {
            items(shelves, key = { it.key }) { s ->
                FilterChip(
                    selected = s == on,
                    onClick = { if (s != on) { pickedKey = s.key; haptics(Haptic.Selection) } },
                    label = { Text(s.label) },
                    modifier = Modifier.tvFocusMark(),
                )
            }
        }
        Spacer(Modifier.height(Spacing.S2.dp))
    }
    val tiles by rememberCatalogQuery(on.key, attempt) { db ->
        val rows = db.episodes(on.ids).distinctBy { it.id }
        ShelfTiles(rows, rows.map { it.seriesKey }.distinct().mapNotNull { k -> db.series(k)?.let { k to it } }.toMap())
    }
    when (val state = tiles) {
        Loadable.Loading -> RowSpinner()
        Loadable.NoCatalog, Loadable.Failed ->
            RowProblem(catalogProblem(state, online) ?: "", onRetry = { attempt += 1 })
        is Loadable.Ready -> {
            val rows = state.value.rows
            if (rows.isEmpty()) {
                Text("Nothing here yet.", Modifier.padding(horizontal = Spacing.S4.dp), style = MaterialTheme.typography.bodyMedium)
            } else {
                val names = rows.map { it.seriesName }
                val nameHeight = rememberNameHeight(names, innerWidth(RailTileWidth))
                LazyRow(
                    contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = Spacing.S4.dp),
                    horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp),
                ) {
                    items(rows, key = { on.key + "|" + it.id }) { ep ->
                        val series = state.value.series[ep.seriesKey] ?: SeriesRow(ep.seriesKey, ep.seriesName, ep.seriesGenre, null, null, 0)
                        // Back from a tile's page lands on the tile (§9.2c).
                        val id = "$title|${ep.id}"
                        EpisodeRailTile(
                            ep, series, nameHeight,
                            modifier = Modifier
                                .then(if (id == returnTo && returnFocus != null) Modifier.focusRequester(returnFocus) else Modifier)
                                .tvRemember(screen, id),
                            onOpen = { onOpenEpisode(ep.id) },
                            onPlay = { container.playback.play(ep) },
                        )
                    }
                }
            }
        }
    }
}

/** An episode as a show tile with Play on the window's corner: the series' window and name, the title and length. */
@Composable
private fun EpisodeRailTile(ep: EpisodeRow, series: SeriesRow, nameHeight: Dp, onOpen: () -> Unit, onPlay: () -> Unit, modifier: Modifier = Modifier) {
    val window = innerWidth(RailTileWidth)
    Box(modifier) {
        ShowTile(
            series, onOpen = onOpen, width = RailTileWidth, nameHeight = nameHeight,
            facts = listOfNotNull(episodeTitle(ep), formatLength(ep.lengthSeconds)),
            openLabel = "Open episode",
        )
        IconButton(
            onClick = onPlay,
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(start = 6.dp + window - 48.dp - 4.dp, top = 6.dp + window - 48.dp - 4.dp)
                .size(48.dp)
                .tvFocusMark(),
        ) {
            Box(Modifier.size(36.dp).clip(CircleShape).background(OnAir.colors.play), contentAlignment = Alignment.Center) {
                Icon(
                    Icons.Filled.PlayArrow,
                    contentDescription = "Play ${episodeTitle(ep)}, ${series.name}",
                    tint = OnAir.colors.onPlay,
                )
            }
        }
    }
}

/**
 * The play library's rows for a section that tells loading from none (contract §4.1): the published index, else
 * the copy this device kept, else the bundled plays.
 */
@Composable
fun rememberPlayRows(): PlayLibraryFeed.Rows {
    val plays = LocalAppContainer.current.plays
    val rows by plays.rows.collectAsState()
    LaunchedEffect(Unit) { plays.loadRows() }
    return rows
}

/**
 * Open parts (WEB-DESIGN §4.2 item 7, owner 2026-11-14): shared productions someone else directs that this signed-in
 * person belongs to, each with a speaking part still open, at most five. A person's own productions are Record's Yours,
 * never here.
 */
@Composable
fun OpenPartsRows(onOpenProduction: (String) -> Unit) {
    val container = LocalAppContainer.current
    val account by container.accounts.account.collectAsState()
    val open by produceState(emptyList<SharedPlays.OpenPart>(), account?.userId) {
        value = if (account == null) emptyList() else runCatching { container.sharing.openParts() }.getOrDefault(emptyList())
    }
    if (open.isEmpty()) return
    SectionHeader("Open parts")
    open.forEach { p -> RemoteProductionRow(p.row, onOpenProduction, detail = if (p.open == 1) "1 open part" else "${p.open} open parts") }
}
