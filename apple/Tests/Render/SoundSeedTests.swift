import Foundation
import Testing

// The board's search words when the sound pack arrives after the board has opened (B32 §3.2 item 3). In this bundle
// because `SoundStudio` is Shared. Nothing is heard and nothing reaches the network.

private func manifestData() -> Data {
    var dir = URL(fileURLWithPath: #filePath).resolvingSymlinksInPath().deletingLastPathComponent()
    for _ in 0..<8 {
        if let data = try? Data(contentsOf: dir.appendingPathComponent("tools/fixtures/sounds/sounds.json")) { return data }
        dir = dir.deletingLastPathComponent()
    }
    return Data()
}

@Suite struct SoundSeedTests {
    // MEASURES (function): a board opened before the pack loaded is still searched for the cue's own word once it has
    // IF RED (2): hold the merge; a person opening the board on a first run sees an empty search beside a thunder cue
    // SEEN RED: apple/Shared/SoundStudioViews.swift: `if query == seeded { seedSearch() }` -> `_ = seeded`
    @Test @MainActor func theCuesWordIsSeededWhenThePackArrivesLate() async throws {
        let script = PlayScript(id: "seed-fixture", revision: "r1", kind: "radio", title: "Seed", authors: [],
                                source: .init(name: "Fixture", url: "https://example.org"),
                                rights: .init(bucket: "script_source_cleared", evidence: []),
                                roles: [PlayScript.Role(name: "A", lines: 1, words: 1)],
                                lines: [ScriptLine(id: "L0001", kind: .speech, role: "A",
                                                   parts: [.say("Listen."), .sound("another peal of thunder closer")])])
        let root = FileManager.default.temporaryDirectory.appending(path: "seed-\(UUID().uuidString)", directoryHint: .isDirectory)
        defer { try? FileManager.default.removeItem(at: root) }
        let plays = PlaysLibrary(store: ProductionStore(root: root.appending(path: "Plays")), fetch: { _ in throw URLError(.notConnectedToInternet) },
                                 cache: root.appending(path: "Cache"), bundled: { nil })
        let production = try plays.store.create(script)
        let model = try #require(StudioModel(target: StudioTarget(production: production.id, part: PartID.sound.rawValue), plays: plays, line: nil))
        func studio() -> SoundStudio {
            let data = manifestData()
            let pack = SoundPackStore(manifestURL: URL(string: "https://example.org/sounds.json"), root: root.appending(path: "Sounds"),
                                      fetch: { _ in data })
            return SoundStudio(model: model, own: plays.ownSounds, pack: pack)
        }
        let late = studio()
        #expect(late.query.isEmpty, "nothing to match before the pack is here")
        await late.loadPack()
        #expect(late.query == "thunder")

        let typed = studio()
        typed.query = "owl"
        await typed.loadPack()
        #expect(typed.query == "owl", "words a person typed are never replaced")
    }
}
