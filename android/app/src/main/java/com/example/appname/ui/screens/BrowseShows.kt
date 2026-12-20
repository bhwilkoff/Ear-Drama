package com.example.appname.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.example.appname.data.BrowseFilter
import com.example.appname.data.DisplayVocabulary
import com.example.appname.data.SearchFilterBar
import com.example.appname.data.SeriesRow
import com.example.appname.data.SeriesSort
import com.example.appname.data.azLetter
import com.example.appname.data.azLetters
import com.example.appname.data.decadeField
import com.example.appname.ui.ClaimTvFocus
import com.example.appname.ui.DecadeFieldView
import com.example.appname.ui.EmptyAction
import com.example.appname.ui.EmptyMessage
import com.example.appname.ui.Haptic
import com.example.appname.ui.LetterRail
import com.example.appname.ui.Loadable
import com.example.appname.ui.isTelevision
import com.example.appname.ui.LoadableContent
import com.example.appname.ui.SectionHeading
import com.example.appname.ui.PLAY_BOARD
import com.example.appname.ui.ShowTile
import com.example.appname.ui.TextLink
import com.example.appname.ui.VoicesScope
import com.example.appname.ui.TileSpec
import com.example.appname.ui.formatCount
import com.example.appname.ui.innerWidth
import com.example.appname.ui.rememberCatalogQuery
import com.example.appname.ui.rememberHaptics
import com.example.appname.ui.rememberNameHeights
import com.example.appname.ui.theme.Spacing
import com.example.appname.ui.tileLayout
import com.example.appname.ui.tvFocusMark
import kotlinx.coroutines.launch
import java.text.NumberFormat
import java.util.Locale

private const val PAGE = 200

/**
 * Search's field-empty body, Browse as it was (§4.2, Decision 092): radio series by "Has a script", network, decade, and
 * genre, in one of the web's orders (§5 `seriesBrowse`; the listener drives it, so no `recommendAnd`). Every series facet
 * comes from the data, each counted against the others' selection; "Has a script" keeps the series with a linked episode
 * (§3.1). R11c: the results are show tiles (the show line), with the decade by genre field above them, or beside them at
 * expanded widths.
 */
