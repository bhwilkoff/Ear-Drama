import Foundation
import Testing

/// Home's On the air hero: the show's picture and color once the catalog has answered.
struct HomeHeroShowTests {
    private let firstNighter = SeriesRow(key: "first-nighter", name: "First Nighter", genre: "drama", firstDate: nil,
                                         lastDate: nil, networks: [], episodeCount: 9)

    // MEASURES (feature): a person sees the show's photo on Home, not its initials, even when Home drew before the catalog opened
    // IF RED (2): hold the merge; the hero would stay on the letters board
    // SEEN RED: apple/Core/Catalog/HomeShows.swift: `found ?? (previous?.key == key ? previous : nil)` -> `previous`
    @Test func aShowFoundLaterIsTakenAndNeverDroppedByAnEmptyAnswer() {
        let early = HomeShows.heroShow(found: nil, previous: nil, key: "first-nighter")
        let opened = HomeShows.heroShow(found: firstNighter, previous: early, key: "first-nighter")
        #expect(opened?.key == "first-nighter")
        #expect(HomeShows.heroShow(found: nil, previous: opened, key: "first-nighter")?.key == "first-nighter")
        #expect(HomeShows.heroShow(found: nil, previous: opened, key: "suspense") == nil)
    }
}
