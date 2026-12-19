import Foundation

/// The neutral age question (PLAYS-DESIGN §12.12 item 8): only "under 13 or not" is kept, never sent, and it belongs to
/// the person: on this device under the signed-in account's id, removed at sign-out and at account deletion.
/// Nobody signed in: the answer lasts for the screen that asked, and nothing is written (Decision 099).
nonisolated enum AgeGate {
    static let key = "ed.over13"
    static let oldest = 120

    /// A year alone cannot tell a 12-year-old from a 13-year-old born the same year, so that year counts as under 13.
    static func isUnder13(birthYear: Int, year: Int) -> Bool { year - birthYear <= 13 }

    /// This year back 120 years, newest first.
    static func years(now: Int) -> [Int] { (0..<oldest).map { now - $0 } }

    static func key(for account: String) -> String { key + "." + account }

    /// The kept answer of this account: true over 13, false under, nil when never asked (or nobody is signed in).
    static func stored(account: String?, _ defaults: UserDefaults = .standard) -> Bool? {
        guard let account else { return nil }
        return defaults.object(forKey: key(for: account)) as? Bool
    }

    static func keep(over13: Bool, account: String?, _ defaults: UserDefaults = .standard) {
        guard let account else { return }
        defaults.set(over13, forKey: key(for: account))
    }

    /// Sign-out and account deletion: the answer leaves with the account.
    static func forget(account: String?, _ defaults: UserDefaults = .standard) {
        guard let account else { return }
        defaults.removeObject(forKey: key(for: account))
    }

    /// The device-wide answer of versions before 1.3.0, deleted unread.
    static func discardLegacy(_ defaults: UserDefaults = .standard) { defaults.removeObject(forKey: key) }
}
