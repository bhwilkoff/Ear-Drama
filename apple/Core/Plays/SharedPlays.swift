#if os(iOS) || os(macOS)
import Foundation

/// The screens' side of shared plays (PLAYS-DESIGN §11.7): the Worker's record
/// of each shared production on this device, the invitation being looked at,
/// and the person's classes. Every verb is
/// `PlaysShare`'s; this only keeps what the Worker answered and the one line
/// a refusal shows.
@Observable
final class SharedPlays {
    private(set) var records: [String: SharedRecord] = [:]
    /// The one line per production (keyed by the local id) a refusal shows.
    private(set) var refusals: [String: String] = [:]
    private(set) var remote: [RemoteProduction] = []
    private(set) var classes: PlayClasses?
    private(set) var classRefusal: String?
    private(set) var invitation: InviteView?
    private(set) var invitationRefusal: String?
    private(set) var invitationLost = false
    private(set) var lastInvite: [String: MadeInvite] = [:]
    private(set) var queued: Set<String> = []
    /// Lines removed from the archive.org item in this run, as "pid line"; the record carries no per-line state.
    private(set) var removed: Set<String> = []
    private(set) var busy: Set<String> = []

    /// Home's Open parts: shared productions someone else directs with a speaking part open, at most five.
    private(set) var openParts: [OpenPartRow] = []

    struct OpenPartRow: Equatable, Identifiable {
        let remote: RemoteProduction
        let open: Int
        var id: String { remote.id }
    }

    @ObservationIgnored let api: any PlaysTransport
    @ObservationIgnored private let me: () -> String?

    init(api: any PlaysTransport = WorkerPlays(api: .shared), me: @escaping () -> String? = { APIClient.shared.storedSession()?.userId }) {
        self.api = api
        self.me = me
    }

    var userID: String? { me() }

    func record(for local: Production, in store: ProductionStore) -> SharedRecord? {
        store.share(local.id).flatMap { records[$0.pid] }
    }

    func refusal(_ localID: String) -> String? { refusals[localID] }

    // MARK: The production

    /// Reads the Worker's record, follows its parts, and fetches the other
    /// members' chosen takes (§11.7 rule 7), so Listen Through is phase 1's.
    func refresh(_ localID: String, store: ProductionStore, script: PlayScript) async {
        guard let pid = store.share(localID)?.pid else { return }
        await run(localID) {
            let rec = try await self.api.get(pid)
            self.records[pid] = rec
            try PlaysShare.follow(store, localID: localID, rec: rec, me: self.me())
            if let local = store.production(localID), !PlaysShare.inStep(local, script, rec, self.me()) {
                try await PlaysShare.bringHome(api: self.api, store: store, localID: localID, rec: rec, script: script,
                                               me: self.me())
            }
        }
        sendArchive(localID, pid: pid, store: store, script: script)
    }

    func share(_ local: Production, script: PlayScript, store: ProductionStore, name: String?, own: OwnScripts? = nil) async {
        await run(local.id) {
            let made = try await PlaysShare.share(api: self.api, store: store, local: local, script: script, displayName: name,
                                                  freeze: { try? await own?.freeze(script.id) })
            self.records[made.record.id] = made.record
            self.notSent[local.id] = made.unsent.map(PlaysShare.line)
            try PlaysShare.follow(store, localID: local.id, rec: made.record, me: self.me())
        }
    }

    /// Why an own script's text was not sent, for this visit (the Worker keeps only that it is owed).
    private(set) var notSent: [String: String?] = [:]

    /// Try Again: the text of an own script that is owed, from this device's copy. A refusal that can never pass undoes the share.
    func sendAgain(_ localID: String, script: PlayScript, store: ProductionStore, own: OwnScripts? = nil) async {
        guard let pid = store.share(localID)?.pid else { return }
        busy.insert(localID)
        defer { busy.remove(localID) }
        let mine = own?.script(script.id)
        guard let mine, mine.revision == script.revision else {
            notSent[localID] = .some(PlaysShare.line(PlaysRefusal.code("not_on_device", status: 0)))
            return
        }
        if let why = await OwnShare.sendOrUndo(api, pid: pid, script: mine, freeze: { try? await own?.freeze(script.id) }) {
            if OwnShare.passes(why) { notSent[localID] = .some(PlaysShare.line(why)); return }
            try? store.unshare(localID)
            refusals[localID] = PlaysShare.line(why)
            records[pid] = nil
            return
        }
        notSent[localID] = nil
        if let rec = try? await api.get(pid) { records[pid] = rec }
    }

    /// Report script (item 15): the production is hidden from its reporter while the text is here.
    func reportScript(_ localID: String, store: ProductionStore, reason: ReportReason, note: String) async -> Bool {
        guard let pid = store.share(localID)?.pid else { return false }
        let text = note.trimmingCharacters(in: .whitespacesAndNewlines)
        var done = false
        await run(localID) {
            try await self.api.reportScript(pid, reason: reason, note: text.isEmpty ? nil : text)
            done = true
        }
        return done
    }

