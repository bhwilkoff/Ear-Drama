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
        Self.registerDialFonts(repo)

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

        // The Stations band (§2.6): dial names set into the scale, on the console's slide rule, a round dial and a 1950s set.
        for id in ["console", "tabletop", "transistor", "cathedral"] {
            var s = state
            s.phase = .playing
            s.band = "stations"
            s.live = true
            s.station = 0
            let spec = try XCTUnwrap(RadioSpec.radioSpec(data, radio: id, state: s))
            let radio = try XCTUnwrap(data.radios[id])
            let art = RadioArt(data: data, radioID: id, spec: spec)
                .frame(width: 358, height: 358 / radio.aspect)
                .padding(16)
                .background(Color.radioSurround)
                .environment(\.colorScheme, .dark)
            try write(art, "set-\(id)-stations-phone")
        }

        // A TV (§4.2 rule 4, amended 2026-11-29): the compact chrome, the title line over one row of transport and
        // options, so the set keeps the screen; shown and faded, as tvOS lays it out (90 and 60 pt margins).
        for id in ["console", "cathedral"] {
            let spec = try XCTUnwrap(RadioSpec.radioSpec(data, radio: id, state: { var t = state; t.phase = .playing; return t }()))
            let radio = try XCTUnwrap(data.radios[id])
            let stack = NSHostingView(rootView: StandInTVPanel().frame(width: 1740)).fittingSize.height
            for shown in [true, false] {
                let stage = RadioModeStage(chromeShown: shown, bandAllowed: false, hints: (CGFloat(radio.aspect), 0, stack)) { box in
                    RadioArt(data: data, radioID: id, spec: spec)
                        .frame(width: box.width, height: box.height)
                        .preference(key: RadioAspectKey.self, value: CGFloat(radio.aspect))
                } top: {
                    EmptyView()
                } panel: {
                    StandInTVPanel()
                }
                .padding(.horizontal, 90)
                .padding(.vertical, 60)
                .frame(width: 1920, height: 1080)
                .background(Color.radioSurround)
                .transaction { $0.animation = nil }
                try write(stage, "stage-tv-\(id)-\(shown ? "shown" : "faded")")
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

extension RadioModeRenderTests {
    /// The dial's faces (§2.6), registered as the app's Info.plist registers them; this bundle has no plist of its own.
    static func registerDialFonts(_ repo: URL) {
        for f in ["LeagueGothicDial.ttf", "JostDial.ttf"] {
            CTFontManagerRegisterFontsForURL(repo.appending(path: "apple/Resources/Fonts/\(f)") as CFURL, .process, nil)
        }
    }

    /// A screen sprite never darkens what is behind it (§2.9). The owner's tabletop frame from 1.2.6 showed the glow's
    /// black box past the body: the stack is a compositing group, and a screen blend over its transparent backdrop
    /// painted the opaque sprite as it is. The tabletop and the cathedral are drawn lit on the surround, and every point
    /// inside a screen sprite's box but off every other sprite must be at least the surround. Control: with screen
    /// sprites decoded as they are (`RadioSprites.unscreen = false`), the same check must fail.
    @MainActor func testScreenSpritesNeverDarkenTheSurround() throws {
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
        defer { RadioSprites.unscreen = true; RadioSprites.clearCache() }

        var state = RadioSpec.State()
        state.phase = .playing
        state.position = 751
        state.duration = 1795
        state.ahead = 30
        state.volume = 0.6
        state.caps = .init(volumeSettable: false, levelAvailable: true)
        let width = 600.0, pad = 24.0, scale = 2.0

        for id in ["tabletop", "cathedral"] {
            let radio = try XCTUnwrap(data.radios[id])
            let layout = try XCTUnwrap(RadioSprites.layout(id))
            let spec = try XCTUnwrap(RadioSpec.radioSpec(data, radio: id, state: state))
            var counts: [Int] = []
            for unscreen in [true, false] {
                RadioSprites.unscreen = unscreen
                RadioSprites.clearCache()
                let art = RadioArt(data: data, radioID: id, spec: spec)
                    .frame(width: width, height: width / radio.aspect)
                    .padding(pad)
                    .background(Color.radioSurround)
                    .environment(\.colorScheme, .dark)
                let renderer = ImageRenderer(content: art)
                renderer.scale = scale
                let img = try XCTUnwrap(renderer.cgImage)
                let rep = NSBitmapImageRep(cgImage: img)
                try XCTUnwrap(rep.representation(using: .png, properties: [:]))
                    .write(to: out.appending(path: "screen-check-\(id)-\(unscreen ? "fixed" : "control").png"))
                let bad = Self.darkened(rep, layout: layout, radio: radio, id: id, unit: width / radio.viewBox[0], pad: pad, scale: scale)
                counts.append(bad.count)
                if unscreen { XCTAssert(bad.isEmpty, "\(id): \(bad.count) points off the body darker than the surround, e.g. \(bad.prefix(3))") }
            }
            // The tabletop's glow reaches past its rounded end (the owner's frame); the cathedral's stays on the body.
            if id == "tabletop" { XCTAssertGreaterThan(counts[1], 0, "\(id) control: opaque screen sprites were not seen darkening the surround") }
            print("[RadioModeRenderTests] \(id) screen check: \(counts[0]) darkened, control \(counts[1])")
        }
    }

    /// Points inside the screen sprites' boxes, off every other sprite, where the frame is darker than the surround.
    @MainActor static func darkened(_ rep: NSBitmapImageRep, layout: RadioRender.Layout, radio: RadioData.Radio, id: String,
                                    unit: Double, pad: Double, scale: Double) -> [String] {
        func rgb(_ x: Int, _ y: Int) -> [Int] {
            guard let c = rep.colorAt(x: x, y: y)?.usingColorSpace(.sRGB) else { return [0, 0, 0] }
            return [c.redComponent, c.greenComponent, c.blueComponent].map { Int(($0 * 255).rounded()) }
        }
        let base = rgb(4, 4)
        let others: [(RadioRender.Layer, CGImage, [UInt8])] = layout.layers.filter { $0.blend != "screen" && $0.id != "glow" }.compactMap { l in
            guard let im = RadioSprites.image(id, l.file, pixels: 512) else { return nil }
            var px = [UInt8](repeating: 0, count: im.width * im.height * 4)
            guard let ctx = CGContext(data: &px, width: im.width, height: im.height, bitsPerComponent: 8, bytesPerRow: im.width * 4,
                                      space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
            ctx.draw(im, in: CGRect(x: 0, y: 0, width: im.width, height: im.height))
            return (l, im, px)
        }
        // covered where another sprite has alpha within 3 of its pixels, so an antialiased edge counts as covered
        func covered(_ u: Double, _ v: Double) -> Bool {
            others.contains { l, im, px in
                let fx = (u - l.box[0]) / l.box[2], fy = (v - l.box[1]) / l.box[3]
                guard fx > -0.02, fy > -0.02, fx < 1.02, fy < 1.02 else { return false }
                for dx in -3...3 { for dy in -3...3 {
                    let x = Int(fx * Double(im.width)) + dx, y = Int(fy * Double(im.height)) + dy
                    if x >= 0, x < im.width, y >= 0, y < im.height, px[(y * im.width + x) * 4 + 3] > 0 { return true }
                } }
                return false
            }
        }
        var bad: [String] = []
        for l in layout.layers where l.blend == "screen" || l.id == "glow" {
            for v in stride(from: l.box[1], to: l.box[1] + l.box[3], by: 6) {
                for u in stride(from: l.box[0], to: l.box[0] + l.box[2], by: 6) where !covered(u, v) {
                    let x = Int((pad + u * unit) * scale), y = Int((pad + v * unit) * scale)
                    guard x >= 0, x < rep.pixelsWide, y >= 0, y < rep.pixelsHigh else { continue }
                    let c = rgb(x, y)
                    if zip(c, base).contains(where: { $0 + 2 < $1 }) { bad.append("(\(Int(u)),\(Int(v))) \(c) under \(base)") }
                }
            }
        }
        return bad
    }
}

/// The TV's compact chrome without the player (§4.2 rule 4): the title line, then one row of transport and options,
/// at tvOS's sizes (88 pt buttons).
private struct StandInTVPanel: View {
    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s3) {
            HStack(alignment: .firstTextBaseline, spacing: Spacing.s4) {
                Text(verbatim: "The Hitchhiker").font(.system(size: 38, weight: .semibold)).lineLimit(1)
                Text(verbatim: "Suspense \u{00B7} September 2, 1942 \u{00B7} CBS").font(.system(size: 29)).foregroundStyle(Color.radioInkMuted).lineLimit(1)
            }
            HStack(spacing: Spacing.s4) {
                ForEach(["gobackward.15", "pause.fill", "goforward.30"], id: \.self) { s in
                    Image(systemName: s).font(.system(size: 34)).frame(width: 88, height: 88).background(Circle().fill(Color.white.opacity(0.12)))
                }
                Spacer(minLength: Spacing.s6)
                ForEach(["gauge.with.dots.needle.50percent", "moon.zzz", "waveform", "radio", "shareplay", "airplayaudio"], id: \.self) { s in
                    Image(systemName: s).font(.system(size: 30)).frame(width: 88, height: 88)
                }
            }
        }
        .foregroundStyle(Color.radioInk)
        .padding(.top, Spacing.s3)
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
