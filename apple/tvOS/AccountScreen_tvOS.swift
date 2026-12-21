#if os(tvOS)
import AuthenticationServices
import SwiftUI

/// The account at ten feet (tvOS-DESIGN §4.9): Sign in with Apple only, since
/// `ASWebAuthenticationSession` does not exist on tvOS and the TV's Google
/// path (a phone hand-off) waits on its own rule.
struct AccountScreen_tvOS: View {
    @Environment(AccountStore.self) private var account
    @State private var confirmDelete = false
    @State private var confirmSignOut = false

    var body: some View {
        Group {
            if account.status == .signedOut {
                signedOut
            } else {
                list
            }
        }
        .navigationTitle("Account")
        .modifier(DeleteAccountModifier(isPresented: $confirmDelete))
    }

    /// Signed out: one centered column on the page, not a List row (iOS-DESIGN §3.6d, tvOS-DESIGN §4.9). A row that
    /// holds a SwiftUI button takes the focus itself and lights up whole, a white box around the column.
    private var signedOut: some View {
        VStack(spacing: Spacing.s6) {
            Text(AccountSyncText.mergeLine)
                .foregroundStyle(Color.brandTextMuted)
            AppleSignInButton()
                .signInWithAppleButtonStyle(.white)
                .frame(width: 560, height: 90)
            if account.isWorking {
                ProgressView()
            } else if let error = account.lastError {
                Label(error, systemImage: "exclamationmark.triangle")
                    .foregroundStyle(Color.semanticError)
                SignInRetryButton(google: nil)
            }
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity)
        .padding(.top, Spacing.s8)
        .focusSection()
        .disabled(account.isWorking)
    }

    private var list: some View {
        List {
            switch account.status {
            case .unavailable:
                Text("Sign-in is not available.")
                    .foregroundStyle(Color.brandTextMuted)
            case .signedOut:
                EmptyView()
            case .signedIn(let provider):
                AccountStatusSection(provider: provider)
                Section {
                    Button("Sign Out") { confirmSignOut = true }
                        .modifier(SignOutModifier(isPresented: $confirmSignOut))
                    Button("Delete Account", role: .destructive) { confirmDelete = true }
                }
                .disabled(account.isWorking)
            }
        }
    }
}
#endif
