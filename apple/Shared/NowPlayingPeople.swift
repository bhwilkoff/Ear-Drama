import SwiftUI

// Now Playing's two sections under the controls (direction D, D3-9): "On the air", the episode's
// credited performers as round faces, and "That night on the radio", the evening's schedule
// (contract §3.3b, `NightSchedule`). Each draws only when it has something: no credits, an undated
// episode, or a night of one leaves nothing and no heading.

struct NowPlayingPeople: View {
    let episode: EpisodeRow
    /// Opens a page. The player is a sheet or a cover with no navigation stack of its own, so the
    /// caller closes it and pushes the route onto the tab beneath.
    let open: (Route) -> Void
    @Environment(CatalogStore.self) private var catalog
    @Environment(AudioPlayer.self) private var player
    @Environment(AppStore.self) private var store
    @State private var onAir: [Credit] = []
    @State private var night: [EpisodeRow] = []
    @State private var own = ""
    @State private var show: SeriesRow?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s6) {
            // The show this episode is one of (owner, 2026-11-09), first: its window and name open its page.
            showLink
            if !onAir.isEmpty {
                VStack(alignment: .leading, spacing: Spacing.s3) {
                    SectionHead(title: "On the air") { EmptyView() }
                    OnAirFaces(credits: onAir, genre: episode.seriesGenre, open: open)
                    PictureCredit(arts: onAir.map(\.art), slot: 72)
                }
                .accessibilityIdentifier("now-playing-on-the-air")
            }
            if !night.isEmpty {
                #if os(tvOS)
                NightSchedule(rows: night, current: own, open: open)
                    .id(own)
                #else
                VStack(alignment: .leading, spacing: Spacing.s2) {
                    SectionHead(title: "That night on the radio") { EmptyView() }
                    NightSchedule(rows: night, current: own, open: open)
                        .id(own)
                }
                .accessibilityIdentifier("now-playing-that-night")
                #endif
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .task(id: episode.id) {
            onAir = []
            night = []
            show = nil
            let id = episode.id
            let detail = await catalog.episodeDetail(id)
            let same = await catalog.sameDay(episode.airDate, including: id)
            let series = await catalog.series([episode.seriesKey]).first
            guard id == episode.id else { return }
            onAir = detail.map { Grammar.onAirOf($0.credits) } ?? []
            night = same
            own = detail?.episode.id ?? id
            show = series
        }
    }

    @ViewBuilder private var showLink: some View {
        let art = show?.windowArt ?? episode.seriesWindowArt
        let facts = show.map(SeriesHead.facts) ?? []
        #if os(tvOS)
        Button { open(.series(episode.seriesKey)) } label: {
            TVWideCard(art: art, name: episode.seriesName, genre: episode.seriesGenre,
                       top: show.flatMap(SeriesHead.kicker), title: episode.seriesName,
                       sub: Grammar.eventParts(facts).joined(separator: " "))
        }
        .buttonStyle(.card)
        .accessibilityLabel("Show: \(episode.seriesName)")
        .accessibilityIdentifier("now-playing-show")
        #else
        Button { open(.series(episode.seriesKey)) } label: {
            HStack(spacing: Spacing.s2) {
                GrammarRow(visual: .window(art, name: episode.seriesName, genre: episode.seriesGenre),
                           title: episode.seriesName, sub: facts)
                Image(systemName: "chevron.right")
                    .font(TypeRamp.caption)
                    .foregroundStyle(Color.brandTextMuted)
                    .accessibilityHidden(true)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Show: \(episode.seriesName)")
        .accessibilityIdentifier("now-playing-show")
        #endif
    }
}
