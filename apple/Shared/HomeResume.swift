#if os(iOS) || os(macOS)
import SwiftUI

/// Home's Resume card (December 2026 audit WK-10, iOS-DESIGN §4.1, macOS-DESIGN §3.1): the first thing on Home when an
/// episode is half heard. The show, the episode and the time left; one press continues it from where it stopped. The
/// rule is `ResumeCard`; the card is absent when nothing is in progress.
struct HomeResumeSection: View {
    let card: ResumeCard
    @Environment(ListeningHistory.self) private var history
    @Environment(CatalogStore.self) private var catalog
    @Environment(AudioPlayer.self) private var player
    @Environment(AppStore.self) private var store

    var body: some View {
        let episode = card.episode
        let row = Button {
            PlayEpisodeAction(catalog: catalog, player: player, store: store)(episode.id)
        } label: {
            HStack(spacing: Spacing.s3) {
                GrammarRow(visual: .window(episode.seriesWindowArt, name: episode.seriesName, genre: episode.seriesGenre),
                           title: episode.seriesName, sub: [episode.displayTitle, card.leftText],
                           progress: history.progress(for: episode.id))
                Image(systemName: "play.circle.fill")
                    .imageScale(.large)
                    .foregroundStyle(Color.brandPrimary)
                    .frame(width: Hit.minimum, height: Hit.minimum)
                    .accessibilityHidden(true)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Resume \(episode.seriesName), \(episode.displayTitle)")
        .accessibilityValue(card.leftText ?? "")
        .accessibilityIdentifier("home-resume")
        .playContextMenu(episode.id)
        #if os(macOS)
        PageRows("Resume") { row.pageRow() }
        #else
        PageSection {
            row.pageRow()
        } header: {
            SectionHead(title: "Resume") { EmptyView() }
        }
        #endif
    }
}
#endif
