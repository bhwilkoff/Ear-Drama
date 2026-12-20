package com.example.appname.data

import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/**
 * Decision 092: Search's filters narrow the search results (Series by the series' genre, network, decade and script;
 * episodes by their series' genre, network and script and their own air date's decade), Sort orders the Series, and each
 * facet's counts are over the query's matches with the other facets applied. Mirrors apple SearchFiltersTests.
 * Mutations, each seen to fail before the rule was kept (2026-11-28):
 *   episodeMatches testing the series' run for the decade instead of the episode's own air date: the decade tests fail.
 *   counts applying a facet's own filter to its choices: the counts test fails.
 */
class SearchFiltersTest {
    @get:Rule val tmp = TemporaryFolder()

    private fun series(key: String, genre: String?, first: String?, last: String?, networks: List<String> = emptyList()) =
        SeriesRow(key = key, name = key, genre = genre, firstDate = first, lastDate = last, episodes = 10, networks = networks)

    private fun episode(id: String, key: String, date: String?) =
        EpisodeRow(id = id, seriesKey = key, seriesName = key, airDate = date, season = null, num = null, title = id, lengthSeconds = null)

    private val index: Map<String, SeriesRow> = listOf(
        series("suspense", "mystery", "1942-06-17", "1962-09-30", listOf("CBS")),
        series("fibber", "comedy", "1935-04-16", "1959-03-23", listOf("NBC", "NBC Blue")),
        series("bare", null, null, null),
    ).associateBy { it.key }

    private val results = SearchResults(
        series = listOf(index["suspense"]!!, index["fibber"]!!, index["bare"]!!),
        episodes = listOf(
            episode("s1", "suspense", "1943-05-25"), episode("s2", "suspense", "1958-01-05"),
            episode("f1", "fibber", "1941-01-07"), episode("b1", "bare", null),
        ),
        people = listOf(PersonRow(Person("p", "P", null, null), 3)),
        transcript = listOf(episode("f2", "fibber", "1952-02-02")),
    )

    private fun narrow(f: SearchFilters, scripted: Set<String> = emptySet(), order: Map<String, Int> = emptyMap(), episodeLimit: Int = 100) =
        SearchNarrowing.narrow(results, f, index, order, scripted, episodeLimit = episodeLimit)

    @Test fun `a genre narrows series and their episodes`() {
        val out = narrow(SearchFilters(genre = "mystery"))
        assertEquals(listOf("suspense"), out.series.map { it.key })
        assertEquals(listOf("s1", "s2"), out.episodes.map { it.id })
        assertTrue(out.transcript.isEmpty())
        assertEquals("people are the screen's to hide, never narrowed here", 1, out.people.size)
    }

    @Test fun `a network matches any of the series networks`() {
        val out = narrow(SearchFilters(network = "NBC Blue"))
        assertEquals(listOf("fibber"), out.series.map { it.key })
        assertEquals(listOf("f1"), out.episodes.map { it.id })
        assertEquals(listOf("f2"), out.transcript.map { it.id })
    }

    @Test fun `a decade takes the series run and the episodes own date`() {
        val out = narrow(SearchFilters(decade = 1950))
        assertEquals(listOf("fibber", "suspense"), out.series.map { it.key }.sorted())
        assertEquals("s1 aired in 1943 though its series ran into the fifties", listOf("s2"), out.episodes.map { it.id })
        assertEquals(listOf("f2"), out.transcript.map { it.id })
        assertEquals(listOf("s1", "f1"), narrow(SearchFilters(decade = 1940)).episodes.map { it.id }.sortedBy { if (it == "s1") 0 else 1 })
    }

    @Test fun `has a script keeps the scripted series and their episodes`() {
        val out = narrow(SearchFilters(hasScript = true), scripted = setOf("fibber"))
        assertEquals(listOf("fibber"), out.series.map { it.key })
        assertEquals(listOf("f1"), out.episodes.map { it.id })
    }

    @Test fun `sort orders the series and limits cut after narrowing`() {
        val order = mapOf("bare" to 0, "fibber" to 1, "suspense" to 2)
        val out = narrow(SearchFilters(), order = order)
        assertEquals(listOf("bare", "fibber", "suspense"), out.series.map { it.key })
        assertEquals(4, out.episodes.size)
        assertEquals(listOf("s1"), narrow(SearchFilters(genre = "mystery"), episodeLimit = 1).episodes.map { it.id })
    }

