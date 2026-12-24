import Foundation
import Testing

// Shared plays, phase 2 (PLAYS-DESIGN §11.7), against a stub Worker: what is
// uploaded, when the consent is asked, the owner's switch, how the Worker's
// parts land on this device, invite links, Library's rows, and the one line
// each refusal shows. Nothing here reaches a network or plays a sound.
//
// Broken controls, 2026-10-24, one run with all seven mutations in Core; each
// failed its own test and no other (7 failed of 157, 18 issues):
//   PlaysShare.pending keeping flagged takes: the pending test fails.
//   PlaysShare.upload without the uploads guards (record and GET /consent):
//     the owner's-switch test fails (4 issues: consent read, take sent).
//   upload asking only when `consented` is nil: the consent test fails (v2 never asked).
// 2026-10-28 (Decision 072), each seen to fail once:
//   publish() ignoring `publishes`: the refusal test fails.
//   upload calling api.agree before sending: the no-consent test fails.
//   SharedListen.production keeping a take the cache lacks: the TV plan test fails.
//   mirror keeping another person's claim as recording: the mirror test fails.
//   DeepLink.isToken without its length: the invite-link test fails.
//   libraryRows listing a remote production already here: the Library test fails.
//   line() losing the singular "1 line still needs a take.": the line test fails.
// 2026-10-29 (P15), each seen to fail once:
//   archiveLine() never answering "published": the archive-job test fails (1 failed of 211).

// MARK: - Fixtures

private func shareLine(_ id: String, _ role: String?, _ kind: ScriptLine.Kind = .speech) -> ScriptLine {
    kind == .speech
        ? ScriptLine(id: id, kind: .speech, role: role, parts: [.say("words")])
        : ScriptLine(id: id, kind: kind, source: "SOUND: DOOR")
}

/// MOLLY 3 lines, FIBBER 2, one sound cue.
private func shareScript(revision: String = "r1") -> PlayScript {
    let lines = [
        shareLine("L1", "MOLLY"), shareLine("L2", "FIBBER"), shareLine("L3", nil, .sound),
        shareLine("L4", "MOLLY"), shareLine("L5", "FIBBER"), shareLine("L6", "MOLLY"),
    ]
    return PlayScript(id: "gut-share", revision: revision, kind: "radio", title: "Shared Fixture", authors: [],
                      source: .init(name: "Fixture", url: "https://example.org"),
                      rights: .init(bucket: "script_source_cleared", evidence: []),
                      roles: [.init(name: "MOLLY", lines: 3, words: 3), .init(name: "FIBBER", lines: 2, words: 2)],
                      lines: lines)
}

private let me = "user-me"
private let molly = PartID.role("MOLLY")
private let fibber = PartID.role("FIBBER")

private func sharedTake(_ id: String, line: String, part: PartID, bleed: Bool = false) -> Take {
    Take(id: id, lineID: line, part: part, file: "\(id).flac", created: Date(timeIntervalSinceReferenceDate: 100),
         frames: 4_800, sampleRate: 48_000, capture: .direct, heard: [:], loudness: -16, peak: 0.5, bleed: bleed)
}

private func record(parts: [String: SharedRecord.Part], takes: [SharedRecord.Take] = [], chosen: [String: String] = [:],
                    uploads: Bool? = true) -> SharedRecord {
    SharedRecord(id: "P1", scriptID: "gut-share", scriptRevision: "r1", title: "Shared Fixture", parts: parts,
                 takes: takes, chosen: chosen, director: me, uploads: uploads)
}

private func serverTake(_ id: String, line: String, part: PartID, user: String) -> SharedRecord.Take {
    SharedRecord.Take(id: id, lineID: line, part: part.rawValue, created: 100, frames: 4_800, sampleRate: 48_000,
                      capture: "direct", heard: [:], loudness: -18, peak: 0.4, userID: user)
}

/// Mine: MOLLY recording. FIBBER open, the sound cue open.
private func mollyIsMine(takes: [SharedRecord.Take] = [], uploads: Bool? = true) -> SharedRecord {
    record(parts: [molly.rawValue: .init(status: .recording, performer: "Me", userID: me),
                   fibber.rawValue: .init(status: .open), "sound": .init(status: .open)],
           takes: takes, uploads: uploads)
}

private func temporaryStore() -> ProductionStore {
    ProductionStore(root: FileManager.default.temporaryDirectory
        .appending(path: "share-tests-\(UUID().uuidString)", directoryHint: .isDirectory))
}

/// A shared production on disk with the given takes, each with a file.
private func sharedProduction(_ store: ProductionStore, _ script: PlayScript, _ takes: [Take]) throws -> Production {
    var p = try store.create(script)
    for t in takes {
        p.add(t)
        try Data("fLaC-\(t.id)".utf8).write(to: store.takesFolder(p.id).appending(path: t.file))
    }
    try store.save(p)
    try store.setShare(p.id, ProductionShare(pid: "P1"))
    return p
}

private final class StubWorker: PlaysTransport {
    var rec: SharedRecord
    var consentAnswer = PlaysConsent(version: "v1", text: "the Worker's words", uploads: true, publishes: true)
    var consentCalls = 0
    var agreed: [String] = []
    var published: [String] = []
    var uploaded: [String] = []
    var audioFetched: [String] = []
    var audio: [String: Data] = [:]
    var inviteView: InviteView?
    var getCalls = 0
    var createdName: String??

    init(_ rec: SharedRecord) { self.rec = rec }

