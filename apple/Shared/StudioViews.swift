#if os(iOS) || os(macOS)
import AVFoundation
import SwiftUI
#if os(iOS)
import GameController
#endif

// The studio inside the reader (PLAYS-DESIGN §2.9 binding; iOS-DESIGN §4.15 "The studio", macOS-DESIGN §4.7; Decision
// 076 S3). One model, three homes: a dock under the page on a phone (the take list, the cast and the rest in a sheet),
// a trailing pane once the reader holds 860 pt (iPad, the open iPhone Duo), and the reader window's inspector on a Mac.
// The engine and the take model are the recorder's (`RecordingSession`, `Production`); `StudioController` moves the
// current line. Red is the record control's and the microphone's only (Decision 064).

/// The record red, named once for the reader's page (the outline while a cue plays and the microphone is open).
enum StudioPalette {
    static let record = Color.brandRecord
    static let onRecord = Color.brandOnRecord
}

// MARK: - The model

@Observable
final class StudioModel {
    enum Gate: Equatable { case ready, microphoneDenied }

    let target: StudioTarget
    let part: PartID
    let script: PlayScript
    let session: RecordingSession
    let studio: StudioController
    let listen: LiveListenThrough
    var gate: Gate = .ready
    /// The phone's sheet: takes, cast, listen from here, delete unused.
    var sheet = false
    /// The Mac inspector (⌥⌘I).
    var inspector = true
    var refusal: String?
    var confirmingUnused = false
    /// Set by Done: the studio closes to the cast sheet.
    var finished = false
    @ObservationIgnored private var doorTaken = false
    @ObservationIgnored private var ended = false
    @ObservationIgnored private let audio: LiveAudio
    @ObservationIgnored let store: ProductionStore
    @ObservationIgnored let stubbed: Bool
    /// The Sound part's slots and board (B32 §3), when this studio records Sound.
    private(set) var sound: SoundStudio?
    @ObservationIgnored let ownSounds: OwnSoundStore
    @ObservationIgnored let soundPack: SoundPackStore

    init?(target: StudioTarget, plays: PlaysLibrary, line: String?) {
        guard let production = plays.store.production(target.production), let script = plays.castScript(for: production) else {
            return nil
        }
        self.target = target
        part = target.partID
        self.script = script
        store = plays.store
        ownSounds = plays.ownSounds
        soundPack = plays.soundPack
        let door = StudioDoor.current
        stubbed = door.stub
        audio = door.stub ? StubLiveAudio(speaking: door.phase == "speak") : EngineLiveAudio()
        let voice: StandInVoice = door.stub ? SilentStandIn() : KokoroStandInVoice.app(cast: .production(production.id, script: script))
        session = RecordingSession(production: production, script: script, part: target.partID, store: plays.store,
                                   audio: audio, voice: voice)
        session.setMode(plays.store.share(production.id)?.seat != nil ? .step : .remembered())
        studio = StudioController(session: session, store: plays.store, line: line)
        listen = .system(cast: .production(production.id, script: script))
        ProductionPresence.appear(production.id)
        if target.partID == .sound { sound = SoundStudio(model: self, own: plays.ownSounds, pack: plays.soundPack) }
    }

    var shared: Bool { store.share(target.production) != nil }

    var hue: Color { Color.genre(script.partHue(part)) ?? Color.brandText }

    var started: Bool { session.started && !isChecking }

    /// The microphone check has the dock (§4.3).
    var isChecking: Bool { session.check.open }

    var isListening: Bool { if case .listening = session.phase { true } else { false } }

    var isCue: Bool { if case .cue = session.phase { true } else { false } }

    var inReview: Bool {
        if case .review = session.phase { return true }
        return session.phase == .runReview
    }

    /// The microphone is asked for here, at Start Recording, never at launch; then the check takes the dock, once a
    /// session (§4.3).
    func begin(player: AudioPlayer) async {
        if !stubbed {
            guard await AVAudioApplication.requestRecordPermission() else {
                gate = .microphoneDenied
                return
            }
        }
        gate = .ready
        player.pause()
        session.begin()
        recheck()
    }

    /// The check, when it is due (no check yet, or another input): true when it has the dock now, and the press
    /// that asked goes no further (§4.3 rule 4).
    @discardableResult
    func recheck(force: Bool = false) -> Bool {
        guard !stubbed else { return false }
        return session.askMicrophone(force: force)
    }

    /// The check's way on: the floor is taken and the dock comes back.
    func startRecording() { session.check.finish() }

    /// Back from Settings with the microphone allowed: Start Recording stands alone again (research 11 E3).
    func microphoneMayBeAllowed() {
        guard gate == .microphoneDenied, MicrophoneAccess.granted else { return }
        gate = .ready
    }

    /// A seat records in Step and is never offered the mode (PLAYS-DESIGN §2.16 rule 4).
    var isSeat: Bool { store.share(target.production)?.seat != nil }

    func setMode(_ mode: RecordingSession.Mode) {
        if session.setMode(mode) { mode.remember() }
    }

    func primary() {
        guard !recheck() else { return }
        quiet()
        Task { await studio.primary() }
    }

    func again(_ line: String? = nil) {
        guard !recheck() else { return }
        quiet()
        if session.phase == .runReview, line == nil, let last = session.runTakes.last {
            Task { await studio.again(last.lineID) }
        } else {
            Task { await studio.again(line) }
        }
    }

    func keep() { studio.keep() }

    /// Recording and listening never overlap: a record press stops the listen-through first.
    private func quiet() { if listen.isRunning { listen.stop() } }

    /// Listen Through From Here: the play from the current line, takes from their files and the rest in the cast's
    /// device voices, live and never stored (§2.6, §5); the reader follows.
    func listenFromHere() {
        if listen.isRunning { listen.stop(); return }
        let production = session.production
        let at = (sound?.current).flatMap { c in script.lines.firstIndex { $0.id == c.line } }
            ?? script.lines.firstIndex { $0.id == studio.current } ?? 0
        let ids = Set(script.lines[at...].map(\.id))
        let whole = Relay.listenPlan(production, script, reads: listen.reads)
        let plan = whole.filter { ids.contains($0.lineID) }
        let store = store
        // The Sound part's cues play at their lines, ducked under each voice (B32 §4.4).
        let cues = SoundMix.hasSound(production.sound) ? (sound?.cues(for: plan) ?? soundCues(plan)) : nil
        Task { await listen.run(plan, takeURL: { store.takeURL(production, $0) }, cues: cues) }
    }

    private func soundCues(_ plan: [ListenEntry]) -> ListenCues {
        let sources = SoundSources(own: ownSounds, pack: soundPack)
        let p = session.production, store = store
        return ListenCues(entries: SoundBoard.listenCues(script, p, plan: plan, isMusic: sources.isMusic), url: { src in
            if case let .take(id) = src { return p.take(id).map { store.takeURL(p, $0) } }
            return sources.url(src)
        }, player: SystemCuePlayer())
    }

    var missing: Int { Relay.missingLines(part, in: session.production, script: script).count }

    /// Every line of my part has a usable take (§2.13 rule 5): the part is done by itself and the dock offers Done.
    var whole: Bool { !studio.mine.isEmpty && missing == 0 }

