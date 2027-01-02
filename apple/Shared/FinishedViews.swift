import AVFoundation
import SwiftUI

// Finished ear dramas in direction D (D3-7; DESIGN-LOOP owner ruling 3): a tile in the show tile's
// grammar with the voice strip as its mark and the performers credited by their chosen names, the
// Browse scope that lists them, and a page whose head board carries the credits. Everything on
// screen is the Worker's data: nothing here writes a name, a blurb, or a list. tvOS shows and
// plays them; it records nothing.

// MARK: - The tile

enum FinishedTiles {
    static let scripts: [PlayScript] = CastableLibrary.load()?.scripts ?? []

    /// The play a finished drama was made from: the published library's copy as last cached, else the bundle's. A play only the
    /// library holds draws its label too.
    static func script(for play: FinishedPlay) -> PlayScript? {
        LibraryScripts.cachedScript(id: play.scriptID) ?? scripts.first { $0.id == play.scriptID }
    }

    #if DEBUG
    static let rehearsalPrefix = "door-along:"

    /// The Along door's stand-in for a finished drama: a bundled script (the named one, or the first with a real run of
    /// speech and three parts), never a pinned title. Its page plays nothing.
    static func rehearsal(_ pid: String) -> FinishedPlay? {
        guard pid.hasPrefix(rehearsalPrefix) else { return nil }
        let want = String(pid.dropFirst(rehearsalPrefix.count))
        let found = want == "auto"
            ? scripts.first { $0.lines.filter { $0.kind == .speech }.count >= 60 && $0.roles.count >= 3 }
            : scripts.first { $0.id == want }
        guard let found else { return nil }
        return FinishedPlay(id: pid, scriptID: found.id, title: found.title, source: nil, credits: [], archiveURL: "",
                            publishedAt: 0, scriptRevision: found.revision)
    }
    #endif

    /// A finished drama on the show tile: the drama board, the title, no picture and no run.
    static func row(_ play: FinishedPlay) -> SeriesRow {
        SeriesRow(key: play.id, name: play.title, genre: PlayScript.boardGenre, firstDate: nil, lastDate: nil,
                  networks: [], episodeCount: 0)
    }

    /// The performers first, then the date it was published.
    static func facts(_ play: FinishedPlay) -> [String] {
        [FinishedDramas.creditLine(play.credits), FinishedDramas.dateLine(play)].filter { !$0.isEmpty }
    }
}

struct FinishedTile: View {
    let play: FinishedPlay
    var width: CGFloat = ShowTile.defaultWidth

    var body: some View {
        PushLink(value: Route.drama(play.id)) {
            ShowTile(series: FinishedTiles.row(play), width: width, facts: FinishedTiles.facts(play),
                     castScript: FinishedTiles.script(for: play))
        }
        #if os(tvOS)
        .buttonStyle(.card)
        #else
        .buttonStyle(.plain)
        .navigationLinkIndicatorVisibility(.hidden)
        #endif
        .accessibilityIdentifier("drama-tile")
    }
}

// MARK: - Browse's third scope

/// What Browse lists: the shows, the most heard voices, or the finished ear dramas.
enum BrowseScope: String, CaseIterable, Hashable {
    case shows, voices, dramas, plays
    var title: String {
        switch self {
        case .shows: "Shows"
        case .voices: "Voices"
        case .dramas: "Ear dramas"
        case .plays: "Plays"
        }
    }

    /// The scopes this platform's Browse offers. Plays is the TV's (B31 §3.7, tvOS-DESIGN §4.2); on a phone, a tablet
    /// and a Mac the plays are Record's.
    static var offered: [BrowseScope] {
        #if os(tvOS)
        [.shows, .voices, .dramas, .plays]
        #else
        [.shows, .voices, .dramas]
        #endif
    }
}

