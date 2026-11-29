package com.example.appname.data

/**
 * Search's filters (Decision 092): Browse's Genre, Decade, Network and Has a script, and its Sort. With the field empty
 * they facet every show, as Browse did; with words in it they narrow the results ([SearchNarrowing]).
 */
data class SearchFilters(
    val genre: String? = null,
    val network: String? = null,
    val decade: Int? = null,
    val hasScript: Boolean = false,
    val sort: SeriesSort = SeriesSort.Popular,
) {
    /** A filter narrows; Sort is an order and never counts as one. */
    val isSet: Boolean get() = genre != null || network != null || decade != null || hasScript

    /** The facet left out when counting that facet's own choices. */
    enum class Facet { Genre, Network, Decade, Script }

    fun clearing(facet: Facet?): SearchFilters = when (facet) {
        Facet.Genre -> copy(genre = null)
        Facet.Network -> copy(network = null)
        Facet.Decade -> copy(decade = null)
        Facet.Script -> copy(hasScript = false)
        null -> this
    }

    companion object {
        /**
         * The address's filter parameters (`?genre=&decade=&network=&script=1&sort=`), the web's names. An unknown sort
         * or a decade that is not a number is ignored, never guessed.
         */
        fun fromParams(param: (String) -> String?): SearchFilters {
            fun value(name: String) = param(name)?.trim()?.takeIf { it.isNotEmpty() }
            return SearchFilters(
                genre = value("genre"),
                network = value("network"),
                decade = value("decade")?.removeSuffix("s")?.toIntOrNull()?.let { it / 10 * 10 },
                hasScript = value("script") == "1",
                sort = value("sort")?.let(::sortNamed) ?: SeriesSort.Popular,
            )
        }

        /** The web's sort names (`popular`, `name`, `episodes`, `first`), and this enum's own. */
        fun sortNamed(raw: String): SeriesSort? = when (raw.lowercase()) {
            "popular" -> SeriesSort.Popular
            "name", "az" -> SeriesSort.Name
            "episodes" -> SeriesSort.Episodes
            "first", "firstaired", "oldest" -> SeriesSort.FirstAired
            else -> null
        }
    }
}

/**
 * How many results each choice of a facet would leave, counted over the query's matches with the other facets
 * applied (Decision 092), so no offered choice yields nothing.
 */
data class SearchFacetCounts(
    val genres: Map<String, Int> = emptyMap(),
    val networks: Map<String, Int> = emptyMap(),
    val decades: Map<Int, Int> = emptyMap(),
    val script: Int = 0,
)

/** A filtered search's results and its facet counts. */
data class FilteredSearch(val results: SearchResults, val counts: SearchFacetCounts)

/**
 * The one predicate Search's filters apply to search results (Decision 092): Series by the series' genre, network,
 * decade (its run overlaps it, as Browse) and script; episodes by their series' genre, network and script and by
 * their own air date's decade. People are never narrowed: the screen hides them while a filter is set.
 */
object SearchNarrowing {
    fun seriesMatches(s: SeriesRow, f: SearchFilters, scripted: Set<String>): Boolean {
        if (f.genre != null && s.genre != f.genre) return false
        if (f.network != null && f.network !in s.networks) return false
        if (f.decade != null && !runs(s, f.decade)) return false
        if (f.hasScript && s.key !in scripted) return false
        return true
    }

    fun episodeMatches(e: EpisodeRow, series: SeriesRow?, f: SearchFilters, scripted: Set<String>): Boolean {
        if (f.genre != null || f.network != null) {
            if (series == null) return false
            if (f.genre != null && series.genre != f.genre) return false
            if (f.network != null && f.network !in series.networks) return false
        }
        if (f.hasScript && e.seriesKey !in scripted) return false
        if (f.decade != null && decadeOf(e.airDate) != f.decade) return false
        return true
    }

    /** Browse's decade rule: the run's first date is before the decade's end and its last after its start. */
    fun runs(s: SeriesRow, decade: Int): Boolean {
        val first = s.firstDate ?: return false
        val last = s.lastDate ?: first
        return first <= "${decade + 9}-12-31" && last >= "$decade-01-01"
    }