    /// Done closes the studio to the cast sheet and changes no state.
    func done() {
        end()
        finished = true
    }

    /// Signed out, a production with no take while another on this device holds one is a second production: the gate
    /// asks for an account in place of Start Recording (PLAYS-DESIGN §2.3 rule 3; the reader's own Record lands here).
    func needsAccount(signedIn: Bool) -> Bool {
        guard !stubbed else { return false }
        let empty = !(store.production(target.production)?.hasTake ?? false)
        return StudioCore.needsAccount(productions: store.productions, signedIn: signedIn, makingNew: empty,
                                   isShared: { store.share($0) != nil })
    }

    /// Leaving the reader ends the session and closes the microphone, as leaving the recorder did. A local, unshared
    /// production left with no take is deleted (rule 3a) once its take writes have settled, and never while
    /// its cast sheet is on screen.
    func end() {
        listen.stop()
        session.end()
        guard !ended else { return }
        ended = true
        let store = store, id = target.production
        ProductionPresence.disappear(id)
        if let held = store.production(id), StudioCore.holdsAName(held) { return }
        Task { await store.removeWhenSettled(id, isHeld: { ProductionPresence.shows(id) }) }
    }

    /// APP_STUDIO_PHASE with the stub engine only (DEBUG): idle starts the studio, listening opens a take on the current
    /// line (Line by line), takes opens the sheet. The stub never opens the microphone, so nothing is recorded.
    func openDoor(player: AudioPlayer) async {
        guard stubbed, !doorTaken, let phase = StudioDoor.current.phase else { return }
        doorTaken = true
        await begin(player: player)
        switch phase {
        case "listening":
            setMode(.lines)
            primary()
        case "takes":
            sheet = true
        default: break
        }
    }

    /// The take list for a line: it becomes current; on a phone the sheet opens on it.
    func openTakes(_ line: String) {
        studio.select(line)
        sheet = true
    }
}

/// Where the studio records: the production and the part (PLAYS-DESIGN §2.9 rule 1's one seam).
enum StudioOpen {
    /// The reader's Record (§2.13 rule 4): continue this device's newest production of the play, else a new one.
    static func resolve(_ plays: PlaysLibrary, script: PlayScript, part: PartID) -> StudioTarget? {
        let store = plays.store
        switch StudioCore.productionFor(store.productions, isShared: { store.share($0) != nil }, script: script, part: part) {
        case let .resume(id):
            return StudioTarget(production: id, part: part.rawValue)
        case let .take(id):
            guard let p = store.production(id), let cast = plays.castScript(for: p),
                  let taken = try? Relay.take(part, performer: nil, in: p, script: cast) else { return nil }
            store.update(taken)
            return StudioTarget(production: id, part: part.rawValue)
        case .make:
            guard let made = try? store.create(script),
                  let taken = try? Relay.take(part, performer: nil, in: made, script: script) else { return nil }
            store.update(taken)
            return StudioTarget(production: made.id, part: part.rawValue)
        }
    }

    /// The cast sheet's doors (Take Part, Record, Record Again): a part held or done here, or a line being replaced,
    /// opens the studio; in a shared production only the person's own part does (another's keeps its read-along).
    static func target(for part: PartID, production id: String, replacing: String?, plays: PlaysLibrary,
                       shared: SharedPlays) -> StudioTarget? {
        guard let production = plays.store.production(id) else { return nil }
        guard [.recording, .done].contains(production.state(of: part).status) || replacing != nil else { return nil }
        if plays.store.share(id) != nil {
            guard let rec = shared.record(for: production, in: plays.store), PlaysShare.isMine(rec, part, shared.userID) else {
                return nil
            }
        }
        return StudioTarget(production: id, part: part.rawValue)
    }

    /// Record opens at the part's first line with no take, here or on the Worker, so a person who takes a part over never
    /// records a kept line again (walk WT-04).
    static func firstOpen(_ part: PartID, production id: String, script: PlayScript, plays: PlaysLibrary, shared: SharedPlays) -> String? {
        guard let production = plays.store.production(id) else { return nil }
        let chosen = shared.record(for: production, in: plays.store)?.chosen ?? [:]
        return Relay.firstOpenLine(part, in: production, script: script, chosen: chosen)
    }

    /// Opens the reader with the studio: a full-screen cover on iPhone and iPad, its own window on a Mac.
    static func open(_ target: StudioTarget, scriptID: String, line: String?, app: AppStore, openWindow: OpenWindowAction) {
        #if os(macOS)
        if target.isDrama || target.isAlong {
            openWindow(id: StudioWindow_macOS.id, value: StudioWindowValue(target: target, line: line))
        } else {
            app.studioRequest = StudioRequest(target: target, line: line)
            openWindow(id: ProductionWindow_macOS.id, value: target.production)
        }
        #else
        app.reading = ReaderTarget(scriptID: scriptID, line: line, studio: target)
        #endif
    }
}

/// DEBUG doors for frames without a microphone (never in a Release build): APP_STUDIO_STUB=1 records nothing and
/// plays nothing (a stub engine that never opens the microphone); APP_STUDIO_PHASE=listening starts a take on the
/// current line so the recording state can be seen, `takes` opens the take list; with the stub, `speak` makes each take
/// a synthetic tone, so a frame can show a production with a take and no microphone.
struct StudioDoor {
    var stub = false
    var phase: String?

    static let current: StudioDoor = {
        #if DEBUG
        let env = ProcessInfo.processInfo.environment
        return StudioDoor(stub: env["APP_STUDIO_STUB"] == "1", phase: env["APP_STUDIO_PHASE"])
        #else
        return StudioDoor()
        #endif
    }()
}

/// Opens no microphone and plays nothing: every take comes back empty, so nothing is written. With `speaking`
/// (a read room's DEBUG doors, T7b) every capture "speaks" a quiet synthetic tone for 1.5 s and then falls
/// silent, so the line-end detector ends the take and the take is a real one to send; the tone is never played.
final class StubLiveAudio: LiveAudio {
    private let speaking: Bool
    nonisolated(unsafe) private var captures = 0
    nonisolated(unsafe) private var heard: [Float] = []
    nonisolated(unsafe) private var task: Task<Void, Never>?

    init(speaking: Bool = false) { self.speaking = speaking }

    func outputRoute() -> AudioRoute { .headphones }
    func start() throws {}
    func play(_ cue: CueAudio) async {}
    func beginCapture(_ onChunk: @escaping @MainActor @Sendable ([Float]) -> Void) {
        captures += 1
        heard = []
        task?.cancel()
        guard speaking else { return }
        task = Task { @MainActor [weak self] in
            for n in 0..<150 {
                if Task.isCancelled { return }
                let loud = n >= 10 && n < 85
                let chunk = (0..<960).map { i -> Float in loud ? 0.12 * sin(2 * Float.pi * 160 * Float(n * 960 + i) / 48_000) : 0 }
                self?.heard += chunk
                onChunk(chunk)
                try? await Task.sleep(for: .milliseconds(20))
            }
        }
    }
    func endCapture() -> MicrophoneCapture {
        task?.cancel()
        return MicrophoneCapture(samples: speaking ? heard : [], sampleRate: TakeAudio.sampleRate)
    }
    func stop() { task?.cancel() }
}