/// The finished dramas as Search's scope: the count and the order, then the tiles; loading, empty,
/// failed and offline each say what they are. Words in Search's field keep the titles they begin (Decision 092).
struct FinishedBrowse: View {
    var matching = ""
    @Environment(CatalogStore.self) private var catalog
    @State private var finished = FinishedStore.shared
    @State private var width: CGFloat = 0

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Color.clear
                .frame(maxWidth: .infinity, minHeight: 1, maxHeight: 1)
                .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
            switch finished.phase {
            case .idle, .loading:
                if finished.plays.isEmpty { ProgressView().frame(maxWidth: .infinity).padding(.top, Spacing.s6) }
            case let .failed(line):
                if finished.plays.isEmpty {
                    EmptyState(catalog.isOnline ? line : Connectivity.offlineLine, systemImage: "exclamationmark.triangle",
                               action: .init(title: "Try Again") { Task { await finished.load(force: true) } })
                }
            case .ready:
                if finished.plays.isEmpty {
                    EmptyState("No finished ear dramas yet.", systemImage: "waveform")
                }
            }
            let shown = finished.plays.filter { SearchNarrowing.nameMatches($0.title, matching) }
            if !finished.plays.isEmpty, shown.isEmpty {
                EmptyState("No matches for “\(matching)”", systemImage: "magnifyingglass")
            }
            if !shown.isEmpty, width > 0 {
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s3) {
                    Text(verbatim: countText(shown.count, "ear drama", "ear dramas") + (finished.hasMore ? "+" : ""))
                        .font(TypeRamp.bodyStrong)
                        .foregroundStyle(Color.brandText)
                    Spacer(minLength: 0)
                    Text("Newest first").font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
                }
                ShowGrid(items: shown, fixedWidth: width) { play, tileWidth in
                    FinishedTile(play: play, width: tileWidth)
                }
                if finished.moreFailed {
                    Label(catalog.isOnline ? "Could not load more." : Connectivity.offlineLine, systemImage: "exclamationmark.triangle")
                        .font(TypeRamp.caption)
                        .foregroundStyle(Color.brandTextMuted)
                }
                if finished.hasMore {
                    Button(finished.moreFailed ? "Try Again" : "Show More") { Task { await finished.more() } }
                        .buttonStyle(.borderless)
                        .font(TypeRamp.caption)
                        .disabled(finished.loadingMore)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .topLeading)
        .task { await finished.load() }
    }
}

// MARK: - The page

/// A finished ear drama: the head board with the performers credited, Listen, the bill.
struct FinishedDramaScreen: View {
    let id: String
    @Environment(CatalogStore.self) private var catalog
    @Environment(AudioPlayer.self) private var player
    @Environment(AppStore.self) private var app
    @State private var finished = FinishedStore.shared
    @State private var fetched: FinishedPlay?
    @State private var missing: String?
    @State private var listen = FinishedListen()
    @State private var canFollow = false
    /// The play's script: the bundle's at once, else the published library's when it arrives.
    @State private var script: PlayScript?
    @Environment(\.openURL) private var openURL
    #if os(iOS) || os(macOS)
    @Environment(\.openWindow) private var openWindow
    #endif

    private var play: FinishedPlay? { finished.plays.first { $0.id == id } ?? fetched }

    var body: some View {
        Group {
            if let play {
                page(play)
            } else if let missing {
                EmptyState(catalog.isOnline ? missing : Connectivity.offlineLine,
                           systemImage: "questionmark.square.dashed",
                           action: .init(title: "Try Again") { Task { await read() } })
            } else {
                ProgressView()
            }
        }
        // On the TV the board names the drama; the system's title over it said the name twice.
        #if !os(tvOS)
        .navigationTitle(play?.title ?? "Ear drama")
        #endif
        #if os(iOS)
        .navigationBarTitleDisplayMode(.inline)
        #endif
        .task(id: id) { await read() }
        .task(id: play?.scriptID) {
            guard let play else { return }
            script = FinishedTiles.script(for: play)
            if script == nil { script = (try? await LibraryScripts.script(id: play.scriptID)) ?? nil }
        }
        .task(id: "\(play?.archiveURL ?? "")#\(script?.revision ?? "")") {
            guard let play, let script else { canFollow = false; return }
            #if DEBUG
            canFollow = FinishedTiles.rehearsal(play.id) != nil ? true : await FinishedListen.canFollow(play, script: script)
            #else
            canFollow = await FinishedListen.canFollow(play, script: script)
            #endif
            #if DEBUG && os(tvOS)
            if canFollow, app.alongDoor == play.id {
                app.alongDoor = nil
                await start(play)
            }
            #endif
        }
    }

