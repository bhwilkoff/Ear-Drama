import Foundation
import Testing

/// Decision 092: Search's filters narrow the search results (Series by the series' genre, network, decade and script;
/// episodes by their series' genre, network and script and their own air date's decade), Sort orders the Series, and
/// each facet's counts are over the query's matches with the other facets applied.
/// Broken controls, 2026-11-28, each seen to fail before the rule was kept:
///   episodeMatches testing the series' run for the decade instead of the episode's own air date: the decade tests fail.
///   counts applying a facet's own filter to its choices: the counts test fails (comedy reads 0 under genre mystery).
struct SearchFiltersTests {
    private func series(_ key: String, genre: String?, first: String?, last: String?, networks: [String] = []) -> SeriesRow {
        SeriesRow(key: key, name: key, genre: genre, firstDate: first, lastDate: last, networks: networks, episodeCount: 10)
    }

    private func episode(_ id: String, _ key: String, _ date: String?) -> EpisodeRow {
        EpisodeRow(id: id, seriesKey: key, seriesName: key, airDate: date, season: nil, number: nil, title: id,
                   lengthSeconds: nil, rights: "unclaimed", rightsBasis: nil, network: nil)
    }

    private var index: [String: SeriesRow] {
        let rows = [series("suspense", genre: "mystery", first: "1942-06-17", last: "1962-09-30", networks: ["CBS"]),
                    series("fibber", genre: "comedy", first: "1935-04-16", last: "1959-03-23", networks: ["NBC", "NBC Blue"]),
                    series("bare", genre: nil, first: nil, last: nil)]
        return Dictionary(uniqueKeysWithValues: rows.map { ($0.key, $0) })
    }

    private var results: SearchResults {
        SearchResults(series: [index["suspense"]!, index["fibber"]!, index["bare"]!],
                      episodes: [episode("s1", "suspense", "1943-05-25"), episode("s2", "suspense", "1958-01-05"),
                                 episode("f1", "fibber", "1941-01-07"), episode("b1", "bare", nil)],
                      people: [PersonRow(person: Person(id: "p", name: "P", birth: nil, death: nil), episodes: 3)],
                      transcript: [episode("f2", "fibber", "1952-02-02")])
    }

    @Test func aGenreNarrowsSeriesAndTheirEpisodes() {
        let out = SearchNarrowing.narrow(results, SearchFilters(genre: "mystery"), seriesByKey: index, order: [:], scripted: [])
        #expect(out.series.map(\.key) == ["suspense"])
        #expect(out.episodes.map(\.id) == ["s1", "s2"])
        #expect(out.transcript.isEmpty)
        #expect(out.people.count == 1, "people are the screen's to hide, never narrowed here")
    }

    @Test func aNetworkMatchesAnyOfTheSeriesNetworks() {
        let out = SearchNarrowing.narrow(results, SearchFilters(network: "NBC Blue"), seriesByKey: index, order: [:], scripted: [])
        #expect(out.series.map(\.key) == ["fibber"])
        #expect(out.episodes.map(\.id) == ["f1"])
        #expect(out.transcript.map(\.id) == ["f2"])
    }

    /// A series runs through a decade (Browse's rule); an episode is in the decade it aired.
    @Test func aDecadeTakesTheSeriesRunAndTheEpisodesOwnDate() {
        let out = SearchNarrowing.narrow(results, SearchFilters(decade: 1950), seriesByKey: index, order: [:], scripted: [])
        #expect(out.series.map(\.key) == ["fibber", "suspense"])
        #expect(out.episodes.map(\.id) == ["s2"], "s1 aired in 1943 though its series ran into the fifties")
        #expect(out.transcript.map(\.id) == ["f2"])
        let forties = SearchNarrowing.narrow(results, SearchFilters(decade: 1940), seriesByKey: index, order: [:], scripted: [])
        #expect(forties.episodes.map(\.id) == ["s1", "f1"])
    }

