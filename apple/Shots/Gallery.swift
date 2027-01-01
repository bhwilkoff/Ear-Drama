#if DEBUG && SHOTS && (os(iOS) || os(macOS))
import SwiftUI

/// The capture build's screens that no launch door reaches (APP_SHOW, tools/shots.json): each is pushed or presented the
/// way the app does it, with invented data. An unknown name is said in full view, so a typing mistake is refused and
/// never reads as Home.
struct Gallery: ViewModifier {
    @Environment(AppStore.self) private var store
    @Environment(CatalogStore.self) private var catalog
    @Environment(PlaysLibrary.self) private var plays
    @Environment(AudioPlayer.self) private var player
    @State private var sheet: Sheet?
    @State private var production: (Production, PlayScript)?
    @State private var unknown: String?
    @State private var transcript: EpisodeRow?
    @State private var room: RoomReaderModel?
    @State private var reader: ReaderModel?
    @State private var soundPack: SoundPackStore?
    #if os(macOS)
    @Environment(\.openWindow) private var openWindow
    #endif
    private static let name = ProcessInfo.processInfo.environment["APP_SHOW"]

    func body(content: Content) -> some View {
        content
            .overlay {
                if let unknown {
                    Text("NO SUCH SCREEN: \(unknown)").font(.largeTitle).padding().background(.background)
                }
            }
            .sheet(item: $sheet) { $0.body.shotsSheet() }
            .task {
                guard let name = Self.name else { return }
                await catalog.whenReady()
                try? await Task.sleep(for: .seconds(1.5))
                await open(name)
            }
    }

    private func open(_ name: String) async {
        switch name {
        case "PersonScreen": push(.search, Route.person("otrr:801"))
        case "AboutScreen": push(.library, LibraryRoute.about)
        case "UpNextScreen": push(.library, LibraryRoute.upNext)
        case "HistoryScreen": push(.library, LibraryRoute.history)
        case "OnThisDeviceScreen": push(.library, LibraryRoute.device)
        case "PlayProductionsScreen": push(.library, LibraryRoute.yours)
        case "DownloadsScreen": push(.library, DownloadsRoute.place)
        case "PlayScenesScreen": push(.record, PlayRoute.scenes(2))
        case "PartsScreen": push(.record, Route.parts)
        case "PartScreen":
            guard let drama = await made() else { unknown = name; return }
            push(.record, PlayRoute.recording(production: drama.0.id, part: .role("EBEN"), line: nil))
        case "PlayerQueuePane":
            guard let detail = await catalog.episodeDetail(Self.episode) else { unknown = name; return }
            PlayEpisodeAction(catalog: catalog, player: player, store: store)(detail.episode.id)
            try? await Task.sleep(for: .seconds(2))
            present(name)
        case "PeopleSheet", "ReportSheet", "ReportScriptSheet":
            production = await made()
            present(name)
        case "AgeQuestionSheet", "ClassCodeSheet", "ConsentSheet", "InviteSignInSheet", "JoinSheet", "SignInSheet",
             "TranscriptSheet_iOS":
            if name == "TranscriptSheet_iOS" { transcript = await catalog.episodeDetail(Self.episode)?.episode }
            present(name)
        case "ClassPageScreen": push(.record, Route.classPage("C1"))
        case "SchoolApprovalRows": push(.record, Route.classPage("C2"))
        case "CastingBoardScreen": push(.record, Route.classCasting("C1", "P1"))
        case "InviteScreen": push(.record, Route.invitation(ShotsServer.inviteToken))
        case "FinishedDramaScreen": push(.record, Route.drama("d0"))
        case "ReadScreenHost": push(.record, Route.readScreen(ShotsServer.roomCode))
        case "ReadPairHost": push(.record, Route.readPair)
        case "PlayCollectionScreen":
            await plays.load()
            guard let first = (plays.collections?.editor.first ?? plays.collections?.data.first)?.id else { unknown = name; return }
            push(.record, PlayRoute.collection(first))
        case "PlayFiltersSheet":
            await plays.load()
            present(name)
        case "RoomPartsSheet", "RoomPeopleSheet", "RoomScreenSheet", "ReadTakesSheet", "RoomSoundSearch":
            guard let script = try? await plays.script(id: "gut-47826") else { unknown = name; return }
            let session = ReadSession.system()
            do { try await session.join(code: ShotsServer.roomCode, [:]) } catch { unknown = name; return }
            room = RoomReaderModel(session: session, script: script, store: plays.store, publishing: WorkerPlays(api: .shared))
            if name == "RoomSoundSearch" {
                soundPack = SoundPackStore()
                await soundPack?.load()
            }
            present(name)
        case "SeatCardsSheet", "SecondProductionSheet": present(name)
        case "MarkComposeSheet":
            guard let script = try? await plays.script(id: "gut-47826") else { unknown = name; return }
            reader = ReaderModel(script: script, startLine: nil)
            present(name)
        case "CueRecord":
            soundPack = SoundPackStore()
            await soundPack?.load()
            present(name)
        #if os(macOS)
        case "ProductionWindow_macOS":
            guard let drama = await made() else { unknown = name; return }
            openWindow(id: ProductionWindow_macOS.id, value: drama.0.id)
        case "ReaderWindow_macOS": openWindow(id: ReaderWindow_macOS.id, value: ReaderWindow_macOS.value("gut-47826"))
        case "StudioWindow_macOS":
            guard let drama = await made() else { unknown = name; return }
            openWindow(id: StudioWindow_macOS.id,
                       value: StudioWindowValue(target: StudioTarget(production: drama.0.id, part: "role:EBEN"), line: nil))
        case "TranscriptWindow_macOS":
            guard let episode = await catalog.episodeDetail(Self.episode)?.episode, let url = episode.transcriptURL else { unknown = name; return }
            openWindow(id: TranscriptRef.windowID, value: TranscriptRef(title: episode.displayTitle, url: url, episodeID: episode.id))
        case "ReadScreenWindow_macOS": openWindow(id: ReadScreenWindow_macOS.id, value: ShotsServer.roomCode)
        case "RadioWindow_macOS", "RadioFullScreen_macOS":
            guard let detail = await catalog.episodeDetail(Self.episode) else { unknown = name; return }
            PlayEpisodeAction(catalog: catalog, player: player, store: store)(detail.episode.id)
            openWindow(id: RadioWindowID.id)
        #endif
        // Opened by a launch door, then finished by the screen's own `shotsHook`.
        case "WordMeaningSheet", "MarkPopover", "OwnPartPanel", "OwnNameForm", "EarLinePanel", "PanelPresentation",
             "NowPlayingPeople": break
        default: unknown = name
        }
    }

