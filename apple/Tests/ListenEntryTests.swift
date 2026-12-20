import Foundation
import Testing

/// H6, the listening-entry layer: a spoken show name finds its series, Siri's play resumes the half-heard episode through
/// the inbox, Spotlight's rows are the records' own data, and Clear This Device leaves no ear drama in Spotlight.
/// Seen to fail: the resolver taking the first containing name over an exact one; a show's play ignoring the half-heard
/// episode; the device clear leaving the ear dramas in the index.
final class RecordingSpotlight: SpotlightSink {
    var deletedDomains: [String] = []
    var deletedIdentifiers: [String] = []
    var indexed: [SpotlightRow] = []
    func index(_ rows: [SpotlightRow], images: (URL) -> Data?) { indexed += rows }
    func delete(domain: String) { deletedDomains.append(domain) }
    func delete(identifiers: [String]) { deletedIdentifiers += identifiers }
}

struct SpokenShowTests {
    private func series(_ key: String, _ name: String, episodes: Int = 10, first: String? = nil, last: String? = nil, genre: String? = nil) -> SeriesRow {
        SeriesRow(key: key, name: name, genre: genre, firstDate: first, lastDate: last, networks: [], episodeCount: episodes)
    }

    @Test func caseAccentsPunctuationAndALeadingTheDoNotDecide() {
        #expect(SpokenShow.normalize("The Shadow") == "shadow")
        #expect(SpokenShow.normalize("  LIGHTS-OUT! ") == "lights out")
        #expect(SpokenShow.normalize("Café Olé") == "cafe ole")
        #expect(SpokenShow.normalize("The") == "the")
    }

    @Test func theWholeNameBeatsANameThatOnlyHoldsTheWords() throws {
        let all = [series("a", "Lights Out Again", episodes: 900), series("b", "Lights Out", episodes: 5), series("c", "Before Lights Out Night", episodes: 50)]
        #expect(try #require(SpokenShow.pick("lights out", among: all)).key == "b")
        #expect(SpokenShow.rank("lights out", among: all).map(\.key) == ["b", "a", "c"])
    }

    @Test func theMoreHeardShowWinsATieAndNothingMatchesNothing() throws {
        let all = [series("a", "Suspense Theatre", episodes: 3), series("b", "Suspense Classics", episodes: 40)]
        #expect(try #require(SpokenShow.pick("suspense", among: all)).key == "b")
        #expect(SpokenShow.pick("the shadow", among: all) == nil)
        #expect(SpokenShow.pick("   ", among: all) == nil)
        #expect(try #require(SpokenShow.pick("shadow", among: [series("s", "The Shadow")])).key == "s")
    }
}

struct ListenEntryTests {
    private func episode(_ id: String) -> EpisodeRow {
        EpisodeRow(id: id, seriesKey: "s", seriesName: "Suspense", airDate: nil, season: nil, number: nil,
                   title: id, lengthSeconds: 1800, rights: "unclaimed", rightsBasis: nil, network: nil)
    }

    private func entry(_ position: Double, finished: Bool = false) -> ListeningHistory.Entry {
        ListeningHistory.Entry(position: position, duration: 1800, updatedAt: Date(), finished: finished)
    }

    @Test func playResumesTheHalfHeardEpisodeAsAPlayRequest() {
        let entries = ["b": entry(600)]
        #expect(ListenEntry.resume([episode("a"), episode("b")]) { entries[$0] } == .play("b"))
        #expect(ListenEntry.resume([episode("a")]) { _ in nil } == nil)
    }

    @Test func aShowResumesItsHalfHeardEpisodeElseTheFirstNotHeardToTheEnd() {
        let run = [episode("e1"), episode("e2"), episode("e3")]
        let half = ["e3": entry(900)]
        #expect(ListenEntry.show(run) { half[$0] } == .play("e3"))
        let done = ["e1": entry(1790, finished: true), "e2": entry(1790, finished: true)]
        #expect(ListenEntry.show(run) { done[$0] } == .play("e3"))
        #expect(ListenEntry.show(run) { _ in nil } == .play("e1"))
        let allDone = Dictionary(uniqueKeysWithValues: run.map { ($0.id, entry(1790, finished: true)) })
        #expect(ListenEntry.show(run) { allDone[$0] } == .play("e1"))
        #expect(ListenEntry.show([]) { _ in nil } == nil)
    }

