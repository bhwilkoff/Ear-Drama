import Foundation

/// Shared API client — ALL network calls go through this singleton.
/// Views never call URLSession directly. Same architectural rule as
/// `js/api.js` (web) and `ApiClient.kt` (Android).
///
/// Every Worker call runs `refreshIfNeeded()` first (AGENTS.md hard rule;
/// Decision 063): under five minutes left on the access token, it is
/// refreshed before the call, ONE refresh at a time, because the Worker reads
/// a refresh token sent twice as stolen and ends every session of that sign-in.
/// A 401 on a call gets one refresh and one retry, then surfaces.
actor APIClient {
    #if SHOTS
    static let shared = APIClient(config: .bundled, vault: ShotsServer.sessionVault())
    #else
    static let shared = APIClient(config: .bundled, vault: KeychainVault())
    #endif

    /// Refresh when less than this is left on the access token.
    static let refreshMargin: TimeInterval = 5 * 60

    nonisolated let config: AccountConfig
    private nonisolated let vault: any SessionVault
    private let session: URLSession
    private let now: @Sendable () -> Date
    private var refreshTask: Task<WorkerSession, Error>?

    init(config: AccountConfig, vault: any SessionVault, session: URLSession = .shared,
         now: @escaping @Sendable () -> Date = { Date() }) {
        self.config = config
        self.vault = vault
        self.session = session
        self.now = now
    }

    /// The pair in the Keychain, read without a call.
    nonisolated func storedSession() -> WorkerSession? { vault.load() }

    // MARK: - Hosts we do not run (no token)

    /// A plain-text file served by a host we do not run (archive.org's
    /// automatic transcripts, contract §3.1). No token: it is not a Worker.
    func text(from url: URL) async throws -> String {
        var request = URLRequest(url: url, timeoutInterval: 20)
        request.setValue("text/plain", forHTTPHeaderField: "Accept")
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse, 200...299 ~= http.statusCode else {
            throw URLError(.badServerResponse)
        }
        return String(decoding: data, as: UTF8.self)
    }

    /// The sound pack's manifest or one of its files (B32 §5.2), from where the pack is served. No token: not a Worker.
    func soundPackData(_ url: URL) async throws -> Data {
        let request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 60)
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse, 200...299 ~= http.statusCode else { throw URLError(.badServerResponse) }
        guard data.count <= 20_000_000 else { throw URLError(.dataLengthExceedsMaximum) }
        return data
    }

    /// A transcript's times as archive.org serves them (`.vtt`, beside the `.txt`), with the status: a 404 is an answer
    /// (no times), not a failure. No token: it is not a Worker. The text is capped before it is read.
    func transcriptCues(_ url: URL) async throws -> (String, Int) {
        var request = URLRequest(url: url, timeoutInterval: 20)
        request.setValue("text/vtt, text/plain", forHTTPHeaderField: "Accept")
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
        guard data.count <= 4_000_000 else { throw URLError(.dataLengthExceedsMaximum) }
        return (String(decoding: data, as: UTF8.self), http.statusCode)
    }

    /// A byte range of a recording on archive.org (`StartTiming.sniff` reads its frame headers).
    /// Short timeout: the player is waiting on it to start.
    func bytes(of url: URL, range: ClosedRange<Int>) async throws -> Data {
        var request = URLRequest(url: url, timeoutInterval: 4)
        request.setValue("bytes=\(range.lowerBound)-\(range.upperBound)", forHTTPHeaderField: "Range")
        let (stream, response) = try await session.bytes(for: request)
        guard let http = response as? HTTPURLResponse, 200...299 ~= http.statusCode else {
            throw URLError(.badServerResponse)
        }
        // A host that ignores the range sends the whole file: stop at what was asked for.
        var data = Data(capacity: range.count)
        for try await byte in stream {
            data.append(byte)
            if data.count >= range.count { break }
        }
        return data
    }

    /// A public file (a GitHub Release asset: the Kokoro model, Decision 078) appended to `file` from its current
    /// length on, with `Range: bytes=N-`. A server that ignores the range sends the whole file (200), and the file
    /// starts again. `progress` hears the bytes on disk. No token: it is not a Worker.
    func download(_ url: URL, appendingTo file: URL, progress: @escaping @Sendable (Int64) -> Void) async throws {
        let fm = FileManager.default
        if !fm.fileExists(atPath: file.path) { fm.createFile(atPath: file.path, contents: nil) }
        let handle = try FileHandle(forWritingTo: file)
        defer { try? handle.close() }
        var at = Int64(try handle.seekToEnd())
        var request = URLRequest(url: url, timeoutInterval: 60)
        if at > 0 { request.setValue("bytes=\(at)-", forHTTPHeaderField: "Range") }
        let (stream, response) = try await session.bytes(for: request)
        guard let http = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
        if http.statusCode == 416 { return }  // nothing past the end: the file is whole
        guard http.statusCode == 200 || http.statusCode == 206 else { throw URLError(.badServerResponse) }
        if http.statusCode == 200, at > 0 {
            try handle.truncate(atOffset: 0)
            at = 0
        }
        var chunk = Data(capacity: 1 << 16)
        for try await byte in stream {
            chunk.append(byte)
            if chunk.count == 1 << 16 {
                try Task.checkCancellation()
                try handle.write(contentsOf: chunk)
                at += Int64(chunk.count)
                chunk.removeAll(keepingCapacity: true)
                progress(at)
            }
        }
        try handle.write(contentsOf: chunk)
        progress(at + Int64(chunk.count))
    }

    /// The published evenings (contract §8), or nil when no file is published.
    /// A static file beside the catalog, not a Worker: no token.
    func tonight(from url: URL = CatalogSource.tonightURL) async throws -> TonightFile? {
        let request = URLRequest(url: url, cachePolicy: .reloadRevalidatingCacheData, timeoutInterval: 20)
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
        if http.statusCode == 404 { return nil }
        guard 200...299 ~= http.statusCode else { throw URLError(.badServerResponse) }
        return try TonightFile.decode(data)
    }

    /// A published file under the site's `data/plays/` (the play library, contract §4.1), or nil on a 404.
    /// Public data beside the catalog, not a Worker: no token, no refresh.
    func playsData(_ path: String, base: URL = CatalogSource.playsURL) async throws -> Data? {
        let request = URLRequest(url: base.appending(path: path), cachePolicy: .reloadRevalidatingCacheData, timeoutInterval: 12)
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
        if http.statusCode == 404 { return nil }
        guard 200...299 ~= http.statusCode else { throw URLError(.badServerResponse) }
        return data
    }

    /// The genre stations (contract §8), or nil when none is published.
    func stations(from url: URL = CatalogSource.stationsURL) async throws -> StationsFile? {
        let request = URLRequest(url: url, cachePolicy: .reloadRevalidatingCacheData, timeoutInterval: 20)
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
        if http.statusCode == 404 { return nil }
        guard 200...299 ~= http.statusCode else { throw URLError(.badServerResponse) }
        return try StationsFile.decode(data)
    }

    /// Google's token endpoint: the code and the PKCE verifier for an identity
    /// token, which is only ever handed to the Worker. An installed app's
    /// client has no secret.
    func googleIdentityToken(code: String, request auth: GoogleAuthRequest) async throws -> String {
        var request = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!, timeoutInterval: 20)
        request.httpMethod = "POST"
        request.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        var form = URLComponents()
        form.queryItems = [
            URLQueryItem(name: "client_id", value: auth.clientID),
            URLQueryItem(name: "code", value: code),
            URLQueryItem(name: "code_verifier", value: auth.verifier),
            URLQueryItem(name: "redirect_uri", value: auth.redirectURI),
            URLQueryItem(name: "grant_type", value: "authorization_code"),
        ]
        request.httpBody = Data((form.percentEncodedQuery ?? "").utf8)
        let (data, status) = try await send(request)
        guard 200...299 ~= status else { throw WorkerError.http(status: status, code: nil) }
        struct Answer: Decodable { let id_token: String }
        guard let answer = try? JSONDecoder().decode(Answer.self, from: data) else { throw WorkerError.badResponse }
        return answer.id_token
    }

    // MARK: - The Worker: sign-in

    /// Trades a provider's identity token for the Worker's pair, kept in the
    /// Keychain. Returns the session and whether this sign-in made the account.
    func signIn(provider: AccountProvider, idToken: String, nonce: String, device: String,
                appleUserID: String? = nil) async throws -> WorkerSession {
        struct Body: Encodable { let idToken: String; let nonce: String; let device: String }
        let data = try await worker("POST", "/v1/auth/\(provider.rawValue)",
                                    body: Body(idToken: idToken, nonce: nonce, device: device), token: nil)
        var s = try decode(WorkerSession.self, data)
        s.provider = provider
        s.appleUserId = appleUserID
        vault.save(s)
        return s
    }

    /// Call BEFORE any request to the Worker. Returns a session with at least
    /// `refreshMargin` left, refreshing first when it has less.
    @discardableResult
    func refreshIfNeeded() async throws -> WorkerSession {
        guard config.isAvailable else { throw WorkerError.notConfigured }
        guard let current = vault.load() else { throw WorkerError.signedOut }
        if current.accessExpiry.timeIntervalSince(now()) > Self.refreshMargin { return current }
        return try await refresh(replacing: current)
    }

    /// One refresh at a time: a second caller waits for the first one's answer,
    /// and a caller holding a pair that was already replaced takes the new one.
    private func refresh(replacing stale: WorkerSession) async throws -> WorkerSession {
        if let running = refreshTask { return try await running.value }
        if let current = vault.load(), current.refreshToken != stale.refreshToken { return current }
        let task = Task { try await self.performRefresh(stale) }
        refreshTask = task
        defer { refreshTask = nil }
        return try await task.value
    }

    private func performRefresh(_ stale: WorkerSession) async throws -> WorkerSession {
        struct Body: Encodable { let refreshToken: String }
        do {
            let data = try await worker("POST", "/v1/auth/refresh", body: Body(refreshToken: stale.refreshToken), token: nil)
            var fresh = try decode(WorkerSession.self, data)
            fresh.provider = stale.provider
            fresh.appleUserId = stale.appleUserId
            vault.save(fresh)
            return fresh
        } catch WorkerError.http(401, _) {
            vault.clear()
            throw WorkerError.sessionEnded
        }
    }

    // MARK: - The Worker: signed-in calls

    func account() async throws -> AccountInfo {
        try decode(AccountInfo.self, try await authorized("GET", "/v1/account"))
    }

    func syncRead(since: Int64) async throws -> SyncDown {
        try decode(SyncDown.self, try await authorized("GET", "/v1/sync", query: [URLQueryItem(name: "since", value: String(since))]))
    }

    func syncUpload(_ upload: SyncUpload) async throws -> SyncAck {
        try decode(SyncAck.self, try await authorized("PUT", "/v1/sync", body: upload))
    }

    /// The one-time send of what the device kept while signed out.
    func syncMerge(_ upload: SyncUpload) async throws -> SyncAck {
        try decode(SyncAck.self, try await authorized("POST", "/v1/sync/merge", body: upload))
    }

    /// Ends this sign-in at the Worker; the Keychain is cleared whatever the
    /// Worker answers, so the device is signed out either way.
    func signOut() async {
        defer { vault.clear() }
        guard vault.load() != nil else { return }
        _ = try? await authorized("POST", "/v1/auth/signout")
    }

    /// Deletes the account and every row it owns. `appleAuthorizationCode` is
    /// a FRESH code, so the Worker can revoke the Apple token (Decision 063).
    /// The Keychain is cleared only once the Worker confirms.
    func deleteAccount(appleAuthorizationCode: String?) async throws -> DeletionResult {
        struct Body: Encodable { let appleAuthorizationCode: String? }
        let result = try decode(DeletionResult.self, try await authorized(
            "DELETE", "/v1/account", body: Body(appleAuthorizationCode: appleAuthorizationCode)))
        vault.clear()
        return result
    }

    /// A signed-in Worker call that hands back the status with the body, for
    /// the plays routes, whose refusals carry a detail the screen names.
    /// `path` is already percent-encoded (a part is `role%3AHAMLET`). Refreshed
    /// first; a 401 gets one refresh and one retry, like every other call.
    func workerResponse(_ method: String, path: String, body: Data? = nil, contentType: String? = nil,
                        headers: [String: String] = [:]) async throws -> (Data, Int) {
        let current = try await refreshIfNeeded()
        let first = try await rawWorker(method, path, body, contentType, headers, token: current.accessToken)
        guard first.1 == 401 else { return first }
        let fresh = try await refresh(replacing: current)
        return try await rawWorker(method, path, body, contentType, headers, token: fresh.accessToken)
    }

    /// A Worker GET that needs no account (an open invite, the finished listing): no bearer, no
    /// refresh, and a 401 is never retried. `path` is already percent-encoded.
    /// `fresh` never answers from the local cache: the open invitation changes by the second as parts are taken.
    func openWorkerResponse(path: String, headers: [String: String] = [:], fresh: Bool = false) async throws -> (Data, Int) {
        try await rawWorker("GET", path, nil, nil, headers, token: nil, fresh: fresh)
    }

    /// The takes inbox long poll (docs/WORKER.md): refreshed first, a 40 second wait, and the `x-take` header back with the bytes.
    func workerInboxResponse(path: String) async throws -> (Data, Int, String?) {
        let current = try await refreshIfNeeded()
        return try await inbox(path: path, token: current.accessToken, headers: [:])
    }

    /// A read room's pickup: no account, the member key in `headers`.
    func anonInboxResponse(path: String, headers: [String: String]) async throws -> (Data, Int, String?) {
        try await inbox(path: path, token: nil, headers: headers)
    }

    /// An own script's text (docs/WORKER.md "Own scripts"): the bytes as the Worker hashed them and the `x-script` header
    /// that names them. `bearer` for a member of a production; an invite, a seat and a room carry their own key in `headers`.
    func scriptResponse(path: String, headers: [String: String], bearer: Bool) async throws -> (Data, Int, String?) {
        let token = bearer ? try await refreshIfNeeded().accessToken : nil
        return try await inbox(path: path, token: token, headers: headers, header: "x-script", timeout: 60)
    }

    private func inbox(path: String, token: String?, headers: [String: String], header: String = "x-take",
                       timeout: TimeInterval = 40) async throws -> (Data, Int, String?) {
        guard let base = config.workerURL else { throw WorkerError.notConfigured }
        let root = base.absoluteString.hasSuffix("/") ? String(base.absoluteString.dropLast()) : base.absoluteString
        guard let url = URL(string: root + path) else { throw WorkerError.badResponse }
        var request = URLRequest(url: url, timeoutInterval: timeout)
        request.httpMethod = "GET"
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        for (name, value) in headers { request.setValue(value, forHTTPHeaderField: name) }
        let data: Data
        let response: URLResponse
        do { (data, response) = try await session.data(for: request) } catch { throw WorkerError.transport }
        guard let http = response as? HTTPURLResponse else { throw WorkerError.badResponse }
        return (data, http.statusCode, http.value(forHTTPHeaderField: header))
    }

    /// A Worker call that needs no account (a read room, a seat): no bearer, no refresh. `path` is already percent-encoded.
    func anonWorkerResponse(_ method: String, path: String, body: Data? = nil,
                            headers: [String: String] = [:], timeout: TimeInterval? = nil) async throws -> (Data, Int) {
        try await rawWorker(method, path, body, nil, headers, token: nil, timeout: timeout)
    }

    /// The `wss://` form of a Worker path, for a read room's socket; nil when no Worker is configured.
    nonisolated func workerSocketURL(path: String) -> URL? {
        guard let base = config.workerURL else { return nil }
        let root = base.absoluteString.hasSuffix("/") ? String(base.absoluteString.dropLast()) : base.absoluteString
        guard root.hasPrefix("http") else { return nil }
        return URL(string: "ws" + root.dropFirst(4) + path)
    }

    private func rawWorker(_ method: String, _ path: String, _ body: Data?, _ contentType: String?,
                           _ headers: [String: String], token: String?, timeout: TimeInterval? = nil, fresh: Bool = false) async throws -> (Data, Int) {
        guard let base = config.workerURL else { throw WorkerError.notConfigured }
        let root = base.absoluteString.hasSuffix("/") ? String(base.absoluteString.dropLast()) : base.absoluteString
        guard let url = URL(string: root + path) else { throw WorkerError.badResponse }
        var request = URLRequest(url: url, timeoutInterval: timeout ?? ((body?.count ?? 0) > 1_000_000 ? 120 : 20))
        request.httpMethod = method
        if fresh { request.cachePolicy = .reloadIgnoringLocalCacheData }
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        if let body {
            request.setValue(contentType ?? "application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = body
        }
        for (name, value) in headers { request.setValue(value, forHTTPHeaderField: name) }
        return try await send(request)
    }

    // MARK: - Plumbing

    private func authorized(_ method: String, _ path: String, query: [URLQueryItem] = [],
                            body: (any Encodable)? = nil) async throws -> Data {
        let current = try await refreshIfNeeded()
        do {
            return try await worker(method, path, query: query, body: body, token: current.accessToken)
        } catch WorkerError.http(401, _) {
            let fresh = try await refresh(replacing: current)
            return try await worker(method, path, query: query, body: body, token: fresh.accessToken)
        }
    }

    private func worker(_ method: String, _ path: String, query: [URLQueryItem] = [],
                        body: (any Encodable)? = nil, token: String?) async throws -> Data {
        guard let base = config.workerURL else { throw WorkerError.notConfigured }
        var components = URLComponents(url: base.appendingPathComponent(path), resolvingAgainstBaseURL: false)!
        if !query.isEmpty { components.queryItems = query }
        var request = URLRequest(url: components.url!, timeoutInterval: 20)
        request.httpMethod = method
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        if let body {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try WorkerJSON.encoder().encode(body)
        }
        let (data, status) = try await send(request)
        if path.hasPrefix("/v1/auth") { SignInDiag.mark("worker \(path) answered \(status)\(200...299 ~= status ? "" : " " + String(decoding: data.prefix(160), as: UTF8.self))") }
        guard 200...299 ~= status else {
            struct Problem: Decodable { let error: String? }
            throw WorkerError.http(status: status, code: (try? JSONDecoder().decode(Problem.self, from: data))?.error)
        }
        return data
    }

    private func send(_ request: URLRequest) async throws -> (Data, Int) {
        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            SignInDiag.mark("transport error on \(request.url?.path ?? "?"): \(SignInDiag.describe(error))")
            throw WorkerError.transport
        }
        guard let http = response as? HTTPURLResponse else { throw WorkerError.badResponse }
        return (data, http.statusCode)
    }

    private func decode<T: Decodable>(_ type: T.Type, _ data: Data) throws -> T {
        do { return try WorkerJSON.decoder().decode(T.self, from: data) } catch { throw WorkerError.badResponse }
    }
}
