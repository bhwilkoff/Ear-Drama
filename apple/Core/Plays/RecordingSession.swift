#if os(iOS) || os(macOS)
import AVFoundation
import Foundation
import SwiftUI

/// One performer recording one part (PLAYS-DESIGN §2.3-2.4) in one of the three
/// modes of owner ruling 4 (Run through, Line by line, Step), the mirror of
/// js/plays-session.js: for each line the cue before it (a human take where one exists, the device voice
/// live where not; shown, not played, without headphones, PLAYS-DESIGN §4.3), then the device
/// listens until the performer stops. Only the microphone window is kept.
@Observable
final class RecordingSession {
    enum Phase: Equatable {
        case idle
        /// A cue line is playing; `deviceVoice` labels a stand-in on screen (§5 rule 3).
        case cue(lineID: String, deviceVoice: Bool)
        case listening(lineID: String)
        case review(lineID: String)
        /// A run through has ended: its takes wait for Keep or Discard.
        case runReview
        case failed(String)
    }

    /// The three recording modes (owner ruling 4, 2026-10-29); only what follows a take differs.
    enum Mode: String, CaseIterable, Identifiable, Sendable {
        case run, lines, step
        var id: String { rawValue }
        var title: String {
            switch self {
            case .run: "Run through"
            case .lines: "Line by line"
            case .step: "Step"
            }
        }

        static let key = "recorder.mode"

        /// The person's last mode on this device; Step the first time (PLAYS-DESIGN §2.16 rule 5).
        static func remembered(in defaults: UserDefaults = .standard) -> Mode {
            defaults.string(forKey: key).flatMap(Mode.init(rawValue:)) ?? .step
        }

        func remember(in defaults: UserDefaults = .standard) {
            defaults.set(rawValue, forKey: Self.key)
        }
    }

    /// The run on screen (Run through): the line it started at and what it took.
    struct Run: Equatable {
        let from: String
        var takes: [RunNote]
    }

    private(set) var phase: Phase = .idle {
        didSet { onPhase?(self) }
    }
    /// A second observer of every phase change, called as the phase is set (the studio follows `cue` and
    /// `listening` lines with it, PLAYS-DESIGN §2.9 rule 5).
    @ObservationIgnored var onPhase: ((RecordingSession) -> Void)?
    private(set) var mode: Mode = .step
    private(set) var run: Run?
    /// The microphone's recent loudness (0...1), newest last, for the level meter while a line records.
    private(set) var levels: [Float] = []
    private(set) var listeningSince: Date?
    private(set) var production: Production
    let script: PlayScript
    let part: PartID
    /// The stand-in's speed, adjustable (§7).
    var standInRate: Float = Float(ReadAlong.savedSpeed())
    private(set) var started = false
    private(set) var lastTakeBleed = false
    /// What the status line says about the last take when it ended some other way than a press or the line's own
    /// end (PLAYS-DESIGN §4.7): the microphone heard nothing, or was taken away. The next press clears it.
    private(set) var notice: TakeNotice? {
        didSet { if let notice, notice != oldValue { AccessibilityNotification.Announcement(notice.text).post() } }
    }
    /// A second listener for a loss (the room disarms; the sound board ends its own recording), called after the
    /// session has ended its own work.
    @ObservationIgnored var onLoss: ((MicLoss) -> Void)?

    @ObservationIgnored private let store: ProductionStore
    @ObservationIgnored private let audio: LiveAudio
    @ObservationIgnored private let voice: StandInVoice
    @ObservationIgnored private let sleep: (Duration) async -> Void
    @ObservationIgnored private let announce: () async -> Void
    @ObservationIgnored private var detector: LineEndDetector?
    /// The microphone check this session shares with the process (§4.3): its floor sets the line-end detector.
    @ObservationIgnored let check: MicCheck
    @ObservationIgnored private var listening: CheckedContinuation<Void, Never>?
    /// The stand-ins played for the line being taken, held only until the bleed
    /// check has read them, then released (§5 rules 1-2).
    @ObservationIgnored private var runToken = 0
    @ObservationIgnored private var cancelled = false
    @ObservationIgnored private var ended = false
    @ObservationIgnored private var keepOnEnd = false
    @ObservationIgnored private var heldStandIns: [StandInAudio] = []
    @ObservationIgnored private var losses = 0

