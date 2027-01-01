// That night on the air (bible B20), held to catalog/tests/golden/that_night.json with the web
// (js/api.test.js) and Android (SameDayTest), read from a catalog with the hour column.

import Foundation
import Testing

private struct Golden: Decodable {
    struct Episode: Decodable { let id, series: String; let name: String?; let network, airTime, title, date: String? }
    struct Window: Decodable { let count, from: Int; let at: Int
        enum CodingKeys: String, CodingKey { case count, from, at = "self" } }
    let date: String
    let current: String
    let episodes: [Episode]
    let order: [String]
    let hours: [String?]
    let alone: Episode
    let windows: [Window]
    enum CodingKeys: String, CodingKey { case date, current = "self", episodes, order, hours, alone, windows }

    static func load() throws -> Golden {
        let root = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        let data = try Data(contentsOf: root.appendingPathComponent("catalog/tests/golden/that_night.json"))
        return try JSONDecoder().decode(Golden.self, from: data)
    }
}

struct ThatNightTests {
    private func catalog(_ golden: Golden) throws -> CatalogDatabase {
        let series = golden.episodes.map { (key: $0.series, name: $0.name ?? "", genre: String?.none, first: String?.none,
                                            last: String?.none, networks: String?.none) }
        let rows = golden.episodes.map {
            Fixture.Ep(id: $0.id, series: $0.series, date: golden.date, season: nil, num: nil, title: $0.title, network: $0.network)
        } + [Fixture.Ep(id: golden.alone.id, series: golden.alone.series, date: golden.alone.date, season: nil, num: nil, title: "Alone")]
        let url = try Fixture.make(episodeRows: rows, seriesRows: series)
        for e in golden.episodes {
            guard let time = e.airTime else { continue }
            try Fixture.run(url, "UPDATE episodes SET air_time = '\(time)' WHERE id = '\(e.id)'")
        }
        return try #require(CatalogDatabase(path: url.path))
    }

    // MEASURES (feature): an episode's night reads in the order it aired, with this episode in its place
    // IF RED (2): fix before merging; the schedule would be out of order or name the wrong night
    // SEEN RED: apple/Core/Catalog/CatalogDatabase.swift: `\(hour) IS NULL, \(hour), ` -> ``
    @Test func theNightReadsByHourThenNetworkThenName() throws {
        let golden = try Golden.load()
        let db = try catalog(golden)
        let night = db.sameDay(date: golden.date, including: golden.current)
        #expect(night.map(\.id) == golden.order)
        #expect(night.map { Grammar.hourET($0.broadcast?.airTime) } == golden.hours, "an hour only where the data has one")
        #expect(night.filter { $0.id == golden.current }.count == 1)
        #expect(db.sameDay(date: golden.alone.date, including: golden.alone.id).isEmpty, "control: a night of one is drawn nowhere")
        #expect(db.sameDay(date: golden.date, including: "x").isEmpty, "control: an episode that is not on the date")
        #expect(db.sameDay(date: nil, including: golden.current).isEmpty, "control: undated has no day")
        #expect(db.sameDay(date: "1948-11", including: golden.current).isEmpty, "control: a month is not a day")
    }

    // MEASURES (feature): on a long night the first view still holds this episode
    // IF RED (2): fix before merging; the marked row would be hidden behind All of that night
    // SEEN RED: apple/Core/Catalog/GrammarRules.swift: `at - cap + 1` -> `0`
    @Test func theFirstViewHoldsThisEpisode() throws {
        for w in try Golden.load().windows {
            let got = Grammar.nightWindow(count: w.count, at: w.at)
            #expect(got.lowerBound == w.from && got.contains(w.at), "\(w.count) rows, this one at \(w.at)")
        }
    }
}
