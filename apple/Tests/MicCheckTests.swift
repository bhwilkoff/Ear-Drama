import Foundation
import Testing

// Decision 097 (PLAYS-DESIGN §4.3): the microphone check once a session, the room's floor taken from it, and no cue
// played aloud without headphones. Nothing plays or records sound.
//
// Not run on the machine that wrote them (no local builds): .github/workflows/apple-plays-check.yml runs them on a
// cloud runner, each rule with a mutant that must fail it (a test is not a test until seen to fail).

private func speech(_ id: String, _ role: String) -> ScriptLine {
    ScriptLine(id: id, kind: .speech, role: role, parts: [.say("Words of \(id) and a few more besides these.")])
}

private func play() -> PlayScript {
    let lines = [speech("L1", "TOM"), speech("L2", "LUCY"), speech("L3", "TOM"), speech("L4", "LUCY"), speech("L5", "TOM")]
    let roles = ["LUCY", "TOM"].map { n in PlayScript.Role(name: n, lines: lines.filter { $0.role == n }.count, words: 9) }
    return PlayScript(id: "gut-check", revision: "r1", kind: "radio", title: "Check", authors: [],
                      source: .init(name: "Fixture", url: "https://example.org"),
                      rights: .init(bucket: "script_source_cleared", evidence: []), roles: roles, lines: lines)
}

private func root() -> URL {
    FileManager.default.temporaryDirectory.appending(path: "mic-check-\(UUID().uuidString)", directoryHint: .isDirectory)
}

/// `count` 20 ms frames of a steady tone (rms about 0.21).
private func loud(_ count: Int) -> [Float] {
    (0..<count * 960).map { i in 0.3 * Float(sin(2 * .pi * 160 * Double(i) / 48_000)) }
}

private func silence(_ count: Int) -> [Float] { [Float](repeating: 0, count: count * 960) }

private func voice(seconds: Double = 0.6) -> [Float] {
    (0..<Int(seconds * 48_000)).map { i in 0.3 * Float(sin(2 * .pi * 160 * Double(i) / 48_000)) }
}

private func hush(seconds: Double) -> [Float] {
    (0..<Int(seconds * 48_000)).map { _ in Float.random(in: -0.0004...0.0004) }
}

@MainActor
private func until(_ what: @MainActor () -> Bool) async {
    for _ in 0..<2_000 where !what() { await Task.yield() }
}

/// A microphone the test speaks into by hand, whose route and input the test changes, and which counts what plays.
private final class MeterMic: LiveAudio {
    var route = AudioRoute.headphones
    var key = "built-in"
    private(set) var played = 0
    private var onChunk: (@MainActor @Sendable ([Float]) -> Void)?
    private var captured: [Float] = []

    var isOpen: Bool { onChunk != nil }

    func outputRoute() -> AudioRoute { route }
    func start() throws {}
    func stop() {}
    func play(_ cue: CueAudio) async { played += 1 }
    func input() -> MicInput? { MicInput(key: key, name: "Test Microphone") }

    func beginCapture(_ onChunk: @escaping @MainActor @Sendable ([Float]) -> Void) {
        captured = []
        self.onChunk = onChunk
    }

    func endCapture() -> MicrophoneCapture {
        defer { captured = []; onChunk = nil }
        return MicrophoneCapture(samples: captured, sampleRate: 48_000)
    }

    func hear(_ samples: [Float]) {
        captured += samples
        for start in stride(from: 0, to: samples.count, by: 960) {
            onChunk?(Array(samples[start..<min(start + 960, samples.count)]))
        }
    }
}

private final class DeviceVoice: StandInVoice {
    func render(_ text: String, part: PartID, rate: Float) async -> StandInAudio? {
        StandInAudio(samples: [Float](repeating: 0, count: 4_800), sampleRate: 48_000)
    }
}