final class SilentStandIn: StandInVoice {
    func render(_ text: String, part: PartID, rate: Float) async -> StandInAudio? { nil }
}

// MARK: - The dock (compact)

/// Under the page on a phone, the closed Duo and a narrow window (§2.9 rule 6): the mode, one status row, the transport.
struct StudioDock: View {
    let model: StudioModel
    var ground = Color.brandSurface

    var body: some View {
        VStack(spacing: Spacing.s2) {
            StudioControls(model: model, compact: true)
        }
        .padding(.horizontal, Spacing.s4)
        .padding(.top, Spacing.s2)
        .frame(maxWidth: .infinity)
        .background(ground)
        .accessibilityIdentifier("studio-dock")
    }
}

/// The mode, the status row and the transport, or before the first take the gate. One view for the dock and the pane.
struct StudioControls: View {
    let model: StudioModel
    var compact: Bool
    @Environment(AccountStore.self) private var account
    @Environment(AudioPlayer.self) private var player
    @Environment(CatalogStore.self) private var catalog

    var body: some View {
        if let sound = model.sound {
            SoundControls(model: model, sound: sound, compact: compact)
        } else {
            lineControls
        }
    }

    private var lineControls: some View {
        Group {
            if model.started {
                if !model.isSeat {
                    Picker("Mode", selection: Binding(get: { model.session.mode }, set: { model.setMode($0) })) {
                        ForEach(RecordingSession.Mode.allCases) { Text($0.title).tag($0) }
                    }
                    .pickerStyle(.segmented)
                    .labelsHidden()
                    .disabled(model.studio.locked)
                    .accessibilityIdentifier("studio-mode")
                }
                StudioStatus(model: model, compact: compact)
                StudioVoices(model: model)
                StudioTransport(model: model)
            } else {
                StudioGate(model: model)
            }
        }
        #if os(iOS)
        .sensoryFeedback(Haptic.selection.feedback, trigger: model.session.listeningSince != nil)
        .sensoryFeedback(trigger: model.whole) { _, whole in whole ? Haptic.success.feedback : nil }
        #endif
        .onChange(of: model.whole) { _, whole in
            if whole { AccessibilityNotification.Announcement("\(model.part.title) recorded").post() }
        }
        .task { await model.openDoor(player: player) }
    }
}

/// A crowd is several voices (PLAYS-DESIGN §2.9 rule 11a): under the status row on a group part's recorded line.
private struct StudioVoices: View {
    let model: StudioModel

    private var atRest: Bool {
        switch model.session.phase {
        case .idle, .review: model.session.run == nil
        default: false
        }
    }

    var body: some View {
        if atRest, let line = model.studio.current, let take = model.session.production.chosenTake(for: line), take.part.isGroup {
            let n = take.voices.count
            HStack(spacing: Spacing.s2) {
                if n > 1 { Text(verbatim: "\(n) voices").font(TypeRamp.tabular).foregroundStyle(Color.brandTextMuted) }
                Spacer(minLength: 0)
                if n < Crowd.maxVoices {
                    Button { Task { await model.session.addVoice(line) } } label: { Text("Add a Voice") }
                        .buttonStyle(.play(.way))
                        .fixedSize()
                        .accessibilityIdentifier("studio-add-voice")
                }
                if n > 1 {
                    Button { model.session.removeVoice(line) } label: { Text("Remove Last Voice") }
                        .buttonStyle(.play(.way))
                        .fixedSize()
                        .accessibilityIdentifier("studio-remove-voice")
                }
            }
        }
    }
}

/// Before the first take: the account a second production needs, Start Recording, and the microphone check.
struct StudioGate: View {
    let model: StudioModel
    @Environment(AccountStore.self) private var account
    @Environment(AudioPlayer.self) private var player

    var body: some View {
        VStack(spacing: Spacing.s2) {
            if model.isChecking {
                MicCheckView(check: model.session.check, headphones: model.sound == nil ? model.session.headphones : nil,
                             start: model.startRecording)
            } else if model.needsAccount(signedIn: account.status != .signedOut) {
                SecondDramaRefusal()
            } else {
                switch model.gate {
                case .ready where model.sound == nil:
                    start
                case .microphoneDenied:
                    // The record control stays after a refusal, with the one sentence and the way to Settings (E3).
                    if model.sound == nil { start }
                    Text("Ear Drama needs the microphone to record your part.").foregroundStyle(Color.semanticError)
                    OpenSettingsButton()
                case .ready:
                    EmptyView()
                }
            }
            if case let .failed(message) = model.session.phase {
                Label(message, systemImage: "exclamationmark.triangle").font(TypeRamp.caption).foregroundStyle(Color.semanticError)
            } else if case let .held(part) = model.session.notice {
                Label(TakeNotice.held(part).text, systemImage: "exclamationmark.triangle")
                    .font(TypeRamp.caption).foregroundStyle(Color.semanticError)
                    .accessibilityIdentifier("studio-notice")
            }
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .padding(.vertical, Spacing.s2)
        .accessibilityIdentifier("studio-gate")
        .onReturnToApp { model.microphoneMayBeAllowed() }
    }

    private var start: some View {
        Button {
            Task { await model.begin(player: player) }
        } label: {
            // 343 and the style's 16 a side: the row's own edges, at most 375 wide (iOS-DESIGN §3.6d).
            Label("Start Recording", systemImage: "mic").frame(maxWidth: 375 - 2 * Spacing.s4)
        }
        .buttonStyle(.play(.record))
        .accessibilityIdentifier("studio-start")
    }
}

/// The microphone permission as it stands now, read without asking.
enum MicrophoneAccess {
    static var granted: Bool { AVAudioApplication.shared.recordPermission == .granted }
}

private struct OnReturnToApp: ViewModifier {
    let act: () -> Void
    #if os(iOS)
    @Environment(\.scenePhase) private var scenePhase
    #endif

    func body(content: Content) -> some View {
        #if os(iOS)
        content.onChange(of: scenePhase) { _, phase in if phase == .active { act() } }
        #else
        content.onReceive(NotificationCenter.default.publisher(for: NSApplication.didBecomeActiveNotification)) { _ in act() }
        #endif
    }
}

extension View {
    /// Runs when the person comes back to the app (from Settings, say).
    func onReturnToApp(_ act: @escaping () -> Void) -> some View {
        modifier(OnReturnToApp(act: act))
    }
}

struct OpenSettingsButton: View {
    @Environment(\.openURL) private var openURL

    var body: some View {
        Button("Open Settings") {
            #if os(iOS)
            if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) }
            #else
            if let url = URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone") { openURL(url) }
            #endif
        }
        .buttonStyle(.play(.way))
    }
}

/// One row: the line's place and its takes; the speaker during a cue; "Recording 0:03" and the meter while listening.
private struct StudioStatus: View {
    let model: StudioModel
    var compact: Bool

