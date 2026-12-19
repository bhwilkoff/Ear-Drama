import Foundation

/// A bulk download names the space it needs before it starts (G9): a plan larger than what the device has free is
/// refused with both numbers, the one cause of a failed download the person can fix.
nonisolated enum DownloadSpace {
    /// The refusal line, or nil when the plan fits or either number is unknown.
    static func refusal(needed: Int64?, free: Int64?) -> String? {
        guard let needed, let free, needed > free else { return nil }
        return "Not enough space: needs \(needed.formatted(.byteCount(style: .file))), \(free.formatted(.byteCount(style: .file))) free"
    }

    /// The whole volume, for the Downloads place's storage bar.
    static func totalBytes(at url: URL = URL(fileURLWithPath: NSHomeDirectory())) -> Int64? {
        #if os(tvOS)
        nil
        #else
        (try? url.resourceValues(forKeys: [.volumeTotalCapacityKey]))?.volumeTotalCapacity.map(Int64.init)
        #endif
    }

    /// What this device has free for the person's own use.
    static func freeBytes(at url: URL = URL(fileURLWithPath: NSHomeDirectory())) -> Int64? {
        #if os(tvOS)
        nil
        #else
        (try? url.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]))?
            .volumeAvailableCapacityForImportantUsage
        #endif
    }
}
