import Foundation

/// One voice of a layered take (PLAYS-DESIGN §2.9 rule 11a): its own file, kept on this device.
nonisolated struct TakeLayer: Codable, Equatable, Sendable {
    let file: String
    let bleed: Bool
}

/// One take: the performer's line window only, never the stand-in around it
/// (PLAYS-DESIGN §4.2). Immutable once written; choosing another take never
/// deletes it (§8 rule 5).
nonisolated struct Take: Codable, Identifiable, Equatable, Sendable {
    enum Capture: String, Codable, Sendable {
        /// Headphones on, the microphone unprocessed.
        case direct
        /// No headphones: voice processing cancelled the device's own playback.
        case aec
        /// Taken in a read room (PLAYS-DESIGN §12.10): no cue played, so there is nothing to cancel.
        case room
    }

    let id: String
    let lineID: String
    let part: PartID
    /// The file name inside `takes/`.
    let file: String
    let created: Date
    let frames: Int
    let sampleRate: Double
    let capture: Capture
    /// What the performer heard before this line: a take id per cue line, or
    /// `Take.standIn` where the device voice read it live.
    let heard: [String: String]
    /// Integrated loudness (ITU-R BS.1770), stored, never written into the take.
    let loudness: Double?
    let peak: Float
    /// The bleed check found the device voice in the microphone (§5 rule 2).
    let bleed: Bool
    /// A performed cue (B32 §3.1 item 6): the sound slot this take was recorded for. Such a take is the slot's, never its
    /// line's chosen take and never in the line's take list.
    var cue: String? = nil
    /// The voices summed into `file`, when there are more than one (§2.9 rule 11a); never sent.
    var layers: [TakeLayer]? = nil

    var voices: [TakeLayer] { layers ?? [TakeLayer(file: file, bleed: bleed)] }
    /// The files a deleted take leaves behind: its own and each voice's.
    var files: Set<String> { Set([file] + voices.map(\.file)) }

    static let standIn = "standin"

    var seconds: Double { Double(frames) / sampleRate }
}

/// Where a part stands in the relay.
nonisolated struct PartState: Codable, Equatable, Sendable {
    enum Status: String, Codable, Sendable { case open, recording, done, silent }
    var status: Status = .open
    /// The name the performer typed, or nil. It leaves the device only as the director's name when the production is shared.
    var performer: String?
}

/// What a part's card says (PLAYS-DESIGN §2.13 rule 1), the same for a part on this device, one on the Worker, an
/// invitation's and the TV's. An open part with no take says nothing: its line count already stands on the card.
nonisolated enum PartWords {
    static func line(_ status: PartState.Status, name: String?, have: Int, of count: Int) -> String? {
        switch status {
        case .open: have > 0 ? "\(have) of \(count)" : nil
        case .recording: (name.map { "\($0) \u{00B7} " } ?? "") + "\(have) of \(count)"
        case .done: name.map { "\($0) \u{00B7} recorded" } ?? "Recorded"
        case .silent: "Left silent"
        }
    }
}

/// What one line of a run through did: the take the line had before the run
/// (nil for none) and every take the run made for it, for Discard the run.
nonisolated struct RunNote: Equatable, Sendable {
    let lineID: String
    let prior: String?
    var takes: [String]
}