    /// One microphone a device (§2.13 rule 3): every session of this process, so a second one is refused while
    /// another plays a cue, holds the microphone open, or has a run or its review on screen.
    private static let sessions = NSHashTable<RecordingSession>.weakObjects()

    var holdsMicrophone: Bool { !ended && (isBusy || capturingOwn || check.open || run != nil || phase == .runReview) }

    /// The part whose session holds the microphone, other than `me`: a session of the same store, which is the
    /// device's one store in the app (a test's sessions on their own stores never meet).
    static func holder(of store: ProductionStore, besides me: RecordingSession? = nil) -> PartID? {
        sessions.allObjects.first { $0 !== me && $0.store === store && $0.holdsMicrophone }?.part
    }

    private func heldElsewhere() -> Bool {
        guard let part = Self.holder(of: store, besides: self) else { return false }
        notice = .held(part)
        return true
    }

    init(production: Production, script: PlayScript, part: PartID, store: ProductionStore,
         audio: LiveAudio, voice: StandInVoice, check: MicCheck = .shared,
         sleep: @escaping (Duration) async -> Void = { try? await Task.sleep(for: $0) },
         announce: @escaping () async -> Void = RecordingSession.announceYourLine) {
        self.production = production
        self.script = script
        self.part = part
        self.store = store
        self.audio = audio
        self.voice = voice
        self.sleep = sleep
        self.announce = announce
        self.check = check
        audio.watch { [weak self] loss in self?.microphoneLost(loss) }
        Self.sessions.add(self)
    }

    /// The microphone was taken away (a call, the input or the headphones gone, the app left the front): an open take
    /// ends now and keeps what it heard, a cue stops, a run ends at its review, and nothing starts again by itself
    /// (research 11 E29, E32). With nothing under way there is nothing to say.
    func microphoneLost(_ loss: MicLoss) {
        guard !ended else { return }
        losses += 1
        check.cancel()
        if isBusy || capturingOwn || (run != nil && phase != .runReview) {
            notice = .lost(loss)
            runToken += 1
            cancelled = true
            if case .listening = phase { finishListening() } else { audio.stopPlayback() }
        }
        onLoss?(loss)
    }

    var lines: [ScriptLine] { script.lines(for: part) }

    var isBusy: Bool {
        switch phase {
        case .cue, .listening: true
        default: false
        }
    }

    /// Cues sound only through headphones, read from the route each time (§4.3 rules 7 and 8): a cue that would
    /// reach the open microphone is shown and never played.
    var headphones: Bool { audio.outputRoute() == .headphones }

    /// Opens the engine; the microphone check (`MicCheck`) is the model's, once a session, and takes no room sound
    /// here.
    func begin() {
        guard !started, !heldElsewhere() else { return }
        do {
            if engineOn { audio.stop() }
            try audio.start()
            engineOn = true
        } catch {
            phase = .failed(error.localizedDescription)
            return
        }
        started = true
    }

    /// The check is due when none has been passed this session, and when the input is not the one that was checked
    /// (§4.3 rule 4).
    var checkDue: Bool { check.needed(input: audio.input()?.key) }

    /// Puts the microphone check on the screen when it is due, or at the person's asking with `force`; true when it is
    /// up. Never while a cue plays, a take is open or a run is on screen.
    @discardableResult
    func askMicrophone(force: Bool = false) -> Bool {
        guard started, !ended, !isBusy, !capturingOwn, run == nil, !check.open, force || checkDue else { return false }
        check.begin(audio)
        return true
    }

