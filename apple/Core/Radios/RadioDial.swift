import Foundation

/// The dial's printing (RADIOS-DESIGN §2.6), the Swift port of `RadioCore.dialName` and `RadioCore.dialLabels` in
/// js/radio-core.js: pure, so `RadioDialTests` holds it to catalog/tests/golden/radio_dial.json, written by the web's
/// own code (tools/radio_dial_golden.mjs), as RadioDialTest.kt holds the Kotlin port. Change all three the same day.
enum RadioDial {
    struct Arc: Equatable, Sendable {
        let c: [Double]
        let r: Double
        let a0: Double
        let flip: Bool
    }

    /// One printed label in the radio's units: its center, turn, box, the face it is set in, and on an arc the curve it
    /// follows. `at` is its mark's place on the scale even when an end label slid inward to fit.
    struct Label: Equatable, Sendable {
        let at: Double
        let text: String
        var x: Double, y: Double, rot: Double, w: Double, h: Double
        let font: String
        var arc: Arc?

        /// The letter spacing, in em: capitals 0.12, numerals 0.06 (§2.6 rule 2).
        var tracking: Double { RadioDial.tracking(text) }
    }

    private static let glyphs = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ &'-.")
    private static let adv: [String: [Double]] = [
        "dial": [354, 240, 363, 352, 351, 342, 342, 307, 340, 342, 389, 364, 358, 372, 327, 301, 363, 380, 188, 212, 375, 295, 484,
                 395, 358, 352, 358, 357, 338, 332, 368, 362, 512, 374, 358, 316, 154, 423, 151, 217, 157],
        "dial-geo": [625, 474, 604, 576, 629, 597, 614, 556, 579, 614, 690, 601, 691, 701, 571, 521, 791, 744, 275, 276, 619, 481,
                     843, 783, 803, 578, 820, 595, 579, 504, 656, 690, 1020, 608, 601, 575, 300, 706, 294, 215, 309],
    ]
    private static let cap: [String: Double] = ["dial": 0.735, "dial-geo": 0.7]

    /// The bundled faces' PostScript names: League Gothic (`dial`) and Jost (`dial-geo`), OFL subsets in Resources/Fonts.
    static func postScriptName(_ font: String) -> String { font == "dial-geo" ? "Jost-Regular" : "LeagueGothic-Regular" }

    static func fontOf(_ sc: RadioData.Layer) -> String { sc.font == "dial-geo" ? "dial-geo" : "dial" }

    static func isNumeral(_ t: String) -> Bool { !t.isEmpty && t.unicodeScalars.allSatisfy { $0.value >= 48 && $0.value <= 57 } }

