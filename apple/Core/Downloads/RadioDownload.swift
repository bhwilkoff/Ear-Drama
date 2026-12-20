#if os(iOS) || os(macOS)
import Foundation

// The radio as an optional download (H10 part a, docs/audit/2026-12/H10-NOTES.md): tonight's evening or one
// station's evening, as the real episode files the Radio already plays, saved as ordinary Downloads rows. Clean
// episodes only (Decision 071); there is no new file type. The rule lives here, the control in Shared/RadioDownloadViews.swift.

nonisolated enum RadioDownload {
    /// A radio file is held this long after its evening has ended on the clock.
    static let grace: TimeInterval = 12 * 3600
    /// A station's evening is the slots starting within this of now (the one tune-in's reach, `StationClock.ahead`).
    static let stationSpan: TimeInterval = 12 * 3600

    /// The slots that name an episode and are on the air now or ahead; a station's only up to `span` from now.
    static func slots(_ all: [RadioSlot], now: Date, span: TimeInterval? = nil) -> [RadioSlot] {
        all.filter { slot in
            slot.playableEpisode != nil && slot.utcEnd > now && (span.map { slot.utcStart < now.addingTimeInterval($0) } ?? true)
        }
    }

    /// The episode ids of those slots, each once, in the order they air.
    static func episodeIDs(_ slots: [RadioSlot]) -> [String] {
        var seen = Set<String>()
        return slots.compactMap(\.playableEpisode?.id).filter { seen.insert($0).inserted }
    }

    /// When the files of these slots go: the last slot's end and the grace after it.
    static func expiry(_ slots: [RadioSlot]) -> Date? {
        slots.map(\.utcEnd).max().map { $0.addingTimeInterval(grace) }
    }

    /// The ask's one line under its title: the size the catalog could estimate, and the Wi-Fi rule.
    static func message(bytes: Int64?, wifiOnly: Bool) -> String? {
        let parts = [bytes.map { "About \($0.formatted(.byteCount(style: .file)))." }, wifiOnly ? "Wi-Fi only." : nil]
        let line = parts.compactMap { $0 }.joined(separator: " ")
        return line.isEmpty ? nil : line
    }
}
#endif
