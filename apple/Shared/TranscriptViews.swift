import SwiftUI
#if os(macOS)
import AppKit
#endif

// R16, text is a peer of sound: an episode whose automatic transcript passed
// the quality gate (contract §3.1) can be read wherever it can be played. The
// text is fetched when opened, never bundled; the reader draws loading, error,
// and offline itself, and every platform labels it `Transcript.label`.

/// Loads the transcript on demand and draws its states.
struct TranscriptReader: View {
    let url: URL
    /// Whose transcript this is: what the lines follow and play.
    let episodeID: String
    @Environment(CatalogStore.self) private var catalog
    @State private var phase: Phase = .loading
    @State private var attempt = 0

    private enum Phase: Equatable { case loading, loaded(URL, String), timed(URL, [OwnCue]), failed }
    private struct Key: Hashable { let url: URL; let attempt: Int; let online: Bool }

    var body: some View {
        Group {
            switch phase {
            case .loading:
                ProgressView()
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .accessibilityLabel("Loading")
            case let .loaded(_, text):
                TranscriptText(text: text)
            case let .timed(_, cues):
                TimedTranscript(cues: cues, url: url, episodeID: episodeID)
            case .failed:
                ContentUnavailableView {
                    if catalog.isOnline {
                        Label("The transcript did not load.", systemImage: "exclamationmark.triangle")
                    } else {
                        Label("You are offline.", systemImage: "wifi.slash")
                    }
                } actions: {
                    Button("Try Again") { attempt += 1 }
                }
            }
        }
        // Coming back online retries a failed load; a loaded text is kept.
        .task(id: Key(url: url, attempt: attempt, online: catalog.isOnline)) {
            switch phase {
            case let .loaded(at, _), let .timed(at, _): if at == url { return }
            default: break
            }
            phase = .loading
            // No times, or times that cannot be had: the plain text, and no word about why.
            if let cues = try? await EarCueCache.shared.cues(url) {
                phase = .timed(url, cues)
                return
            }
            do {
                let text = try await Transcript.load(url)
                phase = .loaded(url, text)
            } catch {
                if !Task.isCancelled { phase = .failed }
            }
        }
    }
}

// MARK: - The words follow the voice (WEB-DESIGN §4.5a)

/// The cues as lines (a TV: paragraphs of four): the one said is marked and kept in view, a scroll of the person's
/// own stops that until Back to the line, and a line pressed plays from there.
private struct TimedTranscript: View {
    let cues: [OwnCue]
    let url: URL
    let episodeID: String
    @Environment(AudioPlayer.self) private var player
    @Environment(CatalogStore.self) private var catalog
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var following = true
    #if os(tvOS)
    @FocusState private var focused: Int?
    #endif

    private var rows: [[Int]] {
        #if os(tvOS)
        let size = TranscriptFollow.paragraphSize
        return stride(from: 0, to: cues.count, by: size).map { Array($0..<min($0 + size, cues.count)) }
        #else
        return cues.indices.map { [$0] }
        #endif
    }

    private var isThisEpisode: Bool { player.item?.episode.id == episodeID }
    private var isReadCopy: Bool {
        guard isThisEpisode, let item = player.item else { return false }
        return TranscriptFollow.sameCopy(transcript: url.absoluteString, playing: item.recording.url.absoluteString)
    }
    private var lit: Int? {
        guard isReadCopy,
              let line = TranscriptFollow.line(starts: cues.map { $0.at?.start ?? 0 }, at: Int64(player.elapsed * 1000))
        else { return nil }
        #if os(tvOS)
        return TranscriptFollow.paragraph(of: line)
        #else
        return line
        #endif
    }

    private func press(_ row: [Int]) {
        // On another copy a line does nothing; a Listen Together guest's place is the host's.
        guard !player.isFollowing, !isThisEpisode || isReadCopy, let first = row.first,
              let start = cues[first].at?.start else { return }
        following = true
        let seconds = Double(start) / 1000
        if isReadCopy {
            player.seek(to: seconds)
            player.resume()
        } else {
            Task {
                if let detail = await catalog.episodeDetail(episodeID) { player.play(detail, from: seconds) }
            }
        }
    }

    private func words(_ row: [Int]) -> String { row.map { cues[$0].text }.joined(separator: " ") }

