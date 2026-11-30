import AppKit
import SwiftUI
import XCTest

// The period radios (Decision 093) drawn to PNG through ImageRenderer, each radio playing, light and dark, so a person
// can lay them beside the web's frames (build/qa/radios-r3b/). Skipped unless GRAMMAR_RENDER_DIR is set
// (xcodebuild: TEST_RUNNER_GRAMMAR_RENDER_DIR=<dir>).

nonisolated final class RadioRenderTests: XCTestCase {
    @MainActor func testRadioSheet() throws {
        guard let path = ProcessInfo.processInfo.environment["GRAMMAR_RENDER_DIR"], !path.isEmpty else {
            throw XCTSkip("GRAMMAR_RENDER_DIR is not set")
        }
        let out = URL(fileURLWithPath: path, isDirectory: true)
        try FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
        let repo = URL(filePath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
            .deletingLastPathComponent().deletingLastPathComponent()
        let data = try XCTUnwrap(RadioData.parse(Data(contentsOf: repo.appending(path: "design-radios.json"))))
        RadioTiles.root = repo.appending(path: "art/radios")
        RadioModeRenderTests.registerDialFonts(repo)

        var state = RadioSpec.State()
        state.phase = .playing
        state.position = 751
        state.duration = 1795
        state.ahead = 30
        state.volume = 0.6
        state.caps = .init(volumeSettable: false, levelAvailable: true)
        state.level = true
        state.stations = ["Tonight in 1941", "Mystery", "Comedy", "Drama", "Western", "Science fiction", "Adventure", "Music"]
        state.clock = (21, 7)
        for id in data.set {
            for dark in [false, true] {
                for (name, phase) in [("playing", RadioSpec.Phase.playing), ("paused", .paused)] {
                    var s = state
                    s.phase = phase
                    let spec = try XCTUnwrap(RadioSpec.radioSpec(data, radio: id, state: s))
                    let radio = try XCTUnwrap(data.radios[id])
                    let width = 345.0
                    let view = RadioArt(data: data, radioID: id, spec: spec)
                        .frame(width: width, height: width / radio.aspect)
                        .padding(15)
                        .background(dark ? Color.black : Color.white)
                        .environment(\.colorScheme, dark ? .dark : .light)
                    let renderer = ImageRenderer(content: view)
                    renderer.scale = 2
                    let image = try XCTUnwrap(renderer.nsImage)
                    let tiff = try XCTUnwrap(image.tiffRepresentation)
                    let png = try XCTUnwrap(NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:]))
                    try png.write(to: out.appending(path: "radio-\(id)-\(dark ? "dark" : "light")-\(name).png"))
                }
            }
        }
        // Increase Contrast (§7.2) drawn straight through the painter, since the environment's contrast cannot be set
        // here: the scale's ink is black, or white on a dark face (the battery set's phenolic, the transistor's ring).
        for id in data.set {
            let spec = try XCTUnwrap(RadioSpec.radioSpec(data, radio: id, state: state))
            let radio = try XCTUnwrap(data.radios[id])
            let width = 345.0
            let view = Canvas { ctx, size in
                var c = ctx
                c.scaleBy(x: size.width / radio.viewBox[0], y: size.height / radio.viewBox[1])
                let painter = RadioPainter(data: data, radio: radio, look: RadioLook(dark: false, plain: true))
                for l in radio.layers { painter.layer(c, l) }
                if let sc = radio.scale { painter.scale(c, sc, marks: spec.scale.marks, needle: spec.needle) }
                for ctl in radio.controls {
                    painter.control(c, ctl, deg: spec.controls[ctl.id]?.deg ?? 0, down: spec.buttons[ctl.id]?.down ?? false,
                                    eye: spec.eye, hands: spec.clockHands)
                }
            }
            .frame(width: width, height: width / radio.aspect)
            .padding(15)
            .background(Color.white)
            let renderer = ImageRenderer(content: view)
            renderer.scale = 2
            let image = try XCTUnwrap(renderer.nsImage)
            let tiff = try XCTUnwrap(image.tiffRepresentation)
            let png = try XCTUnwrap(NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:]))
            try png.write(to: out.appending(path: "radio-\(id)-contrast-playing.png"))
        }
    }
}
