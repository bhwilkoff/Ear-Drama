import SwiftUI
#if os(iOS) || os(macOS)
import CoreSpotlight
#endif

@main
struct EarDramaApp: App {
    // Owned here (not created inline in `body`) so a re-evaluated Scene body
    // never swaps in fresh stores and drops navigation or playback state.
    @State private var store: AppStore
    @State private var catalog: CatalogStore
    @State private var history: ListeningHistory
    @State private var queue: ListeningQueue
    @State private var follows: FollowedSeries
    @State private var player: AudioPlayer
    @State private var live: LiveRadio
    @State private var account: AccountStore
    @State private var room: SharePlayRoom
    #if os(iOS) || os(macOS)
    @State private var downloads: DownloadStore
    @State private var plays = PlaysLibrary()
    @State private var shared = SharedPlays()
    #endif
    #if os(iOS)
    @UIApplicationDelegateAdaptor(AppDelegate_iOS.self) private var appDelegate
    #endif

    init() {
        LaunchDiag.mark("app.init")
        #if SHOTS
        ShotsServer.start()
        #endif
        LaunchDiag.watchMain()
        #if DEBUG && (os(iOS) || os(macOS))
        if SoundPass.asked { Task { @MainActor in await SoundPass.run() } }
        #endif
        LaunchDoors.resetUserStateIfAsked()
        LaunchDoors.restoreUserStateIfSetAside()
        #if os(iOS) || os(macOS)
        LaunchDoors.resetProductionsIfAsked()
        #endif
        #if os(iOS)
        NavigationTitleFace.install()
        #endif
        DeviceVoices.preload()
        URLCache.shared = URLCache(memoryCapacity: 20_000_000, diskCapacity: 100_000_000)
        let store = AppStore()
        let catalog = CatalogStore()
        #if DEBUG
        let started = LaunchDoors.current.startedCount
        #else
        let started: Int? = nil
        #endif
        let history = started == nil ? ListeningHistory() : Self.scratchHistory("door.history")
        let player = AudioPlayer(history: history)
        player.resolveDetail = { [weak catalog] id in await catalog?.episodeDetail(id) }
        player.resolveArc = { [weak catalog] id in await catalog?.arc(id) }
        player.cardImage = { [weak catalog] episode in
            let series = await catalog?.series([episode.seriesKey]).first
            return LabelView.image(episode.labelItem(series: series))
        }
        let queue = ListeningQueue()
        player.queuedIDs = { [weak queue] in queue?.items ?? [] }
        player.dequeue = { [weak queue] id in queue?.remove(id) }
        queue.onChange = { [weak player] in player?.refreshUpNext() }
        let live = LiveRadio(player: player)
        live.isOnline = { [weak catalog] in catalog?.isOnline ?? true }
        let follows = FollowedSeries()
        let account = AccountStore(history: started == nil ? history : Self.scratchHistory("door.sync"), follows: follows, queue: queue)
        player.onTransport = { [weak live] event in live?.handle(event) }
        let room = SharePlayRoom(player: player) { [weak catalog] id in
            await catalog?.whenReady()
            return await catalog?.episodeDetail(id)
        }
        // From launch, not from data-ready: a SharePlay hand-over cold-launches the app.
        room.start()
        #if os(iOS) || os(macOS)
        let downloads = DownloadStore.live()
        player.localFile = { [weak downloads] id, recording in
            downloads?.localFile(for: id, recording: recording.url)
        }
        _downloads = State(initialValue: downloads)
        #endif
        // Contract §3.5: every store that keeps episode ids or series keys rewrites
        // the ones the catalog moved, on each catalog open and after each sync.
        catalog.onForwarding = { [weak history, weak queue, weak follows] forwarding in
            history?.forward(forwarding)
            queue?.forward(forwarding)
            follows?.forward(forwarding)
            #if os(iOS) || os(macOS)
            downloads.forward(forwarding)
            #endif
        }
        account.forwarding = { [weak catalog] in catalog?.forwarding ?? IDForwarding() }
        if let started { Self.seed(history, count: started, from: catalog) }
        #if os(iOS)
        CarPlayServices.catalog = catalog
        CarPlayServices.player = player
        CarPlayServices.history = history
        CarPlayServices.store = store
        CarPlayServices.downloads = downloads
        CarPlayServices.live = live
        CarPlayServices.follows = follows
        #endif
        #if !os(tvOS)
        IntentBridge.store = store
        IntentBridge.catalog = catalog
        IntentBridge.history = history
        #endif
        _store = State(initialValue: store)
        _catalog = State(initialValue: catalog)
        _history = State(initialValue: history)
        _queue = State(initialValue: queue)
        _follows = State(initialValue: follows)
        _player = State(initialValue: player)
        _live = State(initialValue: live)
        _account = State(initialValue: account)
        _room = State(initialValue: room)
    }

