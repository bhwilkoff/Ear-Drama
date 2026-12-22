import Foundation
import Testing

/// The Apple TV Top Shelf's hand-off (tvOS-DESIGN §9.2): the app writes the
/// Continue items, the extension reads them, and nothing in progress means
/// nil so tvOS keeps its static image.
struct TopShelfTests {
    private func episode(_ id: String, series: String = "Suspense", title: String? = "Cabin B-13",
                         art: Artwork? = nil) -> EpisodeRow {
        EpisodeRow(id: id, seriesKey: "suspense", seriesName: series, airDate: "1950-01-01", season: nil,
                   number: nil, title: title, lengthSeconds: 1800, rights: "unclaimed", rightsBasis: nil,
                   network: "CBS", seriesFace: art.map { Face(name: "A. Person", art: $0) })
    }

    private func tempDirectory() throws -> URL {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("TopShelfTests-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
        return url
    }

    @Test func keepsTheOrderItIsGiven() {
        let snapshot = TopShelfSnapshot.make(from: [episode("a|3"), episode("b|2"), episode("c|1")])
        #expect(snapshot.items.map(\.id) == ["a|3", "b|2", "c|1"])
    }

    @Test func stopsAtTheLimit() {
        let many = (0..<25).map { episode("s|\($0)") }
        #expect(TopShelfSnapshot.make(from: many).items.count == TopShelfSnapshot.limit)
        #expect(TopShelfSnapshot.make(from: many, limit: 3).items.map(\.id) == ["s|0", "s|1", "s|2"])
    }

    @Test func roundTripsThroughTheFile() throws {
        let dir = try tempDirectory()
        let art = Artwork(url: URL(string: "https://upload.example/face.jpg")!)
        let snapshot = TopShelfSnapshot.make(from: [episode("a|1", art: art), episode("b|2")])
        try snapshot.write(to: dir)
        #expect(TopShelfSnapshot.read(from: dir)?.items == snapshot.items)
    }

    @Test func nothingWrittenReadsAsNil() throws {
        #expect(TopShelfSnapshot.read(from: try tempDirectory()) == nil)
    }

    @Test func nothingInProgressMeansNoContent() throws {
        let dir = try tempDirectory()
        try TopShelfSnapshot.make(from: []).write(to: dir)
        #expect(TopShelfSnapshot.shelf(from: TopShelfSnapshot.read(from: dir)) == nil)
        #expect(TopShelfSnapshot.shelf(from: nil) == nil)
        #expect(TopShelfSnapshot.shelf(from: TopShelfSnapshot.make(from: [episode("a|1")]))?.count == 1)
    }

    @Test func aCreditedSeriesPortraitDetailMayNotShowIsLeftOffTheShelf() {
        let free = Artwork(url: URL(string: "https://upload.example/a.jpg")!)
        let credited = Artwork(url: URL(string: "https://upload.example/b.jpg")!, credit: "Author, CC BY-SA 3.0")
        let items = TopShelfSnapshot.make(from: [episode("a|1", art: free), episode("b|2", art: credited), episode("c|3")]).items
        #expect(items[0].artURL != nil)
        #expect(items[1].artURL == nil)
        #expect(items[2].artURL == nil)
    }

    /// tvOS-DESIGN §9.3: select opens Detail, which credits its heading face,
    /// so that face rides the shelf even when its license asks for a credit.
    @Test func theFaceDetailCreditsRidesTheShelf() {
        let credited = Artwork(url: URL(string: "https://upload.example/b.jpg")!, credit: "Author, CC BY-SA 3.0")
        let other = Artwork(url: URL(string: "https://upload.example/c.jpg")!)
        let faces = ["b|2": Face(name: "B. Person", art: credited), "c|3": Face(name: "C. Person", art: other)]
        let items = TopShelfSnapshot.make(from: [episode("a|1"), episode("b|2", art: credited),
                                                 episode("c|3", art: credited)], pageFaces: faces).items
        #expect(items[0].artURL == nil)
        #expect(items[1].artURL == credited.url(pixels: 500))
        #expect(items[2].artURL == other.url(pixels: 500), "Detail's face wins over the series'")
    }

    @Test func aLabelFileNameIsStableAndSafeForAnyId() {
        let name = TopShelfSnapshot.labelFileName(for: "gangbusters|1954-08-02")
        #expect(name == TopShelfSnapshot.labelFileName(for: "gangbusters|1954-08-02"))
        #expect(!name.contains("/") && !name.contains("|") && name.hasSuffix(".png"))
        #expect(name != TopShelfSnapshot.labelFileName(for: "gangbusters/1954-08-02"), "two ids never share a file")
    }

    @Test func theLinkOpensTheEpisode() {
        let ids = ["gangbusters|1954-08-02", "a/b|c d"]
        for id in ids {
            let link = TopShelfSnapshot.link(forEpisode: id)
            #expect(link.scheme == "eardrama")
            #expect(DeepLink.parse(link) == .episode(id))
        }
    }

    @Test func playOnAContinueItemResumesIt() {
        for id in ["gangbusters|1954-08-02", "a/b|c d"] {
            #expect(DeepLink.parse(TopShelfSnapshot.link(playing: id)) == .play(id))
        }
    }

    @Test func theLabelNamesSeriesThenEpisode() {
        let items = TopShelfSnapshot.make(from: [episode("a|1"), episode("b|2", series: "Dragnet", title: nil)]).items
        #expect(items[0].label == "Suspense: Cabin B-13")
        #expect(items[1].label == "Dragnet: \(AirDate.medium("1950-01-01"))")
    }

    @Test func theTimeLeftRidesTheLabelAndAnOlderFileStillReads() throws {
        let snapshot = TopShelfSnapshot.make(from: [episode("a|1"), episode("b|2")], left: ["a|1": "15 min left"])
        #expect(snapshot.items[0].label == "Suspense: Cabin B-13 \u{00B7} 15 min left")
        #expect(snapshot.items[1].label == "Suspense: Cabin B-13")
        let old = #"{"items":[{"id":"a|1","title":"T","series":"S","link":"eardrama://episode/a%7C1"}]}"#
        let read = try JSONDecoder().decode(TopShelfSnapshot.self, from: Data(old.utf8))
        #expect(read.items[0].left == nil)
    }

    @Test func aListNobodyRefreshedLeavesTheShelf() throws {
        let dir = try tempDirectory()
        let then = Date(timeIntervalSince1970: 1_000_000)
        try TopShelfSnapshot.make(from: [episode("a|1")]).write(to: dir, now: then)
        let read = TopShelfSnapshot.read(from: dir)
        #expect(TopShelfSnapshot.shelf(from: read, now: then + TopShelfSnapshot.shelfLife - 60)?.count == 1)
        #expect(TopShelfSnapshot.shelf(from: read, now: then + TopShelfSnapshot.shelfLife + 60) == nil)
    }
}
