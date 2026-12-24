import Foundation
import Testing
@testable import EarDrama

/// PARITY "History list and Clear history": Library's Clear History leaves a removal marker for every episode, so a
/// sync takes the clearing to the other devices instead of bringing the history back.
@MainActor
struct ClearHistoryTests {
    // MEASURES (feature): after Clear History a person sees no played episode or saved place here, and a sync takes the clearing to their other devices
    // IF RED (3): stop the release; cleared listening would come back from the account
    // SEEN RED: apple/Core/Player/ListeningHistory.swift: `for id in entries.keys {` -> `for id in [String]() {`
    @Test func everyEpisodeLeavesWithAMarkerStillToBeSent() {
        let suite = "ClearHistoryTests"
        let defaults = UserDefaults(suiteName: suite)!
        defaults.removePersistentDomain(forName: suite)
        let history = ListeningHistory(defaults: defaults)
        let played = Date(timeIntervalSince1970: 1_000)
        history.record("half", position: 100, duration: 600, now: played)
        history.markFinished("done", duration: 600, now: played)
        for id in ["half", "done"] { history.markSynced(id, at: played) }

        let cleared = Date(timeIntervalSince1970: 2_000)
        history.removeAll(now: cleared)

        let reopened = ListeningHistory(defaults: defaults)
        #expect(reopened.entries.isEmpty)
        #expect(reopened.removals == ["half": cleared, "done": cleared])
        #expect(reopened.pending == ["half", "done"])
        defaults.removePersistentDomain(forName: suite)
    }
}
