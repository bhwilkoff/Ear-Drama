#if os(iOS) || os(macOS)
import Foundation

/// When the Better Voices step is offered (PLAYS-DESIGN §2.8 rule 13, Decision 090, I017): once at the first read, cast or
/// record, never at launch (a first launch reaches Home with no sheet over it; Library's Voices holds the same download),
/// never after that and never once a download has begun. The record is one number on this device (`ed.voicesStep`),
/// never synced: 0 never offered, 2 done (1 was written by builds that offered it at launch).
/// `eligible` is the caller's: the download is offered here now (Kokoro can run, is not here, is not downloading).
struct VoicesOffer {
    static let key = "ed.voicesStep"

    let defaults: UserDefaults
    /// APP_SKIP_ONBOARD=1, or any other launch door (a harness launch): never offered, nothing written.
    var skip = false
    /// APP_VOICES_STEP=1: offered at launch without reading or writing the record.
    var forced = false

    var stage: Int { defaults.integer(forKey: Self.key) }

    static var current: VoicesOffer {
        let doors = LaunchDoors.current
        var others = doors
        others.voicesStep = false
        return VoicesOffer(defaults: .standard, skip: doors.skipOnboard || !others.isEmpty, forced: doors.voicesStep)
    }

    /// Whether to show the step at launch: only the DEBUG door asks for it.
    func atLaunch(eligible: Bool) -> Bool { forced && eligible }

    /// Whether to show the step as a script is opened to read, cast or record; after this it is never offered again.
    func atFirstUse(eligible: Bool) -> Bool {
        guard !forced, !skip, eligible, stage < 2 else { return false }
        defaults.set(2, forKey: Self.key)
        return true
    }

    /// A download began (from the step or from Library): never offered again.
    func downloadBegan() {
        guard !forced, !skip else { return }
        defaults.set(2, forKey: Self.key)
    }

    /// Whether the download is offered on this device now.
    @MainActor static func eligible(_ store: KokoroModelStore = .shared) -> Bool {
        guard KokoroDownloadState.offersBetterVoices(ready: store.ready, flag: KokoroFlag.enabled) else { return false }
        if case .downloading = store.state { return false }
        return true
    }
}

/// Free space against the download (rule 13: under the size plus 20%, Download is refused and the warning says so).
nonisolated enum VoicesSpace {
    static func short(free: Int64?, size: Int64) -> Bool {
        guard let free else { return false }
        return Double(free) < Double(size) * 1.2
    }

    static func warning(free: Int64) -> String { "Not enough space: \(Kokoro.megabytes(free)) free." }

    /// The bytes free for important use on the volume that holds Application Support, or nil when unknown.
    static func free(at url: URL = .applicationSupportDirectory) -> Int64? {
        let values = try? url.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey])
        return values?.volumeAvailableCapacityForImportantUsage
    }
}
#endif
