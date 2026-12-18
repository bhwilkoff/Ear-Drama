import Foundation

/// The one Join field's rule (PLAYS-DESIGN §12.1 rule 2; the web's `js/join-core.js`, case for case in
/// `JoinCoreTests`): what a typed code or a pasted link opens, and the links a share card carries. A reading's code
/// is six characters and a class's eight, both in the Worker's alphabet: case, spaces and dashes are forgiven, O
/// reads as 0 and I or L as 1. A class code rides a link's fragment, so no server log holds it.
nonisolated enum JoinCore {
    static let roomLength = ReadCore.codeLength
    static let classLength = 8
    static let site = "eardrama.org"
    static let origin = "https://eardrama.org"

    enum Target: Equatable, Sendable {
        case room(String, classCode: String?)
        case klass(String)
        /// Another page of the site, as its path.
        case link(String)
    }

    /// The code as the Worker keeps it, or nil when a character is none of the alphabet's.
    static func clean(_ typed: String) -> String? {
        var out = ""
        for ch in typed.uppercased() {
            if ch == " " || ch == "-" || ch == "_" { continue }
            if ch == "I" || ch == "L" { out.append("1"); continue }
            if ch == "O" { out.append("0"); continue }
            guard ReadCore.codeAlphabet.contains(ch) else { return nil }
            out.append(ch)
        }
        return out
    }

    static func roomCode(_ typed: String) -> String? { clean(typed).flatMap { $0.count == roomLength ? $0 : nil } }
    static func classCode(_ typed: String) -> String? { clean(typed).flatMap { $0.count == classLength ? $0 : nil } }

    /// The class code a link's fragment carries (`#class=CODE`), or nil.
    static func classOfHash(_ hash: String?) -> String? {
        var h = hash ?? ""
        if h.hasPrefix("#") { h.removeFirst() }
        let named = URLComponents(string: "x:?\(h)")?.queryItems?.first { $0.name == "class" }?.value
        return classCode(named ?? "")
    }

    /// What the field opens, or nil for anything else. `host` is a second host read as the site's (the web's own
    /// page host; the apps pass none).
    static func target(_ typed: String, host: String = site) -> Target? {
        let text = typed.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return nil }
        guard text.contains(where: { "/.?#:".contains($0) }) else {
            guard let c = clean(text) else { return nil }
            if c.count == roomLength { return .room(c, classCode: nil) }
            if c.count == classLength { return .klass(c) }
            return nil
        }
        let hasScheme = text.range(of: "^[a-z][a-z0-9+.-]*://", options: [.regularExpression, .caseInsensitive]) != nil
        guard let u = URLComponents(string: hasScheme ? text : "https://\(text)"),
              let scheme = u.scheme?.lowercased(), scheme == "http" || scheme == "https",
              let name = u.host?.lowercased(), !name.isEmpty else { return nil }
        let full = u.port.map { "\(name):\($0)" } ?? name
        guard [site, "www.\(site)", host.lowercased()].contains(full) else { return nil }
        let segs = u.percentEncodedPath.split(separator: "/").map(String.init)
        let items = u.queryItems ?? []
        let hash = u.percentEncodedFragment ?? ""
        let inRoom = segs.first == "read" ? (segs.count > 1 ? segs[1] : "") : (items.first { $0.name == "read-room" }?.value ?? "")
        if segs.first == "parts" || inRoom == "parts" {
            if let c = classOfHash(hash) { return .klass(c) }
            return .link("/parts")
        }
        if let room = roomCode(inRoom), !items.contains(where: { $0.name == "screen" }) {
            return .room(room, classCode: classOfHash(hash))
        }
        let path = u.percentEncodedPath.isEmpty ? "/" : u.percentEncodedPath
        let query = u.percentEncodedQuery.flatMap { $0.isEmpty ? nil : "?\($0)" } ?? ""
        return .link(path + query + (hash.isEmpty ? "" : "#\(hash)"))
    }

    /// A code in groups a person can read aloud: 3 + 3 for a reading, 4 + 4 for a class.
    static func grouped(_ code: String) -> String {
        let half = (code.count + 1) / 2
        return "\(code.prefix(half)) \(code.dropFirst(half))"
    }

    static func spoken(_ code: String) -> String { "Code " + code.map(String.init).joined(separator: " ") }

    /// A reading's link; a class's reading carries its class code, so a device with no seat goes straight to the names.
    static func roomLink(_ origin: String = origin, code: String, klass: String? = nil) -> String {
        "\(origin)/read/\(code)" + (klass.map { "#class=\($0)" } ?? "")
    }

    /// A class's link to Your Parts.
    static func partsLink(_ origin: String = origin, klass: String) -> String { "\(origin)/parts#class=\(klass)" }

    /// The address a person types, with no scheme: `eardrama.org/read`.
    static func address(_ host: String = site, _ path: String) -> String { "\(host)/\(path)" }
}

/// A class code that came in a link or the Join field, held for the app run and never written down (a shared device
/// keeps nothing at rest); `room` is the reading it came with, so only that reading goes on to the names by itself.
@MainActor
enum JoinHold {
    private(set) static var held: (code: String, room: String?)?
    private static var shown: Set<String> = []

    static func hold(_ code: String?, room: String? = nil) { held = code.map { ($0, room) } }
    static var classCode: String? { held?.code }

    /// True the first time this run sees this room, so its share card opens itself once.
    static func firstSight(_ room: String) -> Bool { shown.insert(room).inserted }
}
