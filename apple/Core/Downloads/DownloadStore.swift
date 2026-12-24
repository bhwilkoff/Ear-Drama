#if os(iOS) || os(macOS)
import CryptoKit
import Foundation
import Observation

/// One downloaded (or downloading) episode. Persisted in the downloads
/// directory's index, so the list survives a relaunch.
nonisolated struct DownloadRecord: Codable, Hashable, Sendable, Identifiable {
    enum State: String, Codable, Sendable {
        case queued, downloading, downloaded, failed
    }

    /// Rewritten only by forwarding (contract §3.5); `fileName` keeps the old stem.
    var episodeID: String
    var title: String
    var seriesName: String
    /// The series' key, stored when the download is made from the episode's own series field
    /// and forwarded like a follow (contract §3.5); never read back out of `episodeID`.
    var seriesKey: String
    /// The recording the file came from (the catalog's rank 0 when it began).
    var remoteURL: URL
    var fileName: String
    var state: State
    var receivedBytes: Int64 = 0
    var expectedBytes: Int64 = 0
    var addedAt: Date
    /// Names the transfer. A late callback from a task that was cancelled
    /// before this record was re-created carries a different token and is
    /// ignored, so it can never fill the new record with the old bytes.
    var token: String
    /// Why a failed download failed, when the system said: the one thing the person can act on.
    var cause: Cause?
    /// Set on a file the radio asked for (H10): held until then, 12 hours after its evening, unless the person also
    /// downloads the episode on its own, which clears it. Nil is a download the person asked for.
    var radioUntil: Date?

    enum Cause: String, Codable, Sendable {
        case noSpace, notFound, network

        var line: String {
            switch self {
            case .noSpace: "Not enough space"
            case .notFound: "No longer available"
            case .network: "Connection lost"
            }
        }
    }

    /// "Download failed", then the cause when it is known.
    var failureLine: String { cause.map { "Download failed: \($0.line.lowercased())" } ?? "Download failed" }

    /// What a finished transfer's error and HTTP status say about why it failed.
    nonisolated static func failureCause(status: Int?, error: Error) -> Cause? {
        if (error as? CocoaError)?.code == .fileWriteOutOfSpace { return .noSpace }
        if status == 404 || status == 410 { return .notFound }
        if error is URLError { return .network }
        return nil
    }

    var id: String { episodeID }
    var isActive: Bool { state == .queued || state == .downloading }
    var fraction: Double? {
        expectedBytes > 0 ? min(1, Double(receivedBytes) / Double(expectedBytes)) : nil
    }
}

extension DownloadRecord {
    private enum CodingKeys: String, CodingKey {
        case episodeID, title, seriesName, seriesKey, remoteURL, fileName, state
        case receivedBytes, expectedBytes, addedAt, token, cause, radioUntil
    }

    /// A record written before the key was stored has none: it reads the key out of its id
    /// once, here, and the next forward and save make it stored.
    nonisolated init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        episodeID = try c.decode(String.self, forKey: .episodeID)
        title = try c.decode(String.self, forKey: .title)
        seriesName = try c.decode(String.self, forKey: .seriesName)
        seriesKey = try c.decodeIfPresent(String.self, forKey: .seriesKey)
            ?? Self.legacySeriesKey(of: episodeID)
        remoteURL = try c.decode(URL.self, forKey: .remoteURL)
        fileName = try c.decode(String.self, forKey: .fileName)
        state = try c.decode(State.self, forKey: .state)
        receivedBytes = try c.decodeIfPresent(Int64.self, forKey: .receivedBytes) ?? 0
        expectedBytes = try c.decodeIfPresent(Int64.self, forKey: .expectedBytes) ?? 0
        addedAt = try c.decode(Date.self, forKey: .addedAt)
        token = try c.decode(String.self, forKey: .token)
        cause = try c.decodeIfPresent(Cause.self, forKey: .cause)
        radioUntil = try c.decodeIfPresent(Date.self, forKey: .radioUntil)
    }

    /// Only for a record with no stored key (see `init(from:)`).
    nonisolated static func legacySeriesKey(of episodeID: String) -> String {
        String(episodeID.split(separator: "|", maxSplits: 1).first ?? Substring(episodeID))
    }
}