    func consent() async throws -> PlaysConsent {
        consentCalls += 1
        return consentAnswer
    }
    func get(_ pid: String) async throws -> SharedRecord { getCalls += 1; return rec }
    func agree(_ pid: String, version: String) async throws { agreed.append(version) }
    func upload(_ pid: String, takeID: String, audio: Data, contentType: String, meta: TakeMeta) async throws {
        uploaded.append(takeID)
    }
    /// The pickup fails once this many takes have been handed over (the network drops, the wait runs out).
    var inboxFailsAfter: Int?
    func nextTake(_ pid: String) async throws -> PickedTake? {
        if let inboxFailsAfter, audioFetched.count >= inboxFailsAfter { throw PlaysRefusal(kind: .unreachable) }
        guard let id = rec.chosen.values.sorted().first(where: { !audioFetched.contains($0) }), let t = rec.takes.first(where: { $0.id == id }) else { return nil }
        audioFetched.append(id)
        return PickedTake(fields: .init(id: t.id, lineID: t.lineID, part: t.part, frames: t.frames, sampleRate: t.sampleRate, capture: t.capture, seat: nil),
                          data: audio[id] ?? Data("RIFF....WAVE".utf8))
    }
    func choose(_ pid: String, takeID: String) async throws -> SharedRecord { rec }

    private var unused: PlaysRefusal { .code("unused_in_test") }
    func create(scriptID: String, revision: String, cast: [PlaysShare.CastLine], range: ProductionRange?, heading: String?, displayName: String?) async throws -> SharedRecord {
        createdName = .some(displayName)
        return rec
    }
    func list() async throws -> [RemoteProduction] { [] }
    func invite(_ pid: String) async throws -> MadeInvite { throw unused }
    func viewInvite(_ token: String) async throws -> InviteView {
        if let inviteView { return inviteView }
        throw unused
    }
    func joinByInvite(_ token: String, part: PartID, displayName: String?) async throws -> SharedRecord { rec }
    func claim(_ pid: String, part: PartID) async throws -> SharedRecord { rec }
    func partAction(_ pid: String, part: PartID, action: String) async throws -> SharedRecord { rec }
    func publish(_ pid: String) async throws -> PublishJob {
        published.append(pid)
        return PublishJob(status: "pending_owner_account")
    }
    func removeLine(_ pid: String, lineID: String, reason: String) async throws {}
    func report(_ pid: String, takeID: String?, userID: String?, reason: ReportReason, note: String?) async throws {}
    func block(_ userID: String) async throws {}
    func classes() async throws -> PlayClasses { throw unused }
    func createClass(name: String, under13: Bool) async throws -> PlayClass { throw unused }
    func joinClass(code: String, displayName: String?) async throws -> PlayClass { throw unused }
    func deleteProduction(_ pid: String) async throws { throw unused }
}

// MARK: - What is uploaded

struct PlaysSharePendingTests {
    @Test func pendingIsMyChosenUnflaggedTakesTheWorkerLacks() throws {
        let script = shareScript()
        let store = temporaryStore()
        let local = try sharedProduction(store, script, [
            sharedTake("t-up", line: "L1", part: molly),            // already on the Worker
            sharedTake("t-new", line: "L4", part: molly),           // pending
            sharedTake("t-bleed", line: "L6", part: molly, bleed: true), // flagged: never sent
            sharedTake("t-fib", line: "L2", part: fibber),          // not my part
        ])
        let rec = mollyIsMine(takes: [serverTake("t-up", line: "L1", part: molly, user: me)])
        #expect(PlaysShare.pending(local, script, rec, me).map(\.id) == ["t-new"])
        #expect(PlaysShare.flagged(local, script, rec, me) == 1)
        // Nobody signed in holds nothing.
        #expect(PlaysShare.pending(local, script, rec, nil).isEmpty)
    }

    @Test func theOwnersSwitchStopsUploadsBeforeTheConsentOrAnyUpload() async throws {
        let script = shareScript()
        let store = temporaryStore()
        let local = try sharedProduction(store, script, [sharedTake("t-new", line: "L4", part: molly)])
        let off = StubWorker(mollyIsMine(uploads: false))
        let result = await PlaysShare.upload(api: off, store: store, local: local, script: script, rec: off.rec, me: me)
        #expect(result.stopped == .uploadsOff)
        #expect(off.uploaded.isEmpty && off.consentCalls == 0)
        #expect(!PlaysShare.uploadsOpen(off.rec))

        // GET /consent carries the switch too.
        let consentOff = StubWorker(mollyIsMine())
        consentOff.consentAnswer.uploads = false
        let second = await PlaysShare.upload(api: consentOff, store: store, local: local, script: script, rec: consentOff.rec,
                                             me: me)
        #expect(second.stopped == .uploadsOff)
        #expect(consentOff.uploaded.isEmpty && consentOff.agreed.isEmpty)
    }

    @Test func uploadingToTheMembersAsksNoConsent() async throws {
        let script = shareScript()
        let store = temporaryStore()
        var local = try sharedProduction(store, script, [sharedTake("t-a", line: "L1", part: molly)])
        let api = StubWorker(mollyIsMine())
        let first = await PlaysShare.upload(api: api, store: store, local: local, script: script, rec: api.rec, me: me)
        #expect(first.sent == 1 && api.uploaded == ["t-a"] && api.agreed.isEmpty)
        #expect(store.share(local.id)?.consented == nil)

        // The next take goes the same way: no consent, before or after.
        api.rec.takes = [serverTake("t-a", line: "L1", part: molly, user: me)]
        local.add(sharedTake("t-b", line: "L4", part: molly))
        try Data("fLaC".utf8).write(to: store.takesFolder(local.id).appending(path: "t-b.flac"))
        try store.save(local)
        _ = await PlaysShare.upload(api: api, store: store, local: local, script: script, rec: api.rec, me: me)
        #expect(api.uploaded == ["t-a", "t-b"] && api.agreed.isEmpty)
    }

