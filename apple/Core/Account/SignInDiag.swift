import Foundation
import OSLog

/// APP_SIGNIN_DIAG=1 (or a file `signindiag.on` in Library/Caches, which a harness copies in): one line per stage of
/// a sign-in attempt in Library/Caches/signindiag.log, stamped with seconds since the first line. Apple's error domain
/// and code, the identity token's claims (never the token), the scene phase, and the Worker's answer. Nothing here
/// changes what is drawn or sent. Without the variable `mark` is a no-op.
nonisolated enum SignInDiag {
    static let enabled: Bool = {
        if ProcessInfo.processInfo.environment["APP_SIGNIN_DIAG"] == "1" { return true }
        guard let dir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first else { return false }
        return FileManager.default.fileExists(atPath: dir.appendingPathComponent("signindiag.on").path)
    }()

    private static let lock = NSLock()
    private static let t0 = Date()

    static func mark(_ line: @autoclosure () -> String) {
        guard enabled, let dir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first else { return }
        let text = String(format: "%7.2f %@\n", Date().timeIntervalSince(t0), line())
        lock.lock(); defer { lock.unlock() }
        let url = dir.appendingPathComponent("signindiag.log")
        if let h = try? FileHandle(forWritingTo: url) {
            _ = try? h.seekToEnd(); try? h.write(contentsOf: Data(text.utf8)); try? h.close()
        } else {
            try? Data(text.utf8).write(to: url)
        }
    }

    static func describe(_ error: Error) -> String {
        if error is WorkerError { return String(describing: error) }
        let e = error as NSError
        var text = "\(e.domain) \(e.code) \(e.localizedDescription)"
        if !e.userInfo.isEmpty { text += " userInfo=\(e.userInfo)" }
        return text
    }

    /// This process's own unified-log lines from the last `seconds` that AuthenticationServices and AuthKit wrote
    /// (the client half of the exchange with the system's sign-in agent), appended to the log after a failure.
    static func dumpAuthLog(seconds: TimeInterval = 120) {
        guard enabled else { return }
        guard let store = try? OSLogStore(scope: .currentProcessIdentifier) else { mark("oslog: store unavailable"); return }
        let since = store.position(date: Date().addingTimeInterval(-seconds))
        guard let entries = try? store.getEntries(at: since) else { mark("oslog: entries unavailable"); return }
        var n = 0
        for case let e as OSLogEntryLog in entries {
            let s = e.subsystem.lowercased()
            let m = e.composedMessage
            guard s.contains("authenticationservices") || s.contains("authkit") || s.contains("akd")
                    || m.contains("ASAuthorization") || m.contains("AKAuthentication") || m.contains("AuthorizationError") else { continue }
            n += 1
            mark("oslog @\(String(format: "%.2f", e.date.timeIntervalSince(t0))) [\(e.subsystem):\(e.category)] \(m.prefix(400))")
        }
        mark("oslog: \(n) auth lines")
    }

    /// The claims that decide whether the Worker accepts a token: audience, issuer, issued/expiry as seconds from now,
    /// and whether the nonce claim is present. No signature check, no token text.
    static func claims(of token: String) -> String {
        let parts = token.split(separator: ".")
        guard parts.count == 3 else { return "token not a JWT" }
        var b64 = String(parts[1]).replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        while b64.count % 4 != 0 { b64 += "=" }
        guard let data = Data(base64Encoded: b64),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return "claims unreadable" }
        let now = Date().timeIntervalSince1970
        let iat = (json["iat"] as? Double).map { Int($0 - now) } ?? 0
        let exp = (json["exp"] as? Double).map { Int($0 - now) } ?? 0
        return "aud=\(json["aud"] ?? "?") iss=\(json["iss"] ?? "?") iat=\(iat)s exp=\(exp)s nonce=\(json["nonce"] != nil)"
    }
}
