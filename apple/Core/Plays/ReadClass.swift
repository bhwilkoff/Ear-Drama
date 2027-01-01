import Foundation

// The class's side of reading together (Decision 082; docs/WORKER.md "Seats" and "Classes"): a student's seat
// (no account, a key held in memory for the app run) and the teacher's class page (seats, casting, progress).
// Every call goes through the one shared client; the teacher's calls refresh the JWT first.

nonisolated struct ReadSeatList: Codable, Equatable, Sendable {
    struct Klass: Codable, Equatable, Sendable { var id: String; var name: String }
    struct Seat: Codable, Equatable, Sendable, Identifiable { var id: String; var label: String; var taken: Bool }
    var `class`: Klass
    var seats: [Seat]
}

nonisolated struct ReadSeatClaim: Codable, Equatable, Sendable {
    var seatKey: String
    var seat: String
    enum CodingKeys: String, CodingKey { case seatKey = "seat_key", seat }
}

nonisolated struct ReadClassDetail: Codable, Equatable, Sendable {
    struct Seat: Codable, Equatable, Sendable, Identifiable {
        var id: String
        var label: String
        var claimed: Bool
        /// A Seat cards seat has a PIN issued.
        var pin: Bool?
    }
    var id: String
    var name: String
    var code: String?
    /// "card" (Seat cards) or "name" (Code and name); nil from a Worker that has not heard of the choice.
    var access: String?
    /// Wrong PINs have closed the card door; only the teacher is told.
    var pinLocked: Bool?
    var seats: [Seat]?
    var under13: Bool?
    var schoolConsent: Bool?
    var endsOn: String?
    var deletesOn: String?

    enum CodingKeys: String, CodingKey {
        case id, name, code, seats, under13, pinLocked = "pin_locked", schoolConsent = "school_consent", endsOn = "ends_on", deletesOn = "deletes_on"
    }
}

nonisolated struct ReadClassEnd: Codable, Equatable, Sendable {
    var id: String
    var endsOn: String
    var deletesOn: String?

    enum CodingKeys: String, CodingKey { case id, endsOn = "ends_on", deletesOn = "deletes_on" }
}

nonisolated struct ReadProgress: Codable, Equatable, Sendable {
    struct Part: Codable, Equatable, Sendable { var part: String; var lines: Int; var recorded: Int; var approved: Int; var again: Int }
    struct SeatRow: Codable, Equatable, Sendable, Identifiable {
        var seat: String
        var label: String
        var parts: [Part]
        var id: String { seat }
    }
    struct Production: Codable, Equatable, Sendable, Identifiable {
        var id: String
        var title: String
        var seats: [SeatRow]
    }
    var productions: [Production]
}

nonisolated struct ReadClassProduction: Codable, Equatable, Sendable {
    var id: String
    var assignments: [ReadSnapshot.Assignment]?
}

nonisolated struct ReadProductionInfo: Codable, Equatable, Sendable {
    var id: String
    var scriptID: String
    var scriptRevision: String
    var assignments: [ReadSnapshot.Assignment]?
}

nonisolated protocol ReadClassWire: Sendable {
    func seatList(code: String) async throws -> ReadSeatList
    func seatClaim(code: String, seat: String, move: Bool) async throws -> ReadSeatClaim
    /// The seat card door (POST /seat/join): with `pin: ""` it asks the way in and names nobody.
    func seatJoin(code: String, pin: String) async throws -> ReadSeatJoin
    func seatCards(_ id: String) async throws -> ReadSeatCards
    func newPin(_ id: String, seat: String) async throws -> ReadNewPin
    func setAccess(_ id: String, access: String) async throws
    /// Opens a card door that wrong PINs closed; cards, code and seats stay (POST /classes/:id/unlock).
    func unlockCards(_ id: String) async throws
    func detail(_ id: String) async throws -> ReadClassDetail
    func progress(_ id: String) async throws -> ReadProgress
    func production(_ pid: String) async throws -> ReadProductionInfo
    func addSeats(_ id: String, text: String) async throws
    func removeSeat(_ id: String, seat: String) async throws
    func releaseSeat(_ id: String, seat: String) async throws
    /// A new class code: the old one opens nothing, and held seats keep their keys (POST /classes/:id/rotate-code).
    func rotateCode(_ id: String) async throws -> String
    func classProduction(_ id: String, scriptID: String, revision: String, cast: [PlaysShare.CastLine]) async throws -> ReadClassProduction
    /// A class production of an own script (`own: true`, its title and episode): its text is still owed.
    func classProduction(_ id: String, own body: OwnShare.MakeBody) async throws -> ReadClassProduction
    func assign(_ pid: String, assignments: [ReadCore.Assignment]) async throws -> [ReadCore.Assignment]
    func deleteClass(_ id: String) async throws
    func setEnd(_ id: String, endsOn: String) async throws -> ReadClassEnd
    func exportClass(_ id: String) async throws -> Data
    func schoolConsent(_ id: String, reference: String) async throws
}