    /// A door's own history: emptied at each launch, so nothing of the owner's is read or changed.
    private static func scratchHistory(_ name: String) -> ListeningHistory {
        let defaults = UserDefaults(suiteName: name) ?? UserDefaults()
        defaults.removePersistentDomain(forName: name)
        return ListeningHistory(defaults: defaults)
    }

    /// APP_STARTED_COUNT: ten minutes into the first of `count` shows Home can name, newest first.
    private static func seed(_ history: ListeningHistory, count: Int, from catalog: CatalogStore) {
        Task { @MainActor [weak catalog] in
            await catalog?.whenReady()
            guard let shelves = await catalog?.homeShelves() else { return }
            var shows = Set<String>()
            let rows = shelves.start.flatMap(\.episodes).filter { shows.insert($0.seriesKey).inserted }
            for (i, row) in rows.prefix(count).enumerated() {
                history.record(row.id, position: 600, duration: 1800, now: Date(timeIntervalSinceNow: -Double(i) * 60))
            }
        }
    }

    /// The living room is dark-first (tvOS-DESIGN §6.1): the TV never follows Light; a door can still ask.
    static func colorScheme(door: String?) -> ColorScheme? {
        #if os(tvOS)
        return door == "light" ? ColorScheme.light : ColorScheme.dark
        #else
        return door.map { $0 == "dark" ? ColorScheme.dark : .light }
        #endif
    }

