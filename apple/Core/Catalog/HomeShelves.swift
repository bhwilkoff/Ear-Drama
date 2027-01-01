import Foundation

// Home's Start a show chips (iOS-DESIGN §4.1, Decisions 075 and 105; js/api.js `homeShelves`): each chip a published
// shelf of first episodes. The pipeline publishes the ids; this only orders and names them.

nonisolated struct HomeChip: Codable, Hashable, Sendable, Identifiable {
    let id: String
    let title: String
    let episodes: [EpisodeRow]
}

nonisolated struct HomeShelves: Equatable, Sendable {
    /// "Most downloaded" first, then the length bands the catalog publishes (Under 15 min, About 30 min, An hour),
    /// then each genre's firsts in the published order.
    var start: [HomeChip] = []
    /// The length bands alone: the car's browse rows.
    var length: [HomeChip] = []

    init() {}

    init(_ shelves: [Shelf]) {
        let popular = shelves.filter { $0.rule == .mostDownloaded }
        let genres = shelves.filter { if case .genreFirsts = $0.rule { true } else { false } }
        length = ShelfRule.lengthBands.compactMap { band in
            shelves.first { $0.rule == .byLength(band.band) }
                .map { HomeChip(id: $0.id, title: band.title, episodes: $0.episodes) }
        }
        func chip(_ s: Shelf) -> HomeChip { HomeChip(id: s.id, title: s.rule.title, episodes: s.episodes) }
        start = popular.map(chip) + length + genres.map(chip)
    }
}

nonisolated extension EpisodeRow {
    /// "29 min", "1 hr 5 min": the length a Home tile says.
    var lengthLabel: String? {
        guard let lengthSeconds, lengthSeconds >= 30 else { return nil }
        let minutes = Int((lengthSeconds / 60).rounded())
        guard minutes >= 60 else { return "\(max(1, minutes)) min" }
        return minutes % 60 == 0 ? "\(minutes / 60) hr" : "\(minutes / 60) hr \(minutes % 60) min"
    }
}

extension CatalogStore {
    func homeShelves(today: Date = Date()) async -> HomeShelves {
        HomeShelves(await listenShelves(today: today))
    }
}
