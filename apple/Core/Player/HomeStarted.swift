import Foundation

/// What Home's Resume row holds (iOS-DESIGN §4.1, Decision 105; js/api.js `homeStarted`, with the same cases in
/// catalog/tests/golden/home_started.json): the most recently heard episodes still half heard, from different
/// shows. One under 700 wide, two from 700 and on a TV.
enum HomeStarted {
    static let twoFrom: Double = 700

    static func count(width: Double, tv: Bool) -> Int { tv || width >= twoFrom ? 2 : 1 }

    /// `episodes` most recent first, as `ListeningHistory.inProgressIDs`.
    static func row(_ episodes: [EpisodeRow], width: Double, tv: Bool,
                    entry: (String) -> ListeningHistory.Entry?) -> [ResumeCard] {
        var out: [ResumeCard] = []
        var shows: Set<String> = []
        for episode in episodes {
            if out.count >= count(width: width, tv: tv) { break }
            guard let card = ResumeCard.card(episode, entry(episode.id)), !shows.contains(episode.seriesKey) else { continue }
            shows.insert(episode.seriesKey)
            out.append(card)
        }
        return out
    }
}

/// A show page's Play, the web's rule (`showPlayTarget`): resume the newest half-heard episode of this show, else the
/// one after the newest played, else the first by air date, undated last.
nonisolated enum ShowPlayTarget {
    enum Kind: String { case resume = "Resume", next = "Play next", first = "Play" }

    static func pick(_ episodes: [EpisodeRow], playedIDs: [String], resume: (EpisodeRow) -> Bool) -> (episode: EpisodeRow, kind: Kind)? {
        let ordered = episodes.enumerated().sorted {
            ($0.element.airDate == nil ? 1 : 0, $0.element.airDate ?? "", $0.offset) < ($1.element.airDate == nil ? 1 : 0, $1.element.airDate ?? "", $1.offset)
        }.map(\.element)
        guard !ordered.isEmpty else { return nil }
        let byID = Dictionary(ordered.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
        let mine = playedIDs.compactMap { byID[$0] }
        if let half = mine.first(where: resume) { return (half, .resume) }
        if let last = mine.first, let at = ordered.firstIndex(where: { $0.id == last.id }), at + 1 < ordered.count {
            return (ordered[at + 1], .next)
        }
        return (ordered[0], .first)
    }
}
