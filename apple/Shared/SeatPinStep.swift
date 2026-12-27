#if os(iOS) || os(macOS)
import SwiftUI

/// The seat card door (PLAYS-DESIGN §12.4; the web's `pinStep`): one field for the PIN on a student's card, then Join.
/// No class name and no list is drawn before the PIN is right. Each state is one sentence under the field, the field
/// kept and focused; a wrong PIN empties it. The PIN lives in this view's state only.
struct SeatPinStep: View {
    let code: String
    let onSeat: (ReadSeatJoin) async -> Void
    @Environment(CatalogStore.self) private var catalog
    @State private var pin = ""
    @State private var line: String?
    @State private var busy = false
    @FocusState private var focused: Bool

    private let wire = WorkerReadClass(api: .shared)

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s2) {
            HStack(spacing: Spacing.s2) {
                TextField("PIN", text: $pin, prompt: fieldPrompt("PIN"))
                    .pageField(focused: $focused)
                    #if os(iOS)
                    .keyboardType(.numberPad)
                    #endif
                    .autocorrectionDisabled()
                    .monospacedDigit()
                    .onChange(of: pin) { _, typed in
                        let kept = SeatPin.field(typed)
                        if kept != typed { pin = kept }
                    }
                    .onSubmit { go() }
                    .accessibilityLabel("PIN")
                    .accessibilityIdentifier("seat-pin")
                Button { go() } label: {
                    if busy { ProgressView().controlSize(.small) } else { Text("Join") }
                }
                .pageAction(primary: true, height: PageField.height)
                .fixedSize()
                .disabled(busy)
                .accessibilityIdentifier("seat-pin-join")
            }
            .frame(maxWidth: 320, alignment: .leading)
            if let line {
                Label(line, systemImage: "exclamationmark.triangle")
                    .font(TypeRamp.caption)
                    .foregroundStyle(Color.semanticError)
                    .accessibilityIdentifier("seat-pin-line")
            }
        }
        .sensoryFeedback(trigger: line) { old, new in Haptic.forError(from: old, to: new)?.feedback }
        .onAppear { focused = true }
    }

    private func go() {
        line = nil
        let check = SeatDoor.precheck(pin, online: catalog.isOnline)
        guard let typed = check.pin else { line = check.line; focused = true; return }
        busy = true
        Task {
            defer { busy = false }
            do {
                let got = try await wire.seatJoin(code: code, pin: typed)
                pin = ""
                await onSeat(got)
            } catch let f as ReadFailure {
                refuse(f.code)
            } catch {
                refuse("error")
            }
        }
    }

    private func refuse(_ code: String) {
        line = SeatDoor.line(code)
        if SeatDoor.emptiesField(code) { pin = "" }
        focused = true
    }
}
#endif