    /// What my current line's distance cue asks (PLAYS-DESIGN §2.9 rule 6a), in ink.
    @ViewBuilder private var act: some View {
        if let line = model.script.lines.first(where: { $0.id == model.studio.current }), let words = ScriptReading.lineAct(line) {
            Text(verbatim: words).font(TypeRamp.bodyStrong).foregroundStyle(Color.brandText)
                .fixedSize(horizontal: false, vertical: true).accessibilityIdentifier("studio-act")
        }
    }

    /// The act keeps its own line: beside the meter, a notice or Again it was squeezed out of a phone's row.
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            row
            act
        }
        .frame(maxWidth: .infinity, minHeight: 32, alignment: .leading)
    }

    private var row: some View {
        let session = model.session
        return Group {
            switch session.phase {
            case .listening:
                HStack(spacing: Spacing.s3) {
                    Circle().fill(StudioPalette.record).frame(width: 10, height: 10)
                    if let since = session.listeningSince {
                        TimelineView(.periodic(from: since, by: 1)) { context in
                            let s = max(0, Int(context.date.timeIntervalSince(since)))
                            Text(verbatim: "Recording \(s / 60):\(String(format: "%02d", s % 60))").monospacedDigit()
                        }
                    } else {
                        Text("Recording")
                    }
                    StudioMeter(levels: session.levels)
                }
                .font(TypeRamp.bodyStrong)
                .foregroundStyle(StudioPalette.record)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Recording")
                .accessibilityAddTraits(.updatesFrequently)
            case let .cue(lineID, deviceVoice):
                let line = model.script.lines.first { $0.id == lineID }
                HStack(spacing: Spacing.s2) {
                    Text(verbatim: line?.part.title ?? "")
                        .font(TypeRamp.bodyStrong)
                        .foregroundStyle(line.flatMap { Color.genre(model.script.partHue($0.part)) } ?? Color.brandText)
                    if deviceVoice { Text("Device voice").font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted) }
                    Spacer(minLength: 0)
                }
                .accessibilityElement(children: .combine)
            default:
                let place = model.studio.place
                let state = model.studio.current.map(model.studio.lineState)
                HStack(spacing: Spacing.s2) {
                    if let notice = session.notice {
                        // What ended the last take, until the next press (PLAYS-DESIGN §4.7).
                        Label(notice.text, systemImage: "exclamationmark.triangle")
                            .font(TypeRamp.caption).foregroundStyle(notice.isFault ? Color.brandText : Color.semanticError)
                            .fixedSize(horizontal: false, vertical: true)
                            .accessibilityIdentifier("studio-notice")
                    } else {
                        Text(verbatim: model.whole ? "\(place.of) of \(place.of)" : "Line \(place.at) of \(place.of)")
                            .font(TypeRamp.tabular).foregroundStyle(Color.brandTextMuted)
                            .accessibilityIdentifier("studio-place")
                    }
                    Spacer(minLength: 0)
                    if session.mode == .run, session.run == nil, let state, state.state != .none, let line = model.studio.current {
                        Button { model.again(line) } label: {
                            Label("Again", systemImage: "arrow.counterclockwise")
                        }
                        .buttonStyle(.play(.again))
                        .disabled(session.isBusy)
                        .accessibilityIdentifier("studio-again-line")
                    }
                    if let state {
                        if compact {
                            Button {
                                if let line = model.studio.current { model.openTakes(line) }
                            } label: {
                                Label(StudioCore.takesLabel(state), systemImage: TakeMarkGlyph.symbol(state.state))
                                    .font(TypeRamp.caption.weight(.semibold))
                            }
                            .buttonStyle(.bordered)
                            .tint(state.state == .flagged ? Color.semanticWarning : model.hue)
                            .accessibilityLabel(StudioCore.spoken(state))
                            .accessibilityIdentifier("studio-takes")
                        } else {
                            Label(StudioCore.takesLabel(state), systemImage: TakeMarkGlyph.symbol(state.state))
                                .font(TypeRamp.caption.weight(.semibold))
                                .foregroundStyle(state.state == .flagged ? Color.semanticWarning : model.hue)
                                .accessibilityElement(children: .ignore)
                                .accessibilityLabel(StudioCore.spoken(state))
                                .accessibilityIdentifier("studio-takes")
                        }
                    }
                }
            }
        }
        .frame(maxWidth: .infinity, minHeight: 32, alignment: .leading)
    }
}

/// The take-state glyphs (§2.9 rule 3): an empty ring, a filled ring with the count, the warning.
enum TakeMarkGlyph {
    static func symbol(_ kind: StudioCore.LineState.Kind) -> String {
        switch kind {
        case .none: "circle"
        case .chosen: "circle.fill"
        case .flagged: "exclamationmark.triangle.fill"
        }
    }
}

private struct StudioMeter: View {
    let levels: [Float]

    var body: some View {
        let shown = Array(levels.suffix(24))
        HStack(spacing: 2) {
            ForEach(0..<24, id: \.self) { i in
                let slot = i - (24 - shown.count)
                Capsule()
                    .fill(StudioPalette.record)
                    .frame(width: 3, height: slot >= 0 ? max(3, 22 * CGFloat(shown[slot])) : 3)
            }
        }
        .frame(height: 24)
        .accessibilityHidden(true)
    }
}

/// Previous, the one round control, Next; Step's review Again, With Cue, Keep; a run's review Discard or Keep N.
struct StudioTransport: View {
    let model: StudioModel
    @State private var discarding = false

    private func reviewRow(_ id: String, icons: Bool) -> some View {
        let session = model.session
        return HStack(spacing: Spacing.s2) {
            Button { model.again(id) } label: {
                ReviewLabel(title: "Again", symbol: "arrow.counterclockwise", icons: icons)
            }
            .buttonStyle(.play(.again))
            .accessibilityIdentifier("studio-again")
            Button {
                if let take = session.production.chosenTake(for: id) { Task { await session.playWithCue(take) } }
            } label: {
                ReviewLabel(title: "With Cue", symbol: "play.fill", icons: icons)
            }
            .buttonStyle(.play(.way))
            Button { model.keep() } label: {
                ReviewLabel(title: "Keep", symbol: "checkmark", icons: icons)
            }
            .buttonStyle(.play(.ink))
            .accessibilityIdentifier("studio-keep")
        }
    }

