import Foundation
import Testing

/// The Downloads place's rules (H5; Android's `DownloadPlaceTest` is the model): the queue read as one run, a row's
/// words, the storage bar, pause and resume keeping the partials, the Wi-Fi switch, and a single Remove with Undo.
final class PausingTransport: DownloadTransport {
    var begun: [String] = []
    var cancelled: [String] = []
    var paused: [String] = []
    var resumed: [(token: String, data: Data?)] = []
    var wifi: [Bool] = []
    func begin(token: String, url: URL) { begun.append(token) }
    func cancel(token: String) { cancelled.append(token) }
    func cancelAll() {}
    func liveTokens() async -> Set<String> { [] }
    func finishBackgroundEvents() async {}
    func pause(token: String) async -> Data? { paused.append(token); return Data("resume-\(token)".utf8) }
    func resume(token: String, url: URL, data: Data?) { resumed.append((token, data)) }
    func setWifiOnly(_ on: Bool) { wifi.append(on) }
}

struct DownloadPlaceTests {
    private let t0 = Date(timeIntervalSince1970: 1_000)

    private func record(_ id: String, _ state: DownloadRecord.State, received: Int64 = 0, expected: Int64 = 0, at: Double = 2_000,
                        cause: DownloadRecord.Cause? = nil) -> DownloadRecord {
        DownloadRecord(episodeID: id, title: id, seriesName: "S", seriesKey: "s", remoteURL: URL(string: "https://archive.org/\(id).mp3")!,
                       fileName: "\(id).mp3", state: state, receivedBytes: received, expectedBytes: expected,
                       addedAt: Date(timeIntervalSince1970: at), token: "t-\(id)", cause: cause)
    }

    private func store(_ transport: DownloadTransport = PausingTransport()) -> DownloadStore {
        DownloadStore(directory: FileManager.default.temporaryDirectory.appendingPathComponent("place-\(UUID().uuidString)", isDirectory: true),
                      transport: transport)
    }

    private func ask(_ s: DownloadStore, _ id: String, at: Double) {
        s.download(episodeID: id, title: id, seriesName: "S", seriesKey: "s", url: URL(string: "https://archive.org/\(id).mp3")!,
                   now: Date(timeIntervalSince1970: at))
    }

    // MARK: The run

    @Test func aFinishedRunIsNoRun() {
        #expect(DownloadRun.of([record("a", .downloaded, received: 5)], runStart: t0, paused: false) == nil)
    }

    @Test func theRunCountsWhatWasAskedForSinceNothingWasInFlight() throws {
        let rows = [record("old", .downloaded, received: 9, at: 500), record("a", .downloaded, received: 10, expected: 10),
                    record("b", .downloading, received: 5, expected: 10), record("c", .queued), record("d", .failed)]
        let run = try #require(DownloadRun.of(rows, runStart: t0, paused: false))
        #expect(run.total == 4 && run.done == 1 && run.failed == 1 && run.active == 2)
        #expect(run.headline == "1 of 4 \u{00B7} 1 failed")
        #expect(run.totalBytes == nil)
        #expect(run.fraction == 0.25)
    }

    @Test func bytesAreTheFractionOnceEverySizeIsKnown() throws {
        let rows = [record("a", .downloaded, received: 10, expected: 10), record("b", .downloading, received: 10, expected: 30)]
        let run = try #require(DownloadRun.of(rows, runStart: t0, paused: false))
        #expect(run.totalBytes == 40 && run.fraction == 0.5)
        #expect(run.headline == "1 of 2")
    }

    @Test func pausedReadsPausedOnlyWhileSomethingIsActive() throws {
        let rows = [record("a", .downloaded, received: 10, expected: 10), record("b", .queued)]
        let paused = try #require(DownloadRun.of(rows, runStart: t0, paused: true))
        #expect(paused.headline == "Paused \u{00B7} 1 of 2")
        let failedOnly = [record("a", .failed)]
        let failing = try #require(DownloadRun.of(failedOnly, runStart: t0, paused: true))
        #expect(failing.paused == false)
    }

    // MARK: Rows

