import Foundation
import Network
import Observation

/// Owns the open catalog: the bundled seed at first launch, then the full
/// catalog once a refresh has downloaded and validated it. Views ask it for the
/// contract's verbs; queries run off the main actor and return values.
@Observable
final class CatalogStore {
    enum State: Equatable {
        case loading
        case ready
        /// No seed in the bundle and no download yet.
        case unavailable
    }

    private(set) var state: State = .loading
    /// Bumps when a newer catalog is swapped in, so every view re-queries.
    private(set) var generation = 0
    /// True when the open catalog is the bundled seed, not a full download.
    private(set) var isSeed = true
    private(set) var isOnline = true
    /// True on cellular or a hotspot, where a bulk download asks first.
    private(set) var isExpensive = false

    /// A view's `.task(id:)` key: changes when the catalog becomes ready and
    /// again on every swap, so a screen loads once the data is there.
    var loadKey: Int { state == .ready ? generation : -1 }

    @ObservationIgnored private var database: CatalogDatabase?
    /// The open catalog's forwarding ids (contract §3.5), read on every open.
    @ObservationIgnored private(set) var forwarding = IDForwarding()
    /// Called on the main actor after each open, seed or download, so every
    /// store that keeps episode ids rewrites the ones that moved.
    @ObservationIgnored var onForwarding: ((IDForwarding) -> Void)?
    @ObservationIgnored private let refresher: CatalogRefreshService
    @ObservationIgnored private let monitor = NWPathMonitor()
    @ObservationIgnored private var started = false

    init(refresher: CatalogRefreshService = .shared) {
        self.refresher = refresher
    }

    /// Opens a catalog for testing or previews without the bundle.
    init(path: String) {
        refresher = .shared
        database = CatalogDatabase(path: path)
        state = database == nil ? .unavailable : .ready
        started = true
    }

    func start() async {
        guard !started else { return }
        started = true
        LaunchDiag.mark("catalog.start")
        watchNetwork()
        await refresher.recoverStaging()
        if let cached = await refresher.cachedDatabasePath(), open(cached, seed: false) {
            // the last full download
        } else if let seed = Bundle.main.path(forResource: CatalogSource.seedResource, ofType: "sqlite"),
                  open(seed, seed: true) {
            // first launch: the bundled seed
        } else {
            state = .unavailable
        }
        LaunchDiag.mark("catalog.refresh begin")
        await refresh()
        LaunchDiag.mark("catalog.refresh end")
    }

    /// Foreground re-check, throttled by the refresher's TTL.
    func refresh(force: Bool = false) async {
        guard let path = await refresher.refresh(force: force || database == nil) else { return }
        if open(path, seed: false) { generation += 1 }
    }

    @discardableResult
    private func open(_ path: String, seed: Bool) -> Bool {
        let refresher = self.refresher
        let isDownload = !seed
        guard let db = CatalogDatabase(path: path, onCorruption: {
            guard isDownload else { return }
            Task { await refresher.discardCachedDatabase(reason: "a read came back corrupt") }
        }) else { return false }
        database = db
        isSeed = seed
        state = .ready
        LaunchDiag.mark("catalog.open seed=\(seed)")
        forwarding = db.forwarding()
        onForwarding?(forwarding)
        return true
    }

    private func watchNetwork() {
        let forced = LaunchDoors.current.forceOffline
        if forced { isOnline = false }
        monitor.pathUpdateHandler = { @Sendable [weak self] path in
            let online = Connectivity.isOnline(pathSatisfied: path.status == .satisfied, forcedOffline: forced)
            let expensive = path.isExpensive
            Task { @MainActor in
                self?.isOnline = online
                self?.isExpensive = expensive
            }
        }
        monitor.start(queue: DispatchQueue(label: "app.eardrama.network"))
    }

    /// Waits while the catalog is still opening (a door or deep link can ask
    /// for an episode before first paint).
    func whenReady() async {
        while state == .loading {
            guard (try? await Task.sleep(for: .milliseconds(100))) != nil else { return }
        }
    }

    // MARK: - Verbs (contract §5), off the main actor

    func run<T: Sendable>(_ body: @escaping @Sendable (CatalogDatabase) -> T) async -> T? {
        guard let db = database else { return nil }
        return await Task.detached(priority: .userInitiated) { body(db) }.value
    }

    func seriesBrowse(genre: String?, network: String?, decade: Int?, sort: SeriesSort = .popular) async -> [SeriesRow] {
        await run { $0.seriesBrowse(genre: genre, network: network, decade: decade, sort: sort) } ?? []
    }

    func browseFacets() async -> (genres: [String], networks: [String], decades: [Int]) {
        await run { ($0.genres(), $0.networks(), $0.decades()) } ?? ([], [], [])
    }

    func series(_ keys: [String]) async -> [SeriesRow] {
        guard !keys.isEmpty else { return [] }
        return await run { $0.series(keys: keys) } ?? []
    }

    func seriesPage(_ key: String) async -> SeriesPage? {
        await run { $0.seriesPage(key: key) } ?? nil
    }

    func episodeDetail(_ id: String) async -> EpisodeDetail? {
        await run { $0.episodeDetail(id: id) } ?? nil
    }

    func arc(_ id: String) async -> ArcPosition? {
        await run { $0.arc(of: id) } ?? nil
    }

    func personPage(_ id: String) async -> PersonPage? {
        await run { $0.personPage(id: id) } ?? nil
    }

    func scriptedSeries() async -> [String: [String]] {
        await run { $0.scriptedSeries() } ?? [:]
    }

    func search(_ query: String) async -> SearchResults {
        await run { $0.search(query) } ?? SearchResults()
    }

    func search(_ query: String, filters: SearchFilters, scripted: Set<String>) async -> FilteredSearch {
        await run { $0.search(query, filters: filters, scripted: scripted) } ?? FilteredSearch()
    }

    func episodes(_ ids: [String]) async -> [EpisodeRow] {
        await run { $0.episodes(ids: ids) } ?? []
    }

    func sameDay(_ date: String?, including id: String) async -> [EpisodeRow] {
        await run { $0.sameDay(date: date, including: id) } ?? []
    }

    /// Every credited person whose name the words begin (I033): Voices' search is not the most heard alone.
    func people(matching query: String) async -> [PersonRow] {
        await run { $0.searchPeople(query, limit: .max) } ?? []
    }

    func voices(limit: Int = 300) async -> [PersonRow] {
        await run { $0.voices(limit: limit) } ?? []
    }

    func randomEpisode() async -> EpisodeRow? {
        await run { $0.randomEpisode() } ?? nil
    }

    /// Every surviving broadcast on this calendar day in any year, oldest first (Home's day board).
    func dayEpisodes(today: Date = Date(), calendar: Calendar = .current) async -> [EpisodeRow] {
        let parts = calendar.dateComponents([.month, .day], from: today)
        let rule = ShelfRule.onThisDay(month: parts.month ?? 1, day: parts.day ?? 1)
        return await run { $0.shelf(rule, limit: 100_000) } ?? []
    }

    /// The Listen tab: the catalog's published shelves on the person's own
    /// calendar date (`CatalogDatabase.listenShelves`).
    func listenShelves(today: Date = Date(), calendar: Calendar = .current) async -> [Shelf] {
        let parts = calendar.dateComponents([.month, .day], from: today)
        let month = parts.month ?? 1, day = parts.day ?? 1
        return await run { $0.listenShelves(month: month, day: day) } ?? []
    }
}
