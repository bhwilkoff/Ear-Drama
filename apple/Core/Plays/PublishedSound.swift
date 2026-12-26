import Foundation

/// A finished ear drama keeps its sound (PLAYS-DESIGN §11.5a): what Publish sends, and the production a listener
/// builds the maker's mix from.
nonisolated enum PublishedSound {
    /// One of the item's files: a line's chosen take, or a performed cue.
    struct File: Codable, Equatable, Sendable {
        var lineID: String?
        var take: String?
        var file: String
        var frames: Int
        var sampleRate: Double
        var loudness: Double?
        var peak: Double?

        enum CodingKeys: String, CodingKey { case lineID = "line_id", take, file, frames, sampleRate = "sample_rate", loudness, peak }
    }

    /// A pack cue's manifest row: where it came from goes with it.
    struct Cue: Codable, Equatable, Sendable {
        struct Source: Codable, Equatable, Sendable { var name: String; var page: String }
        struct License: Codable, Equatable, Sendable { var id: String; var evidence: String; var url: String? }
        var id: String
        var title: String
        var source: Source?
        var license: License?

        init(id: String, title: String, source: Source? = nil, license: License? = nil) {
            self.id = id
            self.title = title
            self.source = source
            self.license = license
        }

        init(_ c: SoundBoard.PackCue) {
            self.init(id: c.id, title: c.title, source: Source(name: c.source.name, page: c.source.page),
                      license: License(id: c.license.id, evidence: c.license.evidence, url: c.license.url))
        }
    }

    struct Body: Encodable, Equatable, Sendable {
        var sound: SoundBlock
        var cues: [Cue]
    }

    /// The block as it may leave the device: the given slots only, without silent ones, own sounds, a cue with no row,
    /// or a performed take `sent` does not hold. Nil when nothing is left.
    static func cut(_ block: SoundBlock, lines: Set<String>, rows: [String: Cue], sent: Set<String>) -> Body? {
        var out = block
        var used: [String: Cue] = [:]
        out.slots = block.slots.compactMap { slot in
            guard !slot.silent, lines.contains(slot.line) else { return nil }
            var kept = slot
            kept.sounds = slot.sounds.filter { s in
                switch s.src {
                case .own: return false
                case let .take(id): return sent.contains(id)
                case let .pack(_, id):
                    guard let row = rows[id] else { return false }
                    used[id] = row
                    return true
                }
            }
            return kept.sounds.isEmpty ? nil : kept
        }
        return out.slots.isEmpty ? nil : Body(sound: out, cues: used.values.sorted { $0.id < $1.id })
    }

    /// The item's line files as the chosen takes, its performed cues the Sound part's, and the published block the
    /// sound. A line taken back off the item is read as a direction, so the rest still plays in place.
    static func production(script: PlayScript, drama: FinishedPlay) -> (script: PlayScript, production: Production)? {
        guard let sound = drama.sound, drama.scriptRevision == script.revision, let lines = drama.lines, !lines.isEmpty else { return nil }
        let byLine = Dictionary(lines.compactMap { f in f.lineID.map { ($0, f) } }, uniquingKeysWith: { a, _ in a })
        let cut = script.keepingSpeech(Set(byLine.keys))
        var p = Production(id: "drama-\(drama.id)", script: cut)
        func take(_ id: String, _ line: String, _ part: PartID, _ f: File) -> Take {
            Take(id: id, lineID: line, part: part, file: f.file, created: .distantPast, frames: f.frames, sampleRate: f.sampleRate,
                 capture: .direct, heard: [:], loudness: f.loudness, peak: Float(f.peak ?? 0), bleed: false)
        }
        for line in cut.lines {
            guard let f = byLine[line.id] else { continue }
            p.takes.append(take("l-\(line.id)", line.id, line.part, f))
            p.chosen[line.id] = "l-\(line.id)"
        }
        for f in drama.performed ?? [] {
            guard let id = f.take else { continue }
            let line = sound.slots.first { $0.sounds.contains { $0.src == .take(id) } }?.line ?? ""
            p.takes.append(take(id, line, .sound, f))
        }
        p.sound = sound
        return (cut, p)
    }

    /// The names of the sounds a mix left out, for the page to say.
    static func missingNames(_ left: [String], in drama: FinishedPlay) -> [String] {
        let titles = Dictionary((drama.cues ?? []).map { ($0.id, $0.title) }, uniquingKeysWith: { a, _ in a })
        return (drama.sound?.slots ?? []).flatMap(\.sounds).filter { left.contains($0.id) }.map { s in
            if case let .pack(_, id) = s.src { titles[id] ?? "a sound" } else { "a performed sound" }
        }
    }
}
