#if os(tvOS)
import AVKit
import SwiftUI

// The ten-foot app (tvos-platform-patterns, ten-foot-detail-design): a
// sidebar of the top-level verbs, one NavigationStack per tab reset when the
// sidebar leaves it, focus doing the work (only the focused card is bright),
// cards with .card style (never .plain), and Now Playing as a full-screen
// typographic view: in radio the people are the picture.

struct ContentView_tvOS: View {
    @Environment(AppStore.self) private var store
    @Environment(CatalogStore.self) private var catalog
    @Environment(ListeningHistory.self) private var history
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        // tvOS-DESIGN §2.1a: the system sidebar starts collapsed with focus in Home, as the TV app does.
        // APP_FOCUS_PROBE=system (measurement only) leaves the bare TabView, the negative control.
        if LaunchDiag.probe == "system" {
            tabs.onAppear { store.shellReady = true }
        } else {
            SidebarLaunchFocusHost(onAppear: { store.shellReady = true }) { tabs }.ignoresSafeArea()
        }
    }

    private var tabs: some View {
        @Bindable var store = store
        return TabView(selection: Binding(get: { store.selectedTab }, set: { store.selectResettingPrevious($0) })) {
            // tvOS-DESIGN §2.1 (Decisions 075, 092): three entries, Search holding Browse under its field;
            // Stations and Surprise open from Home's hero, and there is no Record (the TV has no microphone).
            Tab(AppTab.home.title, systemImage: AppTab.home.symbol, value: AppTab.home) {
                stack(.home) { ListenScreen_tvOS() }
            }
            Tab(AppTab.search.title, systemImage: AppTab.search.symbol, value: AppTab.search, role: .search) {
                stack(.search) { SearchScreen_tvOS() }
            }
            Tab(AppTab.library.title, systemImage: AppTab.library.symbol, value: AppTab.library) {
                stack(.library) { LibraryScreen_tvOS() }
            }
        }
        .tabViewStyle(.sidebarAdaptable)
        // §3.0: no tint on the TV. A tint colors a focused button's label too, so any light one
        // is white on the system's white plate.
        .tint(nil)
        .fullScreenCover(isPresented: $store.isPlayerPresented) {
            NowPlaying_tvOS().tint(nil)
        }
        // The Top Shelf's Continue items follow the history from any tab.
        .task(id: history.inProgressIDs.joined(separator: "\n") + "#\(catalog.loadKey)") { await publishTopShelf() }
        // Again on the way out, so the shelf has the last time left and a fresh date.
        .onChange(of: scenePhase) { _, phase in
            if phase == .background { Task { await publishTopShelf() } }
        }
    }

    private func publishTopShelf() async {
        guard catalog.state == .ready else { return }
        let episodes = await catalog.episodes(Array(history.inProgressIDs.prefix(TopShelfSnapshot.limit)))
        var pageFaces: [String: Face] = [:]
        for episode in episodes {
            if let face = await catalog.episodeDetail(episode.id)?.starFace { pageFaces[episode.id] = face }
        }
        let left = Dictionary(episodes.compactMap { e in
            ResumeCard.card(e, history.entry(for: e.id))?.leftText.map { (e.id, $0) }
        }, uniquingKeysWith: { first, _ in first })
        LaunchDiag.mark("topshelf.publish begin")
        TopShelfSnapshot.publish(episodes, pageFaces: pageFaces, left: left)
        LaunchDiag.mark("topshelf.publish end")
    }

    private func stack<Root: View>(_ tab: AppTab, @ViewBuilder root: () -> Root) -> some View {
        NavigationStack(path: store.path(for: tab)) {
            VStack(spacing: 0) {
                OfflineLine()
                // Home's row rides in its hero's top clearance, so the board reaches the top of the screen.
                if tab != .home { NowPlayingEntry_tvOS() }
                root().modifier(ClipUnderHeader_tvOS(rowAbove: tab != .home))
            }
                .routeDestinations_tvOS()
        }
    }
}

/// Scrolled content never slides under the Now Playing row or the offline line (tvOS-DESIGN §5.4). With neither there
/// is nothing to slide under, and the page is never cut anywhere else: a root that clipped to its safe area sliced
/// every shelf 60 pt above the bottom edge and the focused button at the margin (audit F4, 2026-12-26).
private struct ClipUnderHeader_tvOS: ViewModifier {
    /// The Now Playing row stands over this page (every tab but Home).
    let rowAbove: Bool
    @Environment(AudioPlayer.self) private var player
    @Environment(CatalogStore.self) private var catalog

    func body(content: Content) -> some View {
        content.clipShape(OpenBelow(headed: (rowAbove && player.item != nil) || !catalog.isOnline))
    }

    private nonisolated struct OpenBelow: Shape {
        let headed: Bool
        /// Past every screen edge; the top only while nothing heads the page.
        func path(in rect: CGRect) -> Path {
            let far: CGFloat = 1000
            let top = headed ? 0 : far
            return Path(CGRect(x: rect.minX - far, y: rect.minY - top, width: rect.width + 2 * far, height: rect.height + top + far))
        }
    }
}

/// The way back to Now Playing (tvOS-DESIGN §5.4): heads every tab's root
/// while an episode is loaded and opens the player on it as it is.
private struct NowPlayingEntry_tvOS: View {
    @Environment(AudioPlayer.self) private var player
    @Environment(AppStore.self) private var store

    var body: some View {
        if let item = player.item {
            HStack {
                // At the trailing edge: the tab bar's pill holds the leading one.
                Spacer(minLength: 300)
                Button {
                    store.isPlayerPresented = true
                } label: {
                    Label {
                        Text(verbatim: item.episode.displayTitle).lineLimit(1)
                    } icon: {
                        Image(systemName: player.isPlaying ? "waveform" : "pause.fill")
                    }
                    .font(TypeRamp.bodyStrong)
                }
                .accessibilityLabel("Now playing: \(item.episode.displayTitle), \(item.episode.seriesName)")
                .accessibilityHint("Opens the player")
            }
            .padding(.bottom, Spacing.s3)
            .focusSection()
        }
    }
}

private struct RouteDestinations_tvOS: ViewModifier {
    func body(content: Content) -> some View {
        content.navigationDestination(for: Route.self) { route in
            switch route {
            case let .series(key): SeriesScreen_tvOS(key: key).id(route)
            case let .episode(id): EpisodeScreen_tvOS(id: id).id(route)
            case let .person(id): PersonScreen_tvOS(id: id).id(route)
            case .account: AccountScreen_tvOS()
            case .surprise: SurpriseScreen_tvOS()
            case .stations: RadioScreen_tvOS()
            case let .drama(pid): FinishedDramaScreen(id: pid)
            case .invitation: EmptyView()
            case let .readRoom(code), let .readScreen(code): ReadScreenHost(code: code)
            case .readPair: ReadPairHost()
            case .classPage, .classCasting, .parts: EmptyView()
            }
        }
        .navigationDestination(for: SharedPlayRoute.self) { SharedPlayScreen_tvOS(route: $0) }
        .navigationDestination(for: LibraryRoute.self) { route in
            // History is the one Library place a TV pushes.
            if route == .history { HistoryScreen_tvOS() }
        }
    }
}

extension View {
    fileprivate func routeDestinations_tvOS() -> some View { modifier(RouteDestinations_tvOS()) }
}

// MARK: - Home (was Listen)

private struct ListenScreen_tvOS: View {
    @Environment(CatalogStore.self) private var catalog
    @Environment(ListeningHistory.self) private var history
    @Environment(AppStore.self) private var app
    @Environment(AudioPlayer.self) private var player
    @Environment(LiveRadio.self) private var radio
    @State private var day: HomeDay?
    @State private var pickedYear: Int?
    @State private var shelves: HomeShelves
    @State private var loaded = false
    @State private var continuing: [EpisodeRow]
    @State private var voices: [PersonRow] = []
    @State private var onAirLoad: OnAirLoad
    @State private var now = Date()
    @State private var onAirSeries: SeriesRow?
    @State private var tuning = false
    @State private var attempt = 0
    @FocusState private var landing: Landing?

    private static let voiceCount = 12
    private static let firstScreen = "home.first"

    /// Where focus lands (H10 part c, tvOS-DESIGN §4.1): Resume's Play, else Listen Live; a screen offline has neither,
    /// so it is the hero's first button that is left.
    private enum Landing: Hashable { case resume, resumeSecond, listen, stations }

    /// Home from disk (H10): the evening, the stations, the Continue rows and the chips the last Home drew, there
    /// before the catalog and the network are, so the first focus is on content at once.
    init() {
        let now = Date()
        LaunchDiag.mark("home.init begin")
        let kept = HomeSnapshotStore.shared.read().rows(now: now)
        _shelves = State(initialValue: kept?.shelves ?? HomeShelves())
        _continuing = State(initialValue: kept?.continuing ?? [])
        _onAirLoad = State(initialValue: OnAirLoad.kept(now: now) ?? .loading)
        LaunchDiag.mark("home.init snapshot=\(kept != nil) continuing=\(kept?.continuing.count ?? 0)")
    }

    /// The half-heard episodes, most recent first.
    private var continuingShown: [EpisodeRow] {
        history.inProgressIDs.compactMap { id in continuing.first { $0.id == id } }
    }

    /// The Resume row: the two most recently heard half-heard episodes, from different shows (Decision 105).
    private var resume: [ResumeCard] { HomeStarted.row(continuingShown, width: 1920, tv: true) { history.entry(for: $0) } }

    private var landingTarget: Landing {
        guard catalog.isOnline else { return .stations }
        return resume.isEmpty ? .listen : .resume
    }

    /// A show at most once per Home (WEB-DESIGN §4.2r rule 5), in the order On the air, Resume, Start a show, the night.
    private var rows: (start: [HomeChip], above: Set<String>) {
        var hero: Set<String> = onAir.map { [GrammarSlot.seriesKey($0.episode.id)] } ?? []
        hero.formUnion(resume.map(\.episode.seriesKey))
        let start = HomeShows.chips(shelves.start, above: hero)
        return (start.chips, start.seen)
    }

