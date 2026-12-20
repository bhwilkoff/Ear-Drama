#if os(iOS) || os(macOS)
import SwiftUI

/// "Clear This Device" (audit G8, Decision 099): on a device people share, the one act that leaves the next person none
/// of the last one's ear dramas, takes, readings, scripts, sounds, marks, notes, ink, voices or class seats. Dimmed when there is nothing to clear.
struct ClearDeviceButton: View {
    @Environment(PlaysLibrary.self) private var plays
    @State private var confirming = false

    var body: some View {
        let counts = DeviceWork.counts(plays: plays)
        Button("Clear This Device", role: .destructive) { confirming = true }
            .disabled(counts.isEmpty)
            .confirmationDialog("Clear This Device?", isPresented: $confirming, titleVisibility: .visible) {
                Button("Clear This Device", role: .destructive) {
                    Task {
                        await DeviceWork.clear(plays: plays)
                    }
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text(counts.sentence)
            }
            .accessibilityIdentifier("clear-device")
    }
}
#endif
