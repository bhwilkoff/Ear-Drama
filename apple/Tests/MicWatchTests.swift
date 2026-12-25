import Foundation
import Testing

// The December 2026 audit's recording rules (docs/audit/2026-12/apple-make.md A1, A5, A6; research 11 E5, E29, E30):
// a dead input keeps nothing while a quiet reader is kept, the microphone taken away ends a take cleanly and never reopens it, a seat's
// Record reaches the studio, and the screen's wake holder counts. Nothing plays or records sound.
//
// Not run on the machine that wrote them (no local builds): .github/workflows/apple-plays-check.yml runs them on a
// cloud runner with a mutant for each rule, and its log is the evidence.

private func speech(_ id: String, _ role: String) -> ScriptLine {
    ScriptLine(id: id, kind: .speech, role: role, parts: [.say("Words of \(id) and a few more besides these.")])
}

private func play() -> PlayScript {
    let lines = [speech("L1", "TOM"), speech("L2", "LUCY"), speech("L3", "TOM"), speech("L4", "LUCY"), speech("L5", "TOM")]
    let roles = ["LUCY", "TOM"].map { n in PlayScript.Role(name: n, lines: lines.filter { $0.role == n }.count, words: 9) }
    return PlayScript(id: "gut-watch", revision: "r1", kind: "radio", title: "Watch", authors: [],
                      source: .init(name: "Fixture", url: "https://example.org"),
                      rights: .init(bucket: "script_source_cleared", evidence: []), roles: roles, lines: lines)
}

private func root() -> URL {
    FileManager.default.temporaryDirectory.appending(path: "mic-watch-\(UUID().uuidString)", directoryHint: .isDirectory)
}

private func voice(seconds: Double = 0.6) -> [Float] {
    (0..<Int(seconds * 48_000)).map { i in 0.3 * Float(sin(2 * .pi * 160 * Double(i) / 48_000)) }
}

/// 0.004 peak, about 0.0028 RMS: under the detector's 0.003 floor, over the dead-input floor of 0.001.
private func quiet(seconds: Double) -> [Float] {
    (0..<Int(seconds * 48_000)).map { i in 0.004 * sin(Float(i) / 20) }
}

private func hush(seconds: Double) -> [Float] {
    (0..<Int(seconds * 48_000)).map { _ in Float.random(in: -0.0004...0.0004) }
}

/// A microphone the test speaks into by hand, and takes away by hand. Cues wait while `hold` is set.
private final class HandMic: LiveAudio {
    private var onChunk: (@MainActor @Sendable ([Float]) -> Void)?
    private var captured: [Float] = []
    private var onLoss: (@MainActor (MicLoss) -> Void)?
    private var gate: CheckedContinuation<Void, Never>?
    private(set) var captures = 0
    private(set) var waiting = false
    var hold = false

    var isOpen: Bool { onChunk != nil }

    func outputRoute() -> AudioRoute { .headphones }
    func start() throws {}
    func stop() {}
    func watch(_ onLoss: @escaping @MainActor (MicLoss) -> Void) { self.onLoss = onLoss }

    func play(_ cue: CueAudio) async {
        guard hold else { return }
        waiting = true
        await withCheckedContinuation { gate = $0 }
        waiting = false
    }

    func stopPlayback() {
        let g = gate
        gate = nil
        g?.resume()
    }

    func beginCapture(_ onChunk: @escaping @MainActor @Sendable ([Float]) -> Void) {
        captures += 1
        captured = []
        self.onChunk = onChunk
    }

    func endCapture() -> MicrophoneCapture {
        defer { captured = []; onChunk = nil }
        return MicrophoneCapture(samples: captured, sampleRate: 48_000)
    }

    func hear(_ samples: [Float]) {
        captured += samples
        for start in stride(from: 0, to: samples.count, by: 960) {
            onChunk?(Array(samples[start..<min(start + 960, samples.count)]))
        }
    }

    func lose(_ loss: MicLoss) { onLoss?(loss) }
}

@MainActor
private func started(_ mic: HandMic, part: PartID = .role("LUCY"))
    async throws -> (session: RecordingSession, store: ProductionStore) {
    let script = play()
    let store = ProductionStore(root: root())
    var production = try store.create(script)
    production = try Relay.take(part, performer: nil, in: production, script: script)
    try store.save(production)
    let s = RecordingSession(production: production, script: script, part: part, store: store, audio: mic,
                             voice: SilentStandIn(), sleep: { _ in }, announce: {})
    s.begin()
    return (s, store)
}

