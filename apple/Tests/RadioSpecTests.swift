import Foundation
import Testing

/// The period radios' Swift port held to the web's own cases (Decision 093, RADIOS-DESIGN §9.1):
/// catalog/tests/golden/radio_spec.json and design-radios.json, both read straight from the repo, as
/// js/radio.test.js and RadioSpecTest.kt read them. Numbers within the file's tolerance; strings, nulls and array
/// lengths exactly; an absent key and a null are the same.
///
/// Negative controls: a pairing row moved (1934 to 1935), eyeFullS changed and a comparator that must see a
/// difference run on every pass below. The guest rule is a source mutant, seen to fail by hand on 2026-11-28:
/// deleting the four `if caps.guest { out.role = .readout }` lines in RadioSpec.swift failed the four "guest" cases
/// (`cathedral: guest $.controls.power.role: control, wanted readout`), and the file was put back. So was the R6a
/// `power` label rule on 2026-11-29: without `c.verb == "power-volume"` in `settable`, 36 cases failed
/// (`boxset: idle $.controls.power.label: Power and volume, wanted Power`).
struct RadioSpecTests {
    private static let repo = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
        .deletingLastPathComponent()

    private static let golden: [String: Any] = {
        let data = (try? Data(contentsOf: repo.appendingPathComponent("catalog/tests/golden/radio_spec.json"))) ?? Data()
        return ((try? JSONSerialization.jsonObject(with: data)) as? [String: Any]) ?? [:]
    }()

    static let data: RadioData? = {
        guard let raw = try? Data(contentsOf: repo.appendingPathComponent("design-radios.json")) else { return nil }
        return RadioData.parse(raw)
    }()

    private static var pairing: [[String: Any]] { golden["pairing"] as? [[String: Any]] ?? [] }
    private static var cases: [[String: Any]] { golden["cases"] as? [[String: Any]] ?? [] }
    private static var tolerance: Double { (golden["tolerance"] as? NSNumber)?.doubleValue ?? 0.01 }

    private static func num(_ v: Any?) -> Double? { (v as? NSNumber)?.doubleValue }
    private static func int(_ v: Any?) -> Int? { (v as? NSNumber)?.intValue }

    static func item(_ o: [String: Any]) -> RadioSpec.Item {
        var it = RadioSpec.Item()
        it.year = int(o["year"])
        it.date = o["date"] as? String
        if let h = o["held"] as? [String: Any] { it.held = .init(radio: h["radio"] as? String ?? "", year: int(h["year"])) }
        return it
    }

    static func prefs(_ o: [String: Any]) -> RadioSpec.Prefs {
        RadioSpec.Prefs(on: o["on"] as? Bool ?? false, pin: o["pin"] as? String ?? "", last: o["last"] as? String ?? "")
    }

    static func state(_ o: [String: Any]) -> RadioSpec.State {
        var s = RadioSpec.State()
        s.phase = RadioSpec.Phase(rawValue: o["phase"] as? String ?? "idle") ?? .idle
        s.online = o["online"] as? Bool ?? true
        s.position = num(o["position"]) ?? 0
        s.duration = num(o["duration"])
        s.ahead = num(o["ahead"])
        s.band = o["band"] as? String ?? "episode"
        s.live = o["live"] as? Bool ?? false
        s.stations = o["stations"] as? [String]
        s.station = int(o["station"])
        s.volume = num(o["volume"])
        let caps = o["caps"] as? [String: Any] ?? [:]
        s.caps = .init(volumeSettable: caps["volumeSettable"] as? Bool ?? false, levelAvailable: caps["levelAvailable"] as? Bool ?? false,
                       remote: caps["remote"] as? Bool ?? false, guest: caps["guest"] as? Bool ?? false)
        s.level = o["level"] as? Bool
        if let sl = o["sleep"] as? [String: Any] {
            let choice: RadioSpec.SleepChoice
            switch sl["choice"] {
            case let t as String where t == "end": choice = .end
            case let n as NSNumber: choice = .minutes(n.intValue)
            default: choice = .off
            }
            s.sleep = .init(choice: choice, remaining: num(sl["remaining"]), fade: num(sl["fade"]) ?? 1)
        }
        if let clock = o["clock"] as? [String: Any] { s.clock = (int(clock["h"]) ?? 0, int(clock["m"]) ?? 0) }
        s.year = int(o["year"])
        return s
    }