    private func read() async {
        guard play == nil else { return }
        #if DEBUG
        if let stand = FinishedTiles.rehearsal(id) { fetched = stand; return }
        #endif
        missing = nil
        do {
            fetched = try await WorkerOpenPlays(api: .shared).finished(id: id)
        } catch {
            missing = PlaysShare.line(error)
        }
    }

    private func page(_ play: FinishedPlay) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.s4) {
                #if os(tvOS)
                HeadBoard(kicker: script.map { "Ear drama \u{00B7} \($0.kind == "radio" ? "Radio play" : "Stage play")" } ?? "Ear drama",
                          name: play.title, genre: PlayScript.boardGenre, art: nil, first: nil, last: nil,
                          facts: [script?.authorLineWithYears, FinishedDramas.dateLine(play)] as [String?],
                          credits: FinishedDramas.creditLine(play.credits, limit: 4), castScript: script)
                #else
                ItemHeadBoard(kicker: ItemKicker.text(script.map { "Ear drama \u{00B7} \($0.kind == "radio" ? "Radio play" : "Stage play")" } ?? "Ear drama"),
                              name: play.title, genre: PlayScript.boardGenre,
                              label: script?.dramaLabel(title: play.title, published: play.publishedISO)
                                  ?? LabelItem(kind: .drama, name: play.title, finished: play.publishedISO),
                              facts: [script?.authorLineWithYears, FinishedDramas.dateLine(play)] as [String?],
                              credits: FinishedDramas.creditLine(play.credits, limit: 4),
                              cast: script.map(CastSummary.init(script:)))
                #endif
                let key = FinishedDramas.identifier(play.archiveURL) ?? play.id
                let mine = player.isMade(key)
                let playing = mine && player.isPlaying && listen.isActive
                ActionRow {
                    Button {
                        if playing { listen.stop() } else { Task { await start(play) } }
                    } label: {
                        // Said on the control it holds up (PLAYS-DESIGN §11.5a), never as a spinner further down.
                        if listen.state == .preparing {
                            Text("Preparing")
                        } else {
                            Label(playing ? "Pause" : mine ? "Play" : "Listen", systemImage: playing ? "pause.fill" : "play.fill")
                        }
                    }
                    .pageAction(primary: true)
                    .disabled(listen.state == .preparing)
                    .accessibilityIdentifier("drama-listen")
                    #if os(iOS) || os(macOS)
                    ShareLink(item: SiteLinks.drama(play.id), subject: Text(play.title)) {
                        ActionLabel(title: "Share", systemImage: "square.and.arrow.up")
                    }
                    .pageAction()
                    .accessibilityIdentifier("drama-share")
                    if let url = URL(string: play.archiveURL) {
                        Button { openURL(url) } label: {
                            ActionLabel(title: "View on archive.org", systemImage: "arrow.up.right.square")
                        }
                        .pageAction()
                    }
                    if canFollow {
                        Button { openAlong(play) } label: { ActionLabel(title: "Read Along", systemImage: "text.book.closed") }
                            .pageAction()
                            .accessibilityIdentifier("drama-read-along")
                    }
                    #endif
                }
                if mine, let total = player.duration, total > 0 {
                    #if os(tvOS)
                    ProgressView(value: min(player.elapsed, total), total: total).tint(Color.brandPrimary)
                    #else
                    Slider(value: Binding(get: { min(player.elapsed, total) }, set: { player.seek(to: $0) }), in: 0...total)
                        .tint(Color.brandPrimary)
                        .accessibilityLabel("Position")
                    #endif
                }
                #if os(tvOS)
                if let lineID = listen.lineID, let script {
                    ReadAlongPanel_tvOS(lineID: lineID, deviceVoice: false, script: script).padding(.top, Spacing.s4)
                }
                #endif
                if case let .failed(line) = listen.state {
                    Label(catalog.isOnline ? line : Connectivity.offlineLine, systemImage: "exclamationmark.triangle")
                        .foregroundStyle(Color.semanticError)
                }
                if !listen.missing.isEmpty {
                    Text(verbatim: "Not heard: \(listen.missing.joined(separator: ", ")).")
                        .font(TypeRamp.body)
                        .foregroundStyle(Color.brandTextMuted)
                }
                bill(play, script: script)
            }
            #if os(tvOS)
            .padding(60)
            #else
            .padding(Spacing.s4)
            #endif
            .modifier(ReadableColumn())
        }
        .modifier(PageBackdrop())
    }

    @ViewBuilder private func bill(_ play: FinishedPlay, script: PlayScript?) -> some View {
        if !play.credits.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.s2) {
                SectionHead(title: "Credits") { EmptyView() }
                if let script, !script.authorLine.isEmpty {
                    AuthorRow(label: script.isAttributed ? "Attributed to" : "Author", name: script.authorLine)
                }
                ForEach(Array(FinishedDramas.pageCredits(play.credits).enumerated()), id: \.offset) { _, credit in
                    BillRow(credit: credit, script: script)
                }
            }
        }
    }

    private func start(_ play: FinishedPlay) async {
        listen.player = player
        listen.muted = app.isMuted
        #if DEBUG && os(tvOS)
        if FinishedTiles.rehearsal(play.id) != nil, let script {
            listen.rehearse(script)
            return
        }
        #endif
        #if os(tvOS)
        // The TV's panel follows the files at the read-along's speed; the phone and Mac follow in the reader.
        listen.speed = ReadAlong.savedSpeed()
        await listen.start(archiveURL: play.archiveURL, title: play.title, script: canFollow ? script : nil,
                           revision: play.scriptRevision, drama: await withSound(play))
        #else
        await listen.start(archiveURL: play.archiveURL, title: play.title, drama: await withSound(play))
        #endif
    }

    /// The single read carries the sound; the listing a page may have come from does not.
    private func withSound(_ play: FinishedPlay) async -> FinishedPlay {
        play.sound != nil ? play : (try? await WorkerOpenPlays(api: .shared).finished(id: play.id)) ?? play
    }

    #if os(iOS) || os(macOS)
    private func openAlong(_ play: FinishedPlay) {
        listen.stop()
        let target = StudioTarget.drama(play.id, scriptID: play.scriptID)
        #if os(macOS)
        openWindow(id: StudioWindow_macOS.id, value: StudioWindowValue(target: target, line: nil))
        #else
        app.reading = ReaderTarget(scriptID: play.scriptID, studio: target)
        #endif
    }
    #endif
}

