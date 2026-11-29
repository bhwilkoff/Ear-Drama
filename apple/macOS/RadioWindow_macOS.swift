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

    var body: some View {
        // Drawn whole (RADIOS-DESIGN §1.1): a margin in proportion, so the window keeps the radio's aspect and no
        // edge of the art meets an edge of the window.
        GeometryReader { geo in
            let inset = geo.size.width * 0.05
            let bound = CGSize(width: geo.size.width - 2 * inset, height: geo.size.height - 2 * inset)
            NowPlayingRadio(bound: bound) {
                ContentUnavailableView("Radio", systemImage: "radio")
            }
            .frame(width: geo.size.width, height: geo.size.height)
        }
        .frame(minWidth: 240, minHeight: 240)
        .background(Color.brandBackground)
        .navigationTitle(title)
        .background(RadioWindowHooks(aspect: aspect))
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

    final class Coordinator {
        var token: NSObjectProtocol?
        var quitting: NSObjectProtocol?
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
        let w = window.contentLayoutRect.width
        guard w > 0, aspect > 0 else { return }
        let h = w * 0.9 / aspect + w * 0.1
        window.contentAspectRatio = NSSize(width: w, height: h)
        if abs(window.contentLayoutRect.height - h) > 2 { window.setContentSize(NSSize(width: w, height: h)) }
    }

    private func attach(_ view: NSView, _ c: Coordinator) {
        guard let window = view.window, c.token == nil else { return }
        fit(window)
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

    var body: some View {
        if let data = RadioData.bundled {
            Menu("Radio") {
                Picker("Radio", selection: Binding(get: { prefs.choice(data) }, set: { prefs.choose($0) })) {
                    ForEach(RadioSpec.menu(data), id: \.value) { Text($0.text).tag($0.value) }
                }
                .pickerStyle(.inline)
                .labelsHidden()
            }
            Button(prefs.prefs.on ? "Hide Radio" : "Show Radio") { RadioToggle.toggle() }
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
#endif