    var body: some View {
        let session = model.session
        Group {
            if case let .review(id) = session.phase {
                // Icons while the three fit at their own width; words alone in a narrow column (a phone's landscape dock).
                ViewThatFits(in: .horizontal) {
                    reviewRow(id, icons: true)
                    reviewRow(id, icons: false)
                }
            } else if session.phase == .runReview {
                let n = session.runTakes.count
                HStack(spacing: Spacing.s2) {
                    Button { discarding = true } label: { Text("Discard the Run").frame(maxWidth: .infinity) }
                        .buttonStyle(.play(.way))
                        .confirmationDialog(n == 1 ? "Discard 1 take?" : "Discard \(n) takes?", isPresented: $discarding,
                                            titleVisibility: .visible) {
                            Button("Discard the Run", role: .destructive) { session.discardRun() }
                        }
                    Button { model.keep() } label: {
                        Label(n == 1 ? "Keep 1 Take" : "Keep \(n) Takes", systemImage: "checkmark").frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.play(.ink))
                    .accessibilityIdentifier("studio-keep")
                }
            } else {
                let hearing = model.listen.isRunning
                let whole = model.whole && !model.isListening && !model.isCue && session.run == nil && !hearing
                HStack {
                    if whole {
                        // §2.13 rule 5: the primary control once my last line has its take. It changes no state.
                        Button("Done") { model.done() }
                            .buttonStyle(.play(.ink))
                            .fixedSize()
                            .accessibilityIdentifier("studio-done")
                    } else {
                        Color.clear.frame(width: 44, height: 44).accessibilityHidden(true)
                    }
                    Button { move(-1) } label: {
                        Label("Previous Line", systemImage: "backward.end").labelStyle(.iconOnly).frame(width: 44, height: 44)
                    }
                    .disabled(model.studio.locked || model.studio.current == model.studio.mine.first)
                    .accessibilityIdentifier("studio-previous")
                    Spacer()
                    RecordControl(model: model)
                    Spacer()
                    Button { move(1) } label: {
                        Label("Next Line", systemImage: "forward.end").labelStyle(.iconOnly).frame(width: 44, height: 44)
                    }
                    .disabled(model.studio.locked || model.studio.current == model.studio.mine.last)
                    .accessibilityIdentifier("studio-next")
                    Button { model.listenFromHere() } label: {
                        Label(hearing ? "Stop" : "Listen From Here", systemImage: hearing ? "stop.fill" : "play.fill")
                            .labelStyle(.iconOnly)
                            .frame(width: 44, height: 44)
                            .background(Circle().fill(hearing ? Color.brandSurfaceAlt : Color.clear))
                    }
                    .disabled(!hearing && (session.isBusy || session.run != nil))
                    .accessibilityAddTraits(hearing ? .isSelected : [])
                    .accessibilityIdentifier("studio-listen")
                }
                .buttonStyle(.plain)
                .foregroundStyle(Color.brandSecondary)
            }
        }
        .padding(.bottom, Spacing.s2)
    }

    private func move(_ delta: Int) {
        if model.studio.move(delta), let id = model.studio.current { model.studio.onFollow?(id) }
    }
}

/// The round record control, 52 pt: Record (From Here in Run through), Stop while the microphone is open, Cancel in
/// ink while a cue plays, Pause during a run.
private struct RecordControl: View {
    let model: StudioModel
    @ScaledMetric(relativeTo: .title3) private var glyph: CGFloat = 22

    var body: some View {
        let session = model.session
        let (title, symbol, red): (String, String, Bool) = {
            if session.run != nil { return model.isListening ? ("Stop", "stop.fill", true) : ("Pause", "pause.fill", false) }
            if model.isListening { return ("Stop", "stop.fill", true) }
            if model.isCue { return ("Cancel", "xmark", false) }
            return session.mode == .run ? ("From Here", "mic.fill", true) : ("Record", "mic.fill", true)
        }()
        VStack(spacing: 2) {
            Button { model.primary() } label: {
                Image(systemName: symbol)
                    .font(.system(size: min(glyph, 30), weight: .semibold))
                    .foregroundStyle(red ? StudioPalette.onRecord : Color.brandOnPrimary)
                    .frame(width: 52, height: 52)
                    .background(Circle().fill(red ? StudioPalette.record : Color.brandPrimary))
            }
            .buttonStyle(.plain)
            .disabled(session.isBusy && !model.isListening && !model.isCue && session.run == nil)
            .accessibilityLabel(title)
            .accessibilityInputLabels([title])
            .accessibilityIdentifier("studio-record")
            // The control already says this to VoiceOver; read twice it is noise.
            Text(verbatim: title).font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted).lineLimit(1).fixedSize().accessibilityHidden(true)
        }
    }
}

#if os(iOS)
/// APP_PANE_DIAG=1: the studio pane's measured numbers, one line whenever they change.
final class PaneProbe {
    var reader: CGFloat = 0
    var fold = false
    var pane = CGRect.zero
    var safe = EdgeInsets()
    /// The heading, from the part's name to the count.
    var words = CGRect.zero
    var compact = false
    private var last = ""

    func report() {
        guard pane.width > 0, words.width > 0 else { return }
        let n = { (x: CGFloat) in String(Int(x.rounded())) }
        let line = "[pane] reader=\(n(reader)) pane=\(n(pane.width)) class=\(compact ? "compact" : "regular") "
            + "safe=\(n(safe.top)),\(n(safe.leading)),\(n(safe.bottom)),\(n(safe.trailing)) "
            + "wordsLead=\(n(words.minX - pane.minX)) wordsTrail=\(n(pane.maxX - words.maxX)) wordsMid=\(n(words.midY)) fold=\(fold)"
        guard line != last else { return }
        last = line
        print(line)
        fflush(stdout)
    }
}

extension EnvironmentValues {
    @Entry var paneProbe: PaneProbe?
}

/// Measures the pane and hands the probe down to the panel's heading; nothing without the door.
struct PaneDiag: ViewModifier {
    let reader: CGFloat
    let fold: Bool
    @State private var probe = LaunchDoors.current.paneDiag ? PaneProbe() : nil

    func body(content: Content) -> some View {
        if let probe {
            content
                .environment(\.paneProbe, probe)
                .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: {
                    probe.pane = $0; probe.reader = reader; probe.fold = fold; probe.report()
                }
                .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { probe.safe = $0; probe.report() }
                .onChange(of: reader) { probe.reader = reader; probe.report() }
                .onChange(of: fold) { probe.fold = fold; probe.report() }
        } else {
            content
        }
    }
}

/// The heading's words, measured when the probe is on.
private struct ProbeHeading: ViewModifier {
    @Environment(\.paneProbe) private var probe
    @Environment(\.horizontalSizeClass) private var sizeClass

    func body(content: Content) -> some View {
        if let probe {
            content.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: {
                probe.words = $0; probe.compact = sizeClass == .compact; probe.report()
            }
        } else {
            content
        }
    }
}

/// The sheet has a title bar and pushes the voice picker. The pane beside the script has no navigation stack of its own
/// (one beside the reader took the reader's toolbar away with it), so its picker is a sheet.
private struct PanelChrome: ViewModifier {
    let full: Bool
    @Binding var picking: PartID?
    let voices: VoiceCastModel
    let script: PlayScript
    let close: (() -> Void)?

    func body(content: Content) -> some View {
        if full {
            content.sheet(item: $picking) { part in
                NavigationStack {
                    VoicePickerScreen(model: voices, script: script, part: part) { picking = nil }
                        .navigationTitle(part.title)
                        .navigationBarTitleDisplayMode(.inline)
                }
                .presentationDetents([.medium, .large])
                .modifier(SheetGround())
            }
        } else {
            content
                .navigationTitle("Studio")
                .navigationBarTitleDisplayMode(.inline)
                .navigationDestination(item: $picking) { part in VoicePickerScreen(model: voices, script: script, part: part) }
                .toolbar {
                    if let close { ToolbarItem(placement: .confirmationAction) { Button("Done", action: close) } }
                }
        }
    }
}