    private var onAir: OnAirNow? {
        if case let .ready(day, stations) = onAirLoad { return OnAirNow.pick(day: day, stations: stations, now: now) }
        return nil
    }

    private struct Key: Hashable { let date: String; let attempt: Int }

    var body: some View {
        Group {
            if catalog.state == .unavailable {
                CatalogUnavailableView()
            } else if loaded || onAir != nil || !continuingShown.isEmpty || !shelves.start.isEmpty {
                ScrollViewReader { scroll in
                ScrollView(.vertical) {
                    LazyVStack(alignment: .leading, spacing: TV.rowGap) {
                        let rows = rows
                        // The first screen is the hero and one row, whole: what follows starts below the glass.
                        VStack(alignment: .leading, spacing: resume.isEmpty ? TV.rowGap : Spacing.s6) {
                            hero.overlay(alignment: .topTrailing) { NowPlayingEntry_tvOS() }
                            if resume.isEmpty { dial } else { resumeShelf }
                        }
                        .frame(minHeight: 1020, alignment: .top)
                        .id(Self.firstScreen)
                        if !resume.isEmpty { dial }
                        HomeChipShelf_tvOS(title: "Start a show", chips: rows.start)
                        TodaysScene_tvOS()
                        if !voices.isEmpty {
                            TVShelf(title: "Most heard voices") {
                                ForEach(voices) { VoiceLink(row: $0) }
                                Button("All Voices") { app.openBrowseVoices() }
                            }
                        }
                        nightShelf(skipping: rows.above)
                        if let day, let shown = day.years.shown(picked: pickedYear) {
                            DayStrip_tvOS(model: day, year: shown) { pickedYear = $0 }
                        }
                    }
                    .padding(.bottom, 60)
                }
                .defaultFocus($landing, landingTarget)
                // The hero and Resume are one screen: the focus scroll alone slid the kicker under the Now Playing row.
                .onChange(of: landing) { _, to in
                    if to != nil { withAnimation { scroll.scrollTo(Self.firstScreen, anchor: .top) } }
                }
                }
            } else {
                ProgressView()
            }
        }
        .onAppear { LaunchDiag.mark("home.appear target=\(landingTarget) rows=\(continuing.count)") }
        .onChange(of: landing) { _, new in LaunchDiag.mark("home.focus \(String(describing: new))") }
        .background { SidebarLaunchAnchor { landing = landingTarget } }
        .task(id: Key(date: RadioClock.localDate(now), attempt: attempt)) {
            LaunchDiag.mark("onair.refresh begin")
            onAirLoad = await OnAirLoad.refreshed(over: onAirLoad, now: now)
            LaunchDiag.mark("onair.refresh end ready=\(onAir != nil)")
        }
        .task {
            while !Task.isCancelled {
                guard (try? await Task.sleep(for: .seconds(15))) != nil else { return }
                now = Date()
            }
        }
        .task(id: "\(onAir?.episode.id ?? "")#\(catalog.loadKey)") {
            guard let key = onAir.map({ GrammarSlot.seriesKey($0.episode.id) }) else { onAirSeries = nil; return }
            onAirSeries = HomeShows.heroShow(found: await catalog.series([key]).first, previous: onAirSeries, key: key)
        }
        .task(id: catalog.loadKey) {
            guard catalog.state == .ready else { return }
            let loadedDay = await HomeDay.load(catalog)
            shelves = await catalog.homeShelves()
            HomeSnapshotStore.shared.update { $0.setRows(shelves: shelves, now: Date()) }
            day = loadedDay.years.years.isEmpty ? nil : loadedDay
            voices = await catalog.voices(limit: Self.voiceCount)
            loaded = true
            LaunchDiag.mark("home.loaded")
        }
        .task(id: history.inProgressIDs.joined(separator: "\n") + "#\(catalog.loadKey)") {
            guard catalog.state == .ready else { return }
            continuing = await catalog.episodes(Array(history.inProgressIDs.prefix(30)))
            HomeSnapshotStore.shared.update { $0.setRows(continuing: continuing, now: Date()) }
        }
    }

    /// §4.1: with nothing on the air, this day's busiest year, its first show with a picture.
    private func lead(_ day: HomeDay?) -> HomeDay.Show? {
        guard let day, let peak = day.years.peak else { return nil }
        let shows = day.night(peak).shows
        return shows.first { $0.series.windowArt != nil } ?? shows.first
    }

    private var fallbackLeadID: String? { onAir == nil ? lead(day)?.id : nil }

    private func heroLabel(_ on: OnAirNow) -> LabelItem {
        var label = onAirSeries?.labelItem ?? LabelItem(kind: .series, name: on.episode.series, genre: onAirSeries?.genre)
        label.tickYear = on.tickYear
        return label
    }

    @ViewBuilder private var hero: some View {
        if let on = onAir {
            let listening = on.isLive(radio)
            let label = heroLabel(on)
            TVHero(kicker: "On the air \u{00B7} \(on.kicker)", title: onAirSeries?.name ?? on.episode.series,
                   subtitle: HomeShows.heroTitle(on.episode.title, id: on.episode.id),
                   facts: [on.minutesInText(now)],
                   genre: onAirSeries?.genre, art: onAirSeries?.windowArt, pictureName: on.episode.series,
                   years: onAirSeries?.yearCounts, clearance: TV.rootClearance, label: label,
                   pictureHeight: resume.isEmpty ? TV.heroPicture : TV.heroPictureOverShelf,
                   bottom: resume.isEmpty ? 56 : Spacing.s6) {
                if catalog.isOnline {
                    Button {
                        if listening {
                            on.stopListening(live: radio, player: player)
                        } else {
                            tuning = true
                            Task {
                                await on.tuneIn(catalog: catalog, live: radio, player: player, muted: app.isMuted)
                                tuning = false
                            }
                        }
                    } label: {
                        Label(listening ? "Listening Live" : "Listen Live",
                              systemImage: listening ? "waveform" : "dot.radiowaves.left.and.right")
                    }
                    .focused($landing, equals: .listen)
                    .disabled(tuning)
                    .accessibilityIdentifier("listen-live")
                }
                Button { app.push(Route.stations) } label: { Label("All Stations", systemImage: "radio") }
                    .focused($landing, equals: .stations)
                Button { app.push(Route.surprise) } label: { Label("Surprise", systemImage: "shuffle") }
            }
        } else if let show = lead(day), let day, let peak = day.years.peak {
            TVHero(kicker: "This day in radio", title: show.series.name, subtitle: show.episode.displayTitle,
                   facts: [day.nightHeading(peak), show.episode.durationText], genre: show.series.genre,
                   art: show.series.windowArt, years: show.series.yearCounts, clearance: TV.rootClearance,
                   label: show.series.labelItem) {
                heroActions(show.episode)
            }
        } else {
            TVHero(title: "Ear Drama", genre: nil, art: nil, clearance: TV.rootClearance) {
                Button { app.push(Route.stations) } label: { Label("All Stations", systemImage: "radio") }
                    .focused($landing, equals: catalog.isOnline ? .listen : .stations)
                Button { app.push(Route.surprise) } label: { Label("Surprise", systemImage: "shuffle") }
            }
        }
    }

    /// Plays the episode from where it stopped and opens the player; one already on the player just opens it.
    private func play(_ episode: EpisodeRow) {
        LaunchDiag.mark("press.play \(episode.id)")
        if player.item?.episode.id == episode.id {
            app.isPlayerPresented = true
        } else {
            PlayEpisodeAction(catalog: catalog, player: player, store: app)(episode.id, presentPlayer: true)
        }
    }

    @ViewBuilder private func heroActions(_ episode: EpisodeRow) -> some View {
        Button { play(episode) } label: {
            Label("Play", systemImage: "play.fill")
        }
        .focused($landing, equals: .listen)
        NavigationLink(value: Route.episode(episode.id)) { Text("Details") }
        Button { app.push(Route.stations) } label: { Label("All Stations", systemImage: "radio") }
            .focused($landing, equals: .stations)
        Button { app.push(Route.surprise) } label: { Label("Surprise", systemImage: "shuffle") }
    }

    /// Resume: up to two wide cards, then History. Select plays; held Select opens or removes (tvOS-DESIGN §4.1).
    private var resumeShelf: some View {
        TVShelf(title: "Resume") {
            ForEach(Array(resume.enumerated()), id: \.element.episode.id) { index, card in
                let episode = card.episode
                Button { play(episode) } label: {
                    TVWideCard(art: episode.seriesWindowArt, name: episode.seriesName, genre: episode.seriesGenre,
                               top: episode.seriesName, title: episode.displayTitle, foot: card.leftText,
                               progress: history.progress(for: episode.id))
                }
                .buttonStyle(.card)
                .focused($landing, equals: index == 0 ? .resume : .resumeSecond)
                .contextMenu {
                    Button { app.push(Route.episode(episode.id)) } label: { Label("Open Episode", systemImage: "info.circle") }
                    Button(role: .destructive) { history.remove(episode.id) } label: {
                        Label("Remove from History", systemImage: "trash")
                    }
                }
                .accessibilityIdentifier("home-resume")
            }
            NavigationLink(value: LibraryRoute.history) {
                Label("History", systemImage: "clock")
                    .font(TypeRamp.bodyStrong)
                    .frame(width: 360, height: TV.wideCard.height)
            }
            .buttonStyle(.card)
            .accessibilityIdentifier("home-history")
        }
    }

