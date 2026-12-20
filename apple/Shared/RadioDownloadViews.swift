#if os(iOS) || os(macOS)
import SwiftUI

// The radio as an optional download (H10 part a, docs/audit/2026-12/H10-NOTES.md; iOS-DESIGN §4.9b): one quiet
// Download on Stations, naming tonight's evening and each station that has clean episodes to keep. It asks first
// with the count and the size, and its files are ordinary rows in the Downloads place. Absent when nothing on the
// clock is a clean episode, and never on Home.

/// One evening the radio could save: tonight's, or a station's.
struct RadioDownloadSource: Identifiable, Hashable {
    let id: String
    let name: String
    let slots: [RadioSlot]
}

/// Which of the sources have clean episodes, resolved against the open catalog.
@Observable @MainActor
final class RadioDownloadOffer {
    private(set) var requests: [String: [DownloadRequest]] = [:]

    func resolve(_ sources: [RadioDownloadSource], catalog: CatalogStore) async {
        await catalog.whenReady()
        var found: [String: [DownloadRequest]] = [:]
        for source in sources {
            let ids = RadioDownload.episodeIDs(source.slots)
            guard !ids.isEmpty else { continue }
            let clean = await catalog.downloadRequests(ids)
            if !clean.isEmpty { found[source.id] = clean }
        }
        requests = found
    }
}

struct RadioDownloadMenu: View {
    let offer: RadioDownloadOffer
    let sources: [RadioDownloadSource]
    @Environment(DownloadStore.self) private var downloads
    @State private var asking: Asking?

    private struct Asking: Identifiable {
        let id: String
        let plan: DownloadPlan
        let until: Date?
    }

    var body: some View {
        let offered = sources.filter { !(offer.requests[$0.id] ?? []).isEmpty }
        if !offered.isEmpty {
            Menu {
                ForEach(offered) { source in
                    Button(source.name) { prepare(source) }
                }
            } label: {
                Label("Download", systemImage: "arrow.down.circle")
            }
            #if os(iOS)
            .buttonStyle(.borderless)
            #endif
            .accessibilityIdentifier("radio-download")
            .confirmationDialog(
                asking.map { SeriesDownloadMenu.title($0.plan) } ?? "",
                isPresented: Binding(get: { asking != nil }, set: { if !$0 { asking = nil } }),
                titleVisibility: .visible,
                presenting: asking
            ) { asked in
                if DownloadSpace.refusal(needed: asked.plan.estimatedBytes, free: DownloadSpace.freeBytes()) == nil {
                    Button("Download") { downloads.download(asked.plan, radioUntil: asked.until) }
                }
            } message: { asked in
                if let line = DownloadSpace.refusal(needed: asked.plan.estimatedBytes, free: DownloadSpace.freeBytes()) {
                    Text(verbatim: line)
                } else if let line = RadioDownload.message(bytes: asked.plan.estimatedBytes, wifiOnly: downloads.wifiOnly) {
                    Text(verbatim: line)
                }
            }
        }
    }

    private func prepare(_ source: RadioDownloadSource) {
        let plan = DownloadPlan(offer.requests[source.id] ?? [], records: downloads.records, forRadio: true)
        guard plan.count > 0 else { return }
        asking = Asking(id: source.id, plan: plan, until: RadioDownload.expiry(source.slots))
    }
}
#endif
