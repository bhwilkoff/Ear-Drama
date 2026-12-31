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
    private static let name = ProcessInfo.processInfo.environment["APP_SHOW"]

    func body(content: Content) -> some View {
        content
            .overlay {
                if let unknown {
                    Text("NO SUCH SCREEN: \(unknown)").font(.largeTitle).padding().background(.background)
                }
            }
            .sheet(item: $sheet) { sheetBody($0.name).shotsSheet() }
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
            sheet = Sheet(name: name)
        case "PeopleSheet", "ReportSheet", "ReportScriptSheet":
            production = await made()
            sheet = Sheet(name: name)
        case "AgeQuestionSheet", "ClassCodeSheet", "ConsentSheet", "InviteSignInSheet", "JoinSheet", "SignInSheet",
             "TranscriptSheet_iOS":
            if name == "TranscriptSheet_iOS" { transcript = await catalog.episodeDetail(Self.episode)?.episode }
            sheet = Sheet(name: name)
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
        case "PlayerQueuePane": PlayerQueuePane()
        case "PeopleSheet":
            if let production { PeopleSheet(production: production.0, script: production.1) }
        case "ReportSheet":
            if let production { ReportSheet(production: production.0, script: production.1, takeID: nil, userID: nil) }
        case "ReportScriptSheet":
            if let production { ReportScriptSheet(production: production.0) { _ in sheet = nil } }
        #if os(iOS)
        case "TranscriptSheet_iOS":
            if let transcript, let url = transcript.transcriptURL { TranscriptSheet_iOS(url: url, episodeID: transcript.id) }
        #endif
        default: Text("NO SUCH SCREEN: \(name)")
        }
    }

    private struct Sheet: Identifiable { let name: String; var id: String { name } }

    private func push(_ tab: AppTab, _ route: some Hashable) {
        store.selectedTab = tab
        store.push(route)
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