    /// The dial (§4.2r rule 2): every genre station as a label, its name and the show on now; a press tunes in.
    /// The hero holds All Stations and Surprise.
    @ViewBuilder private var dial: some View {
        if case let .ready(_, stations) = onAirLoad {
            let entries = DialEntry.entries(stations, now: now)
            if !entries.isEmpty {
                TVShelf {
                    ForEach(entries) { entry in
                        let listening = radio.station == entry.station.genre
                        Button {
                            guard let on = entry.on else { return }
                            if listening {
                                on.stopListening(live: radio, player: player)
                            } else {
                                Task { await on.tuneIn(catalog: catalog, live: radio, player: player, muted: app.isMuted) }
                            }
                        } label: {
                            VStack(spacing: Spacing.s2) {
                                StationMark(station: entry.station, year: entry.year, side: 140)
                                Text(verbatim: entry.station.name).font(TypeRamp.bodyStrong).lineLimit(1)
                                DialShow_tvOS(show: entry.show ?? "")
                            }
                            .frame(width: 240)
                            .padding(.vertical, Spacing.s3)
                        }
                        .buttonStyle(.card)
                        .disabled(entry.on == nil)
                        .accessibilityLabel(entry.show.map { "\(listening ? "Listening live to" : "Listen live to") \(entry.station.name): \($0)" }
                                            ?? "\(entry.station.name): nothing on")
                    }
                }
            }
        }
    }

    /// That night's shows, one row of wide cards under their own heading, pictures first.
    @ViewBuilder private func nightShelf(skipping above: Set<String>) -> some View {
        let peak = day?.years.shown(picked: pickedYear)
        let night = peak.flatMap { day?.night($0) }
        let others = night?.shows.filter { $0.id != fallbackLeadID && !above.contains($0.series.key) } ?? []
        let shows = others.filter { $0.series.windowArt != nil } + others.filter { $0.series.windowArt == nil }
        if !shows.isEmpty, let day, let peak, let night {
            VStack(alignment: .leading, spacing: Spacing.s6) {
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s4) {
                    Text(verbatim: day.nightHeading(peak)).font(TypeRamp.sectionHeader).foregroundStyle(Color.brandText).lineLimit(1).fixedSize()
                    if night.singles > 0 {
                        Text(verbatim: countText(night.singles, "single recording", "single recordings"))
                            .font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted).lineLimit(1).fixedSize()
                    }
                }
                .accessibilityAddTraits(.isHeader)
                TVShelf {
                    ForEach(shows) { show in
                        NavigationLink(value: Route.episode(show.episode.id)) {
                            TVWideCard(art: show.series.windowArt, name: show.series.name, genre: show.series.genre,
                                       title: show.series.name, sub: show.episode.displayTitle, foot: show.episode.durationText)
                        }
                        .buttonStyle(.card)
                        .contextMenu { QueueMenuItem(episodeID: show.episode.id) }
                    }
                }
            }
        }
    }
}

/// The show on a station, drawn under the focused one only; the line is always held, so nothing moves.
private struct DialShow_tvOS: View {
    let show: String
    @Environment(\.isFocused) private var focused

    var body: some View {
        Text(verbatim: show).font(TypeRamp.caption).lineLimit(1).opacity(focused ? 1 : 0)
    }
}

/// Start a show on the TV: a row of choices over a shelf of first-episode tiles. Press opens
/// the episode, where Play is the first focus (tvOS-DESIGN §2.1).
private struct HomeChipShelf_tvOS: View {
    let title: String
    let chips: [HomeChip]
    @Environment(CatalogStore.self) private var catalog
    @State private var picked: String?
    @State private var series: [String: SeriesRow] = [:]

    var body: some View {
        if let on = chips.first(where: { $0.id == picked }) ?? chips.first {
            VStack(alignment: .leading, spacing: Spacing.s2) {
                SectionHead(title: chips.count == 1 ? "\(title): \(on.title)" : title) { EmptyView() }
                if chips.count > 1 {
                    ScrollView(.horizontal) {
                        HStack(spacing: Spacing.s4) {
                            ForEach(chips) { chip in
                                Button { picked = chip.id } label: {
                                    if chip.id == on.id {
                                        Label(chip.title, systemImage: "checkmark")
                                    } else {
                                        Text(verbatim: chip.title)
                                    }
                                }
                                .accessibilityAddTraits(chip.id == on.id ? .isSelected : [])
                            }
                        }
                        .padding(.vertical, Spacing.s2)
                    }
                    .scrollClipDisabled()
                    .scrollIndicators(.hidden)
                    .focusSection()
                }
                TVShelf {
                    ForEach(on.episodes) { episode in
                        TileLink(value: Route.episode(episode.id), series: row(episode),
                                 facts: [episode.displayTitle, episode.lengthLabel].compactMap { $0 })
                    }
                }
            }
            .task(id: on.id) {
                let rows = await catalog.series(Array(Set(on.episodes.map(\.seriesKey))))
                series = Dictionary(rows.map { ($0.key, $0) }, uniquingKeysWith: { first, _ in first })
            }
        }
    }

    private func row(_ episode: EpisodeRow) -> SeriesRow {
        series[episode.seriesKey] ?? SeriesRow(key: episode.seriesKey, name: episode.seriesName, genre: episode.seriesGenre,
                                               firstDate: nil, lastDate: nil, networks: [], episodeCount: 0,
                                               face: episode.seriesFace, picture: episode.seriesPicture)
    }
}

/// The day across the years (R11c): the strip and its legend, under the shows it counts.
private struct DayStrip_tvOS: View {
    let model: HomeDay
    let year: Int
    let pick: (Int) -> Void

    var body: some View {
        let day = model.years
        VStack(alignment: .leading, spacing: Spacing.s3) {
            SectionHead(title: "This day in radio") {
                HStack(spacing: Spacing.s4) {
                    Text(verbatim: "\(countText(day.count, "surviving broadcast", "surviving broadcasts")) \u{00B7} \(countText(day.years.count, "year", "years"))").foregroundStyle(Color.brandTextMuted)
                    Menu {
                        ForEach(day.years.map(\.year), id: \.self) { y in
                            Button { pick(y) } label: {
                                if y == year { Label(String(y), systemImage: "checkmark") } else { Text(verbatim: String(y)) }
                            }
                        }
                    } label: { Text(verbatim: "Year \(year)") }
                }
            }
            YearStrip(day: day, selected: year, height: DayBoard.stripHeight)
        }
    }
}

// MARK: - Search (Decision 092: the field over Browse's scopes and pickers; was Browse, was Series)

private struct SearchScreen_tvOS: View {
    @Environment(CatalogStore.self) private var catalog
    @State private var query = ""
    @State private var results = SearchResults()
    @State private var answered = ""
    @State private var series: [SeriesRow]?
    @State private var fieldBase: [SeriesRow] = []
    @State private var facets: (genres: [String], networks: [String], decades: [Int]) = ([], [], [])
    @State private var filters = SearchFilters()
    @State private var queryCounts: SearchFacetCounts?
    @State private var singles = false
    @State private var shown = BrowseScreenPage.size
    // APP_BROWSE_SCOPE (DEBUG) opens Browse on a scope, for a frame of the Plays shelves.
    @State private var scope: BrowseScope = LaunchDoors.current.browseScope.flatMap(BrowseScope.init(rawValue:)) ?? .shows
    @State private var fieldOpen = false
    @State private var azFrom: String?
    @Environment(AppStore.self) private var store

    private struct Key: Hashable { let genre: String?; let network: String?; let decade: Int?; let sort: SeriesSort; let load: Int }
    private struct SearchKey: Hashable { let query: String; let filters: SearchFilters }

    private var searching: Bool { !query.trimmingCharacters(in: .whitespaces).isEmpty }
    private var filtersNow: SearchFilters { filters }
    private var genre: String? { get { filters.genre } nonmutating set { filters.genre = newValue } }
    private var decade: Int? { get { filters.decade } nonmutating set { filters.decade = newValue } }
    private var sort: SeriesSort { filters.sort }

    var body: some View {
        Group {
            if catalog.state == .unavailable {
                CatalogUnavailableView()
            } else if searching && scope == .shows {
                searchResults
            } else if let series {
                ScrollView(.vertical) {
                    VStack(alignment: .leading, spacing: Spacing.s4) {
                        Picker("Search", selection: $scope) {
                            ForEach(BrowseScope.offered, id: \.self) { Text($0.title).tag($0) }
                        }
                        .pickerStyle(.segmented)
                        .fixedSize()
                        if scope == .dramas {
                            FinishedBrowse(matching: query)
                        } else if scope == .plays {
                            PlaysBrowse_tvOS(matching: query)
                        } else if scope == .voices {
                            VoicesBrowse(matching: query)
                        } else {
                            results(series)
                        }
                    }
                    .padding(.top, TV.rootClearance)
                    .padding(.bottom, 60)
                }
            } else {
                ProgressView()
            }
        }
        // §2.1a: a cold `search` link holds the anchor until the page is drawn, then the system picks its first stop.
        .background { SidebarLaunchAnchor { if series != nil { SidebarLaunchAnchor.View.current?.release() } } }
        .task(id: catalog.loadKey) { facets = await catalog.browseFacets() }
        .task(id: Key(genre: genre, network: filters.network, decade: decade, sort: sort, load: catalog.loadKey)) {
            guard catalog.state == .ready else { return }
            series = await catalog.seriesBrowse(genre: genre, network: filters.network, decade: decade, sort: sort)
        }
        .task(id: Key(genre: nil, network: nil, decade: nil, sort: sort, load: catalog.loadKey)) {
            guard catalog.state == .ready else { return }
            fieldBase = await catalog.seriesBrowse(genre: nil, network: nil, decade: nil, sort: sort)
        }
        .onChange(of: Key(genre: genre, network: filters.network, decade: decade, sort: sort, load: singles ? 1 : 0)) {
            shown = BrowseScreenPage.size
            azFrom = nil
        }
        .searchable(text: $query, prompt: "Titles, people, spoken words")
        .onChange(of: store.pendingSearch, initial: true) { _, q in
            guard let q else { return }
            query = q
            store.pendingSearch = nil
        }
        .onChange(of: store.pendingFilters, initial: true) { _, f in
            guard let f else { return }
            // A link's script is not offered here: a TV holds no script to read.
            filters = SearchFilters(genre: f.genre, network: f.network, decade: f.decade, sort: f.sort); scope = .shows
            store.pendingFilters = nil
        }
        .task(id: SearchKey(query: query, filters: filtersNow)) {
            let q = query
            guard (try? await Task.sleep(for: .milliseconds(300))) != nil else { return }
            let asked = q.trimmingCharacters(in: .whitespaces).isEmpty ? nil : await catalog.search(q, filters: filtersNow, scripted: [])
            results = asked?.results ?? SearchResults()
            queryCounts = asked?.counts
            answered = q
        }
        .onChange(of: store.pendingBrowseDramas, initial: true) { _, asked in
            guard asked else { return }
            scope = .dramas
            store.pendingBrowseDramas = false
        }
        .onChange(of: store.pendingBrowseVoices, initial: true) { _, asked in
            guard asked else { return }
            scope = .voices
            store.pendingBrowseVoices = false
        }
    }

