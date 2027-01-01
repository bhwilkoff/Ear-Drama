import Foundation

/// Shared plays, phase 2 (LOOP-PLAN M8, PLAYS-DESIGN §11.7): a production on
/// this device, linked to its record on the Worker. No SwiftUI; the cast sheet
/// draws it and `PlaysShareTests` runs it against a stub Worker. The web's
/// `js/plays-share.js` is the same logic, function for function.
///
/// The Worker is the arbiter (C7): who holds which part, which take is chosen.
/// Nothing here decides a claim; it asks and shows the answer. Takes are
/// recorded on this device exactly as phase 1 records them, then uploaded:
/// only the chosen take of each line of a part this person holds, never one
/// the bleed check flagged (it holds the device voice, §5). A take reaches only
/// the members, so uploading asks no consent (Decision 072); the CC0 consent
/// comes before Publish, which waits for the Worker to reach archive.org. The Apple TV
/// compiles only the parts that read a record (§11.7 rule 12).
enum PlaysShare {
    /// A cast sheet's parts for a shared production: the Worker's cast lists Sound only where the script prints a sound
    /// line, so Sound shows only where the record holds it (B32: the board's Sound part stays on this device). A Sound row
    /// with no board behind it never appears. Without a record, every part.
    static func castParts(_ script: PlayScript, _ rec: SharedRecord?) -> [CastPart] {
        guard let rec else { return script.castParts }
        return script.scoped(to: rec.range).castParts.filter { $0.id != .sound || rec.parts[PartID.sound.rawValue] != nil }
    }

    /// The one line shown while the Worker cannot upload to archive.org (P6).
    static let publishWaits = "Publishing opens when the Ear Drama archive account is connected."

    /// Publish for the director of a complete play (rule 9). Whether the Worker can upload is `PlaysConsent.publishes`.
    static func canPublish(_ rec: SharedRecord, _ script: PlayScript, _ me: String?) -> Bool {
        me != nil && rec.director == me && rec.archive == nil && OwnShare.publishable(rec) && complete(rec, script)
    }

    /// Members who hold a chosen take: each consents for their own recording (Decision 059).
    static func performers(_ rec: SharedRecord) -> [SharedRecord.Member] {
        // A maker with no account is credited by the name they gave; they have not agreed and cannot here (PLAYS-DESIGN §12.11).
        rec.members.filter { $0.performer == true }
            + rec.credits.map { SharedRecord.Member(userID: "credit:" + $0.name, displayName: $0.name, director: false, performer: true, consented: false) }
    }

    /// A performer who is not the director, in a complete play, who has not agreed yet.
    static func needsMyConsent(_ rec: SharedRecord, _ script: PlayScript, _ me: String?) -> Bool {
        guard let me, rec.archive == nil, OwnShare.publishable(rec), rec.director != me, complete(rec, script) else { return false }
        return performers(rec).contains { $0.userID == me && $0.consented != true }
    }

    /// The performers other than the director who have not agreed: Publish waits on them.
    static func waitingOn(_ rec: SharedRecord) -> [SharedRecord.Member] {
        performers(rec).filter { $0.userID != rec.director && $0.consented != true }
    }

    #if os(iOS) || os(macOS)
    /// A performer's own agreement at the version the Worker served; nothing is queued.
    static func agree(api: any PlaysTransport, store: ProductionStore, localID: String, pid: String,
                      consent: PlaysConsent) async throws {
        guard consent.publishes == true else { throw PlaysRefusal.code("publish_waits") }
        try await api.agree(pid, version: consent.version)
        try store.setShare(localID, ProductionShare(pid: pid, consented: consent.version))
    }

    /// Publish after the consent screen (rule 6, Decisions 059 and 072): the agreement at the
    /// version the Worker served is recorded, then the job is queued.
    static func publish(api: any PlaysTransport, store: ProductionStore, localID: String, pid: String,
                        consent: PlaysConsent, script: PlayScript? = nil, rec: SharedRecord? = nil,
                        packRows: () async throws -> [String: PublishedSound.Cue] = { [:] }) async throws -> PublishJob {
        guard consent.publishes == true else { throw PlaysRefusal.code("publish_waits") }
        try await api.agree(pid, version: consent.version)
        try store.setShare(localID, ProductionShare(pid: pid, consented: consent.version))
        if let script, let rec, let body = try await soundToPublish(api: api, store: store, localID: localID, pid: pid,
                                                                    script: script, rec: rec, packRows: packRows) {
            return try await api.publish(pid, sound: body)
        }
        return try await api.publish(pid)
    }