    private static let episode = "suspense|1949-06-09"

    /// An ear drama of the first bundled play, kept only in this capture build.
    private func made() async -> (Production, PlayScript)? {
        guard let script = try? await plays.script(id: "gut-47826"), let made = try? plays.store.create(script) else { return nil }
        return (made, script)
    }

    @ViewBuilder private func sheetBody(_ name: String) -> some View {
        switch name {
        case "AgeQuestionSheet":
            AgeQuestionSheet(years: AgeGate.years(now: Calendar.current.component(.year, from: ShotsServer.now)),
                             cont: { _ in sheet = nil }, cancel: { sheet = nil })
        case "ClassCodeSheet": ClassCodeSheet(name: "Room 7 Radio", code: "ABCD2345")
        case "ConsentSheet":
            ConsentSheet(consent: PlaysConsent(version: "shots", text: "Your recording is shared with the people in this ear drama. You can delete it at any time.",
                                               uploads: true, publishes: false)) { sheet = nil }
        case "InviteSignInSheet": InviteSignInSheet()
        case "JoinSheet": JoinSheet { _ in sheet = nil }
        case "SignInSheet": SignInSheet { sheet = nil }
        case "PeopleSheet":
            if let production { PeopleSheet(production: production.0, script: production.1) }
        case "ReportSheet":
            if let production { ReportSheet(production: production.0, script: production.1, takeID: nil, userID: nil) }
        case "ReportScriptSheet":
            if let production { ReportScriptSheet(production: production.0) { _ in sheet = nil } }
        #if os(iOS)
        case "PlayerQueuePane": PlayerQueuePane()
        case "TranscriptSheet_iOS":
            if let transcript, let url = transcript.transcriptURL { TranscriptSheet_iOS(url: url, episodeID: transcript.id) }
        #endif
        case "PlayFiltersSheet":
            PlayFiltersSheet(rows: plays.rows, facets: FindCore.facets(plays.facets), state: .constant(FindCore.State()))
        case "RoomPartsSheet":
            if let room { RoomPartsSheet(room: room) }
        case "RoomPeopleSheet":
            if let room { RoomPeopleSheet(room: room) }
        case "RoomScreenSheet":
            if let room { RoomScreenSheet(room: room) }
        case "ReadTakesSheet":
            if let room { ReadTakesSheet(room: room) }
        case "RoomSoundSearch":
            if let soundPack { RoomSoundSearch(pack: soundPack, taken: []) { _ in } }
        case "SeatCardsSheet":
            SeatCardsSheet(page: SeatCardsPage(className: "Room 7 Radio", code: "ABCD2345", cards: [
                SeatCard(id: "S1", label: "Sam Rivera", pin: "4821"), SeatCard(id: "S2", label: "Maya Chen", pin: "9057"),
                SeatCard(id: "S3", label: "Noah Brooks", pin: "3316")])) { sheet = nil }
        case "SecondProductionSheet": SecondProductionSheet()
        case "MarkComposeSheet":
            if let reader {
                MarkComposeSheet(model: reader, compose: MarkCompose(kind: .note, words: "a tender attachment", text: "Say this slowly."))
            }
        case "CueRecord":
            if let cue = soundPack?.cues.first { shotsCueRecord(cue) }
        default: Text("NO SUCH SCREEN: \(name)")
        }
    }