    @Test func rowWordsAndWhatVoiceOverReads() {
        func state(_ r: DownloadRecord, paused: Bool = false, wifi: Bool = true, on: Bool = true) -> DownloadRowState {
            DownloadRowState.of(r, paused: paused, wifiOnly: wifi, onWiFi: on)
        }
        #expect(state(record("a", .downloaded, received: 41_000_000)).spoken == "Downloaded, 41 MB")
        #expect(state(record("a", .downloading, received: 40, expected: 100)).spoken == "Downloading, 40 percent")
        #expect(state(record("a", .queued)).spoken == "Waiting")
        #expect(state(record("a", .queued), on: false).line == "Waiting for Wi-Fi")
        #expect(state(record("a", .queued), wifi: false, on: false).line == "Waiting")
        #expect(state(record("a", .downloading, received: 40, expected: 100), paused: true).spoken == "Paused")
        #expect(state(record("a", .failed, cause: .network)).spoken == "Failed, Connection lost")
        #expect(state(record("a", .failed)).spoken == "Failed")
    }

    @Test func theStorageBarSharesTheDevice() {
        let s = StorageShares.of(ours: 10, free: 50, total: 100)
        #expect(s.ours == 0.1 && s.other == 0.4)
        #expect(StorageShares.of(ours: 0, free: 0, total: 0) == StorageShares(ours: 0, other: 0))
        #expect(StorageShares.line(ours: 41_000_000, free: 2_000_000_000) == "41 MB used by Ear Drama \u{00B7} 2 GB free")
    }

    @Test func theWords() {
        #expect(DownloadWords.removeAll(12) == "Remove all (12)")
        #expect(DownloadWords.removeAllTitle(12) == "Remove 12 downloads?")
        #expect(DownloadWords.removeAllTitle(1) == "Remove 1 download?")
        #expect(DownloadWords.cancelRunTitle == "Cancel the remaining downloads?")
        #expect(DownloadWords.empty == "No downloads.")
    }

    // MARK: Pause, resume, Wi-Fi

    @Test func pauseKeepsThePartialsAndResumeCarriesOnFromThem() async throws {
        let t = PausingTransport()
        let s = store(t)
        ask(s, "a", at: 2_000)
        ask(s, "b", at: 2_001)
        let a = try #require(s.record(for: "a")?.token)
        let b = try #require(s.record(for: "b")?.token)
        s.transferProgressed(token: a, received: 500, expected: 1_000)
        await s.pause()
        #expect(s.paused)
        #expect(t.paused.sorted() == [a, b].sorted())
        #expect(s.record(for: "a")?.receivedBytes == 500, "the partial is kept")
        #expect(s.run?.paused == true)
        s.resume()
        #expect(!s.paused)
        #expect(t.resumed.map(\.token) == [a, b])
        #expect(t.resumed.allSatisfy { $0.data != nil }, "each carries on from the system's resume data")
    }

    @Test func aDownloadAskedWhilePausedResumesTheRun() async throws {
        let t = PausingTransport()
        let s = store(t)
        ask(s, "a", at: 2_000)
        let a = try #require(s.record(for: "a")?.token)
        await s.pause()
        ask(s, "b", at: 2_100)
        #expect(!s.paused)
        #expect(t.resumed.map(\.token) == [a])
        #expect(t.begun.count == 2)
    }

    @Test func pausedSurvivesARelaunchWithoutFailingTheRun() async throws {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("place-\(UUID().uuidString)", isDirectory: true)
        let settings = MemoryDownloadSettings()
        let first = DownloadStore(directory: dir, transport: PausingTransport(), settings: settings)
        ask(first, "a", at: 2_000)
        await first.pause()
        let again = DownloadStore(directory: dir, transport: PausingTransport(), settings: settings)
        await again.reconnect()
        #expect(again.paused && again.record(for: "a")?.state == .queued)
        let data = try Data(contentsOf: again.fileURL("\(try #require(again.record(for: "a")?.fileName)).resume"))
        #expect(!data.isEmpty, "the resume data is kept for the relaunch")
        let live = DownloadStore(directory: dir, transport: PausingTransport(), settings: MemoryDownloadSettings())
        await live.reconnect()
        #expect(live.record(for: "a")?.state == .failed, "not paused: a transfer the system lost still fails")
    }

