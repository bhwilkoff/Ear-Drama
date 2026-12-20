import Foundation

/// A spoken show name against the series the catalog holds (H6): "lights out" finds Lights Out, "the shadow" finds
/// The Shadow. Case, accents, punctuation and a leading "the" never decide the match.
nonisolated enum SpokenShow {
    static func normalize(_ raw: String) -> String {
        let folded = raw.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: Locale(identifier: "en_US"))
        let words = folded.split { !$0.isLetter && !$0.isNumber }.map(String.init)
        let trimmed = words.first == "the" && words.count > 1 ? Array(words.dropFirst()) : words
        return trimmed.joined(separator: " ")
    }

    /// The series the words name: the whole name first, then a name that begins with them, then one that holds them;
    /// the show with more episodes wins a tie. Nil when nothing holds the words.
    static func pick(_ spoken: String, among series: [SeriesRow]) -> SeriesRow? {
        rank(spoken, among: series).first
    }

    /// Every series the words could mean, best first.
    static func rank(_ spoken: String, among series: [SeriesRow]) -> [SeriesRow] {
        let want = normalize(spoken)
        guard !want.isEmpty else { return [] }
        let scored: [(row: SeriesRow, score: Int)] = series.compactMap { row in
            let name = normalize(row.name)
            if name == want { return (row, 3) }
            if name.hasPrefix(want + " ") { return (row, 2) }
            if " \(name) ".contains(" \(want) ") { return (row, 1) }
            return nil
        }
        return scored.sorted { $0.score != $1.score ? $0.score > $1.score : $0.row.episodeCount > $1.row.episodeCount }.map(\.row)
    }
}

/// The inbox request each spoken or tapped way in hands over: the one playback and deep-link path (DeepLink.swift),
/// never a second one.
enum ListenEntry {
    /// "Play Ear Drama": the half-heard episode Home's Resume card shows (`ResumeCard`), as the resuming `play` link.
    static func resume(_ episodes: [EpisodeRow], entry: (String) -> ListeningHistory.Entry?) -> AppStore.InboxRequest? {
        ResumeCard.pick(episodes, entry: entry).map { .play($0.episode.id) }
    }

    /// "Play Lights Out": the show's half-heard episode if there is one, else the first of its run not yet heard to
    /// the end, else the first. `episodes` is the show's run, oldest first.
    static func show(_ episodes: [EpisodeRow], entry: (String) -> ListeningHistory.Entry?) -> AppStore.InboxRequest? {
        if let card = ResumeCard.pick(episodes, entry: entry) { return .play(card.episode.id) }
        let unheard = episodes.first { entry($0.id)?.finished != true }
        return (unheard ?? episodes.first).map { .play($0.id) }
    }
}

/// One thing in Spotlight: a show, or an ear drama a person made on this device. Everything in it is the record's
/// own data; nothing is written for it.
nonisolated struct SpotlightRow: Equatable, Sendable {
    static let seriesDomain = "app.eardrama.series"
    static let dramaDomain = "app.eardrama.eardrama"

    let id: String
    let domain: String
    let title: String
    let description: String
    /// The picture, when the catalog has one; Spotlight draws it only from the image cache.
    let pictureURL: URL?

    static func series(_ rows: [SeriesRow]) -> [SpotlightRow] {
        rows.map { row in
            let years = [row.firstDate, row.lastDate].compactMap { $0.map { String($0.prefix(4)) } }
            let run = Array(NSOrderedSet(array: years)).compactMap { $0 as? String }.joined(separator: "\u{2013}")
            let facts = [row.genre, row.network, row.episodeCount == 1 ? "1 episode" : "\(row.episodeCount) episodes", run.isEmpty ? nil : run]
            return SpotlightRow(id: "series:" + row.key, domain: seriesDomain, title: row.name,
                                description: facts.compactMap { $0 }.joined(separator: " \u{00B7} "), pictureURL: row.picture?.url)
        }
    }

    /// The ear dramas of this device (a reading in a room is not one).
    static func dramas(_ productions: [Production]) -> [SpotlightRow] {
        productions.filter { $0.room == nil && !$0.takes.isEmpty }.map { p in
            SpotlightRow(id: "ear-drama:" + p.id, domain: dramaDomain, title: p.title,
                         description: "Ear drama \u{00B7} " + p.created.formatted(.dateTime.year().month(.wide).day()), pictureURL: nil)
        }
    }

    /// Changes whenever the shows indexed change, so a catalog swap re-indexes and a re-open does not.
    static func signature(_ rows: [SeriesRow]) -> String {
        var hash: UInt64 = 0xcbf29ce484222325
        for row in rows.sorted(by: { $0.key < $1.key }) {
            for byte in "\(row.key)\u{1F}\(row.name)\u{1F}\(row.episodeCount)\u{1E}".utf8 { hash = (hash ^ UInt64(byte)) &* 0x100000001b3 }
        }
        return "\(rows.count)-\(hash)"
    }

    /// A tap in Spotlight, by the identifier it carries, through the inbox.
    static func request(forIdentifier id: String) -> AppStore.InboxRequest? {
        if id.hasPrefix("series:"), id.count > 7 { return .series(String(id.dropFirst(7))) }
        if id.hasPrefix("ear-drama:"), id.count > 10 { return .production(String(id.dropFirst(10))) }
        return nil
    }
}

/// What a played episode tells the system (Handoff and Siri's suggestions): the episode's page, with the `play` link
/// that resumes it where it stands.
nonisolated struct ListenActivity: Equatable, Sendable {
    let title: String
    let url: URL
    let persistentID: String

    /// Nil for what a person made: it has no page on the web.
    static func of(_ episode: EpisodeRow) -> ListenActivity? {
        guard !episode.id.hasPrefix("made-"), !episode.seriesKey.isEmpty else { return nil }
        let title = [episode.seriesName, episode.title].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: ": ")
        return ListenActivity(title: title, url: SiteLinks.play(episode.id), persistentID: episode.id)
    }
}