    func invite(_ localID: String, store: ProductionStore) async {
        guard let pid = store.share(localID)?.pid else { return }
        await run(localID) { self.lastInvite[localID] = try await self.api.invite(pid) }
    }

    /// Take Part (no action), Leave Silent ("silent"), Put Down ("release").
    func act(_ localID: String, part: PartID, action: String?, store: ProductionStore) async {
        guard let pid = store.share(localID)?.pid else { return }
        await run(localID) {
            let rec: SharedRecord
            do {
                rec = if let action { try await self.api.partAction(pid, part: part, action: action) }
                      else { try await self.api.claim(pid, part: part) }
            } catch {
                if PlaysShare.redrawsOn(error), let now = try? await self.api.get(pid) { self.records[pid] = now }
                throw error
            }
            self.records[pid] = rec
            try PlaysShare.follow(store, localID: localID, rec: rec, me: self.me())
        }
    }

    /// The Worker's consent words and whether it can reach archive.org; nil when it cannot be read.
    func consent() async -> PlaysConsent? { try? await api.consent() }

    func agree(_ localID: String, store: ProductionStore, script: PlayScript, consent: PlaysConsent) async {
        guard let pid = store.share(localID)?.pid else { return }
        await run(localID) {
            try await PlaysShare.agree(api: self.api, store: store, localID: localID, pid: pid, consent: consent)
        }
        await refresh(localID, store: store, script: script)
    }

    /// The sound pack's rows, for the sounds a publish carries; throws when the pack cannot be reached.
    private func packRows() async throws -> [String: PublishedSound.Cue] {
        let pack = SoundPackStore()
        await pack.load()
        guard pack.manifest != nil else { throw PlaysRefusal.code("sounds_unreachable", status: 0) }
        return Dictionary(pack.cues.map { ($0.id, PublishedSound.Cue($0)) }, uniquingKeysWith: { a, _ in a })
    }

    @ObservationIgnored private var sending: Set<String> = []

    /// The director's device holds the takes: it sends the item's files while the job waits for them (§11.5a).
    private func sendArchive(_ localID: String, pid: String, store: ProductionStore, script: PlayScript) {
        guard let rec = records[pid], rec.director == me(), ["queued", "uploading"].contains(rec.archive?.status ?? ""),
              !sending.contains(pid) else { return }
        sending.insert(pid)
        Task {
            defer { self.sending.remove(pid) }
            if let code = await PlaysShare.sendFiles(api: self.api, store: store, localID: localID, pid: pid, script: script) {
                self.refusals[localID] = PlaysShare.line(PlaysRefusal.code(code, status: 0))
            }
        }
    }

    func publish(_ localID: String, store: ProductionStore, script: PlayScript, consent: PlaysConsent) async {
        guard let pid = store.share(localID)?.pid, let rec = records[pid],
              PlaysShare.canPublish(rec, script, me()) else { return }
        await run(localID) {
            _ = try await PlaysShare.publish(api: self.api, store: store, localID: localID, pid: pid, consent: consent,
                                             script: script, rec: rec, packRows: { try await self.packRows() })
            self.queued.insert(pid)
        }
        await refresh(localID, store: store, script: script)
    }

    /// Publish again after a failure: the director's agreement stands, so the Worker is simply asked again.
    func publishAgain(_ localID: String, store: ProductionStore, script: PlayScript) async {
        guard let pid = store.share(localID)?.pid, let rec = records[pid],
              PlaysShare.canPublishAgain(rec, me()) else { return }
        await run(localID) { _ = try await self.api.publish(pid) }
        await refresh(localID, store: store, script: script)
    }

    /// Remove a line from the published item (P12): "withdrawn" for a performer's own, a report reason for the director's.
    func removeLine(_ localID: String, lineID: String, reason: String, store: ProductionStore) async {
        guard let pid = store.share(localID)?.pid else { return }
        await run(localID) {
            try await self.api.removeLine(pid, lineID: lineID, reason: reason)
            self.removed.insert("\(pid) \(lineID)")
        }
    }

    func report(_ localID: String, store: ProductionStore, takeID: String?, userID: String?, reason: ReportReason,
                note: String, script: PlayScript) async {
        guard let pid = store.share(localID)?.pid else { return }
        let text = note.trimmingCharacters(in: .whitespacesAndNewlines)
        await run(localID) {
            try await self.api.report(pid, takeID: takeID, userID: userID, reason: reason, note: text.isEmpty ? nil : text)
        }
        await refresh(localID, store: store, script: script)
    }

    func block(_ localID: String, store: ProductionStore, userID: String, script: PlayScript) async {
        await run(localID) { try await self.api.block(userID) }
        await refresh(localID, store: store, script: script)
    }

    // MARK: Library: remote productions, the invitation, classes

    func loadRemote() async {
        remote = (try? await api.list()) ?? remote
    }

