#if os(iOS) || os(macOS)
import SwiftUI

/// Home's Resume row (iOS-DESIGN §4.1, macOS-DESIGN §3.1, Decision 105): under the hero, the episodes half heard, one
/// under 700 wide and two from 700. It never wraps, scrolls, or grows. A card plays from where it stopped, its show's
/// name opens the episode, and History stands at the heading's right. Absent when nothing is half heard.
struct HomeResumeSection: View {
    let cards: [ResumeCard]
    /// Whether two would fit: one card alone then keeps one column's width.
    var columns = 1

    var body: some View {
        if !cards.isEmpty {
            PageSection {
                HStack(alignment: .top, spacing: Spacing.s4) {
                    ForEach(cards, id: \.episode.id) { HomeResumeCard(card: $0).frame(maxWidth: .infinity) }
                    if cards.count < columns { Color.clear.frame(maxWidth: .infinity, maxHeight: 1) }
                }
                .gridRow(.words)
            } header: {
                SectionHead(title: "Resume") {
                    PushLink(value: LibraryRoute.history) { Text(verbatim: "History") }
                        .buttonStyle(.borderless)
                        .frame(minHeight: Hit.minimum)
                        .accessibilityIdentifier("home-history")
                }
            }
        }
    }
}

private struct HomeResumeCard: View {
    let card: ResumeCard
    @Environment(ListeningHistory.self) private var history
    @Environment(CatalogStore.self) private var catalog
    @Environment(AudioPlayer.self) private var player
    @Environment(AppStore.self) private var store

    private static let picture: CGFloat = 76

    var body: some View {
        let episode = card.episode
        HStack(spacing: Spacing.s3) {
            PictureWindow(art: episode.seriesWindowArt, name: episode.seriesName, genre: episode.seriesGenre,
                          side: Self.picture, label: episode.labelItem())
            VStack(alignment: .leading, spacing: 2) {
                PushLink(value: Route.episode(episode.id)) {
                    Text(verbatim: episode.seriesName)
                        .font(TypeRamp.bodyStrong)
                        .foregroundStyle(Color.brandText)
                        .lineLimit(1)
                }
                .buttonStyle(.plain)
                .accessibilityHint("Opens the episode")
                Text(verbatim: episode.displayTitle)
                    .font(TypeRamp.caption)
                    .foregroundStyle(Color.brandTextMuted)
                    .lineLimit(2)
                HStack(spacing: Spacing.s2) {
                    if let progress = history.progress(for: episode.id), progress > 0 {
                        ProgressView(value: progress).tint(Color.brandPrimary).accessibilityHidden(true)
                    }
                    if let left = card.leftText {
                        Text(verbatim: left).font(TypeRamp.caption.monospacedDigit())
                            .foregroundStyle(Color.brandTextMuted).lineLimit(1).fixedSize()
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Button(action: play) {
                Image(systemName: "play.circle.fill")
                    .font(.system(size: 36))
                    .foregroundStyle(Color.brandPrimary)
                    .frame(width: Hit.minimum, height: Hit.minimum)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Resume \(episode.seriesName), \(episode.displayTitle)")
            .accessibilityValue(card.leftText ?? "")
            .accessibilityIdentifier("home-resume")
        }
        .contentShape(Rectangle())
        .onTapGesture(perform: play)
        .contextMenu {
            Button { store.push(Route.episode(episode.id)) } label: { Label("Open Episode", systemImage: "info.circle") }
            QueueMenuItem(episodeID: episode.id)
            Button(role: .destructive) { history.remove(episode.id) } label: {
                Label("Remove from History", systemImage: "trash")
            }
        }
    }

    private func play() {
        PlayEpisodeAction(catalog: catalog, player: player, store: store)(card.episode.id)
    }
}
#endif