    @Test func publishIsTheDirectorsOnceComplete() {
        let script = shareScript()
        var rec = mollyIsMine()
        rec.director = me
        rec.parts = Dictionary(uniqueKeysWithValues: Relay.order(script).map { ($0.rawValue, .init(status: .done, userID: me)) })
        rec.chosen = Dictionary(uniqueKeysWithValues: script.speechLineIDs.map { ($0, "t-\($0)") })
        #expect(PlaysShare.complete(rec, script))
        #expect(PlaysShare.canPublish(rec, script, me))
        #expect(!PlaysShare.canPublish(rec, script, "user-bo"))
        var queued = rec
        queued.archive = .init(status: "pending_owner_account")
        #expect(!PlaysShare.canPublish(queued, script, me))
    }

    @Test func eachPerformerAgreesForTheirOwnRecordingAndPublishWaitsOnThem() async throws {
        let script = shareScript()
        var rec = mollyIsMine()
        rec.director = me
        rec.parts = Dictionary(uniqueKeysWithValues: Relay.order(script).map { ($0.rawValue, .init(status: .done, userID: me)) })
        rec.chosen = Dictionary(uniqueKeysWithValues: script.speechLineIDs.map { ($0, "t-\($0)") })
        rec.members = [
            .init(userID: me, displayName: "Me", director: true, performer: true, consented: false),
            .init(userID: "user-bo", displayName: "Bo", director: false, performer: true, consented: false),
            .init(userID: "user-quiet", displayName: nil, director: false, performer: false, consented: false),
        ]
        #expect(PlaysShare.performers(rec).map(\.userID) == [me, "user-bo"])
        #expect(PlaysShare.needsMyConsent(rec, script, "user-bo"))
        #expect(!PlaysShare.needsMyConsent(rec, script, me))
        #expect(!PlaysShare.needsMyConsent(rec, script, "user-quiet"))
        #expect(PlaysShare.waitingOn(rec).map(\.userID) == ["user-bo"])
        rec.members[1].consented = true
        #expect(!PlaysShare.needsMyConsent(rec, script, "user-bo"))
        #expect(PlaysShare.waitingOn(rec).isEmpty)
        let store = temporaryStore()
        let local = try sharedProduction(store, shareScript(), [])
        let api = StubWorker(mollyIsMine())
        let words = PlaysConsent(version: "cc0-x", text: "words", uploads: true, publishes: true)
        try await PlaysShare.agree(api: api, store: store, localID: local.id, pid: "P1", consent: words)
        #expect(api.agreed == ["cc0-x"] && api.published.isEmpty)
    }

    @Test func publishAgreesAtTheServedVersionThenQueues() async throws {
        let store = temporaryStore()
        let local = try sharedProduction(store, shareScript(), [])
        let api = StubWorker(mollyIsMine())
        let words = PlaysConsent(version: "cc0-x", text: "words", uploads: true, publishes: true)
        let job = try await PlaysShare.publish(api: api, store: store, localID: local.id, pid: "P1", consent: words)
        #expect(job.status == "pending_owner_account")
        #expect(api.agreed == ["cc0-x"] && api.published == ["P1"])
        #expect(store.share(local.id)?.consented == "cc0-x")
    }

    @Test func theArchiveJobIsToldTruthfully() {
        var rec = mollyIsMine()
        #expect(PlaysShare.archiveLine(rec) == nil)
        rec.archive = .init(status: "queued")
        #expect(PlaysShare.archiveLine(rec) == .waiting("Queued for archive.org"))
        rec.archive = .init(status: "uploading")
        #expect(PlaysShare.archiveLine(rec) == .waiting("Uploading to archive.org"))
        rec.archive = .init(status: "published", url: "https://archive.org/details/eardrama-p1")
        #expect(PlaysShare.archiveLine(rec) == .published(URL(string: "https://archive.org/details/eardrama-p1")))
        rec.archive = .init(status: "failed", reason: "archive.org refused the file (403)")
        #expect(PlaysShare.archiveLine(rec) == .failed("archive.org refused the file (403)"))
        rec.archive = .init(status: "failed", reason: "script_not_publishable")
        #expect(PlaysShare.archiveLine(rec) == .failed("This play cannot be published."), "a script that may not be published, in words")
        #expect(PlaysShare.canPublishAgain(rec, me))
        #expect(!PlaysShare.canPublishAgain(rec, "user-bo"))
        rec.archive = .init(status: "published")
        #expect(!PlaysShare.canPublishAgain(rec, me))
    }

    @Test func aPerformerReplacesOrRemovesTheirOwnLinesAndTheDirectorRemovesAny() throws {
        let script = shareScript()
        var rec = mollyIsMine()
        rec.director = "user-bo"
        rec.parts = [molly.rawValue: .init(status: .done, performer: "Me", userID: me),
                     fibber.rawValue: .init(status: .done, performer: "Bo", userID: "user-bo"),
                     "sound": .init(status: .silent)]
        rec.chosen = Dictionary(uniqueKeysWithValues: script.speechLineIDs.map { ($0, "t-\($0)") })
        rec.archive = .init(status: "published", url: "u")
        let mine = PlaysShare.changeableLines(rec, script, me)
        #expect(mine.map(\.id) == ["L1", "L4", "L6"] && mine.allSatisfy { $0.replace && !$0.needsReason })
        let director = PlaysShare.changeableLines(rec, script, "user-bo")
        #expect(director.count == 5)
        #expect(director.filter(\.replace).map(\.id) == ["L2", "L5"] && director.filter(\.needsReason).count == 3)
        rec.archive = .init(status: "queued")
        #expect(PlaysShare.changeableLines(rec, script, me).isEmpty)
        #expect(PlaysShare.ownParts(rec, me) == [molly], "a done part of mine is mine, published or not")
        rec.archive = .init(status: "published")
        #expect(PlaysShare.ownParts(rec, me) == [molly])
    }