    /// Plays cue lines (a usable human take where one exists, the device voice live where not) and
    /// says what each was. A stand-in is held in `heldStandIns` only until the bleed check has read it. With
    /// `aloud` false each cue is lit and nothing sounds, and nothing was heard.
    private func playCues(_ cues: [ScriptLine], aloud: Bool = true, live: () -> Bool) async -> [String: String] {
        var heard: [String: String] = [:]
        for cue in cues {
            guard live() else { break }
            guard aloud else {
                phase = .cue(lineID: cue.id, deviceVoice: false)
                continue
            }
            if let take = production.usableTake(for: cue.id) {
                phase = .cue(lineID: cue.id, deviceVoice: false)
                await audio.play(.take(store.takeURL(production, take)))
                heard[cue.id] = take.id
            } else if let line = await voice.render(cue.spokenText, part: cue.part, rate: standInRate), live() {
                phase = .cue(lineID: cue.id, deviceVoice: true)
                heldStandIns.append(line)
                await audio.play(.standIn(line))
                heard[cue.id] = Take.standIn
            }
        }
        return heard
    }

    /// Opens the microphone on a line until it ends (or Stop) and keeps the line window as a new take.
    /// The stand-ins held for the bleed check are released here, win or lose.
    private func listenAndKeep(_ lineID: String, heard: [String: String], part takePart: PartID? = nil,
                               capture takeCapture: Take.Capture? = nil, onto: Take? = nil,
                               keep: ((Production, Take) -> Production)? = nil) async -> Take? {
        let before = losses
        await announce()
        guard !ended, losses == before else { heldStandIns = []; return nil }
        // Advice about the last take ends as the next one opens (§4.7 rule 8).
        if notice?.isFault == true { notice = nil }
        phase = .listening(lineID: lineID)
        levels = []
        listeningSince = .now
        detector = LineEndDetector(sampleRate: TakeAudio.sampleRate, roomToneRMS: check.floor)
        await withCheckedContinuation { (done: CheckedContinuation<Void, Never>) in
            listening = done
            audio.beginCapture { [weak self] chunk in self?.hear(chunk) }
        }
        let capture = audio.endCapture()
        listeningSince = nil
        let window = LineEndDetector.window(onset: detector?.onset, end: detector?.end,
                                            total: capture.samples.count, sampleRate: capture.sampleRate)
        // A dead input is never a take; sound with no onset is kept whole (PLAYS-DESIGN §4.7 rule 2).
        let dead = detector?.onset == nil && LineEndDetector.isDead(capture.samples)
        detector = nil
        let kept = capture.slice(dead ? 0..<0 : window)
        let bleed = heldStandIns.contains {
            BleedCheck.score(signal: kept.samples, reference: $0.samples, sampleRate: kept.sampleRate)
                >= BleedCheck.threshold
        }
        heldStandIns = []
        let closing = keepOnEnd
        keepOnEnd = false
        guard !ended || closing else { return nil }
        guard !kept.samples.isEmpty else {
            if notice == nil { notice = .heardNothing }
            return nil
        }
        do {
            let take = try store.withTakeWrite(production.id) {
                let file = try store.writeTake(kept, production: production, lineID: lineID)
                var take = Take(id: UUID().uuidString, lineID: lineID, part: takePart ?? part, file: file, created: .now,
                                frames: kept.samples.count, sampleRate: kept.sampleRate,
                                capture: takeCapture ?? (headphones ? .direct : .room), heard: heard,
                                loudness: BS1770.integratedLoudness(kept.samples, sampleRate: kept.sampleRate),
                                peak: BS1770.samplePeak(kept.samples), bleed: bleed)
                if let onto {
                    // Another voice laid on the line's take (§2.9 rule 11a): the sum is the take, each voice's file stays.
                    var base = Take(id: take.id, lineID: lineID, part: onto.part, file: take.file, created: take.created,
                                    frames: take.frames, sampleRate: take.sampleRate,
                                    capture: onto.capture == .room ? .room : take.capture,
                                    heard: onto.heard.merging(heard) { $1 }, loudness: nil, peak: 0, bleed: false)
                    base.cue = onto.cue
                    take = try summed(onto.voices + [TakeLayer(file: file, bleed: bleed)], base: base, last: kept.samples)
                }
                let made = take
                if let keep { mutate { $0 = keep($0, made) } } else if let onto { mutate { $0.replace(onto.id, with: made) } } else { mutate { $0.add(made) } }
                if let onto, onto.layers != nil { store.removeTakeFiles(production.id, [onto.file]) }
                lastTakeBleed = bleed
                // A performed cue may be soft on purpose (§4.7 rule 8).
                if take.part != .sound, notice == nil {
                    notice = TakeCheck.takeFault(loudness: take.loudness, clippedRuns: TakeCheck.clippedRuns(kept.samples))
                }
                return take
            }
            return take
        } catch {
            phase = .failed(error.localizedDescription)
            return nil
        }
    }

