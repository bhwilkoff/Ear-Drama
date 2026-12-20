package com.example.appname.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * H4: Search's one filter bar. Clear leads only while a filter is set (Sort is an order, never a filter); the set values
 * are removable chips; a menu lists only choices that leave results, each with its count, the chosen one kept; the empty
 * result says why.
 * Mutations this must catch (run in the cloud only; none was run locally, 2026-12-19):
 *   showsClear true for a Sort alone: `sort alone never shows Clear` fails.
 *   choices keeping a zero count: `a choice that leaves nothing is not offered` fails.
 *   clear resetting the sort: `Clear leaves the sort alone` fails.
 *   emptyLine ignoring the filters: `the empty line says the filters narrowed it` fails.
 */
class SearchFilterBarTest {
    private val set = SearchFilters(genre = "mystery", network = "CBS", decade = 1940, hasScript = true, sort = SeriesSort.Name)

    @Test fun `Clear leads only while a filter is set`() {
        assertFalse(SearchFilterBar.showsClear(SearchFilters()))
        assertTrue(SearchFilterBar.showsClear(SearchFilters(genre = "mystery")))
        assertTrue(SearchFilterBar.showsClear(SearchFilters(hasScript = true)))
    }

    @Test fun `sort alone never shows Clear`() {
        assertFalse(SearchFilterBar.showsClear(SearchFilters(sort = SeriesSort.Episodes)))
    }

    @Test fun `the set values are chips in a fixed order`() {
        val chips = SearchFilterBar.setChips(set) { if (it == "mystery") "Mystery" else null }
        assertEquals(
            listOf(
                SearchFilters.Facet.Genre to "Mystery",
                SearchFilters.Facet.Decade to "1940s",
                SearchFilters.Facet.Network to "CBS",
                SearchFilters.Facet.Script to "Has a script",
            ),
            chips.map { it.facet to it.label },
        )
        assertTrue(SearchFilterBar.setChips(SearchFilters()).isEmpty())
    }

    @Test fun `removing a chip clears that facet alone`() {
        for (facet in SearchFilters.Facet.entries) {
            val out = SearchFilterBar.remove(set, facet)
            val left = SearchFilterBar.setChips(out).map { it.facet }
            assertEquals(SearchFilters.Facet.entries.filter { it != facet }.toSet(), left.toSet())
            assertEquals(3, left.size)
            assertEquals(SeriesSort.Name, out.sort)
        }
    }

    @Test fun `Clear leaves the sort alone`() {
        val out = SearchFilterBar.clear(set)
        assertFalse(out.isSet)
        assertEquals(SeriesSort.Name, out.sort)
    }

    @Test fun `a choice that leaves nothing is not offered`() {
        val out = SearchFilterBar.choices(mapOf("drama" to 1204, "western" to 0, "mystery" to 7), null, { it })
        assertEquals(listOf("drama (1,204)", "mystery (7)"), out.map { it.label })
    }

    @Test fun `the chosen value stays listed even when it now leaves nothing`() {
        val out = SearchFilterBar.choices(mapOf("drama" to 3, "western" to 0), "western", { it })
        assertEquals(listOf("drama (3)", "western (0)"), out.map { it.label })
    }

    @Test fun `a value with no name is dropped and the order is the caller's`() {
        val out = SearchFilterBar.choices(
            mapOf(1950 to 2, 1930 to 9, 1940 to 4), null, SearchFilterBar::decadeLabel,
            compareBy<SearchFilterBar.Choice<Int>> { it.value },
        )
        assertEquals(listOf("1930s (9)", "1940s (4)", "1950s (2)"), out.map { it.label })
        assertTrue(SearchFilterBar.choices(mapOf("odd" to 3), null, { _ -> null }).isEmpty())
    }

    @Test fun `a menu chip shows its value when set and its name when not`() {
        assertEquals("Genre", SearchFilterBar.menuLabel("Genre", null))
        assertEquals("Mystery", SearchFilterBar.menuLabel("Genre", "Mystery"))
        assertEquals("Sort", SearchFilterBar.sortLabel(SeriesSort.Popular))
        assertEquals("A to Z", SearchFilterBar.sortLabel(SeriesSort.Name))
    }

    @Test fun `the empty line says the filters narrowed it`() {
        assertEquals("No matches for “fog”.", SearchFilterBar.emptyLine("fog", SearchFilters()))
        assertEquals("No matches for “fog” with these filters.", SearchFilterBar.emptyLine("fog", SearchFilters(genre = "drama")))
    }

    @Test fun `the counts the bar offers are the counts of the results`() {
        val index = listOf(
            SeriesRow("a", "A", "drama", "1941-01-01", "1941-12-31", 10, networks = listOf("CBS")),
            SeriesRow("b", "B", "western", "1951-01-01", "1951-12-31", 10, networks = listOf("CBS")),
        )
        val byKey = index.associateBy { it.key }
        val results = SearchResults(series = index, episodes = emptyList())
        val counts = SearchNarrowing.counts(results, SearchFilters(network = "CBS"), byKey, emptySet())
        val genres = SearchFilterBar.choices(counts.genres, null, { it })
        for (g in genres) {
            val left = SearchNarrowing.narrow(results, SearchFilters(network = "CBS", genre = g.value), byKey, emptyMap(), emptySet())
            assertEquals(g.count, left.series.size)
        }
    }
}