    var body: some Scene {
        WindowGroup(id: "main") {
            RootView()
                .preferredColorScheme(Self.colorScheme(door: LaunchDoors.current.appearance))
                .environment(store)
                .environment(catalog)
                .environment(history)
                .environment(queue)
                .environment(follows)
                .environment(player)
                .environment(live)
                .environment(account)
                .environment(room)
                #if os(iOS) || os(macOS)
                .environment(downloads)
                .environment(plays)
                .environment(shared)
                .task {
                    await downloads.reconnect()
                    downloads.expireRadio()
                }
                #if DEBUG
                .task { await KokoroBench.runIfAsked() }
                #endif
                #endif
                // Custom-scheme links and Universal Links (applinks:eardrama.org)
                // never route directly: the request lands in the inbox.
                .onOpenURL { url in open(url) }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    if let url = activity.webpageURL { open(url) }
                }
                #if os(iOS) || os(macOS)
                .onContinueUserActivity(CSSearchableItemActionType) { activity in
                    let id = activity.userInfo?[CSSearchableItemActivityIdentifier] as? String
                    if let request = id.flatMap(SpotlightRow.request(forIdentifier:)) { store.post(request) }
                }
                #endif
        }
        #if os(macOS)
        .defaultSize(width: 1180, height: 780)
        .handlesExternalEvents(matching: Set(["*"]))
        .commands {
            GoCommands_macOS(store: store)
            PlaybackCommands_macOS(player: player, store: store, downloads: downloads, room: room, queue: queue)
            RecordingCommands_macOS(player: player)
            CastingCommands_macOS()
            ScriptCommands_macOS(store: store)
            ReaderCommands_macOS()
            HelpCommands_macOS()
        }
        #endif
        #if os(iOS)
        .commands { PadCommands_iOS(store: store, player: player) }
        // The system relaunches the app in the background when a download
        // finishes; recreating the session here replays the delegate
        // callbacks, so the file is in place before the listener returns.
        .backgroundTask(.urlSession(DownloadStore.sessionIdentifier)) { [downloads] in
            await downloads.handleBackgroundEvents()
        }
        #endif
        #if os(macOS)
        WindowGroup(Transcript.label, id: TranscriptRef.windowID, for: TranscriptRef.self) { $ref in
            if let ref {
                TranscriptWindow_macOS(ref: ref)
                    .environment(catalog)
                    .environment(player)
                    .tint(Color.brandSecondary)
            }
        }
        .defaultSize(width: 560, height: 680)
        .restorationBehavior(.disabled)
        WindowGroup("Shared Screen", id: ReadScreenWindow_macOS.id, for: String.self) { $code in
            if let code {
                ReadScreenWindow_macOS(code: code)
                    .tint(Color.brandSecondary)
            }
        }
        .defaultSize(width: 1024, height: 640)
        .restorationBehavior(.disabled)
        WindowGroup("Production", id: ProductionWindow_macOS.id, for: String.self) { $id in
            if let id {
                ProductionWindow_macOS(productionID: id)
                    .environment(plays)
                    .environment(shared)
                    .environment(player)
                    .environment(account)
                    .environment(store)
                    .environment(catalog)
                    .tint(Color.brandSecondary)
            }
        }
        .defaultSize(width: 1360, height: 820)
        .restorationBehavior(.disabled)
        WindowGroup("Script", id: ReaderWindow_macOS.id, for: String.self) { $id in
            if let id {
                ReaderWindow_macOS(scriptID: id)
                    .environment(plays)
                    .environment(store)
                    .environment(account)
                    .environment(player)
                    .environment(catalog)
                    .tint(Color.brandSecondary)
            }
        }
        .defaultSize(width: 1280, height: 800)
        .restorationBehavior(.disabled)
        WindowGroup("Studio", id: StudioWindow_macOS.id, for: StudioWindowValue.self) { $value in
            if let value {
                StudioWindow_macOS(value: value)
                    .environment(plays)
                    .environment(store)
                    .environment(account)
                    .environment(player)
                    .environment(catalog)
                    .tint(Color.brandSecondary)
            }
        }
        .defaultSize(width: 1280, height: 820)
        .restorationBehavior(.disabled)
        // The period radio's own window (RADIOS-DESIGN §10.2).
        Window("Radio", id: RadioWindowID.id) {
            RadioWindow_macOS()
                .environment(store)
                .environment(catalog)
                .environment(player)
                .environment(live)
                .tint(Color.brandSecondary)
        }
        .defaultSize(width: 420, height: 520)
        #endif
    }

    private func open(_ url: URL) {
        // A text file from Files, the share sheet or the Finder: Add a Script opens with it.
        if url.isFileURL {
            store.post(.script(url))
            return
        }
        switch DeepLink.parse(url) {
        #if os(tvOS)
        // The TV plays back only; a link to the make flow opens nothing there, and none waits in the inbox for a later moment.
        case .invite, .parts, .join, .seat, .script, .production: break
        #endif
        case let request?: store.post(request)
        case nil: break
        }
    }
}

/// One entry point, three native view trees (iOS/iPadOS, tvOS, macOS). Each
/// platform branch is EXPLICIT; a bare #else silently gives a new platform the
/// iOS view.
struct RootView: View {
    @Environment(AppStore.self) private var store
    @Environment(CatalogStore.self) private var catalog
    @Environment(AudioPlayer.self) private var player
    @Environment(AccountStore.self) private var account
    @Environment(LiveRadio.self) private var live
    @Environment(\.scenePhase) private var scenePhase
    #if os(iOS) || os(macOS)
    @Environment(PlaysLibrary.self) private var plays
    #endif

