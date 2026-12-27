#if os(iOS) || os(macOS)
import SwiftUI

/// The one-tap notes beside a typed one (PLAYS-DESIGN §12.4): a chip puts its word in the note.
struct NoteChips: View {
    @Binding var note: String

    var body: some View {
        FlowLayout(spacing: Spacing.s2) {
            ForEach(ReadCore.noteWords, id: \.self) { word in
                Button(word) { note = ReadCore.addNote(note, word) }
            }
        }
        .buttonStyle(.bordered)
        .font(TypeRamp.caption)
    }
}

/// One take waiting for the teacher on the class page (PLAYS-DESIGN §12.4 Review, §12.11): the seat, the part, the play, the
/// line's words, then Play (when the take passed through to this device), Approve and Again. The note is optional and goes
/// with Again only. Stateless but for the note, so a render can draw it.
struct ClassReviewRow: View {
    let item: ClassReviewItem
    let seatLabel: String
    let partTitle: String
    let words: String
    let canPlay: Bool
    var play: () -> Void = {}
    var decide: (String, String?) -> Void = { _, _ in }
    @State private var note = ""

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s1) {
            Text(verbatim: "\(seatLabel) \u{00B7} \(partTitle) \u{00B7} \(item.playTitle)")
                .font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
            Text(verbatim: words).font(TypeRamp.body).lineLimit(3)
            HStack(spacing: Spacing.s2) {
                if canPlay {
                    Button("Play") { play() }
                } else {
                    Text("On another device").font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
                }
                Button("Approve") { decide("approved", nil) }
                Button("Again") { decide("again", ClassReview.note(note)) }
            }
            .buttonStyle(.bordered)
            .font(TypeRamp.caption)
            NoteChips(note: $note)
            TextField("Note to \(seatLabel)", text: $note, prompt: fieldPrompt("Note to \(seatLabel)"), axis: .vertical)
                .lineLimit(1...3)
                .pageField()
                .accessibilityLabel("Note to \(seatLabel)")
        }
        .padding(.vertical, Spacing.s1)
    }
}
#endif
