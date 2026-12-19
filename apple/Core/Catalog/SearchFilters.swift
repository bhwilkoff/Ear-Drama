import Foundation

/// Search's filters (Decision 092): Browse's Genre, Decade, Network and Has a script, and its Sort. With the field empty
/// they facet every show, as Browse did; with words in it they narrow the results (`SearchNarrowing`).
nonisolated struct SearchFilters: Hashable, Sendable {
    var genre: String?
    var network: String?
    var decade: Int?
    var hasScript = false
    var sort: SeriesSort = .popular

    /// A filter narrows; Sort is an order and never counts as one.
    var isSet: Bool { genre != nil || network != nil || decade != nil || hasScript }

    /// The facet left out when counting that facet's own choices.
    enum Facet: Sendable { case genre, network, decade, script }

    func clearing(_ facet: Facet?) -> SearchFilters {
        var f = self
        switch facet {
        case .genre: f.genre = nil
        case .network: f.network = nil
        case .decade: f.decade = nil
        case .script: f.hasScript = false
        case nil: break
        }
        return f
    }

    /// The address's filter parameters (`?genre=&decade=&network=&script=1&sort=`), the web's names. An unknown sort
    /// or a decade that is not a number is ignored, never guessed.
    init(genre: String? = nil, network: String? = nil, decade: Int? = nil, hasScript: Bool = false,
         sort: SeriesSort = .popular) {
        self.genre = genre
        self.network = network
        self.decade = decade
        self.hasScript = hasScript
        self.sort = sort
    }

    init(queryItems items: [URLQueryItem]) {
        func value(_ name: String) -> String? {
            guard let raw = items.first(where: { $0.name == name })?.value?
                .replacingOccurrences(of: "+", with: " ").trimmingCharacters(in: .whitespaces), !raw.isEmpty else { return nil }
            return raw
        }
        self.init(genre: value("genre"), network: value("network"),
                  decade: value("decade").flatMap { Int($0.hasSuffix("s") ? String($0.dropLast()) : $0) }.map { $0 / 10 * 10 },
                  hasScript: value("script") == "1",
                  sort: value("sort").flatMap(Self.sort(named:)) ?? .popular)
    }

    /// The web's sort names (`popular`, `name`, `episodes`, `first`), and this enum's own.
    static func sort(named raw: String) -> SeriesSort? {
        switch raw.lowercased() {
        case "popular": .popular
        case "name", "az": .name
        case "episodes": .episodes
        case "first", "firstaired", "oldest": .firstAired
        default: nil
        }
    }
}

/// How many results each choice of a facet would leave, counted over the query's matches with the other facets
/// applied (Decision 092), so no offered choice yields nothing.
nonisolated struct SearchFacetCounts: Hashable, Sendable {
    var genres: [String: Int] = [:]
    var networks: [String: Int] = [:]
    var decades: [Int: Int] = [:]
    var script = 0
}

/// A filtered search's results and its facet counts.
nonisolated struct FilteredSearch: Hashable, Sendable {
    var results = SearchResults()
    var counts = SearchFacetCounts()
}

