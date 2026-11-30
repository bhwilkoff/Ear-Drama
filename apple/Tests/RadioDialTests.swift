import Foundation
import Testing

/// The dial's printing (RADIOS-DESIGN §2.6) held to the web's own answers: catalog/tests/golden/radio_dial.json,
/// written by tools/radio_dial_golden.mjs from js/radio-core.js, read straight from the repo as RadioDialTest.kt reads
/// it. Names exactly; every label's text, face and arc side exactly and its place within the file's tolerance. Then the
/// web's scale-fit rule measured natively (separating axes, independent of the segment test RadioDial drops with): no
/// label crosses its dial's ground or a tick.
///
/// Negative controls run on every pass: a label moved one unit, and the naming rule dropped (each label its station's
/// whole name, "TONIGHT IN 1941"), must each be seen by the comparator; a numeral set on its own tick must cross it.
struct RadioDialTests {
    private static let repo = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
        .deletingLastPathComponent()

    private static let golden: [String: Any] = {
        let raw = (try? Data(contentsOf: repo.appendingPathComponent("catalog/tests/golden/radio_dial.json"))) ?? Data()
        return ((try? JSONSerialization.jsonObject(with: raw)) as? [String: Any]) ?? [:]
    }()

    private static let data: RadioData? = {
        guard let raw = try? Data(contentsOf: repo.appendingPathComponent("design-radios.json")) else { return nil }
        return RadioData.parse(raw)
    }()

    private static var cases: [[String: Any]] { golden["cases"] as? [[String: Any]] ?? [] }
    private static var tolerance: Double { (golden["tolerance"] as? NSNumber)?.doubleValue ?? 0.01 }
    private static func num(_ v: Any?) -> Double { (v as? NSNumber)?.doubleValue ?? .nan }

    private static func radio(_ c: [String: Any]) -> RadioData.Radio? {
        guard var r = data?.radios[c["radio"] as? String ?? ""] else { return nil }
        let size = num(c["size"])
        r.layers = r.layers.map { l in
            guard l.kind == "scale" else { return l }
            var s = l
            s.size = size
            return s
        }
        return r
    }

    private static func marks(_ c: [String: Any]) -> [RadioSpec.Mark] {
        (c["marks"] as? [[String: Any]] ?? []).map { RadioSpec.Mark(at: num($0["at"]), text: $0["text"] as? String) }
    }

    /// The differences between what a port printed and what the web printed, empty when they agree.
    static func diff(_ got: [RadioDial.Label], _ want: [[String: Any]], tol: Double) -> [String] {
        if got.count != want.count { return ["\(got.count) labels (\(got.map(\.text))), wanted \(want.count) (\(want.map { $0["text"] as? String ?? "" }))"] }
        var out: [String] = []
        for (g, w) in zip(got, want) {
            if g.text != w["text"] as? String { out.append("text \(g.text), wanted \(w["text"] ?? "")") }
            if g.font != w["font"] as? String { out.append("\(g.text) font \(g.font), wanted \(w["font"] ?? "")") }
            for (k, v) in [("at", g.at), ("x", g.x), ("y", g.y), ("rot", g.rot), ("w", g.w), ("h", g.h)] where abs(v - num(w[k])) > tol {
                out.append("\(g.text) \(k) \(v), wanted \(num(w[k]))")
            }
            let wa = w["arc"] as? [String: Any]
            if (g.arc == nil) != (wa == nil) { out.append("\(g.text) arc \(g.arc == nil ? "none" : "set"), wanted the other") }
            if let a = g.arc, let wa {
                if a.flip != (wa["flip"] as? Bool ?? false) { out.append("\(g.text) flip \(a.flip)") }
                if abs(a.a0 - num(wa["a0"])) > tol || abs(a.r - num(wa["r"])) > tol { out.append("\(g.text) arc a0/r \(a.a0)/\(a.r)") }
            }
        }
        return out
    }

    @Test func goldenIsRead() {
        #expect(Self.data != nil)
        #expect(Self.cases.count >= 100)
        #expect(!(Self.golden["names"] as? [Any] ?? []).isEmpty)
    }

    @Test func dialNamesMatchTheWeb() {
        for n in Self.golden["names"] as? [[String: Any]] ?? [] {
            #expect(RadioDial.dialName(n["in"] as? String) == n["want"] as? String, "dialName(\(n["in"] ?? ""))")
        }
    }

