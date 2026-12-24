import Foundation
import Testing

// Decision 099 (audit G8): the next person on a shared device does not see the last one's draft, marks or voices.
// Run by .github/workflows/apple-plays-check.yml, with a mutant that must fail it.

@MainActor
struct DeviceWorkTests {
    private func root() -> URL {
        FileManager.default.temporaryDirectory.appending(path: "device-work-\(UUID().uuidString)", directoryHint: .isDirectory)
    }

    /// The break: Clear leaves the draft in place.
    @Test func clearLeavesNoDraftMarksOrVoices() async throws {
        let base = root()
        defer { try? FileManager.default.removeItem(at: base) }
        let plays = PlaysLibrary(store: ProductionStore(root: base))
        let marks = MarkStore(root: base.appending(path: "Marks", directoryHint: .isDirectory))
        try FileManager.default.createDirectory(at: marks.root, withIntermediateDirectories: true)
        try Data("{}".utf8).write(to: marks.root.appending(path: "gut-1.json"))
        let defaults = try #require(UserDefaults(suiteName: "device-work-\(UUID().uuidString)"))
        defaults.set(Data("{}".utf8), forKey: VoiceDefaultsStore.key)
        defaults.set(Data("{}".utf8), forKey: CastStorage.defaultsKey)
        try plays.own.setDraft(.init(title: "Last student's scene", text: "A line."))

        let before = DeviceWork.counts(plays: plays, marks: marks)
        #expect(before.draft && before.markedPlays == 1 && !before.isEmpty)
        #expect(before.sentence == "the script being added, marks on 1 play leave this device.")

        await DeviceWork.clear(plays: plays, marks: marks, defaults: defaults, vault: MemorySeatVault(), spotlight: RecordingSpotlight())
        #expect(DeviceWork.counts(plays: plays, marks: marks).isEmpty)
        #expect(plays.own.draft() == nil, "Add a Script opens empty")
        #expect(defaults.object(forKey: VoiceDefaultsStore.key) == nil && defaults.object(forKey: CastStorage.defaultsKey) == nil)
    }

    // MEASURES (feature): after Clear This Device the next person finds no listening history, and the question counts it
    // IF RED (3): stop the release; one person's listening would stay on a shared device
    // SEEN RED: apple/Core/Plays/DeviceWork.swift: `listening?.clear()` -> `_ = 0`
    /// The break: Clear leaves the history behind, or stays dimmed when history is all there is.
    @Test func clearTakesTheHistoryToo() async throws {
        let base = root()
        defer { try? FileManager.default.removeItem(at: base) }
        let plays = PlaysLibrary(store: ProductionStore(root: base))
        let marks = MarkStore(root: base.appending(path: "Marks", directoryHint: .isDirectory))
        let defaults = try #require(UserDefaults(suiteName: "device-work-\(UUID().uuidString)"))
        let listening = DeviceWork.Listening(history: ListeningHistory(defaults: defaults), queue: ListeningQueue(defaults: defaults),
                                             follows: FollowedSeries(defaults: defaults))
        listening.history.record("gunsmoke|1952-01-01", position: 100, duration: 1800)

        let before = DeviceWork.counts(plays: plays, listening: listening, marks: marks)
        #expect(!before.isEmpty && before.sentence == "1 episode of history leaves this device.")

        await DeviceWork.clear(plays: plays, listening: listening, marks: marks, defaults: defaults, vault: MemorySeatVault(), spotlight: RecordingSpotlight())
        #expect(listening.history.entries.isEmpty)
    }

    private func script(_ id: String) -> PlayScript {
        let say = ScriptLine(id: "L1", kind: .speech, role: "MOLLY", parts: [.say("Come in.")])
        return PlayScript(id: id, revision: "r1", kind: "radio", title: "Door \(id)", authors: [],
                          source: .init(name: "Fixture", url: "https://example.org"),
                          rights: .init(bucket: "script_source_cleared", evidence: []),
                          roles: [.init(name: "MOLLY", lines: 1, words: 2)], lines: [say])
    }

