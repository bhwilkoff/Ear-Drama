#if os(iOS) || os(macOS)
import SwiftUI

// Downloads on iPhone, iPad, and Mac. The TV has no durable storage for media
// and shows none of this. A downloaded file is played, never exported: there
// is no share or Files action anywhere (research 04 §11). Only clean episodes
// offer a download (Decision 071, 2026-12-01, Guideline 5.2.3).

extension Int64 {
    var byteText: String { formatted(.byteCount(style: .file)) }
}

/// Episode detail's download row: Download, then progress with Cancel, then
/// Downloaded with Remove.
struct DownloadControl: View {
    let detail: EpisodeDetail
    @Environment(DownloadStore.self) private var downloads
    @State private var confirmingRemove = false

    var body: some View {
        let id = detail.episode.id
        switch downloads.record(for: id)?.state {
        case nil:
            if detail.episode.isDownloadable {
                Button { downloads.download(detail) } label: {
                    ActionLabel(title: "Download", systemImage: "arrow.down.circle")
                }
                .pageAction()
                .disabled(detail.defaultRecording == nil)
            }
        case .queued, .downloading:
            HStack(spacing: Spacing.s3) {
                progress(downloads.record(for: id))
                Button(role: .cancel) { downloads.cancel(id) } label: {
                    Label("Cancel Download", systemImage: "xmark.circle")
                }
                .fixedSize()
                #if os(iOS)
                // In an iPhone List row the hidden title still took the row's height.
                .labelStyle(.iconOnly)
                .buttonStyle(.borderless)
                .frame(minWidth: Hit.minimum, minHeight: Hit.minimum)
                #endif
            }
        case .downloaded:
            HStack(spacing: Spacing.s3) {
                Label {
                    Text(verbatim: "Downloaded · \(downloads.record(for: id)?.receivedBytes.byteText ?? "")")
                } icon: {
                    Image(systemName: "checkmark.circle.fill")
                }
                .foregroundStyle(Color.brandTextMuted)
                Spacer(minLength: 0)
                Button(role: .destructive) { confirmingRemove = true } label: {
                    Label("Remove Download", systemImage: "trash")
                }
                .fixedSize()
                #if os(iOS)
                // In an iPhone List row the hidden title still took the row's height.
                .labelStyle(.iconOnly)
                .buttonStyle(.borderless)
                .frame(minWidth: Hit.minimum, minHeight: Hit.minimum)
                #endif
                .confirmationDialog("Remove this download?", isPresented: $confirmingRemove) {
                    Button("Remove Download", role: .destructive) { downloads.remove(id) }
                }
            }
        case .failed:
            HStack(spacing: Spacing.s3) {
                Label(downloads.record(for: id)?.failureLine ?? "Download failed", systemImage: "exclamationmark.triangle")
                    .foregroundStyle(Color.semanticError)
                Spacer(minLength: 0)
                if detail.episode.isDownloadable {
                    Button { downloads.download(detail) } label: {
                        Label("Try Again", systemImage: "arrow.clockwise")
                    }
                    .fixedSize()
                }
            }
        }
    }

    @ViewBuilder private func progress(_ record: DownloadRecord?) -> some View {
        if let fraction = record?.fraction {
            ProgressView(value: fraction) { Text("Downloading") }
                .accessibilityValue("\(Int(fraction * 100)) percent")
        } else {
            ProgressView { Text("Downloading") }
        }
    }
}

/// The Downloads place, pushed from Library's one row (iOS-DESIGN §4.8).
enum DownloadsRoute: Hashable { case place }

/// Library's Downloads row: the count and the storage held, pushing the place. Absent with none.
/// A bulk download is hundreds of rows, which would bury the rest of Library.
struct DownloadsRow: View {
    @Environment(DownloadStore.self) private var downloads

    var body: some View {
        NavigationLink(value: DownloadsRoute.place) {
            LabeledContent {
                Text(verbatim: summary(downloads.records.count))
                    .monospacedDigit()
            } label: {
                Label("Downloads", systemImage: "arrow.down.circle")
            }
        }
    }

    private func summary(_ count: Int) -> String {
        let episodes = count == 1 ? "1 episode" : "\(count.formatted()) episodes"
        return "\(episodes) · \(downloads.totalBytes.byteText)"
    }
}

/// Every download, by series, each removable; a series' Remove and Remove All
/// ask first; the foot is the storage held on this device.
struct DownloadsScreen: View {
    @Environment(DownloadStore.self) private var downloads
    @State private var confirmingRemoveAll = false
    @State private var removingSeries: String?