/// The production record (`Plays/<id>/production.json`, §6): who took which
/// part, every take and what it heard, the chosen take per line, and the state
/// the mix was rendered from.
nonisolated struct Production: Codable, Identifiable, Equatable, Sendable {
    let id: String
    let scriptID: String
    /// An own script's change moves these (`ProductionStore.adopt`); a catalog script's never do.
    private(set) var scriptRevision: String
    private(set) var title: String
    let created: Date
    var parts: [PartID: PartState] = [:]
    var takes: [Take] = []
    /// line id -> take id
    var chosen: [String: String] = [:]
    var roomTone: [String] = []
    var listenedThrough = false
    /// The chosen takes `mix.m4a` was rendered from; a different set means the
    /// mix is stale and is rebuilt.
    var mixedFrom: String?
    /// The read room this production keeps takes for (`room: CODE`, PLAYS-DESIGN §12.10), the Worker production a
    /// class room writes, and the take ids still waiting to be sent to the room's receiver.
    var room: String?
    var roomPid: String?
    /// The room's kind, `adult` or `class`; a room production without one is treated as a class's (PLAYS-DESIGN §2.14 rule 11).
    var roomKind: String?
    var roomOutbox: [String]?
    /// The sound board's cues placed against lines (B32 §5.1); absent from the record until a sound is placed.
    var sound: SoundBlock?
    /// The scene this production records (PLAYS-DESIGN §2.12), absent for the whole play. Never in the fingerprint.
    private(set) var range: ProductionRange?
    /// The record's format: 2 since a range may stand in it; a record without one is format 1, read as it is.
    private(set) var format: Int?

    static let currentFormat = 2

    /// `range` and the scene's `heading` make a production of one scene: its parts the range's, its title "Adelphi, Scene II".
    /// A range that does not resolve makes a whole-play production.
    init(id: String = UUID().uuidString, script: PlayScript, range: ProductionRange? = nil, heading: String? = nil, created: Date = .now) {
        let whole = script.whole
        let cut = whole.scoped(to: range)
        self.id = id
        scriptID = whole.id
        scriptRevision = whole.revision
        title = cut.scope == nil ? whole.title : ProductionRange.title(whole.title, heading: heading)
        self.created = created
        self.range = cut.scope
        format = Self.currentFormat
        for part in cut.castParts { parts[part.id] = PartState() }
    }

    /// A record a newer app wrote: kept on disk, never listed or rewritten here.
    var isTooNew: Bool { (format ?? 1) > Self.currentFormat }

    /// Reads an older record as the current format: nothing but `format` changes, so no fingerprint moves.
    var migrated: Production {
        guard format == nil else { return self }
        var p = self
        p.format = Self.currentFormat
        return p
    }

    /// The scene's range gone (rule 4): the whole play under the play's title, its takes kept, to be listened through again.
    func droppingRange(whole script: PlayScript) -> Production {
        var p = self
        let whole = script.whole
        p.range = nil
        p.title = whole.title
        for part in whole.castParts where p.parts[part.id] == nil { p.parts[part.id] = PartState() }
        p.listenedThrough = false
        p.mixedFrom = nil
        return p
    }

    func state(of part: PartID) -> PartState { parts[part] ?? PartState() }

    func take(_ id: String) -> Take? { takes.first { $0.id == id } }

    func chosenTake(for lineID: String) -> Take? { chosen[lineID].flatMap(take) }

    /// The chosen take when it counts toward the play: a take the bleed check
    /// flagged holds the device voice, so it is kept on disk but never counts
    /// or reaches the mix (§5 rule 2, §8 rule 3).
    func usableTake(for lineID: String) -> Take? { chosenTake(for: lineID).flatMap { $0.bleed ? nil : $0 } }

    /// A line's takes; a performed cue (`cue`) is its slot's, never the line's.
    func takes(for lineID: String) -> [Take] { takes.filter { $0.lineID == lineID && $0.cue == nil } }

    /// A new take becomes the line's chosen one; the older takes stay.
    mutating func add(_ take: Take) {
        takes.append(take)
        chosen[take.lineID] = take.id
        listenedThrough = false
    }

    /// `take` in `oldID`'s place, as its line's chosen take: a line keeps one take however many voices are in it.
    mutating func replace(_ oldID: String, with take: Take) {
        guard let at = takes.firstIndex(where: { $0.id == oldID }) else { return add(take) }
        takes[at] = take
        chosen[take.lineID] = take.id
        listenedThrough = false
    }

    mutating func choose(_ takeID: String) {
        guard let take = take(takeID) else { return }
        if chosen[take.lineID] != takeID { listenedThrough = false }
        chosen[take.lineID] = takeID
    }

    /// Takes a sound slot plays (a performed cue, B32 §3.1 item 6): kept like a chosen take.
    var soundTakeIDs: Set<String> { sound?.takeIDs ?? [] }

    var unusedTakes: [Take] {
        let keep = Set(chosen.values).union(soundTakeIDs)
        return takes.filter { !keep.contains($0.id) }
    }

    /// Removes every take that is not a line's chosen one and returns them, so
    /// the store deletes their files (§6, "discard unused takes"). With `lines`,
    /// only unchosen takes of those lines go (the studio's Delete Unused Takes is one part's, §2.9 rule 4).
    mutating func discardUnused(lines: Set<String>? = nil) -> [Take] {
        let gone = unusedTakes.filter { lines?.contains($0.lineID) ?? true }
        let ids = Set(gone.map(\.id))
        takes.removeAll { ids.contains($0.id) }
        return gone
    }

    /// Deletes one take, the person's own act (§2.9 rule 4): only when it is not its line's chosen take, the
    /// one the play uses. Returns what went, so the store deletes its file; the chosen take is refused (empty).
    mutating func deleteTake(_ takeID: String) -> [Take] {
        guard let take = take(takeID), chosen[take.lineID] != takeID, !soundTakeIDs.contains(takeID) else { return [] }
        takes.removeAll { $0.id == takeID }
        return [take]
    }

    /// Discards a run: every take it made is removed and each line goes back to the take it had
    /// before, when that take still exists. Returns the removed takes so the store deletes their
    /// files (§8 rule 5: only the person's own act removes a take).
    mutating func discardRun(_ run: [RunNote]) -> [Take] {
        let ids = Set(run.flatMap(\.takes))
        let gone = takes.filter { ids.contains($0.id) }
        takes.removeAll { ids.contains($0.id) }
        for note in run {
            if let prior = note.prior, takes.contains(where: { $0.id == prior }) {
                chosen[note.lineID] = prior
            } else {
                chosen[note.lineID] = nil
            }
        }
        if !gone.isEmpty { listenedThrough = false }
        return gone
    }

    /// The own script this was cast from changed (PLAYS-DESIGN §13 item 5): its title, revision and parts follow, every
    /// take stays, and lines added, left out or split (`lines`) make the play unfinished.
    mutating func adopt(_ script: PlayScript, lines: Bool) {
        title = script.title
        scriptRevision = script.revision
        parts = Dictionary(uniqueKeysWithValues: script.castParts.map { ($0.id, parts[$0.id] ?? PartState()) })
        if lines {
            listenedThrough = false
            mixedFrom = nil
        }
    }

    var chosenFingerprint: String {
        let takes = chosen.sorted { $0.key < $1.key }.map { "\($0.key)=\($0.value)" }.joined(separator: ",")
        guard SoundMix.hasSound(sound), let sound else { return takes }
        return "\(takes)|sound=\(sound.canonical)"
    }

    /// At least one take, of any part: what makes a production count (Decision 079).
    var hasTake: Bool { !takes.isEmpty }
}