    /// Words on the Shows scope: the results as shelves under the pickers, narrowed by them (People only while no
    /// filter is set).
    private var searchResults: some View {
        let filtered = filtersNow.isSet
        return ScrollView(.vertical) {
            LazyVStack(alignment: .leading, spacing: TV.rowGap) {
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    Picker("Search", selection: $scope) {
                        ForEach(BrowseScope.offered, id: \.self) { Text($0.title).tag($0) }
                    }
                    .pickerStyle(.segmented)
                    .fixedSize()
                    HStack(spacing: Spacing.s6) {
                        Spacer()
                        filterControls
                    }
                    .focusSection()
                }
                let split = ShowLine.partition(results.series)
                if !split.shows.isEmpty {
                    TVShelf(title: "Shows") {
                        ForEach(split.shows) { TileLink(value: Route.series($0.key), series: $0) }
                    }
                }
                if !split.singles.isEmpty {
                    TVShelf(title: "Single recordings") {
                        ForEach(split.singles) { TileLink(value: Route.series($0.key), series: $0) }
                    }
                }
                if !filtered, !results.people.isEmpty {
                    TVShelf(title: "People") {
                        ForEach(results.people) { row in
                            NavigationLink(value: Route.person(row.id)) {
                                TVFace(art: row.person.art, name: row.person.name, line: PersonRowLabel.count(row.episodes))
                            }
                            .buttonStyle(TVBareButtonStyle())
                        }
                    }
                }
                if let aired = results.aired, !aired.episodes.isEmpty {
                    TVShelf(title: aired.title, lazy: true) {
                        ForEach(aired.episodes) { TVEpisodeLink(episode: $0) }
                    }
                }
                if !results.episodes.isEmpty {
                    TVShelf(title: "Episodes", lazy: true) {
                        ForEach(results.episodes) { TVEpisodeLink(episode: $0) }
                    }
                }
                if !results.transcript.isEmpty {
                    TVShelf(title: Transcript.label, lazy: true) {
                        let words = Transcript.searchWords(query)
                        ForEach(results.transcript) { TranscriptHitCard_tvOS(episode: $0, words: words) }
                    }
                }
                if answered != query {
                    ProgressView().frame(maxWidth: .infinity).padding(.top, Spacing.s6)
                } else if results.isEmpty(ignoringPeople: filtered) {
                    EmptyState(filtered ? FilterPanel.emptyText(query: query) : "No matches for “\(query)”",
                               systemImage: filtered ? "line.3.horizontal.decrease.circle" : "magnifyingglass",
                               action: filtered ? .init(title: FilterPanel.clearTitle) { filters = FilterPanel.cleared(filters) } : nil)
                        .frame(height: 360)
                        .frame(maxWidth: .infinity)
                }
            }
            .padding(.top, TV.rootClearance)
            .padding(.bottom, 60)
        }
    }

    private var filterControls: some View {
        let counts = searching ? queryCounts : (fieldBase.isEmpty ? nil : SearchNarrowing.browseCounts(fieldBase, filtersNow, scripted: []))
        return HStack(spacing: Spacing.s6) {
            FiltersControl(filters: $filters, genres: facets.genres, decades: facets.decades, networks: facets.networks,
                           counts: counts, scriptOffered: false)
        }
    }

    @ViewBuilder private func results(_ all: [SeriesRow]) -> some View {
        let shows = all.filter { ShowLine.isShow($0.episodeCount) }
        let lesser = all.filter { !ShowLine.isShow($0.episodeCount) }
        let listed = singles ? lesser : shows
        let field = ShowLine.decadeField(fieldBase.filter { ShowLine.isShow($0.episodeCount) }
            .map { (genre: $0.genre, first: $0.firstDate, last: $0.lastDate) })
        HStack(alignment: .firstTextBaseline, spacing: Spacing.s6) {
            Text(verbatim: singles ? countText(lesser.count, "single recording", "single recordings")
                 : countText(shows.count, "show", "shows"))
                .font(TypeRamp.bodyStrong)
            Spacer()
            filterControls
            if !field.genres.isEmpty {
                Button { fieldOpen.toggle() } label: {
                    Label("By Decade", systemImage: fieldOpen ? "chevron.up" : "chevron.down")
                }
            }
            if singles || !lesser.isEmpty {
                Button(singles ? countText(shows.count, "show", "shows")
                       : countText(lesser.count, "single recording", "single recordings")) { singles.toggle() }
            }
        }
        .focusSection()
        if fieldOpen, !field.genres.isEmpty {
            GenreField(field: field, genre: genre, decade: decade) { g, d in genre = g; decade = d }
                .focusSection()
            if field.none > 0 {
                Text(verbatim: "\(field.none.formatted()) with no genre")
                    .font(TypeRamp.caption)
                    .foregroundStyle(Color.brandTextMuted)
            }
        }
        if listed.isEmpty {
            EmptyState(FilterPanel.emptyText(query: ""), systemImage: "line.3.horizontal.decrease.circle",
                       action: .init(title: FilterPanel.clearTitle) { filters = FilterPanel.cleared(filters) })
        } else if sort == .name {
            // A to Z (§4.2): a letter starts the list there. Scroll on the TV follows focus, so a
            // scrollTo is undone at once, and the letter's tiles may not be drawn to take focus.
            let letters = Grammar.azLetters(listed.map { $0.sortName ?? $0.name })
            let groups = Dictionary(grouping: listed) { Grammar.azLetter($0.sortName ?? $0.name) }
            let start = azFrom.flatMap { letters.firstIndex(of: $0) } ?? 0
            LetterRow(letters: letters, current: letters.isEmpty ? nil : letters[start]) { azFrom = $0 }
            LazyVStack(alignment: .leading, spacing: Spacing.s6) {
                ForEach(letters[start...], id: \.self) { l in
                    VStack(alignment: .leading, spacing: Spacing.s3) {
                        Text(verbatim: l).font(TypeRamp.sectionHeader).foregroundStyle(Color.brandText)
                        ShowGrid(items: groups[l] ?? []) { row, width in
                            TileLink(value: Route.series(row.key), series: row, width: width)
                        }
                    }
                }
            }
        } else {
            ShowGrid(items: Array(listed.prefix(shown))) { row, width in
                TileLink(value: Route.series(row.key), series: row, width: width)
            }
            if listed.count > shown {
                Button("Show More") { shown += BrowseScreenPage.size }
            }
        }
    }
}

private struct SeriesScreen_tvOS: View {
    let key: String
    @Environment(CatalogStore.self) private var catalog
    @Environment(FollowedSeries.self) private var follows
    @Environment(ListeningHistory.self) private var history
    @Environment(AudioPlayer.self) private var player
    @Environment(AppStore.self) private var store
    @State private var page: SeriesPage??
    @FocusState private var playFocused: Bool
    /// The history row the shelves are narrowed to (tvOS-DESIGN §4.3h).
    @State private var openRun: Int?
    @FocusState private var runRow: Int?
    @FocusState private var runCard: String?

    var body: some View {
        Group {
            switch page {
            case .none: CatalogWait { ProgressView() }
            case .some(.none): EmptyState("Show not found", systemImage: "questionmark.square.dashed")
            case let .some(.some(page)): content(page)
            }
        }
        .task(id: PageIdentity.taskID(key, load: catalog.loadKey)) {
            page = nil
            openRun = nil
            guard catalog.state == .ready else { return }
            page = .some(await catalog.seriesPage(key))
        }
    }

