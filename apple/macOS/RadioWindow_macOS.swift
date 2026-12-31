#if os(macOS)
import AppKit
import SwiftUI

// The Mac's period radio (RADIOS-DESIGN §10.2, macOS-DESIGN §5.9): no Now Playing sheet on the Mac, so the radio is
// its own window, a thing on the desk beside the work. Opened by the Controls menu's Radio submenu, the transport
// bar's radio button or ⌥⌘R; closing it sets Off. It keeps the radio's aspect and remembers its frame.

enum RadioWindowID {
    static let id = "radio"
}

struct RadioWindow_macOS: View {
    @State private var prefs = RadioPrefs.shared
    @Environment(AudioPlayer.self) private var player
    @Environment(LiveRadio.self) private var live
    @State private var fullScreen = false

    var body: some View {
        Group {
            if fullScreen {
                RadioFullScreen_macOS()
            } else {
                // Drawn whole (RADIOS-DESIGN §1.1): a margin in proportion, so the window keeps the radio's aspect and
                // no edge of the art meets an edge of the window. In a window nothing fades: the radio is an object on
                // the desk (§10.2).
                GeometryReader { geo in
                    let inset = geo.size.width * 0.05
                    let bound = CGSize(width: geo.size.width - 2 * inset, height: geo.size.height - 2 * inset)
                    NowPlayingRadio(bound: bound) {
                        EmptyState("Radio", systemImage: "radio")
                    }
                    .frame(width: geo.size.width, height: geo.size.height)
                }
                .background(Color.brandBackground)
            }
        }
        .frame(minWidth: 240, minHeight: 240)
        .navigationTitle(title)
        .background(RadioWindowHooks(aspect: aspect, onFullScreen: { fullScreen = $0 }))
        #if DEBUG && SHOTS
        .shotsHook("RadioFullScreen_macOS") { fullScreen = true }
        #endif
    }

    private var radioID: String? {
        guard let data = RadioData.bundled else { return nil }
        let held = prefs.held.map { RadioSpec.Item.Held(radio: $0.radio, year: $0.year) }
        let item = RadioSpec.Item(date: player.item?.episode.airDate, held: live.day != nil || live.station != nil ? held : nil)
        return RadioSpec.pairRadio(data, item: item, prefs: prefs.prefs).radio
    }

    private var title: String { radioID.flatMap { RadioData.bundled?.radios[$0]?.name } ?? "Radio" }
    private var aspect: CGFloat { CGFloat(radioID.flatMap { RadioData.bundled?.radios[$0]?.aspect } ?? 1) }
}

/// The window's own behavior: its content keeps the radio's aspect, and closing it by hand turns the radio off.
private struct RadioWindowHooks: NSViewRepresentable {
    let aspect: CGFloat
    let onFullScreen: (Bool) -> Void

    final class Coordinator {
        var token: NSObjectProtocol?
        var quitting: NSObjectProtocol?
        var screens: [NSObjectProtocol] = []
        var onFullScreen: ((Bool) -> Void)?
        var terminating = false
    }

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeNSView(context: Context) -> NSView {
        let view = NSView()
        DispatchQueue.main.async { attach(view, context.coordinator) }
        return view
    }

    func updateNSView(_ view: NSView, context: Context) {
        DispatchQueue.main.async { if let w = view.window { fit(w) } }
    }

    /// The content's shape for this radio with its margin (5% of the width on every side): kept on resize, and the
    /// height refit when a different radio comes in, the width the person chose kept.
    private func fit(_ window: NSWindow) {
        // Full screen is the whole display (RADIOS-DESIGN §10.2): no aspect to keep there.
        guard !window.styleMask.contains(.fullScreen) else { return }
        let w = window.contentLayoutRect.width
        guard w > 0, aspect > 0 else { return }
        let h = w * 0.9 / aspect + w * 0.1
        window.contentAspectRatio = NSSize(width: w, height: h)
        if abs(window.contentLayoutRect.height - h) > 2 { window.setContentSize(NSSize(width: w, height: h)) }
    }

