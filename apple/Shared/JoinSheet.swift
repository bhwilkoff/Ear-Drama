#if os(iOS) || os(macOS)
import SwiftUI

/// Where a typed code goes, once the sheet is down.
enum JoinDestination {
    case route(Route)
    case link(AppStore.InboxRequest)
}

/// Join With a Code (PLAYS-DESIGN §12.1 rule 2, iOS-DESIGN §4.19b, macOS-DESIGN §4.9): what a reading and a class are, then
/// one field for either code, signed out too. A pasted eardrama.org link works; the words do not say so, since a
/// person with a link taps it. The rule is `JoinCore.target`; a refusal is one line under the field, which keeps
/// what was typed.
struct JoinSheet: View {
    /// Called once, on success. The caller closes the sheet and pushes when it is down.
    let joined: (JoinDestination) -> Void
    @Environment(\.dismiss) private var dismiss
    @Environment(CatalogStore.self) private var catalog
    #if os(iOS)
    @Environment(\.verticalSizeClass) private var heightClass
    #endif
    @State private var text = ""
    @State private var refusal: String?
    @State private var busy = false
    @FocusState private var focused: Bool

    static let notACode = "That is not a code. Check it and try again."

    private var blank: Bool { text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }

    /// In iPhone landscape the field and Join stand side by side ahead of the descriptions, clear of the keyboard.
    private var compactHeight: Bool {
        #if os(iOS)
        heightClass == .compact
        #else
        false
        #endif
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    if !compactHeight { kinds }
                    entry
                    if compactHeight { kinds }
                }
                .padding(Spacing.s4)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .navigationTitle("Join")
            #if os(iOS)
            .navigationBarTitleDisplayMode(.inline)
            #endif
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }.accessibilityIdentifier("join-cancel")
                }
            }
        }
        #if os(macOS)
        .frame(width: 420, height: 360)
        #else
        .presentationDetents([.medium, .large])
        #endif
        .onAppear { focused = true }
        .onChange(of: text) { refusal = nil }
    }

    private var kinds: some View {
        VStack(alignment: .leading, spacing: Spacing.s3) {
            kind("A reading", "Read a play aloud with others. The code is six letters and numbers, from whoever started it.")
            kind("A class", "Open the parts you were given. The code is eight letters and numbers, from your teacher.")
        }
    }

    private func kind(_ name: String, _ words: String) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s1) {
            Text(verbatim: name).font(TypeRamp.bodyStrong).accessibilityAddTraits(.isHeader)
            Text(verbatim: words).font(TypeRamp.body).foregroundStyle(Color.brandTextMuted)
        }
        .fixedSize(horizontal: false, vertical: true)
    }

    /// The Mac, and a phone on its side.
    private var beside: Bool {
        #if os(macOS)
        true
        #else
        compactHeight
        #endif
    }

    private var entry: some View {
        VStack(alignment: .leading, spacing: Spacing.s2) {
            if beside {
                HStack(spacing: Spacing.s2) { codeLabel; field; button.fixedSize() }
                refusalLine
            } else {
                codeLabel
                field
                refusalLine
                button
            }
        }
    }

    private var codeLabel: some View {
        Text("Code").font(TypeRamp.bodyStrong).accessibilityHidden(true)
    }

    private var field: some View {
        TextField("Code", text: $text, prompt: fieldPrompt(""))
            .pageField(focused: $focused)
            #if os(iOS)
            .textInputAutocapitalization(.characters)
            .keyboardType(.asciiCapable)
            .submitLabel(.join)
            #endif
            .autocorrectionDisabled()
            .onSubmit { go() }
            .accessibilityLabel("Code")
            .accessibilityIdentifier("join-field")
    }

    private var button: some View {
        Button { go() } label: {
            if busy { ProgressView() } else { Text("Join") }
        }
        .pageAction(primary: true, height: PageField.height, fills: fills)
        .disabled(busy || blank)
        .accessibilityLabel("Join")
        .accessibilityIdentifier("join-go")
    }

    private var fills: Axis.Set { beside ? [] : .horizontal }

    @ViewBuilder private var refusalLine: some View {
        if let refusal {
            Label(refusal, systemImage: "exclamationmark.triangle")
                .font(TypeRamp.caption)
                .foregroundStyle(Color.semanticError)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("join-refusal")
        }
    }

    private func refuse(_ words: String) {
        refusal = words
        AccessibilityNotification.Announcement(words).post()
    }

    private func go() {
        refusal = nil
        guard !busy, !blank else { return }
        guard let target = JoinCore.target(text) else { refuse(Self.notACode); return }
        if case .link(let href) = target {
            guard let url = URL(string: JoinCore.origin + href), let request = DeepLink.parse(url) else { refuse(Self.notACode); return }
            joined(.link(request))
            return
        }
        guard catalog.isOnline else { refuse(ReadCore.refusal("offline")); return }
        busy = true
        Task {
            defer { busy = false }
            switch target {
            case .klass(let code):
                do {
                    _ = try await WorkerReadClass(api: .shared).classWay(code: code)
                    JoinHold.hold(code)
                    joined(.route(.parts))
                } catch let f as ReadFailure { refuse(ReadCore.refusal(f.code)) } catch { refuse(ReadCore.refusal("error")) }
            case .room(let code, let classCode):
                // A poll with no key joins nothing: it says only whether the room is there.
                if let gone = await WorkerReadWire(api: .shared).gone(code: code) { refuse(ReadCore.refusal(gone)); return }
                if let classCode { JoinHold.hold(classCode, room: code) }
                joined(.route(.readRoom(code)))
            case .link:
                break
            }
        }
    }
}
#endif