    var body: some View {
        platformRoot
            #if DEBUG && SHOTS && (os(iOS) || os(macOS) || os(tvOS))
            .shotsGallery()
            #endif
            .tint(Color.brandSecondary)
            .task { await catalog.start() }
            .task { await account.start(); LaunchDiag.mark("account.start end") }
            #if os(iOS) || os(macOS)
            .task { await plays.relay.kick() }
            #endif
            .onChange(of: scenePhase) { _, phase in
                LaunchDiag.mark("scene.\(phase)")
                if phase == .active { Task { await catalog.refresh() } }
                #if os(iOS) || os(macOS)
                // Relay across time: takes waiting for a receiver are tried again when the app comes forward; a backgrounded app asks nothing.
                plays.relay.setActive(phase == .active)
                if phase == .active { Task { await plays.relay.kick() } }
                #endif
                // Signed in, the app syncs when it comes to the front and when
                // it leaves (iOS-DESIGN §4.10); signed out, this does nothing.
                if phase != .inactive { Task { await account.sync() } }
            }
            // The ONE place the inbox is consumed: deep links and test doors.
            .onChange(of: store.inbox, initial: true) { _, _ in drainInbox() }
            .onChange(of: store.shellReady) { _, _ in drainInbox() }
            #if os(iOS) || os(macOS)
            .task(id: catalog.loadKey) {
                guard catalog.state == .ready else { return }
                SpotlightIndex.syncSeries(await catalog.seriesBrowse(genre: nil, network: nil, decade: nil))
            }
            .onChange(of: plays.store.productions, initial: true) { _, productions in SpotlightIndex.syncDramas(productions) }
            #endif
            #if !os(tvOS)
            .userActivity(NSUserActivityTypeBrowsingWeb, isActive: playing != nil) { activity in
                guard let playing else { return }
                activity.title = playing.title
                activity.webpageURL = playing.url
                activity.persistentIdentifier = playing.persistentID
                activity.isEligibleForHandoff = true
                #if os(iOS)
                activity.isEligibleForPrediction = true
                #endif
            }
            #endif
            .onChange(of: store.isMuted, initial: true) { _, muted in player.isMuted = muted }
            // Test doors (DEBUG builds only; LaunchDoors.current is empty in
            // Release). APP_DOOR_SECONDS bounds the door's activity.
            .task {
                let doors = LaunchDoors.current
                guard !doors.isEmpty, store.openDoorsOnce(doors) else { return }
                if let seconds = doors.doorSeconds {
                    guard (try? await Task.sleep(for: .seconds(seconds))) != nil else { return }
                    NavDiag.mark("door ended after \(seconds) s")
                    player.stop()
                    store.endDoor()
                }
            }
    }

    private var playing: ListenActivity? { player.item.flatMap { ListenActivity.of($0.episode) } }

    private func tuneInNow() async {
        guard case let .ready(day, stations) = await OnAirLoad.load(),
              let on = OnAirNow.pick(day: day, stations: stations, now: Date()) else {
            store.playNotice = "Tonight could not load"
            return
        }
        await on.tuneIn(catalog: catalog, live: live, player: player, muted: store.isMuted)
    }

    private func drainInbox() {
        guard !store.inbox.isEmpty, store.shellReady else { return }
        let play = PlayEpisodeAction(catalog: catalog, player: player, store: store)
        for id in store.drainInbox() { play(id) }
        if store.takeOnAir() { Task { await tuneInNow() } }
    }

    @ViewBuilder private var platformRoot: some View {
        #if os(tvOS)
        ContentView_tvOS()
        #elseif os(macOS)
        ContentView_macOS()
        #elseif os(iOS)
        ContentView_iOS()
        #endif
    }
}