    /// A Worker from before published sound answers these for a performed cue's upload; the play goes out without it.
    static let cueUntaken: Set<String> = ["line_is_another_part", "no_such_line", "director_only"]

    /// The production's sound as it publishes (§11.5a): own sounds never leave the device, each performed cue is sent
    /// now as a take of the Sound part, and each pack cue carries its row. Nil when nothing is left.
    static func soundToPublish(api: any PlaysTransport, store: ProductionStore, localID: String, pid: String, script: PlayScript,
                               rec: SharedRecord, packRows: () async throws -> [String: PublishedSound.Cue]) async throws -> PublishedSound.Body? {
        guard let p = store.production(localID), let block = p.sound, !block.slots.isEmpty else { return nil }
        let lines = Set(script.scoped(for: p).lines.map(\.id))
        let slots = block.slots.filter { !$0.silent && lines.contains($0.line) }
        let cues = slots.flatMap(\.sounds)
        let rows = cues.contains { if case .pack = $0.src { true } else { false } } ? try await packRows() : [:]
        var sent = Set(rec.takes.map(\.id))
        for slot in slots {
            for s in slot.sounds {
                guard case let .take(id) = s.src, !sent.contains(id), let t = p.take(id), !t.bleed else { continue }
                var meta = metaOf(t)
                meta.lineID = slot.line
                meta.part = PartID.sound.rawValue
                meta.cue = slot.id
                do {
                    try await api.upload(pid, takeID: id, audio: try store.readTake(localID, file: t.file),
                                         contentType: contentType(t.file), meta: meta)
                    sent.insert(id)
                } catch let r as PlaysRefusal {
                    if r.code == "take_exists" { sent.insert(id) } else if !cueUntaken.contains(r.code ?? "") { throw r }
                }
            }
        }
        return PublishedSound.cut(block, lines: lines, rows: rows, sent: sent)
    }

    /// The publishing device sends each line's chosen take, and each performed cue, one at a time (Decision 082).
    /// `not_ready` waits for the Worker to lay the item out; a file already there, or not this device's to send, is
    /// passed over. Returns the refusal's code, or nil when every file went.
    static func sendFiles(api: any PlaysTransport, store: ProductionStore, localID: String, pid: String, script: PlayScript,
                          waitBetween: Duration = .seconds(60), tries: Int = 30) async -> String? {
        guard let p = store.production(localID) else { return nil }
        var todo: [(String, Take)] = script.scoped(for: p).lines.compactMap { l in p.chosenTake(for: l.id).map { (l.id, $0) } }
        todo += p.takes.filter { $0.cue != nil }.map { ("cue:\($0.id)", $0) }
        for (name, take) in todo {
            guard let bytes = try? store.readTake(localID, file: take.file) else { continue }
            var done = false
            for _ in 0..<tries where !done {
                do {
                    try await api.archiveFile(pid, lineID: name, audio: bytes, contentType: contentType(take.file))
                    done = true
                } catch let r as PlaysRefusal {
                    if ["already_sent", "no_such_file", "not_your_take"].contains(r.code ?? "") { done = true }
                    else if r.code == "not_ready" || r.status == 503 { try? await Task.sleep(for: waitBetween) }
                    else { return r.code ?? "error" }
                } catch { return "error" }
            }
            if !done { return "not_ready" }
        }
        return nil
    }
    #endif

    nonisolated struct CastLine: Codable, Equatable, Sendable {
        let id: String
        let part: String
    }

    /// The cast sheet the Worker checks against its manifest: every line in script order.
    static func castSheet(_ script: PlayScript) -> [CastLine] {
        script.whole.lines.map { CastLine(id: $0.id, part: $0.part.rawValue) }
    }

    static func isMine(_ rec: SharedRecord, _ part: PartID, _ me: String?) -> Bool {
        let s = rec.part(part)
        return (s.status == .recording || s.status == .done) && me != nil && s.userID == me
    }

    static func recordingPart(_ rec: SharedRecord) -> PartID? {
        rec.parts.keys.sorted().first { rec.parts[$0]?.status == .recording }.map(PartID.init(rawValue:))
    }