    @Test func aReplacementTakeIsPendingOnAFinishedPartOnceThePlayIsPublished() throws {
        let script = shareScript()
        let store = temporaryStore()
        let local = try sharedProduction(store, script, [sharedTake("t-new", line: "L4", part: molly)])
        var rec = mollyIsMine(takes: [serverTake("t-L4", line: "L4", part: molly, user: me)])
        rec.parts[molly.rawValue] = .init(status: .done, performer: "Me", userID: me)
        #expect(PlaysShare.pending(local, script, rec, me).map(\.id) == ["t-new"], "the holder of a done part still sends a new take (§2.13 rule 6)")
        rec.archive = .init(status: "published")
        #expect(PlaysShare.pending(local, script, rec, me).map(\.id) == ["t-new"])
        #expect(PlaysShare.onThisDevice(local, script, rec, me, sent: nil) == 1 && PlaysShare.onThisDevice(local, script, rec, me, sent: ["t-new"]) == 0)
        #expect(PlaysShare.onThisDeviceLine(1) == "1 take on this device" && PlaysShare.onThisDeviceLine(3) == "3 takes on this device")
        rec.parts[molly.rawValue] = .init(status: .done, performer: "Bo", userID: "user-bo")
        #expect(PlaysShare.pending(local, script, rec, me).isEmpty, "never another person's part")
    }

    @Test func publishIsRefusedWhileTheWorkerCannotReachArchive() async throws {
        let store = temporaryStore()
        let local = try sharedProduction(store, shareScript(), [])
        let api = StubWorker(mollyIsMine())
        let words = PlaysConsent(version: "cc0-x", text: "words", uploads: true, publishes: false)
        await #expect(throws: (any Error).self) {
            _ = try await PlaysShare.publish(api: api, store: store, localID: local.id, pid: "P1", consent: words)
        }
        #expect(api.agreed.isEmpty && api.published.isEmpty)
        #expect(PlaysShare.line(PlaysRefusal.code("publish_waits")) == "Publishing opens when the Ear Drama archive account is connected.")
    }

    @Test func theTakesFieldsGoAsTheWorkerReadsThem() throws {
        let t = sharedTake("t-a", line: "L1", part: molly)
        let json = try JSONSerialization.jsonObject(with: JSONEncoder().encode(PlaysShare.metaOf(t))) as! [String: Any]
        #expect(json["lineID"] as? String == "L1" && json["part"] as? String == "role:MOLLY")
        #expect(json["sampleRate"] as? Double == 48_000 && json["created"] as? Double == 100)
        #expect(json["bleed"] as? Bool == false && json["capture"] as? String == "direct")
        #expect(PlaysShare.contentType("x.flac") == "audio/flac" && PlaysShare.contentType("m-x.wav") == "audio/wav")
    }
}

// MARK: - The Worker's parts on this device

struct PlaysShareMirrorTests {
    @Test func anotherPersonsClaimIsOpenHereAndMineRecords() throws {
        let script = shareScript()
        let local = Production(script: script)
        let rec = record(parts: [
            molly.rawValue: .init(status: .recording, performer: "Ann", userID: "user-ann"),
            fibber.rawValue: .init(status: .done, performer: "Bo", userID: "user-bo"),
            "sound": .init(status: .silent, userID: "user-bo"),
        ])
        let here = PlaysShare.mirror(local, rec, me)
        #expect(here.state(of: molly) == PartState(status: .open, performer: nil))
        #expect(here.state(of: fibber) == PartState(status: .done, performer: "Bo"))
        #expect(here.state(of: .sound).status == .silent)
        #expect(Relay.firstHeld(here, script) == nil)

        let ann = PlaysShare.mirror(local, rec, "user-ann")
        #expect(ann.state(of: molly) == PartState(status: .recording, performer: "Ann"))
        // Signed out, nobody's claim records here.
        #expect(PlaysShare.mirror(local, rec, nil).state(of: molly).status == .open)
        #expect(!PlaysShare.canClaim(rec, fibber) && !PlaysShare.canClaim(rec, molly), "a done part and a held one are taken")
    }

    /// §2.13 rule 6. The break: `canClaim` refusing while `recordingPart` is not nil.
    @Test func anOpenOrSilentPartIsClaimedWhateverElseIsHeldAndADonePartStaysItsHolders() {
        let script = shareScript()
        var rec = record(parts: [
            molly.rawValue: .init(status: .recording, performer: "Ann", userID: "user-ann"),
            fibber.rawValue: .init(status: .open),
            "sound": .init(status: .silent),
        ])
        #expect(PlaysShare.canClaim(rec, fibber), "open, while Ann holds another part")
        #expect(PlaysShare.canClaim(rec, .sound), "a silent part is taken")
        rec.parts[fibber.rawValue] = .init(status: .done, performer: "Me", userID: me)
        #expect(PlaysShare.isMine(rec, fibber, me) && !PlaysShare.isMine(rec, molly, me) && !PlaysShare.isMine(rec, fibber, nil))
        let here = PlaysShare.mirror(Production(script: script), rec, me)
        #expect(here.state(of: fibber) == PartState(status: .done, performer: "Me"))
        rec.chosen = Dictionary(uniqueKeysWithValues: script.speechLineIDs.map { ($0, "t-\($0)") })
        #expect(PlaysShare.complete(rec, script), "lines only: a held part with every line in does not stop Publish")
        rec.chosen["L1"] = nil
        #expect(!PlaysShare.complete(rec, script))
    }

