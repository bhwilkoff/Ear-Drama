import AVFoundation
import Foundation
import Testing

// Decision 100 (PLAYS-DESIGN §2.14): a play is Recorded the moment every speaking line has a take, the file is an
// M4A under the play's name, the Mixing bar is determinate, a made drama plays through the app's one player, and a
// device that lacks the takes says where they are. Nothing plays aloud.
//
// Not run on the machine that wrote them (no local builds): .github/workflows/apple-plays-check.yml runs them on a
// cloud runner, each rule with a mutant that must fail it (a test is not a test until seen to fail).

private func speech(_ id: String, _ role: String) -> ScriptLine {
    ScriptLine(id: id, kind: .speech, role: role, parts: [.say("Words of \(id) and a few more besides these.")])
}

private func fixture(title: String = "Adelphi, Scene II") -> PlayScript {
    let lines = [speech("L1", "TOM"), speech("L2", "LUCY"), speech("L3", "TOM")]
    let roles = ["LUCY", "TOM"].map { n in PlayScript.Role(name: n, lines: lines.filter { $0.role == n }.count, words: 9) }
    return PlayScript(id: "gut-rec", revision: "r1", kind: "radio", title: title, authors: [],
                      source: .init(name: "Fixture", url: "https://example.org"),
                      rights: .init(bucket: "script_source_cleared", evidence: []), roles: roles, lines: lines)
}

private func root() -> URL {
    FileManager.default.temporaryDirectory.appending(path: "recorded-\(UUID().uuidString)", directoryHint: .isDirectory)
}

private func tone(seconds: Double) -> [Float] {
    (0..<Int(seconds * 48_000)).map { i in 0.3 * Float(sin(2 * .pi * 220 * Double(i) / 48_000)) }
}

private func recordedProduction(_ script: PlayScript, in store: ProductionStore, lines: Int? = nil) throws -> Production {
    var p = try store.create(script)
    let samples = tone(seconds: 0.3)
    for l in script.lines.filter({ $0.kind == .speech }).prefix(lines ?? script.lines.count) {
        let file = try store.writeTake(MicrophoneCapture(samples: samples, sampleRate: 48_000), production: p, lineID: l.id)
        p.add(Take(id: "t-\(l.id)", lineID: l.id, part: l.part, file: file, created: .now, frames: samples.count,
                   sampleRate: 48_000, capture: .direct, heard: [:], loudness: nil, peak: 0.3, bleed: false))
    }
    try store.save(p)
    return p
}

