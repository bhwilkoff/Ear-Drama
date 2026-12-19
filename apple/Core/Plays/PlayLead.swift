import Foundation

/// What leads on a play's page and cast sheet (PLAYS-DESIGN §2.16 rule 2): one ink button, the first that applies.
nonisolated enum PlayLead: Equatable, Sendable {
    case play
    case record(PartID)
    case take(PartID)
    case listen

    /// `held` is the parts I hold with a line missing on this device, in cast order; `take` the suggested open part,
    /// offered only while I hold none.
    static func of(recorded: Bool, held: [PartID], take: PartID?) -> PlayLead {
        if recorded { return .play }
        if let first = held.first { return .record(first) }
        if let take { return .take(take) }
        return .listen
    }

    func leadsRecord(_ part: PartID) -> Bool { self == .record(part) }
    func leadsTake(_ part: PartID) -> Bool { self == .take(part) }
}
