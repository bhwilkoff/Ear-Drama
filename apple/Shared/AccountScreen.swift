import AuthenticationServices
import SwiftUI

/// Library's last row (iOS-DESIGN §4.10, macOS-DESIGN §4.4, tvOS-DESIGN §4.9):
/// "Account" and its state. Disabled, with no error, while the build carries
/// placeholder ids.
struct AccountRow: View {
    @Environment(AccountStore.self) private var account

    var body: some View {
        NavigationLink(value: Route.account) {
            LabeledContent {
                Text(summary)
            } label: {
                Label("Account", systemImage: "person.crop.circle")
            }
        }
        .disabled(account.status == .unavailable)
    }

    private var summary: String {
        switch account.status {
        case .unavailable: return "Not available"
        case .signedOut: return "Not signed in"
        case .signedIn:
            if account.lastError != nil { return "Sync failed" }
            guard let last = account.lastSync else { return "Not synced yet" }
            return AccountSyncText.line(last)
        }
    }
}

/// The account's state and verbs: what it is, when it last synced, the last
/// error, Sync Now, Sign Out, and Delete Account.
struct AccountStatusSection: View {
    @Environment(AccountStore.self) private var account
    let provider: AccountProvider

    var body: some View {
        Section {
            LabeledContent("Signed in with", value: provider.title)
            LabeledContent("Last sync") {
                if let last = account.lastSync {
                    Text(verbatim: last.formatted(date: .abbreviated, time: .shortened))
                } else {
                    Text("Never")
                }
            }
            if let error = account.lastError {
                Label(error, systemImage: "exclamationmark.triangle")
                    .foregroundStyle(Color.semanticError)
            }
            Button("Sync Now") { Task { await account.sync() } }
                .disabled(account.isWorking)
        }
    }
}

/// Apple's own button, with the nonce's hash in the request and the raw nonce
/// sent to the Worker. No name or email is asked for: the Worker keeps neither.
struct AppleSignInButton: View {
    @Environment(AccountStore.self) private var account
    @State private var nonce = SignInNonce.make()
    @Environment(\.scenePhase) private var scenePhase

    #if DEBUG
    @State private var probe = AppleAuthorization()
    #endif

    var body: some View {
        #if DEBUG
        if ProcessInfo.processInfo.environment["APP_SIGNIN_PATH"] == "controller" {
            // Probe only: the same request through an ASAuthorizationController this view holds, to separate the
            // SwiftUI button from the request.
            Button("Sign in with Apple") {
                let raw = SignInNonce.make()
                SignInDiag.mark("controller request built, scene \(scenePhase)")
                Task {
                    do {
                        let r = try await probe.request(nonceHash: SignInNonce.sha256Hex(raw))
                        guard let token = r.identityToken else { SignInDiag.mark("controller success, no token"); return }
                        SignInDiag.mark("controller success, \(SignInDiag.claims(of: token))")
                        await account.signIn(provider: .apple, idToken: token, nonce: raw, appleUserID: r.user)
                    } catch {
                        SignInDiag.mark("controller failure \(SignInDiag.describe(error))")
                        SignInDiag.dumpAuthLog(seconds: 60)
                        if !AppleAuthorization.isCanceled(error) { account.report(error) }
                    }
                }
            }
        } else {
            systemButton
        }
        #else
        systemButton
        #endif
    }

    private var systemButton: some View {
        SignInWithAppleButton(.signIn) { request in
            nonce = SignInNonce.make()
            request.requestedScopes = []
            request.nonce = SignInNonce.sha256Hex(nonce)
            SignInDiag.mark("apple request built, scene \(scenePhase)")
        } onCompletion: { result in
            switch result {
            case .success(let authorization):
                guard let r = AppleAuthorization.result(from: authorization), let token = r.identityToken else {
                    SignInDiag.mark("apple success but no identity token")
                    account.report(WorkerError.badResponse)
                    return
                }
                SignInDiag.mark("apple success, \(SignInDiag.claims(of: token))")
                let raw = nonce
                Task { await account.signIn(provider: .apple, idToken: token, nonce: raw, appleUserID: r.user) }
            case .failure(let error):
                SignInDiag.mark("apple failure \(SignInDiag.describe(error)), canceled=\(AppleAuthorization.isCanceled(error)), scene \(scenePhase)")
                SignInDiag.dumpAuthLog()
                if !AppleAuthorization.isCanceled(error) { account.report(error) }
            }
        }
        .onChange(of: scenePhase) { _, phase in SignInDiag.mark("scene \(phase)") }
    }
}

/// Sign Out asks about this device's work (Decision 099, iOS-DESIGN §4.13): Keep merges listening only into the same
/// account later and leaves the ear dramas; Clear removes listening and everything made here (`DeviceWork`), the same
/// erase as Library's Clear This Device. tvOS holds listening only.
struct SignOutModifier: ViewModifier {
    @Environment(AccountStore.self) private var account
    @Binding var isPresented: Bool
    #if os(iOS) || os(macOS)
    @Environment(PlaysLibrary.self) private var plays
    #endif

