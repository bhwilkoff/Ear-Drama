#if os(iOS) || os(macOS)
import SwiftUI
import UniformTypeIdentifiers

// The finished block of a Recorded ear drama (PLAYS-DESIGN §2.14, Decision 100): Play, Share and Save a Copy, a
// determinate Mixing bar while the mix is made, Try Again when it fails, and the sounds this device lacks named
// before any of the three. Play goes through the app's one `AudioPlayer`, so the lock screen, the remote commands,
// interruptions, seek and History are the player's and the sound goes on when the page is left.

/// The one mix in flight for a production: what the block draws and what the share sheet's transfer reports to.
@MainActor @Observable
final class MixJob {
    enum Phase: Equatable { case idle, mixing(Double), failed(String) }

    private(set) var phase: Phase = .idle

    var isMixing: Bool { if case .mixing = phase { true } else { false } }

    func mix(store: ProductionStore, id: String, sources: SoundSources?, without: Bool) async throws -> URL {
        phase = .mixing(0)
        do {
            let url = try await store.exportMix(id, resolveSound: sources?.resolver, loadSound: sources?.loader,
                                                withoutMissing: without) { [weak self] fraction in
                Task { @MainActor [weak self] in
                    guard let self, self.isMixing else { return }
                    self.phase = .mixing(fraction)
                }
            }
            phase = .idle
            return url
        } catch {
            phase = .failed(Self.line(error))
            throw error
        }
    }

    func clear() { phase = .idle }

    func copyFailed() { phase = .failed("The copy did not save.") }

    static func line(_ error: Error) -> String {
        switch error as? MixTimeline.Failure {
        case .incomplete?: "A line still needs a voice."
        case .bleed?: "A line needs a re-take with headphones."
        case .missingSounds?: "A sound is missing."
        case .sampleRate?, .soundVersion?: "The mix did not finish."
        case nil: error.localizedDescription
        }
    }
}

/// The mix as the save panel and Files take it.
struct MixDocument: FileDocument {
    static var readableContentTypes: [UTType] { [MixFile.contentType] }
    let url: URL

    init(url: URL) { self.url = url }
    init(configuration: ReadConfiguration) throws { throw CocoaError(.fileReadUnsupportedScheme) }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper { try FileWrapper(url: url, options: .immediate) }
}

/// The mix as the share sheet asks for it: rendered first when it is missing or stale (§2.14 rule 5), under the play's name.
nonisolated struct MixExport: Transferable {
    let store: ProductionStore
    let productionID: String
    let job: MixJob
    /// Where the Sound part's pack and own sounds are read from (B32), nil for a production with no sound.
    var sources: SoundSources? = nil
    var withoutMissing = false
    var classID: String? = nil

    static var transferRepresentation: some TransferRepresentation {
        FileRepresentation(exportedContentType: MixFile.contentType) { export in
            let url = try await export.job.mix(store: export.store, id: export.productionID, sources: export.sources,
                                               without: export.withoutMissing)
            return SentTransferredFile(try await export.store.namedMixCopy(export.productionID, of: url, classID: export.classID))
        }
    }
}

struct RecordedBlock: View {
    let production: Production
    let script: PlayScript
    let sources: SoundSources?
    let lacking: [String]

    private enum Act { case play, share, save }

    @Environment(PlaysLibrary.self) private var plays
    @Environment(SharedPlays.self) private var shared
    @Environment(AudioPlayer.self) private var player
    @Environment(AppStore.self) private var app
    @State private var job = MixJob()
    @State private var asked: Act?
    @State private var without = false
    @State private var last: Act = .play
    @State private var document: MixDocument?
    @State private var saving = false

    /// A Worker class production's file names no seat (§2.14 rule 11).
    private var classID: String? { shared.record(for: production, in: plays.store)?.classID }

