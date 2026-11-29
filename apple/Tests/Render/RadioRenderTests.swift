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
    }
}