    private func made(_ plays: PlaysLibrary, _ id: String, seat: String? = nil, reading: Bool = false) throws -> Production {
        var p = Production(script: script(id))
        p.add(Take(id: "t-\(id)", lineID: "L1", part: PartID.role("MOLLY"), file: "t-\(id).flac", created: .now, frames: 4_800,
                   sampleRate: 48_000, capture: .direct, heard: [:], loudness: -16, peak: 0.5, bleed: false))
        if reading { p.room = "ABC123" }
        try FileManager.default.createDirectory(at: plays.store.takesFolder(p.id), withIntermediateDirectories: true)
        try plays.store.save(p)
        try Data(count: 2_048).write(to: plays.store.takeURL(p, p.takes[0]))
        if let seat {
            try plays.store.setShare(p.id, ProductionShare(pid: "w-\(id)", seat: SeatLink(classID: "class-1", label: seat)))
        }
        return p
    }

    /// The break: Delete removes every production, or one that is not the one asked for.
    @Test func deleteTakesOneEarDramaAndNeverAnotherSeatsWork() async throws {
        let base = root()
        defer { try? FileManager.default.removeItem(at: base) }
        let plays = PlaysLibrary(store: ProductionStore(root: base))
        let mine = try made(plays, "a")
        let seats = try made(plays, "b", seat: "Seat 4")
        let reading = try made(plays, "c", reading: true)

        let inventory = DeviceInventory.items(plays.store)
        #expect(Set(inventory.map(\.id)) == [mine.id, seats.id, reading.id])
        let byID = Dictionary(uniqueKeysWithValues: inventory.map { ($0.id, $0) })
        #expect(byID[seats.id]?.seat == "Seat 4" && byID[mine.id]?.seat == nil)
        #expect(byID[reading.id]?.kind == .reading && byID[mine.id]?.kind == .earDrama)
        #expect((byID[mine.id]?.bytes ?? 0) >= 2_048, "the take's file is counted")
        let item = try #require(byID[seats.id])
        #expect(DeviceItemText.detail(item, account: true).hasPrefix("Seat 4 \u{00B7} 1 take \u{00B7} "))
        #expect(DeviceItemText.detail(try #require(byID[mine.id]), account: true).hasPrefix("Account \u{00B7} 1 take"))

        let sink = RecordingSpotlight()
        #expect(DeviceWork.delete(mine.id, plays: plays, spotlight: sink))
        #expect(sink.deletedIdentifiers == ["ear-drama:" + mine.id], "Spotlight forgets the one ear drama")
        #expect(plays.store.productions.map(\.id).sorted() == [seats.id, reading.id].sorted(), "only the asked one went")
        #expect(!FileManager.default.fileExists(atPath: plays.store.folder(mine.id).path))
        #expect(FileManager.default.fileExists(atPath: plays.store.takeURL(seats, seats.takes[0]).path), "the seat's take stays")
    }

    /// The break: Clear leaves ear dramas, readings or the class seat a student held.
    @Test func clearTakesEveryEarDramaReadingAndSeat() async throws {
        let base = root()
        defer { try? FileManager.default.removeItem(at: base) }
        let plays = PlaysLibrary(store: ProductionStore(root: base))
        let marks = MarkStore(root: base.appending(path: "Marks", directoryHint: .isDirectory))
        _ = try made(plays, "a")
        _ = try made(plays, "b", seat: "Seat 4")
        _ = try made(plays, "c", reading: true)
        let defaults = try #require(UserDefaults(suiteName: "device-work-\(UUID().uuidString)"))
        HomeSeats.add(SeatLink(classID: "class-1", label: "Seat 4"), defaults)
        let vault = MemorySeatVault()
        vault.set("key", forClass: "class-1")

        let before = DeviceWork.counts(plays: plays, marks: marks)
        #expect(before.earDramas == 2 && before.readings == 1 && before.takes == 3)
        #expect(before.sentence == "2 ear dramas, 1 reading, 3 takes leave this device.")

        let sink = RecordingSpotlight()
        await DeviceWork.clear(plays: plays, marks: marks, defaults: defaults, vault: vault, spotlight: sink)
        #expect(sink.deletedDomains.contains(SpotlightRow.dramaDomain), "Spotlight holds none of the last person's ear dramas")
        #expect(plays.store.productions.isEmpty && DeviceWork.counts(plays: plays, marks: marks).isEmpty)
        #expect(HomeSeats.load(defaults).isEmpty && vault.key(forClass: "class-1") == nil, "the next student holds no seat")
    }
}