    static func myParts(_ rec: SharedRecord, _ me: String?) -> [PartID] {
        rec.parts.keys.sorted().map(PartID.init(rawValue:)).filter { isMine(rec, $0, me) }
    }

    static func published(_ rec: SharedRecord?) -> Bool { rec?.archive?.status == "published" }

    /// The parts whose takes this person may send: every part they hold, done or not (§2.13 rule 6).
    static func ownParts(_ rec: SharedRecord, _ me: String?) -> [PartID] { myParts(rec, me) }

    /// What the record says about the archive.org job, in essential words (rule 9).
    enum ArchiveLine: Equatable {
        case waiting(String)
        case published(URL?)
        case failed(String)
    }

    static func archiveLine(_ rec: SharedRecord) -> ArchiveLine? {
        guard let a = rec.archive else { return nil }
        switch a.status {
        case "published": return .published(a.url.flatMap(URL.init(string:)))
        case "failed": return .failed(a.reason.map { lines[$0] ?? $0 } ?? "Publishing failed.")
        case "uploading": return .waiting("Uploading to archive.org")
        default: return .waiting("Queued for archive.org")
        }
    }

    /// Publish again, after a failure: the director's agreement stands, so the Worker is asked again.
    static func canPublishAgain(_ rec: SharedRecord, _ me: String?) -> Bool {
        me != nil && rec.director == me && rec.archive?.status == "failed"
    }

    /// A line of a published play this person may change (P12): their own (Replace, Remove), or,
    /// for the director, another's (Remove, with a reason).
    struct Change: Identifiable, Equatable {
        var line: ScriptLine
        var replace: Bool
        var needsReason: Bool
        var id: String { line.id }
    }

    static func changeableLines(_ rec: SharedRecord, _ script: PlayScript, _ me: String?) -> [Change] {
        guard published(rec), me != nil else { return [] }
        let own = Set(ownParts(rec, me))
        return script.lines.compactMap { l in
            guard l.kind == .speech, rec.chosen[l.id] != nil else { return nil }
            if own.contains(l.part) { return Change(line: l, replace: true, needsReason: false) }
            return rec.director == me ? Change(line: l, replace: false, needsReason: true) : nil
        }
    }

    /// The owner's switch (Decision 066, P1): false until the take store exists.
    static func uploadsOpen(_ rec: SharedRecord?) -> Bool { rec != nil && rec?.uploads != false }

    /// Any open or silent part may be taken, whatever else is held (§2.13 rule 6).
    static func canClaim(_ rec: SharedRecord, _ part: PartID) -> Bool {
        [.open, .silent].contains(rec.part(part).status)
    }

    /// A device that does not hold every take of a Recorded shared play says where they are (§2.14 rule 8): the
    /// director's chosen name, else "the director's" (a class's play: "your teacher's").
    static func recordingLine(_ rec: SharedRecord) -> String {
        let named = rec.members.first(where: \.director)?.displayName?.trimmingCharacters(in: .whitespaces)
        let whose = named.flatMap { $0.isEmpty ? nil : $0 } ?? (rec.classID != nil ? "your teacher" : "the director")
        return "The recording is on \(whose)'s device."
    }

    /// The line a cast sheet shows in the finished block's place: nil while the play is not Recorded, or this device
    /// holds every take (then the block itself stands there).
    static func recordedElsewhere(_ local: Production, _ script: PlayScript, _ rec: SharedRecord?) -> String? {
        guard let rec, complete(rec, script), !Relay.isComplete(local, script) else { return nil }
        return recordingLine(rec)
    }

    /// Every speaking line chosen: the director may publish.
    static func complete(_ rec: SharedRecord, _ script: PlayScript) -> Bool {
        script.scoped(to: rec.range).speechLineIDs.allSatisfy { rec.chosen[$0] != nil }
    }

    #if os(iOS) || os(macOS)
    /// My takes of the parts I hold that have not reached the director yet: the fact under my card.
    static func onThisDevice(_ local: Production, _ script: PlayScript, _ rec: SharedRecord, _ me: String?, sent: [String]?) -> Int {
        let gone = Set(sent ?? [])
        return chosenOfMine(local, script, rec, me).filter { !$0.bleed && !gone.contains($0.id) }.count
    }

    static func onThisDeviceLine(_ n: Int) -> String { n == 1 ? "1 take on this device" : "\(n) takes on this device" }

