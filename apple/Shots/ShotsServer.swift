#if SHOTS
import Foundation

/// The capture build's whole Worker (tools/shots.json, docs/SCREEN-CAPTURE.md in the template): invented people, the same
/// as tools/shots_web.js. A build made with SHOTS is another app (its id ends in .shots), holds no address of the real
/// server, keeps no key in the keychain, and answers every Worker request here, so its pictures show nobody's account.
nonisolated final class ShotsServer: URLProtocol, @unchecked Sendable {
    static let host = "shots.invalid"

    /// Signed in as Sam Rivera unless APP_SIGNED_OUT=1.
    static let signedOut = ProcessInfo.processInfo.environment["APP_SIGNED_OUT"] == "1"

    /// The fixed day the invented rows are dated (APP_NOW).
    static let now: Date = ProcessInfo.processInfo.environment["APP_NOW"]
        .flatMap { ISO8601DateFormatter().date(from: $0) } ?? Date()

    static func start() { URLProtocol.registerClass(ShotsServer.self) }

    static func sessionVault() -> any SessionVault {
        let later = Date(timeIntervalSinceNow: 86_400).millis
        return MemoryVault(signedOut ? nil : WorkerSession(accessToken: "shots", accessExpiresAt: later,
                                                           refreshToken: "shots", refreshExpiresAt: later,
                                                           userId: "u-sam", provider: .google))
    }

    override class func canInit(with request: URLRequest) -> Bool { request.url?.host == host }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func stopLoading() { NSObject.cancelPreviousPerformRequests(withTarget: self) }

    override func startLoading() {
        guard let url = request.url else { return }
        let path = url.path()
        let method = request.httpMethod ?? "GET"
        // A long poll is held, so the app never asks in a tight loop.
        if method == "GET", path.hasSuffix("/takes/inbox") { return hold(20, nil) }
        if method == "GET", path == "/v1/read/\(Self.roomCode)", url.query?.contains("gen=") == true {
            return hold(8, (200, Self.room()))
        }
        let (status, object) = Self.answer(path, method, body: Self.body(request), key: request.value(forHTTPHeaderField: "x-read-key"))
        send(status, object)
    }

    private var held: (Int, Any)?

    private func hold(_ seconds: TimeInterval, _ answer: (Int, Any)?) {
        held = answer
        perform(#selector(answerHeld), with: nil, afterDelay: seconds)
    }

    @objc private func answerHeld() {
        if let held { send(held.0, held.1) } else { send(204, [String: Any]()) }
    }

    private func send(_ status: Int, _ object: Any) {
        guard let url = request.url else { return }
        let data = (try? JSONSerialization.data(withJSONObject: object)) ?? Data()
        let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1",
                                       headerFields: ["Content-Type": "application/json"])!
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: data)
        client?.urlProtocolDidFinishLoading(self)
    }

    private static func body(_ request: URLRequest) -> [String: Any] {
        var data = request.httpBody ?? Data()
        if data.isEmpty, let stream = request.httpBodyStream {
            stream.open()
            defer { stream.close() }
            var buffer = [UInt8](repeating: 0, count: 4096)
            while true {
                let n = stream.read(&buffer, maxLength: buffer.count)
                if n <= 0 { break }
                data.append(buffer, count: n)
            }
        }
        return (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
    }

    static func answer(_ path: String, _ method: String, body: [String: Any] = [:], key: String? = nil) -> (Int, Any) {
        let time = now.millis
        switch (method, path) {
        case ("GET", "/v1/account"):
            return (200, ["user_id": "u-sam", "created_at": time - 90 * 86_400_000, "providers": ["google"],
                          "last_sync_at": time])
        case ("GET", "/v1/sync"):
            return (200, ["server_time": time, "history": [Any](), "follows": [Any]()])
        case (_, "/v1/sync"), (_, "/v1/sync/merge"):
            return (200, ["server_time": time])
        case ("GET", "/v1/plays/consent"):
            return (200, ["version": "shots", "text": "Your recording is shared with the people in this ear drama.",
                          "uploads": true, "publishes": true])
        case ("GET", "/v1/plays/classes"):
            return (200, ["teaching": [klassRow("C1"), klassRow("C2")], "member_of": [Any]()])
        case ("GET", "/v1/plays/classes/C1"), ("GET", "/v1/plays/classes/C2"):
            var one = klassRow(String(path.suffix(2)))
            one["access"] = "name"
            one["seats"] = names.enumerated().map { i, name in
                ["id": "S\(i + 1)", "label": name, "claimed": i < 2] as [String: Any]
            }
            return (200, one)
        case ("GET", "/v1/plays/classes/C1/progress"):
            let seats: [[String: Any]] = (0..<2).map { i in
                ["seat": "S\(i + 1)", "label": names[i],
                 "parts": [["part": "role:" + classRoles[i], "lines": 24 - i * 6, "recorded": 9, "approved": 4, "again": 0]]]
            }
            return (200, ["class_id": "C1", "productions": [["id": "P1", "title": "After Taps", "seats": seats]]])
        case ("GET", "/v1/plays/classes/C2/progress"):
            return (200, ["class_id": "C2", "productions": [Any]()])
        case ("GET", "/v1/plays/productions/P1"):
            return (200, ["id": "P1", "scriptID": "gut-49295", "scriptRevision": "7977c17c8c34",
                          "assignments": [["part": "role:POLLY", "seat": "S1"], ["part": "role:BIJAH", "seat": "S2"]]])
        case ("GET", "/v1/plays/productions"):
            return (200, ["productions": [Any]()])
        case ("GET", "/v1/plays/finished"):
            return (200, ["productions": finished()])
        case ("GET", "/v1/plays/finished/d0"):
            return (200, finished()[0])
        case ("GET", "/v1/plays/open/invite"):
            return (200, invite())
        case ("POST", "/v1/plays/invites/view"):
            var view = invite()
            view["member"] = false
            return (200, view)
        case ("POST", "/v1/read"):
            var made = room()
            made["member_key"] = "k0"
            made["transport"] = "poll"
            return (201, made)
        case ("POST", "/v1/read/pair"):
            return (201, ["pair_code": "4T7M2K", "pair_key": "shots", "expires_at": time + 600_000])
        case ("GET", "/v1/read/pair/4T7M2K"):
            return (200, ["paired": false])
        case ("POST", "/v1/read/\(roomCode)/join"):
            // A join that names a seat is how the app asks which kind of room it is.
            if body["seat"] != nil { return (400, ["error": "adult_rooms_have_no_seats"]) }
            var joined = room(role: body["role"] as? String ?? "reader")
            joined["member_key"] = "k0"
            joined["transport"] = "poll"
            return (200, joined)
        case ("GET", "/v1/read/\(roomCode)"):
            if key == "-" { return (403, ["error": "not_a_member"]) }
            return (200, room())
        case ("POST", "/v1/read/\(roomCode)/send"):
            return (200, room())
        default:
            return (404, ["error": "not_found"])
        }
    }

    // MARK: The invented class, room, and ear dramas (as tools/shots_web.js has them)

    static let roomCode = "7K3M9Q"
    static let inviteToken = String(repeating: "A", count: 43)
    private static let names = ["Sam Rivera", "Maya Chen", "Noah Brooks", "Ivy Osei", "Leo Marin", "Zoe Patel"]
    private static let classRoles = ["POLLY", "BIJAH"]

    private static func klassRow(_ id: String) -> [String: Any] {
        let young = id == "C2"
        return ["id": id, "name": young ? "Room 4 Players" : "Room 7 Radio", "code": young ? "WXYZ6789" : "ABCD2345",
                "under13": young, "school_consent": false, "ends_on": "2027-06-15"]
    }

    private static func finished() -> [[String: Any]] {
        let plays = [("gut-47826", "A Tender Attachment"), ("gut-49295", "After Taps")]
        return plays.enumerated().map { i, play -> [String: Any] in
            return ["id": "d\(i)", "script_id": play.0, "title": play.1, "archive_url": "https://archive.org/details/eardrama-d\(i)",
             "published_at": now.millis - Int64(i) * 9 * 86_400_000,
             "credits": ["EBEN", "CLAP", "HOR"].enumerated().map { j, role in ["part": "role:" + role, "name": names[j]] }]
        }
    }

    private static func invite() -> [String: Any] {
        let held = ["EBEN": "Maya Chen", "CLAP": "Sam Rivera"]
        let parts: [[String: Any]] = ["CLAP", "EBEN", "HOR", "TIM", "PIC", "OAK", "LOOP"].map { role in
            var part: [String: Any] = ["id": "role:" + role, "lineCount": role == "EBEN" ? 41 : 17,
                                       "status": role == "HOR" ? "recording" : held[role] == nil ? "open" : "done"]
            if let name = held[role] ?? (role == "HOR" ? "Noah Brooks" : nil) { part["performer"] = name }
            return part
        }
        return ["id": "p1", "scriptID": "gut-47826", "scriptRevision": "e59dc8559b3a", "title": "A Tender Attachment",
                "parts": parts, "members": [["name": "Ana Whitfield", "director": true], ["name": "Sam Rivera", "director": false]] as [[String: Any]],
                "takes": [Any](), "chosen": [String: String](), "next": "role:TIM"]
    }

    private static func room(role: String = "reader") -> [String: Any] {
        ["code": roomCode, "kind": "adult", "mode": "read", "script_id": "gut-47826", "script_revision": "e59dc8559b3a",
         "cursor": "L0003", "cursor_gen": 1, "generation": 1, "locked": false, "ended": false, "leader": "m0", "read_open": false,
         "waiting_for_leader": false,
         "you": ["id": "m0", "role": role, "name": "Sam Rivera", "leads": role != "screen", "owner": role != "screen",
                 "receives": role != "screen"] as [String: Any],
         "reads_now": ["part": "role:CLAP", "members": [String]()] as [String: Any],
         "members": [["id": "m0", "role": "reader", "name": "Sam Rivera", "live": true],
                     ["id": "m1", "role": "reader", "name": "Maya Chen", "live": true],
                     ["id": "m2", "role": "reader", "name": "Noah Brooks", "live": true]] as [[String: Any]],
         "present": 3, "claims": ["role:EBEN": "m1"], "seats": [Any](), "assignments": [Any](), "done": [String](),
         "server_time": Double(Date().millis), "read_at": Double(Date().millis - 760_000)]
    }
}
#endif