    @Test func otherMembersTakesArriveAsNewFilesAndTheirChoicesFollow() async throws {
        let script = shareScript()
        let store = temporaryStore()
        let local = try sharedProduction(store, script, [sharedTake("t-mine", line: "L1", part: molly)])
        var rec = mollyIsMine(takes: [serverTake("t-fib", line: "L2", part: fibber, user: "user-bo")])
        rec.chosen = ["L2": "t-fib", "L1": "t-older"]
        let api = StubWorker(rec)
        let existing = store.takesFolder(local.id).appending(path: "m-t-fib.wav")
        try Data("RIFF-kept".utf8).write(to: existing)

        let arrived = try await PlaysShare.bringHome(api: api, store: store, localID: local.id, rec: rec, script: script, me: me)
        #expect(arrived == 1 && api.audioFetched == ["t-fib"])
        let after = try #require(store.production(local.id))
        #expect(after.take("t-fib")?.file == "m-t-fib.wav")
        // A file already there is never overwritten.
        #expect(try Data(contentsOf: existing) == Data("RIFF-kept".utf8))
        // My own choice stands on my part; the Worker's on everyone else's.
        #expect(after.chosen == ["L1": "t-mine", "L2": "t-fib"])
        #expect(PlaysShare.inStep(after, script, rec, me))
    }

    // MEASURES (feature): a friend's take that reached the director's device is still in the play after the next pickup fails (the network drops, the wait runs out)
    // IF RED (3): stop the release; a take its sender has marked Sent would be in no production, and nothing sends it again
    // SEEN RED: apple/Core/Plays/PlaysShare.swift: `} catch { failure = error }` -> `} catch { throw error }`
    @Test func aTakeThatArrivedIsKeptWhenTheNextPickupFails() async throws {
        let script = shareScript()
        let store = temporaryStore()
        let local = try sharedProduction(store, script, [])
        var rec = mollyIsMine(takes: [serverTake("t-fib", line: "L2", part: fibber, user: "user-bo"),
                                      serverTake("t-later", line: "L5", part: fibber, user: "user-bo")])
        rec.chosen = ["L2": "t-fib", "L5": "t-later"]
        let api = StubWorker(rec)
        api.inboxFailsAfter = 1

        await #expect(throws: PlaysRefusal.self, "the failed pickup is still told to the screen") {
            _ = try await PlaysShare.bringHome(api: api, store: store, localID: local.id, rec: rec, script: script, me: me)
        }
        #expect(api.audioFetched == ["t-fib"])
        let after = try #require(store.production(local.id))
        #expect(after.take("t-fib")?.file == "m-t-fib.wav", "the take that had arrived is in the play")
        #expect(after.chosen["L2"] == "t-fib")
    }
}

// MARK: - Invite links

struct PlaysShareInviteTests {
    private let token = String(repeating: "Ab0_-", count: 8) + "xyz"

    @Test func bothShapesCarryTheTokenAndBadOnesAreRefused() throws {
        #expect(token.count == 43)
        let https = try #require(URL(string: "https://eardrama.org/invite#\(token)"))
        let scheme = try #require(URL(string: "eardrama://invite#\(token)"))
        let forwarded = try #require(URL(string: "https://eardrama.org/?view=library&tab=dramas#invite=\(token)"))
        #expect(PlaysShare.inviteToken(https) == token)
        #expect(PlaysShare.inviteToken(scheme) == token)
        #expect(PlaysShare.inviteToken(forwarded) == token)
        #expect(PlaysShare.inviteLink(token) == https)
        #expect(DeepLink.parse(https) == .invite(token))
        #expect(DeepLink.parse(scheme) == .invite(token))

        let short = String(token.dropLast())
        for bad in ["https://eardrama.org/invite#\(short)", "eardrama://invite#\(short)x+",
                    "https://example.org/invite#\(token)", "https://eardrama.org/series/x#\(token)",
                    "eardrama://invite", "https://eardrama.org/invite"] {
            let url = try #require(URL(string: bad))
            #expect(PlaysShare.inviteToken(url) == nil, "\(bad)")
        }
        // A broken invite opens nothing; it is never read as an item named "invite".
        #expect(DeepLink.parse(URL(string: "eardrama://invite#nope")!) == nil)
        #expect(DeepLink.parse(URL(string: "https://eardrama.org/invite#nope")!) == nil)
        #expect(DeepLink.parse(URL(string: "eardrama://episode/abc%7C1")!) == .episode("abc|1"))
        #expect(DeepLink.parse(URL(string: "https://eardrama.org/series/fibber")!) == .series("fibber"))
    }

    @Test func anInviteOpensItsOwnPageOnHome() {
        let app = AppStore()
        app.selectedTab = .library
        app.post(.invite(token))
        #expect(app.drainInbox().isEmpty)
        #expect(app.selectedTab == .home && app.paths[.home]?.count == 1)
    }

    @Test func aClassCodeIsTwoGroupsOfFourAndAnInviteSaysHowLongItWorks() {
        #expect(SharedPlays.grouped("ABCD2345") == "ABCD 2345")
        let now = Date(timeIntervalSince1970: 1_000_000)
        let week = MadeInvite(id: "i", token: token, expiresAt: (now.timeIntervalSince1970 * 1000 + 7 * 86_400_000).rounded().int64)
        #expect(PlaysShare.inviteDays(week, now: now) == 7)
    }
}

private extension Double {
    var int64: Int64 { Int64(self) }
}

// MARK: - Library's Ear dramas