    private func attach(_ view: NSView, _ c: Coordinator) {
        guard let window = view.window, c.token == nil else { return }
        // The system's own full screen (the green button, ⌃⌘F), never entered by the app on its own (§10.2).
        window.collectionBehavior.insert(.fullScreenPrimary)
        fit(window)
        c.onFullScreen = onFullScreen
        c.onFullScreen?(window.styleMask.contains(.fullScreen))
        c.screens = [
            NotificationCenter.default.addObserver(forName: NSWindow.willEnterFullScreenNotification, object: window, queue: .main) { _ in
                MainActor.assumeIsolated {
                    window.contentResizeIncrements = NSSize(width: 1, height: 1)
                    c.onFullScreen?(true)
                }
            },
            NotificationCenter.default.addObserver(forName: NSWindow.didExitFullScreenNotification, object: window, queue: .main) { _ in
                MainActor.assumeIsolated {
                    c.onFullScreen?(false)
                    fit(window)
                }
            },
        ]
        c.quitting = NotificationCenter.default.addObserver(forName: NSApplication.willTerminateNotification, object: nil,
                                                            queue: .main) { _ in
            MainActor.assumeIsolated { c.terminating = true }
        }
        c.token = NotificationCenter.default.addObserver(forName: NSWindow.willCloseNotification, object: window,
                                                         queue: .main) { _ in
            MainActor.assumeIsolated {
                if !c.terminating && !RadioWindowSync.closingForOff { RadioPrefs.shared.choose("off") }
            }
        }
    }
}

/// The Radio window in the system's full screen (RADIOS-DESIGN §4.2, §10.2; macOS-DESIGN §5.9; R7d): the set whole on
/// the dark room, a transport panel as the chrome, fading after the idle without pointer or key input (never while
/// VoiceOver, Switch Control or Full Keyboard Access is on, focus or a menu is in it), the pointer hidden until it moves,
/// the display kept awake only while it plays. Esc leaves full screen (the system's).
struct RadioFullScreen_macOS: View {
    @Environment(AudioPlayer.self) private var player
    @Environment(CatalogStore.self) private var catalog
    @Environment(\.accessibilityVoiceOverEnabled) private var voiceOver
    @Environment(\.accessibilitySwitchControlEnabled) private var switchControl
    @State private var fader = RadioChrome.Fader(idle: RadioData.bundled?.numbers.chromeIdleS ?? 4)
    @State private var menuOpen = false
    @State private var pointer: CGPoint?
    @State private var awake: NSObjectProtocol?
    @FocusState private var focusInChrome: Bool

    var body: some View {
        RadioModeStage(chromeShown: !fader.hidden, onRoomTap: { wake(.tap) }) { size in
            NowPlayingRadio(bound: size, onWake: { wake(.tap) }) {
                EmptyState("Radio", systemImage: "radio")
            }
        } top: {
            HStack {
                Spacer()
                RadioMenu()
                    .menuStyle(.borderlessButton)
                    .fixedSize()
                    .focused($focusInChrome)
            }
            .padding(Spacing.s4)
        } panel: {
            panel
        }
        .onContinuousHover { phase in
            if case let .active(p) = phase, p != pointer { pointer = p; wake(.pointer) }
        }
        .onKeyPress { _ in wake(.key); return .ignored }
        .onAppear { fader.start(at: Date()) }
        .onDisappear { fader.stop(); keepAwake(false) }
        .task(id: fader.deadline) {
            guard let due = fader.deadline else { return }
            try? await Task.sleep(for: .seconds(max(0, due.timeIntervalSinceNow)))
            guard !Task.isCancelled else { return }
            fader.tick(at: Date(), held: RadioChrome.holds(facts))
        }
        .onChange(of: RadioChrome.holds(facts)) { _, held in if held { fader.tick(at: Date(), held: true) } }
        .onChange(of: fader.hidden) { _, hidden in if hidden { NSCursor.setHiddenUntilMouseMoves(true) } }
        .onChange(of: RadioChrome.keepAwake(showing: true, playing: player.isPlaying), initial: true) { _, on in keepAwake(on) }
        .onReceive(NotificationCenter.default.publisher(for: NSMenu.didBeginTrackingNotification)) { _ in menuOpen = true }
        .onReceive(NotificationCenter.default.publisher(for: NSMenu.didEndTrackingNotification)) { _ in menuOpen = false; wake(.pointer) }
    }

    private var facts: RadioChrome.Facts {
        var f = RadioChrome.Facts()
        f.voiceOver = voiceOver
        f.switchControl = switchControl
        f.fullKeyboardAccess = NSApplication.shared.isFullKeyboardAccessEnabled
        f.guest = player.isFollowing
        if player.item == nil { f.phase = .idle }
        else if player.errorMessage != nil { f.phase = .error }
        else if !player.isPlaying { f.phase = .paused }
        else if player.isBuffering { f.phase = .buffering }
        f.online = catalog.isOnline || player.isLocal
        f.focusInChrome = focusInChrome
        f.menuOpen = menuOpen
        return f
    }

    private func wake(_ input: RadioChrome.Input) { fader.wake(input, at: Date()) }

