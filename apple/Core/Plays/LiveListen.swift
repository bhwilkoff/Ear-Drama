#if os(iOS) || os(macOS) || os(tvOS)
import AVFoundation
import Foundation

/// Reads a listen-through's device-voice lines aloud, live (PLAYS-DESIGN §2.6).
/// The app's speaks through `AVSpeechSynthesizer.speak`, which makes no buffer
/// the app can hold; the tests' is a fake that speaks nothing.
protocol ListenSpeaker: AnyObject {
    func speak(_ text: String, part: PartID, personalVoice: Bool) async
    func stop()
    /// Whether the cast reads `part` at all (directions and sound are Not read until given a voice).
    func reads(_ part: PartID) -> Bool
    /// The production's one cast (§2.8), set before a run by a screen that did not have it at init.
    func setCast(_ cast: VoiceCast)
    /// The read-along's reading (PLAYS-DESIGN §2.11): `speed` multiplies the part's own rate, and `onWord` hears each
    /// word as the voice says it, a range of `DeviceVoices.said(text)` (nil at the end; never called without timing).
    func speakAlong(_ text: String, part: PartID, personalVoice: Bool, speed: Double,
                    onWord: @escaping (ReadAlong.Word?) -> Void) async
}

extension ListenSpeaker {
    func reads(_ part: PartID) -> Bool { true }
    func setCast(_ cast: VoiceCast) {}
    func speakAlong(_ text: String, part: PartID, personalVoice: Bool, speed: Double,
                    onWord: @escaping (ReadAlong.Word?) -> Void) async {
        await speak(text, part: part, personalVoice: personalVoice)
    }
}

/// Plays one human take from its file, to its end.
protocol ListenTakePlayer: AnyObject {
    /// `gain` is linear, the one the export gives this take (`MixTimeline.gain`).
    func play(_ url: URL, gain: Float) async
    func stop()
    /// The read-along's speed (PLAYS-DESIGN §2.11 rule 7), pitch kept; applies to the take playing at once.
    func setRate(_ rate: Double)
}

extension ListenTakePlayer {
    func setRate(_ rate: Double) {}
}

/// A listen-through of a play that is not yet complete: the plan run in
/// order, live. It writes nothing and never marks the play listened through.
@Observable
final class LiveListenThrough {
    private(set) var current: ListenEntry?
    /// The plan entry playing, and the word of it heard now (a range of `DeviceVoices.said` of its text; nil for a take).
    private(set) var index: Int?
    private(set) var word: ReadAlong.Word?
    private(set) var isRunning = false
    var usesPersonalVoice = false
    /// The read-along's speed: device voices take it from their next line, a take at once (PLAYS-DESIGN §2.11 rule 7).
    var speed: Double = 1 {
        didSet { player.setRate(speed) }
    }

    @ObservationIgnored private let speaker: ListenSpeaker
    @ObservationIgnored private let player: ListenTakePlayer
    @ObservationIgnored private var stopped = false
    /// The pause an establishing bed is heard alone in; a seam so a test can see it without waiting.
    @ObservationIgnored var wait: (Double) async -> Void = { ms in try? await Task.sleep(for: .milliseconds(ms)) }

    init(speaker: ListenSpeaker, player: ListenTakePlayer) {
        self.speaker = speaker
        self.player = player
    }

    static func system(cast: VoiceCast? = nil) -> LiveListenThrough {
        LiveListenThrough(speaker: SystemListenSpeaker(cast: cast), player: SystemTakePlayer())
    }

    func setCast(_ cast: VoiceCast) { speaker.setCast(cast) }

    func reads(_ part: PartID) -> Bool { speaker.reads(part) }

