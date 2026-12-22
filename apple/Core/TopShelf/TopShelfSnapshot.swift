import Foundation

/// The Continue items the Apple TV app hands to its Top Shelf extension. The
/// extension cannot open the app's UserDefaults or the catalog, so the app
/// writes this small file into the App Group container (tvOS may write only
/// there and to Caches) and the extension reads it. Compiled into both.
nonisolated struct TopShelfSnapshot: Codable, Equatable, Sendable {
    struct Item: Codable, Equatable, Sendable {
        let id: String
        let title: String
        let series: String
        /// Nil from `make` when no face may ride the shelf: a credited portrait rides only
        /// as the face the item's Detail shows with its credit, one select away
        /// (tvOS-DESIGN §9.3). `publish` then fills it with the show's drawn label.
        let artURL: URL?
        let link: URL
        /// The time left in the episode ("15 min left"), nil where the length is not known.
        var left: String? = nil

        /// A sectioned item has one line of text: the series, then the episode, then the time left.
        var label: String {
            let name = title == series ? series : "\(series): \(title)"
            return left.map { "\(name) \u{00B7} \($0)" } ?? name
        }
    }

    static let appGroup = "group.app.eardrama"
    static let fileName = "topshelf.json"
    /// Home's Continue shelf shows ten; so does the Top Shelf.
    static let limit = 10

    var items: [Item]
    /// When the app wrote the file; nil in a file from before 1.3.8.
    var writtenAt: Date? = nil

    /// A list nobody has refreshed in this long is no longer what they are listening to.
    static let shelfLife: TimeInterval = 14 * 24 * 60 * 60

    /// `eardrama://episode/{percent-encoded id}` (DEEP_LINKS.md).
    static func link(forEpisode id: String) -> URL {
        var allowed = CharacterSet.urlPathAllowed
        allowed.remove("/")
        let encoded = id.addingPercentEncoding(withAllowedCharacters: allowed) ?? id
        return URL(string: "eardrama://episode/\(encoded)") ?? URL(string: "eardrama://library")!
    }

    /// `eardrama://play/{percent-encoded id}`: Play on a Continue item resumes it (DEEP_LINKS.md).
    static func link(playing id: String) -> URL {
        var allowed = CharacterSet.urlPathAllowed
        allowed.remove("/")
        let encoded = id.addingPercentEncoding(withAllowedCharacters: allowed) ?? id
        return URL(string: "eardrama://play/\(encoded)") ?? link(forEpisode: id)
    }

    /// What the Top Shelf shows: the items, or nil so tvOS keeps the static image.
    static func shelf(from snapshot: TopShelfSnapshot?, now: Date = Date()) -> [Item]? {
        guard let items = snapshot?.items, !items.isEmpty else { return nil }
        if let written = snapshot?.writtenAt, now.timeIntervalSince(written) > shelfLife { return nil }
        return items
    }

    /// The snapshot's folder: the App Group's Library/Caches. A tvOS device refuses a write at the group
    /// container's root (EPERM, "You don't have permission to save the file", seen on Ben Bedroom 2026-12-03:
    /// the Top Shelf never got a Continue item); the Simulator allows it, so only a device shows it.
    static func groupContainer() -> URL? {
        guard let root = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroup) else { return nil }
        let caches = root.appendingPathComponent("Library/Caches", isDirectory: true)
        try? FileManager.default.createDirectory(at: caches, withIntermediateDirectories: true)
        return caches
    }

    func write(to directory: URL, now: Date = Date()) throws {
        var stamped = self
        stamped.writtenAt = now
        let data = try JSONEncoder().encode(stamped)
        try data.write(to: directory.appendingPathComponent(Self.fileName), options: .atomic)
    }

    static func read(from directory: URL) -> TopShelfSnapshot? {
        guard let data = try? Data(contentsOf: directory.appendingPathComponent(fileName)) else { return nil }
        return try? JSONDecoder().decode(TopShelfSnapshot.self, from: data)
    }
}
