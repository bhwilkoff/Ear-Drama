#if DEBUG && SHOTS && (os(iOS) || os(macOS))
import SwiftUI

/// The capture build's screens that no launch door reaches (APP_SHOW, tools/shots.json): each is pushed or presented the
/// way the app does it, with invented data. An unknown name is said in full view, so a typing mistake is refused and
/// never reads as Home.
struct Gallery: ViewModifier {
    @Environment(AppStore.self) private var store
    @Environment(CatalogStore.self) private var catalog
    @State private var unknown: String?
    private static let name = ProcessInfo.processInfo.environment["APP_SHOW"]

    func body(content: Content) -> some View {
        content
            .overlay {
                if let unknown {
                    Text("NO SUCH SCREEN: \(unknown)").font(.largeTitle).padding().background(.background)
                }
            }
            .task {
                guard let name = Self.name else { return }
                await catalog.whenReady()
                try? await Task.sleep(for: .seconds(1.5))
                open(name)
            }
    }

    private func open(_ name: String) {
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
        default: unknown = name
        }
    }

    private func push(_ tab: AppTab, _ route: some Hashable) {
        store.selectedTab = tab
        store.push(route)
    }
}

extension View {
    func shotsGallery() -> some View { modifier(Gallery()) }
}
#endif
