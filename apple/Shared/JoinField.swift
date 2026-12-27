#if os(iOS) || os(macOS)
import SwiftUI

/// Record's one Join field (PLAYS-DESIGN §12.1 rule 2, iOS-DESIGN §4.19b, macOS-DESIGN §4.9): a reading's code, a
/// class's code or a pasted eardrama.org link, signed out too. The rule is `JoinCore.target`; a refusal is one
/// sentence under the field and the field keeps what was typed.
struct JoinField: View {
    @Environment(AppStore.self) private var app
    @Environment(CatalogStore.self) private var catalog
    @State private var text = ""
    @State private var refusal: String?
    @State private var busy = false
    @FocusState private var focused: Bool

    static let notACode = "That is not a code or an Ear Drama link."

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s2) {
            HStack(spacing: Spacing.s2) {
                TextField("Code or link", text: $text, prompt: fieldPrompt("Code or link"))
                    .pageField(focused: $focused)
                    #if os(iOS)
                    .textInputAutocapitalization(.never)
                    .keyboardType(.asciiCapable)
                    .submitLabel(.join)
                    #endif
                    .autocorrectionDisabled()
                    .onSubmit { go() }
                    .accessibilityIdentifier("join-field")
                Button("Join") { go() }
                    .pageAction(height: PageField.height, fills: .vertical)
                    .fixedSize(horizontal: true, vertical: false)
                    .disabled(busy)
                    .accessibilityIdentifier("join-go")
            }
            .fixedSize(horizontal: false, vertical: true)
            if let refusal {
                Label(refusal, systemImage: "exclamationmark.triangle")
                    .font(TypeRamp.caption)
                    .foregroundStyle(Color.semanticError)
                    .accessibilityIdentifier("join-refusal")
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .onChange(of: app.wantsJoin, initial: true) { _, wants in
            guard wants else { return }
            app.wantsJoin = false
            focused = true
        }
    }

    private func go() {
        refusal = nil
        guard !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { focused = true; return }
        guard let target = JoinCore.target(text) else { refusal = Self.notACode; return }
        if case .link(let href) = target {
            guard let url = URL(string: JoinCore.origin + href), let request = DeepLink.parse(url) else { refusal = Self.notACode; return }
            text = ""
            app.post(request)
            return
        }
        guard catalog.isOnline else { refusal = ReadCore.refusal("offline"); return }
        busy = true
        Task {
            defer { busy = false }
            switch target {
            case .klass(let code):
                do {
                    _ = try await WorkerReadClass(api: .shared).classWay(code: code)
                    JoinHold.hold(code)
                    text = ""
                    app.push(Route.parts)
                } catch let f as ReadFailure { refusal = ReadCore.refusal(f.code) } catch { refusal = ReadCore.refusal("error") }
            case .room(let code, let classCode):
                // A poll with no key joins nothing: it says only whether the room is there.
                if let gone = await WorkerReadWire(api: .shared).gone(code: code) { refusal = ReadCore.refusal(gone); return }
                if let classCode { JoinHold.hold(classCode, room: code) }
                text = ""
                app.push(Route.readRoom(code))
            case .link:
                break
            }
        }
    }
}
#endif