extension ReadClassWire {
    nonisolated func unlockCards(_ id: String) async throws { throw ReadFailure(code: "error") }
}

nonisolated struct WorkerReadClass: ReadClassWire {
    let api: APIClient
    private static let root = "/v1/plays"

    private static func esc(_ s: String) -> String {
        s.addingPercentEncoding(withAllowedCharacters: .alphanumerics.union(CharacterSet(charactersIn: "-_.~"))) ?? s
    }

    private func call(_ method: String, _ path: String, json: [String: Any]? = nil, bearer: Bool = true) async throws -> Data {
        let body = json.flatMap { try? JSONSerialization.data(withJSONObject: $0) }
        let data: Data
        let status: Int
        do {
            (data, status) = bearer
                ? try await api.workerResponse(method, path: path, body: body)
                : try await api.anonWorkerResponse(method, path: path, body: body)
        } catch {
            throw ReadFailure(code: "offline")
        }
        guard 200...299 ~= status else {
            let o = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
            throw ReadFailure(code: o?["error"] as? String ?? (status == 429 ? "rate_limited" : "error"))
        }
        return data
    }

    private func decode<T: Decodable>(_ type: T.Type, _ data: Data) throws -> T {
        do { return try JSONDecoder().decode(T.self, from: data) } catch { throw ReadFailure(code: "error") }
    }

    func seatList(code: String) async throws -> ReadSeatList {
        try decode(ReadSeatList.self, try await call("POST", "\(Self.root)/seat/list", json: ["code": code], bearer: false))
    }

    func seatClaim(code: String, seat: String, move: Bool) async throws -> ReadSeatClaim {
        var body: [String: Any] = ["code": code, "seat": seat]
        if move { body["move"] = true }
        return try decode(ReadSeatClaim.self, try await call("POST", "\(Self.root)/seat/claim", json: body, bearer: false))
    }

    func seatJoin(code: String, pin: String) async throws -> ReadSeatJoin {
        try decode(ReadSeatJoin.self, try await call("POST", "\(Self.root)/seat/join", json: ["code": code, "pin": pin], bearer: false))
    }

    func seatCards(_ id: String) async throws -> ReadSeatCards {
        try decode(ReadSeatCards.self, try await call("POST", "\(Self.root)/classes/\(Self.esc(id))/cards", json: [:]))
    }

    func newPin(_ id: String, seat: String) async throws -> ReadNewPin {
        try decode(ReadNewPin.self, try await call("POST", "\(Self.root)/classes/\(Self.esc(id))/seats/\(Self.esc(seat))/pin", json: [:]))
    }

    func setAccess(_ id: String, access: String) async throws {
        _ = try await call("PATCH", "\(Self.root)/classes/\(Self.esc(id))", json: ["access": access])
    }

    func unlockCards(_ id: String) async throws {
        _ = try await call("POST", "\(Self.root)/classes/\(Self.esc(id))/unlock", json: [:])
    }

    func detail(_ id: String) async throws -> ReadClassDetail {
        try decode(ReadClassDetail.self, try await call("GET", "\(Self.root)/classes/\(Self.esc(id))"))
    }

    func progress(_ id: String) async throws -> ReadProgress {
        try decode(ReadProgress.self, try await call("GET", "\(Self.root)/classes/\(Self.esc(id))/progress"))
    }

    func production(_ pid: String) async throws -> ReadProductionInfo {
        try decode(ReadProductionInfo.self, try await call("GET", "\(Self.root)/productions/\(Self.esc(pid))"))
    }

    func addSeats(_ id: String, text: String) async throws {
        _ = try await call("POST", "\(Self.root)/classes/\(Self.esc(id))/seats", json: ["text": text])
    }

    func removeSeat(_ id: String, seat: String) async throws {
        _ = try await call("DELETE", "\(Self.root)/classes/\(Self.esc(id))/seats/\(Self.esc(seat))")
    }

    func releaseSeat(_ id: String, seat: String) async throws {
        _ = try await call("POST", "\(Self.root)/classes/\(Self.esc(id))/seats/\(Self.esc(seat))/release", json: [:])
    }

    func rotateCode(_ id: String) async throws -> String {
        struct Rotated: Decodable { let code: String }
        return try decode(Rotated.self, try await call("POST", "\(Self.root)/classes/\(Self.esc(id))/rotate-code", json: [:])).code
    }

    func classProduction(_ id: String, scriptID: String, revision: String, cast: [PlaysShare.CastLine]) async throws -> ReadClassProduction {
        let lines = cast.map { ["id": $0.id, "part": $0.part] }
        let body: [String: Any] = ["script_id": scriptID, "script_revision": revision, "cast": lines]
        return try decode(ReadClassProduction.self, try await call("POST", "\(Self.root)/classes/\(Self.esc(id))/productions", json: body))
    }

    func classProduction(_ id: String, own body: OwnShare.MakeBody) async throws -> ReadClassProduction {
        var o: [String: Any] = ["script_id": body.scriptID, "script_revision": body.revision, "own": true,
                                "cast": body.cast.map { ["id": $0.id, "part": $0.part] }]
        if let title = body.title { o["title"] = title }
        if let episode = body.episodeID { o["episode_id"] = episode }
        return try decode(ReadClassProduction.self, try await call("POST", "\(Self.root)/classes/\(Self.esc(id))/productions", json: o))
    }

    func deleteClass(_ id: String) async throws {
        _ = try await call("DELETE", "\(Self.root)/classes/\(Self.esc(id))")
    }

    func setEnd(_ id: String, endsOn: String) async throws -> ReadClassEnd {
        try decode(ReadClassEnd.self, try await call("PATCH", "\(Self.root)/classes/\(Self.esc(id))", json: ["ends_on": endsOn]))
    }

    /// The class's export exactly as the Worker serves it, for the person to save.
    func exportClass(_ id: String) async throws -> Data {
        try await call("GET", "\(Self.root)/classes/\(Self.esc(id))/export")
    }

    func schoolConsent(_ id: String, reference: String) async throws {
        _ = try await call("POST", "\(Self.root)/classes/\(Self.esc(id))/school-consent", json: ["reference": reference])
    }

    func assign(_ pid: String, assignments: [ReadCore.Assignment]) async throws -> [ReadCore.Assignment] {
        let wire = ReadCore.toWire(assignments)
        let data = try await call("PUT", "\(Self.root)/productions/\(Self.esc(pid))/assignments", json: ["assignments": wire])
        let r = try decode(ReadClassProduction.self, data)
        return (r.assignments ?? []).map { ReadCore.Assignment(part: $0.part, seat: $0.seat, from: $0.from, to: $0.to) }
    }
}