nonisolated private enum FloorGolden {
    static let file = "catalog/tests/golden/room_floor.json"

    nonisolated(unsafe) static let json: [String: Any] = {
        var dir = URL(fileURLWithPath: #filePath).resolvingSymlinksInPath().deletingLastPathComponent()
        for _ in 0..<8 {
            let url = dir.appendingPathComponent(file)
            if FileManager.default.fileExists(atPath: url.path) {
                let data = (try? Data(contentsOf: url)) ?? Data()
                return ((try? JSONSerialization.jsonObject(with: data)) as? [String: Any]) ?? [:]
            }
            dir = dir.deletingLastPathComponent()
        }
        return [:]
    }()
}

struct RoomFloorTests {
    /// catalog/tests/golden/room_floor.json, the file js/plays.test.js runs. The break, seen to fail in the cloud
    /// run's mutant: the mean of every frame in place of the quietest fifth.
    @Test func theGoldenFloors() throws {
        let cases = try #require(FloorGolden.json["cases"] as? [[String: Any]])
        let tolerance = try #require(FloorGolden.json["tolerance"] as? Double)
        #expect(cases.count >= 6, "the golden was found and read")
        for entry in cases {
            let runs = try #require(entry["frames"] as? [[Double]])
            let frames = runs.flatMap { [Double](repeating: $0[0], count: Int($0[1])) }
            let want = try #require(entry["want"] as? Double)
            let got = RoomFloor.floor(frames)
            #expect(abs(got - want) <= tolerance, "\(entry["name"] as? String ?? ""): \(got) is not \(want)")
        }
    }

    @Test func noFramesIsNoFloor() {
        #expect(RoomFloor.floor([]) == 0)
    }
}

@MainActor
struct MicCheckTests {
    @Test func theWayOnWaitsForASecondOfMovingInput() {
        let mic = MeterMic()
        let check = MicCheck()
        check.begin(mic)
        mic.hear(loud(MicCheck.readyFrames - 1))
        #expect(!check.ready && !check.finish(), "49 frames is not a second")
        mic.hear(loud(1))
        #expect(check.ready)
        #expect(check.finish() && check.checked && !check.open)
        #expect(check.floor > 0.15, "the floor is what was heard")
    }

    /// The break, seen to fail in the cloud run's mutant: the way on enabled on the permission alone.
    @Test func aSilentInputRefusesTheWayOn() {
        let mic = MeterMic()
        let check = MicCheck()
        check.begin(mic)
        mic.hear(silence(MicCheck.silentFrames - 1))
        #expect(!check.silent, "not yet three seconds")
        mic.hear(silence(1))
        #expect(check.silent && !check.ready, "three seconds of nothing is the refusal")
        #expect(!check.finish() && !check.checked, "and the way on stays off")
    }

    @Test func speakingToSeeTheMeterMoveDoesNotRaiseTheFloor() {
        let mic = MeterMic()
        let check = MicCheck()
        check.begin(mic)
        mic.hear(loud(10) + silence(10) + loud(30) + silence(10))
        _ = check.finish()
        #expect(check.floor == 0, "the quietest fifth of the frames is the silent ones")
    }

    private func session(_ mic: MeterMic, _ check: MicCheck, part: PartID = .role("LUCY"), store: ProductionStore? = nil)
        throws -> (RecordingSession, ProductionStore) {
        let script = play()
        let store = store ?? ProductionStore(root: root())
        var production: Production
        if let found = store.productions.first { production = found } else { production = try store.create(script) }
        production = try Relay.take(part, performer: nil, in: production, script: script)
        try store.save(production)
        let s = RecordingSession(production: production, script: script, part: part, store: store, audio: mic,
                                 voice: DeviceVoice(), check: check, sleep: { _ in }, announce: {})
        s.begin()
        return (s, store)
    }

    /// The break, seen to fail in the cloud run's mutant: the check due on every press.
    @Test func theCheckIsAskedOncePerSessionNotPerStudio() throws {
        let mic = MeterMic()
        let check = MicCheck()
        let (first, store) = try session(mic, check)
        defer { try? FileManager.default.removeItem(at: store.root) }
        #expect(first.askMicrophone(), "the first press of the session brings the check")
        mic.hear(loud(60))
        #expect(check.finish())
        #expect(!first.askMicrophone() && !first.checkDue, "not again for the next press")
        first.end()
        let (second, _) = try session(mic, check, part: .role("TOM"), store: store)
        #expect(!second.askMicrophone(), "a second studio, another part, the same session: no check")
        second.end()
    }

    /// The break, seen to fail in the cloud run's mutant: the check keyed to the session alone.
    @Test func aDifferentInputBringsTheCheckBack() throws {
        let mic = MeterMic()
        let check = MicCheck()
        let (s, store) = try session(mic, check)
        defer { try? FileManager.default.removeItem(at: store.root) }
        #expect(s.askMicrophone())
        mic.hear(loud(60))
        #expect(check.finish() && !s.checkDue)
        mic.key = "usb-microphone"
        #expect(s.checkDue, "another input is not the one that was checked")
        #expect(s.askMicrophone(), "and the next press brings it back")
        mic.hear(loud(60))
        #expect(check.finish() && !s.checkDue)
        #expect(s.askMicrophone(force: true), "the Microphone row asks on request")
        s.end()
        #expect(!check.open, "leaving the studio closes the meter")
    }

    /// The break, seen to fail in the cloud run's mutant: every cue played aloud whatever the route.
    @Test func withoutHeadphonesNoCueSoundsInAnyMode() async throws {
        for mode in [RecordingSession.Mode.step, .lines, .run] {
            let mic = MeterMic()
            mic.route = .speaker
            let (s, store) = try session(mic, MicCheck())
            defer { try? FileManager.default.removeItem(at: store.root) }
            s.setMode(mode)
            let recording = Task { mode == .run ? await s.runThrough(from: "L3") : await s.record("L4") }
            await until { mic.isOpen }
            mic.hear(hush(seconds: 0.2) + voice() + hush(seconds: 1.5))
            await recording.value
            #expect(mic.played == 0, "\(mode): nothing sounds with a microphone about to open")
            let take = try #require(s.production.takes.first, "\(mode): the line is still recorded")
            #expect(take.capture == .room && take.heard.isEmpty, "\(mode): a room take, with nothing heard")
            s.end()
        }
    }

    @Test func withHeadphonesTheCueStillPlays() async throws {
        let mic = MeterMic()
        let (s, store) = try session(mic, MicCheck())
        defer { try? FileManager.default.removeItem(at: store.root) }
        s.setMode(.step)
        let recording = Task { await s.record("L4") }
        await until { mic.isOpen }
        mic.hear(hush(seconds: 0.2) + voice() + hush(seconds: 1.5))
        await recording.value
        #expect(mic.played == 1, "the stand-in reads the cue")
        let take = try #require(s.production.takes.first)
        #expect(take.capture == .direct && !take.heard.isEmpty)
        s.end()
    }

    @Test func theCueIsStillShownWithoutHeadphones() async throws {
        let mic = MeterMic()
        mic.route = .speaker
        let (s, store) = try session(mic, MicCheck())
        defer { try? FileManager.default.removeItem(at: store.root) }
        var lit: [String] = []
        s.onPhase = { if case let .cue(id, _) = $0.phase { lit.append(id) } }
        s.setMode(.lines)
        let recording = Task { await s.record("L4") }
        await until { mic.isOpen }
        mic.hear(hush(seconds: 0.2) + voice() + hush(seconds: 1.5))
        await recording.value
        #expect(lit == ["L3"], "the line before mine is lit on the page")
        s.end()
    }
}