    @Test fun `counts leave out the facets own choice`() {
        val counts = SearchNarrowing.counts(results, SearchFilters(genre = "mystery"), index, setOf("fibber"))
        assertEquals(mapOf("mystery" to 3, "comedy" to 3), counts.genres)
        assertEquals(mapOf(1940 to 2, 1950 to 2, 1960 to 1), counts.decades)
        assertEquals(mapOf("CBS" to 3), counts.networks)
        assertEquals(0, counts.script)
        val none = SearchNarrowing.counts(results, SearchFilters(), index, setOf("fibber"))
        assertEquals(3, none.script)
        assertEquals(mapOf("CBS" to 3, "NBC" to 3, "NBC Blue" to 3), none.networks)
    }

    @Test fun `filters are set only by a narrowing choice`() {
        assertFalse(SearchFilters(sort = SeriesSort.Name).isSet)
        assertTrue(SearchFilters(hasScript = true).isSet)
        assertEquals(SearchFilters(), SearchFilters(decade = 1940).clearing(SearchFilters.Facet.Decade))
    }

    @Test fun `voices and ear dramas narrow by word prefix`() {
        assertTrue(SearchNarrowing.nameMatches("Agnes Moorehead", "moor"))
        assertTrue(SearchNarrowing.nameMatches("Agnes Moorehead", ""))
        assertFalse("control: a substring is not a prefix", SearchNarrowing.nameMatches("Agnes Moorehead", "head"))
        assertTrue(SearchNarrowing.nameMatches("Orsón Welles", "orson w"))
    }

    @Test fun `the address names the filters and ignores what it cannot read`() {
        val f = SearchFilters.fromParams {
            mapOf("genre" to "western", "decade" to "1950s", "network" to "CBS", "script" to "1", "sort" to "episodes")[it]
        }
        assertEquals(SearchFilters("western", "CBS", 1950, true, SeriesSort.Episodes), f)
        assertEquals(SearchFilters(), SearchFilters.fromParams { mapOf("decade" to "soon", "sort" to "loudest", "script" to "0")[it] })
        assertEquals(1950, SearchFilters.fromParams { mapOf("decade" to "1957")[it] }.decade)
    }

    /** The database end: the query's matches read wide, narrowed and counted by the same predicate. */
    @Test fun `the catalogs filtered search`() = runBlocking {
        val db = CatalogDatabase.open(CatalogFixture.build(tmp.root).path) ?: error("fixture did not open")
        try {
            val plain = db.searchFiltered("sorry", SearchFilters(), emptySet())
            assertEquals(listOf("sus|1943-05-25"), plain.results.episodes.map { it.id })
            val mystery = db.searchFiltered("sorry", SearchFilters(genre = "mystery"), emptySet())
            assertEquals(listOf("sus|1943-05-25"), mystery.results.episodes.map { it.id })
            val comedy = db.searchFiltered("sorry", SearchFilters(genre = "comedy"), emptySet())
            assertTrue(comedy.results.episodes.isEmpty())
            assertEquals(mapOf("mystery" to 1), comedy.counts.genres)
            val fifties = db.searchFiltered("sorry", SearchFilters(decade = 1950), emptySet())
            assertTrue(fifties.results.episodes.isEmpty())
            assertEquals(mapOf(1940 to 1), fifties.counts.decades)
            val scripted = db.searchFiltered("sorry", SearchFilters(hasScript = true), setOf("suspense"))
            assertEquals(listOf("sus|1943-05-25"), scripted.results.episodes.map { it.id })
            assertTrue("control: no script held", db.searchFiltered("sorry", SearchFilters(hasScript = true), setOf("commandperformance")).results.episodes.isEmpty())
            assertTrue("control: no scripts at all", db.searchFiltered("sorry", SearchFilters(hasScript = true), emptySet()).results.episodes.isEmpty())
            assertEquals(listOf("sus|1943-05-25"), db.searchFiltered("sorry", SearchFilters(network = "CBS"), emptySet()).results.episodes.map { it.id })
            assertTrue("control: another network", db.searchFiltered("sorry", SearchFilters(network = "NBC"), emptySet()).results.episodes.isEmpty())
            val forties = db.searchFiltered("sorry", SearchFilters(decade = 1940), emptySet())
            assertEquals(listOf("sus|1943-05-25"), forties.results.episodes.map { it.id })
        } finally {
            db.close()
        }
    }
}
