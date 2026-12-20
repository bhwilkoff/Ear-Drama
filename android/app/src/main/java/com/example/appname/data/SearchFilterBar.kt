package com.example.appname.data

import java.text.NumberFormat
import java.util.Locale

/**
 * The rules behind Search's one filter bar (December 2026 audit, H4): a leading Clear while any filter is set, the set
 * values as removable chips, then a menu chip per facet whose choices each carry the count they would leave and only
 * the choices that leave something. Sort is an order, so it never counts as a filter and Clear never resets it.
 */
object SearchFilterBar {
    /** One removable chip: the facet it removes and the value it shows. */
    data class SetChip(val facet: SearchFilters.Facet, val label: String)

    /** One menu entry: [count] is what choosing it would leave. */
    data class Choice<T>(val value: T, val label: String, val count: Int)

    fun showsClear(f: SearchFilters): Boolean = f.isSet

    fun setChips(f: SearchFilters, genreName: (String) -> String? = { it }): List<SetChip> = buildList {
        f.genre?.let { add(SetChip(SearchFilters.Facet.Genre, genreName(it) ?: it)) }
        f.decade?.let { add(SetChip(SearchFilters.Facet.Decade, decadeLabel(it))) }
        f.network?.let { add(SetChip(SearchFilters.Facet.Network, it)) }
        if (f.hasScript) add(SetChip(SearchFilters.Facet.Script, "Has a script"))
    }

    fun remove(f: SearchFilters, facet: SearchFilters.Facet): SearchFilters = f.clearing(facet)

    fun clear(f: SearchFilters): SearchFilters = f.copy(genre = null, network = null, decade = null, hasScript = false)

    fun decadeLabel(decade: Int): String = "${decade}s"

    /** The menu chip's own face: its value when set, else its name. */
    fun menuLabel(name: String, value: String?): String = value ?: name

    fun sortLabel(sort: SeriesSort): String = if (sort == SeriesSort.Popular) "Sort" else sort.label

    /**
     * A facet's choices: those that leave results, each labeled with its count, most results first (or [order]);
     * the chosen value stays listed even when the others now leave it nothing.
     */
    fun <T> choices(
        counts: Map<T, Int>,
        selected: T?,
        name: (T) -> String?,
        order: Comparator<Choice<T>> = compareBy({ -it.count }, { it.label }),
    ): List<Choice<T>> {
        val number = NumberFormat.getIntegerInstance(Locale.US)
        val keep = counts.filter { (value, n) -> n > 0 || value == selected }
        return keep.mapNotNull { (value, n) ->
            name(value)?.let { Choice(value, "$it (${number.format(n)})", n) }
        }.sortedWith(order)
    }

    /** Why the search is empty: the words, plus the filters when any narrowed it. */
    fun emptyLine(query: String, f: SearchFilters): String =
        if (f.isSet) "No matches for “$query” with these filters." else "No matches for “$query”."
}