    var body: some View {
        let now = lit
        ScrollViewReader { proxy in
            VStack(spacing: 0) {
                #if os(tvOS)
                if !following, now != nil { back(proxy) }
                #endif
                ScrollView(.vertical) {
                    LazyVStack(alignment: .leading, spacing: Spacing.s1) {
                        ForEach(Array(rows.enumerated()), id: \.offset) { index, row in
                            line(index, row, isLit: index == now).id(index)
                        }
                    }
                    #if os(tvOS)
                    .padding(.horizontal, 90)
                    .padding(.vertical, Spacing.s8)
                    #else
                    .frame(maxWidth: 680, alignment: .leading)
                    .padding(Spacing.s4)
                    .frame(maxWidth: .infinity)
                    #endif
                }
                #if !os(tvOS)
                .onScrollPhaseChange { _, phase in if phase == .interacting { following = false } }
                .safeAreaInset(edge: .bottom) { if !following, now != nil { back(proxy) } }
                #endif
            }
            .onChange(of: now, initial: true) { _, at in
                if following, let at {
                    bring(proxy, at)
                    #if os(tvOS)
                    // The focus goes with the line, so the next press starts from what is on screen.
                    if focused != nil { focused = at }
                    #endif
                }
            }
            #if os(tvOS)
            // Focus moving from one paragraph to another is the person's own scroll.
            .onChange(of: focused) { old, new in if old != nil, let new, new != lit { following = false } }
            #endif
        }
        .background(Color.brandBackground)
    }

    private func back(_ proxy: ScrollViewProxy) -> some View {
        Button("Back to the line") {
            following = true
            if let at = lit {
                bring(proxy, at)
                #if os(tvOS)
                focused = at
                #endif
            }
        }
        .buttonStyle(.bordered)
        .padding(Spacing.s2)
    }

    private func bring(_ proxy: ScrollViewProxy, _ index: Int) {
        withAnimation(reduceMotion ? nil : .easeInOut) { proxy.scrollTo(index, anchor: UnitPoint(x: 0.5, y: 0.42)) }
    }

    /// A tint and a bar in ink: never color alone.
    @ViewBuilder private func line(_ index: Int, _ row: [Int], isLit: Bool) -> some View {
        #if os(tvOS)
        Text(words(row))
            .font(TypeRamp.body)
            .foregroundStyle(focused == index || isLit ? Color.brandText : Color.brandTextMuted)
            .frame(maxWidth: 1400, alignment: .leading)
            .padding(Spacing.s4)
            .background(RoundedRectangle(cornerRadius: Radius.card).fill(focused == index ? Color.brandSurfaceAlt : .clear))
            .overlay(alignment: .leading) { if isLit { Color.brandText.frame(width: 6) } }
            .focusable()
            .focused($focused, equals: index)
            .onTapGesture { press(row) }
            .accessibilityAddTraits(isLit ? [.isButton, .isSelected] : .isButton)
        #else
        Button { press(row) } label: {
            Text(words(row))
                .font(TypeRamp.body)
                .foregroundStyle(Color.brandText)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.vertical, Spacing.s1)
                .padding(.horizontal, Spacing.s2)
                .background(isLit ? Color.brandSurfaceAlt : .clear)
                .overlay(alignment: .leading) { if isLit { Color.brandText.frame(width: 3) } }
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .contextMenu { Button("Copy") { Clipboard.copy(words(row)) } }
        .accessibilityAddTraits(isLit ? .isSelected : [])
        #endif
    }
}

#if !os(tvOS)
private enum Clipboard {
    static func copy(_ text: String) {
        #if os(macOS)
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(text, forType: .string)
        #else
        UIPasteboard.general.string = text
        #endif
    }
}
#endif

#if os(tvOS)
/// Captions under the picture in Now Playing: the line said and the next, only on the copy they were read from.
/// Draws nothing, and reports no times, when there are none.
struct TranscriptCaptions_tvOS: View {
    let url: URL?
    let playing: URL
    let shown: Bool
    @Binding var hasTimes: Bool
    @Environment(AudioPlayer.self) private var player
    @State private var cues: [OwnCue] = []