    private func content(_ page: SeriesPage) -> some View {
        let series = page.series
        let opens = page.runs.map { Grammar.runEpisodes($0, page.episodes) }
        let narrowed = openRun.flatMap { i in opens.indices.contains(i) && !opens[i].isEmpty ? i : nil }
        let on = follows.isFollowing(series.key)
        let episodes = page.seasons.flatMap(\.episodes)
        let ids = Set(episodes.map(\.id))
        let resume = history.inProgressIDs.first(where: ids.contains)
        let kicker = [series.genre.map(GenreDisplay.name), series.network].compactMap { $0 }
            .joined(separator: " \u{00B7} ")
        return ScrollView(.vertical) {
            LazyVStack(alignment: .leading, spacing: TV.rowGap) {
                TVHero(kicker: kicker, title: series.name, facts: SeriesHead.facts(series), genre: series.genre,
                       art: series.lead, years: series.yearCounts, label: series.labelItem) {
                    // §4.3: Play is the first focus stop; only the focused control is bright.
                    if let first = resume ?? episodes.first?.id {
                        Button {
                            if player.item?.episode.id == first {
                                store.isPlayerPresented = true
                            } else {
                                PlayEpisodeAction(catalog: catalog, player: player, store: store)(first, presentPlayer: true)
                            }
                        } label: {
                            Label(resume == nil ? "Play" : "Resume", systemImage: "play.fill")
                        }
                        .focused($playFocused)
                    }
                    Button { follows.toggle(series.key) } label: {
                        Label(on ? "Following" : "Follow", systemImage: on ? "checkmark" : "plus")
                    }
                    if let genre = series.genre {
                        Button(GenreDisplay.name(genre)) { store.openSearch(genre: genre) }
                            .accessibilityLabel("Search \(GenreDisplay.name(genre))")
                    }
                }
                if let about = page.about {
                    SeriesAboutBlock_tvOS(about: about, title: series.name)
                }
                if !page.runs.isEmpty {
                    // tvOS has no disclosure: the rows stand open, each a focus stop, bright when focused, so the page scrolls to it.
                    VStack(alignment: .leading, spacing: Spacing.s2) {
                        Text("Broadcast history").font(TypeRamp.sectionHeader)
                        ForEach(Array(page.runs.enumerated()), id: \.offset) { i, run in
                            if opens[i].isEmpty {
                                TranscriptParagraph_tvOS(text: Grammar.runLine(run))
                            } else {
                                Button {
                                    openRun = i
                                    // The shelf must be drawn before a card can take focus.
                                    Task { @MainActor in runCard = opens[i].first?.id }
                                } label: {
                                    VStack(alignment: .leading, spacing: 0) {
                                        Text(verbatim: Grammar.runLine(run))
                                            .font(narrowed == i ? TypeRamp.bodyStrong : TypeRamp.body)
                                        Text(verbatim: countText(run.count ?? 0, "episode", "episodes"))
                                            .font(TypeRamp.caption)
                                    }
                                    .frame(maxWidth: 1400, alignment: .leading)
                                }
                                .focused($runRow, equals: i)
                                .accessibilityAddTraits(narrowed == i ? .isSelected : [])
                            }
                        }
                    }
                    .focusSection()
                }
                if let i = narrowed {
                    VStack(alignment: .leading, spacing: Spacing.s2) {
                        Button("All episodes") {
                            openRun = nil
                            Task { @MainActor in runRow = i }
                        }
                        .focusSection()
                        shelf(Grammar.runLine(page.runs[i]), opens[i])
                    }
                } else {
                    ForEach(page.seasons) { season in
                        shelf(season.season ?? "Undated", season.episodes)
                    }
                }
            }
            .padding(.bottom, 60)
        }
        .defaultFocus($playFocused, true)
        .background { SidebarLaunchAnchor { playFocused = true } }
    }

    private func shelf(_ title: String, _ episodes: [EpisodeRow]) -> some View {
        TVShelf(title: title, lazy: true) {
            Text(verbatim: countText(episodes.count, "episode", "episodes")).foregroundStyle(Color.brandTextMuted)
        } content: {
            ForEach(episodes) { episode in
                NavigationLink(value: Route.episode(episode.id)) { TVDateCard(episode: episode) }
                    .buttonStyle(.card)
                    .contextMenu { QueueMenuItem(episodeID: episode.id) }
                    .focused($runCard, equals: episode.id)
            }
        }
    }
}

// MARK: - A person (withPerson, tvOS-DESIGN §4.11)

private struct PersonScreen_tvOS: View {
    let id: String
    @Environment(CatalogStore.self) private var catalog
    @State private var page: PersonPage??
    @State private var shows: [String: SeriesRow] = [:]
    @State private var newestFirst = false

    var body: some View {
        Group {
            switch page {
            case .none: CatalogWait { ProgressView() }
            case .some(.none): EmptyState("Person not found", systemImage: "questionmark.square.dashed")
            case let .some(.some(page)):
                let groups = page.groups(newestFirst: newestFirst)
                ScrollView(.vertical) {
                    LazyVStack(alignment: .leading, spacing: TV.rowGap) {
                        TVHero(title: page.person.name,
                               facts: [page.person.years, PersonRowLabel.count(page.episodes.count),
                                       groups.count > 1 ? countText(groups.count, "show", "shows") : nil],
                               genre: nil, art: page.person.art, round: true,
                               years: PersonShows.yearCounts(page.episodes),
                               label: LabelItem(kind: .person, name: page.person.name, first: PersonShows.span(page.episodes).first,
                                                last: PersonShows.span(page.episodes).last)) {
                            if page.episodes.count > 1 {
                                Picker("Order", selection: $newestFirst) {
                                    Text("Oldest first").tag(false)
                                    Text("Newest first").tag(true)
                                }
                                .pickerStyle(.menu)
                            }
                        }
                        if groups.count > 1 {
                            TVShelf(title: "Shows") {
                                ForEach(groups.sorted { $0.episodes.count > $1.episodes.count }) { group in
                                    let tile = PersonShows.tile(shows[group.seriesKey], key: group.seriesKey,
                                                                name: group.seriesName, episodes: group.episodes)
                                    TileLink(value: Route.series(group.seriesKey), series: tile,
                                             facts: [tile.yearSpan ?? "Undated", countText(group.episodes.count, "episode", "episodes")])
                                }
                            }
                        }
                        ForEach(groups) { group in
                            TVShelf(title: group.seriesName, lazy: true) {
                                Text(verbatim: countText(group.episodes.count, "episode", "episodes")).foregroundStyle(Color.brandTextMuted)
                            } content: {
                                ForEach(group.episodes) { item in
                                    NavigationLink(value: Route.episode(item.id)) {
                                        TVDateCard(episode: item.episode, note: item.rolesLine.isEmpty ? nil : item.rolesLine)
                                    }
                                    .buttonStyle(.card)
                                }
                            }
                        }
                    }
                    .padding(.bottom, 60)
                }
            }
        }
        .task(id: PageIdentity.taskID(id, load: catalog.loadKey)) {
            page = nil
            guard catalog.state == .ready else { return }
            let loaded = await catalog.personPage(id)
            page = .some(loaded)
            if let loaded {
                let keys = Array(Set(loaded.episodes.map(\.episode.seriesKey)))
                shows = Dictionary(uniqueKeysWithValues: await catalog.series(keys).map { ($0.key, $0) })
            }
        }
    }
}

// MARK: - Episode detail

private struct EpisodeScreen_tvOS: View {
    let id: String
    @Environment(ListeningHistory.self) private var history
    @Environment(CatalogStore.self) private var catalog
    @Environment(AudioPlayer.self) private var player
    @Environment(AppStore.self) private var store
    @State private var detail: EpisodeDetail??
    @State private var show: SeriesRow?
    @State private var night: [EpisodeRow] = []
    @State private var creditsOpen = false
    @State private var transcriptOpen = false
    @State private var shareOpen = false
    @FocusState private var playFocused: Bool

    var body: some View {
        Group {
            switch detail {
            case .none: CatalogWait { ProgressView() }
            case .some(.none): EmptyState("Episode not found", systemImage: "questionmark.square.dashed")
            case let .some(.some(detail)): content(detail)
            }
        }
        .task(id: PageIdentity.taskID(id, load: catalog.loadKey)) {
            detail = nil
            show = nil
            guard catalog.state == .ready else { return }
            let loaded = await catalog.episodeDetail(id)
            if let loaded { show = await catalog.series([loaded.episode.seriesKey]).first }
            detail = .some(loaded)
            night = []
            if let loaded { night = await catalog.sameDay(loaded.episode.airDate, including: loaded.episode.id) }
        }
    }

    private func content(_ detail: EpisodeDetail) -> some View {
        let episode = detail.episode
        let play = PlayEpisodeAction(catalog: catalog, player: player, store: store)
        let genre = show?.genre ?? episode.seriesGenre
        let onAir = Grammar.onAirOf(detail.credits)
        return ScrollView(.vertical) {
            VStack(alignment: .leading, spacing: TV.rowGap) {
                TVHero(kicker: episode.seriesName, title: ItemLead.episodeTitle(episode),
                       facts: Grammar.episodeFacts(date: episode.airDate.map { AirDate.display($0) }, airTime: episode.broadcast?.airTime,
                                                   network: episode.network, sponsor: episode.broadcast?.backer ?? detail.sponsor, length: nil, season: episode.season,
                                                   title: episode.title, number: episode.number),
                       genre: genre, art: nil, pictureName: episode.seriesName, years: show?.yearCounts,
                       markYear: episode.airDate.flatMap { Int($0.prefix(4)) }, label: episode.labelItem(series: show)) {
                    // tvOS auto-focuses Play on Detail (an inversion of the
                    // iOS rule, which never steals focus).
                    Button {
                        // The episode already loaded opens where it is (§4.4).
                        if player.item?.episode.id == episode.id {
                            store.isPlayerPresented = true
                        } else {
                            play(episode.id, presentPlayer: true)
                        }
                    } label: {
                        Label(history.resumePosition(for: episode.id) != nil ? "Resume"
                              : episode.durationText.map { "Play \u{00B7} \($0)" } ?? "Play", systemImage: "play.fill")
                    }
                    .focused($playFocused)
                    .disabled(detail.recordings.isEmpty)
                    QueueToggleButton(episodeID: episode.id)
                    if episode.transcriptURL != nil {
                        Button {
                            transcriptOpen = true
                        } label: {
                            Label(Transcript.label, systemImage: "text.quote")
                        }
                        .accessibilityLabel(Transcript.label)
                    }
                    // §3.6: no share sheet on a TV; the https twin as a code a phone scans.
                    Button {
                        shareOpen = true
                    } label: {
                        Label("Share", systemImage: "qrcode")
                    }
                    .accessibilityIdentifier("episode-share")
                }

                if !catalog.isOnline { OfflineNotice() }

                // The show this episode is one of (owner, 2026-11-09): its picture and name, a card
                // that opens its page, the first stop under the action row.
                NavigationLink(value: Route.series(episode.seriesKey)) {
                    TVWideCard(art: show?.windowArt ?? episode.seriesWindowArt, name: episode.seriesName, genre: genre,
                               top: show.flatMap(SeriesHead.kicker), title: episode.seriesName,
                               sub: show.map { Grammar.eventParts(SeriesHead.facts($0)).joined(separator: " ") })
                }
                .buttonStyle(.card)
                .accessibilityLabel("Show: \(episode.seriesName)")
                .accessibilityIdentifier("episode-show-card")
                .focusSection()

                if !onAir.isEmpty {
                    VStack(alignment: .leading, spacing: Spacing.s3) {
                        SectionHead(title: "On the air") { EmptyView() }
                        OnAirFaces(credits: onAir, genre: genre)
                        PictureCredit(arts: onAir.map(\.art), slot: 72)
                    }
                    .focusSection()
                }

                // withPerson (§4.11): every credited name is a focus stop that pushes the person.
                if !detail.credits.isEmpty {
                    VStack(alignment: .leading, spacing: Spacing.s6) {
                        Button {
                            creditsOpen.toggle()
                        } label: {
                            Label("Cast and credits \u{00B7} \(detail.credits.count.formatted())",
                                  systemImage: creditsOpen ? "chevron.up" : "chevron.down")
                        }
                        if creditsOpen {
                            ForEach(CreditGroups.grouped(detail.credits), id: \.role) { group in
                                VStack(alignment: .leading, spacing: Spacing.s2) {
                                    Text(group.role).font(TypeRamp.bodyStrong)
                                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 520), alignment: .leading)],
                                              alignment: .leading, spacing: Spacing.s3) {
                                        ForEach(group.credits) { credit in
                                            NavigationLink(value: Route.person(credit.personID)) {
                                                Text(credit.line).font(TypeRamp.body)
                                                    .frame(maxWidth: .infinity, alignment: .leading)
                                            }
                                            .disabled(credit.personID.isEmpty)
                                        }
                                    }
                                }
                            }
                        }
                    }
                    .focusSection()
                }

                if !night.isEmpty {
                    NightSchedule(rows: night, current: episode.id)
                }

                if detail.recordings.count > 1 {
                    VersionsSection_tvOS(detail: detail)
                }

                if let rightsLine = detail.rightsLine {
                    Text(rightsLine)
                        .font(TypeRamp.caption)
                        .foregroundStyle(Color.brandTextMuted)
                }
            }
            .padding(.bottom, 60)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .defaultFocus($playFocused, true)
        .background { SidebarLaunchAnchor { playFocused = true } }
        .fullScreenCover(isPresented: $transcriptOpen) {
            if let url = episode.transcriptURL {
                TranscriptScreen_tvOS(title: episode.displayTitle, url: url, episodeID: episode.id)
            }
        }
        .sheet(isPresented: $shareOpen) {
            ShareCodeSheet_tvOS(title: ItemLead.episodeTitle(episode), url: SiteLinks.episode(episode.id))
        }
    }
}