/// Apple offers a download only for an episode with documented rights (Decision 071, amended
/// 2026-12-01 after a Guideline 5.2.3 rejection): "clean" saves, "unclaimed" streams only.
/// Android keeps every download; existing downloads stay.
nonisolated enum DownloadRights {
    static func allows(_ rights: String) -> Bool { rights == "clean" }
    static func downloadable(_ episodes: [EpisodeRow]) -> [EpisodeRow] { episodes.filter(\.isDownloadable) }
}

extension EpisodeRow {
    nonisolated var isDownloadable: Bool { DownloadRights.allows(rights) }
}

/// One episode's default recording, ready to download.
nonisolated struct DownloadRequest: Hashable, Sendable {
    let episodeID: String
    let title: String
    let seriesName: String
    let seriesKey: String
    let url: URL
    /// Bitrate times length, when the catalog knows both.
    let estimatedBytes: Int64?

    init(episodeID: String, title: String, seriesName: String, seriesKey: String, url: URL,
         estimatedBytes: Int64? = nil) {
        self.episodeID = episodeID
        self.title = title
        self.seriesName = seriesName
        self.seriesKey = seriesKey
        self.url = url
        self.estimatedBytes = estimatedBytes
    }

    init?(_ detail: EpisodeDetail) {
        guard detail.episode.isDownloadable, let recording = detail.defaultRecording else { return nil }
        let seconds = recording.lengthSeconds ?? detail.episode.lengthSeconds
        var estimate: Int64?
        if let kbps = recording.kbps, kbps > 0, let seconds, seconds > 0 {
            estimate = Int64((Double(kbps) * 125 * seconds).rounded())
        }
        self.init(episodeID: detail.episode.id, title: detail.episode.displayTitle,
                  seriesName: detail.episode.seriesName, seriesKey: detail.episode.seriesKey,
                  url: recording.url, estimatedBytes: estimate)
    }
}

/// What a bulk download would start: everything asked for that is not already
/// downloaded or on its way (a failed one starts over), and about how much
/// space it takes (Decision 071).
nonisolated struct DownloadPlan: Hashable, Sendable {
    let requests: [DownloadRequest]
    /// The sum of the estimates the catalog could make; nil when it could make none.
    let estimatedBytes: Int64?
    var count: Int { requests.count }

    /// `forRadio` asks for the radio's own copy: an episode already held, by anyone, is left as it is. For the person's
    /// own download an episode the radio holds counts as still to be asked, so asking keeps it past the evening.
    init(_ candidates: [DownloadRequest], records: [String: DownloadRecord], forRadio: Bool = false) {
        var seen = Set<String>()
        requests = candidates.filter { request in
            guard seen.insert(request.episodeID).inserted else { return false }
            guard let r = records[request.episodeID] else { return true }
            return r.state == .failed || (!forRadio && r.radioUntil != nil)
        }
        let known = requests.compactMap(\.estimatedBytes)
        estimatedBytes = known.isEmpty ? nil : known.reduce(0, +)
    }
}

/// What moves the bytes. Production is a background URLSession; the tests
/// drive the store's callbacks themselves.
protocol DownloadTransport: AnyObject {
    func begin(token: String, url: URL)
    func cancel(token: String)
    func cancelAll()
    /// The transfers the system is still carrying, by token.
    func liveTokens() async -> Set<String>
    /// Holds until the system has delivered every event of a background
    /// relaunch (iOS).
    func finishBackgroundEvents() async
    /// Stops a transfer and hands back what it had received (the system's resume data), or nil when it had none.
    func pause(token: String) async -> Data?
    /// Starts a transfer again from `data` when there is some, else from the start.
    func resume(token: String, url: URL, data: Data?)
    /// The Wi-Fi rule: cellular and Low Data Mode off or on for every transfer from now on.
    func setWifiOnly(_ on: Bool)
}