    /// Reads Open parts (WEB-DESIGN §4.2 item 7): the productions another person directs that this person belongs to,
    /// newest first, each kept only when a speaking part is still open. A person's own productions are Record's Yours.
    func loadOpenParts(plays: PlaysLibrary) async {
        await loadRemote()
        let mine = me()
        let candidates = remote.filter { $0.director != nil && $0.director != mine }
            .sorted { ($0.updatedAt ?? 0) > ($1.updatedAt ?? 0) }.prefix(8)
        var rows: [OpenPartRow] = []
        for r in candidates where rows.count < 5 {
            guard let rec = try? await api.get(r.id) else { continue }
            let found = (try? await plays.script(id: rec.scriptID)) ?? nil
            let script = found.flatMap { $0.revision == rec.scriptRevision ? $0 : nil }
            let open = ScriptReading.openSpeakingParts(rec, script: script).count
            if open > 0 { rows.append(OpenPartRow(remote: r, open: open)) }
        }
        openParts = rows
    }

    /// Opens a shared production this device has not opened: the record, then
    /// the script at its revision (library or bundle), then the production here.
    func open(_ pid: String, plays: PlaysLibrary) async -> Production? {
        do {
            let rec = try await api.get(pid)
            records[pid] = rec
            let got = await plays.resolved(id: rec.scriptID, revision: rec.scriptRevision, who: .member(pid: pid), fit: OwnShare.Fit.record(rec))
            if PlayScript.isOwnID(rec.scriptID), let why = got.failure { throw why }
            let local = try PlaysShare.localFor(store: plays.store, pid: pid, script: got.script, rec: rec)
            try PlaysShare.follow(plays.store, localID: local.id, rec: rec, me: me())
            invitationRefusal = nil
            invitationLost = false
            return local
        } catch {
            invitationRefusal = PlaysShare.line(error)
            invitationLost = PlaysShare.redrawsOn(error)
            return nil
        }
    }

    func viewInvitation(_ token: String, plays: PlaysLibrary) async {
        do {
            let view = try await api.viewInvite(token)
            invitation = view
            let got = await plays.resolved(id: view.scriptID, revision: view.scriptRevision, who: .invite(token: token), fit: OwnShare.Fit.invite(view))
            invitationRefusal = got.script == nil ? PlaysShare.line(got.failure ?? PlaysRefusal.code("revision_mismatch")) : nil
        } catch {
            invitation = nil
            invitationRefusal = PlaysShare.line(error)
        }
    }

    func join(_ token: String, part: PartID, name: String, plays: PlaysLibrary) async -> Production? {
        guard let view = invitation else { return nil }
        let script = await plays.resolved(id: view.scriptID, revision: view.scriptRevision, who: .invite(token: token), fit: OwnShare.Fit.invite(view)).script
        do {
            let (rec, local) = try await PlaysShare.join(api: api, store: plays.store, token: token, part: part,
                                                         displayName: name, script: script)
            records[rec.id] = rec
            try PlaysShare.follow(plays.store, localID: local.id, rec: rec, me: me())
            dropInvitation()
            return local
        } catch {
            invitationRefusal = PlaysShare.line(error)
            return nil
        }
    }

    func dropInvitation() {
        invitation = nil
        invitationRefusal = nil
    }

    func loadClasses() async {
        do {
            classes = try await api.classes()
            classRefusal = nil
        } catch {
            classRefusal = PlaysShare.line(error)
        }
    }

    /// The new class's id, so its page can open; nil when it was refused.
    @discardableResult
    func makeClass(_ name: String, under13: Bool) async -> String? {
        do {
            let made = try await api.createClass(name: name.trimmingCharacters(in: .whitespacesAndNewlines), under13: under13)
            await loadClasses()
            return made.id
        } catch {
            classRefusal = PlaysShare.line(error)
            return nil
        }
    }

    /// A teacher's class code in two groups of four (§11.7 rule 10).
    static func grouped(_ code: String) -> String {
        code.count == 8 ? "\(code.prefix(4)) \(code.suffix(4))" : code
    }

    /// The director removes the production from the Worker, then its folder here; true when it is gone.
    func deleteForEveryone(_ localID: String, store: ProductionStore) async -> Bool {
        guard let pid = store.share(localID)?.pid else { return false }
        busy.insert(localID)
        defer { busy.remove(localID) }
        do {
            try await api.deleteProduction(pid)
        } catch {
            refusals[localID] = PlaysShare.line(error)
            return false
        }
        records[pid] = nil
        refusals[localID] = nil
        try? store.delete(localID)
        VoiceCast.forget(production: localID)
        return true
    }

    private func run(_ localID: String, _ work: () async throws -> Void) async {
        busy.insert(localID)
        defer { busy.remove(localID) }
        do {
            try await work()
            refusals[localID] = nil
        } catch {
            refusals[localID] = PlaysShare.line(error)
        }
    }
}
#endif