    @Test func labelsMatchTheWeb() {
        var seen = 0
        for c in Self.cases {
            guard let r = Self.radio(c) else { Issue.record("no radio for \(c["name"] ?? "")"); continue }
            let want = c["want"] as? [[String: Any]] ?? []
            let d = Self.diff(RadioDial.labels(r, marks: Self.marks(c)), want, tol: Self.tolerance)
            #expect(d.isEmpty, "\(c["name"] ?? ""): \(d.prefix(4).joined(separator: "; "))")
            seen += want.count
        }
        #expect(seen > 300)
    }

    @Test func comparatorSeesDrift() throws {
        let c = try #require(Self.cases.first { ($0["want"] as? [Any])?.count ?? 0 > 1 && ($0["name"] as? String ?? "").contains("stations") })
        let r = try #require(Self.radio(c))
        let want = c["want"] as? [[String: Any]] ?? []
        var moved = RadioDial.labels(r, marks: Self.marks(c))
        moved[0].x += 1
        #expect(!Self.diff(moved, want, tol: Self.tolerance).isEmpty, "a label moved one unit went unseen")
        // the naming rule dropped: each label its station's whole name
        let raw = RadioDial.labels(r, marks: Self.marks(c)).map { l in
            RadioDial.Label(at: l.at, text: (Self.marks(c).first { $0.at == l.at }?.text ?? "").uppercased(), x: l.x, y: l.y,
                            rot: l.rot, w: l.w, h: l.h, font: l.font, arc: l.arc)
        }
        #expect(!Self.diff(raw, want, tol: Self.tolerance).isEmpty, "a raw station name went unseen")
    }

    // The web's no-crossing check (tools/test_radio_scale_fit.mjs), natively.
    private static func axes(_ q: [[Double]]) -> [[Double]] {
        q.indices.map { i in let p = q[i], r = q[(i + 1) % q.count]; return [p[1] - r[1], r[0] - p[0]] }
    }
    static func overlap(_ a: [[Double]], _ b: [[Double]]) -> Bool {
        for ax in axes(a) + axes(b) {
            let pa = a.map { $0[0] * ax[0] + $0[1] * ax[1] }, pb = b.map { $0[0] * ax[0] + $0[1] * ax[1] }
            if pa.max()! <= pb.min()! || pb.max()! <= pa.min()! { return false }
        }
        return true
    }
    static func crossings(_ r: RadioData.Radio, _ labels: [RadioDial.Label], _ marks: [RadioSpec.Mark]) -> [String] {
        guard let sc = r.scale else { return [] }
        let bezel = RadioDial.bezelOf(r, sc)
        var out: [String] = []
        for l in labels {
            let quads = RadioDial.labelQuads(l)
            if let bezel, !quads.allSatisfy({ $0.allSatisfy { RadioDial.inside($0, bezel) } }) { out.append("\(l.text) crosses the dial's edge") }
            if marks.contains(where: { m in quads.contains { overlap($0, RadioDial.tickOf(sc, m.at)) } }) { out.append("\(l.text) crosses a tick") }
        }
        return out
    }

    @Test func noLabelCrossesTheBezelOrATick() throws {
        for c in Self.cases {
            guard let r = Self.radio(c) else { continue }
            let m = Self.marks(c)
            let x = Self.crossings(r, RadioDial.labels(r, marks: m), m)
            #expect(x.isEmpty, "\(c["name"] ?? ""): \(x.prefix(3).joined(separator: "; "))")
        }
        // control: every numeral set on its own tick must be seen crossing it
        let c = try #require(Self.cases.first { ($0["name"] as? String ?? "").hasPrefix("cathedral episode 1740") })
        let r = try #require(Self.radio(c))
        let sc = try #require(r.scale)
        let onTicks = RadioDial.labels(r, marks: Self.marks(c)).map { l -> RadioDial.Label in
            var o = l
            let p = RadioDial.scalePt(sc, l.at, sc.r + sc.tick / 2)
            o.x = p[0]; o.y = p[1]
            return o
        }
        #expect(Self.crossings(r, onTicks, Self.marks(c)).count >= onTicks.count, "labels on their ticks were not seen crossing")
    }
}