    /// The local record follows the Worker's parts: a part this person holds is held here (the store then settles
    /// it done from this device's takes, §2.13 rule 6); done and silent come across with the performer's name;
    /// anyone else's held part is open here, since this device has nothing to record in it.
    static func mirror(_ local: Production, _ rec: SharedRecord, _ me: String?) -> Production {
        var n = local
        n.parts = [:]
        for (id, s) in rec.parts {
            let status: PartState.Status = s.status == .recording ? (s.userID == me && me != nil ? .recording : .open) : s.status
            n.parts[PartID(rawValue: id)] = PartState(status: status, performer: status == .open ? nil : s.performer)
        }
        return n
    }

    @discardableResult
    static func follow(_ store: ProductionStore, localID: String, rec: SharedRecord, me: String?) throws -> Production? {
        guard let local = store.production(localID) else { return nil }
        let n = store.settled(mirror(local, rec, me))
        if n != local { try store.save(n) }
        return n
    }

    /// The chosen take of each line of a part this person holds that the
    /// Worker does not have yet, never a flagged one (§5; the Worker refuses
    /// one anyway).
    static func pending(_ local: Production, _ script: PlayScript, _ rec: SharedRecord, _ me: String?) -> [Take] {
        chosenOfMine(local, script, rec, me).filter { !$0.bleed }
    }

    /// The flagged takes `pending` leaves out: each needs a re-take with headphones.
    static func flagged(_ local: Production, _ script: PlayScript, _ rec: SharedRecord, _ me: String?) -> Int {
        chosenOfMine(local, script, rec, me).filter(\.bleed).count
    }

    static func chosenOfMine(_ local: Production, _ script: PlayScript, _ rec: SharedRecord,
                                     _ me: String?) -> [Take] {
        let onServer = Set(rec.takes.map(\.id))
        return ownParts(rec, me).flatMap { part in
            script.lines(for: part).compactMap { local.chosenTake(for: $0.id) }.filter { !onServer.contains($0.id) }
        }
    }

    /// The take's fields as the Worker reads them from `x-take` (docs/WORKER.md).
    static func metaOf(_ t: Take) -> TakeMeta {
        TakeMeta(lineID: t.lineID, part: t.part.rawValue, file: t.file, created: t.created.timeIntervalSinceReferenceDate,
                 frames: t.frames, sampleRate: t.sampleRate, capture: t.capture.rawValue, heard: t.heard,
                 peak: Double(t.peak), bleed: t.bleed, loudness: t.loudness.flatMap { $0.isFinite ? $0 : nil })
    }

    static func contentType(_ file: String) -> String {
        file.lowercased().hasSuffix(".wav") ? "audio/wav" : "audio/flac"
    }

    nonisolated struct UploadResult: Equatable, Sendable {
        enum Stop: Equatable, Sendable { case uploadsOff }
        var sent = 0
        var flagged = 0
        var stopped: Stop?
        var error: PlaysRefusal?
    }

    /// Uploads this person's pending takes to the members (Decision 072: no
    /// consent is asked; `GET /consent` is read only for the owner's switch).
    static func upload(api: any PlaysTransport, store: ProductionStore, local: Production, script: PlayScript,
                       rec: SharedRecord, me: String?) async -> UploadResult {
        var result = UploadResult(flagged: flagged(local, script, rec, me))
        let send = pending(local, script, rec, me)
        guard !send.isEmpty, let link = store.share(local.id) else { return result }
        guard uploadsOpen(rec) else {
            result.stopped = .uploadsOff
            return result
        }
        do {
            let consent = try await api.consent()
            if consent.uploads == false {
                result.stopped = .uploadsOff
                return result
            }
            for t in send {
                let bytes = try store.readTake(local.id, file: t.file)
                do {
                    try await api.upload(link.pid, takeID: t.id, audio: bytes, contentType: contentType(t.file), meta: metaOf(t))
                    result.sent += 1
                } catch {
                    let r = PlaysRefusal.from(error)
                    if r.code == "take_exists" { continue }
                    throw r
                }
            }
            // The person's own choice of take wins on the Worker too.
            let fresh = try await api.get(link.pid)
            for part in ownParts(fresh, me) {
                for line in script.lines(for: part) {
                    if let mine = local.chosen[line.id], fresh.chosen[line.id] != mine, fresh.takes.contains(where: { $0.id == mine }) {
                        _ = try await api.choose(link.pid, takeID: mine)
                    }
                }
            }
        } catch {
            result.error = PlaysRefusal.from(error)
        }
        return result
    }

