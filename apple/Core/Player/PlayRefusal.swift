import Foundation

/// Why a Play cannot start, said where the person is looking (iOS-DESIGN §5.2): the mini player shows it.
enum PlayRefusal {
    static let unavailable = "This episode could not be opened."
    static let noRecording = "No recording survives for this episode."

    /// Nil when the episode can play.
    static func message(detail: EpisodeDetail?, recording: Recording?) -> String? {
        guard let detail else { return unavailable }
        return recording == nil && detail.defaultRecording == nil ? noRecording : nil
    }

    /// The one line a mini player shows: the player's own failure first, then a refused Play.
    static func line(playerError: String?, notice: String?) -> String? {
        if let playerError, !playerError.isEmpty { return playerError }
        if let notice, !notice.isEmpty { return notice }
        return nil
    }
}

/// The smallest touch target (iOS-DESIGN: 44 pt); a control drawn smaller keeps this much to press.
enum Hit {
    static let minimum: CGFloat = 44
}
