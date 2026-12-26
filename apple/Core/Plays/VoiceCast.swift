import Foundation
import AVFoundation

// The device voices' cast (PLAYS-DESIGN §2.8, Decision 076 S2): which voice reads which part, one
// assignment for every player on this device (the recorder's cues, the listen-through, the reader's
// Hear the cast), kept in UserDefaults on this device only and never synced (Q8). Mirrors
// js/voice-cast.js; VoiceCastTests mirrors js/voice-cast.test.js.
//
// A part's casting is { engine, voice, name, rate, pitch }: voice is the engine's identifier
// (`AVSpeechSynthesisVoice.identifier`, or a Kokoro voice id such as `af_heart` for the downloaded voices,
// S6e: KokoroEngine.swift), never a language. The cast keeps only a person's choices; a part nobody cast reads its
// Default, worked out at each read (never written) by auto-cast over the device's voice defaults (Settings >
// Voices, Decision 086): downloaded Kokoro voices first, then the device's own, best first. Auto-cast reads only
// the voices (their quality, the person's language, and the gender the VOICE reports) and the register the catalog
// publishes for a part (catalog DECISIONS 049); it never reads a part's name or the script's words (§2.8 rule 4).

nonisolated enum VoiceEngine: String, Sendable, Codable {
    case system, kokoro, none
}

nonisolated enum VoiceGender: String, Sendable {
    case male, female
}

/// One castable voice, best first in `VoiceCasting.sorted`.
nonisolated struct CastVoice: Equatable, Sendable, Identifiable {
    let id: String
    let name: String
    let language: String
    /// Premium 2, Enhanced 1, Default 0.
    let tier: Int
    let gender: VoiceGender?
    var engine: VoiceEngine = .system
    /// Kokoro's own grade ("A", "C+"); nil for a device voice.
    var grade: String? = nil
    /// Kokoro's grades under C- start unticked in the defaults.
    var offByDefault = false
    /// "lower" or "higher" where a voice's pitch was measured and it reports no gender (Android's rule 12; the golden).
    var register: String? = nil
    /// "engine:id", the key the voice defaults use.
    var key: String { "\(engine.rawValue):\(id)" }

    /// "Ava (Premium)": the name with its quality, once.
    var displayName: String {
        if name.localizedCaseInsensitiveContains("(premium)") || name.localizedCaseInsensitiveContains("(enhanced)") { return name }
        switch tier {
        case 2: return "\(name) (Premium)"
        case 1: return "\(name) (Enhanced)"
        default: return name
        }
    }
}

nonisolated struct VoiceCastEntry: Equatable, Codable, Sendable {
    var engine: VoiceEngine
    var voice: String?
    var name: String?
    var rate: Double = 1
    var pitch: Double = 1

    static let notRead = VoiceCastEntry(engine: .none, voice: nil, name: nil, rate: 1, pitch: 1)
}

/// How a part is read now: not at all (Not read, or no voice on this device), or with `voice`, `rate`,
/// `pitch`; `missing` names a cast voice this device lacks, and `voice` is then the part's auto-cast voice.
nonisolated struct ResolvedVoice: Equatable, Sendable {
    var read: Bool
    var entry: VoiceCastEntry
    var voice: CastVoice?
    var rate: Double
    var pitch: Double
    var missing: String?
    /// The device has no castable voice at all.
    var none: Bool
    /// Nobody chose this part's voice: it reads its Default.
    var isDefault = false

    static func notRead(_ entry: VoiceCastEntry = .notRead, none: Bool = false) -> ResolvedVoice {
        ResolvedVoice(read: false, entry: entry, voice: nil, rate: 1, pitch: 1, missing: nil, none: none)
    }
}

