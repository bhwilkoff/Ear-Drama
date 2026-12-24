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
            ProgressView { Text(record?.state == .queued ? "Waiting" : "Downloading") }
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

/// The Downloads place (H5; iOS-DESIGN §4.8, macOS-DESIGN §4.6; Android's `DownloadsScreen` is the model): the storage
/// bar, the Wi-Fi rule, the queue as one run with Pause and Resume for the whole of it, then every download by series.
/// A single Remove acts at once and offers Undo; Remove all asks first.
struct DownloadsScreen: View {
    @Environment(DownloadStore.self) private var downloads
    @Environment(CatalogStore.self) private var catalog
    @Environment(AppStore.self) private var app
    @State private var confirmingRemoveAll = false
    @State private var confirmingCancelRun = false
    @State private var removingSeries: String?

    var body: some View {
        let groups = downloads.seriesGroups
        Group {
            if groups.isEmpty, downloads.pendingRemoval == nil {
                EmptyState(DownloadWords.empty, systemImage: "arrow.down.circle",
                           action: .init(title: "Find Episodes") { app.openSearch() })
            } else {
                List {
                    storageSection
                    Section {
                        Toggle("Wi-Fi only", isOn: Binding(get: { downloads.wifiOnly }, set: { on in Task { await downloads.setWifiOnly(on) } }))
                            .frame(minHeight: Hit.minimum)
                            .accessibilityIdentifier("downloads-wifi-only")
                    }
                    if let run = downloads.run { runSection(run) }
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
                                    .frame(minHeight: Hit.minimum)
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
                    if !downloads.records.isEmpty {
                        Section {
                            let n = downloads.records.count
                            Button(DownloadWords.removeAll(n), role: .destructive) { confirmingRemoveAll = true }
                                .frame(minHeight: Hit.minimum)
                                .accessibilityIdentifier("downloads-remove-all")
                                .confirmationDialog(DownloadWords.removeAllTitle(n), isPresented: $confirmingRemoveAll, titleVisibility: .visible) {
                                    Button(DownloadWords.removeAll(n), role: .destructive) { downloads.removeAll() }
                                }
                        }
                    }
                }
                .pageMargins()
            }
        }
        .overlay(alignment: .bottom) { undoBanner }
        .navigationTitle("Downloads")
        .onDisappear { downloads.commitRemoval() }
        .task(id: downloads.pendingRemoval?.episodeID) {
            guard let pending = downloads.pendingRemoval?.episodeID else { return }
            try? await Task.sleep(for: .seconds(6))
            if downloads.pendingRemoval?.episodeID == pending { downloads.commitRemoval() }
        }
    }

    @ViewBuilder private var storageSection: some View {
        if let free = DownloadSpace.freeBytes(), let total = DownloadSpace.totalBytes() {
            let ours = downloads.totalBytes
            let line = StorageShares.line(ours: ours, free: free)
            Section {
                VStack(alignment: .leading, spacing: Spacing.s2) {
                    StorageBar(shares: .of(ours: ours, free: free, total: total))
                    Text(verbatim: line).font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted).monospacedDigit()
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(line)
            }
        }
    }

