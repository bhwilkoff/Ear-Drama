import Foundation

// Credits (PLAYS-DESIGN §2.14 rule 11, §11.5): what a finished play's file and a published drama's page say about who
// made it, from data alone. js/plays-core.js `creditsOf` and `pageCredits`; cases: catalog/tests/golden/credits.json.

nonisolated struct Credits: Equatable, Sendable {
    struct Part: Equatable, Sendable {
        let part: PartID
        /// "" when the take's performer gave no name.
        let name: String
    }

    let title: String
    let parts: [Part]
    let sound: [String]
    let artist: String
    let comment: String

    /// A class's production, whose file names no seat: a class room's or one of unknown kind, a seat's, the Worker's class record.
    static func isClass(_ production: Production, share: ProductionShare?, classID: String? = nil) -> Bool {
        (production.room != nil && production.roomKind != "adult") || share?.seat != nil || classID != nil
    }

    static func of(_ production: Production, script: PlayScript, classOnly: Bool = false) -> Credits {
        let cut = script.scoped(for: production)
        func name(_ part: PartID) -> String {
            (production.state(of: part).performer ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        }
        var spoken: [PartID] = []
        var recorded: Set<PartID> = []
        var makers: [String] = []
        for line in classOnly ? [] : cut.lines {
            let part = line.part
            let heard = production.usableTake(for: line.id) != nil
            if part == .sound {
                if heard { makers.append(name(.sound)) }
                continue
            }
            if !spoken.contains(part) { spoken.append(part) }
            if heard { recorded.insert(part) }
        }
        let ids = Set(classOnly ? [] : cut.lines.map(\.id))
        for slot in production.sound?.slots ?? [] where !slot.silent && ids.contains(slot.line) {
            for sound in slot.sounds {
                if case let .take(id) = sound.src, let take = production.take(id) { makers.append(name(take.part)) }
            }
        }
        let parts = spoken.filter(recorded.contains).map { Part(part: $0, name: name($0)) }
        let soundNames = once(makers)
        let by = cut.isAttributed && !cut.authorLine.isEmpty ? "Attributed to \(cut.authorLine)" : cut.authorLine
        var lines: [String] = []
        if !by.isEmpty { lines.append(cut.isAttributed ? by : "By \(by)") }
        lines += parts.filter { !$0.name.isEmpty }.map { "\($0.part.title): \($0.name)" }
        if !soundNames.isEmpty { lines.append("Sound: \(soundNames.joined(separator: ", "))") }
        let artists = once(parts.map(\.name) + soundNames)
        return Credits(title: production.title, parts: parts, sound: soundNames,
                       artist: artists.isEmpty ? by : artists.joined(separator: ", "), comment: lines.joined(separator: "; "))
    }

    private static func once(_ names: [String]) -> [String] {
        var seen: Set<String> = []
        return names.filter { !$0.isEmpty && seen.insert($0).inserted }
    }
}

extension FinishedDramas {
    /// A published drama's credits in the page's order: as listed (order of first speech), Sound last.
    static func pageCredits(_ credits: [FinishedPlay.Credit]) -> [FinishedPlay.Credit] {
        let sound = PartID.sound.rawValue
        return credits.filter { $0.part != sound } + credits.filter { $0.part == sound }
    }
}

/// The finished M4A's tags: `moov/udta/meta/ilst`, as music players read them, chunk offsets moved with the `moov`.
/// The AAC writer (`AVAudioFile`) takes no metadata, so the named copy is tagged after it is made.
nonisolated enum MP4Tags {
    enum Failure: Error { case notMP4 }

    private struct Box { let type: String; let at: Int; let size: Int; let head: Int }
    private static let containers: Set<String> = ["moov", "trak", "mdia", "minf", "stbl"]

    private static func number(_ b: [UInt8], _ at: Int, _ width: Int) -> UInt64 {
        b[at..<at + width].reduce(0) { $0 << 8 | UInt64($1) }
    }

    private static func bytes(_ value: UInt64, _ width: Int) -> [UInt8] {
        (0..<width).map { UInt8(truncatingIfNeeded: value >> (8 * (width - 1 - $0))) }
    }

    private static func boxes(_ b: [UInt8], from: Int, to: Int) throws -> [Box] {
        var out: [Box] = []
        var at = from
        while at + 8 <= to {
            var size = number(b, at, 4)
            var head = 8
            if size == 1, at + 16 <= to { size = number(b, at + 8, 8); head = 16 } else if size == 0 { size = UInt64(to - at) }
            guard size >= UInt64(head), size <= UInt64(to - at) else { throw Failure.notMP4 }
            out.append(Box(type: String(decoding: b[at + 4..<at + 8], as: Unicode.ASCII.self), at: at, size: Int(size), head: head))
            at += Int(size)
        }
        return out
    }

    private static func box(_ type: [UInt8], _ body: [UInt8]) -> [UInt8] { bytes(UInt64(body.count + 8), 4) + type + body }
    private static func box(_ type: String, _ body: [UInt8]) -> [UInt8] { box(Array(type.utf8), body) }

    private static func shift(_ b: inout [UInt8], from start: Int, to end: Int, past: Int, by delta: Int) throws {
        for child in try boxes(b, from: start, to: end) {
            if containers.contains(child.type) {
                try shift(&b, from: child.at + child.head, to: child.at + child.size, past: past, by: delta)
            } else if child.type == "stco" || child.type == "co64" {
                let width = child.type == "co64" ? 8 : 4
                let count = Int(number(b, child.at + child.head + 4, 4))
                var at = child.at + child.head + 8
                for _ in 0..<count {
                    let offset = Int(number(b, at, width))
                    if offset >= past { b.replaceSubrange(at..<at + width, with: bytes(UInt64(offset + delta), width)) }
                    at += width
                }
            }
        }
    }

    /// `data` (an M4A) with its title, artist and comment written, any tags it had replaced; empty fields are left out.
    static func tagged(_ data: Data, title: String, artist: String, comment: String) throws -> Data {
        // `©nam`, `©ART`, `©cmt`: the first byte is 0xA9, not UTF-8's two.
        let values: [(String, String)] = [("nam", title), ("ART", artist), ("cmt", comment)]
        let items = values.filter { !$0.1.isEmpty }.flatMap { name, text in
            box([0xA9] + Array(name.utf8), box("data", [0, 0, 0, 1, 0, 0, 0, 0] + Array(text.utf8)))
        }
        if items.isEmpty { return data }
        let written: Set<[UInt8]> = Set(values.map { [0xA9] + Array($0.0.utf8) })
        let b = [UInt8](data)
        guard let moov = try boxes(b, from: 0, to: b.count).first(where: { $0.type == "moov" }) else { throw Failure.notMP4 }
        let handler = box("hdlr", [UInt8](repeating: 0, count: 8) + Array("mdirappl".utf8) + [UInt8](repeating: 0, count: 9))
        func piece(_ x: Box) -> [UInt8] { Array(b[x.at..<x.at + x.size]) }
        let children = try boxes(b, from: moov.at + moov.head, to: moov.at + moov.size)
        var kept: [UInt8] = []
        // What the encoder wrote beside the names stays: Apple's gapless count (`iTunSMPB`) is an `ilst` item.
        var others: [UInt8] = []
        if let udta = children.first(where: { $0.type == "udta" }) {
            let inside = try boxes(b, from: udta.at + udta.head, to: udta.at + udta.size)
            kept = inside.filter { $0.type != "meta" }.flatMap(piece)
            for old in inside where old.type == "meta" {
                for list in try boxes(b, from: old.at + old.head + 4, to: old.at + old.size) where list.type == "ilst" {
                    others += try boxes(b, from: list.at + list.head, to: list.at + list.size)
                        .filter { !written.contains(Array(b[$0.at + 4..<$0.at + 8])) }.flatMap(piece)
                }
            }
        }
        let meta = box("meta", [0, 0, 0, 0] + handler + box("ilst", others + items))
        var next = box("moov", children.filter { $0.type != "udta" }.flatMap(piece) + box("udta", kept + meta))
        try shift(&next, from: 8, to: next.count, past: moov.at + moov.size, by: next.count - moov.size)
        return Data(b[0..<moov.at] + next + b[(moov.at + moov.size)...])
    }
}