    /// The chosen take of each line as this device should play it: the
    /// Worker's for every line, except a line of a part this person holds,
    /// where their own choice stands until it is uploaded. A line the Worker
    /// no longer shows (blocked, reported) has none.
    static func mergedChosen(_ local: Production, _ script: PlayScript, _ rec: SharedRecord, _ me: String?) -> [String: String] {
        var out = rec.chosen
        for part in ownParts(rec, me) {
            for line in script.lines(for: part) {
                if let mine = local.chosen[line.id] { out[line.id] = mine }
            }
        }
        // A take that passed through to this device before the record shows it stays chosen until the record chooses one (walk WT-02).
        let onWorker = Set(rec.takes.map(\.id))
        for (line, id) in local.chosen where out[line] == nil && !onWorker.contains(id) { out[line] = id }
        return out
    }

    /// The other members' chosen takes this device lacks.
    static func missingHere(_ local: Production, _ rec: SharedRecord) -> [String] {
        let have = Set(local.takes.map(\.id))
        return rec.chosen.values.sorted().filter { id in !have.contains(id) && rec.takes.contains { $0.id == id } }
    }

    static func inStep(_ local: Production, _ script: PlayScript, _ rec: SharedRecord, _ me: String?) -> Bool {
        missingHere(local, rec).isEmpty && mergedChosen(local, script, rec, me) == local.chosen
    }

    /// The file an imported take is kept in, by what the audio says it is.
    static func importedFile(_ takeID: String, _ data: Data) -> String {
        let wav = data.prefix(4) == Data("RIFF".utf8)
        return "m-\(takeID).\(wav ? "wav" : "flac")"
    }

    /// Brings the chosen takes of the other members onto this device, so the
    /// phase 1 listen-through can play the whole play. Only takes the Worker
    /// shows this person arrive (blocked and reported ones never do). Returns
    /// how many arrived.
    @discardableResult
    static func bringHome(api: any PlaysTransport, store: ProductionStore, localID: String, rec: SharedRecord,
                          script: PlayScript, me: String?) async throws -> Int {
        guard let start = store.production(localID) else { return 0 }
        var add: [Take] = []
        // Takes are on the devices that made them (Decision 082): the director's device picks up what was sent
        // to it, one at a time, from the takes inbox, never by fetching a stored file.
        // A take this device was handed stays in the play when a later pickup fails or the screen is left: its sender has marked
        // it Sent and nothing serves it again (Decision 082). The failure is thrown once what arrived is saved.
        var failure: (any Error)?
        do {
            for _ in missingHere(start, rec) {
                guard let picked = try await api.nextTake(rec.id) else { break }
                let t = picked.fields
                let file = importedFile(t.id, picked.data)
                try store.importTake(localID, file: file, data: picked.data)
                add.append(Take(id: t.id, lineID: t.lineID, part: PartID(rawValue: t.part), file: file,
                                created: Date(), frames: t.frames,
                                sampleRate: t.sampleRate, capture: Take.Capture(rawValue: t.capture ?? "") ?? .direct,
                                heard: [:], loudness: nil, peak: 0, bleed: false))
            }
        } catch { failure = error }
        // Read again before writing: a take that arrived on the pickup while these were fetched is on the device now, and is kept (walk WT-02).
        if var n = store.production(localID), failure == nil || !add.isEmpty {
            n.takes.append(contentsOf: add.filter { t in !n.takes.contains { $0.id == t.id } })
            var chosen = mergedChosen(n, script, rec, me)
            for t in add where chosen[t.lineID] == nil { chosen[t.lineID] = t.id }
            if chosen != n.chosen { n.listenedThrough = false }
            n.chosen = chosen
            try store.save(n)
        }
        if let failure { throw failure }
        return add.count
    }

    /// The name the friends see for the director: the one typed in the Invite form, else the name already given to a part on
    /// this device (Recording as). A director who typed it once is never nameless to the friends (walk WT-03).
    static func directorName(_ typed: String?, _ local: Production) -> String? {
        trimmed(typed) ?? local.parts.values.lazy.compactMap { trimmed($0.performer) }.first
    }