/// The author, from the script's record.
private struct AuthorRow: View {
    let label: String
    let name: String

    var body: some View {
        HStack(spacing: Spacing.s3) {
            Text(verbatim: label)
                .font(TypeRamp.bodyStrong)
                .foregroundStyle(Color.brandText)
            Spacer(minLength: Spacing.s3)
            Text(verbatim: name)
                .font(TypeRamp.body)
                .foregroundStyle(Color.brandTextMuted)
                .lineLimit(2)
                .multilineTextAlignment(.trailing)
        }
        .frame(minHeight: 48)
        .accessibilityElement(children: .combine)
    }
}

/// A part and the name its performer chose; a part whose performer left has no name, never a made-up one.
private struct BillRow: View {
    let credit: FinishedPlay.Credit
    let script: PlayScript?

    var body: some View {
        let part = PartID(rawValue: credit.part)
        let named = !credit.name.trimmingCharacters(in: .whitespaces).isEmpty
        HStack(spacing: Spacing.s3) {
            #if os(iOS) || os(macOS)
            PartFace(hue: script?.partHue(part), holder: .person(named ? credit.name : nil))
            #endif
            Text(verbatim: part.title)
                .font(TypeRamp.bodyStrong)
                .foregroundStyle(Color.brandText)
                .lineLimit(2)
            Spacer(minLength: Spacing.s3)
            if named {
                Text(verbatim: credit.name)
                    .font(TypeRamp.body)
                    .foregroundStyle(Color.brandTextMuted)
                    .lineLimit(2)
                    .multilineTextAlignment(.trailing)
            }
        }
        .frame(minHeight: 48)
        .accessibilityElement(children: .combine)
    }
}

