// The night a broadcast aired (bible B12), held to catalog/tests/golden/broadcast_facts.json with the web
// (js/api.test.js) and Android (BroadcastFactsTest), and read from a catalog with and without the columns.

import Foundation
import Testing

private struct Golden: Decodable {
    struct Fact: Decodable {
        let name: String
        let date, airTime, network, sponsor, length, season, title: String?
        let sustaining: Bool
        let num: Int?
        let want: [String]
    }
    struct Row: Decodable { let name: String; let run: BroadcastRun; let want: String }
    struct Kind: Decodable { let kind: String?; let want: String? }
    struct Dated: Decodable { let id: String; let date: String? }
    struct RunCase: Decodable { let name: String; let runs: [BroadcastRun]; let episodes: [Dated]; let want: [[String]] }
    let facts: [Fact]
    let history: [Row]
    let runEpisodes: [RunCase]
    let kinds: [Kind]

    static func load() throws -> Golden {
        let root = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        let data = try Data(contentsOf: root.appendingPathComponent("catalog/tests/golden/broadcast_facts.json"))
        return try JSONDecoder().decode(Golden.self, from: data)
    }
}

struct BroadcastFactsTests {
    // MEASURES (feature): a listener sees the date, the hour in ET, the network, and who paid, the same on every platform
    // IF RED (2): fix before merging; an episode page would state the night wrongly
    // SEEN RED: apple/Core/Catalog/GrammarRules.swift: `(hour < 12 ? "AM" : "PM") ET"` -> `(hour < 12 ? "AM" : "PM")"`
    @Test func factsLineHistoryRowsAndKindsMatchTheGolden() throws {
        let golden = try Golden.load()
        #expect(!golden.facts.isEmpty && !golden.history.isEmpty)
        for c in golden.facts {
            let got = Grammar.episodeFacts(date: c.date, airTime: c.airTime, network: c.network, sponsor: c.sponsor,
                                           sustaining: c.sustaining, length: c.length, season: c.season,
                                           title: c.title, number: c.num)
            #expect(got == c.want, "\(c.name)")
        }
        for c in golden.history { #expect(Grammar.runLine(c.run) == c.want, "\(c.name)") }
        for c in golden.kinds { #expect(Grammar.kindLine(c.kind) == c.want) }
    }

    // MEASURES (feature): pressing a run in a show's history opens that run's broadcasts and no others
    // IF RED (2): fix before merging; the count beside a row would not be the list it opens
    // SEEN RED: apple/Core/Catalog/GrammarRules.swift: `guard run.unaired?.contains(id) != true else { return false }` -> ``
    // SEEN RED: apple/Core/Catalog/GrammarRules.swift: `return run.days.contains(` -> `return day.timeIntervalSince1970 < .infinity`
    @Test func aHistoryRunHoldsTheEpisodesOfItsOwnDays() throws {
        let golden = try Golden.load()
        #expect(!golden.runEpisodes.isEmpty)
        for c in golden.runEpisodes {
            let got = c.runs.map { run in c.episodes.filter { Grammar.inRun(run, id: $0.id, $0.date) }.map(\.id) }
            #expect(got == c.want, "\(c.name)")
        }
    }

    // MEASURES (feature): an episode from a current catalog shows its hour, and its series shows its broadcast history
    // IF RED (2): fix before merging; the hour and history would be missing or wrong
    // SEEN RED: apple/Core/Catalog/GrammarRules.swift: `(hour < 12 ? "AM" : "PM") ET"` -> `(hour < 12 ? "AM" : "PM")"`
    @Test func aCatalogWithTheColumnsSaysTheHourAndTheRuns() throws {
        let url = try Fixture.make()
        try Fixture.run(url, """
            UPDATE episodes SET air_time = '21:30', sustaining = 1, recording_kind = 'audition' WHERE id = 'suspense|1942-06-17';
            UPDATE series SET runs = '[{"start":"1942-06-17","end":"1942-09-30","days":["W"],"time":"21:30","network":"CBS","sustaining":true}]'
              WHERE key = 'suspense';
            """)
        let db = try #require(CatalogDatabase(path: url.path))
        let detail = try #require(db.episodeDetail(id: "suspense|1942-06-17"))
        #expect(detail.episode.broadcast == Broadcast(airTime: "21:30", backer: "Sustaining"))
        #expect(detail.recordings.allSatisfy { $0.kind == "audition" })
        #expect(db.seriesPage(key: "suspense")?.runs.map(Grammar.runLine)
            == ["1942 \u{00B7} CBS \u{00B7} Wednesdays, 9:30 PM ET \u{00B7} Sustaining"])
    }

    // MEASURES (feature): an app with an older catalog still opens an episode and a series
    // IF RED (3): stop the release; episode pages would not open
    // SEEN RED: apple/Core/Catalog/CatalogDatabase.swift: `hasBroadcast ? "e.air_time` -> `true ? "e.air_time`
    @Test func anOlderCatalogWithoutTheColumnsStillOpens() throws {
        let url = try Fixture.make()
        try Fixture.run(url, """
            ALTER TABLE episodes DROP COLUMN air_time;
            ALTER TABLE episodes DROP COLUMN sustaining;
            ALTER TABLE episodes DROP COLUMN recording_kind;
            ALTER TABLE series DROP COLUMN runs;
            """)
        let db = try #require(CatalogDatabase(path: url.path))
        let detail = try #require(db.episodeDetail(id: "suspense|1942-06-17"))
        #expect(detail.episode.broadcast?.airTime == nil && detail.episode.broadcast?.backer == nil)
        #expect(db.seriesPage(key: "suspense")?.runs == [])
    }
}
