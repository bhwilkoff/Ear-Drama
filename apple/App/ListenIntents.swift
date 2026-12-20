#if !os(tvOS)
import AppIntents
import Foundation

/// The objects Siri and Shortcuts reach the app's own stores through; EarDramaApp sets them at launch. An intent
/// only posts to the inbox (DeepLink.swift's path), which the root consumes, so nothing here plays or routes itself.
@MainActor
enum IntentBridge {
    static var store: AppStore?
    static var catalog: CatalogStore?
    static var history: ListeningHistory?

    static func ready() async -> (store: AppStore, catalog: CatalogStore, history: ListeningHistory)? {
        guard let store, let catalog, let history else { return nil }
        await catalog.start()
        await catalog.whenReady()
        return (store, catalog, history)
    }
}

/// A show Siri can name. Looked up in the catalog on this device, never over the network.
nonisolated struct SeriesEntity: AppEntity {
    static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "Show")
    static let defaultQuery = SeriesQuery()

    let id: String
    let name: String

    var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(name)") }

    init(_ row: SeriesRow) {
        id = row.key
        name = row.name
    }
}

nonisolated struct SeriesQuery: EntityStringQuery {
    @MainActor
    func entities(for identifiers: [String]) async throws -> [SeriesEntity] {
        guard let bridge = await IntentBridge.ready() else { return [] }
        return await bridge.catalog.series(identifiers).map(SeriesEntity.init)
    }

    @MainActor
    func entities(matching string: String) async throws -> [SeriesEntity] {
        guard let bridge = await IntentBridge.ready() else { return [] }
        let found = await bridge.catalog.search(string).series
        let all = found.isEmpty ? await bridge.catalog.seriesBrowse(genre: nil, network: nil, decade: nil) : found
        return SpokenShow.rank(string, among: all).prefix(10).map(SeriesEntity.init)
    }

    @MainActor
    func suggestedEntities() async throws -> [SeriesEntity] {
        guard let bridge = await IntentBridge.ready() else { return [] }
        return await bridge.catalog.seriesBrowse(genre: nil, network: nil, decade: nil).prefix(10).map(SeriesEntity.init)
    }
}

nonisolated struct ResumeListeningIntent: AppIntent {
    static let title: LocalizedStringResource = "Resume Listening"
    static let description = IntentDescription("Plays the episode you left half heard.")
    static let openAppWhenRun = true

    @MainActor
    func perform() async throws -> some IntentResult & ProvidesDialog {
        guard let bridge = await IntentBridge.ready() else { return .result(dialog: "Ear Drama is not ready.") }
        let episodes = await bridge.catalog.episodes(Array(bridge.history.inProgressIDs.prefix(10)))
        guard let request = ListenStart.resume(episodes, entry: { bridge.history.entry(for: $0) }) else {
            bridge.store.post(.tab("home"))
            return .result(dialog: "Nothing is half heard.")
        }
        bridge.store.post(request)
        return .result(dialog: "Resuming.")
    }
}

struct PlayShowIntent: AppIntent {
    static let title: LocalizedStringResource = "Play a Show"
    static let description = IntentDescription("Plays a show, from where you left off or its first episode.")
    static let openAppWhenRun = true

    @Parameter(title: "Show") var show: SeriesEntity

    static var parameterSummary: some ParameterSummary { Summary("Play \(\.$show)") }

    @MainActor
    func perform() async throws -> some IntentResult & ProvidesDialog {
        guard let bridge = await IntentBridge.ready() else { return .result(dialog: "Ear Drama is not ready.") }
        let episodes = await bridge.catalog.seriesPage(show.id)?.episodes ?? []
        guard let request = ListenStart.show(episodes, entry: { bridge.history.entry(for: $0) }) else {
            bridge.store.post(.series(show.id))
            return .result(dialog: "No episodes yet.")
        }
        bridge.store.post(request)
        return .result(dialog: "Playing \(show.name).")
    }
}

nonisolated struct PlayRadioIntent: AppIntent {
    static let title: LocalizedStringResource = "Play the Radio"
    static let description = IntentDescription("Tunes in to what is on the air now.")
    static let openAppWhenRun = true

    @MainActor
    func perform() async throws -> some IntentResult {
        IntentBridge.store?.post(.onAir)
        return .result()
    }
}

#if !os(tvOS)
nonisolated struct RecordPlayIntent: AppIntent {
    static let title: LocalizedStringResource = "Record a Play"
    static let description = IntentDescription("Opens Record.")
    static let openAppWhenRun = true

    @MainActor
    func perform() async throws -> some IntentResult {
        IntentBridge.store?.post(.tab("record"))
        return .result()
    }
}
#endif

nonisolated struct EarDramaShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: ResumeListeningIntent(),
                    phrases: ["Play \(.applicationName)", "Resume \(.applicationName)", "Continue listening on \(.applicationName)"],
                    shortTitle: "Resume", systemImageName: "play.circle")
        AppShortcut(intent: PlayShowIntent(),
                    phrases: ["Play \(\.$show) on \(.applicationName)", "Play \(\.$show) in \(.applicationName)"],
                    shortTitle: "Play a Show", systemImageName: "play.square")
        AppShortcut(intent: PlayRadioIntent(),
                    phrases: ["Play the radio on \(.applicationName)", "Tune in to \(.applicationName)"],
                    shortTitle: "Radio", systemImageName: "dot.radiowaves.left.and.right")
        #if !os(tvOS)
        AppShortcut(intent: RecordPlayIntent(),
                    phrases: ["Record a play on \(.applicationName)", "Record an ear drama on \(.applicationName)"],
                    shortTitle: "Record a Play", systemImageName: "mic")
        #endif
    }
}
#endif
