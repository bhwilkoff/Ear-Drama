#if os(iOS)
import AVKit
import SwiftUI

/// The mini player: what is playing and Play/Pause; a tap opens the player.
struct MiniPlayer_iOS: View {
    @Environment(AudioPlayer.self) private var player
    @Environment(AppStore.self) private var store

    var body: some View {
        if let item = player.item {
            let failure = PlayRefusal.line(playerError: player.errorMessage, notice: store.playNotice)
            HStack(spacing: Spacing.s3) {
                Button {
                    store.isPlayerPresented = true
                } label: {
                    Group {
                        if let failure {
                            VStack(alignment: .leading, spacing: 0) {
                                Text(verbatim: item.episode.displayTitle).font(TypeRamp.bodyStrong).foregroundStyle(Color.brandText)
                                Label(failure, systemImage: "exclamationmark.triangle")
                                    .font(TypeRamp.caption).foregroundStyle(Color.semanticError)
                            }
                            .lineLimit(1)
                            .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
                        } else {
                            GrammarRow(visual: .window(item.episode.seriesWindowArt ?? item.face?.art,
                                                       name: item.episode.seriesName, genre: item.episode.seriesGenre),
                                       title: item.episode.displayTitle,
                                       sub: [item.episode.seriesName, AirDate.display(item.episode.airDate)])
                        }
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Now playing: \(item.episode.displayTitle), \(item.episode.seriesName)")
                .accessibilityHint("Opens the player")

                Button {
                    player.togglePlayPause()
                } label: {
                    Image(systemName: player.isPlaying ? "pause.fill" : "play.fill")
                        .font(.title3)
                        .frame(minWidth: 44, minHeight: 44)
                }
                .tint(Color.brandPrimary)
                .accessibilityLabel(player.isPlaying ? "Pause" : "Play")
            }
            .padding(.horizontal, Spacing.s4)
        }
    }
}

/// The mini player as the tab bar's accessory (iOS-DESIGN §5.2): one line of what is playing and Play or Pause at the
/// accessory's own height; beside a minimized tab bar the second line gives way.
@available(iOS 26.0, *)
struct MiniPlayerAccessory_iOS: View {
    @Environment(AudioPlayer.self) private var player
    @Environment(AppStore.self) private var store
    @Environment(\.tabViewBottomAccessoryPlacement) private var placement

    var body: some View {
        if let item = player.item {
            let failure = PlayRefusal.line(playerError: player.errorMessage, notice: store.playNotice)
            HStack(spacing: Spacing.s3) {
                Button {
                    store.isPlayerPresented = true
                } label: {
                    HStack(spacing: Spacing.s3) {
                        PictureWindow(art: item.episode.seriesWindowArt ?? item.face?.art, name: item.episode.seriesName,
                                      genre: item.episode.seriesGenre, side: placement == .inline ? 28 : 36)
                        // A title too long for one line takes two, in the smaller size, in place of the show's name (F9).
                        ViewThatFits(in: .horizontal) {
                        VStack(alignment: .leading, spacing: 0) {
                            Text(verbatim: item.episode.displayTitle)
                                .font(TypeRamp.bodyStrong)
                                .foregroundStyle(Color.brandText)
                            if let failure {
                                Label(failure, systemImage: "exclamationmark.triangle")
                                    .font(TypeRamp.caption)
                                    .foregroundStyle(Color.semanticError)
                            } else if placement != .inline {
                                Text(verbatim: item.episode.seriesName)
                                    .font(TypeRamp.caption)
                                    .foregroundStyle(Color.brandTextMuted)
                            }
                        }
                        .lineLimit(1)
                            Text(verbatim: item.episode.displayTitle)
                                .font(TypeRamp.caption)
                                .foregroundStyle(Color.brandText)
                                .lineLimit(2)
                                .multilineTextAlignment(.leading)
                        }
                        Spacer(minLength: 0)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Now playing: \(item.episode.displayTitle), \(item.episode.seriesName)")
                .accessibilityHint("Opens the player")

                Button {
                    player.togglePlayPause()
                } label: {
                    Image(systemName: player.isPlaying ? "pause.fill" : "play.fill")
                        .font(.title3)
                        .frame(minWidth: 44, minHeight: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .foregroundStyle(Color.brandPrimary)
                .accessibilityLabel(player.isPlaying ? "Pause" : "Play")
            }
            .padding(.horizontal, Spacing.s3)
        }
    }
}

/// How Now Playing opens (iOS-DESIGN §5.3, Decision 080): a sheet at compact width, the whole window with what plays
/// next beside it at regular width. Chosen once, as it opens, so folding or unfolding the Duo never dismisses it.
enum PlayerPresentation: Equatable {
    case sheet, panes

    static func on(_ width: UserInterfaceSizeClass?) -> PlayerPresentation { width == .regular ? .panes : .sheet }
}

/// The full player: a sheet over the tabs, or at regular width the primary of two panes beside the queue.
struct PlayerSheet_iOS: View {
    var panes = false
    @Environment(AudioPlayer.self) private var player
    @Environment(CatalogStore.self) private var catalog
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var transcriptOpen = false
    @State private var queueOpen = false
    @State private var sheetSize: CGSize = .zero
    @State private var radioPrefs = RadioPrefs.shared

    var body: some View {
        NavigationStack {
            arranged
                .toolbar { toolbar }
                .sheet(isPresented: $queueOpen) {
                    PlayerQueuePane().presentationDetents([.medium, .large])
                }
                .sheet(isPresented: $transcriptOpen) {
                    if let episode = player.item?.episode, let url = episode.transcriptURL { TranscriptSheet_iOS(url: url, episodeID: episode.id) }
                }
        }
        // RADIOS-DESIGN §4.2, §10.1: with Radio on, the player is the radio, full screen at every width; Off returns
        // to this player, Close leaves Now Playing.
        .fullScreenCover(isPresented: Binding(get: { radioPrefs.prefs.on && player.item != nil },
                                              set: { if !$0, radioPrefs.prefs.on { store.isPlayerPresented = false } })) {
            RadioMode_iOS()
        }
    }

    /// Two panes: the player and what plays next, split by the system (side by side in landscape, stacked in
    /// portrait, the player alone on a closed Duo); an `HStack` before iOS 27.1.
    @ViewBuilder private var arranged: some View {
        if panes {
            #if compiler(>=6.4)
            if #available(iOS 27.1, *) {
                ArrangementView {
                    playerPane
                        .splitArrangementLayoutRatio(minHorizontal: 0.45, idealHorizontal: 0.55, maxHorizontal: 0.65,
                                                     minVertical: 0.5, idealVertical: 0.6, maxVertical: 0.7)
                } secondary: {
                    PlayerQueuePane()
                }
                .arrangementViewStyle(.split)
                .background(Color.brandBackground)
            } else {
                sideBySide
            }
            #else
            sideBySide
            #endif
        } else {
            playerPane
        }
    }

    private var sideBySide: some View {
        HStack(spacing: 0) {
            playerPane
            Divider()
            PlayerQueuePane().frame(maxWidth: 420)
        }
        .background(Color.brandBackground)
    }

    private var playerPane: some View {
        ScrollView {
            VStack(spacing: Spacing.s6) {
                controlsPage
                    .frame(minHeight: sheetSize.height)
                if let item = player.item {
                    NowPlayingPeople(episode: item.episode) { route in
                        dismiss()
                        store.push(route)
                    }
                    .padding(.horizontal, Spacing.s6)
                    .padding(.bottom, Spacing.s6)
                }
            }
        }
        .scrollBounceBehavior(.basedOnSize)
        .onGeometryChange(for: CGSize.self) { $0.size } action: { sheetSize = $0 }
        .background(Color.brandBackground)
    }

    @ToolbarContentBuilder private var toolbar: some ToolbarContent {
        ToolbarItem(placement: .cancellationAction) {
            Button {
                dismiss()
            } label: {
                Label("Close Player", systemImage: "chevron.down")
            }
        }
        if let item = player.item {
            ToolbarItemGroup(placement: .primaryAction) {
                if panes {
                    PlayerQueueButton(episodeID: item.episode.id)
                } else {
                    Button { queueOpen = true } label: { Label("Up Next", systemImage: "list.bullet") }
                        .accessibilityIdentifier("player-queue")
                }
                PlayerShareLink(episode: item.episode)
            }
        }
        if player.item?.episode.transcriptURL != nil {
            ToolbarItem(placement: .primaryAction) {
                Button {
                    transcriptOpen = true
                } label: {
                    Label(Transcript.label, systemImage: "text.quote")
                }
            }
        }
        // RADIOS-DESIGN §8.1: Radio changes the whole screen, so it is a top-bar control, never one of the player's verbs.
        if player.item != nil {
            ToolbarItem(placement: .primaryAction) {
                RadioMenu()
            }
        }
    }

    /// A phone on its side: the picture beside the words and the controls, so Play is on the first screen (R11a).
    private var sideways: Bool { sheetSize.height > 0 && sheetSize.height < 500 && sheetSize.width > sheetSize.height }

    /// The first screen: the picture, the title, the controls. The sections sit below it.
    @ViewBuilder private var controlsPage: some View {
        if sideways {
            HStack(alignment: .center, spacing: Spacing.s6) {
                if player.item != nil {
                    VStack(spacing: Spacing.s2) { picture }
                        .frame(width: min(sheetSize.height - 2 * Spacing.s4, sheetSize.width * 0.38))
                }
                VStack(spacing: Spacing.s3) {
                    heading
                    controls
                }
                .frame(maxWidth: .infinity)
            }
            .padding(.horizontal, Spacing.s6)
            .padding(.vertical, Spacing.s4)
        } else {
            VStack(spacing: Spacing.s6) {
                Spacer(minLength: 0)
                picture
                heading
                Spacer(minLength: 0)
                controls
            }
            .padding(Spacing.s6)
        }
    }

    @ViewBuilder private var picture: some View {
        if let item = player.item {
            // R11a: full width, no taller than 44 % of the sheet, so Play stays on the first screen.
            // A cap, not a fixed size: on the iPad's form sheet a fixed 44 % pushed the speed,
            // sleep, and AirPlay row below the sheet's edge (iPad Pro 12.9, 2026-10-30), so the
            // art takes what the controls leave, up to the cap. Beside the controls it has the sheet's height.
            NowPlayingArt(episode: item.episode, face: item.face)
                .frame(maxWidth: max(0, sheetSize.width - 2 * Spacing.s4),
                       maxHeight: sideways ? sheetSize.height * 0.8 : sheetSize.height * 0.44)
                .layoutPriority(1)
                .accessibilityIdentifier("now-playing-art")
            // Shown larger than a page's head, so a credited portrait carries its credit (Decision 069).
            if let art = NowPlayingArt.art(item.episode, item.face), let credit = art.credit {
                ArtCredit(credit: credit, evidence: art.evidence)
            }
        }
    }

    @ViewBuilder private var heading: some View {
        if let item = player.item {
            VStack(alignment: .leading, spacing: sideways ? Spacing.s1 : Spacing.s2) {
                Text(item.episode.displayTitle)
                    .font(TypeRamp.pageTitle)
                    .foregroundStyle(Color.brandText)
                    .multilineTextAlignment(.leading)
                    // The picture above gives way, never the title (F9).
                    .fixedSize(horizontal: false, vertical: true)
                // The show is a link (owner, 2026-11-09): the sheet closes onto its page.
                Button {
                    dismiss()
                    store.push(Route.series(item.episode.seriesKey))
                } label: {
                    Text("\(Text(verbatim: item.episode.seriesName))\u{00A0}\(Image(systemName: "chevron.right"))")
                        .font(TypeRamp.bodyStrong)
                        .foregroundStyle(Color.brandText)
                        .multilineTextAlignment(.leading)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Show: \(item.episode.seriesName)")
                .accessibilityIdentifier("now-playing-series-link")
                EventLine(facts: Grammar.nowPlayingFacts(item.episode))
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            EmptyState("Nothing playing", systemImage: "play.slash")
        }
    }

    @ViewBuilder private var controls: some View {
        VStack(spacing: Spacing.s2) {
            Scrubber()
            TimeLabels()
        }
        TransportControls(large: true)

        PlayerOptionsRow_iOS()

        FollowingHostNotice()
        if let message = player.errorMessage {
            Label(message, systemImage: "exclamationmark.triangle")
                .font(TypeRamp.caption)
                .foregroundStyle(Color.semanticError)
        }
        if !catalog.isOnline && !player.isLocal { OfflineNotice() }
        #if DEBUG
        if let diag = player.diagLine {
            Text(diag).font(.caption2).monospaced().accessibilityIdentifier("PlaybackDiag")
        }
        #endif
        // Beside the queue pane the line would say what the pane already lists.
        if !panes, let next = player.upNext.first {
            Text("Next part: \(next.displayTitle)")
                .font(TypeRamp.caption)
                .foregroundStyle(Color.brandTextMuted)
                .lineLimit(1)
        }
        NextStoryButton()
            .buttonStyle(.bordered)
            .font(TypeRamp.body)
    }
}

/// The options row (iOS-DESIGN §5.3, RADIOS-DESIGN §8.1; owner: "The controls are extremely crowded on this view"):
/// at most five equal slots, icons and two values only (Speed's `1×`, the sleep minutes while running), each with its
/// accessibility label. `onMenu` tells radio mode a menu opened, which holds its chrome (§4.2 rule 3).
struct PlayerOptionsRow_iOS: View {
    var onMenu: () -> Void = {}
    @Environment(AudioPlayer.self) private var player

    var body: some View {
        HStack(spacing: 0) {
            RadioOptionSlot { SpeedMenu().labelStyle(.titleOnly).simultaneousGesture(TapGesture().onEnded(onMenu)) }
            RadioOptionSlot { SleepButton().labelStyle(OptionLabelStyle(showsTitle: player.sleep.isActive)) }
            RadioOptionSlot { LevelToggle().labelStyle(.iconOnly) }
            RadioOptionSlot { ListenTogetherButton().labelStyle(.iconOnly) }
            RadioOptionSlot {
                RoutePicker_iOS()
                    .frame(width: 44, height: 44)
                    .accessibilityLabel("AirPlay")
                    .accessibilityIdentifier("RoutePicker")
            }
        }
        .font(TypeRamp.body)
        .lineLimit(1)
    }
}

/// An icon, and its title only when the title carries a value (the sleep timer's minutes while it runs).
struct OptionLabelStyle: LabelStyle {
    let showsTitle: Bool
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: Spacing.s1) {
            configuration.icon
            if showsTitle { configuration.title.monospacedDigit() }
        }
    }
}

/// AirPlay's own route picker (AVKit), never a custom device list.
struct RoutePicker_iOS: UIViewRepresentable {
    func makeUIView(context: Context) -> AVRoutePickerView {
        let view = AVRoutePickerView()
        view.prioritizesVideoDevices = false
        return view
    }

    func updateUIView(_ uiView: AVRoutePickerView, context: Context) {}
}
#endif

#if os(iOS)
/// A Play that could not start with nothing playing yet: the one line, where the mini player would be.
struct PlayNoticeLine_iOS: View {
    @Environment(AudioPlayer.self) private var player
    @Environment(AppStore.self) private var store

    var body: some View {
        if player.item == nil, let notice = store.playNotice {
            Label(notice, systemImage: "exclamationmark.triangle")
                .font(TypeRamp.caption)
                .foregroundStyle(Color.semanticError)
                .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                .padding(.horizontal, Spacing.s4)
                .onTapGesture { store.playNotice = nil }
        }
    }
}
#endif