/// The List under the studio's panel and the sound board. In the sheet it is the system's inset-grouped cards on the
/// page's margins. In the pane it is a plain column on the page's own ground, with no card to cut (PLAYS-DESIGN §2.9
/// rule 7a). Never give an inset-grouped List a zero scroll margin: that margin is also its rows' inset and its corners,
/// so both go, and the words touch the edge of a square box (the owner's Duo, 2026-12-27).
struct PanelList: ViewModifier {
    let full: Bool

    func body(content: Content) -> some View {
        if full {
            content
                .listStyle(.grouped)
                .listSectionSpacing(.compact)
                .contentMargins(.horizontal, 0, for: .scrollContent)
                .scrollContentBackground(.hidden)
        } else {
            content.listStyle(.insetGrouped).pageMargins()
        }
    }
}

/// The studio pane's column (PLAYS-DESIGN §2.9 rule 7a): the page's ground, and every word `PanelRows.column` from both
/// of its edges. The padding also takes the List off the safe area's edge, where it would draw under the Duo's strip.
struct PaneColumn: ViewModifier {
    func body(content: Content) -> some View {
        Group {
            #if compiler(>=6.4)
            if #available(iOS 27.1, *) { content.modifier(PaneHead()) } else { content.contentMargins(.top, Spacing.s4, for: .scrollContent) }
            #else
            content.contentMargins(.top, Spacing.s4, for: .scrollContent)
            #endif
        }
        .padding(.horizontal, PanelRows.column - PanelRows.inset)
        .background(Color.brandBackground)
    }
}

#if compiler(>=6.4)
/// On the open Duo the toolbar stands in the strip, so the bar over the pane is empty and the pane's heading takes it,
/// level with the script's title and scene. With the toolbar across the top (an iPad) its buttons are there, and the heading
/// starts under them. An empty bar still has its scroll edge effect, which blurs whatever stands under it, so the effect
/// goes where the heading takes the bar.
@available(iOS 27.1, *)
private struct PaneHead: ViewModifier {
    @Environment(\.toolbarVerticalEdge) private var strip

    func body(content: Content) -> some View {
        content
            .contentMargins(.top, strip == nil ? Spacing.s4 : Spacing.s6, for: .scrollContent)
            .ignoresSafeArea(.container, edges: strip == nil ? [] : .top)
            .scrollEdgeEffectHidden(strip != nil, for: .top)
    }
}
#endif
#endif

/// The panel's rows in the pane: no fill, and one inset for every word, heading and control. The sheet and the Mac's
/// inspector keep the system's.
struct PanelRows: ViewModifier {
    /// From the pane's edge to its words, the page margin of iOS-DESIGN §3.6a, and the part of it inside a row.
    static let column = Spacing.s6
    static let inset = Spacing.s4
    let full: Bool

    func body(content: Content) -> some View {
        #if os(iOS)
        if full {
            Group {
                if #available(iOS 26.0, *) {
                    content.listRowInsets(.horizontal, Self.inset)
                } else {
                    content.listRowInsets(EdgeInsets(top: Spacing.s2, leading: Self.inset, bottom: Spacing.s2, trailing: Self.inset))
                }
            }
            .listRowBackground(Color.clear)
            .listSectionSeparator(.hidden)
        } else {
            content
        }
        #else
        content
        #endif
    }
}

/// A cast row with a 44 pt voice menu is 52 pt, like the row without one.
private struct CastRowInsets: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 26.0, *) { content.listRowInsets(.vertical, Spacing.s1) } else { content }
    }
}

// MARK: - The panel (the sheet, the pane, the inspector)

/// Takes for the current line, the cast, Listen From Here, Delete Unused Takes, and the keys. `full` (the pane and the inspector) adds the mode, status and transport, since there is no dock there.
struct StudioPanel: View {
    let model: StudioModel
    let voices: VoiceCastModel
    var full = false
    var close: (() -> Void)?
    @Environment(\.openWindow) private var openWindow
    #if os(iOS)
    @State private var picking: PartID?
    #endif

    var body: some View {
        if let sound = model.sound {
            SoundBoardPanel(model: model, sound: sound, full: full, close: close)
        } else {
            linePanel
        }
    }

    private var linePanel: some View {
        let studio = model.studio
        return List {
            Group {
                Section {
                    HStack(alignment: .firstTextBaseline) {
                        // The pane has no title bar (§2.9 rule 7a): this is its heading.
                        Text(verbatim: model.part.title).font(TypeRamp.sectionHeader).foregroundStyle(model.hue)
                            .accessibilityAddTraits(.isHeader)
                        Spacer()
                        Text(verbatim: "\(studio.kept) of \(studio.mine.count) recorded").font(TypeRamp.tabular).foregroundStyle(Color.brandTextMuted)
                    }
                    .accessibilityElement(children: .combine)
                    .accessibilityIdentifier("pane-heading")
                    #if os(iOS)
                    .modifier(ProbeHeading())
                    #endif
                    .listRowSeparator(full ? .hidden : .automatic)
                    if full {
                        VStack(spacing: Spacing.s2) { StudioControls(model: model, compact: false) }
                            .listRowSeparator(.hidden)
                    }
                }
                takesSection
                Section("Cast") {
                    ForEach(model.script.castParts) { part in
                        HStack {
                            Text(verbatim: part.title).font(TypeRamp.body).lineLimit(1)
                            Spacer(minLength: Spacing.s2)
                            if part.id == model.part {
                                Text("You").font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
                            } else {
                                chip(part.id)
                            }
                        }
                        .modifier(CastRowInsets())
                    }
                }
                Section {
                    Button {
                        model.recheck(force: true)
                        close?()
                    } label: {
                        Label("Microphone", systemImage: "mic")
                    }
                    .disabled(model.session.isBusy)
                    .accessibilityIdentifier("studio-microphone")
                    Button {
                        if let id = studio.current { Task { await model.session.hearItRead(id) } }
                    } label: {
                        Label("Hear My Line", systemImage: "ear")
                    }
                    .disabled(model.session.isBusy || model.session.run != nil || studio.current == nil)
                    .accessibilityIdentifier("studio-hear-line")
                    Button {
                        Task { await studio.runUp() }
                    } label: {
                        Label("Run-Up", systemImage: "backward.end")
                    }
                    .disabled(model.session.isBusy || model.session.run != nil || studio.current == nil)
                    .accessibilityIdentifier("studio-run-up")
                    Picker(selection: Binding(get: { Double(model.session.standInRate) },
                                              set: { ReadAlong.saveSpeed($0); model.session.standInRate = Float(ReadAlong.savedSpeed()) })) {
                        ForEach(ReadAlong.speeds, id: \.self) { Text(verbatim: ReadAlong.speedLabel($0)).tag($0) }
                    } label: {
                        Label("Device Voice Speed", systemImage: "speedometer")
                    }
                    .accessibilityIdentifier("studio-voice-speed")
                    Button {
                        model.listenFromHere()
                    } label: {
                        Label(model.listen.isRunning ? "Stop Listening" : "Listen From Here",
                              systemImage: model.listen.isRunning ? "stop.fill" : "play.fill")
                    }
                    .disabled(model.session.isBusy)
                    if !studio.unused.isEmpty {
                        // The confirmation hangs on this button (iOS-DESIGN §3.6c), not on the panel's List.
                        Button("Delete Unused Takes", role: .destructive) { model.confirmingUnused = true }
                            .disabled(studio.locked)
                            .confirmationDialog(unusedTitle, isPresented: Binding(get: { model.confirmingUnused },
                                                                                  set: { model.confirmingUnused = $0 }),
                                                titleVisibility: .visible) {
                                Button("Delete Unused Takes", role: .destructive) { model.studio.deleteUnused() }
                            } message: {
                                Text("The chosen take of each line stays.")
                            }
                    }
                    if let refusal = model.refusal {
                        Text(verbatim: refusal).font(TypeRamp.caption).foregroundStyle(Color.semanticError)
                    }
                }
                if hasKeyboard {
                    Section("Keys") {
                        key("Space", "Record, stop or cancel")
                        key("J  K", "My next or previous line")
                        key("R", "Record again")
                        key("Return", "Keep")
                    }
                    .listRowSeparator(.hidden)
                }
            }
            .modifier(PanelRows(full: full))
        }
        #if os(iOS)
        .modifier(PanelList(full: full))
        .modifier(PanelChrome(full: full, picking: $picking, voices: voices, script: model.script, close: close))
        #else
        .listStyle(.sidebar)
        #endif
        .repaintsOnVoiceChange(voices)
        .accessibilityIdentifier("studio-panel")
    }

