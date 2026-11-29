import Foundation

/// design-radios.json, read as shipped (Decision 093, RADIOS-DESIGN §2). Every client reads the one file; nothing
/// here edits or derives it. A `v` above `RadioData.version` reads as nil: the picture stays (§2.1).
nonisolated struct RadioData: Sendable {
    static let version = 1

    let v: Int
    let set: [String]
    var rows: [(to: Int?, radio: String)]
    let fallback: String
    var numbers: Numbers
    let textures: [String: Texture]
    let materials: [String: Material]
    let parts: [String: [Layer]]
    var radios: [String: Radio]

    struct Numbers: Sendable {
        var lampReadyS = 4.0, eyeFullS = 20.0, eyeSteps = 6.0
        var minuteSteps: [Int] = [1, 2, 5, 10, 15, 30, 60]
        var lampFadeOffMs = 1000.0, lampFadeOnMs = 300.0, swapMs = 250.0, needleHz = 1.0, darkGlow = 1.4
        var slowDragPtS = 40.0, charEm = 0.56, labelGapEm = 0.6, volumeStep = 0.05
        var sleepMinutes: [Int] = [15, 30, 45, 60]
        /// Radio mode's idle before the chrome fades (§4.2 rule 2); 4 s while the data file has none, as on the web.
        var chromeIdleS = 4.0
    }

    struct Texture: Sendable { let w: Double, h: Double }

    struct Gradient: Sendable {
        let linear: Bool
        let angleDeg: Double
        let center: [Double]
        let r: Double
        let stops: [(Double, String)]
    }

    struct TextureUse: Sendable { let tile: String, opacity: Double, scale: Double, blend: String }

    struct Sheen: Sendable {
        let kind: String
        let angleDeg: Double, at: Double, width: Double, opacity: Double
        let center: [Double], r: Double
        let offset: [Double], soft: Double
    }

    struct Material: Sendable {
        let base: String
        let gradient: Gradient?
        let textures: [TextureUse]
        let sheens: [Sheen]
        let agingTint: String?
        let agingAmount: Double
    }

    struct Bevel: Sendable { let w: Double, hi: Double, lo: Double, inset: Bool, spec: Double }
    struct Wear: Sendable { let kind: String, width: Double, strength: Double, around: String?, from: Double }
    struct Grain: Sendable { let angleDeg: Double, mirror: Bool, shift: [Double] }
    struct Needle: Sendable { let pivot: [Double], len: Double, width: Double, hub: Double?, material: String?, y: Double }

    /// One layer of any kind (§2.4); a field a kind does not use is left at its default.
    struct Layer: Sendable {
        let id: String
        let kind: String
        var d: String?
        var x = 0.0, y = 0.0, w = 0.0, h = 0.0, rx: Double?
        var cx: Double?, cy = 0.0, ry = 0.0
        var layers: [Layer] = []
        var cloth: String?
        var blur = 0.0
        var opacity: Double?
        var offset: [Double] = [0, 0]
        var highlight: [Sheen] = []
        var material: String?
        var grain: Grain?
        var clip: String?
        var wear: [Wear] = []
        var darkAmbient: Double?
        var darkTint: String?
        var bevel: Bevel?
        var fixed = false
        // lamp
        var at: [Double] = [0, 0]
        var r = 0.0
        var haloR = 0.0, haloClip: String?, spill: String?
        // part (trim): a shared part placed at `at`, scaled r/100, its turning layers set once at `deg`
        var part: String?
        var deg = 0.0
        // scale
        var shape = "arc"
        var c: [Double] = [0, 0]
        var fromDeg = 0.0, toDeg = 0.0
        var from: [Double] = [0, 0], to: [Double] = [0, 0]
        var tick = 0.0, textR = 0.0, textDy = 0.0
        var ink = "dial-ink", font = "text"
        /// The material the scale is printed on (§2.6), which picks the high-contrast ink.
        var face = "dial-face"
        var size = 20.0
        var maxMarks = 7
        var needle: Needle?

        var isEllipse: Bool { cx != nil && rx != nil }
    }

    struct Detent: Sendable { let value: String, deg: Double }
    struct Hand: Sendable { let len: Double, w: Double }

    struct Control: Sendable {
        let id: String
        let kind: String
        let verb: String?
        let part: String?
        let at: [Double]
        var r = 0.0, hitR: Double?
        var w = 0.0, h = 0.0
        var detents: [Detent] = []
        var range: (from: Double, to: Double)?
        var turns: Double?
        var index = 0
        var minDeg = 0.0, maxDeg = 0.0
        var hour: Hand?, minute: Hand?, handMaterial: String?

        func detentDeg(_ value: String) -> Double? { detents.first { $0.value == value }?.deg }
    }

    struct Radio: Sendable {
        let id: String
        let name: String
        let viewBox: [Double]
        var layers: [Layer]
        let controls: [Control]

        var aspect: Double { viewBox[0] / viewBox[1] }
        var scale: Layer? { layers.first { $0.kind == "scale" } }
    }
}

