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
    override func stopLoading() {}

    override func startLoading() {
        guard let url = request.url else { return }
        let (status, object) = Self.answer(url.path(), request.httpMethod ?? "GET")
        let data = (try? JSONSerialization.data(withJSONObject: object)) ?? Data()
        let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1",
                                       headerFields: ["Content-Type": "application/json"])!
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: data)
        client?.urlProtocolDidFinishLoading(self)
    }

    static func answer(_ path: String, _ method: String) -> (Int, Any) {
        let time = now.millis
        switch (method, path) {
        case ("GET", "/v1/account"):
            return (200, ["user_id": "u-sam", "created_at": time - 90 * 86_400_000, "providers": ["google"],
                          "last_sync_at": time])
        case ("GET", "/v1/sync"):
            return (200, ["server_time": time, "history": [Any](), "follows": [Any]()])
        case (_, "/v1/sync"), (_, "/v1/sync/merge"):
            return (200, ["server_time": time])
        default:
            return (404, ["error": "not_found"])
        }
    }
}
#endif
