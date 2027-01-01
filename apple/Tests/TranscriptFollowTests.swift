import Foundation
import Testing

// The words follow the voice (WEB-DESIGN §4.5a), held to catalog/tests/golden/transcript_follow.json with the web
// and Android.

struct TranscriptFollowTests {
    private struct Golden: Decodable {
        struct Line: Decodable { let ms: Int64; let line: Int?; let why: String }
        struct Copy: Decodable { let transcript: String; let playing: String; let follow: Bool; let why: String }
        struct Caption: Decodable { let line: Int?; let count: Int; let show: [Int] }
        struct Paragraph: Decodable { let line: Int; let paragraph: Int }
        let starts_ms: [Int64]
        let line: [Line]
        let copy: [Copy]
        let caption: [Caption]
        let paragraph: [Paragraph]
    }

    private static func golden() throws -> Golden {
        let root = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        let data = try Data(contentsOf: root.appendingPathComponent("catalog/tests/golden/transcript_follow.json"))
        return try JSONDecoder().decode(Golden.self, from: data)
    }

    // MEASURES (feature): the line lit while an episode plays is the line being said; a gap keeps it and a seek back moves it
    // IF RED (2): hold the merge; the transcript would light the wrong words
    // SEEN RED: apple/Core/Catalog/TranscriptFollow.swift: `if start > ms { break }` -> `if start >= ms { break }`
    @Test func theLineLitIsTheLineBeingSaid() throws {
        let g = try Self.golden()
        for c in g.line { #expect(TranscriptFollow.line(starts: g.starts_ms, at: c.ms) == c.line, "\(c.ms) ms, \(c.why)") }
    }

    // MEASURES (feature): on another copy of the broadcast the text stays still
    // IF RED (2): hold the merge; words would be lit against a recording they were never read from
    // SEEN RED: apple/Core/Catalog/TranscriptFollow.swift: `return read == stem(playing, ending: nil)` -> `return !read.isEmpty`
    @Test func onlyTheCopyTheWordsWereReadFromIsFollowed() throws {
        for c in try Self.golden().copy {
            #expect(TranscriptFollow.sameCopy(transcript: c.transcript, playing: c.playing) == c.follow, "\(c.why)")
        }
    }

    // MEASURES (feature): a TV shows the line said and the one after it, and its reader lights the paragraph holding it
    // IF RED (2): hold the merge; captions would show the wrong two lines
    // SEEN RED: apple/Core/Catalog/TranscriptFollow.swift: `[line, line + 1]` -> `[line - 1, line]`
    @Test func aTVShowsTwoLinesAndFollowsByParagraph() throws {
        let g = try Self.golden()
        for c in g.caption { #expect(TranscriptFollow.caption(line: c.line, count: c.count) == c.show) }
        for c in g.paragraph { #expect(TranscriptFollow.paragraph(of: c.line) == c.paragraph) }
    }
}
