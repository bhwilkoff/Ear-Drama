import Foundation

// Home kept on disk (H10 part b, docs/audit/2026-12/H10-NOTES.md; the web's js/home-snapshot.js): the last
// on-air evening, the genre stations and Home's rows, so a cold start and an offline start draw Home at once and
// the network refreshes behind it. Only inputs are kept (slots with episode ids, episode rows), never copy; the
// clock still decides what is on now. A part older than three days is not used.

nonisolated struct HomeSnapshot: Codable, Equatable, Sendable {
    struct Day: Codable, Equatable, Sendable {
        var evening: String
        var network: String?
        var station: String?
        var slots: [RadioSlot]
    }

    struct Stn: Codable, Equatable, Sendable {
        var genre: String
        var name: String
        var slots: [RadioSlot]
    }

    static let maxAge: TimeInterval = 3 * 24 * 3600
    static let behind: TimeInterval = 2 * 3600
    static let ahead: TimeInterval = 36 * 3600

    var v = 1
    var onAirAt: Date?
    var day: Day?
    var stations: [Stn] = []
    var rowsAt: Date?
    var continuing: [EpisodeRow] = []
    var start: [HomeChip] = []
    var length: [HomeChip] = []

    /// A part saved at `at` is usable now: not older than three days, and not from the future (a clock set back).
    static func fresh(_ at: Date?, now: Date) -> Bool {
        guard let at else { return false }
        return now.timeIntervalSince(at) <= maxAge && at.timeIntervalSince(now) <= 3600
    }

    /// The slots near the clock: what a Home drawn now could put on the air or on the dial.
    static func near(_ slots: [RadioSlot], now: Date) -> [RadioSlot] {
        slots.filter { $0.utcEnd > now.addingTimeInterval(-behind) && $0.utcStart < now.addingTimeInterval(ahead) }
    }

    /// Keeps what a successful on-air load read. A stations file that failed alone read as none, which must not
    /// erase the stations kept; an evening the date does not publish is kept as none.
    mutating func setOnAir(day: TonightDay?, stations fresh: [Station], now: Date) {
        self.day = day.map { Day(evening: $0.evening, network: $0.network, station: $0.station, slots: $0.slots) }
        let kept = fresh.map { Stn(genre: $0.genre, name: $0.name, slots: Self.near($0.slots, now: now)) }
            .filter { !$0.slots.isEmpty }
        if !fresh.isEmpty { stations = kept }
        onAirAt = now
    }

    mutating func setRows(continuing: [EpisodeRow]? = nil, shelves: HomeShelves? = nil, now: Date) {
        if let continuing { self.continuing = continuing }
        if let shelves { start = shelves.start; length = shelves.length }
        rowsAt = now
    }

    /// What the on-air block reads, from the kept evening and stations; nil when none is kept or it is too old.
    func onAir(now: Date) -> (day: TonightDay?, stations: [Station])? {
        guard Self.fresh(onAirAt, now: now), day != nil || !stations.isEmpty else { return nil }
        let evening = day.map { TonightDay(evening: $0.evening, network: $0.network, station: $0.station, witness: nil, slots: $0.slots) }
        return (evening, stations.map { Station(genre: $0.genre, name: $0.name, slots: $0.slots) })
    }

    /// Home's Continue rows and Start a show / By length chips, when they are kept and not too old.
    func rows(now: Date) -> (continuing: [EpisodeRow], shelves: HomeShelves)? {
        guard Self.fresh(rowsAt, now: now), !continuing.isEmpty || !start.isEmpty || !length.isEmpty else { return nil }
        var shelves = HomeShelves()
        shelves.start = start
        shelves.length = length
        return (continuing, shelves)
    }
}

/// The snapshot file: Application Support on the phone, the iPad and the Mac; Caches on the TV, which may write
/// nowhere else (tvos-platform-patterns). One in-memory copy, read once; every write replaces the file whole.
nonisolated final class HomeSnapshotStore: @unchecked Sendable {
    static let shared = HomeSnapshotStore(url: defaultURL())

    private let url: URL?
    private let lock = NSLock()
    private let writer = DispatchQueue(label: "app.eardrama.home-snapshot", qos: .utility)
    private var memory = HomeSnapshot()
    private var loaded = false

    init(url: URL?) { self.url = url }

    static func defaultURL() -> URL? {
        #if os(tvOS)
        let base = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first
        #else
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
        #endif
        return base?.appendingPathComponent("HomeSnapshot.json")
    }

    func read() -> HomeSnapshot {
        if LaunchDiag.coldHome { return HomeSnapshot() }
        lock.lock()
        defer { lock.unlock() }
        return load()
    }

    func update(_ change: (inout HomeSnapshot) -> Void) {
        lock.lock()
        var snapshot = load()
        change(&snapshot)
        memory = snapshot
        let data = try? JSONEncoder().encode(snapshot)
        lock.unlock()
        guard let data, let url else { return }
        writer.async {
            try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
            try? data.write(to: url, options: .atomic)
        }
    }

    /// Returns once every write asked for so far has reached the file.
    func flush() { writer.sync {} }

    private func load() -> HomeSnapshot {
        if loaded { return memory }
        loaded = true
        if let url, let data = try? Data(contentsOf: url),
           let snapshot = try? JSONDecoder().decode(HomeSnapshot.self, from: data), snapshot.v == 1 {
            memory = snapshot
        }
        return memory
    }
}

extension OnAirLoad {
    /// Home's on-air block from disk, drawn before the network answers; nil with nothing usable kept.
    static func kept(now: Date = Date(), store: HomeSnapshotStore = .shared) -> OnAirLoad? {
        store.read().onAir(now: now).map { OnAirLoad.ready(day: $0.day, stations: $0.stations) }
    }

    /// The network's answer, except that a failure never replaces a Home already drawn from disk: offline keeps
    /// what is there.
    static func refreshed(over current: OnAirLoad, now: Date = Date()) async -> OnAirLoad {
        let fresh = await load(now: now)
        if case .failed = fresh, case .ready = current { return current }
        return fresh
    }
}
