#if os(macOS)
import AVKit
import SwiftUI

// The Mac is a pointer + keyboard + menu-bar app (macos-platform-patterns),
// not the iPhone app resized: a NavigationSplitView whose sidebar holds the
// top-level verbs, ONE NavigationPath per section feeding the detail column,
// every command in the menu bar, and the transport as a bar along the window's
// bottom edge. Audio has no picture, so the player never replaces the window
// root here (that rule is for video); the bar is the Music app's idiom.

struct ContentView_macOS: View {
    @Environment(AppStore.self) private var store
    @Environment(AudioPlayer.self) private var player
    @Environment(PlaysLibrary.self) private var plays
    @Environment(\.openWindow) private var openWindow

    private var section: Binding<AppTab?> {
        Binding(get: { store.selectedTab }, set: { if let tab = $0 { store.selectedTab = tab } })
    }

    var body: some View {
        NavigationSplitView {
            List(AppTab.allCases, selection: section) { tab in
                Label(tab.title, systemImage: tab.symbol).tag(tab)
            }
            .navigationSplitViewColumnWidth(min: 180, ideal: 210)
        } detail: {
            NavigationStack(path: store.path(for: store.selectedTab)) {
                Group {
                    switch store.selectedTab {
                    case .home: ListenScreen()
                    case .search: SearchScreen()
                    case .record: RecordScreen()
                    case .library: LibraryScreen()
                    }
                }
                .routeDestinations()
            }
            .id(store.selectedTab)
        }
        // The offline line sits above the transport (macOS-DESIGN §7.2).
        .safeAreaInset(edge: .bottom, spacing: 0) {
            VStack(spacing: 0) {
                OfflineLine().background(.bar)
                if player.item != nil, !store.isCasting { TransportBar_macOS() }
            }
        }
        .navigationTitle(player.item?.episode.displayTitle ?? "Ear Drama")
        .frame(minWidth: 920, minHeight: 560)
        .modifier(RadioWindowSync())
        // A launch door asks for a script; the Mac reads in its own window.
        .onChange(of: store.reading, initial: true) { _, target in
            guard let target else { return }
            openWindow(id: ReaderWindow_macOS.id, value: ReaderWindow_macOS.value(target.scriptID, line: target.line))
            store.reading = nil
        }
        // Space plays and pauses here, never as a menu key (macOS-DESIGN §5.3):
        // a focused text field takes the key first, so typing never pauses.
        .onKeyPress(.space) {
            guard player.item != nil else { return .ignored }
            player.togglePlayPause()
            return .handled
        }
        .modifier(OwnDoors())
        .voicesStepAtLaunch()
        .task(id: store.playDoor) {
            guard let id = store.playDoor else { return }
            store.playDoor = nil
            store.selectedTab = .record
            store.push(PlayRoute.script(id))
        }
        .task(id: store.productionDoor) {
            guard let id = store.productionDoor else { return }
            store.productionDoor = nil
            guard let script = try? await plays.script(id: id), let made = try? plays.store.create(script) else { return }
            openWindow(id: ProductionWindow_macOS.id, value: made.id)
        }
        .task(id: store.openProduction) {
            guard let id = store.openProduction else { return }
            store.openProduction = nil
            openWindow(id: ProductionWindow_macOS.id, value: id)
        }
        #if DEBUG
        .task { await DoorFile_macOS.watch(store) }
        #endif
    }
}

/// The transport along the bottom of the window: what is playing, the
/// scrubber, skip, speed, and sleep, all on the player (R18).
struct TransportBar_macOS: View {
    @Environment(AudioPlayer.self) private var player
    @Environment(CatalogStore.self) private var catalog
    @Environment(\.openWindow) private var openWindow
    @Environment(AppStore.self) private var store
    @State private var peopleOpen = false
    @State private var barWidth: CGFloat = 1400

    /// Past this the options fold into one menu, so the bar fits the window's 920 minimum (macOS-DESIGN §2.1).
    private var compact: Bool { barWidth < 1240 }

    private func peoplePopover(_ episode: EpisodeRow) -> some View {
        ScrollView {
            NowPlayingPeople(episode: episode) { route in
                peopleOpen = false
                store.push(route)
            }
            .padding(Spacing.s4)
        }
        .frame(width: 420, height: 480)
    }