    // MARK: A crowd is several voices (PLAYS-DESIGN §2.9 rule 11a)

    /// `voices` as one take on `base`: written as a new file, or the one voice left, under `base`'s fields.
    private func summed(_ voices: [TakeLayer], base: Take, last: [Float]? = nil) throws -> Take {
        let arrays = try voices.enumerated().map { i, v in
            if let last, i == voices.count - 1 { return last }
            return try TakeAudio.read(store.takesFolder(production.id).appending(path: v.file)).samples
        }
        let mix = voices.count > 1 ? RecordingSession.sum(arrays) : arrays[0]
        let file = voices.count > 1
            ? try store.writeTake(MicrophoneCapture(samples: mix, sampleRate: base.sampleRate), production: production, lineID: base.lineID)
            : voices[0].file
        var take = Take(id: base.id, lineID: base.lineID, part: base.part, file: file, created: base.created, frames: mix.count,
                        sampleRate: base.sampleRate, capture: base.capture, heard: base.heard,
                        loudness: BS1770.integratedLoudness(mix, sampleRate: base.sampleRate),
                        peak: BS1770.samplePeak(mix), bleed: voices.contains { $0.bleed })
        take.cue = base.cue
        take.layers = voices.count > 1 ? voices : nil
        return take
    }

    /// The voices summed from their starts, scaled down only where the sum's peak passes the -1 dBFS ceiling.
    nonisolated static func sum(_ voices: [[Float]]) -> [Float] {
        var out = [Float](repeating: 0, count: voices.map(\.count).max() ?? 0)
        for voice in voices {
            for (i, x) in voice.enumerated() { out[i] += x }
        }
        let peak = BS1770.samplePeak(out)
        let ceiling = Float(pow(10, MixTimeline.peakCeiling / 20))
        if peak > ceiling { for i in out.indices { out[i] *= ceiling / peak } }
        return out
    }

    /// The line's chosen take when a voice may be laid on it or taken off: a group part's, with the studio at rest.
    private func crowdTake(_ lineID: String) -> Take? {
        guard started, !ended, !isBusy, !capturingOwn, run == nil,
              let take = production.chosenTake(for: lineID), take.part.isGroup else { return nil }
        return take
    }

    /// Add a Voice: the line recorded again, as Record does it, and laid on the chosen take. A cancelled cue or a
    /// silent microphone changes nothing.
    func addVoice(_ lineID: String) async {
        guard let onto = crowdTake(lineID), onto.voices.count < Crowd.maxVoices, !heldElsewhere() else { return }
        heldStandIns = []
        cancelled = false
        notice = nil
        let heard = await playCues(Relay.cueLines(before: lineID, in: script, runUp: false), aloud: headphones, live: { !ended && !cancelled })
        guard !ended else { heldStandIns = []; return }
        guard !cancelled else { heldStandIns = []; phase = .idle; return }
        _ = await listenAndKeep(lineID, heard: heard, onto: onto)
        if !ended, !failed { phase = .idle }
    }

    /// Remove Last Voice: the take as it was before that voice, and the voice's file gone.
    func removeVoice(_ lineID: String) {
        guard let onto = crowdTake(lineID), let layers = onto.layers, layers.count > 1 else { return }
        do {
            try store.withTakeWrite(production.id) {
                let base = Take(id: UUID().uuidString, lineID: onto.lineID, part: onto.part, file: onto.file, created: .now,
                                frames: onto.frames, sampleRate: onto.sampleRate, capture: onto.capture, heard: onto.heard,
                                loudness: nil, peak: 0, bleed: false)
                let take = try summed(Array(layers.dropLast()), base: base)
                mutate { $0.replace(onto.id, with: take) }
                store.removeTakeFiles(production.id, [onto.file, layers[layers.count - 1].file])
            }
        } catch {
            phase = .failed(error.localizedDescription)
        }
    }

