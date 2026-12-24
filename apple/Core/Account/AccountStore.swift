import AuthenticationServices
import Foundation
import Observation
#if os(iOS) || os(tvOS)
import UIKit
#endif

/// Optional sign-in and sync (Decisions 057, 063). Nobody is asked to sign in:
/// every listening verb works signed out, and this store does nothing until
/// someone does. Every call goes through `APIClient`; the tokens live in its
/// Keychain vault, and only the sync cursor and the last sync time live here.
@Observable
final class AccountStore {
    enum Status: Equatable {
        /// The build carries placeholder ids: sign-in is not offered.
        case unavailable
        case signedOut
        case signedIn(AccountProvider)
    }

    private(set) var status: Status
    private(set) var lastSync: Date?
    private(set) var lastError: String?
    private(set) var isWorking = false
    /// The provider of the last sign-in attempt, so Try Again asks the same one.
    private(set) var lastAttempt: AccountProvider?

    @ObservationIgnored let api: APIClient
    @ObservationIgnored private let history: ListeningHistory
    @ObservationIgnored private let follows: FollowedSeries
    @ObservationIgnored private let queue: ListeningQueue
    @ObservationIgnored private let defaults: UserDefaults
    @ObservationIgnored private let device: String
    /// The open catalog's forwarding ids (contract §3.5): another device's rows
    /// may name an id this catalog moved, and land under the id it now is.
    @ObservationIgnored var forwarding: () -> IDForwarding = { IDForwarding() }

    private enum Key {
        static let since = "account.since"
        static let lastSync = "account.lastSync"
        /// The user id whose anonymous merge has been sent for this sign-in.
        static let merged = "account.mergedUser"
        /// Whose sign-in this is, kept beside the Keychain so an end found later still knows whose listening is here.
        static let user = "account.user"
        /// Sign-out with Keep: the account the kept listening was last synced to, and when it signed out. Not forgotten
        /// with the session: the next sign-in reads them (Decision 099).
        static let keptFor = "account.keptFor"
        static let signedOutAt = "account.signedOutAt"
        static let all = [since, lastSync, merged, user]
    }

    init(api: APIClient = .shared, history: ListeningHistory, follows: FollowedSeries, queue: ListeningQueue,
         defaults: UserDefaults = .standard, device: String = AccountStore.deviceName) {
        self.api = api
        self.history = history
        self.follows = follows
        self.queue = queue
        self.defaults = defaults
        self.device = device
        AgeGate.discardLegacy(defaults)
        if !api.config.isAvailable {
            status = .unavailable
        } else if let s = api.storedSession() {
            status = .signedIn(s.provider ?? .apple)
            lastSync = defaults.object(forKey: Key.lastSync) as? Date
            defaults.set(s.userId, forKey: Key.user)
        } else {
            status = .signedOut
            rememberEndedSession()
        }
        if status != .unavailable, let draw = LaunchDoors.current.accountDraw {
            status = .signedOut
            if draw == "error" { report(NSError(domain: "com.apple.AuthenticationServices.AuthorizationError", code: 1000)) }
        }
    }

    var isSignedIn: Bool { if case .signedIn = status { true } else { false } }
    var isGoogleAvailable: Bool { api.config.isGoogleAvailable }
    var googleClientID: String? { api.config.googleClientID }

    // MARK: - Sign-in

    /// After the provider answers: trade its token at the Worker, send what the
    /// device kept while signed out (once), then read the account's rows.
    func signIn(provider: AccountProvider, idToken: String, nonce: String, appleUserID: String? = nil) async {
        guard status == .signedOut else { SignInDiag.mark("signIn skipped: status is not signedOut"); return }
        isWorking = true
        SignInDiag.mark("worker call start")
        do {
            let session = try await api.signIn(provider: provider, idToken: idToken, nonce: nonce, device: device,
                                     appleUserID: appleUserID)
            SignInDiag.mark("worker call ok")
            forgetAccountState()
            defaults.set(session.userId, forKey: Key.user)
            status = .signedIn(provider)
            isWorking = false
            await sync()
        } catch {
            SignInDiag.mark("worker call failed \(SignInDiag.describe(error))")
            isWorking = false
            report(error)
        }
    }

