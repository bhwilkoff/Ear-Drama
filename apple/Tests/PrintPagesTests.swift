import CoreGraphics
import Foundation
import PDFKit
import Testing

// A script on paper (PLAYS-DESIGN §2.17, B24): the same pages as the web (js/print.test.js) from the same golden,
// then drawn as a PDF and read back.

nonisolated private let printRoot = URL(fileURLWithPath: #filePath)
    .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()

nonisolated private struct PrintGolden: Decodable {
    struct Page: Decodable { let lines: [String]; let foot: String }
    struct Case: Decodable {
        let name: String
        let script: String
        let part: String?
        let cast: [String: String]
        let width: Int
        let height: Int
        let pages: [Page]
    }
    let scripts: [String: Script]
    let cases: [Case]

    struct Script: Decodable {
        struct Line: Decodable { let id: String; let kind: ScriptLine.Kind; let role: String?; let parts: [LinePart]?; let source: String? }
        struct Section: Decodable { let line: String; let source: String }
        struct Author: Decodable { let display: String }
        struct Role: Decodable { let name: String }
        let title: String
        let authors: [Author]
        let roles: [Role]
        let sections: [Section]?
        let lines: [Line]
    }

    /// The golden's script as the catalog's file would hold it.
    func script(_ key: String) throws -> PlayScript {
        let s = try #require(scripts[key])
        let encoder = JSONEncoder()
        func json<T: Encodable>(_ v: T) throws -> Any { try JSONSerialization.jsonObject(with: encoder.encode(v), options: .fragmentsAllowed) }
        let object: [String: Any] = [
            "id": key, "revision": "1", "kind": "play", "title": s.title,
            "authors": s.authors.map { ["name": $0.display, "display": $0.display] },
            "source": ["name": "x", "url": "https://x"], "rights": ["bucket": "x", "evidence": [Any]()],
            "roles": s.roles.map { ["name": $0.name, "lines": 1, "words": 1] },
            "sections": (s.sections ?? []).map { ["line": $0.line, "source": $0.source] },
            "lines": try s.lines.map { l -> [String: Any] in
                var out: [String: Any] = ["id": l.id, "kind": l.kind.rawValue]
                if let role = l.role { out["role"] = role }
                if let parts = l.parts { out["parts"] = try json(parts) }
                if let source = l.source { out["source"] = source }
                return out
            },
        ]
        return try JSONDecoder().decode(PlayScript.self, from: JSONSerialization.data(withJSONObject: object))
    }
}

private func golden() throws -> PrintGolden {
    try JSONDecoder().decode(PrintGolden.self,
                             from: Data(contentsOf: printRoot.appendingPathComponent("catalog/tests/golden/print_pages.json")))
}

struct PrintPagesTests {
    // MEASURES (feature): a script printed from an iPhone, iPad or Mac breaks and reads as the web's does
    // IF RED (2): hold the merge; two people at one table would hold different pages
    // SEEN RED: apple/Core/Plays/PrintPages.swift: `if lines.count <= height { flush();` -> `if false { flush();`
    @Test func thePagesAreTheWebs() throws {
        let g = try golden()
        for c in g.cases {
            let got = PrintPages.pages(try g.script(c.script), part: c.part.map(PartID.init(rawValue:)),
                                       cast: Dictionary(uniqueKeysWithValues: c.cast.map { (PartID(rawValue: $0.key), $0.value) }),
                                       width: c.width, height: c.height)
            #expect(got == c.pages.map { PrintPage(lines: $0.lines, foot: $0.foot) }, "\(c.name)")
        }
    }

    // MEASURES (feature): the PDF that goes to the printer holds a sheet for every page, with the words on it
    // IF RED (2): fix before merging; Print would give blank or missing sheets
    // SEEN RED: apple/Core/Plays/PrintPages.swift: `where !line.isEmpty { draw(line, row: i) }` -> `where line.isEmpty { draw(line, row: i) }`
    @Test func thePDFReadsBack() throws {
        let data = try Data(contentsOf: printRoot.appendingPathComponent("catalog/plays/castable-scripts.json"))
        let scripts = try JSONDecoder().decode(CastableLibrary.self, from: data).scripts
        let script = try #require(scripts.first { !($0.sections ?? []).isEmpty && $0.lines.count > 200 })
        let pages = PrintPages.pages(script)
        #expect(pages.allSatisfy { $0.lines.count <= PrintPages.height && $0.lines.allSatisfy { $0.unicodeScalars.count <= PrintPages.width } })
        let pdf = try #require(PrintPages.pdf(pages, paper: CGSize(width: 612, height: 792)))
        let document = try #require(PDFDocument(data: pdf))
        #expect(document.pageCount == pages.count)
        let first = try #require(document.page(at: 0)?.string)
        // The foot carries the title, so the words asked for are the body's.
        let missing = pages[0].lines.joined(separator: " ").split(separator: " ").filter { !first.contains($0) }
        #expect(missing.isEmpty, "\(missing.prefix(5))")
        let last = try #require(document.page(at: document.pageCount - 1)?.string)
        #expect(last.contains("\(pages.count) of \(pages.count)"))
    }
}
