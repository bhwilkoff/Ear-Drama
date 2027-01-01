import Foundation
import Testing

/// Search's one Filters control (December 2026 audit, apple-listen redesign 3): every facet counted, only choices that
/// leave results, the set values as chips, Clear that keeps the order, the web's words.
/// Seen to fail: `sections` offering a choice with a zero count (the zero-count test); `choose` on a set choice
/// setting it again instead of clearing it (the toggle test).
struct FilterPanelTests {
    private let counts = SearchFacetCounts(genres: ["comedy": 12, "western": 0, "mystery": 3],
                                           networks: ["CBS": 5], decades: [1940: 7, 1950: 0], script: 2)

    private func sections(_ f: SearchFilters = SearchFilters(), counts: SearchFacetCounts? = nil) -> [FilterSection] {
        FilterPanel.sections(f, genres: ["comedy", "western", "mystery"], decades: [1940, 1950], networks: ["CBS", "NBC"],
                             counts: counts ?? self.counts)
    }

    private func choices(_ facet: FilterFacet, _ f: SearchFilters = SearchFilters()) -> [FilterChoice] {
        sections(f).first { $0.facet == facet }?.choices ?? []
    }

    @Test func onlyChoicesThatLeaveResultsAreOffered() {
        #expect(choices(.genre).map(\.id) == ["comedy", "mystery"])
        #expect(choices(.decade).map(\.id) == ["1940"])
        #expect(choices(.network).map(\.id) == ["CBS"])
    }

    @Test func everyChoiceCarriesItsCount() {
        #expect(choices(.genre).map(\.label) == ["Comedy (12)", "Mystery (3)"])
        #expect(choices(.decade).map(\.label) == ["1940s (7)"])
    }

    @Test func aSetChoiceStaysEvenAtZero() {
        let f = SearchFilters(genre: "western")
        let genre = choices(.genre, f)
        #expect(genre.map(\.id) == ["comedy", "western", "mystery"])
        #expect(genre.first { $0.id == "western" }?.selected == true)
    }

    @Test func browsingBeforeCountsAreInShowsEveryChoiceUncounted() {
        let s = FilterPanel.sections(SearchFilters(), genres: ["comedy"], decades: [1940], networks: [], counts: nil)
        #expect(s.first { $0.facet == .genre }?.choices.first?.count == nil)
        #expect(s.contains { $0.facet == .script })
    }

    @Test func scriptLeavesWhenNoneAndNotSet_andTheTVNeverOffersIt() {
        var none = counts
        none.script = 0
        #expect(!sections(counts: none).contains { $0.facet == .script })
        #expect(sections(SearchFilters(hasScript: true), counts: none).contains { $0.facet == .script })
        let tv = FilterPanel.sections(SearchFilters(), genres: [], decades: [], networks: [], counts: counts, scriptOffered: false)
        #expect(!tv.contains { $0.facet == .script })
        #expect(tv.last?.facet == .sort)
    }

    @Test func sortOffersEveryOrderAndMarksTheCurrent() {
        let sort = choices(.sort, SearchFilters(sort: .name))
        #expect(sort.map(\.name) == ["Most downloaded", "A to Z", "Most episodes", "Oldest first"])
        #expect(sort.filter(\.selected).map(\.name) == ["A to Z"])
        #expect(sort.allSatisfy { $0.count == nil })
    }

    @Test func pressingASetChoiceClearsIt() {
        var f = FilterPanel.choose("comedy", in: .genre, SearchFilters())
        #expect(f.genre == "comedy")
        f = FilterPanel.choose("comedy", in: .genre, f)
        #expect(f.genre == nil)
        f = FilterPanel.choose("1940", in: .decade, f)
        #expect(f.decade == 1940)
        f = FilterPanel.choose("script", in: .script, f)
        #expect(f.hasScript)
        f = FilterPanel.choose("name", in: .sort, f)
        #expect(f.sort == .name)
        f = FilterPanel.choose("name", in: .sort, f)
        #expect(f.sort == .name, "a sort is chosen, never cleared by a second press")
    }

    @Test func chipsAreTheSetValuesAndRemoveOneEach() {
        let f = SearchFilters(genre: "scifi", network: "CBS", decade: 1950, hasScript: true, sort: .name)
        #expect(FilterPanel.chips(f).map(\.name) == ["Science fiction", "1950s", "CBS", "Has a script"])
        let one = FilterPanel.removing(.decade, f)
        #expect(one.decade == nil && one.genre == "scifi" && one.network == "CBS" && one.hasScript && one.sort == .name)
    }

    @Test func clearKeepsTheOrder() {
        let f = FilterPanel.cleared(SearchFilters(genre: "comedy", decade: 1940, hasScript: true, sort: .episodes))
        #expect(!f.isSet)
        #expect(f.sort == .episodes)
    }

    @Test func theControlCountsWhatIsInUseAndSaysWhyAnEmptyResultIsEmpty() {
        #expect(FilterPanel.buttonTitle(SearchFilters()) == "Filters")
        #expect(FilterPanel.buttonTitle(SearchFilters(genre: "comedy", sort: .name)) == "Filters \u{00B7} 2")
        #expect(FilterPanel.emptyText(query: "") == "Nothing matches these filters.")
        #expect(FilterPanel.emptyText(query: " night ") == "No matches for \u{201C}night\u{201D} with these filters.")
    }
}
