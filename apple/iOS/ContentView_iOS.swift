#if os(iOS)
import SwiftUI

/// iPhone and iPad: one TabView whose style adapts (a tab bar on iPhone, a
/// sidebar on iPad), one NavigationStack per tab, and the shared destination
/// registry on every stack. iOS-DESIGN §3.1 (Decision 092): four tabs at every
/// width, Home, Search, Record, Library, Search holding Browse's filters under
/// its field; Stations and Surprise are pushes from Home, never tabs, so the
/// Duo's strip shows nothing twice.
struct ContentView_iOS: View {
    @Environment(AppStore.self) private var store
    @Environment(PlaysLibrary.self) private var plays
    @State private var pageHeight: CGFloat = .infinity

    var body: some View {
        @Bindable var store = store
        TabView(selection: $store.selectedTab) {
            Tab(AppTab.home.title, systemImage: AppTab.home.symbol, value: AppTab.home) {
                stack(.home) { ListenScreen() }
            }
            Tab(AppTab.search.title, systemImage: AppTab.search.symbol, value: AppTab.search, role: .search) {
                stack(.search) { SearchScreen() }
            }
            Tab(AppTab.record.title, systemImage: AppTab.record.symbol, value: AppTab.record) {
                stack(.record) { RecordScreen() }
            }
            Tab(AppTab.library.title, systemImage: AppTab.library.symbol, value: AppTab.library) {
                stack(.library) { LibraryScreen() }
            }
        }
        .tabViewStyle(.sidebarAdaptable)
        .environment(\.pageHeight, pageHeight)
        .onGeometryChange(for: CGFloat.self) { $0.size.height + $0.safeAreaInsets.top + $0.safeAreaInsets.bottom } action: { pageHeight = $0 }
        .modifier(PlayerAccessory())
        .modifier(HapticFeedback_iOS())
        .modifier(PlayerPresenter())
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
            store.selectedTab = .record
            store.push(PlayRoute.production(made.id))
            #if DEBUG
            // APP_READER_ALONG=1: then the production page's Read Along (LaunchDoors).
            if ProcessInfo.processInfo.environment["APP_READER_ALONG"] == "1" {
                try? await Task.sleep(for: .seconds(2))
                store.reading = ReaderTarget(scriptID: made.scriptID, studio: .along(made.id))
            }
            #endif
        }
        .task(id: store.openProduction) {
            guard let id = store.openProduction else { return }
            store.openProduction = nil
            store.selectedTab = .record
            store.push(PlayRoute.production(id))
        }
        .modifier(OwnDoors())
        .voicesStepAtLaunch()
        .fullScreenCover(item: $store.reading) { target in
            NavigationStack { ScriptReaderView(scriptID: target.scriptID, startLine: target.line, studio: target.studio) }
        }
        .onAppear { NavDiag.watchKeyboard() }
        #if DEBUG
        .onAppear { ScrollDoor.openIfAsked() }
        #endif
    }

    private func stack<Root: View>(_ tab: AppTab, @ViewBuilder root: () -> Root) -> some View {
        NavigationStack(path: store.path(for: tab)) {
            root().routeDestinations()
        }
        .modifier(MiniPlayerInset())
    }
}

/// Now Playing's presentation (iOS-DESIGN §5.3, Decision 080): the sheet at compact width, the whole window as two
/// panes at regular width. The width is read once, when the player opens; a fold or a resize while it is open
/// changes its layout, never its presentation, so the player is never dismissed under the person.
private struct PlayerPresenter: ViewModifier {
    @Environment(AppStore.self) private var store
    @Environment(\.horizontalSizeClass) private var width
    @State private var shown: PlayerPresentation?

    func body(content: Content) -> some View {
        content
            .sheet(isPresented: binding(.sheet)) {
                PlayerSheet_iOS()
                    .presentationDragIndicator(.visible)
            }
            .fullScreenCover(isPresented: binding(.panes)) {
                PlayerSheet_iOS(panes: true)
            }
            .onChange(of: store.isPlayerPresented, initial: true) { _, open in
                if open, shown == nil { shown = PlayerPresentation.on(width) }
                if !open { shown = nil }
            }
    }