    /// `cues` (B32 §4.4) plays the Sound part's sounds at their entries, ducked while each entry sounds; `range` limits the
    /// run to those plan entries (Hear it in place).
    func run(_ plan: [ListenEntry], takeURL: (Take) -> URL, cues: ListenCues? = nil, range: ClosedRange<Int>? = nil) async {
        guard !isRunning else { return }
        isRunning = true
        stopped = false
        cuePlayer = cues?.player
        var running: [LiveCueHandle] = []
        defer {
            isRunning = false
            current = nil
            index = nil
            word = nil
            cues?.player.stopAll()
            cuePlayer = nil
        }
        #if os(iOS) || os(tvOS)
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio)
        try? AVAudioSession.sharedInstance().setActive(true)
        #endif
        for (i, entry) in plan.enumerated() {
            guard !stopped else { break }
            if let range, !range.contains(i) { continue }
            let at = cues.flatMap { i < $0.entries.count ? $0.entries[i] : nil }
            if let cues, let at {
                for c in at.before {
                    if let h = cues.player.start(c, url: cues.url(c.sound.src)) { await h.done() }
                    guard !stopped else { return }
                }
                // An establishing bed is heard alone first (PLAYS-DESIGN §4.2): it starts, the line and its other sounds wait.
                let alone = at.under.filter { ($0.sound.establishMs ?? 0) > 0 }
                for c in alone { if let h = cues.player.start(c, url: cues.url(c.sound.src)) { running.append(h) } }
                var left = alone.compactMap(\.sound.establishMs).max() ?? 0
                // In short steps, so a stop is not held up by the wait.
                while left > 0, !stopped {
                    await wait(min(left, 100))
                    left -= 100
                }
                guard !stopped else { break }
                for c in at.under where (c.sound.establishMs ?? 0) <= 0 {
                    if let h = cues.player.start(c, url: cues.url(c.sound.src)) { running.append(h) }
                }
            }
            word = nil
            index = i
            current = entry
            running.forEach { $0.duck(true) }
            switch entry {
            case let .take(_, _, take):
                player.setRate(speed)
                await player.play(takeURL(take), gain: MixTimeline.gain(loudness: take.loudness, peak: take.peak))
            case let .voice(_, part, text):
                await speaker.speakAlong(text, part: part, personalVoice: usesPersonalVoice, speed: speed) { [weak self] w in
                    guard let self, !self.stopped, self.index == i else { return }
                    self.word = w
                }
            }
            guard !stopped else { break }
            running.forEach { $0.duck(false) }
            if let cues, let at {
                for c in at.after {
                    if let h = cues.player.start(c, url: cues.url(c.sound.src)) { await h.done() }
                    guard !stopped else { return }
                }
                for id in at.stop { running.filter { $0.soundID == id }.forEach { $0.stop() } }
            }
        }
        if !stopped, cues != nil {
            for h in running where !h.isBed { await h.done() }
        }
    }

    @ObservationIgnored private var cuePlayer: ListenCuePlayer?

    func stop() {
        stopped = true
        speaker.stop()
        player.stop()
        cuePlayer?.stopAll()
    }
}

/// The device's voices, spoken aloud. A Personal Voice is used only here and
/// only through `speak` (§5 rule 6): never `write(_:toBufferCallback:)`, a
/// file, a recording cue, or the mix.
final class SystemListenSpeaker: NSObject, ListenSpeaker, AVSpeechSynthesizerDelegate {
    private let synthesizer = AVSpeechSynthesizer()
    private var finished: CheckedContinuation<Void, Never>?
    private var speaking: ObjectIdentifier?
    private var cast: VoiceCast?

    init(cast: VoiceCast? = nil) {
        self.cast = cast
        super.init()
        synthesizer.delegate = self
    }

    func setCast(_ cast: VoiceCast) { self.cast = cast }

    func reads(_ part: PartID) -> Bool { cast?.resolve(part).read ?? true }

    #if os(iOS) || os(macOS)
    static var personalVoiceStatus: AVSpeechSynthesizer.PersonalVoiceAuthorizationStatus {
        AVSpeechSynthesizer.personalVoiceAuthorizationStatus
    }

    static func personalVoice() -> AVSpeechSynthesisVoice? {
        guard personalVoiceStatus == .authorized else { return nil }
        return AVSpeechSynthesisVoice.speechVoices().first { $0.voiceTraits.contains(.isPersonalVoice) }
    }
    #else
    /// Personal Voice is not offered on the TV.
    static func personalVoice() -> AVSpeechSynthesisVoice? { nil }
    #endif

    private var onWord: ((ReadAlong.Word?) -> Void)?

    func speak(_ text: String, part: PartID, personalVoice: Bool) async {
        await speakAlong(text, part: part, personalVoice: personalVoice, speed: 1, onWord: { _ in })
    }

    func speakAlong(_ text: String, part: PartID, personalVoice: Bool, speed: Double,
                    onWord: @escaping (ReadAlong.Word?) -> Void) async {
        let words = DeviceVoices.said(text)
        guard !words.isEmpty else { return }
        let utterance = AVSpeechUtterance(string: words)
        utterance.volume = SpeechMute.volume
        if personalVoice, let mine = Self.personalVoice() {
            utterance.voice = mine
            utterance.rate = min(AVSpeechUtteranceMaximumSpeechRate, AVSpeechUtteranceDefaultSpeechRate * Float(speed))
        } else if let cast {
            let r = cast.resolve(part)
            guard r.read || r.none else { return }
            #if os(iOS) || os(macOS)
            // A downloaded voice reads from the play's published phonemes; a line it cannot read falls to the
            // part's auto-cast system voice (PLAYS-DESIGN §2.8 rule 10).
            if r.read, let v = r.voice, v.engine == .kokoro, let play = cast.playID,
               await KokoroLive.shared.speak(play, text, voice: v.id, rate: r.rate * speed, pitch: r.pitch,
                                             muted: SpeechMute.volume == 0, onWord: onWord) {
                return
            }
            #endif
            SpeechSetting.of(cast.systemFallback(part), sessionRate: speed)?.apply(to: utterance)
        }
        self.onWord = onWord
        await withCheckedContinuation { (done: CheckedContinuation<Void, Never>) in
            finished = done
            speaking = ObjectIdentifier(utterance)
            synthesizer.speak(utterance)
        }
        onWord(nil)
    }