    var body: some View {
        VStack(spacing: Spacing.s2) {
            Divider()
            HStack(spacing: compact ? Spacing.s4 : Spacing.s6) {
                if let item = player.item {
                    // The picture the system's Now Playing shows (Decision 069, D3-4): the grammar's window.
                    PictureWindow(art: NowPlayingArt.art(item.episode, item.face), name: item.episode.seriesName,
                                  genre: item.episode.seriesGenre, side: 40, label: item.episode.labelItem())
                    VStack(alignment: .leading, spacing: 0) {
                        Text(item.episode.displayTitle)
                            .font(TypeRamp.bodyStrong)
                            .lineLimit(1)
                        // The show is a link to its page (owner, 2026-11-09).
                        HStack(spacing: 0) {
                            Button { store.push(Route.series(item.episode.seriesKey)) } label: {
                                Text(verbatim: item.episode.seriesName)
                            }
                            .buttonStyle(.link)
                            .help("Open \(item.episode.seriesName)")
                            .accessibilityLabel("Show: \(item.episode.seriesName)")
                            Text(verbatim: " \u{00B7} " + AirDate.display(item.episode.airDate))
                                .foregroundStyle(Color.brandTextMuted)
                        }
                        .font(TypeRamp.caption)
                        .lineLimit(1)
                    }
                    .frame(minWidth: 160, maxWidth: 280, alignment: .leading)
                }
                TransportControls()
                    .buttonStyle(.borderless)
                    .accessibilityElement(children: .contain)
                    .accessibilityLabel("Playback")
                VStack(spacing: 0) {
                    Scrubber()
                    TimeLabels()
                }
                .frame(minWidth: 200)
                SpeedMenu().fixedSize()
                SleepButton().fixedSize()
                if !compact {
                    LevelToggle()
                        .labelStyle(.iconOnly)
                        .fixedSize()
                }
                if !compact {
                    ListenTogetherButton()
                        .labelStyle(.iconOnly)
                        .buttonStyle(.borderless)
                        .fixedSize()
                    RadioTransportButton_macOS()
                        .fixedSize()
                }
                RoutePicker_macOS(player: player.routedPlayer)
                    .frame(width: 24, height: 24)
                    .help("AirPlay")
                    .accessibilityLabel("AirPlay")
                if !compact {
                    NextStoryButton()
                        .fixedSize()
                }
                if let item = player.item {
                    if compact {
                        Menu {
                            LevelToggle()
                            ListenTogetherButton()
                            RadioMenuItem_macOS()
                            NextStoryButton()
                            PlayerQueueButton(episodeID: item.episode.id)
                            PlayerShareLink(episode: item.episode)
                            Button("On the Air") { peopleOpen.toggle() }
                            if let url = item.episode.transcriptURL {
                                Button(Transcript.label) {
                                    openWindow(id: TranscriptRef.windowID,
                                               value: TranscriptRef(title: item.episode.displayTitle, url: url, episodeID: item.episode.id))
                                }
                            }
                        } label: {
                            Image(systemName: "ellipsis.circle")
                        }
                        .menuStyle(.borderlessButton)
                        .fixedSize()
                        .help("More")
                        .accessibilityLabel("More")
                        .accessibilityIdentifier("transport-more")
                        .popover(isPresented: $peopleOpen, arrowEdge: .top) { peoplePopover(item.episode) }
                        #if DEBUG && SHOTS
                        .shotsHook("NowPlayingPeople") { peopleOpen = true }
                        #endif
                    } else {
                        PlayerQueueButton(episodeID: item.episode.id)
                            .labelStyle(.iconOnly)
                            .buttonStyle(.borderless)
                            .fixedSize()
                        PlayerShareLink(episode: item.episode)
                            .labelStyle(.iconOnly)
                            .buttonStyle(.borderless)
                            .fixedSize()
                        Button {
                            peopleOpen.toggle()
                        } label: {
                            Image(systemName: "person.2.wave.2")
                        }
                        .buttonStyle(.borderless)
                        .help("On the air, and that night on the radio")
                        .accessibilityLabel("On the air")
                        .popover(isPresented: $peopleOpen, arrowEdge: .top) { peoplePopover(item.episode) }
                        #if DEBUG && SHOTS
                        .shotsHook("NowPlayingPeople") { peopleOpen = true }
                        #endif
                    }
                }
                if !compact, let item = player.item, let url = item.episode.transcriptURL {
                    Button {
                        openWindow(id: TranscriptRef.windowID,
                                   value: TranscriptRef(title: item.episode.displayTitle, url: url, episodeID: item.episode.id))
                    } label: {
                        Image(systemName: "text.quote")
                    }
                    .buttonStyle(.borderless)
                    .help(Transcript.label)
                    .accessibilityLabel(Transcript.label)
                }
            }
            FollowingHostNotice()
            if let message = player.errorMessage {
                Label(message, systemImage: "exclamationmark.triangle")
                    .font(TypeRamp.caption)
                    .foregroundStyle(Color.semanticError)
            } else if !catalog.isOnline && !player.isLocal {
                OfflineNotice()
            }
        }
        .padding(.horizontal, Spacing.s4)
        .padding(.bottom, Spacing.s3)
        .background(.bar)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { barWidth = $0 }
    }
}