    @Test func hasAScriptKeepsTheScriptedSeriesAndTheirEpisodes() {
        let out = SearchNarrowing.narrow(results, SearchFilters(hasScript: true), seriesByKey: index, order: [:],
                                         scripted: ["fibber"])
        #expect(out.series.map(\.key) == ["fibber"])
        #expect(out.episodes.map(\.id) == ["f1"])
    }

    @Test func sortOrdersTheSeriesAndLimitsCutAfterNarrowing() {
        let order = ["bare": 0, "fibber": 1, "suspense": 2]
        let out = SearchNarrowing.narrow(results, SearchFilters(), seriesByKey: index, order: order, scripted: [])
        #expect(out.series.map(\.key) == ["bare", "fibber", "suspense"])
        #expect(out.episodes.count == 4)
        let cut = SearchNarrowing.narrow(results, SearchFilters(genre: "mystery"), seriesByKey: index, order: [:],
                                         scripted: [], episodeLimit: 1)
        #expect(cut.episodes.map(\.id) == ["s1"])
    }

    /// Each facet counts over what the other facets leave, so a chosen genre still offers the others.
    @Test func countsLeaveOutTheFacetsOwnChoice() {
        let f = SearchFilters(genre: "mystery")
        let counts = SearchNarrowing.counts(results, f, seriesByKey: index, scripted: ["fibber"])
        #expect(counts.genres == ["mystery": 3, "comedy": 3])
        #expect(counts.decades == [1940: 2, 1950: 2, 1960: 1])
        #expect(counts.networks == ["CBS": 3])
        #expect(counts.script == 0)
        let none = SearchNarrowing.counts(results, SearchFilters(), seriesByKey: index, scripted: ["fibber"])
        #expect(none.script == 3)
        #expect(none.networks == ["CBS": 3, "NBC": 3, "NBC Blue": 3])
    }

    @Test func filtersAreSetOnlyByANarrowingChoice() {
        #expect(!SearchFilters(sort: .name).isSet)
        #expect(SearchFilters(hasScript: true).isSet)
        #expect(SearchFilters(decade: 1940).clearing(.decade) == SearchFilters())
    }

    @Test func voicesAndEarDramasNarrowByWordPrefix() {
        #expect(SearchNarrowing.nameMatches("Agnes Moorehead", "moor"))
        #expect(SearchNarrowing.nameMatches("Agnes Moorehead", ""))
        #expect(!SearchNarrowing.nameMatches("Agnes Moorehead", "head"), "control: a substring is not a prefix")
        #expect(SearchNarrowing.nameMatches("Orsón Welles", "orson w"))
    }

    /// The database end: the query's matches read wide, narrowed and counted by the same predicate.
    @Test func theCatalogsFilteredSearch() throws {
        let db = try Fixture.open()
        let plain = db.search("sorr", filters: SearchFilters(), scripted: [])
        #expect(plain.results.series.map(\.key) == ["mrsorrowful"])
        #expect(Set(plain.results.episodes.map(\.id)) == ["suspense|1943-05-25", "mrsorrowful|1950-05-25"])
        #expect(plain.counts.genres == ["mystery": 1, "comedy": 2])
        #expect(plain.counts.decades == [1940: 1, 1950: 2])

        let mystery = db.search("sorr", filters: SearchFilters(genre: "mystery"), scripted: [])
        #expect(mystery.results.series.isEmpty)
        #expect(mystery.results.episodes.map(\.id) == ["suspense|1943-05-25"])
        #expect(mystery.counts.genres == ["mystery": 1, "comedy": 2])
        #expect(mystery.counts.decades == [1940: 1])

        let fifties = db.search("sorr", filters: SearchFilters(decade: 1950), scripted: [])
        #expect(fifties.results.episodes.map(\.id) == ["mrsorrowful|1950-05-25"])
        #expect(fifties.results.series.map(\.key) == ["mrsorrowful"])
    }
}