nonisolated enum VoiceCasting {
    /// Voices repeat on a device with few of them; pitch tells two parts on one voice apart.
    static let pitches: [Double] = [1.0, 0.86, 1.14, 0.93, 1.07]
    static let rateRange: ClosedRange<Double> = 0.5...2
    static let pitchRange: ClosedRange<Double> = 0.5...1.5

    /// The castable voices, best first: tier, the person's own language exactly, the name, the id.
    static func sorted(_ voices: [CastVoice], language: String) -> [CastVoice] {
        voices.sorted {
            if $0.tier != $1.tier { return $0.tier > $1.tier }
            let a = $0.language.lowercased() == language.lowercased()
            let b = $1.language.lowercased() == language.lowercased()
            if a != b { return a }
            if $0.name != $1.name { return $0.name < $1.name }
            return $0.id < $1.id
        }
    }

    private static func entry(_ v: CastVoice, pitch: Double = 1, rate: Double = 1) -> VoiceCastEntry {
        VoiceCastEntry(engine: v.engine, voice: v.id, name: v.displayName, rate: rate, pitch: pitch)
    }

    /// Whether the defaults use a voice: the person's tick, else the voice's own default.
    static func uses(_ v: CastVoice, _ d: VoiceDefaults) -> Bool { d.off[v.key].map { !$0 } ?? !v.offByDefault }

    /// Every voice in the defaults' order: downloaded (Kokoro) before the device's own, inside each engine the
    /// person's order, then the rest as `voices` gave them (best first). Nothing is left out.
    static func ordered(_ voices: [CastVoice], _ d: VoiceDefaults) -> [CastVoice] {
        let at = Dictionary(d.order.enumerated().map { ($1, $0) }, uniquingKeysWith: { a, _ in a })
        func engineRank(_ v: CastVoice) -> Int { v.engine == .kokoro ? 0 : 1 }
        return voices.enumerated().sorted { a, b in
            if engineRank(a.element) != engineRank(b.element) { return engineRank(a.element) < engineRank(b.element) }
            let ra = at[a.element.key] ?? Int.max, rb = at[b.element.key] ?? Int.max
            if ra != rb { return ra < rb }
            return a.offset < b.offset
        }.map(\.element)
    }

    /// The auto-cast pool: `ordered` less the voices the defaults leave out; never empty while a voice exists.
    static func pool(_ voices: [CastVoice], _ d: VoiceDefaults) -> [CastVoice] {
        let all = ordered(voices, d)
        let used = all.filter { uses($0, d) }
        return used.isEmpty ? all : used
    }

    /// The defaults with a drag applied to one engine's group (`group` as shown), the group's order written first.
    static func reorder(_ group: [CastVoice], _ d: VoiceDefaults, from: IndexSet, to: Int) -> VoiceDefaults {
        var keys = group.map(\.key)
        keys.move(fromOffsets: from, toOffset: to)
        var next = d
        next.order = keys + d.order.filter { !keys.contains($0) }
        return next
    }

    /// The defaults with `voice` moved one place up (-1) or down (+1) among its engine's voices.
    static func move(_ voices: [CastVoice], _ d: VoiceDefaults, _ voice: CastVoice, by: Int) -> VoiceDefaults {
        var list = ordered(voices, d).filter { $0.engine == voice.engine }
        guard let i = list.firstIndex(where: { $0.key == voice.key }), list.indices.contains(i + by) else { return d }
        list.swapAt(i, i + by)
        let keys = list.map(\.key)
        var next = d
        next.order = keys + d.order.filter { !keys.contains($0) }
        return next
    }

    /// A voice's kind: high for a reported female gender or a measured "higher" register, low for male or "lower".
    static func kind(_ v: CastVoice) -> String? {
        switch v.gender {
        case .female: return "high"
        case .male: return "low"
        case nil: return v.register == "higher" ? "high" : v.register == "lower" ? "low" : nil
        }
    }

    /// Pitch orders (catalog/tests/golden/voice_register_cast.json): a part of a register on a voice of its kind, on one not.
    private static let matched: [String: [Double]] = ["high": [1.0, 1.14, 1.07, 0.93, 0.86], "low": [1.0, 0.86, 0.93, 1.07, 1.14]]
    private static let biased: [String: [Double]] = ["high": [1.14, 1.07, 1.0, 0.93, 0.86], "low": [0.86, 0.93, 1.0, 1.07, 1.14]]

    /// Auto-cast (§2.8 rule 4). `parts` in cast order (largest first), `voices` best first. Speaking parts take
    /// distinct voices, the best first, until every voice is used once. A part `registers` names ("high" or "low",
    /// published by the catalog from the play's own print: catalog DECISIONS 049) takes the least-used voice of that
    /// kind, else of no kind pitched its way, else any pitched its way; a part without one takes the least-used voice,
    /// where voices report a gender the next of the other one. A voice used again takes the next pitch not yet used on
    /// it. Directions and sound are Not read. Reads nothing of a part but its place in the list and its register.
    static func autoCast(_ parts: [PartID], _ voices: [CastVoice], rate: Double = 1,
                         registers: [PartID: String] = [:], scenes: [PartID: Set<Int>] = [:]) -> [PartID: VoiceCastEntry] {
        var out: [PartID: VoiceCastEntry] = [:]
        var uses = Array(repeating: 0, count: voices.count)
        var pitched = Array(repeating: [Double](), count: voices.count)
        let kinds = voices.map(kind)
        let all = Array(voices.indices)
        var heard = Array(repeating: Set<Int>(), count: voices.count)
        var last: String?
        func least(_ idx: [Int]) -> Int { idx.dropFirst().reduce(idx[0]) { uses[$1] < uses[$0] ? $1 : $0 } }
        // Once every voice a part could take is in use: the voice whose parts share the fewest scenes with it (BIBLE C2).
        func clear(_ idx: [Int], _ mine: Set<Int>) -> [Int] {
            if idx.contains(where: { uses[$0] == 0 }) { return idx }
            let n = idx.map { heard[$0].intersection(mine).count }
            let low = n.min() ?? 0
            return zip(idx, n).filter { $0.1 == low }.map(\.0)
        }
        for part in parts {
            guard part.isSpeaking else {
                out[part] = .notRead
                continue
            }
            guard !voices.isEmpty else { continue }
            let want = registers[part].flatMap { $0 == "high" || $0 == "low" ? $0 : nil }
            let mineScenes = scenes[part] ?? []
            var k: Int
            if let want {
                let mine = all.filter { kinds[$0] == want }
                let none = all.filter { kinds[$0] == nil }
                k = least(clear(!mine.isEmpty ? mine : !none.isEmpty ? none : all, mineScenes))
            } else {
                let free = clear(all, mineScenes)
                let low = free.map { uses[$0] }.min() ?? 0
                let pool = free.filter { uses[$0] == low }
                k = pool[0]
                if let last, let j = pool.first(where: { kinds[$0] != nil && kinds[$0] != last }) { k = j }
            }
            let order = want.map { kinds[k] == $0 ? matched[$0]! : biased[$0]! } ?? pitches
            let pitch = order.first { !pitched[k].contains($0) } ?? pitches[pitched[k].count % pitches.count]
            pitched[k].append(pitch)
            uses[k] += 1
            heard[k].formUnion(mineScenes)
            if let g = kinds[k] { last = g }
            out[part] = entry(voices[k], pitch: pitch, rate: clamp(rate, rateRange, 1))
        }
        return out
    }

    private static func clamp(_ x: Any?, _ r: ClosedRange<Double>, _ d: Double) -> Double {
        guard let n = (x as? NSNumber)?.doubleValue, n.isFinite else { return d }
        return (min(r.upperBound, max(r.lowerBound, n)) * 100).rounded() / 100
    }

    /// An entry as stored: an unknown engine, or a voice-reading engine with no voice, is no entry.
    static func normalize(_ raw: Any?) -> VoiceCastEntry? {
        guard let e = raw as? [String: Any], let name = e["engine"] as? String, let engine = VoiceEngine(rawValue: name) else { return nil }
        if engine == .none { return .notRead }
        guard let voice = e["voice"] as? String, !voice.isEmpty else { return nil }
        return VoiceCastEntry(engine: engine, voice: voice, name: e["name"] as? String ?? voice,
                              rate: clamp(e["rate"], rateRange, 1), pitch: clamp(e["pitch"], pitchRange, 1))
    }

    static func normalize(_ e: VoiceCastEntry) -> VoiceCastEntry? { normalize(dictionary(e)) }

    static func dictionary(_ e: VoiceCastEntry) -> [String: Any] {
        var d: [String: Any] = ["engine": e.engine.rawValue, "rate": e.rate, "pitch": e.pitch]
        if let v = e.voice { d["voice"] = v }
        if let n = e.name { d["name"] = n }
        return d
    }

    static func resolve(_ entry: VoiceCastEntry?, _ part: PartID, _ voices: [CastVoice],
                        _ auto: [PartID: VoiceCastEntry], downloaded: [CastVoice] = []) -> ResolvedVoice {
        guard let e = entry.flatMap(normalize) ?? auto[part], e.engine != .none else {
            return .notRead(entry.flatMap(normalize) ?? auto[part] ?? .notRead, none: voices.isEmpty && downloaded.isEmpty)
        }
        if voices.isEmpty && downloaded.isEmpty { return .notRead(e, none: true) }
        let isDefault = entry.flatMap(normalize) == nil
        let found: CastVoice? = switch e.engine {
        case .system: voices.first { $0.id == e.voice }
        case .kokoro: downloaded.first { $0.engine == .kokoro && $0.id == e.voice }
        case .none: nil
        }
        if let found {
            return ResolvedVoice(read: true, entry: e, voice: found, rate: e.rate, pitch: e.pitch, missing: nil, none: false,
                                 isDefault: isDefault)
        }
        let fallback = auto[part].flatMap { a in (voices + downloaded).first { $0.id == a.voice } } ?? (voices + downloaded)[0]
        let pitch = auto[part]?.pitch ?? 1
        return ResolvedVoice(read: true, entry: e, voice: fallback, rate: e.rate, pitch: pitch,
                             missing: e.name ?? e.voice, none: false, isDefault: isDefault)
    }
}