    private func runSection(_ run: DownloadRun) -> some View {
        Section {
            VStack(alignment: .leading, spacing: Spacing.s2) {
                Text(verbatim: run.headline).font(TypeRamp.bodyStrong).monospacedDigit()
                ProgressView(value: run.fraction)
                    .accessibilityLabel("Downloads")
                    .accessibilityValue("\(Int((run.fraction * 100).rounded())) percent")
                if let bytes = run.bytesLine {
                    Text(verbatim: bytes).font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted).monospacedDigit()
                }
            }
            HStack(spacing: Spacing.s3) {
                if run.active > 0 {
                    Button(run.paused ? "Resume" : "Pause") { if run.paused { downloads.resume() } else { Task { await downloads.pause() } } }
                        .accessibilityIdentifier("downloads-pause")
                }
                if run.failed > 0 {
                    Button("Try Again") { downloads.retryFailed() }
                        .accessibilityIdentifier("downloads-retry")
                }
                if run.active > 0 {
                    Button("Cancel", role: .destructive) { confirmingCancelRun = true }
                        .accessibilityIdentifier("downloads-cancel-run")
                        .confirmationDialog(DownloadWords.cancelRunTitle, isPresented: $confirmingCancelRun, titleVisibility: .visible) {
                            Button("Cancel Downloads", role: .destructive) { downloads.cancelRun() }
                            Button("Keep", role: .cancel) {}
                        }
                }
            }
            .buttonStyle(.borderless)
            .frame(minHeight: Hit.minimum)
        }
    }

    @ViewBuilder private var undoBanner: some View {
        if downloads.pendingRemoval != nil {
            HStack(spacing: Spacing.s3) {
                Text("Removed").font(TypeRamp.body)
                Spacer(minLength: Spacing.s3)
                Button("Undo") { downloads.undoRemoval() }
                    .frame(minWidth: Hit.minimum, minHeight: Hit.minimum)
                    .accessibilityIdentifier("downloads-undo")
            }
            .padding(.horizontal, Spacing.s4)
            .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 12))
            .padding(Spacing.s4)
            .accessibilityElement(children: .contain)
        }
    }

    private func removeButton(_ record: DownloadRecord) -> some View {
        Button(role: .destructive) {
            if record.isActive { downloads.cancel(record.episodeID) } else { downloads.removeWithUndo(record.episodeID) }
        } label: {
            Label(record.isActive ? "Cancel Download" : "Remove Download", systemImage: "trash")
        }
    }
}

/// Ear Drama's downloads, everything else used, the rest free: three shares of the device in one bar.
struct StorageBar: View {
    let shares: StorageShares

    var body: some View {
        GeometryReader { geo in
            HStack(spacing: 0) {
                Rectangle().fill(Color.brandSecondary).frame(width: geo.size.width * shares.ours)
                Rectangle().fill(Color.brandTextMuted.opacity(0.5)).frame(width: geo.size.width * shares.other)
                Rectangle().fill(Color.brandSurfaceAlt)
            }
            .clipShape(Capsule())
        }
        .frame(height: 8)
        .accessibilityHidden(true)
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

/// A download row: the record's own title and series, so it stays readable with no network and across catalog swaps.
/// Its state is one line, and VoiceOver reads it with the size or the percent.
struct DownloadRowLabel: View {
    let record: DownloadRecord
    var showSeries = true
    @Environment(DownloadStore.self) private var downloads
    @Environment(CatalogStore.self) private var catalog

    var body: some View {
        let state = DownloadRowState.of(record, paused: downloads.paused, wifiOnly: downloads.wifiOnly, onWiFi: !catalog.isExpensive)
        HStack(spacing: Spacing.s2) {
            VStack(alignment: .leading, spacing: Spacing.s1) {
                Text(record.title)
                    .font(TypeRamp.bodyStrong)
                    .foregroundStyle(Color.brandText)
                HStack(spacing: Spacing.s2) {
                    if showSeries { Text(record.seriesName) }
                    if case .downloading = state {
                        ProgressView(value: record.fraction ?? 0).frame(maxWidth: 80)
                    }
                    Text(verbatim: state.line).monospacedDigit()
                        .foregroundStyle(isFailure(state) ? Color.semanticError : Color.brandTextMuted)
                }
                .font(TypeRamp.caption)
                .foregroundStyle(Color.brandTextMuted)
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("\(record.title), \(state.spoken)")
            if isFailure(state) {
                Spacer(minLength: 0)
                Button("Try Again") { downloads.retry(record.episodeID) }
                    .font(TypeRamp.caption)
                    .buttonStyle(.borderless)
                    .frame(minHeight: Hit.minimum)
            }
        }
    }

    private func isFailure(_ state: DownloadRowState) -> Bool {
        if case .failed = state { return true }
        return false
    }
}
#endif
