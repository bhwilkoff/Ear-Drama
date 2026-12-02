import Foundation
import Testing

// A role's display name on the cast sheet (catalog DECISIONS 051, BACKLOG B37): the golden every stack runs
// (catalog/tests/golden/role_display.json). The part id stays the label; only the title a person reads changes.
struct RoleDisplayTests {
    private static let golden: [String: Any] = {
        var dir = URL(fileURLWithPath: #filePath).resolvingSymlinksInPath().deletingLastPathComponent()
        for _ in 0..<8 {
            let f = dir.appendingPathComponent("catalog/tests/golden/role_display.json")
            if let data = try? Data(contentsOf: f), let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] { return json }
            dir = dir.deletingLastPathComponent()
        }
        return [:]
    }()

    private func script(_ c: [String: Any]) throws -> PlayScript {
        let lines: [[String: Any]] = (c["lines"] as? [[String]] ?? []).map { l in
            l[1] == "speech" ? ["id": l[0], "kind": "speech", "role": l[2], "parts": [["say": "x"]]]
                             : ["id": l[0], "kind": "direction", "source": "x"]
        }
        let doc: [String: Any] = ["id": "gut-1", "revision": "r", "kind": "stage", "title": "T", "authors": [],
                                  "source": ["name": "s", "url": "u"], "rights": ["bucket": "b", "evidence": []],
                                  "lines": lines, "roles": c["roles"] ?? []]
        return try JSONDecoder().decode(PlayScript.self, from: JSONSerialization.data(withJSONObject: doc))
    }

    /// What is wrong with one case; empty when the cast sheet's titles are the case's.
    private func run(_ c: [String: Any]) throws -> [String] {
        let got = try script(c).castParts.map { [$0.id.rawValue, $0.title] }
        let want = c["titles"] as? [[String]] ?? []
        return got == want ? [] : ["want \(want), got \(got)"]
    }

    @Test func theGoldenOfEveryStackAndItsControl() throws {
        let cases = Self.golden["cases"] as? [[String: Any]] ?? []
        #expect(cases.count >= 4, "the golden file is found")
        for c in cases { #expect(try run(c) == [], "\(c["name"] ?? "")") }
        #expect(try !run(Self.golden["control"] as? [String: Any] ?? [:]).isEmpty, "the control is wrong on purpose and is found wrong")
    }

    @Test func theIdIsTheLabelAndAScopedScriptKeepsTheName() throws {
        let c = (Self.golden["cases"] as? [[String: Any]] ?? [])[0]
        let s = try script(c)
        #expect(s.castParts.first?.id == .role("DEM"), "takes and saved productions key on the label")
        #expect(s.title(of: .role("DEM")) == "DEMEA" && s.title(of: .role("MIC")) == "MIC" && s.title(of: .sound) == "Sound")
        #expect(PartID.role("DEM").title == "DEM", "an id alone reads as before")
        let cut = s.scoped(to: ProductionRange(from: "L1", to: "L2"))
        #expect(cut.castParts.first?.title == "DEMEA", "a scene's cast sheet names the part in full too")
    }
}