    /// "Share": the Worker makes the record; the caller directs it. An own script's text follows (PLAYS-DESIGN §13 item 11): a
    /// sending that may pass later leaves the production shared and owed (`unsent`, the error); one that never can undoes the share
    /// and throws.
    static func share(api: any PlaysTransport, store: ProductionStore, local: Production, script: PlayScript,
                      displayName: String?, freeze: () async -> Void = {}) async throws -> (record: SharedRecord, unsent: (any Error)?) {
        let own = PlayScript.isOwnID(script.id)
        let rec = own ? try await api.createOwn(OwnShare.makeBody(script), displayName: directorName(displayName, local))
            : try await api.create(scriptID: script.id, revision: script.revision, cast: castSheet(script), range: local.range,
                                   heading: local.range == nil ? nil : ProductionRange.heading(ofTitle: local.title, play: script.whole.title),
                                   displayName: directorName(displayName, local))
        try store.setShare(local.id, ProductionShare(pid: rec.id))
        guard own else { return (rec, nil) }
        guard let unsent = await OwnShare.sendOrUndo(api, pid: rec.id, script: script, freeze: freeze) else { return (rec, nil) }
        if OwnShare.passes(unsent) { return (rec, unsent) }
        try? store.unshare(local.id)
        throw unsent
    }

    /// The production on this device for a shared one, made from the bundle's
    /// script on first open.
    static func localFor(store: ProductionStore, pid: String, script: PlayScript?, rec: SharedRecord? = nil) throws -> Production {
        if let local = store.findShared(pid) { return local }
        guard let script else { throw PlaysRefusal.code("revision_mismatch") }
        let local = try store.create(script, range: rec?.range, heading: rec.flatMap { ProductionRange.heading(ofTitle: $0.title, play: script.whole.title) })
        try store.setShare(local.id, ProductionShare(pid: pid))
        return local
    }

    /// The bundle's script for a shared production, only at the revision it was cast from.
    static func scriptFor(_ scripts: [PlayScript], id: String, revision: String) -> PlayScript? {
        scripts.first { $0.id == id && $0.revision == revision }
    }

    /// Joins by an invite and claims `part`; makes the production on this
    /// device on the first join. The script is checked first, so a revision
    /// the bundle lacks claims nothing.
    static func join(api: any PlaysTransport, store: ProductionStore, token: String, part: PartID, displayName: String?,
                     script: PlayScript?) async throws -> (SharedRecord, Production) {
        guard script != nil else { throw PlaysRefusal.code("revision_mismatch") }
        let rec = try await api.joinByInvite(token, part: part, displayName: trimmed(displayName))
        return (rec, try localFor(store: store, pid: rec.id, script: script, rec: rec))
    }

    nonisolated struct LibraryRow: Identifiable, Equatable, Sendable {
        var local: Production?
        var pid: String?
        var remote: RemoteProduction?
        var id: String { local?.id ?? pid ?? "" }
        var title: String { local?.title ?? remote?.title ?? "" }
    }

    /// Library's Ear dramas (Decision 068): this device's productions, then the
    /// shared ones this person is in that this device has not opened yet,
    /// newest first.
    static func libraryRows(_ store: ProductionStore, remote: [RemoteProduction]) -> [LibraryRow] {
        var rows = store.productions.filter { StudioCore.isListed($0, shared: store.share($0.id) != nil) }
            .map { LibraryRow(local: $0, pid: store.share($0.id)?.pid) }
        let here = Set(rows.compactMap(\.pid))
        for r in remote where !here.contains(r.id) { rows.append(LibraryRow(pid: r.id, remote: r)) }
        func when(_ r: LibraryRow) -> Double {
            if let local = r.local { return local.created.timeIntervalSince1970 }
            return Double(r.remote?.updatedAt ?? 0) / 1000
        }
        return rows.sorted { when($0) > when($1) }
    }
    #endif

    // MARK: Invite links (DEEP_LINKS.md): the token rides the fragment, so it never reaches a server log

    static func inviteLink(_ token: String, origin: String = "https://eardrama.org") -> URL {
        var root = origin
        while root.hasSuffix("/") { root.removeLast() }
        return URL(string: "\(root)/invite#\(token)")!
    }

    /// "Works for N days.": whole days left on an invite, at least one.
    static func inviteDays(_ invite: MadeInvite, now: Date = .now) -> Int {
        max(1, Int((Double(invite.expiresAt) / 1000 - now.timeIntervalSince1970) / 86_400 + 0.5))
    }