    func signInWithGoogle(code: String, request: GoogleAuthRequest) async {
        do {
            let token = try await api.googleIdentityToken(code: code, request: request)
            await signIn(provider: .google, idToken: token, nonce: request.nonce)
        } catch {
            report(error)
        }
    }

    /// A new sign-in attempt clears the last one's error, so what shows under the buttons is this attempt's.
    func beginAttempt(_ provider: AccountProvider) {
        lastError = nil
        lastAttempt = provider
    }

    /// A sign-in the provider refused or the person abandoned halfway.
    func report(_ error: Error, otherwise: String = "Sign-in did not finish.") {
        if let worker = error as? WorkerError {
            lastError = worker.message
        } else if (error as NSError).domain == "com.apple.AuthenticationServices.AuthorizationError", (error as NSError).code == 1000 {
            // Apple's own sheet could not reach Apple (seen on the Duo after Touch ID, 2026-12-21): the app was never handed a token.
            lastError = "Apple could not connect. Try again."
        } else {
            lastError = otherwise
        }
    }

    // MARK: - Sync

    /// Merge once after sign-in, then upload what changed here, then read what
    /// changed elsewhere since the last read. One sync at a time.
    func sync() async {
        guard isSignedIn, !isWorking else { return }
        // Another call (a play's) found the session over and cleared it.
        guard let session = api.storedSession() else { return sessionEnded() }
        isWorking = true
        defer { isWorking = false }
        do {
            var merged = false
            if defaults.string(forKey: Key.merged) != session.userId {
                let after = Self.mergeAfter(kept: defaults.string(forKey: Key.keptFor),
                                            signedOutAt: defaults.object(forKey: Key.signedOutAt) as? Date,
                                            signingIn: session.userId)
                if let after {
                    history.leaveBehind(upTo: after)
                    follows.leaveBehind(upTo: after)
                    queue.leaveBehind(upTo: after)
                }
                try await upload(all: true, after: after)
                defaults.removeObject(forKey: Key.keptFor)
                defaults.removeObject(forKey: Key.signedOutAt)
                defaults.set(session.userId, forKey: Key.merged)
                merged = true
            } else {
                try await upload(all: false)
            }
            let since = (defaults.object(forKey: Key.since) as? NSNumber)?.int64Value ?? 0
            let down = try await api.syncRead(since: since)
            history.apply(down.history)
            follows.apply(down.follows)
            queue.apply(down.queue, afterMerge: merged)
            let forwarding = forwarding()
            history.forward(forwarding)
            queue.forward(forwarding)
            follows.forward(forwarding)
            defaults.set(NSNumber(value: down.serverTime), forKey: Key.since)
            let now = Date()
            lastSync = now
            defaults.set(now, forKey: Key.lastSync)
            lastError = nil
        } catch WorkerError.sessionEnded {
            sessionEnded()
        } catch {
            report(error, otherwise: "That did not finish.")
        }
    }

    /// `all` is the anonymous merge (POST /v1/sync/merge); otherwise only the
    /// pending rows go, by PUT. At most 500 rows of a kind per upload.
    private func upload(all: Bool, after: Date? = nil) async throws {
        let rows = history.syncRows(all: all, after: after)
        var followRows = follows.syncRows(all: all, after: after)
        var queueState = queue.syncState(all: all, after: after)
        var chunks = stride(from: 0, to: rows.count, by: SyncUpload.maximumRows).map {
            Array(rows[$0..<min($0 + SyncUpload.maximumRows, rows.count)])
        }
        if chunks.isEmpty { chunks = [[]] }
        for chunk in chunks {
            let followChunk = Array(followRows.prefix(SyncUpload.maximumRows))
            followRows.removeFirst(followChunk.count)
            let upload = SyncUpload(device: device, history: chunk.isEmpty ? nil : chunk,
                                    follows: followChunk.isEmpty ? nil : followChunk, queue: queueState)
            if upload.history == nil, upload.follows == nil, upload.queue == nil, !all { return }
            _ = all ? try await api.syncMerge(upload) : try await api.syncUpload(upload)
            history.markSynced(chunk)
            follows.markSynced(followChunk)
            if let sent = queueState { queue.markSynced(sent) }
            queueState = nil
        }
        if !followRows.isEmpty {
            let upload = SyncUpload(device: device, history: nil, follows: Array(followRows.prefix(SyncUpload.maximumRows)))
            _ = all ? try await api.syncMerge(upload) : try await api.syncUpload(upload)
            follows.markSynced(upload.follows ?? [])
        }
    }

