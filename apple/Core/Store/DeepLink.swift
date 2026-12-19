import Foundation

/// What an opened URL asks for (DEEP_LINKS.md). `onOpenURL` and the Universal
/// Link continuation post the answer to the inbox and never route themselves.
nonisolated enum DeepLink {
    /// Every `eardrama://` link and its `https://eardrama.org` twin share a path:
    /// `series/{key}`, `episode/{id}` (`?play=1` resumes it; `play/{id}` is the app link Top Shelf's Play uses), `person/{id}`, `drama/{pid}`, `search?q=&genre=&decade=&network=&script=1&sort=`
    /// (and `browse` with the same parameters, Decision 092), `library`, `parts`,
    /// `read/{CODE}` (`?screen` for the shared screen), `read/pair` (a screen's pairing code), `invite#{token}`. Anything else (another host, the OAuth callback, an
    /// unknown path) opens nothing, so the app stays where it was. `read` with no code is the Join field; `#class={CODE}`
    /// on `parts` or on a reading's link is a class's share card (PLAYS-DESIGN §12.1 rule 2a): the class's names, no code typed.
    static func parse(_ url: URL) -> AppStore.InboxRequest? {
        if let token = inviteToken(url) { return .invite(token) }
        guard let segments = segments(url), let head = segments.first else { return nil }
        let value = segments.count > 1 && !segments[1].isEmpty ? segments[1] : nil
        switch head {
        case "series": return value.map { .series($0) }
        case "episode":
            let plays = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.contains { $0.name == "play" && $0.value == "1" } ?? false
            return value.map { plays ? .play($0) : .episode($0) }
        case "play": return value.map { .play($0) }
        case "person": return value.map { .person($0) }
        case "drama": return value.map { .drama($0) }
        case "search", "browse":
            // `+` is a space, as the web's URLSearchParams reads it.
            let items = (URLComponents(url: url, resolvingAgainstBaseURL: false)?.percentEncodedQueryItems ?? []).map {
                let plain = $0.value?.replacingOccurrences(of: "+", with: " ")
                return URLQueryItem(name: $0.name, value: plain.map { $0.removingPercentEncoding ?? $0 })
            }
            return .search(items.first(where: { $0.name == "q" })?.value ?? "", filters: SearchFilters(queryItems: items))
        case "library": return .tab("library")
        case "parts": return JoinCore.classOfHash(url.fragment(percentEncoded: true)).map { .seat(classCode: $0, room: nil) } ?? .parts
        case "read":
            // A TV or projector with no code yet shows one (web `?read-room=pair&screen=1`, Android `ReadPair`).
            if value?.lowercased() == "pair" { return .readPair }
            guard let value else { return .join }
            guard let code = ReadCore.normalizeCode(value) else { return nil }
            let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
            if items.contains(where: { $0.name == "screen" }) { return .readRoom(code, screen: true) }
            return JoinCore.classOfHash(url.fragment(percentEncoded: true)).map { .seat(classCode: $0, room: code) } ?? .readRoom(code, screen: false)
        default: return nil
        }
    }

    /// The decoded path segments, the custom scheme's host first. Nil for a
    /// link that is not ours.
    private static func segments(_ url: URL) -> [String]? {
        let path = url.path(percentEncoded: true).split(separator: "/").map(String.init)
        let raw: [String]
        if url.scheme?.lowercased() == "eardrama" {
            raw = (url.host(percentEncoded: true).map { [$0] } ?? []) + path
        } else if isOurs(url) {
            raw = path
        } else {
            return nil
        }
        return raw.map { $0.removingPercentEncoding ?? $0 }
    }

    /// 32 random bytes as base64url: 43 characters.
    static func isToken(_ s: String) -> Bool {
        s.utf8.count == 43 && s.utf8.allSatisfy { b in
            (b >= 0x30 && b <= 0x39) || (b >= 0x41 && b <= 0x5A) || (b >= 0x61 && b <= 0x7A) || b == 0x2D || b == 0x5F
        }
    }

    /// The token from `…/invite#{token}`, or from the `#invite={token}` the
    /// web's 404 forwarder leaves.
    static func inviteToken(_ url: URL) -> String? {
        guard url.scheme == "eardrama" || isOurs(url) else { return nil }
        let hash = url.fragment ?? ""
        if let named = URLComponents(string: "x:?\(hash)")?.queryItems?.first(where: { $0.name == "invite" })?.value,
           isToken(named) { return named }
        return isInvitePath(url) && isToken(hash) ? hash : nil
    }

    private static func isOurs(_ url: URL) -> Bool {
        let host = url.host?.lowercased() ?? ""
        return url.scheme == "https" && (host == "eardrama.org" || host.hasSuffix(".eardrama.org"))
    }

    private static func isInvitePath(_ url: URL) -> Bool {
        if url.scheme == "eardrama" { return url.host == "invite" }
        return isOurs(url) && (url.path == "/invite" || url.path == "/invite/")
    }
}
