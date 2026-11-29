import CoreGraphics
import Foundation

/// Radio mode's chrome (RADIOS-DESIGN §4.2, Decision 094), the rules js/radio-mode.js and js/app.js keep on the web,
/// as plain values so every Apple screen and the tests read the same ones. Nothing here draws or touches audio.
nonisolated enum RadioChrome {
    /// What can hold the chrome up (rule 3).
    struct Facts: Equatable, Sendable {
        var voiceOver = false
        var switchControl = false
        /// Full Keyboard Access (macOS reads it; iOS has no public signal, so focus inside the chrome stands for it).
        var fullKeyboardAccess = false
        var guest = false
        var phase: RadioSpec.Phase = .playing
        var online = true
        var focusInChrome = false
        var menuOpen = false
        var sheetOpen = false
    }

    /// Whether the chrome must stay shown. `forGood` asks only for what holds it for the whole session.
    static func holds(_ f: Facts, forGood: Bool = false) -> Bool {
        if f.voiceOver || f.switchControl || f.fullKeyboardAccess || f.guest { return true }
        if forGood { return false }
        return f.phase == .loading || f.phase == .buffering || f.phase == .error || !f.online
            || f.focusInChrome || f.menuOpen || f.sheetOpen
    }

    /// What woke the screen. A radio control's own input turns the radio and never reveals the chrome (rule 2).
    enum Input: Sendable { case tap, pointer, key, remote, radioControl }

    /// The fade: shown on start, hidden after `idle` seconds without a wake unless held, when it waits another `idle`
    /// and asks again. Times are passed in, so a view drives it from its clock and a test from numbers.
    struct Fader: Equatable, Sendable {
        let idle: TimeInterval
        private(set) var on = false
        private(set) var hidden = false
        /// When the next fade check is due; nil while off.
        private(set) var deadline: Date?

        init(idle: TimeInterval) { self.idle = idle }

        mutating func start(at now: Date) { on = true; hidden = false; deadline = now + idle }
        mutating func stop() { on = false; hidden = false; deadline = nil }

        /// An input: anything but a radio control's own reveals the chrome and re-arms the timer.
        mutating func wake(_ input: Input, at now: Date) {
            guard on, input != .radioControl else { return }
            hidden = false
            deadline = now + idle
        }

        /// The TV's Menu with the chrome shown hides it at once (§10.3: Menu hides them first, a second leaves).
        mutating func forceHide() {
            guard on else { return }
            hidden = true
            deadline = nil
        }

        /// Called at or after `deadline`: hides unless held, else waits another `idle`. A hold that arrives while
        /// hidden (VoiceOver starts, a load begins) reveals at once.
        mutating func tick(at now: Date, held: Bool) {
            guard on else { return }
            if held {
                if hidden { hidden = false }
                deadline = now + idle
                return
            }
            guard let d = deadline, now >= d else { return }
            hidden = true
            deadline = nil
        }
    }

    /// Where the set stands, faded and shown (rules 1 and 4).
    struct Placement: Equatable, Sendable {
        /// The set's frame with the chrome faded: centered in the room less the gutter.
        var faded: CGRect
        /// The set's frame with the chrome shown; nil when it would be under the floor (the set steps out, rule 4).
        var shown: CGRect?
        /// The panel is a band at the right (side) rather than a block at the bottom (stacked).
        var side: Bool
        /// The band's or block's frame.
        var panel: CGRect
    }

    static let floor: CGFloat = 240
    static let bandMax: CGFloat = 400
    /// The narrowest band the panel's contents fit across (the transport and five 44 pt slots with their margins).
    /// Narrower, the band's contents do not fit and the panel is stacked (rule 4). Seen on the iPhone 12, 2026-11-29:
    /// a 156 pt band was chosen in portrait, wrapping the title and cutting off the transport.
    static let bandMin: CGFloat = 320

    /// The gutter: 8 pt in phone portrait, 16 elsewhere.
    static func gutter(_ room: CGSize) -> CGFloat { room.width < 600 && room.height > room.width ? 8 : 16 }

    /// Chooses stacked or side, whichever draws the set larger; stacked on a tie or when the band's contents do not fit.
    /// - Parameters:
    ///   - room: the safe area the screen draws in.
    ///   - aspect: the set's width over its height.
    ///   - maxHeight: the largest height the sprites allow (never upscaled past them).
    ///   - top: the top strip's height.
    ///   - stackHeight: the bottom block's height at the room's width.
    ///   - bandFits: whether the panel's contents fit a band of `min(400, 40%)` at the room's height.
    static func place(room: CGSize, aspect: CGFloat, maxHeight: CGFloat = .infinity, top: CGFloat,
                      stackHeight: CGFloat, bandFits: Bool = true) -> Placement {
        let g = gutter(room)
        func tall(_ w: CGFloat, _ h: CGFloat) -> CGFloat { max(0, min(h, w / aspect, maxHeight).rounded(.down)) }
        let fullH = tall(room.width - 2 * g, room.height - 2 * g)
        let faded = CGRect(x: (room.width - fullH * aspect) / 2, y: (room.height - fullH) / 2, width: fullH * aspect, height: fullH)
        let band = min(bandMax, room.width * 0.4)
        let stackedH = tall(room.width - 2 * g, room.height - top - stackHeight - g)
        let sideH = bandFits && band >= bandMin ? tall(room.width - band - 2 * g, room.height - top - 2 * g) : 0
        let side = sideH > stackedH
        if side {
            let w = room.width - band
            let y = top + g + (room.height - top - 2 * g - sideH) / 2
            let shown = CGRect(x: (w - sideH * aspect) / 2, y: y, width: sideH * aspect, height: sideH)
            return Placement(faded: faded, shown: sideH >= floor ? shown : nil, side: true,
                             panel: CGRect(x: w, y: top, width: band, height: room.height - top))
        }
        let shown = CGRect(x: (room.width - stackedH * aspect) / 2, y: top, width: stackedH * aspect, height: stackedH)
        return Placement(faded: faded, shown: stackedH >= floor ? shown : nil, side: false,
                         panel: CGRect(x: 0, y: room.height - stackHeight, width: room.width, height: stackHeight))
    }

    /// The screen is kept awake only while radio mode shows and audio plays (rule 5).
    static func keepAwake(showing: Bool, playing: Bool) -> Bool { showing && playing }
}
