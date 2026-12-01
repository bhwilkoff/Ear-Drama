import Foundation
import Testing

/// Apple downloads only clean episodes (Decision 071, amended 2026-12-01 after the Guideline 5.2.3
/// rejection): an unclaimed broadcast streams but never saves, and a run download counts and
/// fetches only the clean episodes. Seen failing on the cloud runner by apple-radio-check's mutant.
struct DownloadRightsTests {
    private func row(_ id: String, rights: String, season: String? = nil) -> EpisodeRow {
        EpisodeRow(id: id, seriesKey: "suspense", seriesName: "Suspense", airDate: nil, season: season,
                   number: nil, title: id, lengthSeconds: 1_800, rights: rights,
                   rightsBasis: rights == "clean" ? "pd_published" : nil, network: nil)
    }

    private func detail(_ row: EpisodeRow) -> EpisodeDetail {
        let recording = Recording(rank: 0, archiveID: "x", url: URL(string: "https://archive.org/download/x/\(row.id).mp3")!,
                                  format: "MP3", kbps: 64, lengthSeconds: 1_800, variant: nil, partial: false)
        return EpisodeDetail(episode: row, sponsor: nil, credits: [], recordings: [recording], rightsLine: nil)
    }

    private func store() -> DownloadStore {
        DownloadStore(directory: FileManager.default.temporaryDirectory
            .appendingPathComponent("downloads-\(UUID().uuidString)", isDirectory: true), transport: FakeTransport())
    }

    @Test func anUnclaimedEpisodeIsNotDownloadable() {
        let episode = row("suspense|1", rights: "unclaimed")
        #expect(!episode.isDownloadable)
        #expect(DownloadRequest(detail(episode)) == nil)
        let s = store()
        s.download(detail(episode))
        #expect(s.record(for: episode.id) == nil, "the store refuses it too")
    }

    @Test func aCleanEpisodeIsDownloadable() {
        let episode = row("suspense|2", rights: "clean")
        #expect(episode.isDownloadable)
        #expect(DownloadRequest(detail(episode)) != nil)
        let s = store()
        s.download(detail(episode))
        #expect(s.record(for: episode.id)?.state == .queued)
    }

    @Test func aRunDownloadCountsAndFetchesOnlyTheCleanEpisodes() throws {
        let run = [row("suspense|1", rights: "unclaimed"), row("suspense|2", rights: "clean"),
                   row("suspense|3", rights: "unclaimed"), row("suspense|4", rights: "clean")]
        let clean = DownloadRights.downloadable(run)
        #expect(clean.map(\.id) == ["suspense|2", "suspense|4"])
        let plan = DownloadPlan(run.compactMap { DownloadRequest(detail($0)) }, records: [:])
        #expect(plan.count == 2)
        #expect(plan.requests.map(\.episodeID) == ["suspense|2", "suspense|4"])
        let each = try #require(DownloadRequest(detail(run[1]))?.estimatedBytes)
        #expect(plan.estimatedBytes == 2 * each, "the size is the clean episodes' only: \(String(describing: plan.estimatedBytes)) vs \(each)")
        let s = store()
        s.download(plan)
        #expect(Set(s.records.keys) == ["suspense|2", "suspense|4"])
    }

    @Test func aRunWithNoCleanEpisodesOffersNothing() {
        let run = [row("suspense|1", rights: "unclaimed"), row("suspense|2", rights: "unclaimed")]
        #expect(DownloadRights.downloadable(run).isEmpty)
        #expect(DownloadPlan(run.compactMap { DownloadRequest(detail($0)) }, records: [:]).count == 0)
    }

    @Test func anExistingUnclaimedDownloadStays() {
        let s = store()
        s.download(episodeID: "suspense|9", title: "T", seriesName: "Suspense", seriesKey: "suspense",
                   url: URL(string: "https://archive.org/download/x/9.mp3")!)
        let reopened = DownloadStore(directory: s.directory, transport: FakeTransport())
        #expect(reopened.record(for: "suspense|9") != nil)
    }
}