    var body: some View {
        let groups = downloads.seriesGroups
        Group {
            if groups.isEmpty {
                EmptyState("No downloads", systemImage: "arrow.down.circle")
            } else {
                List {
                    if !downloads.failedRecords.isEmpty {
                        Section {
                            Button("Retry \(downloads.failedRecords.count.formatted()) failed") { downloads.retryFailed() }
                        }
                    }
                    ForEach(groups, id: \.key) { group in
                        Section {
                            ForEach(group.records) { record in
                                NavigationLink(value: Route.episode(record.episodeID)) {
                                    DownloadRowLabel(record: record, showSeries: false)
                                }
                                .swipeActions { removeButton(record) }
                                .contextMenu { removeButton(record) }
                            }
                        } header: {
                            HStack {
                                Text(group.name)
                                Spacer(minLength: Spacing.s3)
                                // Each confirmation hangs on the button that asked (iOS-DESIGN §3.6c): at regular
                                // width a dialog is a popover, and on the whole List it pointed at nothing.
                                Button("Remove", role: .destructive) { removingSeries = group.key }
                                    .font(TypeRamp.caption)
                                    .accessibilityLabel("Remove \(group.name) Downloads")
                                    .confirmationDialog(
                                        "Remove this series' downloads?",
                                        isPresented: Binding(get: { removingSeries == group.key },
                                                             set: { if !$0 { removingSeries = nil } })
                                    ) {
                                        Button("Remove Downloads", role: .destructive) { downloads.removeSeries(group.key) }
                                    }
                            }
                        }
                    }
                    Section {
                        Button("Remove All Downloads", role: .destructive) { confirmingRemoveAll = true }
                            .confirmationDialog("Remove all downloads?", isPresented: $confirmingRemoveAll) {
                                Button("Remove All Downloads", role: .destructive) { downloads.removeAll() }
                            }
                    } footer: {
                        Text(verbatim: "\(downloads.totalBytes.byteText) on this device")
                            .font(TypeRamp.caption)
                            .foregroundStyle(Color.brandTextMuted)
                    }
                }
                .pageMargins()
            }
        }
        .navigationTitle("Downloads")
    }

    private func removeButton(_ record: DownloadRecord) -> some View {
        Button(role: .destructive) { downloads.remove(record.episodeID) } label: {
            Label(record.isActive ? "Cancel Download" : "Remove Download", systemImage: "trash")
        }
    }
}

/// A series page's Download menu (iOS-DESIGN §4.3): the whole run, a season,
/// or Remove Downloads; a download asks first with the count and the space.
struct SeriesDownloadMenu: View {
    let page: SeriesPage
    @Environment(DownloadStore.self) private var downloads
    @Environment(CatalogStore.self) private var catalog
    @State private var plan: DownloadPlan?
    @State private var confirmingRemove = false

    var body: some View {
        let key = page.series.key
        // Only clean episodes download on Apple (Decision 071, 2026-12-01); a run with none offers no run download.
        let clean = DownloadRights.downloadable(page.episodes)
        if !clean.isEmpty || downloads.hasDownloads(inSeries: key) {
            menu(key: key, clean: clean)
        }
    }

    private func menu(key: String, clean: [EpisodeRow]) -> some View {
        Menu {
            if !clean.isEmpty {
                Button("Download All Episodes") { prepare(clean) }
                    .disabled(downloads.missing(clean.map(\.id)).isEmpty)
            }
            if page.seasons.count > 1 {
                Section {
                    ForEach(page.seasons) { season in
                        let seasonClean = DownloadRights.downloadable(season.episodes)
                        if !seasonClean.isEmpty {
                            Button("Download \(season.season ?? "Undated")") { prepare(seasonClean) }
                                .disabled(downloads.missing(seasonClean.map(\.id)).isEmpty)
                        }
                    }
                }
            }
            if downloads.hasDownloads(inSeries: key) {
                Button("Remove Downloads", role: .destructive) { confirmingRemove = true }
            }
        } label: {
            Label("Download", systemImage: "arrow.down.circle")
        }
        .confirmationDialog(
            plan.map(Self.title) ?? "",
            isPresented: Binding(get: { plan != nil }, set: { if !$0 { plan = nil } }),
            titleVisibility: .visible,
            presenting: plan
        ) { plan in
            if DownloadSpace.refusal(needed: plan.estimatedBytes, free: DownloadSpace.freeBytes()) == nil {
                Button(catalog.isExpensive ? "Download on Cellular" : "Download") { downloads.download(plan) }
            }
        } message: { plan in
            if let line = DownloadSpace.refusal(needed: plan.estimatedBytes, free: DownloadSpace.freeBytes()) {
                Text(verbatim: line)
            } else if let bytes = plan.estimatedBytes {
                Text(verbatim: catalog.isExpensive ? "About \(bytes.byteText). You are on cellular." : "About \(bytes.byteText).")
            }
        }
        .confirmationDialog("Remove this series' downloads?", isPresented: $confirmingRemove) {
            Button("Remove Downloads", role: .destructive) { downloads.removeSeries(key) }
        }
    }

    static func title(_ plan: DownloadPlan) -> String {
        plan.count == 1 ? "Download 1 episode?" : "Download \(plan.count.formatted()) episodes?"
    }

    private func prepare(_ episodes: [EpisodeRow]) {
        let ids = downloads.missing(DownloadRights.downloadable(episodes).map(\.id))
        Task {
            let next = DownloadPlan(await catalog.downloadRequests(ids), records: downloads.records)
            if next.count > 0 { plan = next }
        }
    }
}

/// A download row: the record's own title and series, so it stays readable
/// with no network and across catalog swaps.
struct DownloadRowLabel: View {
    let record: DownloadRecord
    var showSeries = true

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s1) {
            Text(record.title)
                .font(TypeRamp.bodyStrong)
                .foregroundStyle(Color.brandText)
            HStack(spacing: Spacing.s2) {
                if showSeries { Text(record.seriesName) }
                switch record.state {
                case .downloaded:
                    Text(verbatim: record.receivedBytes.byteText).monospacedDigit()
                case .queued, .downloading:
                    ProgressView(value: record.fraction ?? 0)
                        .frame(maxWidth: 80)
                        .accessibilityLabel("Downloading")
                case .failed:
                    Text(record.failureLine).foregroundStyle(Color.semanticError)
                }
            }
            .font(TypeRamp.caption)
            .foregroundStyle(Color.brandTextMuted)
        }
        .accessibilityElement(children: .combine)
    }
}
#endif