// MARK: - Hearing it

/// A published item's line files, played through the app's one `AudioPlayer` as a single joined asset (PLAYS-DESIGN
/// §2.14, audit G1): Now Playing, the remote commands, interruptions, seek, speed and History are the player's, and
/// the sound goes on when the page is left. Never stored. The line heard is read off the player's position.
@Observable
final class FinishedListen {
    enum State: Equatable { case idle, preparing, playing, failed(String) }

    private(set) var state: State = .idle
    var muted = false
    /// The player that plays; set by the screen or the reader before `start`.
    @ObservationIgnored var player: AudioPlayer?
    /// The read-along's speed (PLAYS-DESIGN §2.11 rule 7): applied at once, the pitch kept.
    var speed: Double = 1 {
        didSet { if state == .playing { player?.speed = Float(speed) } }
    }
    var isActive: Bool { state == .preparing || state == .playing }
    /// The script line the file playing speaks (PLAYS-DESIGN 2.11 rule 11); nil while stopped or without a line timeline.
    private(set) var lineID: String?

    /// The names of the sounds the mix playing could not have (§11.5a); the voices play on.
    private(set) var missing: [String] = []

    @ObservationIgnored private var watch: Task<Void, Never>?
    @ObservationIgnored private var priorSpeed: Float?
    private static var joined: [String: Joined] = [:]

    nonisolated struct Joined: @unchecked Sendable {
        let asset: AVAsset
        let starts: [Double]
        let duration: Double
    }

    /// The item's metadata from archive.org, through the shared client: its line files.
    private static func metadata(_ archiveURL: String) async throws -> (Data, String)? {
        guard let id = FinishedDramas.identifier(archiveURL),
              let meta = URL(string: "https://archive.org/metadata/\(id)") else { return nil }
        return (Data(try await APIClient.shared.text(from: meta).utf8), id)
    }

    /// Whether the item's audio has a line timeline for `script`: Read Along is offered only then, never a guessed sync.
    static func canFollow(_ play: FinishedPlay, script: PlayScript) async -> Bool {
        guard let (data, id) = try? await metadata(play.archiveURL) else { return false }
        return FinishedDramas.linePlan(metadata: data, identifier: id, script: script, revision: play.scriptRevision) != nil
    }

