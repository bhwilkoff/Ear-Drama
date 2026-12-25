#if os(iOS) || os(macOS)
import SwiftUI

/// "Clear This Device" (audit G8, Decision 099): on a device people share, the one act that leaves the next person none
/// of the last one's ear dramas, takes, readings, scripts, sounds, marks, notes, ink, voices, class seats, history,
/// Up next, or followed shows. Dimmed when there is nothing to clear.
struct ClearDeviceButton: View {
    @Environment(PlaysLibrary.self) private var plays
    @Environment(AudioPlayer.self) private var player
    @Environment(ListeningHistory.self) private var history
    @Environment(ListeningQueue.self) private var queue
    @Environment(FollowedSeries.self) private var follows
    @State private var confirming = false

    var body: some View {
        let listening = DeviceWork.Listening(history: history, queue: queue, follows: follows)
        let counts = DeviceWork.counts(plays: plays, listening: listening)
        Button("Clear This Device", role: .destructive) { confirming = true }
            .disabled(counts.isEmpty)
            .confirmationDialog("Clear This Device?", isPresented: $confirming, titleVisibility: .visible) {
                Button("Clear This Device", role: .destructive) {
                    Task {
                        // Stopped first: a playing episode would write its place back.
                        player.stop()
                        await DeviceWork.clear(plays: plays, listening: listening)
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
