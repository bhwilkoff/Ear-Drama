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
}
