#if os(iOS) || os(macOS)
import SwiftUI

/// The microphone check (PLAYS-DESIGN §4.3, Decision 097) in the place of the dock: the input's name, a moving level in
/// ink (red is a take being kept, and nothing here is kept), the route as a fact, and the way on. `headphones` is nil
/// where nobody is asked (a reading's Record mode, the sound board's own sounds).
struct MicCheckView: View {
    let check: MicCheck
    var headphones: Bool?
    let start: () -> Void

    var body: some View {
        VStack(spacing: Spacing.s2) {
            name
            MicCheckMeter(levels: check.levels)
            if check.silent {
                Text("No sound from this microphone.").font(TypeRamp.caption).foregroundStyle(Color.semanticError)
                    .accessibilityAddTraits(.updatesFrequently)
            }
            if let headphones {
                Label(headphones ? "Headphones" : "No Headphones", systemImage: headphones ? "headphones" : "speaker.wave.2")
                    .font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
                if !headphones {
                    Text("Cues are shown, not played.").font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
                }
            }
            Button(action: start) {
                Label("Start Recording", systemImage: "mic").frame(maxWidth: 320)
            }
            .buttonStyle(.play(.ink))
            .disabled(!check.ready)
            .accessibilityIdentifier("mic-check-start")
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .accessibilityIdentifier("mic-check")
    }

    @ViewBuilder private var name: some View {
        if check.inputs.count > 1 {
            Picker("Microphone", selection: Binding(get: { check.input?.key ?? "" }, set: { check.choose($0) })) {
                ForEach(check.inputs) { Text(verbatim: $0.name).tag($0.key) }
            }
            .pickerStyle(.menu)
            .accessibilityIdentifier("mic-check-input")
        } else {
            Text(verbatim: check.input?.name ?? "Microphone").font(TypeRamp.bodyStrong)
        }
    }
}

private struct MicCheckMeter: View {
    let levels: [Float]
    private let bars = 40

    var body: some View {
        let shown = Array(levels.suffix(bars))
        HStack(spacing: 2) {
            ForEach(0..<bars, id: \.self) { i in
                let slot = i - (bars - shown.count)
                Capsule()
                    .fill(Color.brandText)
                    .frame(width: 3, height: slot >= 0 ? max(3, 22 * CGFloat(shown[slot])) : 3)
            }
        }
        .frame(height: 24)
        .accessibilityHidden(true)
    }
}
#endif