/// The Go menu (macOS-DESIGN §5.5): the sidebar sections, Surprise, Search, and Back.
struct GoCommands_macOS: Commands {
    let store: AppStore

    var body: some Commands {
        CommandMenu("Go") {
            ForEach(Array(AppTab.allCases.enumerated()), id: \.element) { index, tab in
                Button(tab.title) { store.selectedTab = tab }
                    .keyboardShortcut(KeyEquivalent(Character(String(index + 1))), modifiers: .command)
            }
            Divider()
            Button("Surprise") { store.selectedTab = .home; store.push(Route.surprise) }
                .keyboardShortcut("s", modifiers: [.command, .shift])
            Button("Search") { store.openSearch() }
                .keyboardShortcut("f", modifiers: .command)
            Button("Join With a Code…") { store.post(.join) }
            Button("Back") { store.goBack() }
                .keyboardShortcut("[", modifiers: .command)
                .disabled(!store.canGoBack)
        }
    }
}

/// The Help menu (macOS-DESIGN §5.6): the website's own pages.
struct HelpCommands_macOS: Commands {
    @Environment(\.openURL) private var openURL

    var body: some Commands {
        CommandGroup(replacing: .help) {
            Button("Ear Drama Website") { openURL(SiteLinks.root) }
            Divider()
            Button("Credits") { openURL(SiteLinks.credits) }
            Button("Privacy") { openURL(SiteLinks.privacy) }
            Button("Take-down requests") { openURL(SiteLinks.takedown) }
        }
    }
}

/// The menu bar: every playback command, disabled (never hidden) when nothing
/// is loaded. No item takes a bare key (§5.3); Space is the main window's.
struct PlaybackCommands_macOS: Commands {
    let player: AudioPlayer
    let store: AppStore
    let downloads: DownloadStore
    let room: SharePlayRoom
    let queue: ListeningQueue
    @Environment(\.openWindow) private var openWindow
    @FocusedValue(\.studio) private var studio

    var body: some Commands {
        CommandMenu("Controls") {
            // Disabled while a part records, so the microphone never hears the episode.
            Button(player.isPlaying ? "Pause" : "Play") { player.togglePlayPause() }
                .keyboardShortcut(.space, modifiers: [.option])
                .disabled(player.item == nil || studio?.started == true)
            Button("Back 15 Seconds") { player.skip(by: -AudioPlayer.Skip.back) }
                .keyboardShortcut(.leftArrow, modifiers: [.command, .option])
                .disabled(player.item == nil || player.isFollowing)
            Button("Forward 30 Seconds") { player.skip(by: AudioPlayer.Skip.forward) }
                .keyboardShortcut(.rightArrow, modifiers: [.command, .option])
                .disabled(player.item == nil || player.isFollowing)
            Divider()
            Menu("Speed") {
                ForEach(AudioPlayer.speeds, id: \.self) { rate in
                    Button(SpeedMenu.label(rate)) { player.speed = rate }
                }
            }
            .disabled(player.item == nil || player.isFollowing)
            Menu("Sleep Timer") {
                ForEach(SleepTimer.options) { option in
                    Button(option.title) { player.setSleep(option) }
                }
                Divider()
                Button("Turn Off Timer") { player.cancelSleep() }
                    .disabled(!player.sleep.isActive)
            }
            .disabled(player.item == nil)
            if room.isActive {
                Button("Leave SharePlay") { room.leave() }
            } else {
                Button("SharePlay") { Task { await ListenTogetherStarter.start(room) } }
                    .disabled(player.item == nil)
            }
            Divider()
            // Acts on the episode now playing, as the other commands do.
            if let item = player.item, let record = downloads.records[item.episode.id] {
                switch record.state {
                case .queued, .downloading:
                    Button("Cancel Download") { downloads.cancel(item.episode.id) }
                default:
                    Button("Remove Download") { downloads.remove(item.episode.id) }
                }
            } else {
                // Only clean episodes download (Decision 071, 2026-12-01); the item stays, dimmed, where it cannot.
                Button("Download Episode") {
                    guard let item = player.item else { return }
                    downloads.download(episodeID: item.episode.id, title: item.episode.displayTitle,
                                       seriesName: item.episode.seriesName,
                                       seriesKey: item.episode.seriesKey, url: item.recording.url)
                }
                .disabled(player.item?.episode.isDownloadable != true)
            }
            Divider()
            Toggle("Level Volume", isOn: Binding(get: { player.isLeveling }, set: { player.isLeveling = $0 }))
            Button("Next Story") { player.playNextStory() }
                .disabled(player.nextStory == nil || player.isFollowing)
            // Acts on the episode now playing, as the other commands do.
            if let item = player.item, queue.contains(item.episode.id) {
                Button("Remove from Queue") { queue.remove(item.episode.id) }
            } else {
                Button("Add to Queue") {
                    guard let item = player.item else { return }
                    queue.add(item.episode.id)
                }
                .disabled(player.item == nil)
            }
            if let item = player.item {
                ShareLink(item: SiteLinks.episode(item.episode.id), subject: Text(item.episode.displayTitle)) {
                    Text("Share Episode")
                }
            } else {
                Button("Share Episode") {}.disabled(true)
            }
            Divider()
            Button(Transcript.label) {
                guard let item = player.item, let url = item.episode.transcriptURL else { return }
                openWindow(id: TranscriptRef.windowID, value: TranscriptRef(title: item.episode.displayTitle, url: url, episodeID: item.episode.id))
            }
            .keyboardShortcut("t", modifiers: [.command, .option])
            .disabled(player.item?.episode.transcriptURL == nil)
            Divider()
            RadioCommands_macOS()
        }
    }
}

