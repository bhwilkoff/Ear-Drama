package com.example.appname.ui.screens

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.DockedSearchBar
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.SearchBarDefaults
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.example.appname.data.DisplayVocabulary
import com.example.appname.data.EpisodeRow
import com.example.appname.data.SearchFilterBar
import com.example.appname.data.FilteredSearch
import com.example.appname.data.SearchFacetCounts
import com.example.appname.data.SHOW_MORE_STEP
import com.example.appname.data.SearchResults
import com.example.appname.data.Transcript
import com.example.appname.data.partitionShows
import com.example.appname.data.singlesFirst
import com.example.appname.navigation.FindDoor
import com.example.appname.navigation.InboxRequest
import com.example.appname.plays.PlaySearchModel
import com.example.appname.ui.ClaimTvFocus
import com.example.appname.ui.EmptyAction
import com.example.appname.ui.EmptyMessage
import com.example.appname.ui.EpisodeListItem
import com.example.appname.ui.Haptic
import com.example.appname.ui.Loadable
import com.example.appname.ui.LoadableContent
import com.example.appname.ui.LocalAppContainer
import com.example.appname.ui.PersonListItem
import com.example.appname.ui.SectionHeader
import com.example.appname.ui.SeriesListItem
import com.example.appname.ui.VoicesScope
import com.example.appname.ui.isTelevision
import com.example.appname.ui.TvFocusDownWhenKeyboardCloses
import com.example.appname.ui.rememberCatalogQuery
import com.example.appname.ui.rememberHaptics
import com.example.appname.ui.theme.Spacing
import com.example.appname.ui.tvFocusMark
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Search (Decision 092; was Browse and Search): the field, then the scopes (Shows, Voices, Ear dramas; a TV's are Shows and
 * Plays), then Browse's filters. With the field empty it is Browse as it was; with words in it, the search results narrowed
 * by the filters (series by genre, network, decade and script; episodes by their series' and their own air date's decade).
 * A section a filter cannot describe leaves while any filter is set. Never filtered by `recommendAnd`.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SearchScreen(
    onOpenSeries: (String) -> Unit,
    onOpenEpisode: (String) -> Unit,
    onOpenScript: (String) -> Unit,
    onOpenPerson: (String) -> Unit,
    incoming: InboxRequest.Search? = null,
    onIncomingTaken: () -> Unit = {},
    onAddScript: () -> Unit = {},
    onOpenOwn: (com.example.appname.plays.OwnRow) -> Unit = {},
    onReadAt: (String, String?) -> Unit = { id, _ -> onOpenScript(id) },
    onOpenDrama: (String) -> Unit = {},
    /** Home's "All" asked for the Ear dramas scope; [onDramasRequestHandled] clears it. */
    dramasRequest: Boolean = false,
    onDramasRequestHandled: () -> Unit = {},
    /** Home's "All" asked for the Voices scope; [onVoicesRequestHandled] clears it. */
    voicesRequest: Boolean = false,
    onVoicesRequestHandled: () -> Unit = {},
) {
    val container = LocalAppContainer.current
    val isTv = LocalContext.current.isTelevision()
    val haptics = rememberHaptics()
    var query by rememberSaveable { mutableStateOf("") }
    var settled by rememberSaveable { mutableStateOf("") }
    var scopeKey by rememberSaveable {
        mutableStateOf(FindDoor.scope?.takeIf { it in setOf("shows", "voices", "dramas", "plays") } ?: "shows")
    }
    val state = rememberSearchFilterState()
    val filters = state.filters
    // A search link (DEEP_LINKS.md `search?q=&genre=`) and a series page's genre arrive through the inbox.
    LaunchedEffect(incoming) {
        if (incoming != null) {
            query = incoming.query
            settled = incoming.query.trim()
            state.apply(incoming.filters)
            scopeKey = "shows"
            onIncomingTaken()
        }
    }
    LaunchedEffect(dramasRequest) {
        if (dramasRequest) {
            scopeKey = "dramas"
            onDramasRequestHandled()
        }
    }
    LaunchedEffect(voicesRequest) {
        if (voicesRequest) {
            scopeKey = "voices"
            onVoicesRequestHandled()
        }
    }
    // On a TV the D-pad starts in the search field (§9.2).
    val field = remember { FocusRequester() }
    ClaimTvFocus(field, Unit)
    TvFocusDownWhenKeyboardCloses()
    LaunchedEffect(query) {
        delay(250)
        settled = query.trim()
    }
    LaunchedEffect(settled) { if (settled.isNotEmpty() && scopeKey == "plays") scopeKey = "shows" }
    val allPlays = rememberCastableRows()
    // "Has a script" keeps the series with an episode linked to a script this bundle holds (§4.2).
    val linked by rememberCatalogQuery { db -> db.scriptedSeries() }
    val scripted = remember(linked, allPlays) {
        val bundled = allPlays.mapTo(HashSet()) { it.id }
        (linked as? Loadable.Ready)?.value.orEmpty().filterValues { ids -> ids.any { it in bundled } }.keys
    }
    val narrowed = filters.isSet
    // The play sections (B31 §3.3): run from this page, once per query; a section that composes never starts it again.
    val search = remember(container.plays.feed) { PlaySearchModel(container.plays.feed) }
    val ps by search.state.collectAsState()
    LaunchedEffect(settled, allPlays, narrowed) {
        if (!narrowed && settled.length >= 2 && allPlays.isNotEmpty()) search.run(settled, allPlays)
    }
    val playsAsked = !narrowed && settled.length >= 2 && allPlays.isNotEmpty()
    val playsDone = !playsAsked || (ps.query == settled && ps.phase == PlaySearchModel.Phase.Done && !ps.reading && ps.left <= 0)
    val playsFound = playsAsked && ps.query == settled && ps.foundAny
    // One letter is not a play search: it keeps the title and author prefix, as before.
    val oneLetter = if (!narrowed && settled.length == 1) playsMatching(allPlays, settled) else emptyList()
    val scope = rememberCoroutineScope()
    val ownRows = rememberOwnRows()
    val mine = remember(settled, ownRows, narrowed) {
        if (settled.isEmpty() || narrowed) emptyList() else playsMatching(ownRows, settled)
    }
    val adds = !narrowed && !isTv && playsDone && !playsFound && oneLetter.isEmpty() && mine.isEmpty()
    val results by rememberCatalogQuery(settled, filters, scripted) { db ->
        if (settled.isEmpty()) FilteredSearch(SearchResults(emptyList(), emptyList()), SearchFacetCounts())
        else db.searchFiltered(settled, filters, scripted)
    }
    Column(Modifier.fillMaxSize().statusBarsPadding()) {
        DockedSearchBar(
            inputField = {
                SearchBarDefaults.InputField(
                    query = query,
                    onQueryChange = { query = it },
                    onSearch = { settled = it.trim() },
                    expanded = false,
                    onExpandedChange = {},
                    placeholder = { Text("Titles, people, spoken words") },
                    leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
                    trailingIcon = if (query.isEmpty()) null else {
                        {
                            IconButton(onClick = { query = ""; settled = "" }) {
                                Icon(Icons.Filled.Close, contentDescription = "Clear search")
                            }
                        }
                    },
                )
            },
            expanded = false,
            onExpandedChange = {},
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp)
                .focusRequester(field),
        ) {}
        // Plays is the TV's scope (B31 §3.7, ANDROID-DESIGN §9.2): on a phone and a tablet the plays are Record's.
        val scopes = if (isTv) {
            listOf("shows" to "Shows", "plays" to "Plays")
        } else {
            listOf("shows" to "Shows", "voices" to "Voices", "dramas" to "Ear dramas")
        }
        SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth().padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp)) {
            scopes.forEachIndexed { i, (key, label) ->
                SegmentedButton(
                    selected = scopeKey == key,
                    onClick = { if (scopeKey != key) { scopeKey = key; haptics(Haptic.Selection) } },
                    shape = SegmentedButtonDefaults.itemShape(i, scopes.size),
                    modifier = Modifier.tvFocusMark(),
                ) { Text(label) }
            }
        }
        when {
            scopeKey == "plays" && isTv -> PlaysScopeTv(onOpenScript, Modifier.weight(1f))
            scopeKey == "voices" && !isTv -> VoicesScope(onOpenPerson, Modifier.weight(1f), settled)
            scopeKey == "dramas" && !isTv -> EarDramasScope(onOpenDrama, Modifier.weight(1f), settled)
            settled.isEmpty() -> BrowseShows(state, onOpenSeries, Modifier.weight(1f))
            else -> LoadableContent(results, Modifier.weight(1f)) { filtered ->
                val found = filtered.results
                val counts = filtered.counts
                val noMatches = found.isEmpty && playsDone && !playsFound && oneLetter.isEmpty() && mine.isEmpty()
                LazyColumn(Modifier.fillMaxSize()) {
                    if (!noMatches || narrowed) {
                        item(key = "filters") {
                            SearchFilterRow(
                                state,
                                scriptAvailable = allPlays.isNotEmpty() && (counts.script > 0 || state.hasScript),
                                genres = SearchFilterBar.choices(counts.genres, filters.genre, { DisplayVocabulary.genreName(it) }),
                                decades = SearchFilterBar.choices(counts.decades, filters.decade, SearchFilterBar::decadeLabel, compareBy<SearchFilterBar.Choice<Int>> { it.value }),
                                networks = SearchFilterBar.choices(counts.networks, filters.network, { it }).take(40),
                            )
                        }
                    }
                    if (noMatches) {
                        item(key = "none") {
                            EmptyMessage(
                                SearchFilterBar.emptyLine(settled, filters),
                                action = when {
                                    narrowed -> EmptyAction("Clear filters") { state.clear(); haptics(Haptic.Selection) }
                                    adds -> EmptyAction("Add a script", onAddScript)
                                    else -> null
                                },
                                claimTvFocus = false,
                            )
                        }
                    }
                    val (shows, singles) = partitionShows(found.series)
                    if (shows.isNotEmpty()) {
                        item(key = "series-h") { SectionHeader("Series") }
                        items(shows, key = { "s:" + it.key }) { row ->
                            SeriesListItem(row, onOpen = { onOpenSeries(row.key) })
                        }
                    }
                    if (singles.isNotEmpty()) {
                        pagedSection("singles", "Single recordings", singles, singlesFirst(shows.size), { it.key }) { row ->
                            SeriesListItem(row, onOpen = { onOpenSeries(row.key) })
                        }
                    }
                    if (!narrowed && found.people.isNotEmpty()) {
                        pagedSection("people", "People", found.people, 8, { it.person.id }) { row ->
                            PersonListItem(row, onOpen = { onOpenPerson(row.person.id) })
                        }
                    }
                    if (mine.isNotEmpty()) {
                        item(key = "own-h") { SectionHeader("Your scripts") }
                        items(mine, key = { "o:" + it.id }) { row -> OwnScriptRow(row, onOpen = { onOpenOwn(row) }) }
                    }
                    if (adds && !noMatches) {
                        item(key = "own-add") {
                            Box(Modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp)) { AddScriptButton(onAddScript) }
                        }
                    }
                    if (oneLetter.isNotEmpty()) {
                        item(key = "plays-h") { SectionHeader("Plays") }
                        items(oneLetter, key = { "p:" + it.id }) { script ->
                            PlayListItem(script, onOpen = { onOpenScript(script.id) })
                        }
                    }
                    if (playsAsked) {
                        item(key = "play-sections") {
                            PlaySearchSections(settled, search, onOpenScript, onReadAt, onMore = { scope.launch { search.more() } }, emptyLine = false)
                        }
                    }
                    val aired = found.aired
                    if (aired != null && aired.episodes.isNotEmpty()) {
                        item(key = "aired-h") { SectionHeader(aired.title) }
                        items(aired.episodes, key = { "a:" + it.id }) { row ->
                            EpisodeListItem(
                                row,
                                showSeries = true,
                                onOpen = { onOpenEpisode(row.id) },
                                onPlay = { container.playback.play(row) },
                            )
                        }
                    }
                    if (found.episodes.isNotEmpty()) {
                        item(key = "episodes-h") { SectionHeader("Episodes") }
                        items(found.episodes, key = { "e:" + it.id }) { row ->
                            EpisodeListItem(
                                row,
                                showSeries = true,
                                onOpen = { onOpenEpisode(row.id) },
                                onPlay = { container.playback.play(row) },
                            )
                        }
                    }
                    if (found.transcript.isNotEmpty()) {
                        val words = Transcript.searchWords(settled)
                        item(key = "transcript-h") { SectionHeader(Transcript.LABEL) }
                        items(found.transcript, key = { "t:" + it.id }) { row ->
                            TranscriptHitItem(
                                row,
                                words,
                                onOpen = { onOpenEpisode(row.id) },
                                onPlay = { container.playback.play(row) },
                            )
                        }
                    }
                }
            }
        }
    }
}