private final class SilentStandIn: StandInVoice {
    func render(_ text: String, part: PartID, rate: Float) async -> StandInAudio? {
        StandInAudio(samples: [Float](repeating: 0, count: 4_800), sampleRate: 48_000)
    }
}

@MainActor
private func until(_ what: @MainActor () -> Bool) async {
    for _ in 0..<2_000 where !what() { await Task.yield() }
}

/// Waits for a loss to end what was under way; if it did not (the rule is broken), ends it by hand so the test fails
/// on its expectations and never hangs.
@MainActor
private func settled(_ s: RecordingSession, _ mic: HandMic) async {
    await until { !mic.isOpen && !mic.waiting }
    for _ in 0..<20 where mic.isOpen || mic.waiting {
        mic.hold = false
        mic.stopPlayback()
        if s.run != nil { s.pause() } else { s.stopListening() }
        for _ in 0..<500 { await Task.yield() }
    }
}

@MainActor
struct SilentTakeTests {
    @Test func aDeadInputIsUnderMinusSixtyAndSoundIsNot() {
        #expect(LineEndDetector.deadInputRMS == 0.001, "js/plays-core.js DEAD_INPUT_RMS")
        #expect(LineEndDetector.isDead(hush(seconds: 2)) && LineEndDetector.isDead([]))
        #expect(!LineEndDetector.isDead(quiet(seconds: 1)), "a quiet reader is sound")
        #expect(LineEndDetector.window(onset: nil, end: nil, total: 96_000, sampleRate: 48_000) == 0..<96_000,
                "sound with no onset is kept whole")
    }

    /// The mirror of the last test in js/plays.test.js: under the detector's threshold, over the dead-input floor.
    @Test func aQuietReaderUnderTheThresholdIsKeptWholeNotCalledSilent() async throws {
        let mic = HandMic()
        let (s, store) = try await started(mic)
        defer { try? FileManager.default.removeItem(at: store.root) }
        s.setMode(.lines)
        let recording = Task { await s.record("L2") }
        await until { mic.isOpen }
        mic.hear(quiet(seconds: 1))
        s.stopListening()
        await recording.value
        #expect(s.production.takes.map(\.frames) == [48_000], "sound with no onset is still a take, whole")
        #expect(s.notice == .tooQuiet, "nothing is refused; the take is kept and called quiet")
        s.end()
    }

    @Test func closingWhileATakeIsOnStopsItAndKeepsItInsteadOfThrowingItAway() async throws {
        let mic = HandMic()
        let (s, store) = try await started(mic)
        defer { try? FileManager.default.removeItem(at: store.root) }
        s.setMode(.lines)
        #expect(!s.stopForClose(), "nothing on: Close closes")
        let recording = Task { await s.record("L2") }
        await until { mic.isOpen }
        mic.hear(quiet(seconds: 1))
        #expect(s.stopForClose(), "a take is on: Close stops it and stays")
        await recording.value
        #expect(s.production.takes.count == 1, "the take is kept")
        #expect(!s.stopForClose())
        s.end()
    }

    @Test func theSessionEndingWhileATakeIsOnKeepsTheTake() async throws {
        let mic = HandMic()
        let (s, store) = try await started(mic)
        defer { try? FileManager.default.removeItem(at: store.root) }
        s.setMode(.lines)
        let recording = Task { await s.record("L2") }
        await until { mic.isOpen }
        mic.hear(quiet(seconds: 1))
        s.end()
        await recording.value
        #expect(s.production.takes.count == 1, "a closed window keeps the take it was making")
    }

    @Test func aSilentTakeIsNotKeptAndSaysSo() async throws {
        let mic = HandMic()
        let (s, store) = try await started(mic)
        defer { try? FileManager.default.removeItem(at: store.root) }
        s.setMode(.lines)
        let recording = Task { await s.record("L2") }
        await until { mic.isOpen }
        mic.hear(hush(seconds: 2))
        s.stopListening()
        await recording.value
        #expect(s.production.takes.isEmpty, "silence is not a take")
        #expect(s.notice == .heardNothing)
        #expect(s.notice?.text == "The microphone heard nothing.")
        #expect(s.phase == .idle)

        let again = Task { await s.record("L2") }
        await until { mic.isOpen }
        #expect(s.notice == nil, "the next press clears the notice")
        mic.hear(hush(seconds: 0.2) + voice() + hush(seconds: 1.5))
        await again.value
        #expect(s.production.takes.count == 1 && s.notice == nil, "a spoken line is kept, with nothing to say")
        s.end()
    }

    // MEASURES (feature): a clipped take is told "Too loud. Move back." and a faint one "Too quiet. Move closer."; an ordinary one is told nothing
    // IF RED (2): hold the merge; a person would be told the wrong thing, or nothing, about a take
    // SEEN RED: apple/Core/Plays/PlayAudioMath.swift: `if clippedRuns >= 2 { return .tooLoud }` -> `if clippedRuns >= 9999 { return .tooLoud }`
    @Test func theThreeKindsOfTake() {
        let tone = { (a: Float) in (0..<48_000).map { a * sin(2 * .pi * 1000 * Float($0) / 48_000) } }
        let square = tone(2).map { max(-1, min(1, $0)) }, faint = tone(0.008), fine = tone(0.3)
        let judge = { (x: [Float]) in
            TakeCheck.takeFault(loudness: BS1770.integratedLoudness(x, sampleRate: 48_000), clippedRuns: TakeCheck.clippedRuns(x))
        }
        #expect([judge(square), judge(faint), judge(fine)] == [.tooLoud, .tooQuiet, nil])
        #expect(TakeCheck.clippedRuns([1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0]) == 1, "three or more in a row, counted once")
        #expect(TakeCheck.takeFault(loudness: -50, clippedRuns: 2) == .tooLoud, "loud wins")
        #expect(TakeCheck.takeFault(loudness: nil, clippedRuns: 9) == nil && TakeCheck.takeFault(loudness: -40, clippedRuns: 1) == nil)
        #expect(TakeNotice.tooLoud.text == "Too loud. Move back." && TakeNotice.tooQuiet.text == "Too quiet. Move closer.")
    }

    // MEASURES (feature): a clipped take is kept and called too loud until the next take opens; a soft performed cue is not judged
    // IF RED (2): hold the merge; a person would be told the wrong thing, or nothing, about a take
    // SEEN RED: apple/Core/Plays/RecordingSession.swift: `if take.part != .sound, notice == nil {` -> `if notice == nil {`
    @Test func aLoudTakeIsKeptAndSaidUntilTheNextAndASoftPerformedCueIsNot() async throws {
        let mic = HandMic()
        let (s, store) = try await started(mic)
        defer { try? FileManager.default.removeItem(at: store.root) }
        s.setMode(.lines)
        let square = voice().map { max(-1, min(1, $0 * 8)) }
        let loud = Task { await s.record("L2") }
        await until { mic.isOpen }
        mic.hear(hush(seconds: 0.2) + square + hush(seconds: 1.5))
        await loud.value
        #expect(s.production.takes.count == 1 && s.notice == .tooLoud)
        let next = Task { await s.record("L4") }
        await until { mic.isOpen }
        #expect(s.notice == nil, "gone at the next take")
        mic.hear(hush(seconds: 0.2) + voice() + hush(seconds: 1.5))
        await next.value
        #expect(s.production.takes.count == 2 && s.notice == nil)
        let cue = Task { await s.recordCue("L2") { p, t in var q = p; q.add(t); return q } }
        await until { mic.isOpen }
        mic.hear(quiet(seconds: 1))
        s.stopListening()
        _ = await cue.value
        #expect(s.production.takes.count == 3 && s.notice == nil, "a soft cue may be right")
        s.end()
    }

    @Test func aSoundForMineWithNothingInItIsNotKept() async throws {
        let mic = HandMic()
        let (s, store) = try await started(mic)
        defer { try? FileManager.default.removeItem(at: store.root) }
        #expect(s.beginOwnSound())
        mic.hear(hush(seconds: 1))
        #expect(s.endOwnSound(maxSeconds: 30).isEmpty)
        #expect(s.notice == .heardNothing)
        #expect(s.beginOwnSound())
        mic.hear(voice())
        #expect(!s.endOwnSound(maxSeconds: 30).isEmpty && s.notice == nil)
        s.end()
    }
}

