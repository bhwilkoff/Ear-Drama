import AppKit
import SwiftUI
import XCTest

// Radio mode (RADIOS-DESIGN §4.2, R7d) drawn to PNG through ImageRenderer: every radio stacked from its bundled
// sprites (§2.9), lit and unlit, and the stage at phone portrait (stacked), phone landscape and a TV or laptop
// (side), with the chrome shown and faded, so the no-overlap rule can be read on the frame. The chrome here is a
// stand-in of the same shape (top strip, title, scrubber, transport, the five-slot row); the real controls need the
// player, and are framed on a device. Skipped unless GRAMMAR_RENDER_DIR is set.

nonisolated final class RadioModeRenderTests: XCTestCase {
    @MainActor func testRadioModeFrames() throws {
        guard let path = ProcessInfo.processInfo.environment["GRAMMAR_RENDER_DIR"], !path.isEmpty else {
            throw XCTSkip("GRAMMAR_RENDER_DIR is not set")
        }
        let out = URL(fileURLWithPath: path, isDirectory: true).appending(path: "radio-mode")
        try FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
        let repo = URL(filePath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
            .deletingLastPathComponent().deletingLastPathComponent()
        let data = try XCTUnwrap(RadioData.parse(Data(contentsOf: repo.appending(path: "design-radios.json"))))
        RadioTiles.root = repo.appending(path: "art/radios")
        RadioSprites.root = repo.appending(path: "apple/Resources/RadioArt")
        RadioSprites.render = RadioRender.parse(try Data(contentsOf: repo.appending(path: "art/radios/render/index.json")))

        var state = RadioSpec.State()
        state.position = 751
        state.duration = 1795
        state.ahead = 30
        state.volume = 0.6
        state.level = true
        state.caps = .init(volumeSettable: false, levelAvailable: true)
        state.stations = ["Tonight in 1941", "Mystery", "Comedy", "Drama", "Western", "Science fiction", "Adventure", "Music"]
        state.clock = (21, 7)

        func write(_ view: some View, _ name: String) throws {
            let renderer = ImageRenderer(content: view)
            renderer.scale = 2
            let image = try XCTUnwrap(renderer.nsImage, name)
            let tiff = try XCTUnwrap(image.tiffRepresentation)
            let png = try XCTUnwrap(NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:]))
            try png.write(to: out.appending(path: "\(name).png"))
        }

        // Each set stacked, lit (playing, the lamp warmed) and unlit (paused).
        for id in data.set {
            XCTAssertNotNil(RadioSprites.layout(id), "\(id) has no bundled sprites")
            for (name, phase) in [("lit", RadioSpec.Phase.playing), ("unlit", .paused)] {
                var s = state
                s.phase = phase
                let spec = try XCTUnwrap(RadioSpec.radioSpec(data, radio: id, state: s))
                let radio = try XCTUnwrap(data.radios[id])
                let art = RadioArt(data: data, radioID: id, spec: spec)
                    .frame(width: 600, height: 600 / radio.aspect)
                    .padding(24)
                    .background(Color.radioSurround)
                    .environment(\.colorScheme, .dark)
                try write(art, "set-\(id)-\(name)")
            }
        }

        // The stage: phone portrait, phone landscape, a laptop, chrome shown and faded.
        var s = state
        s.phase = .playing
        for (id, size, label) in [("cathedral", CGSize(width: 390, height: 844), "phone-portrait"),
                                  ("clock", CGSize(width: 844, height: 390), "phone-landscape"),
                                  ("tombstone", CGSize(width: 1280, height: 800), "laptop"),
                                  ("console", CGSize(width: 820, height: 1180), "tablet-portrait")] {
            let spec = try XCTUnwrap(RadioSpec.radioSpec(data, radio: id, state: s))
            let radio = try XCTUnwrap(data.radios[id])
            let stack = NSHostingView(rootView: StandInPanel().frame(width: size.width)).fittingSize.height
            for shown in [true, false] {
                let stage = RadioModeStage(chromeShown: shown, hints: (CGFloat(radio.aspect), 52, stack)) { box in
                    RadioArt(data: data, radioID: id, spec: spec)
                        .frame(width: box.width, height: box.height)
                        .preference(key: RadioAspectKey.self, value: CGFloat(radio.aspect))
                } top: {
                    HStack {
                        Image(systemName: "chevron.down").frame(width: 44, height: 44)
                        Spacer()
                        Image(systemName: "radio.fill").frame(width: 44, height: 44)
                    }
                    .font(.title3)
                    .foregroundStyle(Color.radioInk)
                    .padding(.horizontal, Spacing.s4)
                } panel: {
                    StandInPanel()
                }
                .frame(width: size.width, height: size.height)
                .transaction { $0.animation = nil }
                try write(stage, "stage-\(label)-\(id)-\(shown ? "shown" : "faded")")
            }
        }
    }
}

/// The chrome's shape without the player: title and event line, scrubber and times, transport, five equal slots.
private struct StandInPanel: View {
    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s3) {
            Text(verbatim: "The Hitchhiker").font(TypeRamp.bodyStrong).foregroundStyle(Color.radioInk)
            Text(verbatim: "Suspense \u{00B7} September 2, 1942 \u{00B7} CBS").font(TypeRamp.caption).foregroundStyle(Color.radioInkMuted)
            Slider(value: .constant(0.42)).tint(Color.radioInk)
            HStack { Text(verbatim: "12:31"); Spacer(); Text(verbatim: "-17:24") }
                .font(TypeRamp.caption.monospacedDigit()).foregroundStyle(Color.radioInkMuted)
            HStack(spacing: Spacing.s8) {
                Image(systemName: "gobackward.15")
                Image(systemName: "pause.circle.fill").font(.largeTitle)
                Image(systemName: "goforward.30")
            }
            .font(.title)
            .frame(maxWidth: .infinity)
            HStack(spacing: 0) {
                RadioOptionSlot { Text(verbatim: "1\u{00D7}") }
                RadioOptionSlot { Image(systemName: "moon.zzz") }
                RadioOptionSlot { Image(systemName: "waveform") }
                RadioOptionSlot { Image(systemName: "shareplay") }
                RadioOptionSlot { Image(systemName: "airplayaudio") }
            }
            .font(TypeRamp.body)
        }
        .foregroundStyle(Color.radioInk)
        .padding(.horizontal, Spacing.s4)
        .padding(.vertical, Spacing.s3)
    }
}