/** A titled section of rows in hand: [first] of them, then [SHOW_MORE_STEP] more at each press of Show more. */
private fun <T> LazyListScope.pagedSection(
    id: String,
    title: String,
    rows: List<T>,
    first: Int,
    idOf: (T) -> String,
    row: @Composable (T) -> Unit,
) {
    item(key = "$id-h") { SectionHeader(title) }
    item(key = "$id-rows") {
        var shown by rememberSaveable(id, rows.size) { mutableIntStateOf(first) }
        Column {
            rows.take(shown).forEach { r -> key(idOf(r)) { row(r) } }
            if (rows.size > shown) {
                TextButton(
                    onClick = { shown += SHOW_MORE_STEP },
                    modifier = Modifier.padding(horizontal = Spacing.S4.dp).tvFocusMark(),
                ) { Text("Show more") }
            }
        }
    }
}

/**
 * Search's transcript match (ANDROID-DESIGN §4.5): the episode row and the line where the
 * words are said, read from the transcript's own URL; the row stands alone when it does not load.
 */
@Composable
private fun TranscriptHitItem(row: EpisodeRow, words: List<String>, onOpen: () -> Unit, onPlay: () -> Unit) {
    val container = LocalAppContainer.current
    val quote by produceState<String?>(null, row.id, words) {
        val url = row.transcriptUrl ?: return@produceState
        value = try {
            Transcript.snippet(container.api.text(url), words)
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (e: Exception) {
            null
        }
    }
    EpisodeListItem(row, showSeries = true, onOpen = onOpen, onPlay = onPlay, quote = quote)
}