@MainActor
struct MicrophoneLossTests {
    @Test func theWordsForEachLoss() {
        #expect(MicLoss.interrupted.text == "Another app is using the microphone.")
        #expect(MicLoss.stopped.text == "The microphone stopped.")
        #expect(ReadRoomRecorder.failureText("interrupted") == MicLoss.interrupted.text)
        #expect(ReadRoomRecorder.failureText("stopped") == MicLoss.stopped.text)
        #expect(ReadRoomRecorder.failureText("silent") == "The microphone heard nothing.")
        #expect(ReadRoomRecorder.failureText("microphone") == "Allow the microphone.")
        #expect(ReadRoomRecorder.failureText("start") == "Recording did not start.")
    }

    @Test func anInterruptionEndsTheTakeKeepsItsSpeechAndNeverReopens() async throws {
        let mic = HandMic()
        let (s, store) = try await started(mic)
        defer { try? FileManager.default.removeItem(at: store.root) }
        s.setMode(.lines)
        var told: [MicLoss] = []
        s.onLoss = { told.append($0) }
        let recording = Task { await s.record("L2") }
        await until { mic.isOpen }
        mic.hear(hush(seconds: 0.2) + voice())
        let opened = mic.captures
        mic.lose(.interrupted)
        await settled(s, mic)
        await recording.value
        #expect(s.production.takes.map(\.lineID) == ["L2"], "what was said before the call is kept")
        #expect(s.notice == .lost(.interrupted))
        #expect(s.phase == .idle && !mic.isOpen, "the take is over")
        #expect(told == [.interrupted])
        for _ in 0..<200 { await Task.yield() }
        #expect(mic.captures == opened, "nothing opens the microphone again")
        s.end()
    }

