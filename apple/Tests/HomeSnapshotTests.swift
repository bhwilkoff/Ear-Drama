import Foundation
import Testing

/// Home kept on disk (H10 part b; the web's `home-snapshot.test.js` is the model): the evening and stations the last
/// Home read, drawn first and refreshed behind, never older than three days, never erased by a stations file that
/// failed alone, and the clock still deciding what is on now.
/// Seen to fail: `fresh` accepting any age (the stale test).
struct HomeSnapshotTests {
    private let now = Date(timeIntervalSince1970: 1_800_000_000)

    private func slot(_ id: String, from start: Double, minutes: Double = 30) -> RadioSlot {
        let begin = now.addingTimeInterval(start * 3600)
        return RadioSlot(etStart: "8:00 PM", etEnd: "8:30 PM", lengthMin: Int(minutes), utcStart: begin,
                         utcEnd: begin.addingTimeInterval(minutes * 60),
                         episode: .init(id: id, series: "Suspense", title: "T \(id)", lengthS: minutes * 60))
    }

    private func evening(_ slots: [RadioSlot]) -> TonightDay {
        TonightDay(evening: "1942-05-05", network: "CBS", station: "WJSV", witness: nil, slots: slots)
    }

    private func store() -> (HomeSnapshotStore, URL) {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("snap-\(UUID().uuidString)/HomeSnapshot.json")
        return (HomeSnapshotStore(url: url), url)
    }

    @Test func aSlotKeepsItsInstantsAndEpisodeThroughTheFile() throws {
        let original = slot("a|1942-05-05", from: 0)
        let back = try JSONDecoder().decode(RadioSlot.self, from: JSONEncoder().encode(original))
        #expect(back == original)
        #expect(back.utcStart == original.utcStart && back.playableEpisode?.id == "a|1942-05-05")
    }

    @Test func theEveningAndStationsComeBackFromTheFileAndStillPutTheRightSlotOnTheAir() throws {
        let (first, url) = store()
        let day = evening([slot("a", from: -0.25), slot("b", from: 0.25)])
        let station = Station(genre: "mystery", name: "Mystery", slots: [slot("m", from: -0.1)])
        first.update { $0.setOnAir(day: day, stations: [station], now: now) }
        first.flush()
        let reopened = HomeSnapshotStore(url: url).read()
        let kept = try #require(reopened.onAir(now: now))
        #expect(kept.day?.slots.map(\.playableEpisode?.id) == ["a", "b"])
        #expect(kept.stations.map(\.genre) == ["mystery"])
        let on = try #require(OnAirNow.pick(day: kept.day, stations: kept.stations, now: now))
        #expect(on.episode.id == "a", "the clock, not the file, decides what is on now")
    }

    @Test func aPartOlderThanThreeDaysIsNotUsed() throws {
        var snap = HomeSnapshot()
        snap.setOnAir(day: evening([slot("a", from: 0)]), stations: [], now: now)
        #expect(snap.onAir(now: now.addingTimeInterval(2.9 * 86_400)) != nil)
        #expect(snap.onAir(now: now.addingTimeInterval(3.1 * 86_400)) == nil)
        #expect(snap.onAir(now: now.addingTimeInterval(-2 * 3600)) == nil, "saved in the future: the clock was set back")
        snap.setRows(continuing: [], shelves: HomeShelves(), now: now)
        #expect(snap.rows(now: now) == nil, "nothing kept is nothing to draw")
    }

    @Test func stationsAreTrimmedToTheClocksNeighborhood() {
        var snap = HomeSnapshot()
        let station = Station(genre: "g", name: "G", slots: [slot("old", from: -10), slot("on", from: 0), slot("far", from: 40)])
        snap.setOnAir(day: nil, stations: [station], now: now)
        #expect(snap.stations.first?.slots.compactMap(\.playableEpisode?.id) == ["on"])
    }

    @Test func aStationsFileThatFailedAloneDoesNotEraseTheStationsKept() {
        var snap = HomeSnapshot()
        let station = Station(genre: "g", name: "G", slots: [slot("on", from: 0)])
        snap.setOnAir(day: evening([slot("a", from: 0)]), stations: [station], now: now)
        snap.setOnAir(day: evening([slot("a", from: 0)]), stations: [], now: now)
        #expect(snap.stations.map(\.genre) == ["g"])
    }

    @Test func theContinueRowsAndChipsComeBack() throws {
        var snap = HomeSnapshot()
        let row = EpisodeRow(id: "x|1950-01-01", seriesKey: "x", seriesName: "X", airDate: "1950-01-01", season: nil, number: nil,
                             title: "T", lengthSeconds: 1800, rights: "clean", rightsBasis: nil, network: nil,
                             seriesPicture: Artwork(url: URL(string: "https://example.org/a.jpg")!, width: 10, height: 20))
        var shelves = HomeShelves()
        shelves.start = [HomeChip(id: "c", title: "Comedy", episodes: [row])]
        snap.setRows(continuing: [row], shelves: shelves, now: now)
        let back = try JSONDecoder().decode(HomeSnapshot.self, from: JSONEncoder().encode(snap))
        let rows = try #require(back.rows(now: now))
        #expect(rows.continuing == [row] && rows.shelves.start.first?.episodes == [row])
    }
}
