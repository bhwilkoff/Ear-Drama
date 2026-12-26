package com.example.appname.ui.screens

import kotlinx.coroutines.launch
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.foundation.gestures.LocalBringIntoViewSpec
import androidx.compose.foundation.gestures.BringIntoViewSpec
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Shuffle
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.Lifecycle
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.platform.LocalDensity
import com.example.appname.data.HomeResume
import com.example.appname.data.HomeShelves
import com.example.appname.data.HomeSnapshot
import com.example.appname.data.Progress
import com.example.appname.ui.ScreenMemo
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.unit.dp
import androidx.compose.ui.focus.focusRequester
import com.example.appname.plays.FinishedList
import com.example.appname.data.EpisodeRow
import com.example.appname.data.SeriesRow
import com.example.appname.data.dayYears
import com.example.appname.data.homeChips
import com.example.appname.data.nightShows
import com.example.appname.ui.ClaimTvFocus
import com.example.appname.ui.DayBoard
import com.example.appname.ui.Loadable
import com.example.appname.ui.LocalAppContainer
import com.example.appname.ui.LocalIsTelevision
import com.example.appname.ui.SectionHeader
import com.example.appname.ui.SectionHeading
import com.example.appname.ui.TextLink
import com.example.appname.ui.TileGrid
import com.example.appname.ui.TileSpec
import com.example.appname.ui.VoicesShelf
import com.example.appname.ui.episodeTitle
import com.example.appname.ui.formatCount
import com.example.appname.ui.formatLength
import com.example.appname.ui.rememberCatalogQuery
import com.example.appname.ui.theme.Spacing
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

/** Home's half-heard episodes, most recent first, with where each stopped. */
private class ContinueData(val progress: List<Progress>, val rows: List<EpisodeRow>)

/** Every broadcast that aired on today's month and day, and the series each belongs to. */
private data class DayData(val rows: List<EpisodeRow>, val series: Map<String, SeriesRow>)

private const val NIGHT_FIRST = 6
private const val TOP = 12

