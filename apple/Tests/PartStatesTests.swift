#if os(iOS) || os(macOS)
import Foundation
import Testing

// Decision 098 (PLAYS-DESIGN §2.13): parts are held, put down and done. catalog/tests/golden/part_states.json through
// Relay.swift, the file the Worker and the other clients run; then the store, which settles what it writes and reads.
//
// The mutant, applied by .github/workflows/apple-plays-check.yml and never committed: "a claim is refused while
// another part records" (`Relay.take` refusing while `firstHeld` is not nil) must fail the golden's cases that name it.

nonisolated private enum PartsGolden {
    static let file = "catalog/tests/golden/part_states.json"
    static let root: URL = {
        var dir = URL(fileURLWithPath: #filePath).resolvingSymlinksInPath().deletingLastPathComponent()
        for _ in 0..<8 {
            if FileManager.default.fileExists(atPath: dir.appendingPathComponent(file).path) { return dir }
            dir = dir.deletingLastPathComponent()
        }
        return URL(fileURLWithPath: ProcessInfo.processInfo.environment["EAR_DRAMA_ROOT"] ?? FileManager.default.currentDirectoryPath)
    }()

    nonisolated(unsafe) static let json: [String: Any] = {
        let data = (try? Data(contentsOf: root.appendingPathComponent(file))) ?? Data()
        return ((try? JSONSerialization.jsonObject(with: data)) as? [String: Any]) ?? [:]
    }()

    static var script: PlayScript {
        get throws {
            try JSONDecoder().decode(PlayScript.self, from: JSONSerialization.data(withJSONObject: json["script"] ?? [:]))
        }
    }

    static var people: [String: String] { json["people"] as? [String: String] ?? [:] }
    static var cases: [[String: Any]] { json["cases"] as? [[String: Any]] ?? [] }

    static func take(_ object: [String: Any], _ script: PlayScript) -> Take {
        let line = object["lineID"] as? String ?? ""
        let id = object["id"] as? String ?? ""
        return Take(id: id, lineID: line, part: script.lines.first { $0.id == line }?.part ?? .directions, file: "\(id).wav",
                    created: Date(timeIntervalSinceReferenceDate: 0), frames: 48_000, sampleRate: 48_000, capture: .direct,
                    heard: [:], loudness: nil, peak: 0.5, bleed: object["bleed"] as? Bool ?? false)
    }

    static func production(_ object: [String: Any], _ script: PlayScript) -> Production {
        var p = Production(id: "golden", script: script)
        p.parts = [:]
        for (id, state) in object["parts"] as? [String: [String: Any]] ?? [:] {
            p.parts[PartID(rawValue: id)] = PartState(status: PartState.Status(rawValue: state["status"] as? String ?? "") ?? .open,
                                                      performer: (state["by"] as? String).flatMap { people[$0] })
        }
        p.takes = (object["takes"] as? [[String: Any]] ?? []).map { take($0, script) }
        p.chosen = object["chosen"] as? [String: String] ?? [:]
        return p
    }

    static func kind(_ refusal: Relay.Refusal) -> String {
        switch refusal {
        case .notOpen: "notOpen"
        case .speakingPartCannotBeSilent: "speakingPartCannotBeSilent"
        }
    }
}

struct PartStatesTests {
    private typealias G = PartsGolden

    @Test func theGoldenListsTheFourStatesAndTheRelayOrdersTheCastAsItDoes() throws {
        #expect(Set(G.json["states"] as? [String] ?? []) == ["open", "recording", "done", "silent"])
        let cast = (G.json["cast"] as? [[Any]] ?? []).map { "\($0[0])|\($0[1])" }
        #expect(try G.script.castParts.map { "\($0.id.rawValue)|\($0.lineCount)" } == cast)
        #expect(G.cases.count > 30, "the file was read")
    }

    @Test func everyMoveOfTheGoldenFile() throws {
        let script = try G.script
        for c in G.cases where c["only"] as? String != "worker" {
            let name = c["name"] as? String ?? "?"
            let before = G.production(c["production"] as? [String: Any] ?? [:], script)
            let part = PartID(rawValue: c["part"] as? String ?? "")
            let want = c["want"] as? [String: Any] ?? [:]
            var after = before
            var refused: String?
            var next: PartID?
            do {
                switch c["op"] as? String {
                case "take":
                    after = try Relay.take(part, performer: (c["by"] as? String).flatMap { G.people[$0] }, in: before, script: script)
                case "putDown": after = try Relay.putDown(part, in: before, script: script)
                case "leaveSilent": after = try Relay.leaveSilent(part, in: before, script: script)
                case "addTake":
                    after.add(G.take(c["take"] as? [String: Any] ?? [:], script))
                    after = Relay.settle(after, script)
                case "choose":
                    after.choose(c["takeID"] as? String ?? "")
                    after = Relay.settle(after, script)
                case "deleteTake":
                    _ = after.deleteTake(c["takeID"] as? String ?? "")
                    after = Relay.settle(after, script)
                case "settle": after = Relay.settle(before, script)
                case "next": next = Relay.next(before, script)
                default: Issue.record("\(name): an op this runner does not know")
                }
            } catch {
                refused = G.kind(error)
            }
            #expect(refused == want["refused"] as? String, "\(name): refused")
            if c["op"] as? String == "next" {
                #expect(next?.rawValue == want["next"] as? String, "\(name): next")
                continue
            }
            if let parts = want["parts"] as? [String: [String: Any]] {
                #expect(Set(after.parts.keys.map(\.rawValue)) == Set(parts.keys), "\(name): every part")
                for (id, state) in parts {
                    let got = after.state(of: PartID(rawValue: id))
                    #expect(got.status.rawValue == state["status"] as? String, "\(name): \(id)")
                    switch got.status {
                    case .recording, .done:
                        #expect(got.performer == (state["by"] as? String).flatMap { G.people[$0] }, "\(name): \(id) holder")
                    case .open:
                        #expect(got.performer == nil, "\(name): \(id) has no name once open")
                    case .silent: break
                    }
                }
            } else {
                #expect(after.parts == before.parts, "\(name): a refusal changes nothing")
            }
            #expect(after.chosen == (want["chosen"] as? [String: String] ?? before.chosen), "\(name): chosen")
            #expect(after.takes.map(\.id) == (want["takes"] as? [String] ?? before.takes.map(\.id)
                + (c["op"] as? String == "addTake" ? [(c["take"] as? [String: Any])?["id"] as? String ?? ""] : [])), "\(name): takes")
        }
    }

    // MARK: The store settles what it writes and what it reads

    private func store() -> ProductionStore {
        ProductionStore(root: FileManager.default.temporaryDirectory.appending(path: "part-states-\(UUID().uuidString)",
                                                                                 directoryHint: .isDirectory))
    }

    private func take(_ id: String, _ line: String, _ script: PlayScript, bleed: Bool = false) -> Take {
        G.take(["id": id, "lineID": line, "bleed": bleed], script)
    }

    @Test func theLastTakeOfAHeldPartMakesItDoneAndAFlaggedOneHoldsItAgain() throws {
        let script = try G.script, store = store()
        defer { try? FileManager.default.removeItem(at: store.root) }
        let syrus = PartID.role("SYRUS"), demea = PartID.role("DEMEA")
        var p = try Relay.take(syrus, performer: "Ben", in: try store.create(script), script: script)
        p = try Relay.take(demea, performer: "Ada", in: p, script: script)
        p.add(take("T2", "L0002", script))
        try store.save(p)
        #expect(store.production(p.id)?.state(of: syrus).status == .recording, "a line still missing")
        p.add(take("T5", "L0005", script))
        try store.save(p)
        #expect(store.production(p.id)?.state(of: syrus) == PartState(status: .done, performer: "Ben"), "done by itself, nobody pressing Done")
        #expect(store.production(p.id)?.state(of: demea).status == .recording, "the other held part is untouched")
        p.add(take("T5f", "L0005", script, bleed: true))
        try store.save(p)
        #expect(store.production(p.id)?.state(of: syrus) == PartState(status: .recording, performer: "Ben"))
    }

    @Test func putDownLosesNothing() throws {
        let script = try G.script, store = store()
        defer { try? FileManager.default.removeItem(at: store.root) }
        let demea = PartID.role("DEMEA")
        var p = try Relay.take(demea, performer: "Ada", in: try store.create(script), script: script)
        p.add(take("T1", "L0001", script))
        p.add(take("T1b", "L0001", script))
        p.choose("T1")
        try store.save(try Relay.putDown(demea, in: p, script: script))
        let down = try #require(store.production(p.id))
        #expect(down.state(of: demea) == PartState())
        #expect(down.takes.map(\.id) == ["T1", "T1b"] && down.chosen == ["L0001": "T1"])
        let again = try Relay.take(demea, performer: "Cy", in: down, script: script)
        #expect(again.state(of: demea) == PartState(status: .recording, performer: "Cy") && again.takes == down.takes)
    }

    /// No migration: a record an older app wrote, with a part in `recording` whose lines are all in, is done when the
    /// store loads; one with a line missing is read as it is.
    @Test func anOldRecordSettlesWhenTheStoreLoads() throws {
        let script = try G.script, first = store()
        defer { try? FileManager.default.removeItem(at: first.root) }
        let syrus = PartID.role("SYRUS"), demea = PartID.role("DEMEA")
        var whole = try first.create(script)
        var part = try first.create(script)
        for (id, line) in [("T2", "L0002"), ("T5", "L0005")] { whole.add(take(id, line, script)) }
        whole.parts[syrus] = PartState(status: .recording, performer: "Ben")
        part.add(take("T1", "L0001", script))
        part.parts[demea] = PartState(status: .recording, performer: "Ada")
        // Written as the old app wrote them: straight to the file, never through `save`.
        let encoder = JSONEncoder()
        for p in [whole, part] {
            try encoder.encode(p).write(to: first.folder(p.id).appending(path: "production.json"), options: .atomic)
        }
        let loaded = ProductionStore(root: first.root)
        #expect(loaded.production(whole.id)?.state(of: syrus) == PartState(status: .done, performer: "Ben"))
        #expect(loaded.production(part.id)?.state(of: demea) == PartState(status: .recording, performer: "Ada"))
        let onDisk = try JSONDecoder().decode(Production.self, from: Data(contentsOf: loaded.folder(whole.id).appending(path: "production.json")))
        #expect(onDisk.state(of: syrus).status == .done && onDisk.format == Production.currentFormat, "written back, the format unmoved")
    }

    /// §2.13 rule 4: the reader's Record continues the same production whatever else is held.
    @Test func theReadersRecordOnASecondPartContinuesTheSameProduction() throws {
        let script = try G.script
        let syrus = PartID.role("SYRUS"), demea = PartID.role("DEMEA")
        let held = try Relay.take(demea, performer: nil, in: Production(id: "p1", script: script), script: script)
        let no: (String) -> Bool = { _ in false }
        #expect(StudioCore.productionFor([held], isShared: no, script: script, part: syrus) == .take("p1"))
        #expect(StudioCore.productionFor([held], isShared: no, script: script, part: demea) == .resume("p1"))
        var silent = held
        silent.parts[.sound] = PartState(status: .silent)
        #expect(StudioCore.productionFor([silent], isShared: no, script: script, part: .sound) == .take("p1"))
        var done = held
        done.parts[syrus] = PartState(status: .done)
        #expect(StudioCore.productionFor([done], isShared: no, script: script, part: syrus) == .resume("p1"), "Record Again")
        #expect(StudioCore.productionFor([held], isShared: { $0 == "p1" }, script: script, part: syrus) == .make)
        #expect(StudioCore.productionFor([], isShared: no, script: script, part: syrus) == .make)
    }

    @Test func aCardSaysWhoHoldsThePartAndHowFar() {
        #expect(PartWords.line(.open, name: nil, have: 0, of: 44) == nil)
        #expect(PartWords.line(.open, name: nil, have: 12, of: 44) == "12 of 44")
        #expect(PartWords.line(.recording, name: "Pat", have: 12, of: 44) == "Pat \u{00B7} 12 of 44")
        #expect(PartWords.line(.recording, name: nil, have: 12, of: 44) == "12 of 44")
        #expect(PartWords.line(.done, name: "Pat", have: 44, of: 44) == "Pat \u{00B7} recorded")
        #expect(PartWords.line(.silent, name: nil, have: 0, of: 3) == "Left silent")
        #expect(TakeNotice.held(.role("ROMEO")).text == "\(PartID.role("ROMEO").title) is still recording.")
    }
}
#endif