    func body(content: Content) -> some View {
        #if os(iOS) || os(macOS)
        content.confirmationDialog("Sign Out", isPresented: $isPresented, titleVisibility: .visible) {
            Button("Keep on This Device") { Task { await account.signOut(keepingListening: true) } }
            Button("Clear This Device", role: .destructive) {
                Task {
                    await account.signOut(keepingListening: false)
                    await DeviceWork.clear(plays: plays)
                }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            let counts = DeviceWork.counts(plays: plays)
            if !counts.isEmpty { Text(counts.sentence) }
        }
        #else
        content.confirmationDialog("Sign Out", isPresented: $isPresented, titleVisibility: .visible) {
            Button("Keep Listening on This Device") { Task { await account.signOut(keepingListening: true) } }
            Button("Clear Listening from This Device", role: .destructive) { Task { await account.signOut(keepingListening: false) } }
            Button("Cancel", role: .cancel) {}
        }
        #endif
    }
}

/// The confirmation, then (for an Apple account) a fresh authorization code,
/// then the deletion.
struct DeleteAccountModifier: ViewModifier {
    @Environment(AccountStore.self) private var account
    @Binding var isPresented: Bool
    @State private var apple = AppleAuthorization()

    func body(content: Content) -> some View {
        content.confirmationDialog("Delete Account?", isPresented: $isPresented, titleVisibility: .visible) {
            Button("Delete Account", role: .destructive) { Task { await delete() } }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text(AccountSyncText.deleteMessage)
        }
    }

    private func delete() async {
        var code: String?
        if account.provider == .apple {
            do {
                code = try await apple.request().authorizationCode
            } catch {
                if !AppleAuthorization.isCanceled(error) { account.report(error) }
                return
            }
        }
        try? await account.deleteAccount(appleAuthorizationCode: code)
    }
}

#if os(iOS) || os(macOS)
struct AccountScreen: View {
    @Environment(AccountStore.self) private var account
    @State private var confirmDelete = false
    @State private var confirmSignOut = false

    var body: some View {
        List {
            switch account.status {
            case .unavailable:
                Text("Sign-in is not available.")
                    .foregroundStyle(Color.brandTextMuted)
            case .signedOut:
                Section {
                    // A phone's width at most (iOS-DESIGN §3.6d): at regular width an 800 pt sign-in bar reads as a banner.
                    SignInButtons().frame(maxWidth: 375, alignment: .leading)
                }
            case .signedIn(let provider):
                AccountStatusSection(provider: provider)
                Section {
                    Button("Sign Out") { confirmSignOut = true }
                        .modifier(SignOutModifier(isPresented: $confirmSignOut))
                    Button("Delete Account", role: .destructive) { confirmDelete = true }
                        .modifier(DeleteAccountModifier(isPresented: $confirmDelete))
                }
                .disabled(account.isWorking)
            }
            ExportSection()
            Section { ClearDeviceButton() }
        }
        .pageMargins()
        .navigationTitle("Account")
    }
}

/// Signed out: Apple's button first, Google under it (App Review 4.8), and
/// the last error. The account screen's, and Start Recording's (PLAYS-DESIGN
/// §2.3: sharing and a second production need an account).
struct SignInButtons: View {
    @Environment(AccountStore.self) private var account
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.colorScheme) private var colorScheme

    var body: some View {
        Group {
            AppleSignInButton()
                .signInWithAppleButtonStyle(colorScheme == .dark ? .white : .black)
                .frame(height: 44)
                .clipShape(RoundedRectangle(cornerRadius: Radius.control))
            if account.isGoogleAvailable {
                // The same 44 pt height and corner as Apple's button above it: a page's secondary control
                // (the bordered capsule stood 58 pt tall and round beside Apple's rectangle).
                Button { Task { await signInWithGoogle() } } label: {
                    Text("Sign in with Google").frame(maxWidth: .infinity)
                }
                .pageAction()
            }
            if let error = account.lastError {
                Label(error, systemImage: "exclamationmark.triangle")
                    .foregroundStyle(Color.semanticError)
            }
        }
        .disabled(account.isWorking)
    }

    private func signInWithGoogle() async {
        guard let clientID = account.googleClientID else { return }
        let request = GoogleAuthRequest(clientID: clientID)
        do {
            let callback = try await webAuthenticationSession.authenticate(
                using: request.url, callback: .customScheme(request.callbackScheme),
                preferredBrowserSession: .ephemeral, additionalHeaderFields: [:])
            guard let code = request.code(from: callback) else {
                account.report(WorkerError.badResponse)
                return
            }
            await account.signInWithGoogle(code: code, request: request)
        } catch let error as ASWebAuthenticationSessionError where error.code == .canceledLogin {
            return
        } catch {
            account.report(error)
        }
    }
}
#endif
