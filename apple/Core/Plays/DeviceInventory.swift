#if os(iOS) || os(macOS)
import Foundation

/// The classes this device holds a seat in (names only; the key is in the Keychain).
nonisolated enum HomeSeats {
    static let key = "ed.homeSeats"
    static func load(_ defaults: UserDefaults = .standard) -> [SeatLink] {
        guard let d = defaults.data(forKey: key), let l = try? JSONDecoder().decode([SeatLink].self, from: d) else { return [] }
        return l
    }
    static func add(_ s: SeatLink, _ defaults: UserDefaults = .standard) {
        let l = load(defaults).filter { $0.classID != s.classID } + [s]
        if let d = try? JSONEncoder().encode(l) { defaults.set(d, forKey: key) }
    }
}

/// One ear drama or reading kept on this device (PLAYS-DESIGN §12.12, Decision 099): who made it, its takes, its size.
struct DeviceItem: Identifiable, Equatable {
    enum Kind: Equatable { case earDrama, reading }
    let id: String
    let title: String
    let kind: Kind
    /// A class seat's name, else nil: the person on the account (or no account) made it.
    let seat: String?
    let takes: Int
    let bytes: Int64
}

/// "My work on this device": what a shared device holds of one person's recording, so a student can see it and take it away.
enum DeviceInventory {
    static func items(_ store: ProductionStore) -> [DeviceItem] {
        items(store.productions, shares: store.shares) { bytes(in: store.folder($0)) }
    }

    /// Pure: the productions as rows, newest first as the store holds them.
    static func items(_ productions: [Production], shares: [String: ProductionShare], size: (String) -> Int64) -> [DeviceItem] {
        productions.map { p in
            DeviceItem(id: p.id, title: p.title, kind: p.room == nil ? .earDrama : .reading,
                       seat: shares[p.id]?.seat?.label, takes: p.takes.count, bytes: size(p.id))
        }
    }

    static func bytes(in folder: URL) -> Int64 {
        guard let walk = FileManager.default.enumerator(at: folder, includingPropertiesForKeys: [.fileSizeKey]) else { return 0 }
        var total: Int64 = 0
        for case let url as URL in walk { total += Int64((try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0) }
        return total
    }
}

/// The words under a row: who made it, what it is, its takes and its size.
enum DeviceItemText {
    static func detail(_ item: DeviceItem, account: Bool) -> String {
        var parts = [item.seat ?? (account ? "Account" : "You")]
        if item.kind == .reading { parts.append("Reading") }
        parts.append(item.takes == 1 ? "1 take" : "\(item.takes) takes")
        parts.append(ByteCountFormatter.string(fromByteCount: item.bytes, countStyle: .file))
        return parts.joined(separator: " \u{00B7} ")
    }
}
#endif