    /// The invite token a link carries (`DeepLink.inviteToken`).
    static func inviteToken(_ url: URL) -> String? { DeepLink.inviteToken(url) }

    // MARK: One plain line for each refusal (AGENTS.md: a refusal, a warning, or a fact)

    static let lines: [String: String] = [
        "storage_not_configured": "Uploads are off.",
        "uploads_off": "Uploads are off.",
        "sounds_unreachable": "The sounds could not be reached.",
        "bad_sound": "The sounds could not be published.",
        "own_sound": "Your own sounds stay on this device.",
        "not_a_pack_cue": "A sound is not in the sound library.",
        "sound_take_missing": "A performed sound did not send.",
        "not_open": "This part is taken.",
        "no_such_part": "This part is not in the play.",
        "line_is_another_part": "This part is not yours to record.",
        "unsupported_audio": "A take could not be read.",
        "audio_mismatch": "A take could not be read.",
        "bleed_flagged": "A take holds the device voice. Re-take it with headphones.",
        "publish_waits": publishWaits,
        "publishing_unavailable": publishWaits,
        "not_your_take": "This line is not yours to change.",
        "removed_by_director": "The director removed this line.",
        "not_published": "This play is not on archive.org yet.",
        "consent_version_mismatch": "The consent changed. Read it again.",
        "not_your_claim": "This part is not yours to record.",
        "not_your_part": "Only its performer or the director can open this part.",
        "speaking_part_needs_a_voice": "A speaking part needs a voice.",
        "not_finished": "This part is not finished.",
        "invite_not_found": "This invite does not work.",
        "not_found": "This ear drama is not shared with you.",
        "no_such_take": "This take is not available.",
        "incomplete": "Some lines still need a take.",
        "reported_take": "A chosen take has been reported.",
        "consent_missing": "Not every performer has agreed to the consent.",
        "school_consent_required": "This class needs its school's consent before anyone can join.",
        "class_not_found": "No class has that code.",
        "you_teach_this_class": "You teach this class.",
        "revision_mismatch": "This play has changed since it was cast.",
        "not_castable": "This play cannot be shared.",
        "cast_mismatch": "This play cannot be shared.",
        "script_not_publishable": "This play cannot be published.",
        "production_full": "This ear drama is full.",
        "too_many_productions": "You have too many shared ear dramas.",
        "too_many_takes": "This line has too many takes.",
        "take_too_long": "A take is too long.",
        "too_large": "A take is too long.",
        "director_only": "Only the director can do that.",
        "name_too_long": "That name is too long.",
        "name_has_link": "A name cannot hold a link.",
        "name_not_allowed": "That name is not allowed.",
        "name_reserved": "That name is not allowed.",
        "bad_name": "That name is not allowed.",
        "rate_limited": "Too many tries. Try again in a minute.",
        "submitted": "A published play stays.",
    ]

    /// A claim lost to someone else's press: the invitation is read again and drawn as it stands now (walk WT-01).
    static func redrawsOn(_ error: (any Error)?) -> Bool {
        guard let error else { return false }
        return PlaysRefusal.from(error).code == "not_open"
    }

    static func line(_ error: (any Error)?) -> String {
        guard let error else { return "" }
        let r = PlaysRefusal.from(error)
        switch r.code {
        case "another_part_is_recording":
            return "\(PartID(rawValue: r.detail ?? "").title) is still recording."
        case "lines_missing":
            let n = r.detailCount ?? 0
            return n == 1 ? "1 line still needs a take." : "\(n) lines still need a take."
        case "bad_name" where r.detail != nil:
            return r.detail == "title" ? "The title is not allowed." : "The part name \(PartID(rawValue: r.detail ?? "").title) is not allowed."
        case "too_many_scripts":
            return "You have shared \(r.detail ?? "20") scripts. Delete a production of one first."
        default:
            if let code = r.code, let text = lines[code] ?? OwnShare.lines[code] { return text }
        }
        if r.status == 429 { return lines["rate_limited"]! }
        return switch r.kind {
        case .notConfigured: "Not available yet."
        case .unauthorized: "Sign in again."
        case .refused, .unreachable: "Ear Drama could not be reached."
        }
    }

    private static func trimmed(_ name: String?) -> String? {
        let t = (name ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }
}
