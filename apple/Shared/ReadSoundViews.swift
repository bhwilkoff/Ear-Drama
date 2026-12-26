#if os(iOS) || os(macOS)
import SwiftUI

// The Sound seat on a reader's device (PLAYS-DESIGN §12.2): the scene's pads, Stop, Add a Sound, and Done. A press
// only names a pack sound to the room; the shared screen is what plays.

struct RoomSoundPads: View {
    @Bindable var room: RoomReaderModel
    let snap: ReadSnapshot
    let screen: Bool
    @State private var pack = SoundPackStore()
    @State private var added: [Int: [String]] = [:]
    @State private var adding = false

    private var scene: Range<Int> { ReadSound.scene(room.script, cursor: snap.cursor) }
    private var pads: [String] {
        let production = snap.productionID.flatMap { room.store.findShared($0) }
        return ReadCore.scenePads(ReadSound.placed(room.script, production, scene: scene), added: added[scene.lowerBound] ?? [])
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s2) {
            switch pack.state {
            case .ready: board
            case .loading:
                ProgressView("Loading sounds").font(TypeRamp.caption)
                done
            case .offline, .unreachable, .absent:
                Label(pack.state == .offline ? ReadCore.refusal("offline") : "Sounds are not available.", systemImage: "exclamationmark.triangle")
                    .font(TypeRamp.caption).foregroundStyle(Color.semanticError)
                HStack(spacing: Spacing.s3) {
                    if pack.state != .absent { Button("Try Again") { Task { await pack.load() } } }
                    done
                }
            }
        }
        .buttonStyle(.bordered)
        .task { await pack.load() }
        // The screen fetches the scene's pads from what the room holds.
        .task(id: pads) { if pads != (snap.pads ?? []) { room.send(["type": "pads", "cues": pads]) } }
        .sheet(isPresented: $adding) { RoomSoundSearch(pack: pack, taken: pads) { added[scene.lowerBound, default: []].append($0) } }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Sound")
    }

    @ViewBuilder private var board: some View {
        if !screen { Text("Add a screen to hear them.").font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted) }
        if !pads.isEmpty {
            ScrollView {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 104), spacing: Spacing.s2)], spacing: Spacing.s2) {
                    ForEach(Array(pads.enumerated()), id: \.element) { i, id in pad(i, id) }
                }
            }
            .frame(maxHeight: 220)
            .fixedSize(horizontal: false, vertical: true)
        }
        HStack(spacing: Spacing.s3) {
            Button("Stop") { room.send(["type": "pad", "cue": NSNull()]) }.disabled(!screen)
            Button("Add a Sound") { adding = true }.disabled(pads.count >= ReadCore.maxPads)
            Spacer(minLength: 0)
            done
        }
    }

    private var done: some View {
        Button("Done") { room.send(["type": "sound", "take": false]) }
    }

    /// Keys 1 to 9 and 0 press the first ten.
    private func pad(_ i: Int, _ id: String) -> some View {
        Button { room.send(["type": "pad", "cue": id]) } label: {
            Text(verbatim: pack.cue(id)?.title ?? id).font(TypeRamp.bodyStrong).multilineTextAlignment(.center)
                .frame(maxWidth: .infinity, minHeight: 52)
        }
        .keyboardShortcut(i < 10 ? KeyboardShortcut(KeyEquivalent(Character(String((i + 1) % 10))), modifiers: []) : nil)
        .disabled(!screen || !(snap.pads ?? []).contains(id))
    }
}

struct RoomSoundSearch: View {
    let pack: SoundPackStore
    let taken: [String]
    let add: (String) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var query = ""

    var body: some View {
        NavigationStack {
            let found = SoundBoard.search(pack.cues, query).filter { !taken.contains($0.id) }
            List(found) { cue in
                Button { add(cue.id); dismiss() } label: { Text(verbatim: cue.title).font(TypeRamp.body) }
            }
            .overlay { if found.isEmpty { Text("No sound by that name.").font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted) } }
            .searchable(text: $query, prompt: "Search sounds")
            .navigationTitle("Add a Sound")
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
        }
        #if os(macOS)
        .frame(width: 360, height: 420)
        #endif
    }
}
#endif