/// Share on the TV (§3.6): the https twin as a QR code, the title, the address as words, and Done,
/// the one control. Menu dismisses it as any sheet.
private struct ShareCodeSheet_tvOS: View {
    let title: String
    let url: URL
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        // Sized to sit inside the system sheet's panel at 1920 by 1080 (tvOS 27): plate 424, words 560.
        HStack(alignment: .center, spacing: 64) {
            Group {
                if let code = ShareCode.image(url.absoluteString) {
                    Image(decorative: code, scale: 1)
                        .interpolation(.none)
                        .resizable()
                        .scaledToFit()
                } else {
                    Color.clear
                }
            }
            .frame(width: 376, height: 376)
            .padding(Spacing.s6)
            .background(Color.white, in: RoundedRectangle(cornerRadius: Radius.card))
            .accessibilityLabel("QR code")
            VStack(alignment: .leading, spacing: Spacing.s6) {
                Text(verbatim: title)
                    .font(TypeRamp.sectionHeader)
                    .lineLimit(3)
                Text(verbatim: ShareCode.shortText(url))
                    .font(TypeRamp.body)
                    .foregroundStyle(Color.brandTextMuted)
                    .fixedSize(horizontal: false, vertical: true)
                Button("Done") { dismiss() }
                    .accessibilityIdentifier("share-done")
            }
            .frame(width: 560, alignment: .leading)
        }
        .padding(48)
    }
}

/// R5 on the TV (§4.4): every copy of the broadcast as a card, the default first; each plays that
/// copy in Now Playing.
private struct VersionsSection_tvOS: View {
    let detail: EpisodeDetail
    @Environment(CatalogStore.self) private var catalog
    @Environment(AudioPlayer.self) private var player
    @Environment(AppStore.self) private var store

    var body: some View {
        let play = PlayEpisodeAction(catalog: catalog, player: player, store: store)
        TVShelf(title: "Recordings", lazy: true) {
            ForEach(Array(detail.recordings.sorted { $0.rank < $1.rank }.enumerated()), id: \.element.id) { index, recording in
                Button {
                    play(detail.episode.id, recording: recording, presentPlayer: true)
                } label: {
                    VStack(alignment: .leading, spacing: Spacing.s1) {
                        Text(verbatim: RecordingLabel.title(recording, position: index + 1))
                            .font(TypeRamp.bodyStrong)
                            .lineLimit(2)
                        Spacer(minLength: 0)
                        let facts = RecordingLabel.facts(recording, isBest: index == 0)
                        if !facts.isEmpty {
                            Text(verbatim: facts)
                                .font(TypeRamp.caption)
                                .foregroundStyle(Color.brandTextMuted)
                                .lineLimit(2)
                        }
                    }
                    .multilineTextAlignment(.leading)
                    .padding(Spacing.s4)
                    .frame(width: TV.dateCard.width, height: 180, alignment: .topLeading)
                    .background(Color.brandSurface)
                }
                .buttonStyle(.card)
                .accessibilityHint("Plays this copy")
            }
        }
    }
}

// MARK: - Search and Library

/// §4.5: the episode's card with the line where the words are said, verbatim.
private struct TranscriptHitCard_tvOS: View {
    let episode: EpisodeRow
    let words: [String]
    @State private var quote: String?

    var body: some View {
        TVEpisodeLink(episode: episode, quote: quote)
            .task(id: episode.id) {
                guard let url = episode.transcriptURL else { return }
                quote = await Transcript.snippet(from: url, words: words)
            }
    }
}

private struct LibraryScreen_tvOS: View {
    @Environment(CatalogStore.self) private var catalog
    @Environment(ListeningHistory.self) private var history
    @Environment(ListeningQueue.self) private var queue
    @Environment(FollowedSeries.self) private var follows
    @Environment(AppStore.self) private var app
    @State private var inProgress: [EpisodeRow]?
    @State private var queued: [EpisodeRow] = []
    @State private var following: [SeriesRow] = []
    @FocusState private var emptyFocused: Bool
    @FocusState private var firstFocused: String?
    @State private var earDramasShow = false

    private struct Key: Equatable { let ids: [String]; let queue: [String]; let load: Int }
    private static let historyFocus = "library.history"

    var body: some View {
        Group {
            if let inProgress {
                ScrollView(.vertical) {
                    LazyVStack(alignment: .leading, spacing: TV.rowGap) {
                        // Listening only on a TV (direction B, owner 2026-11-23): Up next, the shows followed, then the
                        // foot. An empty part is absent; a Library with nothing heads with Browse and takes the focus
                        // (tvOS-DESIGN §7.3a).
                        let upNext = LibraryModel.upNext(started: inProgress.map(\.id), queued: queued.map(\.id))
                        let played = LaunchDoors.current.emptyLibrary ? 0 : history.entries.count
                        if upNext.isEmpty && following.isEmpty && !earDramasShow && played == 0 {
                            EmptyState("Nothing played yet", systemImage: "books.vertical",
                                       action: .init(title: "Search") { app.selectResettingPrevious(.search) },
                                       focus: $emptyFocused)
                                .frame(height: 360)
                                .frame(maxWidth: .infinity)
                        }
                        if !upNext.isEmpty {
                            let startedIDs = Set(inProgress.map(\.id))
                            TVShelf(title: "Up next", lazy: true) {
                                ForEach(inProgress) { episode in
                                    TVEpisodeLink(episode: episode) {
                                        Button(role: .destructive) { history.remove(episode.id) } label: {
                                            Label("Remove from History", systemImage: "trash")
                                        }
                                    }
                                    .focused($firstFocused, equals: episode.id)
                                }
                                ForEach(queued.filter { !startedIDs.contains($0.id) }) { episode in
                                    TVEpisodeLink(episode: episode) { QueueRowMenu(episodeID: episode.id) }
                                        .focused($firstFocused, equals: episode.id)
                                }
                            }
                        }
                        if !following.isEmpty {
                            TVShelf(title: "Shows you follow") {
                                ForEach(following) {
                                    TileLink(value: Route.series($0.key), series: $0).focused($firstFocused, equals: $0.key)
                                }
                            }
                        }
                        SharedEarDramasSection_tvOS(shows: $earDramasShow)
                        if played > 0 {
                            NavigationLink(value: LibraryRoute.history) {
                                HStack {
                                    Label("History", systemImage: "clock.arrow.circlepath")
                                    Spacer()
                                    Text(verbatim: played.formatted())
                                }
                                .frame(width: 560)
                            }
                            .focused($firstFocused, equals: Self.historyFocus)
                            .focusSection()
                        }
                        VStack(alignment: .leading, spacing: Spacing.s4) {
                            SectionHead(title: "Account and preferences") { EmptyView() }
                            AccountRow()
                                .frame(maxWidth: 640, alignment: .leading)
                            RadioFootRow()
                                .frame(maxWidth: 640, alignment: .leading)
                            NavigationLink { ReadPairHost() } label: {
                                Label("Add a Screen", systemImage: "tv")
                            }
                            .frame(maxWidth: 640, alignment: .leading)
                            NavigationLink { TVAboutScreen() } label: {
                                Label("About Ear Drama", systemImage: "info.circle")
                            }
                            .frame(maxWidth: 640, alignment: .leading)
                        }
                        .focusSection()
                    }
                    .padding(.top, TV.rootClearance)
                    .padding(.bottom, 60)
                }
                .defaultFocus($emptyFocused, true)
            } else {
                ProgressView()
            }
        }
        .background {
            // §2.1a: a cold `library` link lands on the first card, or the empty state's button.
            SidebarLaunchAnchor {
                guard let inProgress else { return }
                if let first = inProgress.first?.id ?? queued.first?.id ?? following.first?.key
                    ?? (history.entries.isEmpty || LaunchDoors.current.emptyLibrary ? nil : Self.historyFocus) {
                    firstFocused = first
                } else {
                    emptyFocused = true
                }
            }
        }
        .task(id: Key(ids: history.inProgressIDs, queue: queue.items, load: catalog.loadKey)) {
            guard !LaunchDoors.current.emptyLibrary else { inProgress = []; return }
            queued = await catalog.episodes(queue.items)
            inProgress = await catalog.episodes(history.inProgressIDs)
        }
        .task(id: follows.followedKeys.joined(separator: "\n") + "#\(catalog.loadKey)") {
            following = await catalog.series(follows.followedKeys)
        }
    }
}

