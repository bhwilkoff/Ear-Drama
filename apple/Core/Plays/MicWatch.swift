import SwiftUI
#if canImport(UIKit)
import UIKit
#endif

/// Why the microphone closed without the person's press (research 11 E29, E32; PLAYS-DESIGN §4.7).
nonisolated enum MicLoss: Equatable, Sendable {
    /// The system gave the microphone to something else: a call, Siri, an alarm.
    case interrupted
    /// The input went away, the headphones came out of a take that needs them, or the app left the front.
    case stopped

    var text: String {
        switch self {
        case .interrupted: "Another app is using the microphone."
        case .stopped: "The microphone stopped."
        }
    }
}

/// What the status line says about a take that ended some other way than the person's press or the line's own end.
nonisolated enum TakeNotice: Equatable, Sendable {
    /// The capture was a dead input: nothing was kept (PLAYS-DESIGN §4.7 rule 2).
    case heardNothing
    case lost(MicLoss)
    /// Another part's session on this device holds the microphone (§2.13 rule 3).
    case held(PartID)
    /// The take was kept, and was clipped or faint (PLAYS-DESIGN §4.7 rule 8).
    case tooLoud
    case tooQuiet

    /// Advice about a kept take, shown in ink: not a refusal, and gone at the next take.
    var isFault: Bool { self == .tooLoud || self == .tooQuiet }

    var text: String {
        switch self {
        case .heardNothing: "The microphone heard nothing."
        case let .lost(loss): loss.text
        case let .held(part): "\(part.title) is still recording."
        case .tooLoud: "Too loud. Move back."
        case .tooQuiet: "Too quiet. Move closer."
        }
    }
}

/// The rules that decide a loss, apart from the engine that reports one.
nonisolated enum MicWatch {
    /// A route change that took a device away ends the take when the input in use is gone, or when the headphones
    /// are gone (a cue would play into the open microphone; PLAYS-DESIGN §4.3 rule 8).
    static func routeLost(inputsBefore: [String], inputsNow: [String], headphonesBefore: Bool, headphonesNow: Bool) -> Bool {
        if inputsBefore.contains(where: { !inputsNow.contains($0) }) { return true }
        return headphonesBefore && !headphonesNow
    }

    /// The Mac's input device changed under an open capture: the one being recorded is gone.
    static func inputLost(atCapture: UInt32?, now: UInt32?) -> Bool {
        guard let atCapture else { return false }
        return now != atCapture
    }
}

/// Holds the screen awake while a script is being read from it (research 11 E30): one owner, counted by holder, so a
/// surface that lets go never darkens a screen another surface still needs.
final class ScreenAwake {
    static let shared = ScreenAwake(apply: ScreenAwake.system)

    private var holders: Set<UUID> = []
    private let apply: @MainActor (Bool) -> Void

    init(apply: @escaping @MainActor (Bool) -> Void) {
        self.apply = apply
    }

    var isHeld: Bool { !holders.isEmpty }

    func hold(_ id: UUID) {
        let was = isHeld
        holders.insert(id)
        if !was { apply(true) }
    }

    func release(_ id: UUID) {
        guard holders.remove(id) != nil, holders.isEmpty else { return }
        apply(false)
    }
}

extension ScreenAwake {
    #if os(macOS)
    private static var activity: NSObjectProtocol?
    #endif

    /// The idle timer on iPhone, iPad and Apple TV; on a Mac, an activity that keeps the display from sleeping.
    static func system(_ on: Bool) {
        #if os(iOS) || os(tvOS)
        UIApplication.shared.isIdleTimerDisabled = on
        #elseif os(macOS)
        if on, activity == nil {
            activity = ProcessInfo.processInfo.beginActivity(options: .idleDisplaySleepDisabled, reason: "A script is being read")
        } else if !on, let held = activity {
            ProcessInfo.processInfo.endActivity(held)
            activity = nil
        }
        #endif
    }
}

private struct KeepsScreenAwake: ViewModifier {
    let active: Bool
    @State private var id = UUID()

    func body(content: Content) -> some View {
        content
            .onAppear { if active { ScreenAwake.shared.hold(id) } }
            .onChange(of: active) { _, on in
                if on { ScreenAwake.shared.hold(id) } else { ScreenAwake.shared.release(id) }
            }
            .onDisappear { ScreenAwake.shared.release(id) }
    }
}

extension View {
    /// The screen stays awake while `active` and this view is on screen.
    func keepsScreenAwake(_ active: Bool) -> some View {
        modifier(KeepsScreenAwake(active: active))
    }
}
