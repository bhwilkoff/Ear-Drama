#if os(iOS) || os(macOS)
import Foundation

/// What the run, the Wi-Fi rule and the pause remember between launches (Android's `DownloadSettings`).
protocol DownloadSettings: AnyObject {
    var wifiOnly: Bool { get set }
    var paused: Bool { get set }
    var runStart: Date { get set }
}

final class MemoryDownloadSettings: DownloadSettings {
    var wifiOnly = true
    var paused = false
    var runStart = Date.distantPast
}

final class DefaultsDownloadSettings: DownloadSettings {
    private let defaults: UserDefaults
    init(_ defaults: UserDefaults = .standard) { self.defaults = defaults }
    var wifiOnly: Bool {
        get { defaults.object(forKey: "ed.downloads.wifiOnly") as? Bool ?? true }
        set { defaults.set(newValue, forKey: "ed.downloads.wifiOnly") }
    }
    var paused: Bool {
        get { defaults.bool(forKey: "ed.downloads.paused") }
        set { defaults.set(newValue, forKey: "ed.downloads.paused") }
    }
    var runStart: Date {
        get { Date(timeIntervalSince1970: defaults.double(forKey: "ed.downloads.runStart")) }
        set { defaults.set(newValue.timeIntervalSince1970, forKey: "ed.downloads.runStart") }
    }
}

/// The queue read as one run (Android's `DownloadRunState`, H5): every download asked for since nothing was on its way,
/// plus anything still active or failed. A finished run (all downloaded) is no run.
nonisolated struct DownloadRun: Equatable, Sendable {
    var total: Int
    var done: Int
    var failed: Int
    var active: Int
    var receivedBytes: Int64
    /// Nil until every unfinished member has said how big it is.
    var totalBytes: Int64?
    var paused: Bool

    static func of(_ records: [DownloadRecord], runStart: Date, paused: Bool) -> DownloadRun? {
        let members = records.filter { $0.state != .downloaded || $0.addedAt >= runStart }
        let active = members.filter(\.isActive).count
        let failed = members.filter { $0.state == .failed }.count
        guard active > 0 || failed > 0 else { return nil }
        let sized = members.filter { $0.state != .downloaded }.allSatisfy { $0.expectedBytes > 0 }
        return DownloadRun(
            total: members.count, done: members.filter { $0.state == .downloaded }.count, failed: failed, active: active,
            receivedBytes: members.reduce(0) { $0 + $1.receivedBytes },
            totalBytes: sized ? members.reduce(0) { $0 + max($1.expectedBytes, $1.receivedBytes) } : nil,
            paused: paused && active > 0)
    }

    /// Bytes when every size is known, else finished episodes over all.
    var fraction: Double {
        if let totalBytes, totalBytes > 0 { return min(1, max(0, Double(receivedBytes) / Double(totalBytes))) }
        return total > 0 ? Double(done) / Double(total) : 0
    }

    /// The run's one line: finished over asked for, then what holds it up.
    var headline: String {
        if paused { return "Paused \u{00B7} \(done) of \(total)" }
        if failed > 0 { return "\(done) of \(total) \u{00B7} \(failed) failed" }
        return "\(done) of \(total)"
    }

    /// The bytes line, only when every size is known.
    var bytesLine: String? {
        totalBytes.map { "\(receivedBytes.formatted(.byteCount(style: .file))) of \($0.formatted(.byteCount(style: .file)))" }
    }
}

/// One row's state, in the words every platform shares and as VoiceOver reads it.
nonisolated enum DownloadRowState: Equatable, Sendable {
    case downloaded(bytes: Int64)
    case downloading(percent: Int?)
    case waiting
    case waitingForWiFi
    case paused
    case failed(DownloadRecord.Cause?)

    static func of(_ r: DownloadRecord, paused: Bool, wifiOnly: Bool, onWiFi: Bool) -> DownloadRowState {
        switch r.state {
        case .downloaded: return .downloaded(bytes: r.receivedBytes)
        case .failed: return .failed(r.cause)
        case .queued, .downloading:
            if paused { return .paused }
            if r.state == .downloading { return .downloading(percent: r.fraction.map { Int(($0 * 100).rounded()) }) }
            return wifiOnly && !onWiFi ? .waitingForWiFi : .waiting
        }
    }

    var line: String {
        switch self {
        case .downloaded(let b): b.formatted(.byteCount(style: .file))
        case .downloading(let p): p.map { "\($0) percent" } ?? "Downloading"
        case .waiting: "Waiting"
        case .waitingForWiFi: "Waiting for Wi-Fi"
        case .paused: "Paused"
        case .failed(let cause): cause?.line ?? "Download failed"
        }
    }

    /// "Downloaded, 41 MB", "Downloading, 40 percent", "Waiting", "Paused", "Failed, Connection lost".
    var spoken: String {
        switch self {
        case .downloaded(let b): "Downloaded, \(b.formatted(.byteCount(style: .file)))"
        case .downloading(let p): p.map { "Downloading, \($0) percent" } ?? "Downloading"
        case .waiting: "Waiting"
        case .waitingForWiFi: "Waiting for Wi-Fi"
        case .paused: "Paused"
        case .failed(let cause): cause.map { "Failed, \($0.line)" } ?? "Failed"
        }
    }
}

/// What the storage bar draws: Ear Drama's downloads, everything else used, the rest free; each a share of the device.
nonisolated struct StorageShares: Equatable, Sendable {
    var ours: Double
    var other: Double

    static func of(ours: Int64, free: Int64, total: Int64) -> StorageShares {
        guard total > 0 else { return StorageShares(ours: 0, other: 0) }
        let o = min(1, max(0, Double(ours) / Double(total)))
        let used = min(1, max(0, Double(total - free) / Double(total)))
        return StorageShares(ours: o, other: max(0, used - o))
    }

    static func line(ours: Int64, free: Int64) -> String {
        "\(ours.formatted(.byteCount(style: .file))) used by Ear Drama \u{00B7} \(free.formatted(.byteCount(style: .file))) free"
    }
}

/// The one count in the confirmations: "Remove 12 downloads?".
nonisolated enum DownloadWords {
    static func removeAll(_ n: Int) -> String { "Remove all (\(n))" }
    static func removeAllTitle(_ n: Int) -> String { n == 1 ? "Remove 1 download?" : "Remove \(n) downloads?" }
    static let cancelRunTitle = "Cancel the remaining downloads?"
    static let empty = "No downloads."
}
#endif
