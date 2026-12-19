#if os(iOS) || os(macOS)
import AVFoundation
import Foundation

extension ProductionStore {
    /// Renders `mix.m4a` from the chosen takes when every speaking line has one
    /// (PLAYS-DESIGN §2.7), off the main actor, and records which takes it was
    /// made from. A partial play throws `.incomplete` and writes nothing. Sounds from a pack or the person's own
    /// files come through `resolveSound` and `loadSound`; with `withoutMissing` the ones not on this device are left
    /// out and the mix is not recorded as current (`MixTimeline.left`).
    func renderMix(_ id: String, resolveSound: ((SoundSource, SoundCue) -> SoundInfo?)? = nil,
                   loadSound: (@Sendable (SoundSource) throws -> [Float])? = nil, withoutMissing: Bool = false,
                   progress: (@Sendable (Double) -> Void)? = nil) async throws -> URL {
        guard let production = production(id), let script = script(for: production) else {
            throw CocoaError(.fileNoSuchFile)
        }
        let url = mixURL(id)
        if production.mixedFrom == production.chosenFingerprint, FileManager.default.fileExists(atPath: url.path) {
            return url
        }
        let timeline = try MixTimeline.build(script: script, production: production, resolveSound: resolveSound,
                                             withoutMissing: withoutMissing)
        let folder = takesFolder(id)
        try await Task.detached(priority: .userInitiated) {
            try MixRenderer.render(timeline, takesFolder: folder, to: url, loadSound: loadSound, progress: progress)
        }.value
        if timeline.left.isEmpty, var latest = self.production(id) {
            latest.mixedFrom = production.chosenFingerprint
            update(latest)
        }
        return url
    }

    /// Export (§2.7): whenever every speaking line is human and no chosen take
    /// is flagged, rendering the mix first when it is missing or stale.
    func exportMix(_ id: String, resolveSound: ((SoundSource, SoundCue) -> SoundInfo?)? = nil,
                   loadSound: (@Sendable (SoundSource) throws -> [Float])? = nil, withoutMissing: Bool = false,
                   progress: (@Sendable (Double) -> Void)? = nil) async throws -> URL {
        guard let production = production(id), let script = script(for: production) else {
            throw CocoaError(.fileNoSuchFile)
        }
        let missing = Relay.missingSpeech(production, script)
        guard missing.isEmpty else { throw MixTimeline.Failure.incomplete(missing: missing) }
        let flagged = Relay.needsRetake(production, script)
        guard flagged.isEmpty else { throw MixTimeline.Failure.bleed(lines: flagged) }
        return try await renderMix(id, resolveSound: resolveSound, loadSound: loadSound, withoutMissing: withoutMissing, progress: progress)
    }

    /// The mix as a person receives it (§2.14 rule 6): a copy named by `mixFileName` in a folder of its own, so the
    /// share sheet and the save panel carry the play's name, never `mix.m4a`.
    func namedMixCopy(_ id: String, of url: URL) throws -> URL {
        let title = production(id)?.title ?? ""
        let folder = FileManager.default.temporaryDirectory.appending(path: "mix-\(id)", directoryHint: .isDirectory)
        try? FileManager.default.removeItem(at: folder)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let copy = folder.appending(path: mixFileName(title, "m4a"))
        try FileManager.default.copyItem(at: url, to: copy)
        return copy
    }
}
#endif