nonisolated extension ReadCore {
    /// The casting the Worker takes: a whole part as `{ part, seat }`, a range with its `from` and `to`.
    static func toWire(_ assignments: [Assignment]) -> [[String: Any]] {
        assignments.map { a in
            var o: [String: Any] = ["part": a.part, "seat": a.seat]
            if a.from != nil || a.to != nil {
                o["from"] = a.from.map { $0 as Any } ?? NSNull()
                o["to"] = a.to.map { $0 as Any } ?? NSNull()
            }
            return o
        }
    }
}

nonisolated extension ReadClassWire {
    /// Which way the class lets a student in, asked as a join with no PIN; any other answer is thrown.
    func classWay(code: String) async throws -> SeatDoor.Way {
        do { _ = try await seatJoin(code: code, pin: "") } catch let f as ReadFailure {
            if let way = SeatDoor.way(ofRefusal: f.code) { return way }
            throw f
        }
        return .card
    }
}

/// What the casting board needs from a script, computed once: the cast, words per line, scene starts, part facts.
nonisolated struct ReadCastingFacts: Sendable {
    let cast: [(String, String)]
    let words: [Int]
    let starts: [Int]
    let facts: [ReadCore.PartFacts]
    /// Scene heading index to its printed title.
    let places: [Int: String]

    init(_ script: PlayScript) {
        cast = script.lines.map { ($0.id, $0.part.rawValue) }
        words = script.lines.map { $0.spokenText.split(whereSeparator: { $0.isWhitespace }).count }
        let sections = ScriptReading.sectionsOf(script)
        starts = sections.filter { $0.level != .part }.map(\.index)
        places = Dictionary(sections.map { ($0.index, $0.title) }, uniquingKeysWith: { _, last in last })
        facts = ReadCore.partFacts(cast: cast, words: words, starts: starts).sorted { $0.words > $1.words }
    }

    /// What a scene range is called, as the web's casting board names it. Never a line id (AGENTS: raw data never shows).
    func place(_ scene: Int) -> String { places[scene].flatMap { $0.isEmpty ? nil : $0 } ?? "Opening" }

    /// A part split between seats: "Split · Ann, Bo".
    static func splitLine(_ labels: [String]) -> String { "Split · " + labels.joined(separator: ", ") }
}
