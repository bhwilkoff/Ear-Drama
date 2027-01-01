import Foundation
import Testing

/// Record's Yours (design review 1.3.30): two rows then "All N", and rows of one play told apart by how far a part got.
/// Seen to fail on the old behavior (every row; no All).
@Suite("YoursRows")
struct YoursRowsTests {
    // MEASURES (design): a person sees their two newest ear dramas on Record, then "All N", with Today's Scene still near
    // IF RED (2): fix before merging; old dramas bury the rest of Record again
    // SEEN RED: apple/Core/Plays/ProductionProgress.swift: `Array(rows.prefix(2))` -> `Array(rows)`
    // EXPECTS: docs/iOS-DESIGN.md "Yours is two rows, then All N"
    @Test func yoursIsTheTwoNewestThenAll() {
        #expect(ProductionProgress.shown(["a", "b", "c", "d"]) == ["a", "b"])
        #expect(ProductionProgress.allLabel(4) == "All 4")
        #expect(ProductionProgress.allLabel(2) == nil)
    }

    // MEASURES (feature): a row says which part was recorded last and how far it got, so two of one play can be told apart
    // IF RED (2): fix before merging; a person would open or delete the wrong one
    // SEEN RED: apple/Core/Plays/ProductionProgress.swift: `.max { $0.created < $1.created }` -> `.min { $0.created < $1.created }`
    @Test func aRowNamesThePartLastRecorded() {
        let lines = [("l1", "MOLLY"), ("l2", "FIBBER"), ("l3", "MOLLY"), ("l4", "FIBBER"), ("l5", "FIBBER")]
            .map { ScriptLine(id: $0.0, kind: .speech, role: $0.1, parts: [.say("Words.")]) }
        let script = PlayScript(id: "gut-0", revision: "r1", kind: "radio", title: "Good Grammar", authors: [],
                                source: .init(name: "Fixture", url: "https://example.org"),
                                rights: .init(bucket: "script_source_cleared", evidence: []), roles: [], lines: lines)
        func take(_ line: String, _ role: String, _ seconds: Double) -> Take {
            Take(id: line, lineID: line, part: .role(role), file: "\(line).flac", created: Date(timeIntervalSince1970: seconds),
                 frames: 4_800, sampleRate: 48_000, capture: .direct, heard: [:], loudness: -16, peak: 0.5, bleed: false)
        }
        var p = Production(script: script)
        p.add(take("l1", "MOLLY", 1))
        p.add(take("l2", "FIBBER", 2))
        #expect(ProductionProgress.row(p, script: script) == "FIBBER, 1 of 3 lines")
    }
}
