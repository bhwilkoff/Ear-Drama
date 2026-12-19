#if os(iOS) || os(macOS)
import Foundation

/// One input as the system names it ("iPhone Microphone", "MacBook Pro Microphone"); the key is what tells one
/// input from another.
nonisolated struct MicInput: Equatable, Identifiable, Sendable {
    let key: String
    let name: String
    var id: String { key }
}

/// The room's floor, the same function as `roomFloor` in js/plays-core.js: the mean of the quietest fifth of the
/// check's 20 ms frames, over the last 5 seconds at most, so a person speaking to see the meter move does not raise
/// it (PLAYS-DESIGN §4.3 rule 5; golden catalog/tests/golden/room_floor.json).
nonisolated enum RoomFloor {
    static let window = 250

    static func floor(_ frames: [Double]) -> Double {
        let last = frames.suffix(window).sorted()
        guard !last.isEmpty else { return 0 }
        let count = max(1, last.count / 5)
        return last.prefix(count).reduce(0, +) / Double(count)
    }
}

/// The microphone check (PLAYS-DESIGN §4.3, Decision 097): once a process, at the first press that opens the
/// microphone, for every production, the studio, a reading's Record mode and the sound board. It shows the input's
/// name and a moving level, and takes the room's floor from what it hears. Nothing here is stored: the floor is a
/// number in memory until the app is left, and the samples are never held. It comes back when the input is not the
/// one that was checked, and when the person asks (the studio's Microphone row).
@Observable
final class MicCheck {
    static let shared = MicCheck()

    /// One second of input with a frame above the silence line opens the way on; three seconds without one is a
    /// refusal (§4.3 rule 3).
    static let readyFrames = 50
    static let silentFrames = 150

    private(set) var checked = false
    private(set) var floor: Float = 0
    private(set) var input: MicInput?
    private(set) var inputs: [MicInput] = []
    private(set) var levels: [Float] = []
    private(set) var ready = false
    private(set) var silent = false
    private(set) var open = false

    @ObservationIgnored private var key: String?
    @ObservationIgnored private var frames: [Double] = []
    @ObservationIgnored private var sum = 0.0
    @ObservationIgnored private var inFrame = 0
    @ObservationIgnored private var heardFrames = 0
    @ObservationIgnored private var moved = false
    @ObservationIgnored private var audio: LiveAudio?

    init() {}

    /// True until a check has been passed, and again when the input in use is not the one that was checked.
    func needed(input current: String?) -> Bool { !checked || current != key }

    /// Starts the meter on the input in use; what was heard before is dropped.
    func begin(_ audio: LiveAudio) {
        cancel()
        self.audio = audio
        frames = []
        levels = []
        sum = 0
        inFrame = 0
        heardFrames = 0
        moved = false
        ready = false
        silent = false
        input = audio.input()
        inputs = audio.inputs()
        open = true
        audio.beginCapture { [weak self] chunk in self?.hear(chunk) }
    }

    /// Another input from the Mac's menu: the meter starts over on it.
    func choose(_ id: String) {
        guard let audio, open else { return }
        _ = audio.endCapture()
        do { try audio.useInput(id) } catch { print("[MicCheck] input \(id): \(error)") }
        begin(audio)
    }

    /// The way on, refused until the meter has moved. Takes the floor and closes the meter.
    @discardableResult
    func finish() -> Bool {
        guard open, ready, let audio else { return false }
        floor = Float(RoomFloor.floor(frames))
        key = input?.key
        checked = true
        _ = audio.endCapture()
        close()
        return true
    }

    /// The press that ended nothing: leaving the studio, or the check started over.
    func cancel() {
        guard open else { return }
        _ = audio?.endCapture()
        close()
    }

    /// A new process is a new session; the tests and the Microphone row start from here.
    func reset() {
        cancel()
        checked = false
        floor = 0
        key = nil
    }

    private func close() {
        open = false
        audio = nil
    }

    func hear(_ chunk: [Float]) {
        guard open else { return }
        let size = max(1, Int(TakeAudio.sampleRate * 0.02))
        var changed = false
        for sample in chunk {
            sum += Double(sample) * Double(sample)
            inFrame += 1
            guard inFrame == size else { continue }
            let rms = (sum / Double(size)).squareRoot()
            sum = 0
            inFrame = 0
            heardFrames += 1
            frames.append(rms)
            if frames.count > RoomFloor.window { frames.removeFirst() }
            if Float(rms) > LineEndDetector.minimumThreshold { moved = true }
            levels.append(min(1, Float(rms) * 12))
            if levels.count > 48 { levels.removeFirst() }
            changed = true
        }
        guard changed else { return }
        ready = moved && heardFrames >= Self.readyFrames
        silent = !moved && heardFrames >= Self.silentFrames
    }
}
#endif
