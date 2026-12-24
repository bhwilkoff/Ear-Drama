#if os(iOS) || os(macOS)
import CoreTransferable
import SwiftUI
import UniformTypeIdentifiers

// Export (Human-Shaped principle 11), on the Account screen: the person's own data as a file the
// system's share sheet (or the Mac's share menu) saves wherever they choose. Built on the device;
// nothing is uploaded, and it needs no account.

nonisolated private func exportURL(_ export: DataExport, _ stem: String, _ ext: String) -> URL {
    URL.temporaryDirectory.appending(path: "\(stem)-\(RadioClock.localDate(export.exportedAt)).\(ext)")
}

nonisolated struct ExportJSONFile: Transferable {
    let export: DataExport

    static var transferRepresentation: some TransferRepresentation {
        FileRepresentation(exportedContentType: .json) { item in
            let url = exportURL(item.export, "ear-drama", "json")
            try item.export.json().write(to: url, options: .atomic)
            return SentTransferredFile(url)
        }
    }
}

nonisolated struct ExportHistoryFile: Transferable {
    let export: DataExport

    static var transferRepresentation: some TransferRepresentation {
        FileRepresentation(exportedContentType: .commaSeparatedText) { item in
            let url = exportURL(item.export, "ear-drama-history", "csv")
            try Data(item.export.historyCSV().utf8).write(to: url, options: .atomic)
            return SentTransferredFile(url)
        }
    }
}

struct ExportSection: View {
    var body: some View {
        Section { ExportRow() }
    }
}

/// The one Export row, for a section of its own (Account) or the Library foot's last group.
struct ExportRow: View {
    @Environment(ListeningHistory.self) private var history
    @Environment(ListeningQueue.self) private var queue
    @Environment(FollowedSeries.self) private var follows
    @Environment(CatalogStore.self) private var catalog
    @Environment(PlaysLibrary.self) private var plays
    @State private var export: DataExport?

    var body: some View {
        Group {
            // One row, as on Android and the web (R3f shared foot); the two formats are its choices.
            if let export {
                Menu {
                    ShareLink(item: ExportJSONFile(export: export), preview: SharePreview("Ear Drama data")) {
                        Label("Everything (JSON)", systemImage: "square.and.arrow.up")
                    }
                    .accessibilityIdentifier("export-json")
                    ShareLink(item: ExportHistoryFile(export: export), preview: SharePreview("Ear Drama history")) {
                        Label("History (CSV)", systemImage: "tablecells")
                    }
                    .accessibilityIdentifier("export-csv")
                } label: {
                    // The whole row opens the menu, not only its words (B5: a tap right of them did nothing).
                    Label("Export My Data", systemImage: "square.and.arrow.up")
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .contentShape(Rectangle())
                }
                .menuIndicator(.hidden)
                .buttonStyle(.borderless)
                .accessibilityIdentifier("export-menu")
            } else {
                ProgressView()
            }
        }
        .task(id: Key(history: history.entries.count, queue: queue.items, follows: follows.followedKeys)) {
            export = await gather(titles: false)
            export = await gather(titles: true)
        }
    }

    /// The three radio keys as stored, never the DEBUG launch door's run-only choice (RADIOS-DESIGN §8.3).
    private static func storedRadio() -> RadioSpec.Prefs {
        let d = UserDefaults.standard
        return .init(on: d.bool(forKey: RadioSpec.keys.on), pin: d.string(forKey: RadioSpec.keys.pin) ?? "",
                     last: d.string(forKey: RadioSpec.keys.last) ?? "")
    }

    private struct Key: Hashable { let history: Int; let queue: [String]; let follows: [String] }

    /// What is on this device first, with no title; the titles are filled in once the catalog is ready, so an offline first
    /// launch or an unreadable catalog never blocks a person's own marks, scripts and takes (ga:G28).
    private func gather(titles: Bool) async -> DataExport {
        let ordered = history.entries.sorted { $0.value.updatedAt > $1.value.updatedAt }
        let ids = Array(Set(ordered.map(\.key) + queue.items))
        var episodes: [String: EpisodeRow] = [:]
        var series: [String: SeriesRow] = [:]
        if titles {
            await catalog.whenReady()
            episodes = DataExport.index(await catalog.episodes(ids), by: \.id)
            series = DataExport.index(await catalog.series(follows.followedKeys), by: \.key)
        }
        return DataExport(
            exportedAt: Date(),
            history: ordered.map { id, entry in
                DataExport.History(episode: id, title: episodes[id]?.displayTitle, seriesName: episodes[id]?.seriesName,
                                   airDate: episodes[id]?.airDate, listenedAt: entry.updatedAt,
                                   positionSeconds: entry.position, durationSeconds: entry.duration)
            },
            following: follows.followedKeys.map { DataExport.Follow(series: $0, name: series[$0]?.name) },
            queue: queue.items.map {
                DataExport.Queued(episode: $0, title: episodes[$0]?.displayTitle, seriesName: episodes[$0]?.seriesName,
                                  airDate: episodes[$0]?.airDate)
            },
            takes: plays.store.productions.map { p in
                DataExport.Production(id: p.id, title: p.title, created: p.created, takes: p.takes.map { t in
                    DataExport.Take(id: t.id, line: t.lineID, part: t.part.rawValue, created: t.created, seconds: t.seconds,
                                    chosen: p.chosen[t.lineID] == t.id)
                }, sound: p.sound, range: p.range)
            },
            marks: MarkStore().exportRows(), ink: InkStore().exportRows(), scripts: plays.own.exportRows(), ownSounds: plays.ownSounds.exportRows(),
            radio: Self.storedRadio())
    }
}
#endif
