package com.example.appname.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.InputChip
import androidx.compose.material3.InputChipDefaults
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import com.example.appname.data.SearchFilterBar
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AssistChip
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.example.appname.data.DisplayVocabulary
import com.example.appname.data.SearchFilters
import com.example.appname.data.SeriesSort
import com.example.appname.ui.Haptic
import com.example.appname.ui.rememberHaptics
import com.example.appname.ui.theme.Spacing
import com.example.appname.ui.tvFocusMark

/** Search's filters as the screen holds them (Decision 092); [singles] is Browse's own list switch. */
class SearchFilterState(
    genre: String? = null,
    decade: Int? = null,
    network: String? = null,
    hasScript: Boolean = false,
    sort: SeriesSort = SeriesSort.Popular,
    singles: Boolean = false,
) {
    var genre by mutableStateOf(genre)
    var decade by mutableStateOf(decade)
    var network by mutableStateOf(network)
    var hasScript by mutableStateOf(hasScript)
    var sort by mutableStateOf(sort)
    var singles by mutableStateOf(singles)

    val filters: SearchFilters get() = SearchFilters(genre, network, decade, hasScript, sort)

    /** A filter is on (the order is a way of listing, not a filter). */
    val isSet: Boolean get() = genre != null || network != null || decade != null || hasScript

    fun apply(f: SearchFilters) {
        genre = f.genre; network = f.network; decade = f.decade; hasScript = f.hasScript; sort = f.sort
        singles = false
    }

    fun clear() {
        genre = null; network = null; decade = null; hasScript = false; singles = false
    }

    fun remove(facet: SearchFilters.Facet) {
        val f = SearchFilterBar.remove(filters, facet)
        genre = f.genre; network = f.network; decade = f.decade; hasScript = f.hasScript
    }

    companion object {
        val Saver = listSaver<SearchFilterState, Any?>(
            save = { listOf(it.genre, it.decade, it.network, it.hasScript, it.sort.ordinal, it.singles) },
            restore = {
                SearchFilterState(
                    it[0] as String?, it[1] as Int?, it[2] as String?, it[3] as Boolean,
                    SeriesSort.entries[it[4] as Int], it[5] as Boolean,
                )
            },
        )
    }
}

@Composable
fun rememberSearchFilterState(): SearchFilterState = rememberSaveable(saver = SearchFilterState.Saver) { SearchFilterState() }

/**
 * Search's one filter bar (December 2026 audit, H4): a leading Clear while any filter is set, the set values as removable
 * chips, then a menu chip each for Genre, Decade, Network and Sort and the Has a script toggle. A menu lists only the
 * choices that leave results, each with its count ([SearchFilterBar]). Browse draws the choices from the catalog's facets
 * and a typed search from the query's counts; either way each list is what the other filters leave.
 */
@Composable
fun SearchFilterRow(
    state: SearchFilterState,
    scriptAvailable: Boolean,
    genres: List<SearchFilterBar.Choice<String>>,
    decades: List<SearchFilterBar.Choice<Int>>,
    networks: List<SearchFilterBar.Choice<String>>,
    modifier: Modifier = Modifier,
    letters: List<String> = emptyList(),
    onJump: (String) -> Unit = {},
) {
    val haptics = rememberHaptics()
    val set = SearchFilterBar.setChips(state.filters) { DisplayVocabulary.genreName(it) }
    Column(modifier) {
        LazyRow(
            contentPadding = PaddingValues(horizontal = Spacing.S4.dp),
            horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp),
        ) {
            if (SearchFilterBar.showsClear(state.filters)) {
                item(key = "clear") {
                    AssistChip(
                        onClick = { state.clear(); haptics(Haptic.Selection) },
                        label = { Text("Clear") },
                        modifier = Modifier.tvFocusMark(),
                    )
                }
            }
            items(set, key = { "set:" + it.facet.name }) { chip ->
                InputChip(
                    selected = true,
                    onClick = { state.remove(chip.facet); haptics(Haptic.Selection) },
                    label = { Text(chip.label) },
                    trailingIcon = { Icon(Icons.Filled.Close, contentDescription = null, modifier = Modifier.size(InputChipDefaults.IconSize)) },
                    modifier = Modifier.tvFocusMark().semantics { contentDescription = "Remove ${chip.label}" },
                )
            }
            if (genres.isNotEmpty()) {
                item(key = "genre") {
                    MenuChip(
                        label = SearchFilterBar.menuLabel("Genre", set.firstOrNull { it.facet == SearchFilters.Facet.Genre }?.label),
                        selected = state.genre != null,
                        choices = listOf<Pair<String?, String>>(null to "All genres") + genres.map { it.value to it.label },
                        onChoose = { if (it != state.genre) { state.genre = it; haptics(Haptic.Selection) } },
                    )
                }
            }
            if (decades.isNotEmpty()) {
                item(key = "decade") {
                    MenuChip(
                        label = SearchFilterBar.menuLabel("Decade", state.decade?.let(SearchFilterBar::decadeLabel)),
                        selected = state.decade != null,
                        choices = listOf<Pair<Int?, String>>(null to "All decades") + decades.map { it.value to it.label },
                        onChoose = { if (it != state.decade) { state.decade = it; haptics(Haptic.Selection) } },
                    )
                }
            }
            if (networks.isNotEmpty()) {
                item(key = "network") {
                    MenuChip(
                        label = SearchFilterBar.menuLabel("Network", state.network),
                        selected = state.network != null,
                        choices = listOf<Pair<String?, String>>(null to "All networks") + networks.map { it.value to it.label },
                        onChoose = { if (it != state.network) { state.network = it; haptics(Haptic.Selection) } },
                    )
                }
            }
            item(key = "sort") {
                MenuChip(
                    label = SearchFilterBar.sortLabel(state.sort),
                    selected = state.sort != SeriesSort.Popular,
                    choices = SeriesSort.entries.map { it to it.label },
                    onChoose = { if (it != state.sort) { state.sort = it; haptics(Haptic.Selection) } },
                )
            }
            if (scriptAvailable) {
                item(key = "script") {
                    FilterChip(
                        selected = state.hasScript,
                        onClick = { state.hasScript = !state.hasScript; haptics(Haptic.Selection) },
                        label = { Text("Has a script") },
                        modifier = Modifier.tvFocusMark(),
                    )
                }
            }
        }
        // The letter jump is navigation, not a filter: its own row, so the bar stays a few presses away.
        if (letters.isNotEmpty()) {
            LazyRow(
                contentPadding = PaddingValues(horizontal = Spacing.S4.dp),
                horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp),
            ) {
                items(letters, key = { "az$it" }) { l ->
                    FilterChip(
                        selected = false,
                        onClick = { onJump(l); haptics(Haptic.Selection) },
                        label = { Text(l) },
                        modifier = Modifier.tvFocusMark(),
                    )
                }
            }
        }
    }
}