    @Test func aLostInputWithNothingSaidKeepsNothingAndSaysTheMicrophoneStopped() async throws {
        let mic = HandMic()
        let (s, store) = try await started(mic)
        defer { try? FileManager.default.removeItem(at: store.root) }
        s.setMode(.lines)
        let recording = Task { await s.record("L2") }
        await until { mic.isOpen }
        mic.hear(hush(seconds: 0.5))
        mic.lose(.stopped)
        await settled(s, mic)
        await recording.value
        #expect(s.production.takes.isEmpty)
        #expect(s.notice == .lost(.stopped), "the loss is what is said, not the silence")
        s.end()
    }

    @Test func aLossDuringACueStopsItAndOpensNoMicrophone() async throws {
        let mic = HandMic()
        let (s, store) = try await started(mic)
        defer { try? FileManager.default.removeItem(at: store.root) }
        s.setMode(.lines)
        mic.hold = true
        let recording = Task { await s.record("L2") }
        await until { mic.waiting }
        mic.lose(.interrupted)
        await settled(s, mic)
        await recording.value
        #expect(mic.captures == 0, "the microphone never opened")
        #expect(s.phase == .idle && s.notice == .lost(.interrupted))
        #expect(s.production.takes.isEmpty)
        s.end()
    }

    @Test func aLossEndsARunAtItsReviewWithTheLineItHeard() async throws {
        let mic = HandMic()
        let (s, store) = try await started(mic)
        defer { try? FileManager.default.removeItem(at: store.root) }
        s.setMode(.run)
        let running = Task { await s.runThrough(from: "L2") }
        await until { mic.isOpen }
        mic.hear(hush(seconds: 0.2) + voice())
        let opened = mic.captures
        mic.lose(.stopped)
        await settled(s, mic)
        await running.value
        #expect(s.phase == .runReview, "the run ends at its review")
        #expect(s.runTakes.map(\.lineID) == ["L2"])
        #expect(mic.captures == opened, "the run does not go on to the next line")
        #expect(s.notice == .lost(.stopped))
        s.end()
    }

    @Test func aLossWithNothingUnderWaySaysNothing() async throws {
        let mic = HandMic()
        let (s, store) = try await started(mic)
        defer { try? FileManager.default.removeItem(at: store.root) }
        var told = 0
        s.onLoss = { _ in told += 1 }
        mic.lose(.stopped)
        #expect(s.notice == nil && s.phase == .idle)
        #expect(told == 1, "a second listener still hears of it (the room disarms)")
        s.end()
    }

