package com.example.appname.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.appname.data.BroadcastRun
import com.example.appname.data.DisplayVocabulary
import com.example.appname.data.runLine
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.semantics
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import com.example.appname.data.SeriesRow
import com.example.appname.navigation.Route
import com.example.appname.navigation.SiteLinks
import com.example.appname.ui.AboutBlock
import com.example.appname.ui.ActionRow
import com.example.appname.ui.PlayButton
import com.example.appname.ui.ClaimTvFocus
import com.example.appname.ui.EmptyMessage
import com.example.appname.ui.EpisodeListItem
import com.example.appname.ui.Haptic
import com.example.appname.ui.GenreLink
import com.example.appname.ui.HeadBoard
import com.example.appname.ui.Loadable
import com.example.appname.ui.LoadableContent
import com.example.appname.ui.LocalAppContainer
import com.example.appname.ui.PictureCredit
import com.example.appname.ui.SeriesDownloadAction
import com.example.appname.ui.ShareButton
import com.example.appname.ui.episodeCount
import com.example.appname.ui.headSlot
import com.example.appname.ui.rememberCatalogQuery
import com.example.appname.ui.rememberHaptics
import com.example.appname.ui.seasonLabel
import com.example.appname.ui.seriesYears
import com.example.appname.ui.theme.Spacing
import com.example.appname.ui.TvFocusMemory
import com.example.appname.ui.tvFocusMark
import com.example.appname.ui.tvRemember
import com.example.appname.ui.LocalIsTelevision
import kotlinx.coroutines.launch
import com.example.appname.data.ItemLead
import com.example.appname.data.labelItem
import com.example.appname.ui.ItemHeadBoard
import com.example.appname.ui.GenreKicker
import com.example.appname.ui.TextKicker
import com.example.appname.ui.HeadCredit
import com.example.appname.ui.SeriesGallery
import com.example.appname.ui.revealWhole
import androidx.compose.foundation.layout.Column

