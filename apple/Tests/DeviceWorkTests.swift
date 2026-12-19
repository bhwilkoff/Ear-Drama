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

        await DeviceWork.clear(plays: plays, marks: marks, defaults: defaults)
        #expect(DeviceWork.counts(plays: plays, marks: marks).isEmpty)
        #expect(plays.own.draft() == nil, "Add a Script opens empty")
        #expect(defaults.object(forKey: VoiceDefaultsStore.key) == nil && defaults.object(forKey: CastStorage.defaultsKey) == nil)
    }
}