    var body: some View {
        let mine = player.isMade(production.id)
        let playing = mine && player.isPlaying
        let waiting = job.isMixing
        VStack(alignment: .leading, spacing: Spacing.s3) {
            ActionRow {
                Button { press(.play) } label: {
                    Label(playing ? "Pause" : "Play", systemImage: playing ? "pause.fill" : "play.fill")
                }
                .pageAction(primary: true)
                .accessibilityIdentifier("recorded-play")
                #if os(iOS)
                .sensoryFeedback(Haptic.selection.feedback, trigger: playing)
                #endif
                share
                Button { press(.save) } label: { ActionLabel(title: "Save a Copy", systemImage: "arrow.down.doc") }
                    .pageAction()
                    .accessibilityIdentifier("recorded-save")
            }
            .disabled(waiting)
            if case let .mixing(fraction) = job.phase {
                VStack(alignment: .leading, spacing: Spacing.s1) {
                    Text("Mixing").font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
                    ProgressView(value: fraction).tint(Color.brandPrimary)
                }
            } else if mine, let total = player.duration, total > 0 {
                Slider(value: Binding(get: { min(player.elapsed, total) }, set: { player.seek(to: $0) }), in: 0...total)
                    .tint(Color.brandPrimary)
                    .accessibilityLabel("Position")
            }
            if asked != nil, !lacking.isEmpty, !without { lackingRow }
            if case let .failed(line) = job.phase {
                Label(line, systemImage: "exclamationmark.triangle").foregroundStyle(Color.semanticError)
                Button("Try Again") { press(last) }.buttonStyle(.play(.way))
            }
        }
        .fileExporter(isPresented: $saving, document: document, contentType: MixFile.contentType,
                      defaultFilename: MixFile.base(production.title)) { result in
            document = nil
            if case let .failure(error) = result, (error as? CocoaError)?.code != .userCancelled { job.copyFailed() }
        }
        .onChange(of: production.chosenFingerprint) {
            if player.isMade(production.id) { player.stop() }
            job.clear()
        }
        .onChange(of: lacking) { without = false }
    }

    @ViewBuilder private var share: some View {
        if lacking.isEmpty || without {
            ShareLink(item: export(without: without), preview: SharePreview(production.title)) {
                ActionLabel(title: "Share", systemImage: "square.and.arrow.up")
            }
            .pageAction()
            .accessibilityIdentifier("recorded-share")
        } else {
            Button { press(.share) } label: { ActionLabel(title: "Share", systemImage: "square.and.arrow.up") }
                .pageAction()
        }
    }

    private func export(without: Bool) -> MixExport {
        MixExport(store: plays.store, productionID: production.id, job: job, sources: sources, withoutMissing: without, classID: classID)
    }

    /// The sounds this device lacks, named, and the act asked again without them (§2.14 rule 9).
    private var lackingRow: some View {
        VStack(alignment: .leading, spacing: Spacing.s2) {
            Label(SoundBoard.missingLine(lacking), systemImage: "exclamationmark.triangle").foregroundStyle(Color.semanticWarning)
            HStack {
                switch asked {
                case .share?:
                    ShareLink(item: export(without: true), preview: SharePreview(production.title)) { Text("Share Without Them") }
                        .buttonStyle(.play(.way))
                case .save?:
                    Button("Save Without Them") { without = true; run(.save) }.buttonStyle(.play(.way))
                default:
                    Button("Play Without Them") { without = true; run(.play) }.buttonStyle(.play(.way))
                }
                Button("Cancel") { asked = nil }.buttonStyle(.play(.way))
            }
        }
    }

    private func press(_ act: Act) {
        if act == .play, player.isMade(production.id) {
            player.togglePlayPause()
            return
        }
        guard lacking.isEmpty || without else {
            asked = act
            return
        }
        run(act)
    }

    private func run(_ act: Act) {
        asked = nil
        last = act
        let id = production.id
        Task {
            guard let url = try? await job.mix(store: plays.store, id: id, sources: sources, without: without) else { return }
            switch act {
            case .play:
                player.isMuted = app.isMuted
                player.playMade(id: id, title: production.title, url: url, duration: nil)
            case .save:
                guard let copy = try? plays.store.namedMixCopy(id, of: url, classID: classID) else { job.copyFailed(); return }
                document = MixDocument(url: copy)
                saving = true
            case .share:
                break
            }
        }
    }
}
#endif