    private static func json<T: Encodable>(_ v: T?) -> Any? {
        guard let v, let data = try? JSONEncoder().encode(v) else { return nil }
        return try? JSONSerialization.jsonObject(with: data, options: .fragmentsAllowed)
    }

    /// The first difference between `got` and `want`, as a path and the two values; nil when equal.
    static func difference(_ got: Any?, _ want: Any?, _ path: String = "$", tolerance: Double) -> String? {
        let g = got is NSNull ? nil : got, w = want is NSNull ? nil : want
        switch (g, w) {
        case (nil, nil): return nil
        case let (g as [String: Any], w as [String: Any]):
            for key in Set(g.keys).union(w.keys).sorted() {
                if let d = difference(g[key], w[key], "\(path).\(key)", tolerance: tolerance) { return d }
            }
            return nil
        case let (g as [Any], w as [Any]):
            if g.count != w.count { return "\(path): \(g.count) items, wanted \(w.count)" }
            for (i, pair) in zip(g, w).enumerated() {
                if let d = difference(pair.0, pair.1, "\(path)[\(i)]", tolerance: tolerance) { return d }
            }
            return nil
        case let (g as String, w as String): return g == w ? nil : "\(path): \(g), wanted \(w)"
        case let (g as NSNumber, w as NSNumber):
            let gb = CFGetTypeID(g) == CFBooleanGetTypeID(), wb = CFGetTypeID(w) == CFBooleanGetTypeID()
            if gb != wb { return "\(path): \(g), wanted \(w)" }
            return abs(g.doubleValue - w.doubleValue) <= tolerance ? nil : "\(path): \(g), wanted \(w)"
        default: return "\(path): \(String(describing: g)), wanted \(String(describing: w))"
        }
    }

    /// Every case that fails against `data`, by name and first difference.
    static func failures(_ data: RadioData) -> [String] {
        let pairs = pairing.compactMap { c -> String? in
            let got = RadioSpec.pairRadio(data, item: item(c["item"] as? [String: Any] ?? [:]), prefs: prefs(c["prefs"] as? [String: Any] ?? [:]))
            return difference(json(got), c["want"], tolerance: tolerance).map { "\(c["name"] ?? "?") \($0)" }
        }
        let specs = cases.compactMap { c -> String? in
            let got = RadioSpec.radioSpec(data, radio: c["radio"] as? String ?? "", state: state(c["state"] as? [String: Any] ?? [:]))
            return difference(json(got), c["want"], tolerance: tolerance).map { "\(c["name"] ?? "?") \($0)" }
        }
        return pairs + specs
    }

    @Test func theFilesAreThere() throws {
        #expect(Self.pairing.count >= 20 && Self.cases.count >= 100, "radio_spec.json was not read from the repo")
        let data = try #require(Self.data, "design-radios.json did not parse")
        #expect(data.set == ["boxset", "cathedral", "tombstone", "console", "tabletop", "clock", "transistor"])
        #expect(data.fallback == "tabletop")
        #expect(Self.pairing.count == 34 && Self.cases.count == 267, "\(Self.pairing.count) pairing, \(Self.cases.count) spec cases")
    }

    @Test func everyGoldenCasePasses() throws {
        let data = try #require(Self.data)
        let bad = Self.failures(data)
        #expect(bad.isEmpty, "\(bad.count) failing: \(bad.prefix(4).joined(separator: "\n"))")
    }

    @Test func aMovedPairingRowFailsTheGoldens() throws {
        var data = try #require(Self.data)
        let i = try #require(data.rows.firstIndex { $0.to == 1934 })
        data.rows[i].to = 1935
        #expect(!Self.failures(data).isEmpty, "a moved row passed every golden")
    }

    /// R6a: the battery set's toggle carries `power` alone, so it is "Power" even where volume can be set.
    @Test func aPowerToggleIsNeverPowerAndVolume() throws {
        let data = try #require(Self.data)
        var s = RadioSpec.State()
        s.phase = .playing
        s.volume = 0.5
        s.caps.volumeSettable = true
        #expect(RadioSpec.radioSpec(data, radio: "boxset", state: s)?.controls["power"]?.label == "Power")
        #expect(RadioSpec.radioSpec(data, radio: "transistor", state: s)?.controls["power"]?.label == "Power and volume")
    }

    @Test func aChangedEyeFullSFailsTheGoldens() throws {
        var data = try #require(Self.data)
        data.numbers.eyeFullS = 25
        #expect(!Self.failures(data).isEmpty, "a changed eyeFullS passed every golden")
    }

