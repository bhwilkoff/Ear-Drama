import Foundation
import Testing

/// History lists every episode played, newest first (owner 2026-12-26).
@MainActor
struct HistoryListTests {
    // MEASURES (feature): a person finds in History the episode they left half heard and the one they finished, newest first, however many came after
    // IF RED (3): stop the release; listening could not be found again
    // SEEN RED: apple/Core/Player/ListeningHistory.swift: `entries.sorted { ($0.value.updatedAt, $1.key)` -> `entries.filter(\.value.finished).sorted { ($0.value.updatedAt, $1.key)`
    @Test func halfHeardAndFinishedAreBothListedNewestFirst() {
        let suite = "HistoryListTests"
        let defaults = UserDefaults(suiteName: suite)!
        defaults.removePersistentDomain(forName: suite)
        let history = ListeningHistory(defaults: defaults)
        history.record("half", position: 100, duration: 600, now: Date(timeIntervalSince1970: 1))
        history.markFinished("done", duration: 600, now: Date(timeIntervalSince1970: 2))
        for i in 0..<101 { history.markFinished("more-\(i)", duration: 600, now: Date(timeIntervalSince1970: Double(10 + i))) }

        let ids = history.playedIDs
        #expect(ids.count == 103)
        #expect(ids.first == "more-100")
        #expect(Array(ids.suffix(2)) == ["done", "half"])
        defaults.removePersistentDomain(forName: suite)
    }
}
