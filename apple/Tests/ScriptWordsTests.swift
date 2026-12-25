import Foundation
import Testing
@testable import EarDrama

// MARK: - Words (bible B8), over the golden every stack runs

@Suite struct ScriptWordsTests {
    private func data(_ path: String) throws -> Data {
        var dir = URL(fileURLWithPath: #filePath).resolvingSymlinksInPath().deletingLastPathComponent()
        while !FileManager.default.fileExists(atPath: dir.appendingPathComponent("catalog/plays").path) { dir = dir.deletingLastPathComponent() }
        return try Data(contentsOf: dir.appendingPathComponent(path))
    }

    private struct Golden: Decodable {
        struct Word: Decodable { let id: String; let forms: [String]; let kinds: [String]?; let opens: Bool? }
        struct Line: Decodable { let kind: ScriptLine.Kind; let role: String?; let parts: [LinePart]?; let source: String? }
        struct Case: Decodable { let name: String; let kind: String; let lines: [Line]; let expect: [String] }
        struct Selection: Decodable { let selected: String; let expect: String? }
        let words: [Word]
        let cases: [Case]
        let selections: [Selection]
        let selections_use: [String]
    }

    // EXPECTS: docs/PLAYS-DESIGN.md "Contents ends with a Words"
    // MEASURES (function): a script lists only the craft words it prints outside what characters say, and a selection is only one of those
    // IF RED (2): hold the merge; a word would be listed for the wrong script, or "exit" in dialogue would be taught as a stage direction
    // SEEN RED: apple/Core/Plays/ScriptReading.swift: `where !piece.isSaid { cues` -> `{ cues`
    @Test func theGoldenCases() throws {
        let g = try JSONDecoder().decode(Golden.self, from: data("catalog/tests/golden/script_words.json"))
        let all = CraftWords(books: [.init(key: "b", author: "", title: "", year: 0)], passages: [],
                             words: g.words.map { .init(id: $0.id, term: $0.id, forms: $0.forms, book: "b", page: "", image: "", text: "",
                                                        kinds: $0.kinds, opens: $0.opens) })
        #expect(g.cases.count > 8)
        for c in g.cases {
            let lines = c.lines.enumerated().map { i, l in ScriptLine(id: "l\(i)", kind: l.kind, role: l.role, parts: l.parts, source: l.source) }
            #expect(all.wordsIn(kind: c.kind, lines: lines).map(\.id) == c.expect, "\(c.name)")
        }
        let used = (all.words ?? []).filter { g.selections_use.contains($0.id) }
        for s in g.selections { #expect(CraftWords.wordFor(used, s.selected)?.id == s.expect, "\(s.selected)") }
    }

    // EXPECTS: docs/CATALOG-CONTRACT.md "`words` (bible B8"
    // MEASURES (function): the words that ship decode, join their books, and cite a page
    // IF RED (2): hold the merge; the Words section would be silently empty on Apple
    // SEEN RED: apple/Core/Plays/ScriptReading.swift: `\(b.year), p. ` -> `\(b.year), pp. `
    @Test func theShippedWords() throws {
        let w = try JSONDecoder().decode(CraftWords.self, from: data("catalog/plays/craft-words.json"))
        let lines = [ScriptLine(id: "a", kind: .direction, source: "Exeunt.")]
        let found = w.wordsIn(kind: "stage", lines: lines)
        #expect(found.map(\.id) == ["exeunt"])
        #expect(found.first.map { w.citation($0) }?.hasSuffix("1898, p. 524") == true)
    }
}
