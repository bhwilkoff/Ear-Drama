import Foundation

/// The period radios' rules (Decision 093, RADIOS-DESIGN §3, §6), pure: no clock, chance or device query; the caller
/// passes everything. The Swift twin of js/radio-core.js, held to catalog/tests/golden/radio_spec.json by
/// RadioSpecTests. RadioArt draws what it decides.
nonisolated enum RadioSpec {
    static let keys = (on: "ed.radio.on", pin: "ed.radio.pin", last: "ed.radio.last")

    /// Reduce Motion (§5.5): the lamp's fade and the swap between radios are nil, a cut, when it is on; else seconds.
    static func motionSeconds(ms: Double, reduceMotion: Bool) -> Double? { reduceMotion ? nil : ms / 1000 }

    // MARK: Pairing (§3.2)

    struct Item: Sendable, Equatable {
        var year: Int?
        var date: String?
        /// A live session's set, held across its slots (§3.3).
        var held: Held?

        struct Held: Sendable, Equatable { var radio: String; var year: Int? }
    }

    struct Prefs: Sendable, Equatable {
        var on = false
        var pin = ""
        var last = ""
    }

    struct Pairing: Sendable, Equatable, Encodable {
        let radio: String
        let year: Int?
    }

    static func yearOf(_ item: Item) -> Int? {
        if let y = item.year { return y }
        guard let date = item.date, date.count >= 4 else { return nil }
        let head = date.prefix(4)
        return head.allSatisfy(\.isASCIIDigitChar) ? Int(head) : nil
    }

    /// The pin, else a live session's held set, else the air year's row, else the last radio shown, else the
    /// fallback; the year is nil unless the table chose, so no era is claimed.
    static func pairRadio(_ data: RadioData, item: Item, prefs: Prefs) -> Pairing {
        if !prefs.pin.isEmpty, data.set.contains(prefs.pin) { return Pairing(radio: prefs.pin, year: nil) }
        if let held = item.held, data.set.contains(held.radio) { return Pairing(radio: held.radio, year: held.year) }
        if let y = yearOf(item),
           let row = data.rows.first(where: { $0.to == nil || y <= $0.to! }), data.set.contains(row.radio) {
            return Pairing(radio: row.radio, year: y)
        }
        if !prefs.last.isEmpty, data.set.contains(prefs.last) { return Pairing(radio: prefs.last, year: nil) }
        return Pairing(radio: data.fallback, year: nil)
    }

    // MARK: The menu (§8.1) and the stored keys' reading (§8.3)

    static func menu(_ data: RadioData) -> [(value: String, text: String)] {
        [("off", "Off"), ("match", "Match the air date")] + data.set.map { ($0, data.radios[$0]?.name ?? $0) }
    }

    static func choice(_ prefs: Prefs, data: RadioData?) -> String {
        guard prefs.on else { return "off" }
        if !prefs.pin.isEmpty, data.map({ $0.set.contains(prefs.pin) }) ?? true { return prefs.pin }
        return "match"
    }

    // MARK: State in (§6.1)

    enum Phase: String, Sendable { case idle, loading, playing, buffering, paused, error }

    struct Caps: Sendable, Equatable {
        var volumeSettable = false
        var levelAvailable = false
        var remote = false
        var guest = false
    }

    enum SleepChoice: Sendable, Equatable {
        case off, end, minutes(Int)
        var text: String {
            switch self {
            case .off: "off"
            case .end: "end"
            case let .minutes(m): String(m)
            }
        }
    }

    struct Sleep: Sendable, Equatable {
        var choice: SleepChoice = .off
        var remaining: Double?
        var fade: Double = 1
    }

    struct State: Sendable, Equatable {
        var phase: Phase = .idle
        var online = true
        var position: Double = 0
        var duration: Double?
        var ahead: Double?
        var band = "episode"
        var live = false
        var stations: [String]?
        var station: Int?
        var volume: Double?
        var caps = Caps()
        var level: Bool?
        var sleep = Sleep()
        var clock = (h: 0, m: 0)
        var year: Int?

        static func == (a: State, b: State) -> Bool {
            a.phase == b.phase && a.online == b.online && a.position == b.position && a.duration == b.duration
                && a.ahead == b.ahead && a.band == b.band && a.live == b.live && a.stations == b.stations
                && a.station == b.station && a.volume == b.volume && a.caps == b.caps && a.level == b.level
                && a.sleep == b.sleep && a.clock.h == b.clock.h && a.clock.m == b.clock.m && a.year == b.year
        }
    }

    // MARK: Spec out (§6.1); the golden pins every field

    enum Value: Sendable, Equatable, Encodable {
        case number(Double), bool(Bool), text(String)
        func encode(to encoder: Encoder) throws {
            var c = encoder.singleValueContainer()
            switch self {
            case let .number(n): try c.encode(n)
            case let .bool(b): try c.encode(b)
            case let .text(s): try c.encode(s)
            }
        }
        var number: Double? { if case let .number(n) = self { n } else { nil } }
        var text: String? { if case let .text(s) = self { s } else { nil } }
    }

    enum Role: String, Sendable, Encodable { case control, readout, trim }

    struct Lamp: Sendable, Equatable, Encodable { var level: Double; var fadeMs: Double }
    struct Eye: Sendable, Equatable, Encodable { var on: Bool; var wedgeDeg: Double }
    struct Mark: Sendable, Equatable, Encodable { var at: Double; var text: String? }
    struct Scale: Sendable, Equatable, Encodable { var band: String; var marks: [Mark] }
    struct ControlOut: Sendable, Equatable, Encodable {
        var deg: Double?
        var detent: String?
        var role: Role = .control
        var value: Value?
        var valueText: String?
        var label: String?
    }
    struct Button: Sendable, Equatable, Encodable { var text: String?; var down: Bool; var role: Role }
    struct Hands: Sendable, Equatable, Encodable { var hourDeg: Double; var minuteDeg: Double }

    struct Out: Sendable, Equatable, Encodable {
        var radio: String
        var label: String
        var lamp: Lamp
        var eye: Eye?
        var scale: Scale
        var needle: Double
        var controls: [String: ControlOut]
        var buttons: [String: Button]
        var clockHands: Hands
    }

    // MARK: radioSpec

    private static func clamp01(_ v: Double) -> Double { max(0, min(1, v)) }
    /// JavaScript's Math.round (halves toward +infinity), so the stacks agree at the hundredth.
    private static func jsRound(_ v: Double) -> Double { (v + 0.5).rounded(.down) }
    private static func r2(_ v: Double) -> Double { jsRound(v * 100) / 100 }
    private static func minutes(_ n: Int) -> String { "\(n) \(n == 1 ? "minute" : "minutes")" }

    /// Units along a scale between two points.
    static func span(_ sc: RadioData.Layer, _ a: Double, _ b: Double) -> Double {
        if sc.shape == "line" { return hypot(sc.to[0] - sc.from[0], sc.to[1] - sc.from[1]) * abs(b - a) }
        let sweep: Double = abs(sc.toDeg - sc.fromDeg) * Double.pi / 180
        let part: Double = abs(b - a)
        return sc.r * part * sweep
    }

    /// Drops the text of a middle mark that would crowd its kept neighbors at the drawn size (§2.6).
    static func fitMarks(_ sc: RadioData.Layer, _ marks: [Mark], _ n: RadioData.Numbers) -> [Mark] {
        func half(_ t: String?) -> Double { t.map { Double($0.count) * sc.size * n.charEm / 2 } ?? 0 }
        let pad = sc.size * n.labelGapEm
        var out = marks.map { Mark(at: r2($0.at), text: $0.text) }
        guard out.count >= 3 else { return out }
        let last = out[out.count - 1]
        var prev = out[0]
        for i in 1..<(out.count - 1) {
            let m = out[i]
            let fitsPrev = span(sc, prev.at, m.at) >= half(prev.text) + half(m.text) + pad
            let fitsLast = span(sc, m.at, last.at) >= half(m.text) + half(last.text) + pad
            if fitsPrev && fitsLast { prev = m } else { out[i].text = nil }
        }
        return out
    }

    static func episodeMarks(_ sc: RadioData.Layer, duration: Double?, _ n: RadioData.Numbers) -> [Mark] {
        guard let duration, duration > 0 else { return [] }
        let total = duration / 60
        let step = n.minuteSteps.first { (total / Double($0)).rounded(.down) <= Double(sc.maxMarks - 1) } ?? n.minuteSteps.last ?? 60
        var marks: [Mark] = []
        var k = 0
        while Double(k * step) <= total + 1e-9 {
            marks.append(Mark(at: Double(k * step * 60) / duration, text: String(k * step)))
            k += 1
        }
        return marks
    }

    static func stationMarks(_ stations: [String]) -> [Mark] {
        let n = stations.count
        return stations.enumerated().map { Mark(at: n > 1 ? Double($0.offset) / Double(n - 1) : 0, text: $0.element) }
    }

    static func radioSpec(_ data: RadioData, radio radioID: String, state s: State) -> Out? {
        guard data.set.contains(radioID), let R = data.radios[radioID], let sc = R.scale else { return nil }
        let n = data.numbers
        let caps = s.caps
        let dead = s.phase == .idle || s.phase == .paused || s.phase == .error
        let hasBand = R.controls.contains { $0.verb == "band" }
        let stations = s.stations ?? []
        let stationsOK = !stations.isEmpty

        // Live shows Stations (§4.3) unless a set with a switch is on Episode.
        var band = "episode"
        if stationsOK && (s.live ? !(hasBand && s.band == "episode") : (hasBand && s.band == "stations")) { band = "stations" }
        let marks = band == "stations" ? stationMarks(stations) : episodeMarks(sc, duration: s.duration, n)
        let fitted = fitMarks(sc, marks, n)
        let liveStation: Int? = s.live ? s.station : nil
        var needle = 0.0
        if band == "stations" {
            if let i = liveStation, fitted.indices.contains(i) { needle = fitted[i].at }
        } else if let d = s.duration, d > 0 {
            needle = r2(clamp01(s.position / d))
        }

        // The lamp follows the real load and the sleep fade (§6.2).
        var lamp = 0.0
        var fadeMs = n.lampFadeOffMs
        if s.phase == .loading { lamp = 0.15 + 0.85 * min(1, (s.ahead ?? 0) / n.lampReadyS); fadeMs = n.lampFadeOnMs }
        else if s.phase == .playing || s.phase == .buffering { lamp = 1; fadeMs = n.lampFadeOnMs }
        if !dead { lamp *= s.sleep.fade }

        var eye: Eye?
        var signal = "None"
        if let eyeC = R.controls.first(where: { $0.kind == "eye" }) {
            if dead {
                eye = Eye(on: false, wedgeDeg: eyeC.maxDeg)
            } else {
                let q: Double
                if caps.remote { q = 1 }
                else if s.ahead == nil || (s.phase == .buffering && (s.ahead ?? 0) == 0) { q = 0 }
                else { q = jsRound(min(1, s.ahead! / n.eyeFullS) * (n.eyeSteps - 1)) / (n.eyeSteps - 1) }
                eye = Eye(on: true, wedgeDeg: r2(eyeC.minDeg + (eyeC.maxDeg - eyeC.minDeg) * (1 - q)))
                signal = q >= 0.6 ? "Strong" : q > 0 ? "Weak" : "None"
            }
        }

        var controls: [String: ControlOut] = [:]
        var buttons: [String: Button] = [:]
        for c in R.controls {
            var out = ControlOut(deg: 0)
            switch (c.kind, c.verb) {
            case (_, "power-volume"?), (_, "power"?):
                let settable = c.verb == "power-volume" && caps.volumeSettable && !caps.remote
                out.label = settable ? "Power and volume" : "Power"
                if dead {
                    out.deg = c.detentDeg("off"); out.detent = "off"; out.value = .number(0); out.valueText = "Off"
                } else {
                    out.detent = "on"
                    if let v = s.volume, let range = c.range {
                        out.deg = r2(range.from + clamp01(v) * (range.to - range.from))
                        out.value = .number(r2(clamp01(v)))
                        out.valueText = "On, volume \(Int(jsRound(clamp01(v) * 100))) percent"
                    } else {
                        out.deg = c.detentDeg("on"); out.valueText = "On"
                    }
                }
                if caps.guest { out.role = .readout }
            case (_, "tune"?):
                let turn = 360 * (c.turns ?? 1)
                out.deg = r2(needle * turn)
                if band == "stations" {
                    out.label = "Station"
                    if let i = liveStation { out.value = .number(Double(i)) }
                    out.valueText = liveStation.flatMap { stations.indices.contains($0) ? stations[$0] : nil } ?? "No station"
                    if caps.guest { out.role = .readout }
                } else {
                    out.label = "Position"
                    if s.live {
                        out.role = .readout; out.valueText = "Live: follows the clock"; out.value = .number(r2(s.position))
                    } else if let d = s.duration, d > 0 {
                        out.value = .number(r2(s.position))
                        out.valueText = "\(minutes(Int((s.position / 60).rounded(.down)))) of \(Int(jsRound(d / 60)))"
                        if caps.guest { out.role = .readout }
                    } else {
                        out.role = .trim
                    }
                }
            case (_, "band"?):
                out.label = "Band"
                out.detent = band
                out.deg = c.detentDeg(band)
                out.value = .text(band)
                out.valueText = band == "stations" ? "Stations" : "Episode"
                if !stationsOK { out.role = .trim }
            case (_, "tone"?):
                out.label = "Level volume"
                if let level = s.level {
                    out.detent = level ? "on" : "off"; out.deg = c.detentDeg(out.detent!); out.value = .bool(level)
                    out.valueText = level ? "On" : "Off"
                } else {
                    out.role = .trim; out.deg = c.detentDeg("off"); out.detent = "off"
                }
            case (_, "sleep"?):
                out.label = "Sleep timer"
                let choice = s.sleep.choice.text
                let off = c.detentDeg("off") ?? 0
                let detent = c.detentDeg(choice) == nil ? "off" : choice
                out.detent = detent
                out.value = .text(detent)
                out.deg = c.detentDeg(detent)
                if detent == "off" { out.valueText = "Off" }
                else if detent == "end" { out.valueText = "End of this episode" }
                else {
                    let total = (Double(detent) ?? 0) * 60
                    let left = s.sleep.remaining.map { max(0, min(total, $0)) } ?? total
                    out.deg = r2(off + ((out.deg ?? off) - off) * (total > 0 ? left / total : 0))
                    out.valueText = "\(minutes(Int((left / 60).rounded(.up)))) left"
                }
                if caps.guest { out.role = .readout }
            case ("eye", _):
                out.label = "Signal"
                out.role = .readout
                out.deg = eye?.wedgeDeg
                out.value = .text(signal)
                out.valueText = signal
            case ("clock", _):
                out.label = "Clock"
                out.role = .readout
            case ("button", _):
                let name: String? = c.index == 0 ? "Dial" : (stationsOK && stations.indices.contains(c.index - 1) ? stations[c.index - 1] : nil)
                let down = c.index == 0 ? !s.live : (s.live && s.station == c.index - 1)
                buttons[c.id] = Button(text: name, down: down, role: name == nil ? .trim : caps.guest ? .readout : .control)
                continue
            default:
                break
            }
            controls[c.id] = out
        }

        let name = R.name
        let base = name.lowercased().hasSuffix(" radio") ? name : "\(name) radio"
        return Out(
            radio: radioID,
            label: s.year.map { "\(base), a set like those of \($0)" } ?? base,
            lamp: Lamp(level: r2(lamp), fadeMs: fadeMs),
            eye: eye,
            scale: Scale(band: band, marks: fitted),
            needle: needle,
            controls: controls,
            buttons: buttons,
            clockHands: Hands(hourDeg: r2(Double(s.clock.h % 12) * 30 + Double(s.clock.m) * 0.5), minuteDeg: r2(Double(s.clock.m) * 6))
        )
    }
}

private extension Character {
    nonisolated var isASCIIDigitChar: Bool { ("0"..."9").contains(self) }
}