struct PlaysShareLibraryTests {
    @Test func remoteProductionsNotOnThisDeviceJoinTheLocalOnesNewestFirst() throws {
        let script = shareScript()
        let store = temporaryStore()
        let shared = try sharedProduction(store, script, [])
        var plain = try store.create(script)
        plain.add(Take(id: "t", lineID: script.lines[0].id, part: script.lines[0].part, file: "t.wav", created: .now, frames: 10,
                       sampleRate: 48_000, capture: .direct, heard: [:], loudness: nil, peak: 0.1, bleed: false))
        try store.save(plain)
        let empty = try store.create(script)
        let remote = [
            RemoteProduction(id: "P1", title: "Here already", scriptID: "gut-share", director: me, updatedAt: 0),
            RemoteProduction(id: "P2", title: "Not here", scriptID: "gut-share", director: "user-bo",
                             updatedAt: Int64((Date.now.timeIntervalSince1970 + 3_600) * 1000)),
            RemoteProduction(id: "P3", title: "Old", scriptID: "gut-share", director: "user-bo", updatedAt: 1_000),
        ]
        let rows = PlaysShare.libraryRows(store, remote: remote)
        #expect(rows.count == 4)
        #expect(rows.first?.pid == "P2" && rows.first?.local == nil)
        #expect(rows.last?.pid == "P3")
        #expect(Set(rows.compactMap(\.local?.id)) == [shared.id, plain.id])
        #expect(!rows.contains { $0.local?.id == empty.id }, "a local production with no take is not a row (Decision 079)")
        #expect(rows.first { $0.local?.id == shared.id }?.pid == "P1")
        #expect(!rows.contains { $0.remote?.id == "P1" })
    }

    @Test func aSharedProductionIsMadeHereOnceAndOnlyAtItsRevision() throws {
        let script = shareScript()
        let store = temporaryStore()
        #expect(PlaysShare.scriptFor([script], id: "gut-share", revision: "r2") == nil)
        #expect(throws: PlaysRefusal.code("revision_mismatch")) {
            try PlaysShare.localFor(store: store, pid: "P9", script: nil)
        }
        let made = try PlaysShare.localFor(store: store, pid: "P9", script: script)
        let again = try PlaysShare.localFor(store: store, pid: "P9", script: script)
        #expect(made.id == again.id && store.productions.count == 1)
    }
}

// MARK: - A play only the library holds

private struct NoNetwork: Error {}