/// A production is a window (PLAYS-DESIGN §2.2): the cast sheet at its side, the reader with the studio as its inspector
/// beside it when a part is being recorded (macOS-DESIGN §4.7), the part's lines otherwise, the keyboard driving it through
/// the Recording menu. Recording never opens a second window; the production's window is the studio.
struct ProductionWindow_macOS: View {
    static let id = "production"
    let productionID: String
    @Environment(PlaysLibrary.self) private var plays
    @Environment(SharedPlays.self) private var shared
    @Environment(AppStore.self) private var app
    @State private var selected: PartID?
    @State private var replacing: String?
    @State private var recording: StudioWindowValue?

    private func open(_ part: PartID, line: String?) {
        selected = part
        replacing = line
        if let target = StudioOpen.target(for: part, production: productionID, replacing: line, plays: plays, shared: shared) {
            recording = StudioWindowValue(target: target, line: line)
        } else {
            recording = nil
        }
    }

    private func takeRequest() {
        guard let request = app.studioRequest, request.target.production == productionID else { return }
        app.studioRequest = nil
        selected = request.target.partID
        replacing = request.line
        recording = StudioWindowValue(target: request.target, line: request.line)
    }

    var body: some View {
        if let production = plays.store.production(productionID), let script = plays.castScript(for: production) {
            HSplitView {
                CastSheet(production: production, script: script, open: { open($0, line: nil) },
                          replace: { open($0, line: $1) })
                    .frame(minWidth: 280, idealWidth: 320, maxWidth: 380, maxHeight: .infinity)
                Group {
                    if let recording {
                        ScriptReaderView(scriptID: production.scriptID, startLine: recording.line, studio: recording.target)
                            .id(recording)
                            .environment(\.studioFinished, StudioFinished(id: production.id) { self.recording = nil })
                    } else {
                        PartDetail(production: production, script: script, part: selected ?? Relay.firstHeld(production, script),
                                   replacing: replacing)
                    }
                }
                .frame(minWidth: 640, maxWidth: .infinity, maxHeight: .infinity)
            }
            .frame(minHeight: 520)
            .navigationTitle(production.title)
            .modifier(ProductionPresenceModifier(id: productionID))
            .onAppear { takeRequest() }
            .onChange(of: app.studioRequest) { takeRequest() }
        } else {
            EmptyState("Ear drama not found", systemImage: "questionmark.square.dashed")
        }
    }
}

/// The recording commands, for the focused studio window; disabled, never hidden, with none.
struct RecordingCommands_macOS: Commands {
    let player: AudioPlayer
    @FocusedValue(\.studio) private var studio

    var body: some Commands {
        CommandMenu("Recording") {
            if let studio {
                StudioCommandItems(studio: studio, player: player)
            } else {
                Button("Record") {}.disabled(true)
            }
        }
    }
}

/// AirPlay's own picker (AVKit), never a custom device list. The Mac routes
/// the player it is given, since it has no audio session (macOS-DESIGN §5.2).
struct RoutePicker_macOS: NSViewRepresentable {
    let player: AVPlayer

    func makeNSView(context: Context) -> AVRoutePickerView {
        let view = AVRoutePickerView()
        view.isRoutePickerButtonBordered = false
        view.player = player
        return view
    }

    func updateNSView(_ nsView: AVRoutePickerView, context: Context) {
        if nsView.player !== player { nsView.player = player }
    }
}
#endif
