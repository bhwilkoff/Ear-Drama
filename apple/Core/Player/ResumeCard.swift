import Foundation

/// Home's Resume card (December 2026 audit WK-10): the episode the listener left half heard, with the time it has
/// left. Absent when nothing is in progress.
struct ResumeCard: Equatable, Sendable {
    let episode: EpisodeRow
    /// Seconds left; nil when neither the history nor the catalog knows the length.
    let secondsLeft: Double?

    var leftText: String? { secondsLeft.map(Self.leftText) }

    /// The first of `episodes` (most recent first, as `ListeningHistory.inProgressIDs`) that still has a place to
    /// resume: a place saved past the end, or inside the last seconds, is finished, not half heard.
    static func pick(_ episodes: [EpisodeRow], entry: (String) -> ListeningHistory.Entry?) -> ResumeCard? {
        for episode in episodes {
            if let card = card(episode, entry(episode.id)) { return card }
        }
        return nil
    }

    static func card(_ episode: EpisodeRow, _ e: ListeningHistory.Entry?) -> ResumeCard? {
        guard let e, !e.finished, e.position >= ListeningHistory.startedThreshold else { return nil }
        let length = e.duration ?? episode.lengthSeconds
        if let length, length > 0, e.position >= length - ListeningHistory.finishedSlack { return nil }
        return ResumeCard(episode: episode, secondsLeft: length.flatMap { $0 > 0 ? $0 - e.position : nil })
    }

    /// A History row's state: "Played", or the time left when it is half heard.
    static func historyStatus(_ episode: EpisodeRow, _ e: ListeningHistory.Entry?) -> String? {
        e?.finished == true ? "Played" : card(episode, e)?.leftText
    }

    /// "42 min left", "1 hr 5 min left", "Under a minute left".
    static func leftText(_ seconds: Double) -> String {
        if seconds < 60 { return "Under a minute left" }
        let minutes = Int((seconds / 60).rounded(.up))
        if minutes < 60 { return "\(minutes) min left" }
        let h = minutes / 60, m = minutes % 60
        return m == 0 ? "\(h) hr left" : "\(h) hr \(m) min left"
    }
}