    /// The display stays on only while the radio shows and plays (§4.2 rule 5).
    private func keepAwake(_ on: Bool) {
        if on, awake == nil {
            awake = ProcessInfo.processInfo.beginActivity(options: [.idleDisplaySleepDisabled, .userInitiated], reason: "Radio mode is playing")
        } else if !on, let token = awake {
            ProcessInfo.processInfo.endActivity(token)
            awake = nil
        }
    }

    private var panel: some View {
        VStack(alignment: .leading, spacing: Spacing.s3) {
            if let item = player.item {
                Text(item.episode.displayTitle)
                    .font(TypeRamp.bodyStrong)
                    .foregroundStyle(Color.radioInk)
                EventLine(facts: [item.episode.seriesName] + Grammar.nowPlayingFacts(item.episode))
            }
            VStack(spacing: Spacing.s1) {
                Scrubber()
                TimeLabels()
            }
            TransportControls(large: true)
                .buttonStyle(.borderless)
                .frame(maxWidth: .infinity)
            HStack(spacing: 0) {
                RadioOptionSlot { SpeedMenu().labelStyle(.titleOnly).menuStyle(.borderlessButton).fixedSize() }
                RadioOptionSlot { SleepButton().labelStyle(.iconOnly).buttonStyle(.borderless) }
                RadioOptionSlot { LevelToggle().labelStyle(.iconOnly) }
                RadioOptionSlot { ListenTogetherButton().labelStyle(.iconOnly).buttonStyle(.borderless) }
                RadioOptionSlot {
                    RoutePicker_macOS(player: player.routedPlayer)
                        .frame(width: 24, height: 24)
                        .help("AirPlay")
                }
            }
            if !catalog.isOnline && !player.isLocal { OfflineNotice() }
        }
        .focused($focusInChrome)
        .onKeyPress(.space) {
            guard player.item != nil else { return .ignored }
            player.togglePlayPause()
            return .handled
        }
        .tint(Color.radioInk)
        .padding(Spacing.s6)
        .frame(maxWidth: 720)
        .frame(maxWidth: .infinity)
    }
}

/// Opens the Radio window when the radio is turned on (from any menu or Library's row) and closes it at Off.
struct RadioWindowSync: ViewModifier {
    @State private var prefs = RadioPrefs.shared
    @Environment(\.openWindow) private var openWindow
    @Environment(\.dismissWindow) private var dismissWindow
    static var closingForOff = false

    func body(content: Content) -> some View {
        content.onChange(of: prefs.prefs.on, initial: true) { _, on in
            if on {
                openWindow(id: RadioWindowID.id)
            } else {
                Self.closingForOff = true
                dismissWindow(id: RadioWindowID.id)
                Self.closingForOff = false
            }
        }
    }
}

/// The Controls menu's Radio submenu (Off, Match the air date, the radios) and ⌥⌘R.
struct RadioCommands_macOS: View {
    @State private var prefs = RadioPrefs.shared
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        if let data = RadioData.bundled {
            Menu("Radio") {
                Picker("Radio", selection: Binding(get: { prefs.choice(data) }, set: { prefs.choose($0) })) {
                    ForEach(RadioSpec.menu(data), id: \.value) { Text($0.text).tag($0.value) }
                }
                .pickerStyle(.inline)
                .labelsHidden()
            }
            Button(prefs.prefs.on ? "Hide Radio" : "Show Radio") {
                let turningOn = !prefs.prefs.on
                RadioToggle.toggle()
                if turningOn { openWindow(id: RadioWindowID.id) }
            }
                .keyboardShortcut("r", modifiers: [.command, .option])
        }
    }
}

/// The transport bar's button and ⌥⌘R: the window with the last choice, or Off.
enum RadioToggle {
    static func toggle() {
        let prefs = RadioPrefs.shared
        if prefs.prefs.on { prefs.choose("off") } else { prefs.choose(prefs.prefs.pin.isEmpty ? "match" : prefs.prefs.pin) }
    }
}

struct RadioTransportButton_macOS: View {
    @State private var prefs = RadioPrefs.shared

    var body: some View {
        Button { RadioToggle.toggle() } label: {
            Image(systemName: prefs.prefs.on ? "radio.fill" : "radio")
        }
        .buttonStyle(.borderless)
        .help("Radio")
        .accessibilityLabel("Radio")
        .accessibilityValue(prefs.prefs.on ? "On" : "Off")
    }
}

/// The same switch as a line in the transport bar's More menu.
struct RadioMenuItem_macOS: View {
    @State private var prefs = RadioPrefs.shared

    var body: some View {
        Toggle(isOn: Binding(get: { prefs.prefs.on }, set: { _ in RadioToggle.toggle() })) {
            Label("Radio", systemImage: "radio")
        }
    }
}
#endif