// MARK: - Storage: this device only, newest 80 casts

nonisolated struct CastStorage: Sendable {
    let read: @Sendable () -> Data?
    let write: @Sendable (Data) -> Void

    static let defaultsKey = "ed.cast"

    static func defaults(_ defaults: UserDefaults = .standard) -> CastStorage {
        nonisolated(unsafe) let store = defaults
        return CastStorage(read: { store.data(forKey: defaultsKey) }, write: { store.set($0, forKey: defaultsKey) })
    }

    /// A store that lives and dies with the process, for tests.
    static func memory() -> CastStorage {
        let box = MemoryBox()
        return CastStorage(read: { box.get() }, write: { box.set($0) })
    }

    private final class MemoryBox: @unchecked Sendable {
        private let lock = NSLock()
        private var data: Data?
        func get() -> Data? { lock.lock(); defer { lock.unlock() }; return data }
        func set(_ d: Data) { lock.lock(); data = d; lock.unlock() }
    }
}

/// The device's voice defaults (Settings > Voices, Decision 086): `ed.voices`, this device only, never synced.
nonisolated struct VoiceDefaults: Equatable, Sendable {
    /// "engine:voice id" keys, the person's order.
    var order: [String] = []
    var off: [String: Bool] = [:]
    var rate: Double = 1

    static let empty = VoiceDefaults()

    static func normalize(_ raw: Any?) -> VoiceDefaults {
        guard let d = raw as? [String: Any] else { return .empty }
        let order = ((d["order"] as? [Any]) ?? []).compactMap { $0 as? String }.prefix(400)
        var off: [String: Bool] = [:]
        for (k, v) in (d["off"] as? [String: Any]) ?? [:] { if let b = v as? Bool { off[k] = b } }
        let rate = (d["rate"] as? NSNumber)?.doubleValue
        let r = rate.flatMap { $0.isFinite ? ((min(2, max(0.5, $0)) * 100).rounded() / 100) : nil } ?? 1
        return VoiceDefaults(order: Array(order), off: off, rate: r)
    }

    var dictionary: [String: Any] { ["order": order, "off": off, "rate": rate] }
}