    @Test func wifiOnlyDefaultsOnAndFlippingItRemakesTheSessionWithoutLosingPartials() async throws {
        let t = PausingTransport()
        let s = store(t)
        #expect(s.wifiOnly)
        ask(s, "a", at: 2_000)
        await s.setWifiOnly(false)
        #expect(!s.wifiOnly && t.wifi == [false])
        #expect(t.paused.count == 1 && t.resumed.count == 1 && t.resumed[0].data != nil)
        await s.setWifiOnly(false)
        #expect(t.wifi == [false], "the same value changes nothing")
    }

    @Test func aNewRunStartsWhenNothingWasInFlight() throws {
        let s = store()
        ask(s, "a", at: 2_000)
        #expect(s.runStart == Date(timeIntervalSince1970: 2_000))
        ask(s, "b", at: 2_050)
        #expect(s.runStart == Date(timeIntervalSince1970: 2_000), "a second ask joins the run")
        let a = try #require(s.record(for: "a")?.token)
        let b = try #require(s.record(for: "b")?.token)
        let f = FileManager.default.temporaryDirectory.appendingPathComponent("x-\(UUID().uuidString)")
        try Data(count: 10).write(to: f)
        s.transferFinished(token: a, location: f, httpStatus: 200)
        let g = FileManager.default.temporaryDirectory.appendingPathComponent("y-\(UUID().uuidString)")
        try Data(count: 10).write(to: g)
        s.transferFinished(token: b, location: g, httpStatus: 200)
        #expect(s.run == nil)
        ask(s, "c", at: 3_000)
        #expect(s.run?.total == 1, "the finished run is not counted in the next one")
    }

    // MARK: Remove

    private func finished(_ s: DownloadStore, _ id: String, at: Double) throws {
        ask(s, id, at: at)
        let f = FileManager.default.temporaryDirectory.appendingPathComponent("z-\(UUID().uuidString)")
        try Data(count: 64).write(to: f)
        s.transferFinished(token: try #require(s.record(for: id)?.token), location: f, httpStatus: 200)
    }

    @Test func aSingleRemoveActsAtOnceAndUndoPutsItBack() throws {
        let s = store()
        try finished(s, "a", at: 2_000)
        let file = s.fileURL(try #require(s.record(for: "a")?.fileName))
        s.removeWithUndo("a")
        #expect(s.record(for: "a") == nil && s.pendingRemoval?.episodeID == "a")
        #expect(FileManager.default.fileExists(atPath: file.path), "the file waits for the Undo to pass")
        s.undoRemoval()
        #expect(s.record(for: "a")?.state == .downloaded && s.pendingRemoval == nil)
        #expect(s.localFile(for: "a", recording: URL(string: "https://archive.org/a.mp3")!) != nil)
    }

    @Test func removingPastTheUndoDeletesTheFile() throws {
        let s = store()
        try finished(s, "a", at: 2_000)
        try finished(s, "b", at: 2_001)
        let a = s.fileURL(try #require(s.record(for: "a")?.fileName))
        s.removeWithUndo("a")
        s.removeWithUndo("b")
        #expect(!FileManager.default.fileExists(atPath: a.path), "the next Remove commits the last")
        s.commitRemoval()
        #expect(s.pendingRemoval == nil)
        s.undoRemoval()
        #expect(s.record(for: "b") == nil, "nothing to undo once it passed")
    }

    @Test func cancelRunStopsWhatIsOnItsWayAndKeepsWhatFinished() throws {
        let t = PausingTransport()
        let s = store(t)
        try finished(s, "a", at: 2_000)
        ask(s, "b", at: 2_100)
        ask(s, "c", at: 2_101)
        s.cancelRun()
        #expect(s.records.keys.sorted() == ["a"])
        #expect(t.cancelled.count == 2)
    }

    @Test func retryStartsOneFailedDownloadOver() throws {
        let t = PausingTransport()
        let s = store(t)
        ask(s, "a", at: 2_000)
        s.transferFailed(token: try #require(s.record(for: "a")?.token), message: nil)
        #expect(s.record(for: "a")?.state == .failed)
        s.retry("a", now: Date(timeIntervalSince1970: 2_500))
        #expect(s.record(for: "a")?.state == .queued && t.begun.count == 2)
    }
}