// MARK: - Reading the file

nonisolated extension RadioData {
    /// The shipped file in the app's bundle, read once.
    static let bundled: RadioData? = {
        guard let url = Bundle.main.url(forResource: "design-radios", withExtension: "json"),
              let data = try? Data(contentsOf: url) else { return nil }
        return parse(data)
    }()

    static func parse(_ data: Data) -> RadioData? {
        guard let o = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return nil }
        let v = int(o["v"]) ?? 0
        guard v <= version else { return nil }
        let pairing = o["pairing"] as? [String: Any] ?? [:]
        let rows = (pairing["rows"] as? [[String: Any]] ?? []).map { (to: int($0["to"]), radio: $0["radio"] as? String ?? "") }
        let n = o["numbers"] as? [String: Any] ?? [:]
        var numbers = Numbers()
        numbers.lampReadyS = num(n["lampReadyS"]) ?? numbers.lampReadyS
        numbers.eyeFullS = num(n["eyeFullS"]) ?? numbers.eyeFullS
        numbers.eyeSteps = num(n["eyeSteps"]) ?? numbers.eyeSteps
        numbers.minuteSteps = (n["minuteSteps"] as? [Any])?.compactMap(int) ?? numbers.minuteSteps
        numbers.lampFadeOffMs = num(n["lampFadeOffMs"]) ?? numbers.lampFadeOffMs
        numbers.lampFadeOnMs = num(n["lampFadeOnMs"]) ?? numbers.lampFadeOnMs
        numbers.swapMs = num(n["swapMs"]) ?? numbers.swapMs
        numbers.needleHz = num(n["needleHz"]) ?? numbers.needleHz
        numbers.darkGlow = num(n["darkGlow"]) ?? numbers.darkGlow
        numbers.chromeIdleS = num(n["chromeIdleS"]) ?? numbers.chromeIdleS
        numbers.slowDragPtS = num(n["slowDragPtS"]) ?? numbers.slowDragPtS
        numbers.charEm = num(n["charEm"]) ?? numbers.charEm
        numbers.labelGapEm = num(n["labelGapEm"]) ?? numbers.labelGapEm
        numbers.volumeStep = num(n["volumeStep"]) ?? numbers.volumeStep
        numbers.sleepMinutes = (n["sleepMinutes"] as? [Any])?.compactMap(int) ?? numbers.sleepMinutes
        let textures = (o["textures"] as? [String: [String: Any]] ?? [:]).mapValues { Texture(w: num($0["w"]) ?? 1, h: num($0["h"]) ?? 1) }
        let materials = (o["materials"] as? [String: [String: Any]] ?? [:]).mapValues(material)
        let parts = (o["parts"] as? [String: [String: Any]] ?? [:]).mapValues { ($0["layers"] as? [[String: Any]] ?? []).map(layer) }
        var radios: [String: Radio] = [:]
        for (id, r) in o["radios"] as? [String: [String: Any]] ?? [:] {
            radios[id] = Radio(id: id, name: r["name"] as? String ?? id, viewBox: nums(r["viewBox"]) ?? [1000, 1000],
                               layers: (r["layers"] as? [[String: Any]] ?? []).map(layer),
                               controls: (r["controls"] as? [[String: Any]] ?? []).map(control))
        }
        return RadioData(v: v, set: o["set"] as? [String] ?? [], rows: rows, fallback: pairing["fallback"] as? String ?? "",
                         numbers: numbers, textures: textures, materials: materials, parts: parts, radios: radios)
    }

    private static func num(_ v: Any?) -> Double? { (v as? NSNumber)?.doubleValue }
    private static func int(_ v: Any?) -> Int? { (v as? NSNumber)?.intValue }
    private static func nums(_ v: Any?) -> [Double]? { (v as? [Any])?.compactMap(num) }
    private static func list(_ v: Any?) -> [[String: Any]] {
        if let a = v as? [[String: Any]] { return a }
        if let one = v as? [String: Any] { return [one] }
        return []
    }

    private static func sheen(_ s: [String: Any]) -> Sheen {
        Sheen(kind: s["kind"] as? String ?? "band", angleDeg: num(s["angleDeg"]) ?? 0, at: num(s["at"]) ?? 0,
              width: num(s["width"]) ?? 0, opacity: num(s["opacity"]) ?? 0, center: nums(s["center"]) ?? [0.5, 0.5],
              r: num(s["r"]) ?? 0.5, offset: nums(s["offset"]) ?? [0, 0], soft: num(s["soft"]) ?? 0)
    }

    private static func material(_ m: [String: Any]) -> Material {
        var gradient: Gradient?
        if let g = m["gradient"] as? [String: Any] {
            let stops = (g["stops"] as? [[Any]] ?? []).map { (num($0.first) ?? 0, $0.count > 1 ? $0[1] as? String ?? "#000000" : "#000000") }
            gradient = Gradient(linear: (g["kind"] as? String) != "radial", angleDeg: num(g["angleDeg"]) ?? 180,
                                center: nums(g["center"]) ?? [0.5, 0.5], r: num(g["r"]) ?? 0.5, stops: stops)
        }
        let textures = list(m["texture"]).map {
            TextureUse(tile: $0["tile"] as? String ?? "", opacity: num($0["opacity"]) ?? 1, scale: num($0["scale"]) ?? 1,
                       blend: $0["blend"] as? String ?? "normal")
        }
        let aging = m["aging"] as? [String: Any]
        return Material(base: m["base"] as? String ?? "#000000", gradient: gradient, textures: textures,
                        sheens: list(m["sheen"]).map(sheen), agingTint: aging?["tint"] as? String,
                        agingAmount: num(aging?["amount"]) ?? 0)
    }

    private static func layer(_ l: [String: Any]) -> Layer {
        var out = Layer(id: l["id"] as? String ?? "", kind: l["kind"] as? String ?? "path")
        out.d = l["d"] as? String
        out.x = num(l["x"]) ?? 0; out.y = num(l["y"]) ?? 0; out.w = num(l["w"]) ?? 0; out.h = num(l["h"]) ?? 0
        out.rx = num(l["rx"]); out.cx = num(l["cx"]); out.cy = num(l["cy"]) ?? 0; out.ry = num(l["ry"]) ?? 0
        out.layers = (l["layers"] as? [[String: Any]] ?? []).map(layer)
        out.cloth = l["cloth"] as? String
        out.blur = num(l["blur"]) ?? 0
        out.opacity = num(l["opacity"])
        out.offset = nums(l["offset"]) ?? [0, 0]
        out.highlight = list(l["highlight"]).map(sheen)
        out.material = l["material"] as? String
        if let g = l["grain"] as? [String: Any] {
            out.grain = Grain(angleDeg: num(g["angleDeg"]) ?? 0, mirror: g["mirror"] as? Bool ?? false, shift: nums(g["shift"]) ?? [0, 0])
        }
        out.clip = l["clip"] as? String
        out.wear = list(l["wear"]).map {
            Wear(kind: $0["kind"] as? String ?? "", width: num($0["width"]) ?? 0, strength: num($0["strength"]) ?? 0,
                 around: $0["around"] as? String, from: num($0["from"]) ?? 0)
        }
        if let dk = l["dark"] as? [String: Any] { out.darkAmbient = num(dk["ambient"]); out.darkTint = dk["tint"] as? String }
        if let b = l["bevel"] as? [String: Any] {
            out.bevel = Bevel(w: num(b["w"]) ?? 0, hi: num(b["hi"]) ?? 0, lo: num(b["lo"]) ?? 0,
                              inset: b["inset"] as? Bool ?? false, spec: num(b["spec"]) ?? 0)
        }
        out.fixed = l["fixed"] as? Bool ?? false
        out.at = nums(l["at"]) ?? [0, 0]
        out.r = num(l["r"]) ?? 0
        if let halo = l["halo"] as? [String: Any] { out.haloR = num(halo["r"]) ?? 0; out.haloClip = halo["clip"] as? String }
        out.spill = l["spill"] as? String
        out.part = l["part"] as? String
        out.deg = num(l["deg"]) ?? 0
        out.shape = l["shape"] as? String ?? "arc"
        out.c = nums(l["c"]) ?? [0, 0]
        out.fromDeg = num(l["fromDeg"]) ?? 0; out.toDeg = num(l["toDeg"]) ?? 0
        out.from = nums(l["from"]) ?? [0, 0]; out.to = nums(l["to"]) ?? [0, 0]
        out.tick = num(l["tick"]) ?? 0; out.textR = num(l["textR"]) ?? 0; out.textDy = num(l["textDy"]) ?? 0
        out.ink = l["ink"] as? String ?? "dial-ink"; out.font = l["font"] as? String ?? "text"
        out.face = l["face"] as? String ?? "dial-face"
        out.size = num(l["size"]) ?? 20; out.maxMarks = int(l["maxMarks"]) ?? 7
        if let nd = l["needle"] as? [String: Any] {
            out.needle = Needle(pivot: nums(nd["pivot"]) ?? [0, 0], len: num(nd["len"]) ?? 0, width: num(nd["width"]) ?? 3,
                                hub: num(nd["hub"]), material: nd["material"] as? String, y: num(nd["y"]) ?? 0)
        }
        return out
    }

    private static func control(_ c: [String: Any]) -> Control {
        var out = Control(id: c["id"] as? String ?? "", kind: c["kind"] as? String ?? "knob", verb: c["verb"] as? String,
                          part: c["part"] as? String, at: nums(c["at"]) ?? [0, 0])
        out.r = num(c["r"]) ?? 0; out.hitR = num(c["hitR"])
        out.w = num(c["w"]) ?? 0; out.h = num(c["h"]) ?? 0
        out.detents = (c["detents"] as? [[String: Any]] ?? []).map { Detent(value: ($0["value"] as? String) ?? "\($0["value"] ?? "")", deg: num($0["deg"]) ?? 0) }
        if let r = c["range"] as? [String: Any] { out.range = (num(r["fromDeg"]) ?? 0, num(r["toDeg"]) ?? 0) }
        out.turns = num(c["turns"])
        out.index = int(c["index"]) ?? 0
        out.minDeg = num(c["minDeg"]) ?? 0; out.maxDeg = num(c["maxDeg"]) ?? 0
        if let hands = c["hands"] as? [String: Any] {
            func hand(_ v: Any?) -> Hand? { (v as? [String: Any]).map { Hand(len: num($0["len"]) ?? 0, w: num($0["w"]) ?? 0) } }
            out.hour = hand(hands["hour"]); out.minute = hand(hands["minute"]); out.handMaterial = hands["material"] as? String
        }
        return out
    }

    /// The ten-foot reading (RADIOS-DESIGN §10.3): at most five marks, and words no smaller than 29 pt when the
    /// radio is drawn `heightPt` tall, so the crowding rule drops what will not fit at that size.
    func tenFoot(heightPt: Double, floorPt: Double = 29) -> RadioData {
        var copy = self
        for (id, var radio) in radios {
            let k = heightPt / radio.viewBox[1]
            radio.layers = radio.layers.map { l in
                guard l.kind == "scale" else { return l }
                var s = l
                s.maxMarks = min(s.maxMarks, 5)
                s.size = max(s.size, floorPt / k)
                return s
            }
            copy.radios[id] = radio
        }
        return copy
    }
}