/// A library whose bundle is empty and whose site serves `gut-share`: the play a shared production is made from
/// exists only in the published library.
private func libraryOnly(revision: String = "r1", bundled: [PlayScript] = []) -> PlaysLibrary {
    let script = shareScript(revision: revision)
    let file = try! JSONEncoder().encode(CastableLibrary(format: 1, scripts: [script]))
    let index = Data(#"{"format":1,"count":1,"plays":[{"id":"gut-share","revision":"\#(revision)","title":"Shared Fixture","kind":"radio","authors":[],"voices":2,"roles":2,"cast":[3,2],"lines":6,"words":10,"minutes":1,"path":"scripts/gut-share.json"}]}"#.utf8)
    let dir = FileManager.default.temporaryDirectory.appending(path: "share-lib-\(UUID().uuidString)")
    return PlaysLibrary(store: ProductionStore(root: dir.appending(path: "Plays")),
                        fetch: { path in
                            switch path {
                            case "library/index.json": return index
                            case "library/scripts/gut-share.json": return file
                            default: throw NoNetwork()
                            }
                        },
                        cache: dir.appending(path: "Cache"), bundled: { CastableLibrary(format: 1, scripts: bundled) })
}

struct PlaysShareLibraryOnlyTests {
    private func invite(revision: String = "r1") -> InviteView {
        InviteView(id: "P1", scriptID: "gut-share", scriptRevision: revision, title: "Shared Fixture", parts: [], next: nil, member: false)
    }

    @Test func openingASharedProductionOfALibraryOnlyPlayMakesItHere() async throws {
        let lib = libraryOnly()
        #expect(lib.scripts.isEmpty)
        let shared = SharedPlays(api: StubWorker(mollyIsMine()), me: { me })
        let made = await shared.open("P1", plays: lib)
        #expect(made != nil && shared.invitationRefusal == nil)
        #expect(lib.store.productions.count == 1)
    }

    @Test func anInvitationToALibraryOnlyPlayIsNotRefusedAndCanBeJoined() async throws {
        let lib = libraryOnly()
        let stub = StubWorker(mollyIsMine())
        stub.inviteView = invite()
        let shared = SharedPlays(api: stub, me: { me })
        await shared.viewInvitation("tok", plays: lib)
        #expect(shared.invitation != nil && shared.invitationRefusal == nil)
        let made = await shared.join("tok", part: fibber, name: "Bo", plays: lib)
        #expect(made != nil)
    }

    /// As the web and Android do: the library's file may be newer than the revision a production was cast from, and the
    /// bundle may hold that one. Seen failing 2026-11-24 on the old `script(id:revision:)` (nil for r1).
    @Test func theBundleIsTriedWhenTheLibraryHoldsANewerRevision() async throws {
        let lib = libraryOnly(revision: "r2", bundled: [shareScript(revision: "r1")])
        #expect(await lib.script(id: "gut-share", revision: "r2")?.revision == "r2", "the library's own revision")
        #expect(await lib.script(id: "gut-share", revision: "r1")?.revision == "r1", "the bundle's")
        #expect(await lib.script(id: "gut-share", revision: "r9") == nil, "neither's")
    }

    @Test func aRevisionTheLibraryLacksIsStillRefused() async throws {
        let lib = libraryOnly()
        let stub = StubWorker(mollyIsMine())
        stub.inviteView = invite(revision: "r9")
        let shared = SharedPlays(api: stub, me: { me })
        await shared.viewInvitation("tok", plays: lib)
        #expect(shared.invitationRefusal == PlaysShare.line(PlaysRefusal.code("revision_mismatch")))
        #expect(await shared.join("tok", part: fibber, name: "Bo", plays: lib) == nil)
    }
}

// MARK: - One line per refusal

struct PlaysShareLineTests {
    @Test func eachRefusalIsTheWebsLine() {
        #expect(PlaysShare.line(PlaysRefusal.code("storage_not_configured")) == "Uploads are off.")
        #expect(PlaysShare.line(PlaysRefusal.code("not_open")) == "This part is taken.")
        #expect(PlaysShare.line(PlaysRefusal.code("removed_by_director")) == "The director removed this line.")
        #expect(PlaysShare.line(PlaysRefusal.code("script_not_publishable", status: 422)) == "This play cannot be published.")
        #expect(PlaysShare.line(PlaysRefusal.code("another_part_is_recording", detail: "role:MOLLY")) == "MOLLY is still recording.")
        #expect(PlaysShare.line(PlaysRefusal.code("another_part_is_recording", detail: "sound")) == "Sound is still recording.")
        #expect(PlaysShare.line(PlaysRefusal.code("lines_missing", count: 1)) == "1 line still needs a take.")
        #expect(PlaysShare.line(PlaysRefusal.code("lines_missing", count: 3)) == "3 lines still need a take.")
        #expect(PlaysShare.line(PlaysRefusal.code("invite_not_found", status: 404)) == "This invite does not work.")
        #expect(PlaysShare.line(PlaysRefusal.code("not_found", status: 404)) == "This ear drama is not shared with you.")
        #expect(PlaysShare.line(PlaysRefusal.code("consent_version_mismatch")) == "The consent changed. Read it again.")
        #expect(PlaysShare.line(PlaysRefusal.code("something_new", status: 500)) == "Ear Drama could not be reached.")
        #expect(PlaysShare.line(PlaysRefusal(status: 429)) == "Too many tries. Try again in a minute.")
        #expect(PlaysShare.line(WorkerError.signedOut) == "Sign in again.")
        #expect(PlaysShare.line(WorkerError.notConfigured) == "Not available yet.")
        #expect(PlaysShare.line(WorkerError.transport) == "Ear Drama could not be reached.")
        #expect(PlaysShare.line(nil) == "")
    }

    @Test func theWorkersProblemIsReadWithItsDetail() {
        let missing = WorkerPlays.refusal(409, Data(#"{"error":"lines_missing","detail":["L1","L4"]}"#.utf8))
        #expect(missing.code == "lines_missing" && missing.detailCount == 2)
        #expect(PlaysShare.line(missing) == "2 lines still need a take.")
        let busy = WorkerPlays.refusal(409, Data(#"{"error":"another_part_is_recording","detail":"role:FIBBER"}"#.utf8))
        #expect(PlaysShare.line(busy) == "FIBBER is still recording.")
        #expect(WorkerPlays.refusal(401, Data()).kind == .unauthorized)
        #expect(WorkerPlays.refusal(429, Data()).code == "rate_limited")
    }

    @Test func theRecordDecodesWithTheWorkersOwnFields() throws {
        let json = #"""
        {"id":"P1","scriptID":"gut-share","scriptRevision":"r1","title":"T","created":1,
         "parts":{"role:MOLLY":{"status":"recording","performer":"Ann","user_id":"u1","claim_expires_at":5},
                  "sound":{"status":"open"}},
         "takes":[{"id":"t1","lineID":"L1","part":"role:MOLLY","file":"a.flac","created":2,"frames":10,
                   "sampleRate":48000,"capture":"direct","heard":{},"loudness":null,"peak":0.1,"bleed":false,
                   "user_id":"u1","audio":"/v1/x"}],
         "chosen":{"L1":"t1"},"roomTone":[],"listenedThrough":false,"director":"u1",
         "members":[{"user_id":"u1","display_name":null,"director":true,"performer":true,"consented":false}],
         "next":null,"hidden_takes":2,"archive":null,"uploads":false,"server_time":9}
        """#
        let rec = try JSONDecoder().decode(SharedRecord.self, from: Data(json.utf8))
        #expect(rec.part(molly).userID == "u1" && rec.part(.sound).status == .open)
        #expect(rec.takes.first?.userID == "u1" && rec.hiddenTakes == 2 && rec.uploads == false)
        #expect(rec.members.first?.director == true && rec.members.first?.displayName == nil)
        #expect(rec.members.first?.performer == true && rec.members.first?.consented == false)
        #expect(!PlaysShare.uploadsOpen(rec) && !PlaysShare.uploadsOpen(nil))
    }
}

// MARK: - The Apple TV's listen-through (§11.7 rule 12)

struct SharedListenTests {
    @Test func theTVPlaysCachedChosenTakesAndReadsTheRestLive() {
        let script = shareScript()
        var rec = mollyIsMine(takes: [
            serverTake("t-l1", line: "L1", part: molly, user: me),
            serverTake("t-fib", line: "L2", part: fibber, user: "user-bo"),
        ])
        rec.chosen = ["L1": "t-l1", "L2": "t-fib", "L4": "t-hidden"]
        // Only takes the Worker shows are fetched; a hidden one never is.
        #expect(SharedListen.toFetch(rec, have: ["t-l1"]) == ["t-fib"])
        // Before t-fib is cached, its line is read live; after, it plays.
        let before = SharedListen.plan(rec, script: script, files: ["t-l1": "m-t-l1.wav"])
        let after = SharedListen.plan(rec, script: script, files: ["t-l1": "m-t-l1.wav", "t-fib": "m-t-fib.flac"])
        #expect(before.first { $0.lineID == "L2" }?.isDeviceVoice == true)
        #expect(after.first { $0.lineID == "L2" }?.isDeviceVoice == false)
        #expect(after.first { $0.lineID == "L1" }?.isDeviceVoice == false)
        // The hidden take's line has no take, so the device voice reads it, labeled.
        #expect(after.first { $0.lineID == "L4" }?.isDeviceVoice == true)
        #expect(SharedListen.fileName("x", Data("RIFF....".utf8)) == "m-x.wav")
        #expect(SharedListen.fileName("x", Data("fLaC".utf8)) == "m-x.flac")
    }
}

// MARK: - The make-flow walk (docs/audit/2026-12/WALK-TOGETHER-NOTES.md, WT-01 to WT-04)

struct WalkTogetherTests {
    private func theirs(_ takes: [SharedRecord.Take] = [], chosen: [String: String] = [:]) -> SharedRecord {
        record(parts: [molly.rawValue: .init(status: .recording, performer: "Me", userID: me),
                       fibber.rawValue: .init(status: .done, performer: "Bo", userID: "other")],
               takes: takes, chosen: chosen)
    }

    @Test func aTakeThatPassedThroughStaysChosenUntilTheRecordChoosesOne() {
        let script = shareScript()
        var local = Production(script: script)
        local.add(sharedTake("passed", line: "L5", part: fibber))
        #expect(PlaysShare.mergedChosen(local, script, theirs(), me)["L5"] == "passed")
        let chosen = theirs([serverTake("other-take", line: "L5", part: fibber, user: "other")], chosen: ["L5": "other-take"])
        #expect(PlaysShare.mergedChosen(local, script, chosen, me)["L5"] == "other-take", "once the record chooses, the record decides")
        let known = theirs([serverTake("passed", line: "L5", part: fibber, user: "other")])
        #expect(PlaysShare.mergedChosen(local, script, known, me)["L5"] == nil, "a take the record shows and does not choose is not kept")
    }

    @Test func aTakeOnTheDeviceIsNotWrittenOverWhenOthersAreBroughtHome() async throws {
        let script = shareScript()
        let store = temporaryStore()
        let late = sharedTake("late", line: "L5", part: fibber)
        let local = try sharedProduction(store, script, [late])
        let api = StubWorker(theirs([serverTake("t2", line: "L2", part: fibber, user: "other")], chosen: ["L2": "t2"]))
        let n = try await PlaysShare.bringHome(api: api, store: store, localID: local.id, rec: api.rec, script: script, me: me)
        let after = try #require(store.production(local.id))
        #expect(n == 1)
        #expect(after.take("late") != nil && after.take("t2") != nil)
        #expect(after.chosen["L5"] == "late")
        #expect(after.chosen["L2"] == "t2")
        #expect(after.takes.map(\.id).sorted() == ["late", "t2"], "no take twice")
    }

    @Test @MainActor func oneRecordReadForATakeThatArrives() async throws {
        let script = shareScript()
        let store = temporaryStore()
        let local = try sharedProduction(store, script, [])
        let api = StubWorker(theirs([serverTake("t2", line: "L2", part: fibber, user: "other")], chosen: ["L2": "t2"]))
        let sharing = SharedPlays(api: api, me: { me })
        await sharing.refresh(local.id, store: store, script: script)
        #expect(api.getCalls == 1)
        #expect(store.production(local.id)?.take("t2") != nil)
    }

    @Test func theDirectorIsNamedByTheNameAlreadyGiven() throws {
        let script = shareScript()
        let named = try temporaryStore().create(script)
        var p = named
        p.parts[molly] = PartState(status: .recording, performer: "Ann")
        #expect(PlaysShare.directorName("", p) == "Ann")
        #expect(PlaysShare.directorName(nil, p) == "Ann")
        #expect(PlaysShare.directorName(" Bea ", p) == "Bea")
        #expect(PlaysShare.directorName("  ", named) == nil)
    }

    @Test func sharingSendsTheRecordingNameWhenTheInviteFormIsEmpty() async throws {
        let script = shareScript()
        let store = temporaryStore()
        var local = try store.create(script)
        local.parts[molly] = PartState(status: .recording, performer: "Ann")
        try store.save(local)
        let api = StubWorker(mollyIsMine())
        _ = try await PlaysShare.share(api: api, store: store, local: local, script: script, displayName: "")
        #expect(api.createdName == .some("Ann"))
    }

    @Test func recordOpensATakenOverPartAtItsFirstLineWithNoTake() throws {
        let script = shareScript()
        let lines = script.lines(for: molly).map(\.id)
        var p = try temporaryStore().create(script)
        #expect(Relay.firstOpenLine(molly, in: p, script: script) == lines[0], "a new part opens at its first line")
        p.add(sharedTake("t0", line: lines[0], part: molly))
        #expect(Relay.firstOpenLine(molly, in: p, script: script) == lines[1], "a line kept here is passed")
        #expect(Relay.firstOpenLine(molly, in: p, script: script, chosen: [lines[1]: "theirs"]) == lines[2],
                "a line another person's take holds on the Worker is passed too")
        for id in lines.dropFirst() { p.add(sharedTake("t-\(id)", line: id, part: molly)) }
        #expect(Relay.firstOpenLine(molly, in: p, script: script) == nil)
    }

    @Test func aLostClaimRedrawsTheInvitation() {
        #expect(PlaysShare.redrawsOn(PlaysRefusal.code("not_open")))
        #expect(!PlaysShare.redrawsOn(PlaysRefusal.code("invite_gone", status: 410)))
        #expect(!PlaysShare.redrawsOn(nil))
        #expect(PlaysShare.line(PlaysRefusal.code("not_open")) == "This part is taken.")
    }
}