    func stop() {
        synthesizer.stopSpeaking(at: .immediate)
        #if os(iOS) || os(macOS)
        KokoroLive.shared.stop()
        #endif
        resume(nil)
    }

    private func heard(_ range: NSRange, _ utterance: ObjectIdentifier) {
        guard utterance == speaking else { return }
        onWord?(ReadAlong.Word(start: range.location, end: range.location + range.length))
    }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, willSpeakRangeOfSpeechString characterRange: NSRange,
                                       utterance: AVSpeechUtterance) {
        let id = ObjectIdentifier(utterance)
        Task { @MainActor in self.heard(characterRange, id) }
    }

    private func resume(_ utterance: ObjectIdentifier?) {
        guard utterance == nil || utterance == speaking else { return }
        onWord = nil
        let done = finished
        finished = nil
        speaking = nil
        done?.resume()
    }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        let id = ObjectIdentifier(utterance)
        Task { @MainActor in self.resume(id) }
    }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        let id = ObjectIdentifier(utterance)
        Task { @MainActor in self.resume(id) }
    }
}

/// One take file at a time, to its end or until stopped.
final class SystemTakePlayer: NSObject, ListenTakePlayer, AVAudioPlayerDelegate {
    private var player: AVAudioPlayer?
    private var finished: CheckedContinuation<Void, Never>?
    private var rate: Float = 1

    func setRate(_ rate: Double) {
        self.rate = Float(min(2, max(0.5, rate)))
        player?.rate = self.rate
    }

    func play(_ url: URL, gain: Float) async {
        guard let player = Self.audio(url, gain: gain) else { return }
        player.volume = SpeechMute.volume
        player.enableRate = true
        player.rate = rate
        player.delegate = self
        self.player = player
        await withCheckedContinuation { (done: CheckedContinuation<Void, Never>) in
            finished = done
            if !player.play() { resume() }
        }
    }

    func stop() {
        player?.stop()
        player = nil
        resume()
    }

    /// AVAudioPlayer's volume stops at 1, and a quiet take needs more: the gain is applied to the samples, held in memory.
    private static func audio(_ url: URL, gain: Float) -> AVAudioPlayer? {
        if gain != 1, let data = scaled(url, by: gain), let player = try? AVAudioPlayer(data: data) { return player }
        return try? AVAudioPlayer(contentsOf: url)
    }

    /// The file's samples times `gain` as a 16-bit mono WAV; nil when it cannot be read.
    nonisolated static func scaled(_ url: URL, by gain: Float) -> Data? {
        guard let file = try? AVAudioFile(forReading: url, commonFormat: .pcmFormatFloat32, interleaved: false),
              file.length > 0,
              let buffer = AVAudioPCMBuffer(pcmFormat: file.processingFormat, frameCapacity: AVAudioFrameCount(file.length)),
              (try? file.read(into: buffer)) != nil, let channel = buffer.floatChannelData?[0] else { return nil }
        let n = Int(buffer.frameLength)
        let rate = UInt32(file.processingFormat.sampleRate)
        var d = Data(capacity: 44 + n * 2)
        func u32(_ v: UInt32) { withUnsafeBytes(of: v.littleEndian) { d.append(contentsOf: $0) } }
        func u16(_ v: UInt16) { withUnsafeBytes(of: v.littleEndian) { d.append(contentsOf: $0) } }
        d.append(contentsOf: Array("RIFF".utf8)); u32(UInt32(36 + n * 2)); d.append(contentsOf: Array("WAVE".utf8))
        d.append(contentsOf: Array("fmt ".utf8)); u32(16); u16(1); u16(1); u32(rate); u32(rate * 2); u16(2); u16(16)
        d.append(contentsOf: Array("data".utf8)); u32(UInt32(n * 2))
        for i in 0..<n { u16(UInt16(bitPattern: Int16(max(-1, min(1, channel[i] * gain)) * 32_767))) }
        return d
    }

    private func resume() {
        let done = finished
        finished = nil
        done?.resume()
    }

    nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        Task { @MainActor in self.resume() }
    }
}
#endif

/// Debug doors mute the synthesizer: an utterance still takes its time, but makes no sound (APP_MUTE).
nonisolated enum SpeechMute {
    static let volume: Float = {
        #if DEBUG
        let info = ProcessInfo.processInfo
        return info.environment["APP_MUTE"] == "1" || info.arguments.contains("-APP_MUTE") ? 0 : 1
        #else
        return 1
        #endif
    }()
}