    // MARK: - Sign out and deletion

    /// Which kept rows the next sign-in may send (Decision 099): everything when nothing was kept for another
    /// account, or when the same account signs in again; otherwise only what changed after the sign-out.
    nonisolated static func mergeAfter(kept: String?, signedOutAt: Date?, signingIn: String) -> Date? {
        guard let kept, kept != signingIn else { return nil }
        return signedOutAt
    }

    /// Ends this sign-in. With `keepingListening` the device's history, queue and follows stay and are remembered as
    /// this account's; without it they leave the device (the account keeps its copy). Takes, productions and scripts
    /// are never touched. The account's tokens, sync state and age answer leave either way.
    func signOut(keepingListening keep: Bool = true) async {
        let user = api.storedSession()?.userId
        await api.signOut()
        forgetAccountState()
        AgeGate.forget(account: user, defaults)
        if keep, let user {
            rememberLeaving(user)
        } else {
            clearListening()
        }
        status = api.config.isAvailable ? .signedOut : .unavailable
    }

    /// History, queue and follows leave this device; the next person starts clean (a shared device).
    func clearListening() {
        history.clear()
        queue.clearAll()
        follows.clearAll()
        defaults.removeObject(forKey: Key.keptFor)
        defaults.removeObject(forKey: Key.signedOutAt)
    }

    /// Deletes the account and all its rows at the Worker. An Apple account
    /// sends a fresh authorization code so the Worker revokes the Apple token.
    /// Throws when the Worker did not confirm; the account is then kept.
    func deleteAccount(appleAuthorizationCode: String?) async throws {
        isWorking = true
        defer { isWorking = false }
        let user = api.storedSession()?.userId
        do {
            _ = try await api.deleteAccount(appleAuthorizationCode: appleAuthorizationCode)
        } catch {
            report(error, otherwise: "That did not finish.")
            throw error
        }
        forgetAccountState()
        AgeGate.forget(account: user, defaults)
        status = .signedOut
    }

    /// The provider this account signed in with, for Delete Account's
    /// re-authorization.
    var provider: AccountProvider? {
        if case let .signedIn(p) = status { p } else { nil }
    }

    /// At launch: an Apple ID that revoked this app in Settings is signed out
    /// here too (Sign in with Apple's credential state).
    func start() async {
        guard let session = api.storedSession(), session.provider == .apple, let user = session.appleUserId else { return }
        let state = try? await ASAuthorizationAppleIDProvider().credentialState(forUserID: user)
        if state == .revoked || state == .notFound { await signOut() }
    }

    /// A session that ends by itself leaves the record a sign-out with Keep does (Decision 099), so the next account
    /// gets no older rows, whether or not this one's merge went through. Once: the account's own keys then go, as they
    /// do at a sign-out, so a later launch does not move the cut-off. (`merged` alone: a build before `user`.)
    private func rememberEndedSession() {
        guard let user = defaults.string(forKey: Key.user) ?? defaults.string(forKey: Key.merged) else { return }
        rememberLeaving(user)
        forgetAccountState()
    }

    private func sessionEnded() {
        rememberEndedSession()
        status = .signedOut
        lastError = WorkerError.sessionEnded.message
    }

    /// A record of another account is still here only while this one's merge is owed (a merge removes it): the device
    /// then holds two people's rows, so the record names nobody and the next sign-in sends nothing older.
    private func rememberLeaving(_ user: String) {
        let kept = defaults.string(forKey: Key.keptFor)
        defaults.set(kept == nil || kept == user ? user : "", forKey: Key.keptFor)
        defaults.set(Date(), forKey: Key.signedOutAt)
    }

    private func forgetAccountState() {
        for key in Key.all { defaults.removeObject(forKey: key) }
        lastSync = nil
        lastError = nil
    }

    static var deviceName: String {
        #if os(iOS)
        UIDevice.current.userInterfaceIdiom == .pad ? "ipad" : "iphone"
        #elseif os(tvOS)
        "appletv"
        #elseif os(macOS)
        "mac"
        #else
        "apple"
        #endif
    }
}