/// About Ear Drama on a TV: the site's pages as addresses (a TV has no browser).
private struct TVAboutScreen: View {
    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s6) {
            Text("About Ear Drama").font(TypeRamp.sectionHeader)
            SiteLinkRows()
        }
        .padding(.top, TV.rootClearance)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .padding(.horizontal, 80)
    }
}

// MARK: - Now Playing

/// Full-screen (§5.2a): the hero, the progress line, one row of controls, the people below it.
/// Speed, sleep, and skip are on this screen (R18). Menu dismisses (Back).
private struct NowPlaying_tvOS: View {
    @Environment(AudioPlayer.self) private var player
    @Environment(CatalogStore.self) private var catalog
    @Environment(AppStore.self) private var store
    @State private var transcriptOpen = false
    /// Captions (§4.7a): off by default, remembered; offered only once the transcript's times were read.
    @AppStorage("player.captions") private var captionsOn = false
    @State private var captionTimes = false
    @FocusState private var pauseFocused: Bool
    @State private var radioPrefs = RadioPrefs.shared
    @Environment(\.accessibilityVoiceOverEnabled) private var voiceOver
    @Environment(\.accessibilitySwitchControlEnabled) private var switchControl
    @State private var fader = RadioChrome.Fader(idle: RadioData.bundled?.numbers.chromeIdleS ?? 4)

    /// RADIOS-DESIGN §10.3: the radio at ten feet in the art's place, one focus stop above the transport; Down past
    /// its last control returns to Pause.
    private var radio: some View {
        NowPlayingRadio(bound: CGSize(width: 760, height: TV.radioHeight), tenFoot: true,
                        onExitDown: { pauseFocused = true }) { EmptyView() }
            .focusSection()
    }

    var body: some View {
        if radioPrefs.prefs.on, player.item != nil {
            radioMode
        } else {
            standard
        }
    }

    /// Radio mode at ten feet (RADIOS-DESIGN §4.2, §10.3; tvOS-DESIGN §5.6; R7d): the whole TV is the radio inside the
    /// safe area; the hero text, progress and transport row fade after the idle and return on any press focus would
    /// spend; Menu hides them first and a second Menu leaves. While they are hidden they cannot take focus, so focus
    /// stays on the radio's controls; Down past the radio's last control brings them back on Pause. Stacked always:
    /// the transport is one focus row that needs the screen's width (§4.2 rule 4, "when the band's contents do not
    /// fit"). Focus in the chrome does not hold it here, or it would never fade (focus opens on Pause). The
    /// screensaver is the person's setting, never blocked (§10.3).
    private var radioMode: some View {
        RadioModeStage(chromeShown: !fader.hidden, bandAllowed: false) { size in
            NowPlayingRadio(bound: size, tenFoot: true, onExitDown: {
                fader.wake(.remote, at: Date())
                pauseFocused = true
            }) { EmptyView() }
                .focusSection()
        } top: {
            EmptyView()
        } panel: {
            // §4.2 rule 4 (amended 2026-11-29): on a TV the chrome is compact, the title line over one row of transport
            // and options, so the set keeps the screen; the needle on the dial is the position and the tuning knob seeks.
            VStack(alignment: .leading, spacing: Spacing.s3) {
                if let item = player.item {
                    HStack(alignment: .firstTextBaseline, spacing: Spacing.s4) {
                        Text(item.episode.displayTitle)
                            .font(TypeRamp.sectionHeader)
                            .foregroundStyle(Color.radioInk)
                            .lineLimit(2)
                            .fixedSize(horizontal: false, vertical: true)
                            .layoutPriority(1)
                        EventLine(facts: [item.episode.seriesName] + Grammar.nowPlayingFacts(item.episode))
                            .lineLimit(1)
                    }
                }
                transportRow
            }
            .padding(.top, Spacing.s3)
            // A press that moves focus within the chrome keeps it up; the radio's own presses never wake it.
            .onMoveCommand { _ in fader.wake(.remote, at: Date()) }
        }
        .padding(.horizontal, 90)
        .padding(.vertical, 60)
        .background(Color.radioSurround.ignoresSafeArea())
        .ignoresSafeArea()
        .defaultFocus($pauseFocused, true)
        .onPlayPauseCommand {
            fader.wake(.remote, at: Date())
            player.togglePlayPause()
        }
        .onExitCommand {
            if fader.hidden || RadioChrome.holds(tvFacts) { store.isPlayerPresented = false } else { fader.forceHide() }
        }
        .onChange(of: pauseFocused) { fader.wake(.remote, at: Date()) }
        .onAppear { LaunchDiag.mark("nowplaying.appear"); fader.start(at: Date()) }
        .onDisappear { LaunchDiag.mark("nowplaying.disappear"); fader.stop() }
        .task(id: fader.deadline) {
            guard let due = fader.deadline else { return }
            try? await Task.sleep(for: .seconds(max(0, due.timeIntervalSinceNow)))
            guard !Task.isCancelled else { return }
            fader.tick(at: Date(), held: RadioChrome.holds(tvFacts))
        }
        .onChange(of: RadioChrome.holds(tvFacts)) { _, held in if held { fader.tick(at: Date(), held: true) } }
        .fullScreenCover(isPresented: $transcriptOpen) {
            if let item = player.item, let url = item.episode.transcriptURL {
                TranscriptScreen_tvOS(title: item.episode.displayTitle, url: url, episodeID: item.episode.id)
            }
        }
    }

    private var tvFacts: RadioChrome.Facts {
        var f = RadioChrome.Facts()
        f.voiceOver = voiceOver
        f.switchControl = switchControl
        f.guest = player.isFollowing
        if player.errorMessage != nil { f.phase = .error }
        else if !player.isPlaying { f.phase = .paused }
        else if player.isBuffering { f.phase = .buffering }
        f.online = catalog.isOnline || player.isLocal
        f.sheetOpen = transcriptOpen || store.isSleepMenuPresented
        return f
    }

    private var standard: some View {
        ScrollView(.vertical) {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                controlsPage
                    .containerRelativeFrame(.vertical)
                if let item = player.item {
                    NowPlayingPeople(episode: item.episode) { route in
                        store.isPlayerPresented = false
                        store.push(route)
                    }
                    .padding(.bottom, 60)
                }
            }
        }
        .background(Color.brandBackground.ignoresSafeArea())
        .defaultFocus($pauseFocused, true)
        .onPlayPauseCommand { player.togglePlayPause() }
        .onAppear { LaunchDiag.mark("nowplaying.appear") }
        .onDisappear { LaunchDiag.mark("nowplaying.disappear") }
        .fullScreenCover(isPresented: $transcriptOpen) {
            if let item = player.item, let url = item.episode.transcriptURL {
                TranscriptScreen_tvOS(title: item.episode.displayTitle, url: url, episodeID: item.episode.id)
            }
        }
    }

    /// The first screen: the hero and the controls. The people sit below it.
    private var controlsPage: some View {
        VStack(alignment: .leading, spacing: Spacing.s6) {
            if let item = player.item {
                TVHero(kicker: item.episode.seriesName, title: item.episode.displayTitle,
                       facts: Grammar.nowPlayingFacts(item.episode),
                       genre: item.episode.seriesGenre, art: NowPlayingArt.art(item.episode, item.face),
                       pictureName: item.episode.seriesName,
                       replacement: radioPrefs.prefs.on ? AnyView(radio) : nil) { EmptyView() }
                TranscriptCaptions_tvOS(url: item.episode.transcriptURL, playing: item.recording.url,
                                        shown: captionsOn, hasTimes: $captionTimes)
            }
            Spacer(minLength: 0)
            VStack(alignment: .leading, spacing: Spacing.s2) {
                ProgressView(value: min(player.elapsed, player.duration ?? 1), total: max(player.duration ?? 1, 1))
                    .tint(Color.brandPrimary)
                    .accessibilityLabel("Position")
                TimeLabels()
            }
            transportRow
            FollowingHostNotice()
            if let message = player.errorMessage {
                Label(message, systemImage: "exclamationmark.triangle")
                    .foregroundStyle(Color.semanticError)
            } else if !catalog.isOnline {
                OfflineNotice()
            }
            Spacer(minLength: 0)
        }
        .disabled(player.item == nil)
    }

    /// The transport and AirPlay on one line, the options on the next (an arc's last part and a transcript made one
    /// line wider than the safe margins).
    private var transportRow: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            HStack(spacing: Spacing.s4) {
                transport("gobackward.15", label: "Back 15 seconds") { player.skip(by: -AudioPlayer.Skip.back) }
                    .disabled(player.isFollowing)
                transport(player.isPlaying ? "pause.fill" : "play.fill", label: player.isPlaying ? "Pause" : "Play") {
                    player.togglePlayPause()
                }
                .focused($pauseFocused)
                transport("goforward.30", label: "Forward 30 seconds") { player.skip(by: AudioPlayer.Skip.forward) }
                    .disabled(player.isFollowing)
                Spacer(minLength: Spacing.s6)
                RoutePicker_tvOS()
                    .frame(width: 88, height: 88)
            }
            // Labeled while the line fits the safe margins, icon-only when the options outgrow it.
            ViewThatFits(in: .horizontal) {
                optionsRow
                optionsRow.labelStyle(.iconOnly)
            }
        }
        .lineLimit(1)
        .focusSection()
    }

    private var optionsRow: some View {
        HStack(spacing: Spacing.s3) {
            SpeedMenu()
            SleepButton()
            LevelToggle()
            RadioMenu()
            if let item = player.item {
                PlayerQueueButton(episodeID: item.episode.id)
            }
            ListenTogetherButton()
            NextStoryButton()
            if captionTimes {
                Button { captionsOn.toggle() } label: {
                    Label("Captions", systemImage: captionsOn ? "captions.bubble.fill" : "captions.bubble")
                }
                .accessibilityValue(captionsOn ? "On" : "Off")
            }
            if player.item?.episode.transcriptURL != nil {
                Button {
                    transcriptOpen = true
                } label: {
                    Label(Transcript.label, systemImage: "text.quote")
                }
                .accessibilityLabel(Transcript.label)
            }
        }
        .fixedSize(horizontal: true, vertical: false)
    }

    /// One size for all three (§5.2a): the circle is the system's, the glyph sits in one frame.
    private func transport(_ symbol: String, label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.title2)
                .frame(width: 88, height: 88)
        }
        .buttonBorderShape(.circle)
        .accessibilityLabel(label)
    }
}