    @Test func theComparatorSeesADifference() throws {
        let c = try #require(Self.cases.first { ($0["radio"] as? String) == "tombstone" && ($0["name"] as? String ?? "").hasSuffix("playing") })
        let want = try #require(c["want"] as? [String: Any])
        #expect(Self.difference(want, want, tolerance: Self.tolerance) == nil)
        var eye = try #require(want["eye"] as? [String: Any])
        eye["wedgeDeg"] = ((eye["wedgeDeg"] as? NSNumber)?.doubleValue ?? 0) + 0.02
        var moved = want
        moved["eye"] = eye
        #expect(Self.difference(moved, want, tolerance: Self.tolerance) != nil, "a 0.02 degree change passed")
        var scale = try #require(want["scale"] as? [String: Any])
        var marks = try #require(scale["marks"] as? [[String: Any]])
        marks[1]["text"] = NSNull()
        scale["marks"] = marks
        var dropped = want
        dropped["scale"] = scale
        #expect(Self.difference(dropped, want, tolerance: Self.tolerance) != nil, "a dropped mark label passed")
        #expect(Self.difference(true, 1, tolerance: Self.tolerance) != nil, "a boolean read as a number")
    }

    @Test func theMenuAndTheKeys() throws {
        let data = try #require(Self.data)
        #expect(RadioSpec.menu(data).map(\.text) == ["Off", "Match the air date", "Battery set", "Cathedral", "Tombstone", "Console",
                                                     "Tabletop", "Clock radio", "Transistor"])
        #expect(RadioSpec.menu(data).map(\.value) == ["off", "match", "boxset", "cathedral", "tombstone", "console", "tabletop", "clock",
                                                      "transistor"])
        #expect(RadioSpec.choice(.init(on: false, pin: "clock"), data: data) == "off")
        #expect(RadioSpec.choice(.init(on: true, pin: ""), data: data) == "match")
        #expect(RadioSpec.choice(.init(on: true, pin: "tombstone"), data: data) == "tombstone")
        #expect(RadioSpec.choice(.init(on: true, pin: "crystal"), data: data) == "match")
        #expect(RadioSpec.keys.on == "ed.radio.on" && RadioSpec.keys.pin == "ed.radio.pin" && RadioSpec.keys.last == "ed.radio.last")
    }

    /// §2.2: every path in the file reads with the grammar, and anything outside it (an arc, a relative command)
    /// does not.
    @Test func everyPathReadsAndArcsDoNot() throws {
        let data = try #require(Self.data)
        func paths(_ layers: [RadioData.Layer]) -> [String] { layers.flatMap { ($0.d.map { [$0] } ?? []) + paths($0.layers) } }
        let all = data.radios.values.flatMap { paths($0.layers) } + data.parts.values.flatMap(paths)
        #expect(all.count > 50)
        for d in all { #expect(RadioPathGrammar.parse(d) != nil, "unreadable path \(d.prefix(40))") }
        #expect(RadioPathGrammar.parse("M 0 0 A 5 5 0 0 1 10 10 Z") == nil)
        #expect(RadioPathGrammar.parse("M 0 0 l 5 5 Z") == nil)
        #expect(RadioPathGrammar.parse("M 0 0 L 10 0 Q 10 10 0 10 C 0 5 0 5 0 0 Z")?.count == 5)
    }

    /// §10.3: at ten feet the scale prints at most five marks, in words of 29 pt.
    @Test func theTenFootScale() throws {
        let data = try #require(Self.data).tenFoot(heightPt: 560)
        for id in data.set {
            let sc = try #require(data.radios[id]?.scale)
            #expect(sc.maxMarks <= 5)
            #expect(sc.size * 560 / data.radios[id]!.viewBox[1] >= 29 - 1e-9)
        }
    }

    @Test func reduceMotionCutsTheLampAndTheSwap() {
        #expect(RadioSpec.motionSeconds(ms: 1000, reduceMotion: true) == nil)
        #expect(RadioSpec.motionSeconds(ms: 250, reduceMotion: true) == nil)
        #expect(RadioSpec.motionSeconds(ms: 1000, reduceMotion: false) == 1)
    }

    @Test func aNewerFormatDrawsNothing() {
        #expect(RadioData.parse(Data(#"{"v": 2, "set": []}"#.utf8)) == nil)
    }
}