    @Test func aPlayedEpisodeDonatesItsResumingLinkAndWhatAPersonMadeDonatesNothing() throws {
        let activity = try #require(ListenActivity.of(episode("sus|1943-05-25")))
        #expect(activity.url.absoluteString == "https://eardrama.org/episode/sus%7C1943-05-25?play=1")
        #expect(DeepLink.parse(activity.url) == .play("sus|1943-05-25"))
        #expect(activity.title == "Suspense: sus|1943-05-25")
        #expect(ListenActivity.of(episode("made-abc")) == nil)
    }
}

#if os(iOS) || os(macOS)
struct SpotlightRowTests {
    private func series(_ key: String, _ name: String, first: String?, last: String?) -> SeriesRow {
        SeriesRow(key: key, name: name, genre: "Mystery", firstDate: first, lastDate: last, networks: [], episodeCount: 1, network: "CBS")
    }

    @Test func aShowsRowIsMadeOfItsOwnFactsAndTapsComeBackThroughTheInbox() throws {
        let rows = SpotlightRow.series([series("lights-out", "Lights Out", first: "1942-01-03", last: "1947-08-01")])
        let row = try #require(rows.first)
        #expect(row.title == "Lights Out" && row.id == "series:lights-out" && row.domain == SpotlightRow.seriesDomain)
        #expect(row.description == "Mystery \u{00B7} CBS \u{00B7} 1 episode \u{00B7} 1942\u{2013}1947")
        #expect(SpotlightRow.request(forIdentifier: row.id) == .series("lights-out"))
        #expect(SpotlightRow.request(forIdentifier: "ear-drama:p1") == .production("p1"))
        #expect(SpotlightRow.request(forIdentifier: "series:") == nil)
        #expect(SpotlightRow.request(forIdentifier: "other") == nil)
        let oneYear = SpotlightRow.series([series("x", "X", first: "1950-01-01", last: "1950-06-01")])
        #expect(oneYear[0].description.hasSuffix("1950"))
    }

    @Test func theSignatureChangesWithTheCatalogAndNotWithItsOrder() {
        let a = series("a", "A", first: nil, last: nil), b = series("b", "B", first: nil, last: nil)
        #expect(SpotlightRow.signature([a, b]) == SpotlightRow.signature([b, a]))
        #expect(SpotlightRow.signature([a, b]) != SpotlightRow.signature([a]))
    }

    @Test func theIndexIsReplacedOnlyWhenTheCatalogMoved() throws {
        let defaults = try #require(UserDefaults(suiteName: "spotlight-\(UUID().uuidString)"))
        let sink = RecordingSpotlight()
        let rows = [series("a", "A", first: nil, last: nil)]
        SpotlightIndex.syncSeries(rows, sink: sink, defaults: defaults)
        SpotlightIndex.syncSeries(rows, sink: sink, defaults: defaults)
        #expect(sink.indexed.count == 1 && sink.deletedDomains == [SpotlightRow.seriesDomain])
        SpotlightIndex.syncSeries(rows + [series("b", "B", first: nil, last: nil)], sink: sink, defaults: defaults)
        #expect(sink.indexed.count == 3)
    }

    @Test func onlyAnEarDramaWithATakeIsIndexedNotAReading() throws {
        let line = ScriptLine(id: "L1", kind: .speech, role: "MOLLY", parts: [.say("Come in.")])
        let script = PlayScript(id: "s", revision: "r1", kind: "radio", title: "Door", authors: [],
                                source: .init(name: "Fixture", url: "https://example.org"),
                                rights: .init(bucket: "script_source_cleared", evidence: []),
                                roles: [.init(name: "MOLLY", lines: 1, words: 2)], lines: [line])
        func made(_ room: String?, takes: Bool) -> Production {
            var p = Production(script: script)
            if takes { p.add(Take(id: "t-\(p.id)", lineID: "L1", part: PartID.role("MOLLY"), file: "t.flac", created: .now, frames: 4_800,
                                  sampleRate: 48_000, capture: .direct, heard: [:], loudness: -16, peak: 0.5, bleed: false)) }
            p.room = room
            return p
        }
        let mine = made(nil, takes: true)
        let rows = SpotlightRow.dramas([mine, made("ABC123", takes: true), made(nil, takes: false)])
        #expect(rows.map(\.id) == ["ear-drama:" + mine.id] && rows[0].title == mine.title)
    }
}
#endif
