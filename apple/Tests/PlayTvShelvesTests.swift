import Foundation
import Testing

// The Apple TV's Browse > Plays shelves from `library/tv.json` (contract §4.1, B36): the slim file decodes, the same rail
// code over it draws the shelves it would over the index, the copy kept on the device answers with no network, a library
// with no tv.json reads as none (the caller then reads the index), and an empty or broken file is never taken for shelves.

nonisolated private func tvRow(_ id: String, _ extra: String = "") -> String {
    #"{"id":"\#(id)","title":"Play \#(id)","kind":"stage","voices":3,"cast":[9,5,2],"minutes":12,"authors":["A. Author"]\#(extra)}"#
}

nonisolated private func tvFile(count: Int = 40) -> Data {
    Data(#"""
    {"format":1,"count":\#(count),"editor":[{"id":"ed","title":"Editor's pick","by":"Me","count":3,"plays":["p3","p4","p5"]}],
     "data":[{"id":"ten-minutes","title":"Ten minutes or less","count":30,"plays":["p1","p2"]},
             {"id":"two-voices","title":"Plays for two voices","count":12,"plays":["p6"]}],
     "plays":[\#(tvRow("p1", #","picture":{"url":"https://example.org/w.jpg","width":800,"height":600,"kind":"work"}"#)),\#(tvRow("p2")),\#(tvRow("p3")),\#(tvRow("p4")),\#(tvRow("p5")),\#(tvRow("p6"))]}
    """#.utf8)
}

nonisolated private func scratch() -> URL {
    FileManager.default.temporaryDirectory.appending(path: "tv-shelves-\(UUID().uuidString)", directoryHint: .isDirectory)
}

struct PlayTvShelvesTests {
    @Test func theSlimFileDecodesAndDrawsTheShelves() throws {
        let doc = try JSONDecoder().decode(PlayTvDoc.self, from: tvFile())
        #expect(doc.count == 40 && doc.plays.count == 6)
        let rails = FindCore.rails(doc.plays, doc.collections, per: 16, scenes: false, ids: FindCore.tvIDs(doc.collections))
        #expect(rails.map(\.id) == ["ed", "ten-minutes", "two-voices"], "the editor's shelf, then the data shelves in order")
        #expect(rails.map(\.count) == [3, 30, 12], "a shelf's count is the whole collection's, not the ids it shows")
        #expect(rails[1].plays.map(\.id) == ["p1", "p2"])
        let tile = try #require(rails[1].plays.first)
        #expect(tile.voices == 3 && tile.minutes == 12 && tile.firstAuthor == "A. Author" && tile.windowPicture != nil)
    }

    @Test func aFetchedFileIsKeptAndReadWithNoNetwork() async throws {
        let cache = scratch()
        let fresh = try await PlayTvShelves.fetched(fetch: { path in path == "library/tv.json" ? tvFile() : nil }, cache: cache)
        #expect(fresh?.plays.count == 6)
        for _ in 0..<50 where PlayTvShelves.kept(cache: cache) == nil { try await Task.sleep(for: .milliseconds(20)) }
        let kept = try #require(PlayTvShelves.kept(cache: cache))
        #expect(kept.plays.map(\.id) == fresh?.plays.map(\.id))
    }

    @Test func aLibraryWithNoTvFileReadsAsNone() async throws {
        let cache = scratch()
        #expect(try await PlayTvShelves.fetched(fetch: { _ in nil }, cache: cache) == nil, "a 404 is none, not an error")
        #expect(PlayTvShelves.kept(cache: cache) == nil)
    }

    @Test func anEmptyOrBrokenFileIsNeverTakenForShelves() async throws {
        let cache = scratch()
        let empty = Data(#"{"format":1,"count":0,"editor":[],"data":[],"plays":[]}"#.utf8)
        #expect(try await PlayTvShelves.fetched(fetch: { _ in empty }, cache: cache) == nil)
        #expect(try await PlayTvShelves.fetched(fetch: { _ in Data("not json".utf8) }, cache: cache) == nil)
        try FileManager.default.createDirectory(at: cache, withIntermediateDirectories: true)
        try Data("not json".utf8).write(to: cache.appending(path: "tv.json"))
        #expect(PlayTvShelves.kept(cache: cache) == nil, "a damaged kept copy falls through to the network")
    }

    @Test func aFetchThatFailsThrowsSoTheCallerCanSayItDidNotLoad() async {
        struct Offline: Error {}
        await #expect(throws: Offline.self) {
            _ = try await PlayTvShelves.fetched(fetch: { _ in throw Offline() }, cache: scratch())
        }
    }
}