nonisolated enum VoiceDefaultsStore {
    static let key = "ed.voices"

    static func load(_ defaults: UserDefaults = .standard) -> VoiceDefaults {
        guard let data = defaults.data(forKey: key), let obj = try? JSONSerialization.jsonObject(with: data) else { return .empty }
        return VoiceDefaults.normalize(obj)
    }

    static func save(_ d: VoiceDefaults, _ defaults: UserDefaults = .standard) {
        let clean = VoiceDefaults.normalize(d.dictionary)
        if let data = try? JSONSerialization.data(withJSONObject: clean.dictionary) { defaults.set(data, forKey: key) }
    }
}

nonisolated enum VoiceCastBook {
    /// Rows written before Decision 086 (no `v`) wrote auto-cast in as if chosen: they read as no choice.
    static let version = 2

    static let keep = 80

    private static func all(_ s: CastStorage) -> [String: [String: Any]] {
        guard let data = s.read(), let obj = try? JSONSerialization.jsonObject(with: data) as? [String: [String: Any]] else { return [:] }
        return obj
    }

    private static func write(_ s: CastStorage, _ all: [String: [String: Any]]) {
        var all = all
        if all.count > keep {
            let old = all.keys.sorted { (all[$0]?["at"] as? Double ?? 0) < (all[$1]?["at"] as? Double ?? 0) }
            for k in old.prefix(all.count - keep) { all[k] = nil }
        }
        if let data = try? JSONSerialization.data(withJSONObject: all) { s.write(data) }
    }

    static func load(_ key: String, _ s: CastStorage) -> [String: Any]? {
        guard let row = all(s)[key], row["v"] as? Int == version else { return nil }
        return row["parts"] as? [String: Any]
    }

    static func save(_ key: String, _ parts: [PartID: VoiceCastEntry], _ s: CastStorage) {
        var book = all(s)
        book[key] = ["parts": Dictionary(uniqueKeysWithValues: parts.map { ($0.key.rawValue, VoiceCasting.dictionary($0.value)) }),
                     "v": version, "at": Date().timeIntervalSince1970 * 1000]
        write(s, book)
    }

    static func forget(_ key: String, _ s: CastStorage) {
        var book = all(s)
        guard book[key] != nil else { return }
        book[key] = nil
        write(s, book)
    }

    static func productionKey(_ id: String) -> String { "p:\(id)" }
    static func scriptKey(_ id: String) -> String { "s:\(id)" }
}

