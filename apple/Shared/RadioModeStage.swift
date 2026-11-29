import SwiftUI

// Radio mode's screen (RADIOS-DESIGN §4.2, Decision 094; R7d), the same on iOS, iPadOS, Mac full screen and tvOS:
// the set whole on the dark room, the chrome (a top strip and a panel) fading after the idle, and the set moving and
// shrinking into the room the chrome leaves so nothing of it lies over the set (rule 4). Each platform supplies its
// own chrome and its own wake inputs; this view only places things and fades them.

struct RadioModeStage<Radio: View, Top: View, Panel: View>: View {
    /// Whether the chrome shows (the platform's `RadioChrome.Fader`).
    let chromeShown: Bool
    /// False where the panel's contents cannot stand in a band (the TV's one-row transport): always stacked.
    var bandAllowed = true
    /// A tap on the room, off the set and the chrome.
    var onRoomTap: () -> Void = {}
    /// A swipe down on the room (iOS's own way out, rule 6); nil where the platform has none.
    var onRoomSwipeDown: (() -> Void)? = nil
    /// Starting values before the first measure (a renderer that lays out once): the set's aspect, the top strip's
    /// and the bottom block's heights.
    var hints: (aspect: CGFloat, top: CGFloat, stack: CGFloat) = (0, 52, 300)
    @ViewBuilder var set: (CGSize) -> Radio
    @ViewBuilder var top: () -> Top
    @ViewBuilder var panel: () -> Panel

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.displayScale) private var displayScale
    @State private var measuredAspect: CGFloat?
    @State private var measuredTop: CGFloat?
    @State private var measuredStack: CGFloat?
    @State private var bandHeight: CGFloat = 0

    private var aspect: CGFloat { measuredAspect ?? hints.aspect }
    private var topHeight: CGFloat { measuredTop ?? hints.top }
    private var stackHeight: CGFloat { measuredStack ?? hints.stack }

    var body: some View {
        GeometryReader { geo in
            let room = geo.size
            let a = aspect > 0 ? aspect : 1
            // Never upscaled past the largest sprite (rule 1).
            let maxH = CGFloat(RadioSprites.width) / max(displayScale, 1) / a
            let p = RadioChrome.place(room: room, aspect: a, maxHeight: maxH, top: topHeight, stackHeight: stackHeight,
                                      bandFits: bandAllowed && bandHeight <= room.height - topHeight
                                          && (measuredStack != nil || hints.aspect > 0))
            let frame = chromeShown ? (p.shown ?? p.faded) : p.faded
            let move = reduceMotion ? nil : Animation.easeInOut(duration: 0.3)
            ZStack(alignment: .topLeading) {
                roomLayer(frame: frame)
                set(frame.size)
                    .frame(width: frame.width, height: frame.height)
                    .offset(x: frame.minX, y: frame.minY)
                    // Under the floor with the chrome shown, the set steps out until it fades (rule 4).
                    .opacity(chromeShown && p.shown == nil ? 0 : 1)
                    .animation(move, value: frame)
                top()
                    .frame(width: room.width)
                    .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { measuredTop = $0 }
                    .chrome(chromeShown)
                panel()
                    .frame(width: p.side ? p.panel.width : room.width, alignment: .top)
                    .fixedSize(horizontal: false, vertical: true)
                    .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { h in
                        // A presentation's first passes can lay the panel out at almost no width, which measures it
                        // absurdly tall; a stacked height measured then would latch the band in, so it is ignored.
                        guard room.width >= 200 else { return }
                        if p.side { bandHeight = h } else { measuredStack = h }
                    }
                    .offset(x: p.side ? p.panel.minX : 0, y: p.side ? max(topHeight, (room.height - bandHeight) / 2) : room.height - stackHeight)
                    .chrome(chromeShown)
            }
            .frame(width: room.width, height: room.height, alignment: .topLeading)
        }
        .onPreferenceChange(RadioAspectKey.self) { if $0 > 0 { measuredAspect = $0 } }
        // The room reaches under the system insets (the home indicator's strip): a tap there is the screen's too.
        .background(Color.radioSurround.ignoresSafeArea().onTapGesture(perform: onRoomTap))
        .environment(\.colorScheme, .dark)
        .animation(reduceMotion ? nil : .easeInOut(duration: 0.3), value: chromeShown)
    }

    /// The room: the surround and a soft pool of light under the set. A tap on it is the screen's.
    private func roomLayer(frame: CGRect) -> some View {
        Color.radioSurround
            .overlay(alignment: .topLeading) {
                Ellipse()
                    .fill(RadialGradient(colors: [Color.radioPool, Color.radioPool.opacity(0)], center: .center,
                                         startRadius: 0, endRadius: max(frame.width, 1) * 0.75))
                    .frame(width: frame.width * 1.6, height: max(frame.width * 0.5, 1))
                    .offset(x: frame.midX - frame.width * 0.8, y: frame.maxY - frame.width * 0.25)
                    .allowsHitTesting(false)
            }
            .contentShape(Rectangle())
            .onTapGesture(perform: onRoomTap)
            #if !os(tvOS)
            .gesture(DragGesture(minimumDistance: 30).onEnded { v in
                if let down = onRoomSwipeDown, v.translation.height > 120, abs(v.translation.width) < v.translation.height { down() }
            })
            #endif
            .accessibilityHidden(true)
    }
}

private extension View {
    /// The chrome fades with opacity (a dissolve, the endorsed Reduce Motion substitute) and stops taking input and
    /// focus while hidden: opacity alone leaves a control focusable.
    func chrome(_ shown: Bool) -> some View {
        opacity(shown ? 1 : 0)
            .allowsHitTesting(shown)
            .disabled(!shown)
            .accessibilityHidden(!shown)
    }
}

/// The options row (§8.1): at most five equal icon slots, each the row's width over five and at least 44 pt tall.
struct RadioOptionSlot<Content: View>: View {
    @ViewBuilder var content: () -> Content
    var body: some View {
        content()
            .frame(maxWidth: .infinity, minHeight: 44)
            .contentShape(Rectangle())
    }
}