extension DownloadTransport {
    func pause(token: String) async -> Data? { cancel(token: token); return nil }
    func resume(token: String, url: URL, data: Data?) { begin(token: token, url: url) }
    func setWifiOnly(_ on: Bool) {}
}

/// Downloads an episode's default recording so it plays with no network
/// (research 04 §2.10; Archive Watch Decision 099's design). The files live in
/// Application Support/Downloads, excluded from backup: re-downloadable public
/// files the listener expects offline, never purged the way Caches is. They are
/// the app's own cache and nothing else: no Files exposure (no
/// UIFileSharingEnabled, no LSSupportsOpeningDocumentsInPlace) and no share
/// sheet, because the app must never export an MP3 (research 04 §11, 5.2.3).
///
/// Every create path has its inverse: `download` / `cancel`, a finished file /
/// `remove`, everything / `removeAll`, and `reconnect` sweeps what a dead
/// process left behind.
@Observable
final class DownloadStore {
    nonisolated static let sessionIdentifier = "app.eardrama.downloads"

    private(set) var records: [String: DownloadRecord] = [:]
    /// False until `reconnect` has compared the index with the live transfers.
    private(set) var isReconnected = false

    let directory: URL
    @ObservationIgnored private let transport: DownloadTransport
    @ObservationIgnored private var lastPublish: [String: Date] = [:]
    @ObservationIgnored private let fileManager = FileManager.default
    /// What the device has free; a test sets it.
    @ObservationIgnored var freeBytes: () -> Int64? = { DownloadSpace.freeBytes() }
    @ObservationIgnored private let settings: DownloadSettings
    /// The whole run is paused: the partial files are kept and Resume carries on from them.
    private(set) var paused: Bool
    /// Cellular and Low Data Mode are off for every transfer (default on).
    private(set) var wifiOnly: Bool
    private(set) var runStart: Date
    /// A single Remove, kept until it passes: Undo puts it back, anything else deletes its file.
    private(set) var pendingRemoval: DownloadRecord?
    @ObservationIgnored private var resumeData: [String: Data] = [:]

    static let indexName = "index.json"
    static let partialExtension = "partial"

    init(directory: URL, transport: DownloadTransport, settings: DownloadSettings = MemoryDownloadSettings()) {
        self.directory = directory
        self.transport = transport
        self.settings = settings
        paused = settings.paused
        wifiOnly = settings.wifiOnly
        runStart = settings.runStart
        Self.prepare(directory)
        records = Self.loadIndex(in: directory)
    }

    /// The app's store: the background session wired to it.
    static func live() -> DownloadStore {
        let settings = DefaultsDownloadSettings()
        let transport = BackgroundDownloadTransport(wifiOnly: settings.wifiOnly)
        let store = DownloadStore(directory: defaultDirectory(), transport: transport, settings: settings)
        transport.store = store
        return store
    }

