import Foundation

// The Sound seat in a read room (PLAYS-DESIGN §12.2, bible B22), the port of js/read-sound.js: which pads a scene
// has, and the shared screen that plays what the holder presses. The rules are ReadCore's. Nothing is recorded or
// stored; only pack ids travel.

nonisolated enum ReadSound {
    static let fadeSeconds = 0.5

    /// The scene at the cursor, as line indexes.
    static func scene(_ script: PlayScript, cursor: String) -> Range<Int> {
        let starts = [0] + ScriptReading.sectionsOf(script).map(\.index)
        let at = script.lines.firstIndex { $0.id == cursor } ?? 0
        let from = starts.filter { $0 <= at }.max() ?? 0
        return from..<max(from, starts.filter { $0 > at }.min() ?? script.lines.count)
    }

    /// The pack cues the production places in a scene, in script order (own sounds and takes are left out).
    static func placed(_ script: PlayScript, _ production: Production?, scene: Range<Int>) -> [String] {
        guard let production else { return [] }
        let at = Dictionary(script.lines.enumerated().map { ($0.element.id, $0.offset) }, uniquingKeysWith: { a, _ in a })
        return SoundBoard.slots(script, production)
            .filter { at[$0.line].map(scene.contains) == true }
            .flatMap(\.sounds)
            .compactMap { if case let .pack(_, cue) = $0.src { cue } else { nil } }
    }

    /// What a screen does with a snapshot: the presses to play, in order, and where it has heard up to. A screen that
    /// joins late plays nothing already pressed, and nothing sounds while the room records.
    static func step(_ snap: ReadSnapshot, seen: Int?) -> (presses: [String?], silence: Bool, seen: Int) {
        let heard = snap.heard ?? []
        let top = heard.map(\.n).max() ?? 0
        let from = seen ?? top
        if snap.mode == "record" || snap.ended { return ([], true, max(from, top)) }
        let new = ReadCore.soundsAfter(heard, seen: from)
        return (new.map(\.cue), false, new.map(\.n).max() ?? from)
    }
}

#if os(iOS) || os(macOS) || os(tvOS)
import AVFoundation

/// The shared screen's pads: each scene's files are fetched as the room names them, and each press plays once.
@MainActor
final class ScreenPads {
    private let pack = SoundPackStore()
    private var seen: Int?
    private var playing: [AVAudioPlayer] = []
    private var stops = 0

    func follow(_ snap: ReadSnapshot?) {
        guard let snap else { stop(); return }
        let step = ReadSound.step(snap, seen: seen)
        seen = step.seen
        if step.silence { stop(); return }
        let pads = snap.pads ?? []
        if !pads.isEmpty { Task { for id in pads { _ = await file(id) } } }
        for press in step.presses {
            guard let id = press else { stop(fading: ReadSound.fadeSeconds); continue }
            let at = stops
            Task {
                guard let url = await file(id), at == stops, let cue = pack.cue(id), let player = try? AVAudioPlayer(contentsOf: url) else { return }
                #if os(iOS) || os(tvOS)
                try? AVAudioSession.sharedInstance().setCategory(.playback)
                #endif
                player.numberOfLoops = cue.loop ? -1 : 0
                player.volume = SpeechMute.volume
                player.play()
                playing.removeAll { !$0.isPlaying }
                playing.append(player)
            }
        }
    }

    private func file(_ id: String) async -> URL? {
        await pack.load()
        guard let cue = pack.cue(id), await pack.fetch(cue) else { return nil }
        return pack.fileURL(cue)
    }

    func stop(fading: Double = 0) {
        stops += 1
        let was = playing
        playing = []
        guard fading > 0 else { was.forEach { $0.stop() }; return }
        was.forEach { $0.setVolume(0, fadeDuration: fading) }
        Task {
            try? await Task.sleep(for: .seconds(fading))
            was.forEach { $0.stop() }
        }
    }
}
#endif