@Composable
fun BrowseShows(
    state: SearchFilterState,
    onOpenSeries: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val allPlays = rememberCastableRows()
    val genre = state.genre
    val decade = state.decade
    val network = state.network
    val sort = state.sort
    val singles = state.singles
    var pages by rememberSaveable(genre, decade, network, sort, singles) { mutableIntStateOf(1) }
    val scope = rememberCoroutineScope()
    val isTv = LocalContext.current.isTelevision()
    var headerItems by remember { mutableIntStateOf(1) }
    val haptics = rememberHaptics()
    // "Has a script" is part of the query, so the list, its counts and every facet agree (ANDROID-DESIGN §4.2, December audit F3).
    val scripted by rememberCatalogQuery { db -> db.scriptedSeries() }
    val bundled = remember(allPlays) { allPlays.mapTo(HashSet()) { it.id } }
    val scriptKeys: Set<String>? = remember(state.hasScript, scripted, bundled) {
        if (!state.hasScript) null
        else (scripted as? Loadable.Ready)?.value.orEmpty().filterValues { ids -> ids.any { it in bundled } }.keys
    }
    val shows = !singles
    val genres by rememberCatalogQuery(decade, network, shows, scriptKeys) { db -> db.genreCounts(decade, network, shows, scriptKeys) }
    val decades by rememberCatalogQuery(genre, network, shows, scriptKeys) { db -> db.decadeCounts(genre, network, shows, scriptKeys) }
    val networks by rememberCatalogQuery(genre, decade, shows, scriptKeys) { db -> db.networks(genre, decade, showLine = shows, seriesKeys = scriptKeys) }
    val series by rememberCatalogQuery(genre, decade, network, sort, pages, singles, scriptKeys) { db ->
        db.seriesBrowse(
            BrowseFilter(genre = genre, network = network, decade = decade, sort = sort, showLine = !singles, seriesKeys = scriptKeys),
            limit = if (sort == SeriesSort.Name) Int.MAX_VALUE else PAGE * pages,
        )
    }
    val counts by rememberCatalogQuery(genre, decade, network, scriptKeys) { db ->
        db.seriesCounts(BrowseFilter(genre = genre, network = network, decade = decade, seriesKeys = scriptKeys))
    }
    val fieldShows by rememberCatalogQuery(network, shows, scriptKeys) { db -> db.fieldShows(network, shows, scriptKeys) }
    val field = remember(fieldShows) { decadeField((fieldShows as? Loadable.Ready)?.value.orEmpty()) }
    val (showCount, singleCount) = (counts as? Loadable.Ready)?.value ?: (0 to 0)
    val sectionTitle = when (sort) {
        SeriesSort.Popular -> "Most downloaded first"
        SeriesSort.Name -> "A to Z"
        SeriesSort.Episodes -> "Most episodes"
        SeriesSort.FirstAired -> "Oldest first"
    }
    run {
        LoadableContent(series, modifier) { rows ->
            val gridState = rememberLazyGridState()
            val nearEnd by remember {
                derivedStateOf {
                    val last = gridState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
                    last >= gridState.layoutInfo.totalItemsCount - 20
                }
            }
            LaunchedEffect(nearEnd, rows.size) {
                if (nearEnd && rows.size >= PAGE * pages) pages += 1
            }
            val tiles = rows.map { row ->
                TileSpec("s:" + row.key, row, onOpen = { onOpenSeries(row.key) })
            }
            // A to Z: every letter that has a show; a letter jumps to its first tile.
            val azKeys = tiles.map { it.series.sortName ?: it.series.name }
            val letters = if (sort == SeriesSort.Name) azLetters(azKeys) else emptyList()
            val jumpTo: (String) -> Unit = { l ->
                val at = azKeys.indexOfFirst { azLetter(it) == l }
                if (at >= 0) {
                    val offset = headerItems + 1 + (if (tiles.isEmpty()) 1 else 0)
                    scope.launch { gridState.scrollToItem(offset + at) }
                }
            }
            val filters: @Composable () -> Unit = {
                SearchFilterRow(
                    state,
                    scriptAvailable = allPlays.isNotEmpty(),
                    genres = SearchFilterBar.choices((genres as? Loadable.Ready)?.value.orEmpty(), genre, { DisplayVocabulary.genreName(it) }),
                    decades = SearchFilterBar.choices(
                        (decades as? Loadable.Ready)?.value.orEmpty(), decade, SearchFilterBar::decadeLabel, compareBy<SearchFilterBar.Choice<Int>> { it.value },
                    ),
                    networks = SearchFilterBar.choices(
                        (networks as? Loadable.Ready)?.value.orEmpty().associate { it.value to it.series }, network, { it },
                    ),
                    letters = if (isTv && letters.size > 1) letters else emptyList(),
                    onJump = jumpTo,
                )
            }
            val countLine: @Composable () -> Unit = {
                Row(
                    Modifier.fillMaxWidth().padding(horizontal = Spacing.S4.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (singles) {
                        Text("${formatCount(singleCount)} single recordings", style = MaterialTheme.typography.titleMedium, maxLines = 1)
                        TextLink("${formatCount(showCount)} shows", onClick = { state.singles = false; haptics(Haptic.Selection) })
                    } else {
                        Text("${formatCount(showCount)} shows", style = MaterialTheme.typography.titleMedium, maxLines = 1)
                        TextLink("${formatCount(singleCount)} single recordings", onClick = { state.singles = true; haptics(Haptic.Selection) })
                    }
                }
            }
            val fieldBlock: @Composable () -> Unit = {
                if (field.genres.isNotEmpty()) {
                    Column {
                        SectionHeading("By decade and genre") {
                            if (field.none > 0) {
                                Text(
                                    "${formatCount(field.none)} with no genre",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                )
                            }
                        }
                        DecadeFieldView(
                            field, genre, decade,
                            onCell = { g, d -> state.genre = g; state.decade = d; haptics(Haptic.Selection) },
                            modifier = Modifier.padding(horizontal = Spacing.S4.dp),
                        )
                    }
                }
            }
            BoxWithConstraints(Modifier.fillMaxSize()) {
                val expanded = maxWidth >= 840.dp
                SideEffect { headerItems = if (expanded) 0 else 1 }
                val fieldWidth = 380.dp
                // The rail gets its own gutter, so it never sits on a count line or a tile edge.
                val railGutter = if (!isTv && letters.size > 1) 24.dp else 0.dp
                val (cols, tileWidth) = tileLayout((if (expanded) maxWidth - fieldWidth else maxWidth) - railGutter)
                val heights = rememberNameHeights(tiles.map { it.series.name }, innerWidth(tileWidth))
                val grid: @Composable (Modifier, (@Composable () -> Unit)?) -> Unit = { mod, header ->
                    LazyVerticalGrid(
                        columns = GridCells.Fixed(cols),
                        state = gridState,
                        modifier = mod,
                        contentPadding = PaddingValues(start = Spacing.S4.dp, end = Spacing.S4.dp + railGutter, top = Spacing.S2.dp, bottom = Spacing.S2.dp),
                        horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp),
                        verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp),
                    ) {
                        if (header != null) item(key = "header", span = { GridItemSpan(maxLineSpan) }) { header() }
                        item(key = "heading", span = { GridItemSpan(maxLineSpan) }) {
                            Text(
                                sectionTitle,
                                style = MaterialTheme.typography.headlineSmall,
                                modifier = Modifier.padding(top = Spacing.S2.dp).semantics { heading() },
                            )
                        }
                        if (tiles.isEmpty()) {
                            item(key = "empty", span = { GridItemSpan(maxLineSpan) }) {
                                // The D-pad stays on the chip just pressed; the action is one step down.
                                EmptyMessage(
                                    "Nothing matches these filters.",
                                    action = EmptyAction("Clear filters") {
                                        state.clear()
                                        haptics(Haptic.Selection)
                                    },
                                    claimTvFocus = false,
                                )
                            }
                        }
                        itemsIndexed(tiles, key = { _, t -> t.key }) { i, t ->
                            val start = i / cols * cols
                            val nameHeight = (start until minOf(start + cols, tiles.size)).maxOf { heights[it] }
                            ShowTile(
                                t.series,
                                onOpen = t.onOpen,
                                width = tileWidth,
                                nameHeight = nameHeight,
                                facts = t.facts,
                                openLabel = t.openLabel,
                            )
                        }
                    }
                }
                if (expanded) {
                    Column(Modifier.fillMaxSize()) {
                        filters()
                        Spacer(Modifier.height(Spacing.S2.dp))
                        countLine()
                        Row(Modifier.fillMaxSize()) {
                            Column(Modifier.width(fieldWidth).verticalScroll(rememberScrollState())) { fieldBlock() }
                            grid(Modifier.weight(1f), null)
                        }
                    }
                } else {
                    grid(Modifier.fillMaxSize()) {
                        // The header spans the grid's own padding, so the chip row scrolls edge to edge.
                        Column(
                            Modifier.layout { m, c ->
                                val pad = Spacing.S4.dp.roundToPx()
                                val w = c.maxWidth + pad * 2
                                val p = m.measure(c.copy(minWidth = w, maxWidth = w))
                                layout(c.maxWidth, p.height) { p.place(-pad, 0) }
                            },
                        ) {
                            filters()
                            Spacer(Modifier.height(Spacing.S2.dp))
                            countLine()
                            fieldBlock()
                        }
                    }
                }
                if (!isTv && letters.size > 1) {
                    LetterRail(letters, jumpTo, Modifier.align(Alignment.CenterEnd))
                }
            }
        }
    }
}

/** A filter chip that opens its choices in a menu (Material's dropdown filter chip). */
@Composable
internal fun <T> MenuChip(label: String, selected: Boolean, choices: List<Pair<T, String>>, onChoose: (T) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box {
        FilterChip(
            selected = selected,
            onClick = { open = true },
            label = { Text(label) },
            trailingIcon = { Icon(Icons.Filled.ArrowDropDown, contentDescription = null) },
            modifier = Modifier.tvFocusMark(),
        )
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            choices.forEach { (value, text) ->
                DropdownMenuItem(text = { Text(text) }, onClick = { open = false; onChoose(value) })
            }
        }
    }
}