    /// Application Support/Downloads, created on first use. On iOS Application
    /// Support does not exist until someone makes it.
    static func defaultDirectory() -> URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        return base.appendingPathComponent("Downloads", isDirectory: true)
    }

    private static func prepare(_ directory: URL) {
        var dir = directory
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? dir.setResourceValues(values)
    }

    // MARK: - Reads

    func record(for episodeID: String) -> DownloadRecord? { records[episodeID] }

    /// Newest first: what the Library lists.
    var sortedRecords: [DownloadRecord] {
        records.values.sorted { $0.addedAt > $1.addedAt }
    }

    /// The Downloads place: by series name, each series in the order it was asked for.
    var seriesGroups: [(name: String, key: String, records: [DownloadRecord])] {
        Dictionary(grouping: records.values, by: \.seriesKey)
            .map { key, rows in
                let sorted = rows.sorted { ($0.addedAt, $0.episodeID) < ($1.addedAt, $1.episodeID) }
                return (name: sorted[0].seriesName, key: key, records: sorted)
            }
            .sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
    }

    /// True when any of this series is downloaded or on its way.
    func hasDownloads(inSeries key: String) -> Bool {
        records.values.contains { $0.seriesKey == key }
    }

    /// The episodes among `ids` that still need a download (none, or a failed one).
    func missing(_ ids: [String]) -> [String] {
        ids.filter { id in records[id].map { $0.state == .failed || $0.radioUntil != nil } ?? true }
    }

    /// The queue read as one run, or nil when nothing is on its way and nothing failed.
    var run: DownloadRun? { DownloadRun.of(Array(records.values), runStart: runStart, paused: paused) }

    /// Bytes the finished downloads hold on this device.
    var totalBytes: Int64 {
        records.values.filter { $0.state == .downloaded }.reduce(0) { $0 + $1.receivedBytes }
    }

    /// The local file to play instead of `recording`, when this episode's
    /// download of that same recording is finished and on disk.
    func localFile(for episodeID: String, recording: URL) -> URL? {
        guard let r = records[episodeID], r.state == .downloaded, r.remoteURL == recording else { return nil }
        let url = fileURL(r.fileName)
        return fileManager.fileExists(atPath: url.path) ? url : nil
    }

    // MARK: - Commands

    /// Downloads the episode's default recording. A queued, running, or
    /// finished download is left alone; a failed one starts over.
    func download(_ detail: EpisodeDetail) {
        guard detail.episode.isDownloadable, let recording = detail.defaultRecording else { return }
        download(episodeID: detail.episode.id, title: detail.episode.displayTitle,
                 seriesName: detail.episode.seriesName, seriesKey: detail.episode.seriesKey, url: recording.url,
                 estimatedBytes: DownloadRequest(detail)?.estimatedBytes)
    }

    func download(episodeID: String, title: String, seriesName: String, seriesKey: String, url: URL,
                  estimatedBytes: Int64? = nil, now: Date = Date(), radioUntil: Date? = nil) {
        if var existing = records[episodeID], existing.state != .failed {
            if radioUntil == nil, existing.radioUntil != nil {
                existing.radioUntil = nil
                records[episodeID] = existing
                saveIndex()
            }
            return
        }
        if !records.values.contains(where: \.isActive) { runStart = now; settings.runStart = now }
        if paused { resume() }
        if let stale = records[episodeID] { deleteFiles(of: stale) }
        let refused = DownloadSpace.refusal(needed: estimatedBytes, free: freeBytes()) != nil
        let ext = url.pathExtension.isEmpty ? "mp3" : url.pathExtension.lowercased()
        let record = DownloadRecord(
            episodeID: episodeID, title: title, seriesName: seriesName, seriesKey: seriesKey,
            remoteURL: url,
            fileName: "\(Self.fileStem(episodeID)).\(ext)", state: refused ? .failed : .queued, addedAt: now,
            token: UUID().uuidString, cause: refused ? .noSpace : nil, radioUntil: radioUntil)
        records[episodeID] = record
        saveIndex()
        if !refused { transport.begin(token: record.token, url: url) }
    }

    /// The downloads that ended in failure (a relaunch that lost them counts), oldest first.
    var failedRecords: [DownloadRecord] { records.values.filter { $0.state == .failed }.sorted { $0.addedAt < $1.addedAt } }

    /// Starts every failed download over in one pass, in the order they were asked (G10).
    func retryFailed(now: Date = Date()) {
        let requests = failedRecords.map {
            DownloadRequest(episodeID: $0.episodeID, title: $0.title, seriesName: $0.seriesName, seriesKey: $0.seriesKey,
                            url: $0.remoteURL)
        }
        download(DownloadPlan(requests, records: records), now: now)
    }

    /// Starts every request of a plan, in order. Each is added a millisecond
    /// after the last so the Downloads place keeps the order it was asked in.
    func download(_ plan: DownloadPlan, now: Date = Date(), radioUntil: Date? = nil) {
        for (i, r) in plan.requests.enumerated() {
            download(episodeID: r.episodeID, title: r.title, seriesName: r.seriesName, seriesKey: r.seriesKey,
                     url: r.url, now: now.addingTimeInterval(Double(i) / 1000), radioUntil: radioUntil)
        }
    }

    /// Removes what the radio held past its evening and the grace after it, unless the person kept the episode by
    /// downloading it on its own (that clears the mark). Silent; never touches a download the person asked for.
    func expireRadio(now: Date = Date()) {
        for id in records.values.filter({ ($0.radioUntil ?? .distantFuture) <= now }).map(\.episodeID) { remove(id) }
    }

    /// Every download of one series, gone: transfers, files, records.
    func removeSeries(_ key: String) {
        for id in records.values.filter({ $0.seriesKey == key }).map(\.episodeID) { remove(id) }
    }

    /// Stops a queued or running download and forgets it.
    func cancel(_ episodeID: String) {
        guard let r = records[episodeID], r.isActive else { return }
        remove(episodeID)
    }

    /// Removes a download in any state: the transfer, the file, the record.
    func remove(_ episodeID: String) {
        guard let r = records.removeValue(forKey: episodeID) else { return }
        if r.isActive { transport.cancel(token: r.token) }
        deleteFiles(of: r)
        lastPublish[r.token] = nil
        resumeData[r.token] = nil
        saveIndex()
    }

    /// Stops everything queued or running and forgets it; finished downloads stay.
    func cancelRun() {
        for id in records.values.filter(\.isActive).map(\.episodeID) { remove(id) }
    }

    /// A single Remove from the Downloads place: the record goes at once and its file waits for the next Remove, a
    /// relaunch or `commitRemoval`, so Undo can put it back. An unfinished download is cancelled for good.
    func removeWithUndo(_ episodeID: String) {
        commitRemoval()
        guard let r = records[episodeID] else { return }
        guard r.state == .downloaded else { remove(episodeID); return }
        records[episodeID] = nil
        pendingRemoval = r
        saveIndex()
    }

    func undoRemoval() {
        guard let r = pendingRemoval else { return }
        pendingRemoval = nil
        if records[r.episodeID] == nil {
            records[r.episodeID] = r
            saveIndex()
        } else {
            deleteFiles(of: r)
        }
    }

    func commitRemoval() {
        guard let r = pendingRemoval else { return }
        pendingRemoval = nil
        if records[r.episodeID] == nil { deleteFiles(of: r) }
    }

    /// Starts one failed download over.
    func retry(_ episodeID: String, now: Date = Date()) {
        guard let r = records[episodeID], r.state == .failed else { return }
        download(DownloadPlan([DownloadRequest(episodeID: r.episodeID, title: r.title, seriesName: r.seriesName,
                                               seriesKey: r.seriesKey, url: r.remoteURL)], records: records), now: now)
    }

    // MARK: - Pause, resume, Wi-Fi

    /// Stops every transfer, keeping what each had received.
    func pause() async {
        guard !paused else { return }
        paused = true
        settings.paused = true
        await stop(records.values.filter(\.isActive))
    }

    /// Carries on from the partial files.
    func resume() {
        guard paused else { return }
        paused = false
        settings.paused = false
        start(records.values.filter(\.isActive).sorted { $0.addedAt < $1.addedAt })
    }

    /// Wi-Fi only on or off, for what is waiting now and for what comes next: a background session's rule is fixed
    /// when it is made, so the transfers stop with their partials, the session is made again, and they carry on.
    func setWifiOnly(_ on: Bool) async {
        guard on != wifiOnly else { return }
        wifiOnly = on
        settings.wifiOnly = on
        let moving = paused ? [] : records.values.filter(\.isActive).sorted { $0.addedAt < $1.addedAt }
        await stop(moving)
        transport.setWifiOnly(on)
        start(moving.filter { records[$0.episodeID]?.token == $0.token && records[$0.episodeID]?.isActive == true })
    }

    private func stop(_ rows: [DownloadRecord]) async {
        for r in rows {
            guard let data = await transport.pause(token: r.token) else { continue }
            resumeData[r.token] = data
            try? data.write(to: resumeURL(of: r), options: .atomic)
        }
    }

    private func start(_ rows: [DownloadRecord]) {
        for r in rows {
            let data = resumeData.removeValue(forKey: r.token) ?? (try? Data(contentsOf: resumeURL(of: r)))
            try? fileManager.removeItem(at: resumeURL(of: r))
            transport.resume(token: r.token, url: r.remoteURL, data: data)
        }
    }

    private func resumeURL(of r: DownloadRecord) -> URL { fileURL(r.fileName + ".resume") }

    /// Forwarding (contract §3.5): a download kept under an id the catalog moved
    /// is re-keyed to the id it now is; its file keeps its name. When the new id
    /// already has its own download, the moved one is a second copy and goes.
    /// A tombstoned id's download stays: the file still plays.
    func forward(_ forwarding: IDForwarding) {
        var changed = false
        for old in records.keys.sorted() {
            let new = forwarding.resolve(old)
            guard new != old, var record = records[old] else { continue }
            if records[new] != nil {
                remove(old)
                continue
            }
            records[old] = nil
            record.episodeID = new
            records[new] = record
            changed = true
        }
        for (id, var record) in records {
            let key = forwarding.resolveSeries(record.seriesKey)
            guard key != record.seriesKey else { continue }
            record.seriesKey = key
            records[id] = record
            changed = true
        }
        if changed { saveIndex() }
    }

    /// Every download, gone. The files go first and unconditionally: they are
    /// what the listener asked to reclaim.
    func removeAll() {
        pendingRemoval = nil
        resumeData = [:]
        transport.cancelAll()
        for name in (try? fileManager.contentsOfDirectory(atPath: directory.path)) ?? [] {
            try? fileManager.removeItem(at: directory.appendingPathComponent(name))
        }
        records = [:]
        lastPublish = [:]
        saveIndex()
    }

    // MARK: - Relaunch

    /// Rebuilds the truth after a process death: a record whose transfer the
    /// system no longer carries failed (the listener can try again), a
    /// finished record whose file is gone is dropped, and a file no record
    /// claims (a half-moved partial, a removal cut short) is deleted, because
    /// it is the one kind of leak nobody can find and clear.
    func reconnect() async {
        // A download asked for while the system is being asked is missing from its answer: it is left alone.
        let asked = Set(records.values.map(\.token))
        let live = await transport.liveTokens()
        var claimed: Set<String> = [Self.indexName]
        for (id, var r) in records {
            guard asked.contains(r.token) else {
                claimed.formUnion([r.fileName, r.fileName + ".resume"])
                continue
            }
            switch r.state {
            case .downloaded:
                if fileManager.fileExists(atPath: fileURL(r.fileName).path) {
                    claimed.insert(r.fileName)
                } else {
                    records[id] = nil
                }
            case .queued, .downloading:
                if !live.contains(r.token) {
                    if paused {
                        claimed.insert(r.fileName + ".resume")
                    } else {
                        r.state = .failed
                        records[id] = r
                    }
                }
            case .failed:
                break
            }
        }
        let tokens = Set(records.values.filter(\.isActive).map(\.token))
        for token in live where !tokens.contains(token) { transport.cancel(token: token) }
        for name in (try? fileManager.contentsOfDirectory(atPath: directory.path)) ?? [] where !claimed.contains(name) {
            try? fileManager.removeItem(at: directory.appendingPathComponent(name))
        }
        saveIndex()
        isReconnected = true
    }

    func handleBackgroundEvents() async {
        await transport.finishBackgroundEvents()
    }

    // MARK: - Transport callbacks (main queue)

    func transferProgressed(token: String, received: Int64, expected: Int64, now: Date = Date()) {
        guard var r = record(token: token), r.isActive else { return }
        // Callbacks arrive per chunk; the Library redraws at most 4 times a second.
        if r.state == .downloading, let last = lastPublish[token], now.timeIntervalSince(last) < 0.25 { return }
        lastPublish[token] = now
        let firstBytes = r.state == .queued
        r.state = .downloading
        r.receivedBytes = received
        if expected > 0 { r.expectedBytes = expected }
        records[r.episodeID] = r
        if firstBytes { saveIndex() }
    }

    /// The system's temporary file is deleted the moment the delegate returns,
    /// so the move happens here, synchronously. The file lands as a partial
    /// and takes its real name only once it is known good; a failure deletes
    /// the partial, so a half file can never reach the player or the disk total.
    func transferFinished(token: String, location: URL, httpStatus: Int?) {
        guard var r = record(token: token), r.isActive else { return }
        lastPublish[token] = nil
        let final = fileURL(r.fileName)
        let partial = final.appendingPathExtension(Self.partialExtension)
        try? fileManager.removeItem(at: partial)
        do {
            try fileManager.moveItem(at: location, to: partial)
            let size = Int64((try? partial.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0)
            guard (200..<300).contains(httpStatus ?? 200), size > 0 else {
                throw CocoaError(.fileReadCorruptFile)
            }
            try? fileManager.removeItem(at: final)
            try fileManager.moveItem(at: partial, to: final)
            r.receivedBytes = size
            r.expectedBytes = size
            r.state = .downloaded
        } catch {
            print("[DownloadStore] \(r.episodeID) did not save: status \(httpStatus ?? 0), \(error.localizedDescription)")
            deleteFiles(of: r)
            r.state = .failed
            r.cause = DownloadRecord.failureCause(status: httpStatus, error: error)
        }
        records[r.episodeID] = r
        saveIndex()
        if !records.values.contains(where: \.isActive) { expireRadio() }
    }

    /// A transfer ended with an error. A deliberate cancel already removed its
    /// record, so this only ever marks a live download failed.
    func transferFailed(token: String, message: String?) {
        guard var r = record(token: token), r.isActive else { return }
        print("[DownloadStore] \(r.episodeID) failed: \(message ?? "unknown")")
        lastPublish[token] = nil
        deleteFiles(of: r)
        r.state = .failed
        r.cause = .network
        records[r.episodeID] = r
        saveIndex()
    }

    // MARK: - Files

    func fileURL(_ name: String) -> URL { directory.appendingPathComponent(name) }

    /// Episode ids carry `|` and come from an open upload system: never a path
    /// component as they are. A digest is fixed-length and collision-free in
    /// practice.
    nonisolated static func fileStem(_ episodeID: String) -> String {
        SHA256.hash(data: Data(episodeID.utf8)).prefix(16).map { String(format: "%02x", $0) }.joined()
    }

    private func record(token: String) -> DownloadRecord? {
        records.values.first { $0.token == token }
    }

    private func deleteFiles(of record: DownloadRecord) {
        let final = fileURL(record.fileName)
        try? fileManager.removeItem(at: final)
        try? fileManager.removeItem(at: final.appendingPathExtension(Self.partialExtension))
        try? fileManager.removeItem(at: resumeURL(of: record))
    }

    private func saveIndex() {
        guard let data = try? JSONEncoder().encode(records) else { return }
        try? data.write(to: fileURL(Self.indexName), options: .atomic)
    }

    private static func loadIndex(in directory: URL) -> [String: DownloadRecord] {
        guard let data = try? Data(contentsOf: directory.appendingPathComponent(indexName)),
              let decoded = try? JSONDecoder().decode([String: DownloadRecord].self, from: data)
        else { return [:] }
        return decoded
    }
}
extension CatalogStore {
    /// The default recordings of these episodes, in order, as download requests;
    /// an episode with no surviving recording is left out.
    func downloadRequests(_ ids: [String]) async -> [DownloadRequest] {
        await run { db in ids.compactMap { db.episodeDetail(id: $0).flatMap { DownloadRequest($0) } } } ?? []
    }
}
#endif