/**
 * Home (Decision 105, ANDROID-DESIGN §4.1): On the air with Listen live, Resume (one row, only
 * when half heard), the dial, Start a show, Record a play (not on a TV), This day in
 * radio, Most heard voices, and Made here. Every row is filled by one published rule and has its
 * own states; a row whose rule yields nothing is not drawn. The top bar's one action opens Surprise.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ListenScreen(
    onOpenEpisode: (String) -> Unit,
    onOpenSeries: (String) -> Unit,
    onSurprise: () -> Unit,
    onBrowse: () -> Unit,
    onOpenStations: () -> Unit,
    onOpenScript: (String) -> Unit,
    onOpenProduction: (String) -> Unit,
    onRead: (String) -> Unit = {},
    onOpenDrama: (String) -> Unit = {},
    onDramas: () -> Unit = onBrowse,
    onOpenPerson: (String) -> Unit = {},
    onVoices: () -> Unit = onBrowse,
    onOpenStudio: OpenStudio = { _, _, _, _ -> },
    onHistory: () -> Unit = onBrowse,
) {
    val container = LocalAppContainer.current
    val television = LocalIsTelevision.current
    // Made here leads, under the doors, while there are one to five finished ear dramas (Decision 079).
    val finished by container.finished.state.collectAsState()
    LaunchedEffect(television) { if (!television) container.finished.load() }
    val madeLeads = !television && ((finished as? FinishedList.State.Ready)?.plays?.size ?: 0) in 1..MADE_HERE_LEADS
    var date by remember { mutableStateOf(LocalDate.now()) }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { date = LocalDate.now() }
    val today = remember(date) { date.format(DateTimeFormatter.ofPattern("MM-dd")) }
    val dateLabel = remember(date) { date.format(DateTimeFormatter.ofPattern("MMMM d", Locale.US)) }
    // Resume re-runs on every saved position; the rest only on a catalog swap.
    val context = LocalContext.current
    // F13: the last Home's shelves are on disk; seed them before the query reads its memo, so Home draws at once.
    val snapshot = remember {
        HomeSnapshot.read(context).also { kept ->
            if (kept != null && ScreenMemo.get<Loadable.Ready<HomeShelves>>("home.shelves") == null) {
                ScreenMemo.put("home.shelves", Loadable.Ready(kept.shelves))
            }
        }
    }
    var heroDp by remember { mutableIntStateOf(snapshot?.heroDp ?: 0) }
    val continuing by rememberCatalogQuery(watchUser = true, memo = "home.continue") { db ->
        val progress = container.user.inProgress(30)
        ContinueData(progress, db.episodes(progress.map { it.episodeId }).distinctBy { it.id })
    }
    val day by rememberCatalogQuery(today, memo = "home.day") { db ->
        val rows = db.dayRows(today)
        DayData(rows, rows.map { it.seriesKey }.distinct().mapNotNull { k -> db.series(k)?.let { k to it } }.toMap())
    }
    val shelves by rememberCatalogQuery(memo = "home.shelves") { db -> db.homeShelves() }
    val voices by rememberCatalogQuery(memo = "home.voices") { db -> db.voices(TOP) }
    var heroKey by remember { mutableStateOf<String?>(null) }
    var picked by rememberSaveable(today) { mutableStateOf<Int?>(null) }
    var allNight by rememberSaveable(today, picked) { mutableStateOf(false) }
    val continueData = (continuing as? Loadable.Ready)?.value
    val width = with(LocalDensity.current) { LocalWindowInfo.current.containerSize.width.toDp() }.value.toInt()
    val resume = remember(continueData, width, television) {
        continueData?.let { HomeResume.row(it.progress, it.rows.associateBy { r -> r.id }, width, television) }.orEmpty()
    }
    // A show at most once per Home (WEB-DESIGN §4.2r rule 5): each row skips the shows drawn above it, in the order
    // On the air, Resume, Start a show, This day in radio.
    val published = (shelves as? Loadable.Ready)?.value
    LaunchedEffect(published, heroDp) { published?.let { HomeSnapshot.write(context, HomeSnapshot.of(it, heroDp)) } }
    val shown = remember(resume, heroKey) { setOfNotNull(heroKey) + resume.map { it.episode.seriesKey } }
    // Start a show's chips: Most downloaded, then the lengths, then the genres.
    val start = remember(published, shown) {
        published?.let { p ->
            homeChips(p.start.filter { it.key == "popular" } + p.length + p.start.filter { it.key != "popular" }, shown)
        }
    }
    val above = start?.seen ?: shown
    val dayData = (day as? Loadable.Ready)?.value
    val years = remember(dayData) {
        dayData?.let { d -> dayYears(d.rows, { it.airDate }, { d.series[it.seriesKey]?.genre ?: it.seriesGenre }) }
    }
    val year = picked ?: years?.peak
    val night = remember(dayData, year) {
        dayData?.let { d ->
            nightShows(
                d.rows.filter { year != null && it.airDate?.startsWith("$year") == true },
                { it.title },
                { d.series[it.seriesKey]?.episodes },
            )
        }
    }
    // On a TV the D-pad starts on the first Resume card, else on Listen live.
    val liveFocus = remember { FocusRequester() }
    var liveShown by remember { mutableStateOf<Boolean?>(null) }
    val resumeFocus = remember { FocusRequester() }
    val returnFocus = remember { FocusRequester() }
    // Back from a tile or Resume card lands on it, not on Resume's first card or Listen live (§9.2c).
    val screen = com.example.appname.navigation.Route.Listen.toString()
    val left = remember { com.example.appname.ui.TvFocusMemory.item(screen) }
    val returnTo = left?.takeIf { l -> '|' in l }
    if (returnTo != null) ClaimTvFocus(returnFocus, returnTo)
    else if (resume.isNotEmpty()) ClaimTvFocus(resumeFocus, resume.first().episode.id)
    else if (liveShown == true) ClaimTvFocus(liveFocus, true)
    val listState = rememberLazyListState()
    val heroScope = rememberCoroutineScope()
    Scaffold(
        topBar = {
            // A TV Home has no title bar (§4.1); it returns only when there is no hero to hold Surprise.
            if (!television || liveShown == false) TopAppBar(
                title = { Text("Ear Drama") },
                actions = {
                    IconButton(onClick = onSurprise) { Icon(Icons.Filled.Shuffle, contentDescription = "Surprise") }
                },
            )
        },
    ) { padding ->
        StillWhenInView(television) {
        LazyColumn(Modifier.fillMaxSize(), state = listState, contentPadding = padding) {
            item(key = "live") {
                OnAirBlock(
                    onOpenStations, onOpenEpisode, liveFocus,
                    onSettled = { liveShown = it }, onHero = { heroKey = it },
                    reserved = heroDp.dp, onHeight = { heroDp = it },
                    onSurprise = onSurprise.takeIf { television },
                    // Going back up to the hero shows all of it, not only the button that took focus.
                    onHeroFocus = { if (it && television) heroScope.launch { listState.animateScrollToItem(0) } },
                ) {
                    if (resume.isNotEmpty()) {
                        HomeResumeRow(
                            resume, onHistory = onHistory,
                            onPlay = { container.playback.play(it) }, onOpenEpisode = onOpenEpisode,
                            first = resumeFocus, screen = screen, returnTo = returnTo, returnFocus = returnFocus,
                        )
                    }
                }
            }
            if (madeLeads) item(key = "made") { NewEarDramas(onOpen = onOpenDrama, onAll = onDramas) }
            if (published == null) {
                // A TV's first launch draws no spinner (H10 contract 1): the row's place is held, empty, until the shelves arrive.
                if (shelves is Loadable.Loading) item(key = "start-wait") {
                    if (television) Spacer(Modifier.fillMaxWidth().height(96.dp)) else RowSpinner()
                }
            } else {
                item(key = "start") { ChipShelfRow("Start a show", start?.shelves.orEmpty(), onOpenEpisode, onOpenSeries, screen, returnTo, returnFocus) }
            }
            if (!television) {
                item(key = "record") { RecordAPlayHome(onOpenScript, onOpenProduction, onRead, onOpenStudio) }
            }
            val heard = (voices as? Loadable.Ready)?.value.orEmpty()
            if (heard.isNotEmpty()) {
                item(key = "voices-h") {
                    SectionHeading("Most heard voices") { TextLink("All voices", onClick = onVoices) }
                }
                item(key = "voices") { VoicesShelf(heard, onOpenPerson) }
            }
            if (year != null && years != null && night != null && dayData != null) {
                item(key = "day") {
                    Box(Modifier.padding(top = Spacing.S2.dp)) {
                        DayBoard(dateLabel, years, year, onSelect = { picked = it })
                    }
                }
                item(key = "night-h") {
                    SectionHeading("$dateLabel, $year") {
                        if (night.singles > 0) {
                            Text(
                                "${formatCount(night.singles)} single recordings",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                            )
                        }
                    }
                }
                item(key = "night") {
                    val tonight = night.shows.filter { it.seriesKey !in above }
                    val shown = if (allNight) tonight else tonight.take(NIGHT_FIRST)
                    TileGrid(
                        shown.map { r ->
                            TileSpec(
                                "n:" + r.id,
                                dayData.series[r.seriesKey]
                                    ?: SeriesRow(r.seriesKey, r.seriesName, r.seriesGenre, null, null, 0),
                                facts = listOfNotNull(episodeTitle(r), formatLength(r.lengthSeconds)),
                                openLabel = "Open episode",
                                onOpen = { onOpenEpisode(r.id) },
                            )
                        },
                    )
                }
                val tonightCount = night.shows.count { it.seriesKey !in above }
                if (!allNight && tonightCount > NIGHT_FIRST) {
                    item(key = "night-more") {
                        TextLink(
                            "All ${formatCount(tonightCount)} shows that night",
                            onClick = { allNight = true },
                            modifier = Modifier.padding(horizontal = Spacing.S4.dp),
                        )
                    }
                }
            }
            if (!madeLeads) item(key = "made") { NewEarDramas(onOpen = onOpenDrama, onAll = onDramas) }
        }
        }
    }
}

private const val MADE_HERE_LEADS = 5

/** Record a play on Home: today's scene with Try a line, Hear it and Read, then this person's open parts. */
@Composable
private fun RecordAPlayHome(onOpenScript: (String) -> Unit, onOpenProduction: (String) -> Unit, onRead: (String) -> Unit, onOpenStudio: OpenStudio) {
    androidx.compose.foundation.layout.Column {
        TodaysScene(onOpenScript, onRead, onOpenStudio, heading = { SectionHeader("Record a play") }, wide = true)
        OpenPartsRows(onOpenProduction)
    }
}

/**
 * A TV's usual scroll lifts the focused item to 30 percent down, which on launch took the hero off the screen as Resume
 * claimed focus. Here nothing moves while the focused item is already whole on the screen.
 */
@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun StillWhenInView(tv: Boolean, content: @Composable () -> Unit) {
    val usual = LocalBringIntoViewSpec.current
    val still = remember(usual) {
        object : BringIntoViewSpec {
            override fun calculateScrollDistance(offset: Float, size: Float, containerSize: Float): Float =
                if (offset >= 0 && offset + size <= containerSize) 0f else usual.calculateScrollDistance(offset, size, containerSize)
        }
    }
    if (tv) CompositionLocalProvider(LocalBringIntoViewSpec provides still, content = content) else content()
}