    var body: some View {
        let lines = visible
        VStack(spacing: Spacing.s1) {
            ForEach(Array(lines.enumerated()), id: \.offset) { index, text in
                Text(text)
                    .font(TypeRamp.body)
                    .foregroundStyle(index == 0 ? Color.brandText : Color.brandTextMuted)
                    .lineLimit(1)
            }
        }
        .frame(maxWidth: .infinity)
        .task(id: url) {
            cues = []
            hasTimes = false
            guard let url, let read = try? await EarCueCache.shared.cues(url), !Task.isCancelled else { return }
            cues = read
            hasTimes = true
        }
    }

    private var visible: [String] {
        guard shown, let url, TranscriptFollow.sameCopy(transcript: url.absoluteString, playing: playing.absoluteString) else { return [] }
        let at = TranscriptFollow.line(starts: cues.map { $0.at?.start ?? 0 }, at: Int64(player.elapsed * 1000))
        return TranscriptFollow.caption(line: at, count: cues.count).map { cues[$0].text }
    }
}
#endif

#if os(tvOS)
/// The ten-foot reader: paragraphs of a few sentences, each a focus stop, so
/// the remote scrolls the text; only the focused paragraph is bright.
private struct TranscriptText: View {
    let text: String

    var body: some View {
        ScrollView(.vertical) {
            LazyVStack(alignment: .leading, spacing: Spacing.s2) {
                ForEach(Array(Transcript.paragraphs(text).enumerated()), id: \.offset) { _, paragraph in
                    TranscriptParagraph_tvOS(text: paragraph)
                }
            }
            .padding(.horizontal, 90)
            .padding(.vertical, Spacing.s8)
        }
    }
}

/// One paragraph of a ten-foot reader (the transcript, a show's About): a focus stop, bright when focused.
struct TranscriptParagraph_tvOS: View {
    let text: String
    @FocusState private var focused: Bool

    var body: some View {
        Text(text)
            .font(TypeRamp.body)
            .foregroundStyle(focused ? Color.brandText : Color.brandTextMuted)
            .frame(maxWidth: 1400, alignment: .leading)
            .padding(Spacing.s4)
            .background(RoundedRectangle(cornerRadius: Radius.card).fill(focused ? Color.brandSurfaceAlt : .clear))
            .focusable()
            .focused($focused)
    }
}

/// Full screen from Detail or Now Playing; Menu (Back) closes it.
struct TranscriptScreen_tvOS: View {
    let title: String
    let url: URL
    let episodeID: String

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s2) {
            VStack(alignment: .leading, spacing: Spacing.s1) {
                Text(title)
                    .font(TypeRamp.sectionHeader)
                    .foregroundStyle(Color.brandText)
                Text(Transcript.label)
                    .font(TypeRamp.caption)
                    .foregroundStyle(Color.brandTextMuted)
            }
            .padding(.horizontal, 90)
            .padding(.top, 60)
            .accessibilityElement(children: .combine)
            TranscriptReader(url: url, episodeID: episodeID)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(Color.brandBackground.ignoresSafeArea())
    }
}
#else
/// Plain, selectable text at the reading size, in a readable measure.
private struct TranscriptText: View {
    let text: String

    var body: some View {
        ScrollView(.vertical) {
            Text(Transcript.lines(text).joined(separator: "\n"))
                .font(TypeRamp.body)
                .foregroundStyle(Color.brandText)
                .lineSpacing(Spacing.s1)
                .textSelection(.enabled)
                .frame(maxWidth: 680, alignment: .leading)
                .padding(Spacing.s4)
                .frame(maxWidth: .infinity)
        }
        .background(Color.brandBackground)
    }
}
#endif

#if os(iOS)
/// A sheet over Detail or the player.
struct TranscriptSheet_iOS: View {
    let url: URL
    let episodeID: String
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            TranscriptReader(url: url, episodeID: episodeID)
                .navigationTitle(Transcript.label)
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Done") { dismiss() }
                    }
                }
        }
    }
}
#endif

#if os(macOS)
/// What a transcript window opens: its own resizable window, so the text can
/// sit beside the main window while the episode plays.
struct TranscriptRef: Codable, Hashable {
    let title: String
    let url: URL
    let episodeID: String

    static let windowID = "transcript"
}

struct TranscriptWindow_macOS: View {
    let ref: TranscriptRef

    var body: some View {
        TranscriptReader(url: ref.url, episodeID: ref.episodeID)
            .frame(minWidth: 360, minHeight: 320)
            .navigationTitle(ref.title)
            .navigationSubtitle(Transcript.label)
    }
}
#endif