    private var unusedTitle: String {
        let n = model.studio.unused.count
        return n == 1 ? "Delete 1 unused take?" : "Delete \(n) unused takes?"
    }

    @ViewBuilder private var takesSection: some View {
        let session = model.session
        if session.phase == .runReview {
            Section("This Run") {
                ForEach(session.runTakes) { take in
                    HStack {
                        Text(verbatim: "Line \(lineNumber(take.lineID))").font(TypeRamp.body)
                        Text(verbatim: String(format: "%.1f s", take.seconds)).font(TypeRamp.tabular).foregroundStyle(Color.brandTextMuted)
                        Spacer()
                        Button { Task { await session.playWithCue(take) } } label: { Label("Play With Cue", systemImage: "play.fill") }
                            .labelStyle(.iconOnly)
                            .disabled(session.isBusy)
                        Button { model.again(take.lineID) } label: { Text("Again") }
                            .buttonStyle(.play(.again))
                            .disabled(session.isBusy)
                    }
                }
            }
        } else if let line = model.studio.current, model.started || !model.studio.takes(line).isEmpty {
            let takes = model.studio.takes(line)
            Section {
                ForEach(Array(takes.enumerated()), id: \.element.id) { n, take in
                    TakeRow(model: model, take: take, number: n + 1, chosen: session.production.chosen[line] == take.id)
                }
                if model.started {
                    Button { model.again(line) } label: { Label(takes.isEmpty ? "Record" : "Record Again", systemImage: "mic") }
                        .disabled(session.isBusy || session.run != nil)
                }
            } header: {
                Text(verbatim: "Takes \u{00B7} Line \(lineNumber(line))")
            }
        }
    }

    private func lineNumber(_ id: String) -> Int { (model.studio.mine.firstIndex(of: id) ?? 0) + 1 }

    @ViewBuilder private func chip(_ part: PartID) -> some View {
        #if os(iOS)
        VoiceChip(model: voices, part: part, brief: true) { picking = part }
        #else
        VoiceChip(model: voices, script: model.script, part: part, brief: true)
        #endif
    }

    private var hasKeyboard: Bool {
        #if os(macOS)
        true
        #else
        GCKeyboard.coalesced != nil
        #endif
    }

    private func key(_ key: String, _ action: String) -> some View {
        HStack {
            Text(verbatim: key).font(TypeRamp.caption.weight(.semibold).monospaced())
                .padding(.horizontal, 6).padding(.vertical, 2)
                .background(Color.brandSurfaceAlt, in: RoundedRectangle(cornerRadius: 4))
            Text(verbatim: action).font(TypeRamp.caption)
        }
    }
}

/// One take: choose it (a radio), "Take 2" over its length, Play, With Cue, and Delete on an unchosen take only.
private struct TakeRow: View {
    let model: StudioModel
    let take: Take
    let number: Int
    let chosen: Bool
    @Environment(PlaysLibrary.self) private var plays
    @State private var deleting = false

    var body: some View {
        let session = model.session
        HStack(spacing: Spacing.s3) {
            Button { model.studio.choose(take) } label: {
                Image(systemName: chosen ? "largecircle.fill.circle" : "circle")
                    .font(.title3)
                    .foregroundStyle(chosen ? model.hue : Color.brandTextMuted)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Choose take \(number)")
            .accessibilityAddTraits(chosen ? .isSelected : [])
            VStack(alignment: .leading, spacing: 0) {
                Text(verbatim: "Take \(number)").font(TypeRamp.bodyStrong)
                HStack(spacing: Spacing.s1) {
                    Text(verbatim: String(format: "%.1f s", take.seconds)).font(TypeRamp.tabular)
                    if take.layers != nil { Text(verbatim: "\(take.voices.count) voices") }
                    if take.bleed {
                        Label("Re-take", systemImage: "exclamationmark.triangle.fill").foregroundStyle(Color.semanticWarning)
                    }
                    // An own script's line was corrected after this take was made (PLAYS-DESIGN §13 item 4).
                    if OwnBuild.wordsChanged(model.script, take) {
                        Label(OwnText.wordsChanged, systemImage: "pencil").foregroundStyle(Color.semanticWarning)
                    }
                }
                .font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
                if model.isSeat, chosen {
                    let sent = plays.relay.state(model.target.production, take.id)
                    Text(verbatim: RelayCore.wording(sent.0, name: sent.name, fallback: "your teacher"))
                        .font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
                }
            }
            Spacer(minLength: 0)
            Button { Task { await session.playTake(take) } } label: { Label("Play", systemImage: "play.fill") }
                .labelStyle(.iconOnly)
                .disabled(!model.started || session.isBusy)
            Button { Task { await session.playWithCue(take) } } label: { Text("With Cue") }
                .disabled(!model.started || session.isBusy)
            if !chosen {
                Button(role: .destructive) { deleting = true } label: { Label("Delete", systemImage: "trash") }
                    .labelStyle(.iconOnly)
                    .disabled(session.isBusy)
                    .accessibilityIdentifier("take-delete")
            }
        }
        .buttonStyle(.borderless)
        .confirmationDialog("Delete Take \(number)?", isPresented: $deleting, titleVisibility: .visible) {
            Button("Delete", role: .destructive) { model.studio.deleteTake(take) }
        }
        .contextMenu {
            Button("Choose") { model.studio.choose(take) }
            if !chosen { Button("Delete", role: .destructive) { deleting = true } }
        }
        #if os(iOS)
        .swipeActions {
            if !chosen { Button("Delete", role: .destructive) { deleting = true } }
        }
        #endif
    }
}

// MARK: - The Mac window and menu

#if os(macOS)
/// A studio window's value: the production, the part, and a line to open at.
struct StudioWindowValue: Codable, Hashable, Sendable {
    let target: StudioTarget
    var line: String?
}

/// The reader window with the studio as its inspector (macOS-DESIGN §4.7).
struct StudioWindow_macOS: View {
    static let id = "studio"
    let value: StudioWindowValue
    @Environment(PlaysLibrary.self) private var plays