/**
 * A series page (§4.3, R11d): the head board, one button row (Follow, Share), the picture's credit
 * when its license asks, its broadcast seasons as a segmented scope (not a push), episodes oldest
 * first (R1).
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SeriesScreen(key: String, onBack: () -> Unit, onOpenEpisode: (String) -> Unit, onOpenGenre: (String) -> Unit = {}) {
    val container = LocalAppContainer.current
    val haptics = rememberHaptics()
    val page by rememberCatalogQuery(key) { db -> db.seriesPage(key) }
    // A season is chosen by the listener; until then the oldest is shown.
    var picked by rememberSaveable(key) { mutableStateOf<String?>(null) }
    var pickedAny by rememberSaveable(key) { mutableStateOf(false) }
    val ready = (page as? Loadable.Ready)?.value
    // A key a later catalog moved opens the series it now is (contract §3.5); its key is the one stored.
    val seriesKey = ready?.series?.key ?: key
    val season = if (pickedAny) picked else ready?.seasons?.firstOrNull()?.season
    val episodes by rememberCatalogQuery(seriesKey, season, ready != null) { db ->
        if (ready == null) emptyList() else db.seasonEpisodes(seriesKey, season)
    }
    val following by rememberCatalogQuery(seriesKey, watchUser = true) { container.user.isFollowing(seriesKey) }
    // Every downloadable episode id of the run, for the Download action (§4.3, Decision 071).
    val allIds by rememberCatalogQuery(seriesKey, ready != null) { db ->
        if (ready == null) {
            emptyList()
        } else {
            val clean = db.cleanEpisodeIds(seriesKey)
            ready.seasons.flatMap { s -> db.seasonEpisodes(seriesKey, s.season).map { it.id } }.filter { it in clean }
        }
    }
    val scope = rememberCoroutineScope()
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(ready?.series?.name ?: "", maxLines = 1, overflow = TextOverflow.Ellipsis) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                },
                actions = {
                    if (ready != null) {
                        val cleanIds = (allIds as? Loadable.Ready)?.value.orEmpty().toSet()
                        val seasonIds = (episodes as? Loadable.Ready)?.value?.map { it.id }?.filter { it in cleanIds }
                        SeriesDownloadAction(
                            seriesKey = seriesKey,
                            allIds = (allIds as? Loadable.Ready)?.value.orEmpty(),
                            season = season,
                            seasonIds = seasonIds?.takeIf { ready.seasons.size > 1 && it.isNotEmpty() },
                        )
                    }
                },
            )
        },
    ) { padding ->
        LoadableContent(page, Modifier.padding(padding)) { seriesPage ->
            if (seriesPage == null) {
                EmptyMessage("This series is not in the catalog.", Modifier.padding(padding))
                return@LoadableContent
            }
            // On a TV the D-pad starts on the first episode (§9.2); Follow and the seasons are above it.
            val firstRow = remember { FocusRequester() }
            val rows = (episodes as? Loadable.Ready)?.value.orEmpty()
            val screen = Route.Series(seriesKey).toString()
            val left = remember { TvFocusMemory.item(screen) }
            val claimId = TvFocusMemory.claim(left, rows.map { it.id })
            val series = seriesPage.series
            val list = rememberLazyListState()
            // Back from an episode: the row left may be far below the first screen, so it is scrolled to before the claim.
            val headItems = seriesHeadItems(series, seriesPage.seasons.size > 1, seriesPage.runs.isNotEmpty())
            // On a TV the first episode sits below the head: a lazy row that is not composed cannot take focus, and
            // focus stayed on the rail. It is scrolled to before the claim, on a first visit with the head above kept.
            val isTv = LocalIsTelevision.current
            LaunchedEffect(claimId) {
                val at = rows.indexOfFirst { it.id == claimId }
                if (at >= 0 && (isTv || (left != null && claimId == left))) {
                    list.scrollToItem(headItems + at, if (claimId == left) 0 else -list.layoutInfo.viewportSize.height / 2)
                }
            }
            ClaimTvFocus(firstRow, claimId)
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
                LazyColumn(Modifier.widthIn(max = 720.dp).fillMaxSize(), state = list, contentPadding = padding) {
                    // §4.3: the web's Follow and Following; the store is the one sync carries (§2.3).
                    val on = (following as? Loadable.Ready)?.value == true
                    seriesHead(series, on, seriesPage.runs, onOpenGenre = onOpenGenre, onPlay = rows.firstOrNull()?.let { first -> { container.playback.play(first) } }) {
                        haptics(Haptic.Selection)
                        scope.launch { container.user.setFollowing(seriesKey, !on) }
                    }
                    if (seriesPage.seasons.size > 1) {
                        item(key = "seasons") {
                            LazyRow(
                                contentPadding = PaddingValues(horizontal = Spacing.S4.dp),
                                horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp),
                            ) {
                                items(seriesPage.seasons, key = { it.season ?: "\u0000undated" }) { s ->
                                    FilterChip(
                                        selected = s.season == season,
                                        onClick = {
                                            if (s.season != season) haptics(Haptic.Selection)
                                            picked = s.season
                                            pickedAny = true
                                        },
                                        label = { Text(seasonLabel(s.season)) },
                                        modifier = Modifier.tvFocusMark(),
                                    )
                                }
                            }
                        }
                    }
                    items(rows, key = { it.id }) { row ->
                        EpisodeListItem(
                            row,
                            showSeries = false,
                            onOpen = { onOpenEpisode(row.id) },
                            onPlay = { container.playback.play(row) },
                            modifier = (if (row.id == claimId) Modifier.focusRequester(firstRow) else Modifier).tvRemember(screen, row.id),
                        )
                    }
                }
            }
        }
    }
}

/** Broadcast history after About (ANDROID-DESIGN §4.3): closed until opened, one row per run. */
@Composable
private fun BroadcastHistory(runs: List<BroadcastRun>) {
    val television = LocalIsTelevision.current
    // "1943 to 1947" in the body size, grown with the reader's text size and the TV's larger type.
    val yearsWidth = with(LocalDensity.current) { (MaterialTheme.typography.bodyMedium.fontSize * 6.5f).toDp() }
    var open by rememberSaveable { mutableStateOf(false) }
    Column {
        ListItem(
            headlineContent = { Text("Broadcast history", style = MaterialTheme.typography.titleMedium) },
            trailingContent = {
                Icon(if (open) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore, contentDescription = if (open) "Collapse" else "Expand")
            },
            modifier = Modifier.tvFocusMark().clickable(onClickLabel = if (open) "Hide the broadcast history" else "Show the broadcast history") { open = !open },
        )
        if (open) {
            runs.forEach { run ->
                // The years in their own column, the rest hanging beside them: a long run reads as a timetable.
                val facts = runLine(run).split(" \u00B7 ")
                Row(
                    // A TV scrolls by focus, so each run is a stop there.
                    Modifier.fillMaxWidth()
                        .then(if (television) Modifier.tvFocusMark().focusable() else Modifier)
                        .semantics(mergeDescendants = true) {}
                        .padding(horizontal = Spacing.S4.dp, vertical = Spacing.S1.dp),
                    horizontalArrangement = Arrangement.spacedBy(Spacing.S3.dp),
                ) {
                    Text(facts.first(), Modifier.width(yearsWidth), style = MaterialTheme.typography.bodyMedium)
                    Text(facts.drop(1).joinToString(" \u00B7 "), Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
                }
            }
        }
    }
}

/** How many list items [seriesHead] and the season chips put above the episodes. */
fun seriesHeadItems(series: SeriesRow, seasons: Boolean, runs: Boolean = false): Int =
    1 + (if (series.aboutText != null) 1 else 0) + (if (runs) 1 else 0) + (if (ItemLead.gallery(series.gallery, series.lead).isNotEmpty()) 1 else 0) + (if (seasons) 1 else 0)

/** The series page down to the pictures row: the head board, its credit, the one button row, About, the gallery. */
fun LazyListScope.seriesHead(series: SeriesRow, following: Boolean, runs: List<BroadcastRun> = emptyList(), onOpenGenre: (String) -> Unit = {}, onPlay: (() -> Unit)? = null, toggle: () -> Unit) {
    item(key = "head") {
        val genreKey = series.genre
        val genreName = genreKey?.let { DisplayVocabulary.genreName(it) }
        val rest = series.network.orEmpty()
        Column(Modifier.revealWhole()) {
            ItemHeadBoard(
                name = series.name,
                genre = series.genre,
                label = series.labelItem(),
                art = series.lead,
                kicker = if (genreKey != null && genreName != null) {
                    { ink -> GenreKicker(genreName, rest, ink) { onOpenGenre(genreKey) } }
                } else if (rest.isNotEmpty()) {
                    { ink -> TextKicker(rest, ink) }
                } else null,
                facts = listOf(seriesYears(series) ?: "Undated", episodeCount(series.episodes)),
                first = series.firstDate,
                last = series.lastDate,
                years = series.yearCounts,
            )
            HeadCredit(series.lead, Modifier.padding(horizontal = Spacing.S4.dp))
            // §4.3: the web's Follow and Following; the store is the one sync carries (§2.3).
            ActionRow(Modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S3.dp)) { fit ->
                val grow = Modifier.weight(1f).tvFocusMark()
                if (onPlay != null) {
                    PlayButton("Play", onPlay, Modifier.weight(1f))
                }
                if (following) {
                    FilledTonalButton(onClick = toggle, modifier = grow) {
                        Icon(Icons.Filled.Check, contentDescription = null)
                        Text("Following", Modifier.padding(start = Spacing.S2.dp), maxLines = 1)
                    }
                } else {
                    OutlinedButton(onClick = toggle, modifier = grow) {
                        Icon(Icons.Filled.Add, contentDescription = null)
                        Text("Follow", Modifier.padding(start = Spacing.S2.dp), maxLines = 1)
                    }
                }
                ShareButton(series.name, SiteLinks.series(series.key), fit.folded)
            }
        }
    }
    if (series.aboutText != null) {
        item(key = "about") { AboutBlock(series.aboutText, series.aboutSource, series.aboutUrl) }
    }
    if (runs.isNotEmpty()) {
        item(key = "history") { BroadcastHistory(runs) }
    }
    val gallery = ItemLead.gallery(series.gallery, series.lead)
    if (gallery.isNotEmpty()) {
        item(key = "gallery") { SeriesGallery(gallery, Modifier.padding(vertical = Spacing.S2.dp)) }
    }
}
