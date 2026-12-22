package com.example.appname.ui.screens

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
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
import androidx.compose.material3.Surface
import androidx.compose.ui.platform.LocalContext
import com.example.appname.data.HomeResume
import com.example.appname.data.HomeShelves
import com.example.appname.data.HomeSnapshot
import com.example.appname.data.Progress
import com.example.appname.data.labelItem
import com.example.appname.ui.GrammarRow
import com.example.appname.ui.PictureWindow
import com.example.appname.ui.ScreenMemo
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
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
import com.example.appname.ui.tvRemember
import com.example.appname.ui.DayBoard
import com.example.appname.ui.EpisodeListItem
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

/** Home's started episodes, most recent first, with where each stopped. */
private class ContinueData(val progress: List<Progress>, val rows: List<EpisodeRow>)

/** Every broadcast that aired on today's month and day, and the series each belongs to. */
private data class DayData(val rows: List<EpisodeRow>, val series: Map<String, SeriesRow>)

private const val NIGHT_FIRST = 6
private const val TOP = 12

/**
 * Home (Decision 075, ANDROID-DESIGN §4.1): On the air with Listen live, Continue (only with
 * history), Start a show, By length, Record a play (not on a TV), This day in
 * radio, Most heard voices, and Made here. Every row is filled by one published rule and has its
 * own states; a row whose rule yields nothing is not drawn. The top bar's one action opens Surprise.
 */
/** F19: Home shows this many started episodes, then a link to the rest in Library. */
private const val HOME_CONTINUE = 3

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
    onLibrary: () -> Unit = onBrowse,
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
    // Continue re-runs on every saved position; the rest only on a catalog swap.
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
        val progress = container.user.inProgress()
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
    val cont = continueData?.rows.orEmpty()
    val resume = remember(continueData) { continueData?.let { HomeResume.pick(it.progress, it.rows.associateBy { r -> r.id }) } }
    val rest = cont.filter { it.id != resume?.episode?.id }
    // A show at most once per Home (WEB-DESIGN §4.2r rule 5): each row skips the shows drawn above it, in the order
    // On the air, Start a show, By length, This day in radio. Continue is exempt.
    val published = (shelves as? Loadable.Ready)?.value
    LaunchedEffect(published, heroDp) { published?.let { HomeSnapshot.write(context, HomeSnapshot.of(it, heroDp)) } }
    val start = remember(published, heroKey) { published?.let { homeChips(it.start, setOfNotNull(heroKey)) } }
    val length = remember(published, start) { published?.let { homeChips(it.length, start?.seen.orEmpty()) } }
    val above = length?.seen ?: setOfNotNull(heroKey)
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
    // On a TV the D-pad starts on Listen live, else on the first Continue row.
    val liveFocus = remember { FocusRequester() }
    val firstRow = remember { FocusRequester() }
    var liveShown by remember { mutableStateOf<Boolean?>(null) }
    val resumeFocus = remember { FocusRequester() }
    val returnFocus = remember { FocusRequester() }
    // Back from an episode opened off Home's Continue lands on that row, not on Resume or Listen live (§9.2c).
    val screen = com.example.appname.navigation.Route.Listen.toString()
    val left = remember { com.example.appname.ui.TvFocusMemory.item(screen) }
    val returnTo = left?.takeIf { l -> rest.take(HOME_CONTINUE).any { it.id == l } || '|' in l }
    if (returnTo != null) ClaimTvFocus(returnFocus, returnTo)
    else if (resume != null) ClaimTvFocus(resumeFocus, resume.episode.id)
    else if (liveShown == true) ClaimTvFocus(liveFocus, true)
    else if (liveShown == false && rest.isNotEmpty()) ClaimTvFocus(firstRow, rest.first().id)
    val listState = rememberLazyListState()
    LaunchedEffect(resume?.episode?.id) {
        if (resume == null) return@LaunchedEffect
        withFrameNanos { }
        if (HomeResume.revealAfterArrival(listState.firstVisibleItemIndex, listState.firstVisibleItemScrollOffset)) listState.scrollToItem(0)
    }
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Ear Drama") },
                actions = {
                    IconButton(onClick = onSurprise) { Icon(Icons.Filled.Shuffle, contentDescription = "Surprise") }
                },
            )
        },
    ) { padding ->
        LazyColumn(Modifier.fillMaxSize(), state = listState, contentPadding = padding) {
            if (resume != null) {
                item(key = "resume") {
                    ResumeCard(resume, onResume = { container.playback.play(resume.episode) }, modifier = Modifier.focusRequester(resumeFocus))
                }
            }
            item(key = "live") {
                OnAirBlock(
                    onOpenStations, onOpenEpisode, liveFocus,
                    onSettled = { liveShown = it }, onHero = { heroKey = it },
                    reserved = heroDp.dp, onHeight = { heroDp = it },
                )
            }
            if (rest.isNotEmpty()) {
                if (rest.size > HOME_CONTINUE) {
                    item(key = "cont-h") { SectionHeading("Continue") { TextLink("All ${cont.size}", onClick = onLibrary) } }
                } else {
                    item(key = "cont-h") { SectionHeader("Continue") }
                }
                // R11b: episodes are rows (the series' window, the date, the length, Play).
                items(rest.take(HOME_CONTINUE), key = { "c|" + it.id }) { row ->
                    EpisodeListItem(
                        row,
                        showSeries = true,
                        onOpen = { onOpenEpisode(row.id) },
                        onPlay = { container.playback.play(row) },
                        modifier = (if (row.id == rest.first().id) Modifier.focusRequester(firstRow) else Modifier)
                            .then(if (row.id == returnTo) Modifier.focusRequester(returnFocus) else Modifier)
                            .tvRemember(screen, row.id),
                    )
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
            if (published != null) {
                item(key = "length") { ChipShelfRow("By length", length?.shelves.orEmpty(), onOpenEpisode, onOpenSeries, screen, returnTo, returnFocus) }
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

private const val MADE_HERE_LEADS = 5

/** Resume: the half-heard episode, first on Home; one tap continues it where it stopped. */
@Composable
private fun ResumeCard(card: HomeResume.Card, onResume: () -> Unit, modifier: Modifier = Modifier) {
    val episode = card.episode
    Surface(
        color = MaterialTheme.colorScheme.surfaceContainerHigh,
        shape = MaterialTheme.shapes.medium,
        modifier = Modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp),
    ) {
        Column {
            Text(
                "Resume",
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(start = Spacing.S4.dp, top = Spacing.S3.dp),
            )
            GrammarRow(
                title = episodeTitle(episode),
                visual = { m -> PictureWindow(episode.seriesWindowArt, episode.seriesName, episode.seriesGenre, m, label = episode.labelItem()) },
                onOpen = onResume,
                modifier = modifier,
                sub = listOf(episode.seriesName, card.left),
                onPlay = onResume,
                playDescription = "Resume",
                description = "Resume: ${episodeTitle(episode)}, ${episode.seriesName}" + (card.left?.let { ", $it" } ?: ""),
                openLabel = "Resume",
            )
        }
    }
}

/** Record a play on Home: today's scene with Try a line, Hear it and Read, then this person's open parts. */
@Composable
private fun RecordAPlayHome(onOpenScript: (String) -> Unit, onOpenProduction: (String) -> Unit, onRead: (String) -> Unit, onOpenStudio: OpenStudio) {
    androidx.compose.foundation.layout.Column {
        TodaysScene(onOpenScript, onRead, onOpenStudio, heading = { SectionHeader("Record a play") }, wide = true)
        OpenPartsRows(onOpenProduction)
    }
}
