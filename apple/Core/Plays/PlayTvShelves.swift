import Foundation

/// The Apple TV's Browse > Plays shelves read from `library/tv.json` (contract §4.1, B36), never the 1.8 MB index: the copy kept
/// in `Caches/PlayLibrary/` answers at once and the published file is asked for behind it; a device with neither waits for
/// one small file. Nil means the library has no `tv.json` (published before it), and the caller reads the index instead.
nonisolated enum PlayTvShelves {
    typealias Fetch = @Sendable (String) async throws -> Data?

    static let file = "tv.json"

    /// The kept copy, decoded; nil when there is none or it does not read.
    static func kept(cache: URL = LibraryScripts.defaultCache) -> PlayTvDoc? {
        guard let data = try? Data(contentsOf: cache.appending(path: file)),
              let doc = try? JSONDecoder().decode(PlayTvDoc.self, from: data), !doc.plays.isEmpty else { return nil }
        return doc
    }

    /// The published file, decoded and kept; nil when the library has none (404) or it holds no plays. Throws when it could not be fetched.
    static func fetched(fetch: Fetch = { try await APIClient.shared.playsData($0) },
                        cache: URL = LibraryScripts.defaultCache) async throws -> PlayTvDoc? {
        guard let data = try await fetch("library/\(file)"),
              let doc = try? JSONDecoder().decode(PlayTvDoc.self, from: data), !doc.plays.isEmpty else { return nil }
        let target = cache.appending(path: file)
        Task.detached(priority: .utility) {
            try? FileManager.default.createDirectory(at: target.deletingLastPathComponent(), withIntermediateDirectories: true)
            try? data.write(to: target, options: .atomic)
        }
        return doc
    }
}

#if DEBUG
/// Milliseconds since this process began, for a cold-start mark (grep the console for EDPERF); DEBUG only.
nonisolated enum PerfClock {
    static func sinceLaunch(_ label: String) {
        var info = kinfo_proc()
        var size = MemoryLayout<kinfo_proc>.stride
        var mib: [Int32] = [CTL_KERN, KERN_PROC, KERN_PROC_PID, getpid()]
        guard sysctl(&mib, 4, &info, &size, nil, 0) == 0 else { return }
        let start = info.kp_proc.p_starttime
        let began = Double(start.tv_sec) + Double(start.tv_usec) / 1_000_000
        print("EDPERF process+\(Int((Date().timeIntervalSince1970 - began) * 1000))ms \(label)")
    }
}
#endif
