#if os(tvOS)
import SwiftUI

/// History on a TV (tvOS-DESIGN §4.6): every episode played, newest first, two wide cards to a row. Select plays,
/// held Select opens the episode or removes it, and Clear History stands last and asks first.
struct HistoryScreen_tvOS: View {
    @Environment(CatalogStore.self) private var catalog
    @Environment(ListeningHistory.self) private var history
    @Environment(AccountStore.self) private var account
    @Environment(AudioPlayer.self) private var player
    @Environment(AppStore.self) private var store
    @State private var played: [EpisodeRow]?
    @State private var confirmingClear = false
    @FocusState private var focused: String?

    private static let cardWidth: CGFloat = 860

    var body: some View {
        Group {
            if let played, played.isEmpty {
                EmptyState("Nothing played yet", systemImage: "clock")
            } else if let played {
                ScrollView(.vertical) {
                    VStack(alignment: .leading, spacing: TV.cardGap) {
                        SectionHead(title: "History") { EmptyView() }
                        LazyVGrid(columns: Array(repeating: GridItem(.fixed(Self.cardWidth), spacing: TV.cardGap), count: 2),
                                  alignment: .leading, spacing: TV.cardGap) {
                            ForEach(played) { card($0) }
                        }
                        .focusSection()
                        Button("Clear History", role: .destructive) { confirmingClear = true }
                            .focusSection()
                    }
                    .padding(.vertical, Spacing.s6)
                }
                .scrollClipDisabled()
                .defaultFocus($focused, played.first?.id)
                // No button names Cancel's place: the system focuses the cancel role.
                .alert("Clear history?", isPresented: $confirmingClear) {
                    Button("Clear History", role: .destructive) { history.removeAll() }
                    Button("Cancel", role: .cancel) {}
                } message: {
                    Text(account.isSignedIn ? "Every played episode and saved place is removed on every device signed in to your account."
                                            : "Every played episode and saved place is removed from this device.")
                }
            } else {
                ProgressView()
            }
        }
        .task(id: "\(history.playedIDs.joined(separator: ","))#\(catalog.loadKey)") {
            played = await catalog.episodes(history.playedIDs)
        }
    }

    private func card(_ episode: EpisodeRow) -> some View {
        let entry = history.entry(for: episode.id)
        return Button {
            PlayEpisodeAction(catalog: catalog, player: player, store: store)(episode.id, presentPlayer: true)
        } label: {
            TVWideCard(art: episode.seriesWindowArt, name: episode.seriesName, genre: episode.seriesGenre,
                       top: AirDate.medium(episode.airDate), title: episode.displayTitle, sub: episode.seriesName,
                       foot: ResumeCard.historyStatus(episode, entry), progress: history.progress(for: episode.id),
                       width: Self.cardWidth)
        }
        .buttonStyle(.card)
        .focused($focused, equals: episode.id)
        .contextMenu {
            Button { store.push(Route.episode(episode.id)) } label: { Label("Open Episode", systemImage: "info.circle") }
            Button(role: .destructive) { remove(episode.id) } label: { Label("Remove from History", systemImage: "trash") }
        }
    }

    /// Focus goes to the card that takes the removed one's place, or the one before it at the end.
    private func remove(_ id: String) {
        let ids = played?.map(\.id) ?? []
        let neighbor = ids.firstIndex(of: id).flatMap { i in
            i + 1 < ids.count ? ids[i + 1] : (i > 0 ? ids[i - 1] : nil)
        }
        played?.removeAll { $0.id == id }
        history.remove(id)
        focused = neighbor
    }
}
#endif