    /// A station's dial name: its first word in capitals ("Tonight in 1943" -> TONIGHT); numerals stay numerals.
    static func dialName(_ text: String?) -> String {
        let t = (text ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if isNumeral(t) { return t }
        let first = t.split(whereSeparator: { $0.isWhitespace }).first.map(String.init) ?? ""
        let allowed = Set("ABCDEFGHIJKLMNOPQRSTUVWXYZ&'.-".unicodeScalars)
        return String(String.UnicodeScalarView(first.uppercased().unicodeScalars.filter { allowed.contains($0) }))
    }

    static func tracking(_ t: String) -> Double { isNumeral(t) ? 0.06 : 0.12 }

    static func labelWidth(_ t: String, font: String, size: Double) -> Double {
        let table = adv[font] ?? adv["dial"]!
        var em = 0.0
        for ch in t {
            if let i = glyphs.firstIndex(of: ch) { em += table[i] / 1000 } else { em += 0.5 }
        }
        return (em + tracking(t) * Double(max(0, t.count - 1))) * size
    }

    /// A path's points, curves flattened at 12 steps (the grammar of §2.2: absolute M L C Q Z).
    static func pathPoints(_ d: String) -> [[Double]]? {
        let tk = d.replacingOccurrences(of: ",", with: " ").split(whereSeparator: { $0.isWhitespace }).map(String.init)
        var pts: [[Double]] = []
        var i = 0
        var p = [0.0, 0.0]
        func n(_ k: Int) -> Double { k < tk.count ? Double(tk[k]) ?? .nan : .nan }
        while i < tk.count {
            let c = tk[i]
            if c == "M" || c == "L" {
                p = [n(i + 1), n(i + 2)]; pts.append(p); i += 3
            } else if c == "C" {
                let a = [n(i + 1), n(i + 2)], b = [n(i + 3), n(i + 4)], e = [n(i + 5), n(i + 6)]
                for k in 1...12 {
                    let t = Double(k) / 12, u = 1 - t
                    pts.append((0..<2).map { j in u * u * u * p[j] + 3 * u * u * t * a[j] + 3 * u * t * t * b[j] + t * t * t * e[j] })
                }
                p = e; i += 7
            } else if c == "Q" {
                let a = [n(i + 1), n(i + 2)], e = [n(i + 3), n(i + 4)]
                for k in 1...12 {
                    let t = Double(k) / 12, u = 1 - t
                    pts.append((0..<2).map { j in u * u * p[j] + 2 * u * t * a[j] + t * t * e[j] })
                }
                p = e; i += 5
            } else if c == "Z" {
                i += 1
                if i < tk.count { break }
            } else {
                return nil
            }
        }
        return pts
    }

    /// The ground a scale is printed on: the last layer before it in the scale's `face` material (§2.6).
    static func bezelOf(_ radio: RadioData.Radio, _ sc: RadioData.Layer) -> [[Double]]? {
        guard let i = radio.layers.firstIndex(where: { $0.kind == "scale" }) else { return nil }
        let face = sc.face
        guard let l = radio.layers[..<i].reversed().first(where: { $0.material == face && (!($0.d ?? "").isEmpty || $0.kind == "ellipse") })
        else { return nil }
        if l.kind == "ellipse" {
            let cx = l.cx ?? 0, rx = l.rx ?? 0
            return (0..<72).map { k in [cx + rx * cos(Double(k) * .pi / 36), l.cy + l.ry * sin(Double(k) * .pi / 36)] }
        }
        return pathPoints(l.d ?? "")
    }

    static func scalePt(_ sc: RadioData.Layer, _ t: Double, _ rr: Double = 0) -> [Double] {
        if sc.shape == "line" { return [sc.from[0] + (sc.to[0] - sc.from[0]) * t, sc.from[1] + (sc.to[1] - sc.from[1]) * t] }
        let a = (sc.fromDeg + (sc.toDeg - sc.fromDeg) * t) * .pi / 180
        return [sc.c[0] + rr * sin(a), sc.c[1] - rr * cos(a)]
    }

    static func labelBox(x: Double, y: Double, rot: Double, w: Double, h: Double) -> [[Double]] {
        let a = rot * .pi / 180, c = cos(a), s = sin(a), hw = w / 2, hh = h / 2
        return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map { q in [x + q[0] * c - q[1] * s, y + q[0] * s + q[1] * c] }
    }

    /// The quads a label covers: one box, or for a word set along an arc, short boxes each on its own tangent.
    static func labelQuads(_ l: Label, inset: Double = 0) -> [[[Double]]] {
        guard let arc = l.arc else { return [labelBox(x: l.x, y: l.y, rot: l.rot, w: l.w + 2 * inset, h: l.h + 2 * inset)] }
        let n = max(2, Int((l.w / (l.h * 0.8)).rounded(.up)))
        let span = ((l.w + 2 * inset) / arc.r) * (180 / .pi)
        return (0..<n).map { i in
            let a = arc.a0 + ((Double(i) + 0.5) / Double(n) - 0.5) * span, rad = a * .pi / 180
            return labelBox(x: arc.c[0] + arc.r * sin(rad), y: arc.c[1] - arc.r * cos(rad), rot: arc.flip ? a + 180 : a,
                            w: (l.w + 2 * inset) / Double(n) + 0.01, h: l.h + 2 * inset)
        }
    }

    static func inside(_ pt: [Double], _ poly: [[Double]]) -> Bool {
        var c = false
        var j = poly.count - 1
        for i in 0..<poly.count {
            let xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1]
            if (yi > pt[1]) != (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi { c.toggle() }
            j = i
        }
        return c
    }

    private static func cross(_ o: [Double], _ a: [Double], _ b: [Double]) -> Double {
        (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    }

    private static func segsMeet(_ p: [Double], _ q: [Double], _ r: [Double], _ s: [Double]) -> Bool {
        let d1 = cross(r, s, p), d2 = cross(r, s, q), d3 = cross(p, q, r), d4 = cross(p, q, s)
        return ((d1 > 0) != (d2 > 0)) && ((d3 > 0) != (d4 > 0))
    }

    static func boxesMeet(_ a: [[Double]], _ b: [[Double]]) -> Bool {
        for i in 0..<4 { for j in 0..<4 where segsMeet(a[i], a[(i + 1) % 4], b[j], b[(j + 1) % 4]) { return true } }
        return inside(a[0], b) || inside(b[0], a)
    }

    /// A tick as a thin box (3 units wide, as drawn).
    static func tickOf(_ sc: RadioData.Layer, _ at: Double) -> [[Double]] {
        let p: [Double], q: [Double]
        if sc.shape == "line" {
            let xy = scalePt(sc, at)
            p = [xy[0], xy[1] - sc.tick]; q = xy
        } else {
            p = scalePt(sc, at, sc.r); q = scalePt(sc, at, sc.r + sc.tick)
        }
        var len = hypot(q[0] - p[0], q[1] - p[1])
        if len == 0 { len = 1 }
        let nx = (q[1] - p[1]) / len * 1.5, ny = -(q[0] - p[0]) / len * 1.5
        return [[p[0] + nx, p[1] + ny], [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny], [p[0] - nx, p[1] - ny]]
    }

    /// Where a label sits: numerals upright on their tick, words along an arc's tangent, upright on a line.
    static func placeLabel(_ sc: RadioData.Layer, at markAt: Double, slidTo at: Double, text: String) -> Label {
        let font = fontOf(sc)
        let w = labelWidth(text, font: font, size: sc.size), h = (cap[font] ?? 0.735) * sc.size
        if sc.shape == "line" {
            let xy = scalePt(sc, at)
            return Label(at: markAt, text: text, x: xy[0], y: xy[1] + sc.textDy, rot: 0, w: w, h: h, font: font, arc: nil)
        }
        let xy = scalePt(sc, at, sc.textR)
        if isNumeral(text) { return Label(at: markAt, text: text, x: xy[0], y: xy[1], rot: 0, w: w, h: h, font: font, arc: nil) }
        let a0 = sc.fromDeg + (sc.toDeg - sc.fromDeg) * at
        // a word on the lower half of a round dial reads the right way up, its tops toward the center
        let flip = abs(a0) > 90
        return Label(at: markAt, text: text, x: xy[0], y: xy[1], rot: flip ? a0 + 180 : a0, w: w, h: h, font: font,
                     arc: Arc(c: sc.c, r: sc.textR, a0: a0, flip: flip))
    }

    /// Whether a placed label prints: inside its ground by `inset` and clear of every tick (rule 7).
    static func labelFits(_ sc: RadioData.Layer, _ bezel: [[Double]]?, _ marks: [RadioSpec.Mark], _ l: Label, inset: Double) -> Bool {
        if let bezel, !labelQuads(l, inset: inset).allSatisfy({ $0.allSatisfy { inside($0, bezel) } }) { return false }
        let quads = labelQuads(l)
        return !marks.contains { mk in
            let t = tickOf(sc, mk.at)
            return quads.contains { boxesMeet($0, t) }
        }
    }

    /// The labels a scale prints at its drawn size (§2.6): dial names, placed, dropped when they cross the ground's
    /// edge, a tick, or a kept neighbor. The first and last always print where they can: one that would cross the
    /// ground's edge slides along the scale toward the center until it fits; the last wins over its neighbor.
    static func labels(_ radio: RadioData.Radio, marks: [RadioSpec.Mark]) -> [Label] {
        guard let sc = radio.scale else { return [] }
        let bezel = bezelOf(radio, sc)
        var out: [Label] = []
        let gap = sc.size * 0.3
        for (i, m) in marks.enumerated() {
            guard let raw = m.text else { continue }
            let text = dialName(raw)
            if text.isEmpty { continue }
            var l = placeLabel(sc, at: m.at, slidTo: m.at, text: text)
            let end = i == 0 || i == marks.count - 1
            var k = 1
            while end && !labelFits(sc, bezel, marks, l, inset: 2) && k <= 50 {
                let at = m.at + (m.at < 0.5 ? 1 : -1) * Double(k) * 0.01
                l = placeLabel(sc, at: m.at, slidTo: at, text: text)
                k += 1
            }
            if !labelFits(sc, bezel, marks, l, inset: 2) { continue }
            if let prev = out.last, labelQuads(prev, inset: gap / 2).contains(where: { a in labelQuads(l).contains { boxesMeet(a, $0) } }) {
                if i == marks.count - 1 && out.count > 1 { out.removeLast() } else { continue }
            }
            out.append(l)
        }
        return out
    }
}
