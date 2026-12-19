package com.example.appname.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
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
import java.text.NumberFormat
import java.util.Locale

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
 * Search's filter chips: Has a script, Sort, Network, the decades and the genres. Browse draws them from the catalog's facets
 * and a typed search from the query's counts; either way each list is what the other filters leave.
 */
@Composable
fun SearchFilterRow(
    state: SearchFilterState,
    scriptAvailable: Boolean,
    networks: List<Pair<String, Int>>,
    decades: List<Int>,
    genres: List<String>,
    modifier: Modifier = Modifier,
    letters: List<String> = emptyList(),
    onJump: (String) -> Unit = {},
) {
    val haptics = rememberHaptics()
    val number = NumberFormat.getIntegerInstance(Locale.US)
    val named = genres.mapNotNull { g -> DisplayVocabulary.genreName(g)?.let { g to it } }
    // Every chip in the row's order, each with whether it is set; when anything is, the set ones lead so none is off screen.
    val chips = buildList<FilterEntry> {
        if (scriptAvailable) {
            add(FilterEntry("script", state.hasScript) {
                FilterChip(
                    selected = state.hasScript,
                    onClick = { state.hasScript = !state.hasScript; haptics(Haptic.Selection) },
                    label = { Text("Has a script") },
                    modifier = Modifier.tvFocusMark(),
                )
            })
        }
        add(FilterEntry("sort", false) {
            MenuChip(
                label = state.sort.label,
                selected = state.sort != SeriesSort.Popular,
                choices = SeriesSort.entries.map { it to it.label },
                onChoose = { if (it != state.sort) { state.sort = it; haptics(Haptic.Selection) } },
            )
        })
        add(FilterEntry("network", state.network != null) {
            MenuChip(
                label = state.network ?: "Network",
                selected = state.network != null,
                choices = listOf<Pair<String?, String>>(null to "All networks") +
                    networks.map { it.first to "${it.first} (${number.format(it.second)})" },
                onChoose = { if (it != state.network) { state.network = it; haptics(Haptic.Selection) } },
            )
        })
        for (d in decades) {
            add(FilterEntry("d$d", state.decade == d) {
                FilterChip(
                    selected = state.decade == d,
                    onClick = { state.decade = if (state.decade == d) null else d; haptics(Haptic.Selection) },
                    label = { Text("${d}s") },
                    modifier = Modifier.tvFocusMark(),
                )
            })
        }
        for ((g, name) in named) {
            add(FilterEntry("g$g", state.genre == g) {
                FilterChip(
                    selected = state.genre == g,
                    onClick = { state.genre = if (state.genre == g) null else g; haptics(Haptic.Selection) },
                    label = { Text(name) },
                    modifier = Modifier.tvFocusMark(),
                )
            })
        }
    }
    val ordered = if (state.isSet) chips.sortedByDescending { it.set } else chips
    Column(modifier) {
    LazyRow(
        contentPadding = PaddingValues(horizontal = Spacing.S4.dp),
        horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp),
    ) {
        if (state.isSet) {
            item(key = "clear") {
                AssistChip(
                    onClick = { state.clear(); haptics(Haptic.Selection) },
                    label = { Text("Clear") },
                    modifier = Modifier.tvFocusMark(),
                )
            }
        }
        items(ordered, key = { it.key }) { it.content() }
    }
    // The letter jump is navigation, not a filter: its own row, so the decades stay a few presses away.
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

private class FilterEntry(val key: String, val set: Boolean, val content: @Composable () -> Unit)
