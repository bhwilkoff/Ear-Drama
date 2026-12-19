#if os(iOS) || os(macOS)
import SwiftUI

/// "Clear This Device" (audit G8, Decision 099): on a device people share, the one act that leaves the next person none
/// of the last one's script, scripts, sounds, marks, notes, ink or voices. Dimmed when there is nothing to clear.
struct ClearDeviceButton: View {
    @Environment(PlaysLibrary.self) private var plays
    @State private var confirming = false
    @State private var counts = DeviceWork.Counts()

    var body: some View {
        Button("Clear This Device", role: .destructive) { confirming = true }
            .disabled(counts.isEmpty)
            .confirmationDialog("Clear This Device?", isPresented: $confirming, titleVisibility: .visible) {
                Button("Clear This Device", role: .destructive) {
                    Task {
                        await DeviceWork.clear(plays: plays)
                        counts = DeviceWork.counts(plays: plays)
                    }
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text(counts.sentence)
            }
            .accessibilityIdentifier("clear-device")
            .task { counts = DeviceWork.counts(plays: plays) }
    }
}
#endif