    var body: some View {
        Group {
            if let scriptID = value.target.dramaScriptID {
                ScriptReaderView(scriptID: scriptID, startLine: value.line, studio: value.target)
            } else if let production = plays.store.production(value.target.production) {
                ScriptReaderView(scriptID: production.scriptID, startLine: value.line, studio: value.target)
            } else {
                EmptyState("Ear drama not found", systemImage: "questionmark.square.dashed")
            }
        }
        .frame(minWidth: 720, minHeight: 520)
    }
}
#endif

extension FocusedValues {
    @Entry var studio: StudioModel?
}

extension EnvironmentValues {
    /// Set by a window that hosts the reader beside its own panes: a finished part returns to that window's lines, and the
    /// reader does not close the window (macOS-DESIGN §4.7).
    @Entry var studioFinished: StudioFinished? = nil
}

/// The window's way back from a finished part. A value, not a bare closure, so the environment does not treat it as
/// changed on every update.
struct StudioFinished: Equatable {
    let id: String
    let action: @MainActor () -> Void
    static func == (a: StudioFinished, b: StudioFinished) -> Bool { a.id == b.id }
}

/// Whether the open Duo is partly folded (an active `.division` region, iOS 27.1); false everywhere else.
struct FoldWatch: ViewModifier {
    @Binding var active: Bool

    func body(content: Content) -> some View {
        #if os(iOS) && compiler(>=6.4)
        content.background {
            GeometryReader { proxy in
                if #available(iOS 27.1, *) {
                    Color.clear.onChange(of: proxy.reservedRegions(kind: .division).contains(where: \.isActive), initial: true) {
                        _, now in active = now
                    }
                }
            }
        }
        #else
        content
        #endif
    }
}

/// Keeps the studio's controls off the open Duo's fold (`reservedRegions(kind: .division)`, iOS 27.1): the view is
/// padded by each active division's margins. Elsewhere, and before iOS 27.1, a no-op.
struct AvoidsFold: ViewModifier {
    @State private var pad = EdgeInsets()

    func body(content: Content) -> some View {
        #if os(iOS) && compiler(>=6.4)
        content
            .padding(pad)
            .background {
                GeometryReader { proxy in
                    Color.clear
                        .onAppear { measure(proxy) }
                        .onChange(of: proxy.size) { measure(proxy) }
                }
            }
        #else
        content
        #endif
    }

    #if os(iOS) && compiler(>=6.4)
    private func measure(_ proxy: GeometryProxy) {
        guard #available(iOS 27.1, *) else { return }
        let regions = proxy.reservedRegions(kind: .division).filter(\.isActive)
        let next = regions.reduce(EdgeInsets()) { sum, r in
            EdgeInsets(top: max(sum.top, r.margins.top), leading: max(sum.leading, r.margins.leading),
                       bottom: max(sum.bottom, r.margins.bottom), trailing: max(sum.trailing, r.margins.trailing))
        }
        if next != pad { pad = next }
    }
    #endif
}

#if os(macOS)
/// The studio as the reader window's inspector, 320-380 pt, toggled with ⌥⌘I (macOS-DESIGN §4.7).
struct StudioInspector: ViewModifier {
    let studio: StudioModel?
    let voices: VoiceCastModel

    func body(content: Content) -> some View {
        if let studio {
            content.inspector(isPresented: Binding(get: { studio.inspector }, set: { studio.inspector = $0 })) {
                StudioPanel(model: studio, voices: voices, full: true)
                    .inspectorColumnWidth(min: 320, ideal: 360, max: 380)
            }
        } else {
            content
        }
    }
}

/// The Recording menu for a studio window; disabled, never hidden. The keys (Space, J, K, R, Return) are the reader's own key handling, never a menu key (macOS-DESIGN §5.3).
struct StudioCommandItems: View {
    let studio: StudioModel
    let player: AudioPlayer

    var body: some View {
        Button("Microphone…") { studio.recheck(force: true) }
            .disabled(!studio.started || studio.session.isBusy)
        Divider()
        if let sound = studio.sound {
            soundItems(sound)
        } else {
            lineItems
        }
    }

    /// The Sound part's keys (B32 §3.1 item 5): Space records the cue, J / K the next and previous slot, S the board, L hears
    /// the slot in place.
    @ViewBuilder private func soundItems(_ sound: SoundStudio) -> some View {
        Button(studio.isListening ? "Stop" : studio.isCue ? "Cancel" : "Record This Cue") { sound.recordCue(player: player) }
            .disabled(sound.current == nil)
        Divider()
        Button("Next Cue") { sound.move(1) }
        Button("Previous Cue") { sound.move(-1) }
        Button("Add a Sound Here") { if let line = studio.studio.current ?? sound.current?.line { sound.addHere(line) } }
            .disabled(sound.current == nil)
        Divider()
        Button("Hear It in Place") { sound.hearInPlace() }
            .disabled(sound.current == nil)
        Button(studio.inspector ? "Hide Sounds" : "Show Sounds") { studio.inspector.toggle() }
        Button(studio.inspector ? "Hide Studio" : "Show Studio") { studio.inspector.toggle() }
    }

    @ViewBuilder private var lineItems: some View {
        let session = studio.session
        Button(studio.isListening ? "Stop" : session.run != nil ? "Pause" : studio.isCue ? "Cancel" : "Record") { studio.primary() }
            .disabled(!studio.started || session.phase == .runReview)
        if studio.whole, !studio.inReview {
            Button("Done") { studio.done() }
                .disabled(studio.studio.locked)
        } else {
            Button("Keep") { studio.keep() }
                .disabled(!studio.inReview)
        }
        Button("Record Again") { studio.again() }
            .disabled(!studio.started || session.isBusy)
        Button("Run-Up") { Task { await studio.studio.runUp() } }
            .keyboardShortcut("r", modifiers: [.command, .shift])
            .disabled(!studio.started || session.isBusy || session.run != nil || studio.studio.current == nil)
        Divider()
        Button("My Next Line") { studio.studio.move(1) }
            .disabled(studio.studio.locked)
        Button("My Previous Line") { studio.studio.move(-1) }
            .disabled(studio.studio.locked)
        Divider()
        Button(studio.inspector ? "Hide Studio" : "Show Studio") { studio.inspector.toggle() }
            .keyboardShortcut("i", modifiers: [.command, .option])
    }
}
#endif

/// One review button's words, with its glyph only when `icons`; fixed to its own width so a row that does not fit says so.
private struct ReviewLabel: View {
    let title: LocalizedStringKey
    let symbol: String
    let icons: Bool

    var body: some View {
        Group {
            if icons { Label(title, systemImage: symbol) } else { Text(title) }
        }
        .lineLimit(1)
        .fixedSize(horizontal: true, vertical: false)
        .frame(maxWidth: .infinity)
    }
}
#endif
