#if os(iOS)
import SwiftUI

/// The iPad's menu bar and hardware-keyboard keys (iOS-DESIGN §4.9b, G22): the Mac's Go and Controls verbs, the
/// same keys, no bare key. A phone has no menu bar, so these show only with a keyboard.
struct PadCommands_iOS: Commands {
    let store: AppStore
    let player: AudioPlayer

    var body: some Commands {
        CommandMenu("Go") {
            ForEach(Array(AppTab.allCases.enumerated()), id: \.element) { index, tab in
                Button(tab.title) { store.selectedTab = tab }
                    .keyboardShortcut(KeyEquivalent(Character(String(index + 1))), modifiers: .command)
            }
            Divider()
            Button("Search") { store.openSearch() }
                .keyboardShortcut("f", modifiers: .command)
            Button("Back") { store.goBack() }
                .keyboardShortcut("[", modifiers: .command)
                .disabled(!store.canGoBack)
        }
        CommandMenu("Controls") {
            Button(player.isPlaying ? "Pause" : "Play") { player.togglePlayPause() }
                .keyboardShortcut(.space, modifiers: [.option])
                .disabled(player.item == nil)
            Button("Back 15 Seconds") { player.skip(by: -AudioPlayer.Skip.back) }
                .keyboardShortcut(.leftArrow, modifiers: [.command, .option])
                .disabled(player.item == nil || player.isFollowing)
            Button("Forward 30 Seconds") { player.skip(by: AudioPlayer.Skip.forward) }
                .keyboardShortcut(.rightArrow, modifiers: [.command, .option])
                .disabled(player.item == nil || player.isFollowing)
        }
    }
}
#endif