// MARK: - The caster

/// The one cast for a production (or a play): every player on this device reads parts through this.
/// It holds no state of its own; the storage is the cast, so every instance agrees. The storage holds only
/// the person's choices: a part without one reads its Default (`defaultEntry`), never written.
nonisolated final class VoiceCast: Sendable {
    let key: String
    let parts: [PartID]
    /// Each part's stand-in register where the catalog publishes one (catalog DECISIONS 049): auto-cast only, never shown.
    let registers: [PartID: String]
    /// The scenes each part speaks in (§2.8 rule 4): auto-cast only.
    let scenes: [PartID: Set<Int>]
    /// The play whose published phonemes a Kokoro voice reads (contract §4.1).
    let playID: String?
    private let seed: String?
    private let voicesNow: @Sendable () -> [CastVoice]
    private let downloadedNow: @Sendable () -> [CastVoice]
    private let defaultsNow: @Sendable () -> VoiceDefaults
    private let storage: CastStorage

    /// `voices` are the device's own; `downloaded` the Kokoro voices when the model is here. The Default pool is both.
    init(key: String, seed: String? = nil, playID: String? = nil, parts: [PartID], registers: [PartID: String] = [:],
         scenes: [PartID: Set<Int>] = [:],
         voices: @escaping @Sendable () -> [CastVoice], downloaded: @escaping @Sendable () -> [CastVoice] = { [] },
         defaults: @escaping @Sendable () -> VoiceDefaults = { VoiceDefaultsStore.load() },
         storage: CastStorage = .defaults()) {
        self.key = key
        self.seed = seed
        self.playID = playID
        self.parts = parts
        self.registers = registers
        self.scenes = scenes
        self.voicesNow = voices
        self.downloadedNow = downloaded
        self.defaultsNow = defaults
        self.storage = storage
    }

    /// The downloaded (Kokoro) voices on this device now: none until the model is here (never on the TV).
    static let deviceDownloaded: @Sendable () -> [CastVoice] = {
        #if os(iOS) || os(macOS)
        KokoroInstall.castable()
        #else
        []
        #endif
    }

    /// A production's cast, starting from its play's. The voices are this device's (`DeviceVoices`).
    static func production(_ id: String, script: PlayScript) -> VoiceCast {
        VoiceCast(key: VoiceCastBook.productionKey(id), seed: VoiceCastBook.scriptKey(script.id), playID: script.id,
                  parts: script.castParts.map(\.id), registers: script.registers, scenes: ScriptReading.partScenes(script),
                  voices: { DeviceVoices.castable() },
                  downloaded: downloaded(for: script))
    }

    /// An own script has no published phonemes, so no downloaded voice is offered for it (PLAYS-DESIGN §13 item 8).
    private static func downloaded(for script: PlayScript) -> @Sendable () -> [CastVoice] {
        if script.isOwn { return { [] } }
        return deviceDownloaded
    }

    /// A play's own cast, the reader's (Hear the cast).
    static func script(_ script: PlayScript) -> VoiceCast {
        VoiceCast(key: VoiceCastBook.scriptKey(script.id), playID: script.id, parts: script.castParts.map(\.id),
                  registers: script.registers, scenes: ScriptReading.partScenes(script), voices: { DeviceVoices.castable() },
                  downloaded: downloaded(for: script))
    }

    /// The device's own voices.
    func voices() -> [CastVoice] { voicesNow() }

    /// The downloaded (Kokoro) voices now: none until the model is on this device.
    func downloadedVoices() -> [CastVoice] { downloadedNow() }

    func defaults() -> VoiceDefaults { defaultsNow() }

    private func chosen() -> [PartID: VoiceCastEntry] {
        let base = VoiceCastBook.load(key, storage) ?? seed.flatMap { VoiceCastBook.load($0, storage) } ?? [:]
        var out: [PartID: VoiceCastEntry] = [:]
        for (k, raw) in base { if let e = VoiceCasting.normalize(raw) { out[PartID(rawValue: k)] = e } }
        return out
    }

    /// Every part's Default now: auto-cast over the defaults' pool (downloaded first), at the defaults' speed.
    private func auto() -> [PartID: VoiceCastEntry] {
        let d = defaultsNow()
        return VoiceCasting.autoCast(parts, VoiceCasting.pool(downloadedNow() + voicesNow(), d), rate: d.rate, registers: registers, scenes: scenes)
    }

    func resolve(_ part: PartID) -> ResolvedVoice {
        VoiceCasting.resolve(chosen()[part], part, voicesNow(), auto(), downloaded: downloadedNow())
    }

    /// The system voice that reads a Kokoro part's line Kokoro cannot read (no phonemes for the play, a refused
    /// render): the part's Default among the device's own voices at the part's speed (§2.8 rule 10). A system part
    /// reads as resolved.
    func systemFallback(_ part: PartID) -> ResolvedVoice {
        let r = resolve(part)
        guard r.read, let voice = r.voice, voice.engine == .kokoro else { return r }
        let v = voicesNow()
        let d = defaultsNow()
        let a = VoiceCasting.autoCast(parts, VoiceCasting.pool(v, d), rate: d.rate, registers: registers, scenes: scenes)[part]
        guard let fb = v.first(where: { $0.id == a?.voice }) ?? v.first else { return .notRead(r.entry, none: true) }
        return ResolvedVoice(read: true, entry: r.entry, voice: fb, rate: r.rate, pitch: a?.pitch ?? 1, missing: nil, none: false,
                             isDefault: r.isDefault)
    }

    /// The part's casting now: the choice, else its Default.
    func entry(_ part: PartID) -> VoiceCastEntry? { chosen()[part] ?? auto()[part] }

    /// The person's own choice for a part, or nil when it reads its Default.
    func choice(_ part: PartID) -> VoiceCastEntry? { chosen()[part] }

    /// What the part's Default reads now, chosen or not.
    func defaultEntry(_ part: PartID) -> VoiceCastEntry? { auto()[part] }

    /// Merges `change` into the part's choice, else into its Default entry, and keeps it as a choice.
    func set(_ part: PartID, _ change: (inout VoiceCastEntry) -> Void) {
        var cast = chosen()
        var e = cast[part] ?? auto()[part] ?? .notRead
        change(&e)
        guard let next = VoiceCasting.normalize(e) else { return }
        cast[part] = next
        VoiceCastBook.save(key, cast, storage)
    }

    /// Back to the Default: the part's choice is dropped.
    func reset(_ part: PartID) {
        var cast = chosen()
        guard cast[part] != nil else { return }
        cast[part] = nil
        VoiceCastBook.save(key, cast, storage)
    }

    /// Recast all: every part back to its Default.
    func recast() { VoiceCastBook.save(key, [:], storage) }

    /// A production deleted forgets its cast.
    static func forget(production id: String, storage: CastStorage = .defaults()) {
        VoiceCastBook.forget(VoiceCastBook.productionKey(id), storage)
    }
}

