import Foundation
import Testing

/// Home's Resume row over the cases every stack runs (catalog/tests/golden/home_started.json, Decision 105).
struct HomeStartedTests {
    private struct Golden: Decodable {
        struct Item: Decodable { let id: String; let show: String; let position: Double; let length: Double; let finished: Bool }
        struct Case: Decodable { let name: String; let started: [Item]; let width: Double; let tv: Bool; let cards: [String] }
        let cases: [Case]
    }

    private func golden() throws -> Golden {
        var dir = URL(fileURLWithPath: #filePath).resolvingSymlinksInPath().deletingLastPathComponent()
        while !FileManager.default.fileExists(atPath: dir.appendingPathComponent("catalog/plays").path) { dir = dir.deletingLastPathComponent() }
        return try JSONDecoder().decode(Golden.self, from: Data(contentsOf: dir.appendingPathComponent("catalog/tests/golden/home_started.json")))
    }

    // EXPECTS: docs/WEB-DESIGN.md "It never wraps, scrolls, or grows."
    // MEASURES (design): Resume holds one episode on a phone and two on a wide screen or TV, from two shows
    // IF RED (2): hold the merge; a long list of old listening comes back above the shelves
    // SEEN RED: apple/Core/Player/HomeStarted.swift: `tv || width >= twoFrom ? 2 : 1` -> `3`
    @Test func theGoldenCases() throws {
        let g = try golden()
        #expect(g.cases.count > 8)
        for c in g.cases {
            let rows = c.started.map { EpisodeRow(id: $0.id, seriesKey: $0.show, seriesName: $0.show, airDate: nil, season: nil, number: nil, title: nil,
                                                    lengthSeconds: $0.length, rights: "", rightsBasis: nil, network: nil) }
            let entries = Dictionary(uniqueKeysWithValues: c.started.map {
                ($0.id, ListeningHistory.Entry(position: $0.position, duration: $0.length, updatedAt: .distantPast, finished: $0.finished))
            })
            let got = HomeStarted.row(rows, width: c.width, tv: c.tv) { entries[$0] }
            #expect(got.map(\.episode.id) == c.cards, "\(c.name)")
        }
    }
}

/// A show page's Play (F16).
struct ShowPlayTargetTests {
    private func row(_ id: String, _ date: String?) -> EpisodeRow {
        EpisodeRow(id: id, seriesKey: "s", seriesName: "S", airDate: date, season: nil, number: nil, title: nil,
                   lengthSeconds: nil, rights: "", rightsBasis: nil, network: nil)
    }

    // MEASURES (feature): the show page's Play goes to the half-heard episode, else the next one, else the first aired
    // IF RED (2): hold the merge; a person pressing Play would start somewhere they did not expect
    // SEEN RED: apple/Core/Player/HomeStarted.swift: `at + 1]` -> `at]`
    @Test func resumeThenNextThenFirst() {
        let all = [row("undated", nil), row("b", "1945-02-01"), row("a", "1944-01-01")]
        #expect(ShowPlayTarget.pick(all, playedIDs: [], resume: { _ in false })?.episode.id == "a")
        #expect(ShowPlayTarget.pick(all, playedIDs: ["a"], resume: { _ in false })?.episode.id == "b")
        #expect(ShowPlayTarget.pick(all, playedIDs: ["a", "b"], resume: { $0.id == "b" })?.episode.id == "b")
        #expect(ShowPlayTarget.pick(all, playedIDs: ["a", "b"], resume: { $0.id == "b" })?.kind == .resume)
    }
}
