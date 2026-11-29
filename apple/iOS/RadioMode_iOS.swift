#if os(iOS)
import GameController
import SwiftUI

// Radio mode on iPhone and iPad (RADIOS-DESIGN §4.2, §10.1; iOS-DESIGN §5.10; R7d). The owner, 2026-11-29: "The
// modern buttons and features should fade away when you have turned on the Radio mode ... It should be full screen
// for whatever screen you are using." A full-screen cover over the player: the set whole on the dark room, the status
// bar and home indicator hidden with the chrome, the chrome back on a tap off the set's controls, a pointer move or a
// key, and the screen kept awake only while it shows and plays.

struct RadioMode_iOS: View {
    @Environment(AudioPlayer.self) private var player
    @Environment(CatalogStore.self) private var catalog
    @Environment(AppStore.self) private var store
    @Environment(\.accessibilityVoiceOverEnabled) private var voiceOver
    @Environment(\.accessibilitySwitchControlEnabled) private var switchControl
    @State private var fader = RadioChrome.Fader(idle: RadioData.bundled?.numbers.chromeIdleS ?? 4)
    @State private var menuOpen = false
    @State private var keyboard = GCKeyboard.coalesced != nil
    @State private var pointer: CGPoint?
    @State private var radioPrefs = RadioPrefs.shared

    var body: some View {
        RadioModeStage(chromeShown: !fader.hidden, onRoomTap: { menuOpen = false; wake(.tap) },
                       onRoomSwipeDown: close) { size in
            NowPlayingRadio(bound: size, onWake: { menuOpen = false; wake(.tap) }) {
                if let item = player.item {
                    NowPlayingArt(episode: item.episode, face: item.face)
                        .frame(maxWidth: size.width, maxHeight: size.height)
                }
            }
        } top: {
            topStrip
        } panel: {
            panel
        }
        .statusBarHidden(fader.hidden)
        .persistentSystemOverlays(fader.hidden ? .hidden : .automatic)
        .onContinuousHover { phase in
            // A layout change under a resting pointer is not a move: only a real move wakes.
            if case let .active(p) = phase, p != pointer { pointer = p; wake(.pointer) }
        }
        .onKeyPress { _ in wake(.key); return .ignored }
        .onAppear { fader.start(at: Date()) }
        .onDisappear {
            fader.stop()
            UIApplication.shared.isIdleTimerDisabled = false
        }
        .task(id: fader.deadline) {
            guard let due = fader.deadline else { return }
            try? await Task.sleep(for: .seconds(max(0, due.timeIntervalSinceNow)))
            guard !Task.isCancelled else { return }
            fader.tick(at: Date(), held: RadioChrome.holds(facts))
        }
        .onChange(of: RadioChrome.holds(facts)) { _, held in if held { fader.tick(at: Date(), held: true) } }
        .onChange(of: RadioChrome.keepAwake(showing: true, playing: player.isPlaying), initial: true) { _, awake in
            UIApplication.shared.isIdleTimerDisabled = awake
        }
        .onChange(of: player.speed) { menuOpen = false }
        .onChange(of: radioPrefs.prefs.pin) { menuOpen = false }
        .onReceive(NotificationCenter.default.publisher(for: .GCKeyboardDidConnect)) { _ in keyboard = true }
        .onReceive(NotificationCenter.default.publisher(for: .GCKeyboardDidDisconnect)) { _ in keyboard = GCKeyboard.coalesced != nil }
        .accessibilityIdentifier(fader.hidden ? "radio-mode-faded" : "radio-mode-shown")
    }

    /// Rule 3. iOS gives no public signal for Full Keyboard Access, so an attached keyboard stands for it: the chrome
    /// never fades out from under a person moving focus with keys.
    private var facts: RadioChrome.Facts {
        var f = RadioChrome.Facts()
        f.voiceOver = voiceOver
        f.switchControl = switchControl
        f.fullKeyboardAccess = keyboard
        f.guest = player.isFollowing
        if player.item == nil { f.phase = .idle }
        else if player.errorMessage != nil { f.phase = .error }
        else if !player.isPlaying { f.phase = .paused }
        else if player.isBuffering { f.phase = .buffering }
        f.online = catalog.isOnline || player.isLocal
        f.menuOpen = menuOpen
        f.sheetOpen = store.isSleepMenuPresented
        return f
    }

    private func wake(_ input: RadioChrome.Input) {
        let was = fader.hidden
        fader.wake(input, at: Date())
        if was != fader.hidden { UIAccessibility.post(notification: .layoutChanged, argument: nil) }
    }

    private func close() { store.isPlayerPresented = false }

    /// The top strip (§4.2 rule 4): Close and the Radio menu. AirPlay is the options row's last slot, not repeated here.
    private var topStrip: some View {
        HStack {
            Button(action: close) {
                Label("Close player", systemImage: "chevron.down")
                    .labelStyle(.iconOnly)
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .accessibilityIdentifier("radio-mode-close")
            Spacer()
            RadioMenu()
                .labelStyle(.iconOnly)
                .frame(minWidth: 44, minHeight: 44)
                .simultaneousGesture(TapGesture().onEnded { menuOpen = true })
        }
        .font(.title3)
        .tint(Color.radioInk)
        .foregroundStyle(Color.radioInk)
        .padding(.horizontal, Spacing.s4)
    }

    /// The panel: title and event line, the scrubber with times, the transport, the five-slot options row.
    private var panel: some View {
        VStack(alignment: .leading, spacing: Spacing.s3) {
            if let item = player.item {
                VStack(alignment: .leading, spacing: Spacing.s1) {
                    Text(item.episode.displayTitle)
                        .font(TypeRamp.bodyStrong)
                        .foregroundStyle(Color.radioInk)
                        .lineLimit(2)
                    EventLine(facts: [item.episode.seriesName, AirDate.display(item.episode.airDate), item.episode.network])
                }
            }
            VStack(spacing: Spacing.s1) {
                Scrubber()
                TimeLabels()
            }
            TransportControls(large: true)
                .frame(maxWidth: .infinity)
            PlayerOptionsRow_iOS(onMenu: { menuOpen = true })
            FollowingHostNotice()
            if let message = player.errorMessage {
                Label(message, systemImage: "exclamationmark.triangle")
                    .font(TypeRamp.caption)
                    .foregroundStyle(Color.semanticError)
            }
            if !catalog.isOnline && !player.isLocal { OfflineNotice() }
        }
        .tint(Color.radioInk)
        .padding(.horizontal, Spacing.s4)
        .padding(.vertical, Spacing.s3)
    }
}
#endif
