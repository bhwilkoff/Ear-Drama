import SwiftUI

// "That night on the radio" (contract §3.3b, WEB-DESIGN §6.4f2): the evening of an air date as a
// schedule, the hour first, this episode marked in its place. Twelve rows, then All of that night.
// Now Playing (no navigation stack) passes `open`; a page leaves it nil and its rows are links.

struct NightSchedule: View {
    let rows: [EpisodeRow]
    /// The episode the page or player is about, resolved to the id the rows carry.
    let current: String
    var open: ((Route) -> Void)? = nil
    @State private var all = false
    @Environment(CatalogStore.self) private var catalog
    @Environment(AudioPlayer.self) private var player
    @Environment(AppStore.self) private var store
    #if os(tvOS)
    @FocusState private var focused: String?
    #endif

    private var window: Range<Int> {
        Grammar.nightWindow(count: rows.count, at: rows.firstIndex { $0.id == current } ?? 0)
    }
    private var shown: [EpisodeRow] { all ? rows : Array(rows[window]) }
    private var more: Bool { !all && window.count < rows.count }

    private func hour(_ row: EpisodeRow) -> String? { Grammar.hourET(row.broadcast?.airTime) }

    #if os(tvOS)
    var body: some View {
        TVShelf(title: "That night on the radio", lazy: true) {
            ForEach(shown) { row in card(row) }
            if more {
                Button("All of that night") {
                    // Focus would fall to the engine's guess when this button goes: hand it to the first new card.
                    let added = rows.indices.first { !window.contains($0) }
                    all = true
                    if let added {
                        let id = rows[added].id
                        Task { focused = id }
                    }
                }
                .frame(height: TV.wideCard.height)
            }
        }
        .accessibilityIdentifier("that-night")
    }

    @ViewBuilder private func card(_ row: EpisodeRow) -> some View {
        let here = row.id == current
        let top = [hour(row), row.network].compactMap { $0 }.joined(separator: " \u{00B7} ")
        let face = TVWideCard(art: row.seriesWindowArt, name: row.seriesName, genre: row.seriesGenre,
                              top: top.isEmpty ? nil : top, title: row.seriesName,
                              sub: row.title == nil ? nil : row.displayTitle, foot: row.durationText, marked: here)
        Group {
            if let open {
                Button { open(.episode(row.id)) } label: { face }
            } else if here {
                // This page: a stop that goes nowhere, so the schedule reads in place.
                Button {} label: { face }
            } else {
                NavigationLink(value: Route.episode(row.id)) { face }
            }
        }
        .buttonStyle(.card)
        .focused($focused, equals: row.id)
        .accessibilityValue(here ? "This episode" : "")
    }
    #else
    var body: some View {
        ForEach(shown) { row in line(row) }
        if more {
            Button("All of that night") { all = true }
                .buttonStyle(.borderless)
                .font(TypeRamp.caption)
                .frame(minHeight: 44)
                .contentShape(.rect)
                .accessibilityIdentifier("that-night-all")
        }
    }

    @ViewBuilder private func line(_ row: EpisodeRow) -> some View {
        let here = row.id == current
        let grammar = GrammarRow(
            visual: hour(row).map { .hour($0, genre: row.seriesGenre) }
                ?? .window(row.seriesWindowArt, name: row.seriesName, genre: row.seriesGenre),
            title: row.seriesName,
            // The length joins the event line, where every other row of the night has it beside its Play.
            sub: [row.title == nil ? nil : row.displayTitle, row.network] + (here ? [row.durationText] : []),
            length: here ? nil : row.durationText,
            playLabel: "Play \(row.displayTitle)",
            onPlay: here ? nil : { PlayEpisodeAction(catalog: catalog, player: player, store: store)(row.id) },
            onOpen: here ? nil : open.map { open in { open(.episode(row.id)) } })
        if here {
            grammar
                // The fill and its bar reach into the margin, so the hour stays in line with the hours around it.
                .background { Color.brandSurfaceAlt.padding(.horizontal, -Spacing.s2) }
                .overlay(alignment: .leading) { Color.brandText.frame(width: 4).offset(x: -Spacing.s2) }
                .accessibilityElement(children: .combine)
                .accessibilityValue("This episode")
                .accessibilityIdentifier("that-night-this")
                .pageRow()
        } else if open == nil {
            NavigationLink(value: Route.episode(row.id)) { grammar }
                .playRowLink()
                .pageRow()
                .playContextMenu(row.id)
        } else {
            grammar
        }
    }
    #endif
}