    /// A drama with sound (§11.5a): its files and cues mixed on this device as the maker's were, never kept past the run.
    private func mix(_ drama: FinishedPlay, script: PlayScript, identifier: String) async throws -> (Joined, [FinishedLine], [String]) {
        guard let (cut, production) = PublishedSound.production(script: script, drama: drama) else { throw URLError(.cannotDecodeContentData) }
        let folder = FileManager.default.temporaryDirectory.appending(path: "drama-\(drama.id)", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        for take in production.takes {
            let dest = folder.appending(path: take.file)
            if FileManager.default.fileExists(atPath: dest.path) { continue }
            var url = URLComponents(string: "https://archive.org/download/\(identifier)/")
            url?.path += take.file
            guard let src = url?.url else { throw URLError(.badURL) }
            try await APIClient.shared.soundPackData(src).write(to: dest, options: .atomic)
        }
        let pack = SoundPackStore()
        await pack.load()
        let used = (drama.sound?.slots ?? []).flatMap(\.sounds).compactMap { if case let .pack(_, id) = $0.src { id } else { nil as String? } }
        for category in Set(used.compactMap { pack.cue($0)?.category }) { await pack.download(category) }
        var here: [String: (SoundBoard.PackCue, URL)] = [:]
        for id in used {
            if let cue = pack.cue(id), pack.isHere(cue), let url = pack.fileURL(cue) { here[id] = (cue, url) }
        }
        let timeline = try MixTimeline.build(script: cut, production: production, resolveSound: { src, _ in
            guard case let .pack(_, id) = src, let (cue, _) = here[id] else { return nil }
            return SoundInfo(key: "pack:\(id)", frames: SoundMix.msFrames(cue.ms, TakeAudio.sampleRate),
                             kind: cue.kind == "music" ? "music" : "effect", loudness: cue.lufs, peak: cue.peak ?? 0)
        }, withoutMissing: true)
        let out = folder.appending(path: "mix.m4a")
        let files = here.mapValues(\.1)
        try await Task.detached(priority: .userInitiated) {
            try MixRenderer.render(timeline, takesFolder: folder, to: out, loadSound: { src in
                guard case let .pack(_, id) = src, let url = files[id] else { throw MixTimeline.Failure.missingSounds([]) }
                return try TakeAudio.read(url).samples
            })
        }.value
        let plan = timeline.placements.map { p in
            FinishedLine(url: out, lineID: p.lineID, seq: (script.lines.firstIndex { $0.id == p.lineID } ?? 0) + 1)
        }
        let joined = Joined(asset: AVURLAsset(url: out), starts: timeline.placements.map { Double($0.start) / timeline.sampleRate },
                            duration: Double(timeline.totalFrames) / timeline.sampleRate)
        return (joined, plan, PublishedSound.missingNames(timeline.left, in: drama))
    }

    /// The line files joined end to end, with where each begins.
    nonisolated private static func join(_ files: [URL]) async throws -> Joined {
        struct Piece: @unchecked Sendable { let index: Int; let track: AVAssetTrack; let duration: CMTime }
        var pieces: [Piece] = []
        var next = 0
        while next < files.count {
            let batch = Array(files[next..<min(files.count, next + 8)])
            let offset = next
            let got = try await withThrowingTaskGroup(of: Piece.self) { group in
                for (i, url) in batch.enumerated() {
                    group.addTask {
                        let asset = AVURLAsset(url: url)
                        let duration = try await asset.load(.duration)
                        guard let track = try await asset.loadTracks(withMediaType: .audio).first else { throw URLError(.cannotDecodeContentData) }
                        return Piece(index: offset + i, track: track, duration: duration)
                    }
                }
                var out: [Piece] = []
                for try await piece in group { out.append(piece) }
                return out
            }
            pieces += got
            next += batch.count
        }
        let composition = AVMutableComposition()
        guard let target = composition.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) else {
            throw URLError(.cannotDecodeContentData)
        }
        var cursor = CMTime.zero
        var starts: [Double] = []
        for piece in pieces.sorted(by: { $0.index < $1.index }) {
            try target.insertTimeRange(CMTimeRange(start: .zero, duration: piece.duration), of: piece.track, at: cursor)
            starts.append(cursor.seconds)
            cursor = CMTimeAdd(cursor, piece.duration)
        }
        return Joined(asset: composition, starts: starts, duration: cursor.seconds)
    }