    /// The sheet's view is built here, from the state just loaded: a `sheet` closure can still see the values of the
    /// last drawing (all nil), and the sheet came up empty.
    private func present(_ name: String) { sheet = Sheet(name: name, body: AnyView(sheetBody(name))) }

    private struct Sheet: Identifiable { let name: String; let body: AnyView; var id: String { name } }

    /// The tab first, then the push: a stack that has not been drawn yet can drop a route pushed in the same turn, and the
    /// picture is then of the tab's root (iPad and Duo, Jan 1, 2027). Asked once more when the path is still empty.
    private func push(_ tab: AppTab, _ route: some Hashable) {
        store.selectedTab = tab
        Task {
            try? await Task.sleep(for: .seconds(1))
            store.push(route)
            try? await Task.sleep(for: .seconds(2))
            if store.paths[tab]?.isEmpty ?? true { store.push(route) }
        }
    }
}

extension View {
    func shotsGallery() -> some View { modifier(Gallery()) }

    /// A sheet on the Mac takes its size from what is in it.
    @ViewBuilder fileprivate func shotsSheet() -> some View {
        #if os(macOS)
        frame(minWidth: 460, minHeight: 480)
        #else
        self
        #endif
    }
}
#endif

#if DEBUG && SHOTS && os(tvOS)
import SwiftUI
/// The TV's half: the pushes no launch door reaches (APP_SHOW).
struct Gallery: ViewModifier {
    @Environment(AppStore.self) private var store
    @Environment(CatalogStore.self) private var catalog
    @State private var unknown: String?
    private static let name = ProcessInfo.processInfo.environment["APP_SHOW"]

    func body(content: Content) -> some View {
        content
            .overlay {
                if let unknown { Text("NO SUCH SCREEN: \(unknown)").font(.largeTitle).padding().background(.black) }
            }
            .task {
                guard let name = Self.name else { return }
                await catalog.whenReady()
                // A path set before the shell is on screen draws the page over Home (tvOS-DESIGN §2.1a).
                for _ in 0..<50 where !store.shellReady { try? await Task.sleep(for: .milliseconds(200)) }
                try? await Task.sleep(for: .seconds(1.5))
                switch name {
                case "AccountScreen_tvOS": push(.library, Route.account)
                case "HistoryScreen_tvOS": push(.library, LibraryRoute.history)
                case "PersonScreen_tvOS": push(.search, Route.person("otrr:801"))
                case "RadioScreen_tvOS": push(.home, Route.stations)
                case "FinishedDramaScreen": push(.library, Route.drama("d0"))
                case "ReadScreenHost": push(.library, Route.readScreen(ShotsServer.roomCode))
                case "ReadPairHost": push(.library, Route.readPair)
                default: unknown = name
                }
            }
    }

    private func push(_ tab: AppTab, _ route: some Hashable) {
        store.selectedTab = tab
        Task {
            try? await Task.sleep(for: .seconds(1))
            store.push(route)
        }
    }
}

extension View {
    func shotsGallery() -> some View { modifier(Gallery()) }
}
#endif

#if DEBUG && SHOTS
import SwiftUI
/// A screen that only its owner can open (its state is private): the capture build presses it here, once it is drawn.
private struct ShotsHook: ViewModifier {
    let name: String
    let act: () -> Void

    func body(content: Content) -> some View {
        content.task {
            guard ProcessInfo.processInfo.environment["APP_SHOW"] == name else { return }
            try? await Task.sleep(for: .seconds(2.5))
            act()
        }
    }
}

extension View {
    func shotsHook(_ name: String, _ act: @escaping () -> Void) -> some View { modifier(ShotsHook(name: name, act: act)) }
}
#endif