// MARK: - What an utterance is told

/// How one player tells the synthesizer to read a part: the cast voice by identifier (never a language),
/// its pitch, and its speed times the session's. Every player builds it here, so a part sounds the same
/// in the recorder, the listen-through and the reader.
nonisolated struct SpeechSetting: Equatable, Sendable {
    let voiceID: String
    let pitch: Float
    let rate: Float

    static func of(_ r: ResolvedVoice, sessionRate: Double = 1) -> SpeechSetting? {
        guard r.read, let v = r.voice else { return nil }
        return SpeechSetting(voiceID: v.id, pitch: Float(r.pitch),
                             rate: min(AVSpeechUtteranceMaximumSpeechRate, AVSpeechUtteranceDefaultSpeechRate * Float(r.rate * sessionRate)))
    }

    func apply(to utterance: AVSpeechUtterance) {
        if let voice = AVSpeechSynthesisVoice(identifier: voiceID) { utterance.voice = voice }
        utterance.pitchMultiplier = pitch
        utterance.rate = rate
    }
}

// MARK: - The device's voices

nonisolated enum DeviceVoices {
    /// Posted on the main thread when the list below has been read.
    static let loaded = Notification.Name("DeviceVoices.loaded")

    private static let store = Store()

    /// The device's voices, kept. Listing them can take over 5 s on a cold speech service, so the main thread never does
    /// it: it gets an empty list and `loaded` follows.
    static func castable() -> [CastVoice] {
        if let kept = store.voices { return kept }
        if !Thread.isMainThread { return store.keep(list()) }
        preload()
        return []
    }

    /// False until the voices have been read once; a screen says nothing about voices until then.
    static var isLoaded: Bool { store.voices != nil }

    /// Reads the voices off the main thread (launch, and when the device's voices change).
    static func preload() {
        store.watch()
        guard store.claim() else { return }
        Task.detached(priority: .userInitiated) {
            _ = store.keep(list())
            await MainActor.run { NotificationCenter.default.post(name: loaded, object: nil) }
        }
    }

    private final class Store: @unchecked Sendable {
        private let lock = NSLock()
        private var kept: [CastVoice]?
        private var reading = false
        private var observer: NSObjectProtocol?

        var voices: [CastVoice]? { lock.withLock { kept } }

        func keep(_ list: [CastVoice]) -> [CastVoice] {
            lock.withLock { kept = list; reading = false }
            return list
        }

        /// True for the one caller that should read.
        func claim() -> Bool {
            lock.withLock {
                if reading { return false }
                reading = true
                return true
            }
        }

        /// A voice downloaded in Settings: read again, keeping the old list until the new one is in.
        func watch() {
            lock.withLock {
                guard observer == nil else { return }
                observer = NotificationCenter.default.addObserver(
                    forName: AVSpeechSynthesizer.availableVoicesDidChangeNotification, object: nil, queue: nil
                ) { _ in DeviceVoices.preload() }
            }
        }
    }

    /// English, local, never a Personal Voice or a novelty voice; best first.
    private static func list() -> [CastVoice] {
        let english = AVSpeechSynthesisVoice.speechVoices().filter {
            $0.language.hasPrefix("en")
                && !$0.voiceTraits.contains(.isPersonalVoice)
                && !$0.voiceTraits.contains(.isNoveltyVoice)
                && !isNovelty(identifier: $0.identifier)
        }
        return VoiceCasting.sorted(english.map(cast), language: AVSpeechSynthesisVoice.currentLanguageCode())
    }

    /// The macOS novelty voices, by the last part of their identifier. The Mac does not always set the novelty trait on them, and a
    /// Default that picked Bahh or Bells for a part would read the play as a joke (2026-11-24, seen on the web's list).
    static let noveltyNames: Set<String> = ["albert", "badnews", "bahh", "bells", "boing", "bubbles", "cellos", "deranged", "goodnews",
                                            "hysterical", "jester", "organ", "superstar", "trinoids", "whisper", "wobble", "zarvox"]

    static func isNovelty(identifier: String) -> Bool {
        noveltyNames.contains(identifier.split(separator: ".").last.map { $0.lowercased() } ?? "")
    }

    static func cast(_ v: AVSpeechSynthesisVoice) -> CastVoice {
        let gender: VoiceGender? = switch v.gender {
        case .male: .male
        case .female: .female
        default: nil
        }
        let tier = switch v.quality {
        case .premium: 2
        case .enhanced: 1
        default: 0
        }
        return CastVoice(id: v.identifier, name: v.name, language: v.language, tier: tier, gender: gender)
    }

    /// The synthesizer's voice for a cast voice: by identifier, never by language.
    static func avVoice(_ v: CastVoice) -> AVSpeechSynthesisVoice? { AVSpeechSynthesisVoice(identifier: v.id) }

    /// The words as spoken: printed italic marks never read.
    static func said(_ text: String) -> String {
        text.replacingOccurrences(of: "_", with: "").trimmingCharacters(in: .whitespacesAndNewlines)
    }
}
