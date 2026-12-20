import Foundation
import Testing

/// The radio as an optional download (H10 part a): the slots a download covers, the ask's words, the expiry 12 hours
/// after the evening, a person's own download keeping a file the radio asked for, and nothing streaming offline.
/// Seen to fail: a download of the episode on its own leaving the radio's mark (the keep test).
struct RadioDownloadTests {
    private let now = Date(timeIntervalSince1970: 1_800_000_000)

    private func slot(_ id: String?, from start: Double, hours: Double = 0.5, gap: Bool = false, withheld: Bool = false) -> RadioSlot {
        let begin = now.addingTimeInterval(start * 3600)
        return RadioSlot(etStart: "8:00 PM", etEnd: "8:30 PM", lengthMin: Int(hours * 60), utcStart: begin,
                         utcEnd: begin.addingTimeInterval(hours * 3600),
                         episode: id.map { .init(id: $0, series: "S", title: nil, lengthS: nil) }, gap: gap, withheld: withheld)
    }

    private func store() -> DownloadStore {
        DownloadStore(directory: FileManager.default.temporaryDirectory.appendingPathComponent("radio-\(UUID().uuidString)", isDirectory: true),
                      transport: PausingTransport())
    }

    private func request(_ id: String) -> DownloadRequest {
        DownloadRequest(episodeID: id, title: id, seriesName: "S", seriesKey: "s", url: URL(string: "https://archive.org/\(id).mp3")!)
    }

    @Test func theSlotsAreWhatIsOnTheAirOrAheadAndNamesAnEpisode() {
        let all = [slot("past", from: -3), slot("now", from: -0.2), slot("next", from: 0.4), slot(nil, from: 1, gap: true),
                   slot("gone", from: 2, withheld: true), slot("late", from: 20)]
        #expect(RadioDownload.slots(all, now: now).compactMap(\.playableEpisode?.id) == ["now", "next", "late"])
        #expect(RadioDownload.slots(all, now: now, span: RadioDownload.stationSpan).compactMap(\.playableEpisode?.id) == ["now", "next"])
    }

    @Test func anEpisodeAiringTwiceIsAskedOnce() {
        #expect(RadioDownload.episodeIDs([slot("a", from: 0), slot("b", from: 1), slot("a", from: 2)]) == ["a", "b"])
    }

    @Test func theFilesGoTwelveHoursAfterTheEveningEnds() throws {
        let slots = [slot("a", from: 0, hours: 0.5), slot("b", from: 0.5, hours: 1)]
        let expiry = try #require(RadioDownload.expiry(slots))
        #expect(expiry == now.addingTimeInterval((1.5 + 12) * 3600))
        #expect(RadioDownload.expiry([]) == nil)
    }

    @Test func theAskSaysTheSizeAndTheWiFiRuleAndNothingElse() {
        #expect(RadioDownload.message(bytes: 41_000_000, wifiOnly: true) == "About 41 MB. Wi-Fi only.")
        #expect(RadioDownload.message(bytes: nil, wifiOnly: true) == "Wi-Fi only.")
        #expect(RadioDownload.message(bytes: nil, wifiOnly: false) == nil)
    }

    @Test func theRadioHoldsAFileUntilItsEveningAndThenRemovesIt() {
        let s = store()
        let until = now.addingTimeInterval(3600)
        s.download(DownloadPlan([request("a")], records: s.records, forRadio: true), now: now, radioUntil: until)
        #expect(s.record(for: "a")?.radioUntil == until)
        s.expireRadio(now: now)
        #expect(s.record(for: "a") != nil, "not before its time")
        s.expireRadio(now: until)
        #expect(s.record(for: "a") == nil)
    }

    @Test func aDownloadTheRadioDidNotAskForIsNeverExpired() {
        let s = store()
        s.download(episodeID: "mine", title: "mine", seriesName: "S", seriesKey: "s", url: URL(string: "https://archive.org/m.mp3")!, now: now)
        s.expireRadio(now: now.addingTimeInterval(1_000_000))
        #expect(s.record(for: "mine") != nil)
    }

    @Test func downloadingTheEpisodeOnItsOwnKeepsTheFileThePersonAsked() {
        let s = store()
        s.download(DownloadPlan([request("a")], records: s.records, forRadio: true), now: now, radioUntil: now.addingTimeInterval(60))
        #expect(s.missing(["a"]) == ["a"], "the person's own download still has it to ask for")
        s.download(DownloadPlan([request("a")], records: s.records), now: now)
        #expect(s.record(for: "a")?.radioUntil == nil)
        s.expireRadio(now: now.addingTimeInterval(1_000_000))
        #expect(s.record(for: "a") != nil)
    }

    @Test func theRadiosOwnAskLeavesWhatIsAlreadyHeldAlone() {
        let s = store()
        s.download(episodeID: "a", title: "a", seriesName: "S", seriesKey: "s", url: URL(string: "https://archive.org/a.mp3")!, now: now)
        let plan = DownloadPlan([request("a"), request("b")], records: s.records, forRadio: true)
        #expect(plan.requests.map(\.episodeID) == ["b"])
    }

    @Test func offlineTheRadioPlaysOnlyWhatAFinishedFileHolds() {
        func detail(_ id: String) -> EpisodeDetail {
            EpisodeDetail(episode: EpisodeRow(id: id, seriesKey: "s", seriesName: "S", airDate: nil, season: nil, number: nil, title: nil,
                                              lengthSeconds: nil, rights: "clean", rightsBasis: nil, network: nil),
                          sponsor: nil, credits: [], recordings: [], rightsLine: nil)
        }
        let all = ["a": detail("a"), "b": detail("b")]
        #expect(RadioOffline.playable(all, online: true) { _ in false }.count == 2)
        #expect(Set(RadioOffline.playable(all, online: false) { $0.episode.id == "a" }.keys) == ["a"])
    }
}