    /// Remembers a take the run made, with the take its line had before, for Discard the run.
    private func noteRun(_ lineID: String, _ take: Take, prior: String?) {
        guard var current = run else { return }
        if let at = current.takes.firstIndex(where: { $0.lineID == lineID }) {
            current.takes[at].takes.append(take.id)
        } else {
            current.takes.append(RunNote(lineID: lineID, prior: prior, takes: [take.id]))
        }
        run = current
    }

    private var failed: Bool { if case .failed = phase { true } else { false } }

    /// Step and Line by line: plays the cue, then listens for the line and keeps it as a new take (the
    /// line's chosen one; older takes stay). Step ends on the take's review, Line by line on the line,
    /// ready; Again in a run's review returns to the review.
    func record(_ lineID: String, runUp: Bool = false) async {
        guard started, !isBusy, !ended, !heldElsewhere() else { return }
        let prior = production.chosen[lineID]
        heldStandIns = []
        cancelled = false
        notice = nil
        let heard = await playCues(Relay.cueLines(before: lineID, in: script, runUp: runUp), aloud: headphones, live: { !ended && !cancelled })
        guard !ended else { heldStandIns = []; return }
        guard !cancelled else {
            heldStandIns = []
            phase = run == nil ? .idle : .runReview
            return
        }
        let take = await listenAndKeep(lineID, heard: heard)
        guard !ended, !failed else { return }
        if run != nil {
            if let take { noteRun(lineID, take, prior: prior) }
            phase = .runReview
        } else if take == nil {
            phase = .idle
        } else {
            phase = mode == .step ? .review(lineID: lineID) : .idle
        }
    }

    /// Record in the room (PLAYS-DESIGN §12.10 item 1): the microphone opens on the line now, no cue played, and the
    /// take is kept as the line's chosen one, credited to `part` (the reader's, not the session's) with capture `room`.
    func recordInRoom(_ lineID: String, part: PartID) async -> Take? {
        guard started, !isBusy, !ended else { return nil }
        heldStandIns = []
        cancelled = false
        notice = nil
        let take = await listenAndKeep(lineID, heard: [:], part: part, capture: .room)
        if !failed { phase = .idle }
        return take
    }

    /// A performed cue (B32 §3.1 item 6, round 3: a take like any line): the slot's line is the cue (a speech heard as it
    /// sits in the play; for a printed cue, the line before it), then the microphone, and `keep` puts the take in its
    /// slot, never in a line's chosen takes. The microphone check and the bleed check are a line's.
    @discardableResult
    func recordCue(_ lineID: String, keep: @escaping (Production, Take) -> Production) async -> Take? {
        guard started, !isBusy, !ended, run == nil, !heldElsewhere() else { return nil }
        heldStandIns = []
        cancelled = false
        notice = nil
        let line = script.lines.first { $0.id == lineID }
        let cues = line?.kind == .speech ? [line!] : Relay.cueLines(before: lineID, in: script, runUp: false)
        let heard = await playCues(cues, aloud: headphones, live: { !ended && !cancelled })
        guard !ended else { heldStandIns = []; return nil }
        guard !cancelled else { heldStandIns = []; phase = .idle; return nil }
        let take = await listenAndKeep(lineID, heard: heard, part: .sound, keep: keep)
        if !ended, !failed { phase = .idle }
        return take
    }

    /// Record a sound for Mine (B32 §3.2 item 6): the microphone with nothing playing (so no cue to play), until `endOwnSound` or the board's 30 s limit.
    private(set) var capturingOwn = false
    @ObservationIgnored private var engineOn = false

