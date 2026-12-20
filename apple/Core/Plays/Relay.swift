import Foundation

/// The relay (PLAYS-DESIGN §2.3-2.5): pure functions of the script and the
/// production, so every platform can prove the same order.
///
/// C7 (owner 2026-10-23) and Decision 098 (owner 2026-12-18, §2.13): any open part, in any order, whatever else
/// is held; a part is put down unfinished and picked up again, and is done by itself when its last line has a
/// take. The largest open part is suggested, never forced. Sound effects and stage directions may be left silent;
/// a speaking part may not (C6, below).
nonisolated enum Relay {
    enum Refusal: Error, Equatable {
        case notOpen
        case speakingPartCannotBeSilent
    }

    static func order(_ script: PlayScript) -> [PartID] { script.castParts.map(\.id) }

    /// A range production offers only the range's parts; a whole-play one every part, as before.
    static func inRange(_ part: PartID, _ production: Production, _ script: PlayScript) -> Bool {
        let scoped = script.scoped(for: production)
        return scoped.scope == nil || order(scoped).contains(part)
    }

    /// The suggested part: the largest open part, whatever else is held.
    static func next(_ production: Production, _ script: PlayScript) -> PartID? {
        order(script.scoped(for: production)).first { production.state(of: $0).status == .open }
    }

    /// The largest held part: the one a cast sheet shows beside itself before any is picked.
    static func firstHeld(_ production: Production, _ script: PlayScript) -> PartID? {
        order(script.scoped(for: production)).first { production.state(of: $0).status == .recording }
    }

    /// `open` or `silent` to held. A part taken with every line already in is done at once.
    static func take(_ part: PartID, performer: String?, in production: Production,
                     script: PlayScript) throws(Refusal) -> Production {
        guard inRange(part, production, script), order(script.scoped(for: production)).contains(part),
              [.open, .silent].contains(production.state(of: part).status) else { throw .notOpen }
        var p = production
        let name = performer?.trimmingCharacters(in: .whitespacesAndNewlines)
        p.parts[part] = PartState(status: .recording, performer: (name?.isEmpty ?? true) ? nil : name)
        return settle(p, script)
    }

    /// Held to open: every take and the chosen map stay, the name leaves.
    static func putDown(_ part: PartID, in production: Production, script: PlayScript) throws(Refusal) -> Production {
        guard production.state(of: part).status == .recording else { throw .notOpen }
        var p = production
        p.parts[part] = PartState()
        return p
    }

    /// The only thing that writes `done`: a held part with no line missing is done, a done part with a line missing
    /// is held again by the same person. Open and silent parts are never touched. `forwardOnly` is a shared
    /// production's rule: the Worker never moves `done` back by itself.
    static func settle(_ production: Production, _ script: PlayScript, forwardOnly: Bool = false) -> Production {
        var p = production
        for part in order(script.scoped(for: production)) {
            let status = production.state(of: part).status
            guard status == .recording || status == .done else { continue }
            let whole = missingLines(part, in: production, script: script).isEmpty
            if status == .recording, whole { p.parts[part]?.status = .done }
            if status == .done, !whole, !forwardOnly { p.parts[part]?.status = .recording }
        }
        return p
    }

    /// Where Record opens for a part: its first line with no take on this device and none chosen on the Worker (`chosen`,
    /// the record's line to take), so a person who takes a part over goes on from where it stands, never from line 1 (walk WT-04).
    static func firstOpenLine(_ part: PartID, in production: Production, script: PlayScript, chosen: [String: String] = [:]) -> String? {
        missingLines(part, in: production, script: script).first { chosen[$0] == nil }
    }

    /// Lines of the part with no chosen take, or whose chosen take the bleed
    /// check flagged: that line needs a re-take with headphones.
    static func missingLines(_ part: PartID, in production: Production, script: PlayScript) -> [String] {
        script.scoped(for: production).lines(for: part).map(\.id).filter { production.usableTake(for: $0) == nil }
    }

    /// C6: nobody takes a part. Only sound effects and stage
    /// directions may be left silent; a speaking part nobody takes leaves the play
    /// unfinished, and it never gets a stored synthetic voice.
    static func leaveSilent(_ part: PartID, in production: Production, script: PlayScript) throws(Refusal) -> Production {
        guard !part.isSpeaking else { throw .speakingPartCannotBeSilent }
        guard [.open, .recording].contains(production.state(of: part).status),
              inRange(part, production, script) else { throw .notOpen }
        var p = production
        p.parts[part] = PartState(status: .silent)
        return p
    }

    /// Speaking lines with no unflagged human take.
    static func missingSpeech(_ production: Production, _ script: PlayScript) -> [String] {
        script.scoped(for: production).speechLineIDs.filter { production.usableTake(for: $0) == nil }
    }

    /// Lines of any kind whose chosen take the bleed check flagged.
    static func needsRetake(_ production: Production, _ script: PlayScript) -> [String] {
        script.scoped(for: production).lines.map(\.id).filter { production.chosenTake(for: $0)?.bleed == true }
    }

    /// Every speaking line has an unflagged human take and no chosen take is
    /// flagged: only then can the play be mixed.
    static func isComplete(_ production: Production, _ script: PlayScript) -> Bool {
        missingSpeech(production, script).isEmpty && needsRetake(production, script).isEmpty
    }

    /// The lines that cue a performer's line (§2.4): the previous line where
    /// another part speaks it, or, for a run-up, the two lines before it.
    static func cueLines(before lineID: String, in script: PlayScript, runUp: Bool) -> [ScriptLine] {
        guard let index = script.lines.firstIndex(where: { $0.id == lineID }) else { return [] }
        let me = script.lines[index].part
        let before = script.lines[..<index].filter { $0.kind == .speech }
        if runUp { return Array(before.suffix(2)) }
        guard let last = before.last, last.part != me else { return [] }
        return [last]
    }
}