    @Test func theRouteRule() {
        #expect(MicWatch.routeLost(inputsBefore: ["headset"], inputsNow: ["built-in"], headphonesBefore: true,
                                   headphonesNow: false), "the input in use went away")
        #expect(MicWatch.routeLost(inputsBefore: ["built-in"], inputsNow: ["built-in"], headphonesBefore: true,
                                   headphonesNow: false), "headphones out of a take that needs them")
        #expect(!MicWatch.routeLost(inputsBefore: ["built-in"], inputsNow: ["built-in"], headphonesBefore: false,
                                    headphonesNow: false))
        #expect(MicWatch.inputLost(atCapture: 41, now: 73) && MicWatch.inputLost(atCapture: 41, now: nil))
        #expect(!MicWatch.inputLost(atCapture: 41, now: 41) && !MicWatch.inputLost(atCapture: nil, now: 73))
    }
}

@MainActor
struct SeatStudioTests {
    private let whole = [ReadSnapshot.Assignment(part: "role:LUCY", seat: "s1", from: nil, to: nil)]

    @Test func aSeatsRecordOpensTheStudioOnItsPart() throws {
        let store = ProductionStore(root: root())
        defer { try? FileManager.default.removeItem(at: store.root) }
        let vault = MemorySeatVault()
        let target = try store.seatStudio(part: .role("LUCY"), script: play(), pid: "pid-1", classID: "c1", label: "Lucy R.",
                                          key: "k1", assignments: whole, vault: vault)
        let local = try #require(store.production(target.production))
        #expect(target.partID == .role("LUCY"))
        #expect(local.state(of: .role("LUCY")).status == .recording, "the part is taken, so the studio can finish it")
        #expect(local.state(of: .role("LUCY")).performer == "Lucy R.")
        #expect(store.share(local.id)?.pid == "pid-1" && store.share(local.id)?.seat?.label == "Lucy R.")
        #expect(vault.key(forClass: "c1") == "k1")

        let again = try store.seatStudio(part: .role("LUCY"), script: play(), pid: "pid-1", classID: "c1", label: "Lucy R.",
                                         key: "k1", assignments: whole, vault: vault)
        #expect(again == target && store.productions.count == 1, "a second press continues the same production")
    }

    @Test func aSecondPartOfTheSeatStillOpensWhileTheFirstRecords() throws {
        let store = ProductionStore(root: root())
        defer { try? FileManager.default.removeItem(at: store.root) }
        let vault = MemorySeatVault()
        let first = try store.seatStudio(part: .role("LUCY"), script: play(), pid: "pid-1", classID: "c1", label: "Lucy",
                                         key: "k1", assignments: whole, vault: vault)
        let second = try store.seatStudio(part: .role("TOM"), script: play(), pid: "pid-1", classID: "c1", label: "Lucy",
                                          key: "k1", assignments: whole, vault: vault)
        #expect(second.production == first.production && second.partID == .role("TOM"))
        #expect(store.production(first.production)?.state(of: .role("LUCY")).status == .recording)
    }
}

@MainActor
struct ScreenAwakeTests {
    @Test func twoHoldersOneScreen() {
        var calls: [Bool] = []
        let awake = ScreenAwake { calls.append($0) }
        let studio = UUID(), radio = UUID()
        awake.hold(studio)
        awake.hold(radio)
        awake.hold(studio)
        #expect(calls == [true], "the screen is held once")
        awake.release(radio)
        #expect(calls == [true] && awake.isHeld, "one surface letting go does not darken the other's screen")
        awake.release(radio)
        #expect(calls == [true], "letting go twice is letting go once")
        awake.release(studio)
        #expect(calls == [true, false] && !awake.isHeld)
        awake.release(studio)
        #expect(calls == [true, false])
    }
}

struct CaptureFormatTests {
    @Test func an_input_with_no_rate_or_no_channels_takes_no_tap() {
        #expect(!CaptureFormat.usable(sampleRate: 0, channels: 1))
        #expect(!CaptureFormat.usable(sampleRate: 48_000, channels: 0))
        #expect(CaptureFormat.usable(sampleRate: 48_000, channels: 1))
        #expect(CaptureFormat.usable(sampleRate: 44_100, channels: 2))
    }
}
