#if os(iOS) || os(macOS)
import SwiftUI

/// The app's own text field (iOS-DESIGN §6.6, macOS-DESIGN §6.4). Give the `TextField` its prompt with `fieldPrompt`;
/// the whole box takes the tap, and it grows with Dynamic Type.
struct PageField: ViewModifier {
    #if os(macOS)
    static let height: CGFloat = 32
    #else
    static let height: CGFloat = 48
    #endif

    var focused: FocusState<Bool>.Binding?
    @FocusState private var own: Bool

    func body(content: Content) -> some View {
        let focus = focused ?? $own
        let shape = RoundedRectangle(cornerRadius: Radius.control)
        content
            .textFieldStyle(.plain)
            .scrollContentBackground(.hidden)
            .focused(focus)
            .font(TypeRamp.body)
            .foregroundStyle(Color.brandText)
            .padding(.horizontal, Spacing.s3)
            .padding(.vertical, Spacing.s1)
            .frame(maxWidth: .infinity, minHeight: Self.height)
            .background(Color.brandSurface, in: shape)
            .overlay {
                shape.strokeBorder(focus.wrappedValue ? Color.brandSecondary : Color.brandControlBorder,
                                   lineWidth: focus.wrappedValue ? 2 : 1)
                    .allowsHitTesting(false)
            }
            // What a finger, the pointer, VoiceOver and a UI test find is the box, not the line of text in it.
            .contentShape(shape)
            #if os(iOS)
            .contentShape(.accessibility, shape)
            #endif
            .onTapGesture { focus.wrappedValue = true }
    }
}

extension View {
    func pageField(focused: FocusState<Bool>.Binding? = nil) -> some View { modifier(PageField(focused: focused)) }
}

/// A field's prompt, in the muted ink.
func fieldPrompt(_ words: String) -> Text {
    Text(verbatim: words).foregroundStyle(Color.brandTextMuted)
}
#endif