    fun decadeOf(date: String?): Int? {
        if (date == null || date.length < 4) return null
        return date.substring(0, 4).toIntOrNull()?.let { it / 10 * 10 }
    }

    /** The decades a run touches (for counting). */
    fun decades(s: SeriesRow): List<Int> {
        val first = decadeOf(s.firstDate) ?: return emptyList()
        val last = decadeOf(s.lastDate ?: s.firstDate) ?: return emptyList()
        return if (first <= last) (first..last step 10).toList() else emptyList()
    }

    /**
     * The results the filters leave, Series in `order` (the catalog's order for the Sort), each section cut to its
     * limit after narrowing so a filter never empties a section the limit would have filled.
     */
    fun narrow(
        r: SearchResults,
        f: SearchFilters,
        seriesByKey: Map<String, SeriesRow>,
        order: Map<String, Int>,
        scripted: Set<String>,
        seriesLimit: Int = 20,
        episodeLimit: Int = 100,
        transcriptLimit: Int = 50,
    ): SearchResults {
        val keep = { e: EpisodeRow -> episodeMatches(e, seriesByKey[e.seriesKey], f, scripted) }
        val series = r.series.filter { seriesMatches(it, f, scripted) }
            .sortedWith(compareBy({ order[it.key] ?: Int.MAX_VALUE }, { it.key }))
        return SearchResults(
            series = series.take(seriesLimit),
            episodes = r.episodes.filter(keep).take(episodeLimit),
            people = r.people,
            aired = r.aired?.let { AiredResults(it.prefix, it.episodes.filter(keep).take(episodeLimit)) },
            transcript = r.transcript.filter(keep).take(transcriptLimit),
        )
    }

    /** Each facet's choices counted over every result the other facets leave (series and episodes, each once). */
    fun counts(r: SearchResults, f: SearchFilters, seriesByKey: Map<String, SeriesRow>, scripted: Set<String>): SearchFacetCounts {
        val episodes = LinkedHashMap<String, EpisodeRow>()
        for (e in r.episodes + (r.aired?.episodes ?: emptyList()) + r.transcript) episodes.putIfAbsent(e.id, e)
        val genres = HashMap<String, Int>()
        val networks = HashMap<String, Int>()
        val decades = HashMap<Int, Int>()
        var script = 0

        fun each(facet: SearchFilters.Facet, add: (series: SeriesRow?, episode: EpisodeRow?) -> Unit) {
            val g = f.clearing(facet)
            for (s in r.series) if (seriesMatches(s, g, scripted)) add(s, null)
            for (e in episodes.values) {
                val s = seriesByKey[e.seriesKey]
                if (episodeMatches(e, s, g, scripted)) add(s, e)
            }
        }
        each(SearchFilters.Facet.Genre) { s, _ -> s?.genre?.let { genres.merge(it, 1, Int::plus) } }
        each(SearchFilters.Facet.Network) { s, _ -> for (n in s?.networks.orEmpty()) networks.merge(n, 1, Int::plus) }
        each(SearchFilters.Facet.Decade) { s, e ->
            if (e != null) decadeOf(e.airDate)?.let { decades.merge(it, 1, Int::plus) }
            else if (s != null) for (d in decades(s)) decades.merge(d, 1, Int::plus)
        }
        each(SearchFilters.Facet.Script) { s, e -> if ((e?.seriesKey ?: s?.key.orEmpty()) in scripted) script += 1 }
        return SearchFacetCounts(genres, networks, decades, script)
    }

    /** Word-prefix, as every search here (§3.4): each typed word begins a word of the name. An empty query keeps all. */
    fun nameMatches(name: String, query: String): Boolean {
        val want = CatalogDatabase.nameWords(query)
        if (want.isEmpty()) return true
        val have = CatalogDatabase.nameWords(name)
        return want.all { w -> have.any { it.startsWith(w) } }
    }
}