/// The one predicate Search's filters apply to search results (Decision 092): Series by the series' genre, network,
/// decade (its run overlaps it, as Browse) and script; episodes by their series' genre, network and script and by
/// their own air date's decade. People are never narrowed: the screen hides them while a filter is set.
nonisolated enum SearchNarrowing {
    static func seriesMatches(_ s: SeriesRow, _ f: SearchFilters, scripted: Set<String>) -> Bool {
        if let genre = f.genre, s.genre != genre { return false }
        if let network = f.network, !s.networks.contains(network) { return false }
        if let decade = f.decade, !runs(s, through: decade) { return false }
        if f.hasScript, !scripted.contains(s.key) { return false }
        return true
    }

    static func episodeMatches(_ e: EpisodeRow, series: SeriesRow?, _ f: SearchFilters, scripted: Set<String>) -> Bool {
        if f.genre != nil || f.network != nil {
            guard let series else { return false }
            if let genre = f.genre, series.genre != genre { return false }
            if let network = f.network, !series.networks.contains(network) { return false }
        }
        if f.hasScript, !scripted.contains(e.seriesKey) { return false }
        if let decade = f.decade, decadeOf(e.airDate) != decade { return false }
        return true
    }

    /// Browse's decade rule: the run's first date is before the decade's end and its last after its start.
    static func runs(_ s: SeriesRow, through decade: Int) -> Bool {
        guard let first = s.firstDate, let last = s.lastDate else { return false }
        return first <= "\(decade + 9)-12-31" && last >= "\(decade)-01-01"
    }

    static func decadeOf(_ date: String?) -> Int? {
        guard let date, date.count >= 4, let year = Int(date.prefix(4)) else { return nil }
        return year / 10 * 10
    }

    /// The decades a run touches (for counting).
    static func decades(of s: SeriesRow) -> [Int] {
        guard let first = decadeOf(s.firstDate), let last = decadeOf(s.lastDate), first <= last else { return [] }
        return Array(stride(from: first, through: last, by: 10))
    }

    /// The results the filters leave, Series in `order` (the catalog's order for the Sort, `seriesBrowse(sort:)`), each
    /// section cut to its limit after narrowing so a filter never empties a section the limit would have filled.
    static func narrow(_ r: SearchResults, _ f: SearchFilters, seriesByKey: [String: SeriesRow], order: [String: Int],
                       scripted: Set<String>, seriesLimit: Int = 20, episodeLimit: Int = 100,
                       transcriptLimit: Int = 50) -> SearchResults {
        let keep = { (e: EpisodeRow) in episodeMatches(e, series: seriesByKey[e.seriesKey], f, scripted: scripted) }
        let series = r.series.filter { seriesMatches($0, f, scripted: scripted) }
            .sorted { (order[$0.key] ?? .max, $0.key) < (order[$1.key] ?? .max, $1.key) }
        var out = SearchResults()
        out.series = Array(series.prefix(seriesLimit))
        out.episodes = Array(r.episodes.filter(keep).prefix(episodeLimit))
        out.people = r.people
        out.aired = r.aired.map { AiredResults(prefix: $0.prefix, episodes: Array($0.episodes.filter(keep).prefix(episodeLimit))) }
        out.transcript = Array(r.transcript.filter(keep).prefix(transcriptLimit))
        return out
    }

    /// Browse's counts with the field empty: each facet counted over the series the other facets leave, so a choice
    /// that would land on nothing is never offered.
    static func browseCounts(_ all: [SeriesRow], _ f: SearchFilters, scripted: Set<String>) -> SearchFacetCounts {
        var counts = SearchFacetCounts()
        func each(_ facet: SearchFilters.Facet, _ add: (SeriesRow) -> Void) {
            let g = f.clearing(facet)
            for s in all where seriesMatches(s, g, scripted: scripted) { add(s) }
        }
        each(.genre) { if let genre = $0.genre { counts.genres[genre, default: 0] += 1 } }
        each(.network) { for n in $0.networks { counts.networks[n, default: 0] += 1 } }
        each(.decade) { for d in decades(of: $0) { counts.decades[d, default: 0] += 1 } }
        each(.script) { if scripted.contains($0.key) { counts.script += 1 } }
        return counts
    }

    /// Each facet's choices counted over every result the other facets leave (series and episodes, each once).
    static func counts(_ r: SearchResults, _ f: SearchFilters, seriesByKey: [String: SeriesRow],
                       scripted: Set<String>) -> SearchFacetCounts {
        var episodes: [String: EpisodeRow] = [:]
        for e in r.episodes + (r.aired?.episodes ?? []) + r.transcript where episodes[e.id] == nil { episodes[e.id] = e }
        let allEpisodes = Array(episodes.values)
        var counts = SearchFacetCounts()

        func each(_ facet: SearchFilters.Facet, _ add: (_ series: SeriesRow?, _ episode: EpisodeRow?) -> Void) {
            let g = f.clearing(facet)
            for s in r.series where seriesMatches(s, g, scripted: scripted) { add(s, nil) }
            for e in allEpisodes where episodeMatches(e, series: seriesByKey[e.seriesKey], g, scripted: scripted) {
                add(seriesByKey[e.seriesKey], e)
            }
        }
        each(.genre) { s, _ in if let genre = s?.genre { counts.genres[genre, default: 0] += 1 } }
        each(.network) { s, _ in for n in s?.networks ?? [] { counts.networks[n, default: 0] += 1 } }
        each(.decade) { s, e in
            if let e {
                if let d = decadeOf(e.airDate) { counts.decades[d, default: 0] += 1 }
            } else if let s {
                for d in decades(of: s) { counts.decades[d, default: 0] += 1 }
            }
        }
        each(.script) { s, e in
            if scripted.contains(e?.seriesKey ?? s?.key ?? "") { counts.script += 1 }
        }
        return counts
    }
}

extension SearchNarrowing {
    /// Word-prefix, as every search here (§3.4): each typed word begins a word of the name. An empty query keeps all.
    static func nameMatches(_ name: String, _ query: String) -> Bool {
        let want = words(query)
        guard !want.isEmpty else { return true }
        let have = words(name)
        return want.allSatisfy { w in have.contains { $0.hasPrefix(w) } }
    }

    private static func words(_ text: String) -> [String] {
        text.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil)
            .split { !$0.isLetter && !$0.isNumber }.map(String.init)
    }
}