    private func binding(_ which: PlayerPresentation) -> Binding<Bool> {
        Binding(get: { store.isPlayerPresented && shown == which },
                set: { if !$0, shown == which { store.isPlayerPresented = false } })
    }
}

/// The mini player as the tab bar's own accessory on iOS 26.1 and later (iOS-DESIGN §5.2): the system places it, gives
/// it the glass and the scroll-edge fade, and insets every scroll view for it. `isEnabled` keeps the TabView's identity
/// when playback starts, which the 26.0 form did not (§10.1). In a short window (a phone on its side) the tab bar
/// minimizes on a scroll down and the accessory joins it in one row.
private struct PlayerAccessory: ViewModifier {
    @Environment(AudioPlayer.self) private var player
    @Environment(AppStore.self) private var store
    @Environment(\.verticalSizeClass) private var height

    func body(content: Content) -> some View {
        if #available(iOS 26.1, *) {
            content
                .tabViewBottomAccessory(isEnabled: player.item != nil && !store.isCasting) { MiniPlayerAccessory_iOS() }
                .tabBarMinimizeBehavior(height == .compact ? .onScrollDown : .automatic)
        } else {
            content
        }
    }
}

/// Before iOS 26.1 the mini player sits inside each tab's stack, above the tab bar (the 26.0 accessory would change the
/// TabView's identity when playback starts and reset every tab's stack). The offline line sits here on every iOS
/// (iOS-DESIGN §7.2).
private struct MiniPlayerInset: ViewModifier {
    @Environment(AudioPlayer.self) private var player
    @Environment(CatalogStore.self) private var catalog
    @Environment(AppStore.self) private var store

    @State private var barHeight: CGFloat = 0

    /// The bar's height where it is drawn here; a card's breathing room above the accessory, which the system already
    /// insets for; else the system's own.
    private var bottomMargin: CGFloat? {
        if barHeight > 0 { return MiniPlayerInsetRule.scrollMargin(barHeight: barHeight) }
        return player.item != nil ? Spacing.s3 : nil
    }

    /// The player draws here only where the tab bar cannot carry it.
    private var playerHere: Bool {
        if #available(iOS 26.1, *) { return false }
        return player.item != nil && !store.isCasting
    }

    /// The inset alone left the last rows of every list under the bar (iPhone 12, 2026-10-31: Library's
    /// Take-down row and Stations' schedule line could not be scrolled into view), so the bar's measured
    /// height is also the scroll views' bottom margin.
    func body(content: Content) -> some View {
        content
            .contentMargins(.bottom, bottomMargin, for: .scrollContent)
            .safeAreaInset(edge: .bottom, spacing: 0) {
                if playerHere || !catalog.isOnline || (player.item == nil && store.playNotice != nil) {
                    VStack(spacing: 0) {
                        OfflineLine()
                        PlayNoticeLine_iOS()
                        if playerHere {
                            MiniPlayer_iOS()
                                .padding(.vertical, Spacing.s2)
                        }
                    }
                    .background(.regularMaterial)
                    .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { barHeight = $0 }
                } else {
                    Color.clear.frame(height: 0)
                        .onAppear { barHeight = 0 }
                }
            }
    }
}

/// The phone's haptics (iOS-DESIGN §6.5), named through `Haptic` only:
/// selection on a tab change, success on a finished download, error with the
/// player's error line or "Download failed".
private struct HapticFeedback_iOS: ViewModifier {
    @Environment(AppStore.self) private var store
    @Environment(AudioPlayer.self) private var player
    @Environment(DownloadStore.self) private var downloads

    func body(content: Content) -> some View {
        content
            .sensoryFeedback(Haptic.selection.feedback, trigger: store.selectedTab)
            .sensoryFeedback(trigger: downloads.records.mapValues(\.state)) { old, new in
                Haptic.forDownloads(from: old, to: new)?.feedback
            }
            .sensoryFeedback(trigger: player.errorMessage) { old, new in
                Haptic.forError(from: old, to: new)?.feedback
            }
            .sensoryFeedback(trigger: store.playNotice) { old, new in
                Haptic.forError(from: old, to: new)?.feedback
            }
            .onChange(of: player.item?.episode.id) { _, _ in store.playNotice = nil }
    }
}

#endif