/// The system's audio output picker (AVKit): the Apple TV's own speakers, a
/// HomePod, or another AirPlay speaker, never a custom device list.
private struct RoutePicker_tvOS: UIViewRepresentable {
    /// Focus puts a white plate behind the glyph, which `tintColor` alone leaves white on white.
    final class InkedPicker: AVRoutePickerView {
        override func didUpdateFocus(in context: UIFocusUpdateContext, with coordinator: UIFocusAnimationCoordinator) {
            super.didUpdateFocus(in: context, with: coordinator)
            let ink: UIColor = context.nextFocusedView?.isDescendant(of: self) == true ? .black : .white
            tintColor = ink
            activeTintColor = ink
        }
    }

    func makeUIView(context: Context) -> InkedPicker {
        let view = InkedPicker()
        view.routePickerButtonStyle = .plain
        view.prioritizesVideoDevices = false
        // §5.2a: the system style draws its glyph black on this page.
        view.tintColor = .white
        view.activeTintColor = .white
        return view
    }

    func updateUIView(_ uiView: InkedPicker, context: Context) {}
}
// MARK: - Launch focus (tvOS-DESIGN §2.1a)

/// The TabView inside a hosting controller that can answer the focus engine at launch. tvOS hands the
/// `sidebarAdaptable` sidebar first focus, and while the sidebar is open Home's items are not in the focus tree, so no
/// SwiftUI focus API reaches them; the sidebar keeps focus about 8 s, until its own timer. UIKit honors a focus request
/// only from an environment containing the focused item; this controller contains the sidebar and Home, so the moment
/// the sidebar takes focus without a press it names Home's `SidebarLaunchAnchor` as its preferred environment for one
/// update. Focus in the content collapses the sidebar into its pill, and the anchor hands focus to Home's default.
///
/// Only the app's own objects cross into the hosted tree. Copying the whole outer `EnvironmentValues` replaced the
/// hosting controller's own bridge values with the outer host's, and a push made during the launch hand-off then
/// drew over Home without removing it (Stations over Home's Continue row, 1.3.6 on Ben Bedroom).
struct SidebarLaunchFocusHost<Content: View>: UIViewControllerRepresentable {
    @Environment(AppStore.self) private var store
    @Environment(CatalogStore.self) private var catalog
    @Environment(ListeningHistory.self) private var history
    @Environment(ListeningQueue.self) private var queue
    @Environment(FollowedSeries.self) private var follows
    @Environment(AudioPlayer.self) private var player
    @Environment(LiveRadio.self) private var live
    @Environment(AccountStore.self) private var account
    @Environment(SharePlayRoom.self) private var room
    @Environment(\.colorScheme) private var colorScheme
    let onAppear: () -> Void
    @ViewBuilder let content: () -> Content

    func makeUIViewController(context: Context) -> SidebarLaunchFocusController {
        let controller = SidebarLaunchFocusController(rootView: root())
        controller.onAppear = onAppear
        return controller
    }

    func updateUIViewController(_ controller: SidebarLaunchFocusController, context: Context) {
        controller.onAppear = onAppear
        controller.rootView = root()
    }

    private func root() -> AnyView {
        AnyView(content()
            .environment(store).environment(catalog).environment(history).environment(queue)
            .environment(follows).environment(player).environment(live).environment(account).environment(room)
            .environment(\.colorScheme, colorScheme)
            .tint(Color.brandSecondary))
    }
}

private nonisolated struct SidebarLaunchNote: @unchecked Sendable {
    let value: Notification
    init(_ value: Notification) { self.value = value }
}

final class SidebarLaunchFocusController: UIHostingController<AnyView> {
    private weak var preferred: (any UIFocusEnvironment)?
    private var observer: (any NSObjectProtocol)?
    private var retries: Task<Void, Never>?
    private var finished = false
    var onAppear: (() -> Void)?

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        onAppear?()
    }

    override var preferredFocusEnvironments: [any UIFocusEnvironment] {
        preferred.map { [$0] } ?? super.preferredFocusEnvironments
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .clear
        observer = NotificationCenter.default.addObserver(forName: UIFocusSystem.didUpdateNotification, object: nil,
                                                          queue: .main) { [weak self] note in
            let box = SidebarLaunchNote(note)
            MainActor.assumeIsolated { self?.focusDidUpdate(box.value) }
        }
        // The hand-off is for launch only: past 5 s the sidebar keeps whatever the system gives it.
        retries = Task { @MainActor [weak self] in
            try? await Task.sleep(for: .seconds(5))
            self?.finish("timeout")
        }
    }

    override func pressesBegan(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
        if presses.contains(where: { $0.type == .menu }) { finish("menu") }
        super.pressesBegan(presses, with: event)
    }

    private func focusDidUpdate(_ note: Notification) {
        guard !finished, let context = note.userInfo?[UIFocusSystem.focusUpdateContextUserInfoKey] as? UIFocusUpdateContext,
              let next = context.nextFocusedItem else { return }
        // A swipe has a heading; the system's own launch focus has none.
        if !context.focusHeading.isEmpty { finish("swipe"); return }
        if Self.inSidebar(next) {
            DispatchQueue.main.async { [weak self] in self?.takeBack() }
        } else if !(next is SidebarLaunchAnchor.View) {
            finish("content")
        }
    }

    private func takeBack(attempt: Int = 1) {
        guard !finished, let window = view.window, let system = UIFocusSystem.focusSystem(for: window),
              let focused = system.focusedItem, Self.inSidebar(focused) else { return }
        // A launch straight into a page (Top Shelf, a deep link) takes Home's anchor out of the window; the page's own
        // anchor may still be drawing, so ask again before giving up.
        guard let anchor = SidebarLaunchAnchor.View.current, anchor.window === window, anchor.holds else {
            if attempt < 20 {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { [weak self] in self?.takeBack(attempt: attempt + 1) }
            } else {
                finish("no anchor")
            }
            return
        }
        preferred = anchor
        system.requestFocusUpdate(to: self)
        system.updateFocusIfNeeded()
        preferred = nil
        let held = system.focusedItem === anchor
        LaunchDiag.mark("launchfocus.takeback \(attempt) held=\(held)")
        if !held, attempt < 20 {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { [weak self] in self?.takeBack(attempt: attempt + 1) }
        }
    }

    private func finish(_ why: String) {
        guard !finished else { return }
        finished = true
        retries?.cancel()
        if let observer { NotificationCenter.default.removeObserver(observer) }
        observer = nil
        SidebarLaunchAnchor.View.launchOver = true
        SidebarLaunchAnchor.View.current?.release()
        LaunchDiag.mark("launchfocus.done \(why)")
    }

    private static func inSidebar(_ item: any UIFocusItem) -> Bool {
        var environment: (any UIFocusEnvironment)? = item
        while let current = environment {
            if current is UICollectionView { return true }
            environment = current.parentFocusEnvironment
        }
        return false
    }
}

/// A plain view behind Home that holds focus once, at launch, for `SidebarLaunchFocusController`: focus here collapses
/// the sidebar and puts Home's items in the focus tree, and `onHeld` (Home's FocusState) moves focus to its default.
/// It is never focusable again after that, and it draws nothing.
struct SidebarLaunchAnchor: UIViewRepresentable {
    let onHeld: () -> Void

    final class View: UIView {
        static weak var current: View?
        /// Set when the launch hand-off ends: an anchor drawn after it never takes focus.
        static var launchOver = false
        private(set) var holds = true
        var onHeld: (() -> Void)?
        private var handing: Task<Void, Never>?

        override var canBecomeFocused: Bool { holds && !Self.launchOver }

        override func didMoveToWindow() {
            super.didMoveToWindow()
            if window != nil, holds, !Self.launchOver { View.current = self }
        }

        override func didUpdateFocus(in context: UIFocusUpdateContext, with coordinator: UIFocusAnimationCoordinator) {
            super.didUpdateFocus(in: context, with: coordinator)
            if context.nextFocusedItem === self {
                // Home may still be drawing its first frame: ask again until focus has moved on.
                handing = Task { @MainActor [weak self] in
                    for _ in 0..<50 {
                        guard let self, self.isFocused else { return }
                        self.onHeld?()
                        try? await Task.sleep(for: .milliseconds(100))
                    }
                }
            } else if context.previouslyFocusedItem === self {
                release()
            }
        }

        func release() {
            handing?.cancel()
            guard holds else { return }
            holds = false
            if isFocused { setNeedsFocusUpdate() }
        }
    }

    func makeUIView(context: Context) -> View {
        let view = View()
        view.onHeld = onHeld
        return view
    }

    func updateUIView(_ view: View, context: Context) {
        view.onHeld = onHeld
    }
}
#endif
