import Foundation

// The progress line of a production on a row and a head board (PLAYS-DESIGN §2.14 rule 2): "{n} of {m} lines recorded", or
// Recorded once every speaking line has a take, whether or not anyone listened.
nonisolated enum ProductionProgress {
    static func line(_ production: Production, script: PlayScript?) -> String {
        guard let script else { return "" }
        if Relay.isComplete(production, script) { return "Recorded" }
        let total = script.speechLineIDs.count
        let voiced = total - Relay.missingSpeech(production, script).count
        return "\(voiced) of \(total) lines recorded"
    }

    /// When an ear drama's row says it was made (PLAYS-DESIGN §2.14 rule 2): the day ("Nov 20"), and the time too when
    /// another of `sameScript` (the made times of this script's productions here) fell on that day.
    static func made(_ created: Date, sameScript: [Date], timeZone: TimeZone = .current) -> String {
        let format = DateFormatter()
        format.locale = Locale(identifier: "en_US_POSIX")
        format.timeZone = timeZone
        format.dateFormat = "MMM d"
        let day = format.string(from: created)
        guard sameScript.contains(where: { $0 != created && format.string(from: $0) == day }) else { return day }
        format.dateFormat = "h:mm a"
        return day + ", " + format.string(from: created)
    }

    /// Record's Yours (iOS-DESIGN §4.14): rows come newest first; two, then "All N".
    static func shown<Row>(_ rows: [Row]) -> [Row] { Array(rows.prefix(2)) }
    static func allLabel(_ count: Int) -> String? { count > 2 ? "All \(count)" : nil }

    /// A row's line (PLAYS-DESIGN §2.14 rule 2): "Mr. Roberts, 12 of 40 lines" for the speaking part of the newest
    /// take, so two of one play stay apart; with no such take, or once whole, the play's line.
    static func row(_ production: Production, script: PlayScript?) -> String {
        guard let script, !Relay.isComplete(production, script) else { return line(production, script: script) }
        let scoped = script.scoped(for: production)
        let newest = scoped.lines.filter { $0.kind == .speech }
            .compactMap { production.usableTake(for: $0.id) }
            .max { $0.created < $1.created }
        guard let part = newest?.part else { return line(production, script: script) }
        let total = scoped.lines(for: part).count
        let have = total - Relay.missingLines(part, in: production, script: script).count
        return "\(part.title), \(have) of \(total) \(total == 1 ? "line" : "lines")"
    }
}