// MARK: - The path grammar (§2.2): absolute M L C Q Z only

nonisolated enum RadioPathCommand: Equatable, Sendable {
    case move(Double, Double)
    case line(Double, Double)
    case cubic(Double, Double, Double, Double, Double, Double)
    case quad(Double, Double, Double, Double)
    case close
}

nonisolated enum RadioPathGrammar {
    /// The commands of a path, or nil when it holds anything outside the grammar (a relative command, an arc).
    static func parse(_ d: String) -> [RadioPathCommand]? {
        var out: [RadioPathCommand] = []
        var tokens: [Substring] = []
        var i = d.startIndex
        while i < d.endIndex {
            let ch = d[i]
            if ch.isLetter {
                tokens.append(d[i...i]); i = d.index(after: i)
            } else if ch == "-" || ch == "." || ch.isNumber {
                var j = d.index(after: i)
                while j < d.endIndex, d[j].isNumber || d[j] == "." || d[j] == "e" { j = d.index(after: j) }
                tokens.append(d[i..<j]); i = j
            } else {
                i = d.index(after: i)
            }
        }
        var k = 0
        func take(_ n: Int) -> [Double]? {
            guard k + n <= tokens.count else { return nil }
            let vals = tokens[k..<(k + n)].compactMap { Double($0) }
            guard vals.count == n else { return nil }
            k += n
            return vals
        }
        var cmd: Character = " "
        while k < tokens.count {
            if let c = tokens[k].first, c.isLetter {
                cmd = c; k += 1
                if cmd == "Z" { out.append(.close); continue }
            } else if cmd == " " || cmd == "Z" {
                return nil
            }
            switch cmd {
            case "M": guard let v = take(2) else { return nil }; out.append(.move(v[0], v[1])); cmd = "L"
            case "L": guard let v = take(2) else { return nil }; out.append(.line(v[0], v[1]))
            case "C": guard let v = take(6) else { return nil }; out.append(.cubic(v[0], v[1], v[2], v[3], v[4], v[5]))
            case "Q": guard let v = take(4) else { return nil }; out.append(.quad(v[0], v[1], v[2], v[3]))
            default: return nil
            }
        }
        return out
    }

    /// The box of every number in the path, control points included: the web's `bbox` (js/radio.js), which places
    /// the crescent's offset and the lamp's spill.
    static func numberBox(_ d: String) -> (x: Double, y: Double, w: Double, h: Double) {
        guard let cmds = parse(d) else { return (0, 0, 0, 0) }
        var xs: [Double] = [], ys: [Double] = []
        for c in cmds {
            switch c {
            case let .move(x, y), let .line(x, y): xs.append(x); ys.append(y)
            case let .cubic(a, b, c2, d2, e, f): xs += [a, c2, e]; ys += [b, d2, f]
            case let .quad(a, b, c2, d2): xs += [a, c2]; ys += [b, d2]
            case .close: break
            }
        }
        guard let x0 = xs.min(), let x1 = xs.max(), let y0 = ys.min(), let y1 = ys.max() else { return (0, 0, 0, 0) }
        return (x0, y0, x1 - x0, y1 - y0)
    }
}
