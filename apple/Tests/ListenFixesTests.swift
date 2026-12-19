import Foundation
import Testing

/// The December 2026 listening fixes that live in Core: a Play that cannot start says why, a sleep timer that ran out
/// while paused is not carried into the next Play, and a link steps the player aside.
struct ListenFixesTests {
    private func detail(recordings: [Recording]) -> EpisodeDetail {
        let row = EpisodeRow(id: "e1", seriesKey: "s", seriesName: "S", airDate: nil, season: nil, number: nil,
                             title: "T", lengthSeconds: nil, rights: "unclaimed", rightsBasis: nil, network: nil)
        return EpisodeDetail(episode: row, sponsor: nil, credits: [], recordings: recordings, rightsLine: nil)
    }

    @Test func refusalNamesWhyAPlayCannotStart() {
        #expect(PlayRefusal.message(detail: nil, recording: nil) == PlayRefusal.unavailable)
        #expect(PlayRefusal.message(detail: detail(recordings: []), recording: nil) == PlayRefusal.noRecording)
        let rec = Recording(rank: 0, archiveID: "a", url: URL(fileURLWithPath: "/x"), format: "mp3", kbps: nil,
                            lengthSeconds: nil, variant: nil, partial: false)
        #expect(PlayRefusal.message(detail: detail(recordings: [rec]), recording: nil) == nil)
        #expect(PlayRefusal.message(detail: detail(recordings: []), recording: rec) == nil)
    }

    @Test func playerErrorOutranksNotice() {
        #expect(PlayRefusal.line(playerError: "A", notice: "B") == "A")
        #expect(PlayRefusal.line(playerError: nil, notice: "B") == "B")
        #expect(PlayRefusal.line(playerError: "", notice: nil) == nil)
    }

    @Test func lapsedTimerIsNotCarriedIntoPlay() {
        let t0 = Date(timeIntervalSince1970: 1_000)
        var timer = SleepTimer()
        timer.set(.minutes(15), now: t0)
        #expect(!timer.hasLapsed(now: t0.addingTimeInterval(300)))
        #expect(timer.hasLapsed(now: t0.addingTimeInterval(1_500)))
        var off = SleepTimer()
        #expect(!off.hasLapsed(now: t0))
        off.set(.endOfEpisode, now: t0)
        #expect(!off.hasLapsed(now: t0.addingTimeInterval(10_000)))
    }

    @Test @MainActor func aLinkStepsThePlayerAside() {
        let store = AppStore()
        store.isPlayerPresented = true
        store.post(.item("series|s1"))
        _ = store.drainInbox()
        #expect(!store.isPlayerPresented)
        store.isPlayerPresented = true
        store.post(.play("e1"))
        #expect(store.drainInbox() == ["e1"])
        #expect(store.isPlayerPresented, "a Play request leaves the player as it is")
    }

    @Test func browseOffersOnlyChoicesThatGiveResults() {
        func show(_ key: String, _ genre: String, _ net: String, _ first: String, _ last: String) -> SeriesRow {
            SeriesRow(key: key, name: key, genre: genre, firstDate: first, lastDate: last, networks: [net], episodeCount: 9)
        }
        let all = [show("a", "western", "Mutual", "1950-01-01", "1959-12-31"),
                   show("b", "mystery", "NBC", "1960-01-01", "1962-12-31")]
        let counts = SearchNarrowing.browseCounts(all, SearchFilters(genre: "western"), scripted: [])
        #expect(counts.decades[1950] == 1, "a decade the genre fills")
        #expect(counts.decades[1960] == nil, "a decade it does not fill is not offered")
        #expect(counts.genres["mystery"] == 1, "a facet counts over the others, never over itself")
        #expect(counts.networks["NBC"] == nil)
    }
}