    /// Plays the item's line files in order; with `script`, the file playing names the line heard (`lineID`), and
    /// `from` starts at that line.
    func start(archiveURL: String, title: String, script: PlayScript? = nil, revision: String? = nil, from: String? = nil,
               drama: FinishedPlay? = nil) async {
        guard !isActive, let player else { return }
        state = .preparing
        missing = []
        // A drama with sound needs its script to be mixed: the caller's, else the one its play was made from.
        var sounded: (FinishedPlay, PlayScript)?
        if let drama, drama.sound != nil {
            var made = script ?? FinishedTiles.script(for: drama)
            if made == nil { made = (try? await LibraryScripts.script(id: drama.scriptID)) ?? nil }
            if let made, PublishedSound.production(script: made, drama: drama) != nil { sounded = (drama, made) }
        }
        var plan: [FinishedLine] = []
        let files: [URL]
        let key: String
        var mixed: Joined?
        do {
            guard let (data, id) = try await Self.metadata(archiveURL) else {
                state = .failed("This recording would not play.")
                return
            }
            key = id
            if let (drama, made) = sounded {
                let (joined, lines, left) = try await mix(drama, script: made, identifier: id)
                mixed = joined
                plan = lines
                files = [joined.asset].compactMap { ($0 as? AVURLAsset)?.url }
                missing = left
            } else if let script, let found = FinishedDramas.linePlan(metadata: data, identifier: id, script: script, revision: revision) {
                plan = found
                files = found.map(\.url)
            } else {
                files = FinishedDramas.lineFiles(metadata: data, identifier: id)
            }
        } catch {
            state = .failed(Connectivity.playerProblem(error))
            return
        }
        guard !files.isEmpty, state == .preparing else {
            if state == .preparing { state = .failed("Not ready to play yet.") }
            return
        }
        let joined: Joined
        do {
            if let mixed {
                joined = mixed
            } else if let known = Self.joined[key], known.starts.count == files.count {
                joined = known
            } else {
                joined = try await Self.join(files)
                Self.joined[key] = joined
            }
        } catch {
            if state == .preparing { state = .failed(Connectivity.playerProblem(error)) }
            return
        }
        guard state == .preparing else { return }
        var offset: Double?
        if let from, let script, let first = script.lines.firstIndex(where: { $0.id == from }),
           let at = plan.firstIndex(where: { $0.seq >= first + 1 }) {
            offset = joined.starts[at]
        }
        priorSpeed = priorSpeed ?? player.speed
        player.speed = Float(speed)
        if muted { player.isMuted = true }
        player.playMade(id: key, title: title, asset: joined.asset, duration: joined.duration, from: offset)
        state = .playing
        let began = Date()
        watch = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .milliseconds(150))
                guard let self, let player = self.player else { return }
                guard player.isMade(key) else { self.finish(.idle); return }
                if let message = player.errorMessage { self.finish(.failed(message)); return }
                if !plan.isEmpty {
                    let index = joined.starts.lastIndex { $0 <= player.elapsed + 0.01 } ?? 0
                    let heard = ReadAlong.line(files: plan, at: index)
                    if heard != self.lineID { self.lineID = heard }
                }
                if !player.isPlaying, !player.isBuffering, Date().timeIntervalSince(began) > 1.5 {
                    self.finish(.idle)
                    return
                }
            }
        }
    }

    #if DEBUG
    /// The Along door's rehearsal: steps `lineID` through the script's speech lines every three seconds and plays nothing.
    func rehearse(_ script: PlayScript) {
        guard !isActive else { return }
        let ids = script.lines.filter { $0.kind == .speech }.map(\.id)
        guard ids.count > 12 else { return }
        state = .playing
        watch = Task { [weak self] in
            var i = 8
            while !Task.isCancelled, i < ids.count {
                self?.lineID = ids[i]
                i += 1
                try? await Task.sleep(for: .seconds(3))
            }
            self?.finish(.idle)
        }
    }
    #endif

    func stop() {
        guard state != .idle || watch != nil else { return }
        player?.pause()
        finish(.idle)
    }

    private func finish(_ next: State) {
        watch?.cancel()
        watch = nil
        if let prior = priorSpeed { player?.speed = prior }
        priorSpeed = nil
        lineID = nil
        state = next
    }
}