    func beginOwnSound() -> Bool {
        guard !isBusy, !ended, !capturingOwn, run == nil, !heldElsewhere() else { return false }
        if !engineOn {
            do { try audio.start() } catch { phase = .failed(error.localizedDescription); return false }
            engineOn = true
        }
        capturingOwn = true
        notice = nil
        levels = []
        audio.beginCapture { [weak self] chunk in
            guard let self else { return }
            self.levels.append(min(1, LineEndDetector.rms(chunk) * 12))
            if self.levels.count > 48 { self.levels.removeFirst(self.levels.count - 48) }
        }
        return true
    }

    /// The sound recorded, cut to `maxSeconds`; empty, with the notice, when nothing was heard.
    func endOwnSound(maxSeconds: Double) -> [Float] {
        guard capturingOwn else { return [] }
        capturingOwn = false
        let capture = audio.endCapture()
        let samples = Array(capture.samples.prefix(Int(maxSeconds * capture.sampleRate)))
        guard !LineEndDetector.isDead(samples) else {
            if notice == nil { notice = .heardNothing }
            return []
        }
        return samples
    }

    /// Run through (owner ruling 4): the play runs straight through from the line's cue, other parts in
    /// their human takes or the device voice live, and the microphone opens on each of this part's lines
    /// as it comes; the line-end detector closes it and the play goes on. The run ends after the part's
    /// last line or at Pause, and opens its review.
    func runThrough(from lineID: String) async {
        guard started, !isBusy, !ended, run == nil, !heldElsewhere() else { return }
        notice = nil
        runToken += 1
        let mine = runToken
        run = Run(from: lineID, takes: [])
        let live = { [self] in !ended && mine == runToken }
        var heard: [String: String] = [:]
        heldStandIns = []
        for step in Relay.runPlan(production, script, part: part, from: lineID) {
            guard live() else { break }
            guard let line = script.lines.first(where: { $0.id == step.lineID }) else { continue }
            if step.isMine {
                let prior = production.chosen[line.id]
                let take = await listenAndKeep(line.id, heard: heard)
                guard !ended, !failed else { return }
                if let take { noteRun(line.id, take, prior: prior) }
                heard = [:]
            } else {
                heard.merge(await playCues([line], aloud: headphones, live: live)) { $1 }
            }
        }
        heldStandIns = []
        guard !ended else { return }
        if let run, !run.takes.isEmpty {
            phase = .runReview
        } else {
            run = nil
            phase = .idle
        }
    }

    /// Pause ends a run; a line being recorded is kept as far as it went.
    func pause() {
        guard run != nil, phase != .runReview else { return }
        runToken += 1
        if case .listening = phase { finishListening() } else { audio.stopPlayback() }
    }

    /// Cancel while a cue plays outside a run: the cue stops and nothing is recorded.
    func cancel() {
        guard case .cue = phase, run == nil else { return }
        cancelled = true
        audio.stopPlayback()
    }

    /// Keep N takes: the run's takes stay their lines' chosen ones.
    func keepRun() {
        guard run != nil, phase == .runReview else { return }
        run = nil
        phase = .idle
    }

    /// Discard the run: its takes are deleted and each line goes back to the take it had.
    func discardRun() {
        guard let current = run, phase == .runReview else { return }
        run = nil
        try? store.discardRun(production.id, current.takes)
        production = store.production(production.id) ?? production
        phase = .idle
    }

    /// The takes the run on screen made, in script order, each its line's latest.
    var runTakes: [Take] {
        (run?.takes ?? []).compactMap { $0.takes.last.flatMap { production.take($0) } }
    }

    /// Keep in Step: the take stays the line's chosen one and the next line is ready, its cue not played.
    func dismissReview() {
        if case .review = phase { phase = .idle }
    }

    /// After a playback, back to where it started (a cue or listening phase is never the place to return to).
    private func settle(_ back: Phase) {
        guard !ended else { return }
        switch back {
        case .cue, .listening: phase = .idle
        default: phase = back
        }
    }