nonisolated private enum NameGolden {
    nonisolated(unsafe) static let json: [String: Any] = {
        var dir = URL(fileURLWithPath: #filePath).resolvingSymlinksInPath().deletingLastPathComponent()
        for _ in 0..<8 {
            let url = dir.appendingPathComponent("catalog/tests/golden/mix_file_name.json")
            if FileManager.default.fileExists(atPath: url.path) {
                let data = (try? Data(contentsOf: url)) ?? Data()
                return ((try? JSONSerialization.jsonObject(with: data)) as? [String: Any]) ?? [:]
            }
            dir = dir.deletingLastPathComponent()
        }
        return [:]
    }()
}

struct MixFileTypeTests {
    /// The save panel names its file by the type's extension: `.mpeg4Audio` (public.mpeg-4-audio) gives `.mp4`, a video's name; M4A is com.apple.m4a-audio.
    @Test func theFileIsAnM4A() {
        #expect(MixFile.contentType.identifier == "com.apple.m4a-audio")
    }
}

struct MixFileNameTests {
    /// catalog/tests/golden/mix_file_name.json, the file js/plays.test.js runs. The breaks, seen to fail in the cloud
    /// run's mutants: the limit raised to 200, and the forbidden characters no longer removed.
    @Test func theGoldenNames() throws {
        let cases = try #require(NameGolden.json["cases"] as? [[String: Any]])
        #expect(cases.count >= 10, "the golden was found and read")
        for entry in cases {
            let got = mixFileName(entry["title"] as? String ?? "", entry["ext"] as? String ?? "")
            #expect(got == entry["want"] as? String, "\(entry["name"] as? String ?? ""): \(got)")
        }
    }
}

@MainActor
struct RecordedTests {
    /// The break: Recorded read from `listenedThrough`, as the old Finished was.
    @Test func recordedNeedsNoListen() throws {
        let store = ProductionStore(root: root())
        defer { try? FileManager.default.removeItem(at: store.root) }
        let script = fixture()
        let whole = try recordedProduction(script, in: store)
        #expect(!whole.listenedThrough)
        #expect(ProductionProgress.line(whole, script: script) == "Recorded")
        let some = try recordedProduction(script, in: store, lines: 2)
        #expect(ProductionProgress.line(some, script: script) == "2 of 3 lines recorded")
    }

    // MEASURES (feature): two recordings of one play made the same day are told apart on their rows by the time
    // IF RED (2): fix before merging; a person cannot tell which recording to open or delete
    // SEEN RED: apple/Core/Plays/ProductionProgress.swift: `return day + ", " + format.string(from: created)` -> `return day`
    @Test func repeatRecordingsSayTheirTime() {
        let utc = TimeZone(secondsFromGMT: 0)!
        let noon = Date(timeIntervalSinceReferenceDate: 788_961_600)
        #expect(ProductionProgress.made(noon, sameScript: [noon, noon.addingTimeInterval(3600)], timeZone: utc) == "Jan 1, 12:00 PM")
        #expect(ProductionProgress.made(noon, sameScript: [noon, noon.addingTimeInterval(86_400)], timeZone: utc) == "Jan 1", "control: alone that day")
    }

    /// The break: the copy keeps `mix.m4a`.
    @Test func theFileIsNamedForThePlay() async throws {
        let store = ProductionStore(root: root())
        defer { try? FileManager.default.removeItem(at: store.root) }
        let script = fixture()
        let p = try recordedProduction(script, in: store)
        let url = try await store.exportMix(p.id)
        let copy = try store.namedMixCopy(p.id, of: url)
        #expect(copy.lastPathComponent == "Adelphi, Scene II.m4a")
        #expect(copy.lastPathComponent != url.lastPathComponent)
        let file = try AVAudioFile(forReading: copy)
        #expect(file.fileFormat.sampleRate == 48_000 && file.fileFormat.channelCount == 1, "mono at 48 kHz")
        #expect(file.fileFormat.streamDescription.pointee.mFormatID == kAudioFormatMPEG4AAC, "AAC")
    }

    /// The break: no progress is reported while the mix is written.
    @Test func mixingReportsADeterminateProgress() async throws {
        let store = ProductionStore(root: root())
        defer { try? FileManager.default.removeItem(at: store.root) }
        let script = fixture()
        let p = try recordedProduction(script, in: store)
        let seen = Seen()
        _ = try await store.exportMix(p.id, progress: { seen.add($0) })
        let values = seen.values
        #expect(!values.isEmpty, "the renderer reports")
        #expect(values == values.sorted(), "never backwards")
        #expect(values.last == 1, "and ends at the whole")
    }

    /// The break: a member's line says "the director's" for a class.
    @Test func aDeviceWithoutTheTakesSaysWhere() throws {
        let store = ProductionStore(root: root())
        defer { try? FileManager.default.removeItem(at: store.root) }
        let script = fixture()
        let empty = try store.create(script)
        var rec = SharedRecord(id: "P1", scriptID: script.id, scriptRevision: "r1", title: "Adelphi", parts: [:],
                               chosen: ["L1": "a", "L2": "b", "L3": "c"], director: "u1",
                               members: [.init(userID: "u1", displayName: "Ada", director: true, performer: nil, consented: nil)])
        #expect(PlaysShare.recordedElsewhere(empty, script, rec) == "The recording is on Ada's device.")
        rec.members[0].displayName = nil
        #expect(PlaysShare.recordedElsewhere(empty, script, rec) == "The recording is on the director's device.")
        rec.classID = "c1"
        #expect(PlaysShare.recordedElsewhere(empty, script, rec) == "The recording is on your teacher's device.")
        rec.chosen["L3"] = nil
        #expect(PlaysShare.recordedElsewhere(empty, script, rec) == nil, "not Recorded yet")
        rec.chosen["L3"] = "c"
        let whole = try recordedProduction(script, in: store)
        #expect(PlaysShare.recordedElsewhere(whole, script, rec) == nil, "this device holds every take: the block itself")
    }

    /// The break: a file the player is handed is treated as a network copy and timed over the wire.
    @Test func aMadeFilePlaysThroughTheOnePlayer() throws {
        let defaults = try #require(UserDefaults(suiteName: "recorded-\(UUID().uuidString)"))
        let player = AudioPlayer(history: ListeningHistory(defaults: defaults))
        let file = URL(fileURLWithPath: "/nowhere/Adelphi.m4a")
        #expect(AudioPlayer.source(episodeID: "made-P1", recording: Recording(rank: 0, archiveID: "", url: file, format: "m4a", kbps: nil,
                                                                              lengthSeconds: nil, variant: nil, partial: false),
                                   localFile: { _, _ in nil }).isLocal, "a file on this device is local")
        player.playMade(id: "P1", title: "Adelphi", url: file, duration: 90)
        #expect(player.isMade("P1") && !player.isMade("P2"))
        #expect(player.item?.episode.displayTitle == "Adelphi", "Now Playing's title")
        player.stop()
    }
}

nonisolated private final class Seen: @unchecked Sendable {
    private let lock = NSLock()
    private var stored: [Double] = []
    func add(_ value: Double) { lock.lock(); stored.append(value); lock.unlock() }
    var values: [Double] { lock.lock(); defer { lock.unlock() }; return stored }
}