    /// The cue alone, heard before recording a line (Line by line's Cue). Writes nothing.
    func playCue(_ lineID: String) async {
        guard started, !isBusy else { return }
        let back = phase
        heldStandIns = []
        cancelled = false
        _ = await playCues(Relay.cueLines(before: lineID, in: script, runUp: false), live: { !ended && !cancelled })
        heldStandIns = []
        settle(back)
    }

    /// A take heard after its cue, as it will sit in the play (Step's With cue, the run's review).
    func playWithCue(_ take: Take) async {
        guard started, !isBusy else { return }
        let back = phase
        heldStandIns = []
        cancelled = false
        _ = await playCues(Relay.cueLines(before: take.lineID, in: script, runUp: false), live: { !ended && !cancelled })
        heldStandIns = []
        guard !ended, !cancelled else { settle(back); return }
        phase = .cue(lineID: take.lineID, deviceVoice: false)
        await audio.play(.take(store.takeURL(production, take)))
        settle(back)
    }

    /// The mode control: refused while the microphone is armed or open, and during a run.
    @discardableResult
    func setMode(_ new: Mode) -> Bool {
        guard !isBusy, run == nil else { return false }
        mode = new
        if case .review = phase { phase = .idle }
        return true
    }

    /// Close while a take is on: the take is kept as far as it went and the review shows, and the caller stays open
    /// this once. False when nothing was being taken.
    func stopForClose() -> Bool {
        if run != nil, phase != .runReview {
            pause()
            return true
        }
        if case .listening = phase {
            finishListening()
            return true
        }
        return false
    }

    /// The one control's second press: stop listening now.
    func stopListening() {
        guard case .listening = phase else { return }
        finishListening()
    }

    /// "Hear it read": the device voice reads the performer's own line once, on
    /// request, as a rehearsal aid (research 08a §5.2). Never kept.
    func hearItRead(_ lineID: String) async {
        guard started, !isBusy, let line = script.lines.first(where: { $0.id == lineID }),
              let audioLine = await voice.render(line.spokenText, part: line.part, rate: standInRate) else { return }
        phase = .cue(lineID: lineID, deviceVoice: true)
        await audio.play(.standIn(audioLine))
        phase = .idle
    }

    func playTake(_ take: Take) async {
        guard started, !isBusy else { return }
        let back = phase
        phase = .cue(lineID: take.lineID, deviceVoice: false)
        await audio.play(.take(store.takeURL(production, take)))
        settle(back)
    }

    func choose(_ take: Take) {
        mutate { $0.choose(take.id) }
    }

    /// Reads the store's record again, after something outside the session changed it (a take deleted).
    func reload() {
        production = store.production(production.id) ?? production
    }

    /// Changes the store's current record, never a stale copy: the cast sheet
    /// may have moved the relay on while this session was open.
    private func mutate(_ change: (inout Production) -> Void) {
        var latest = store.production(production.id) ?? production
        change(&latest)
        store.update(latest)
        // The store settles what it writes (§2.13 rule 2): the part is done with its last take.
        production = store.production(latest.id) ?? latest
        store.takesChanged(latest.id)
    }

    func end() {
        keepOnEnd = listening != nil
        ended = true
        runToken += 1
        check.cancel()
        finishListening()
        audio.stop()
        started = false
        phase = .idle
    }

    private func hear(_ chunk: [Float]) {
        levels.append(min(1, LineEndDetector.rms(chunk) * 12))
        if levels.count > 48 { levels.removeFirst(levels.count - 48) }
        guard listening != nil, var d = detector else { return }
        let event = d.feed(chunk)
        detector = d
        if case .end = event { finishListening() }
    }

    private func finishListening() {
        let done = listening
        listening = nil
        done?.resume()
    }

    /// VoiceOver speaks through the speaker the microphone hears, so it says
    /// "Your line" before listening starts and nothing while it listens (§7).
    static func announceYourLine() async {
        #if os(iOS)
        let running = UIAccessibility.isVoiceOverRunning
        #else
        let running = NSWorkspace.shared.isVoiceOverEnabled
        #endif
        guard running else { return }
        AccessibilityNotification.Announcement("Your line").post()
        try? await Task.sleep(for: .seconds(1.2))
    }
}
#endif
