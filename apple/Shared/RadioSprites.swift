import ImageIO
import SwiftUI

// The rendered radios stacked (RADIOS-DESIGN §2.9, Decision 094; R7d): the release's WebP sprites, bundled at 2160 px
// and decoded by ImageIO at the size the set is drawn, laid in the index's order in the radio's own units. Knob
// sprites turn about their controls, the lit dial and the glow follow the lamp, the scale and needle are printed
// after the dial's lit ground, and only what moves is drawn over the body: the clock's hands, the eye's green, a
// pressed button's shade (§2.9 "What does not move is in body").

/// Decoded sprites, one image per file per pixel width, decoded once.
@MainActor enum RadioSprites {
    static var root: URL? = Bundle.main.resourceURL?.appendingPathComponent("RadioArt")
    static var render: RadioRender? = RadioRender.bundled
    static let width = 2160
    private static var cache: [String: CGImage] = [:]
    /// Screen sprites carry their light as alpha (see `unscreened`). Off only in the frame test's negative control.
    static var unscreen = true

    /// A layout whose every file is in the bundle; nil sends the radio down the drawn path.
    static func layout(_ radio: String) -> RadioRender.Layout? {
        guard let lay = render?.radios[radio], let root else { return nil }
        let fm = FileManager.default
        for l in lay.layers where !fm.fileExists(atPath: root.appendingPathComponent("\(radio)/\(width)/\(l.file).webp").path) {
            return nil
        }
        return lay
    }

    /// The sprite decoded at `pixels` wide (a power-of-two step down from the bundled size, so a resize does not
    /// decode again for every point), or the full size when that is larger.
    static func image(_ radio: String, _ file: String, pixels: CGFloat, screen: Bool = false) -> CGImage? {
        guard let url = root?.appendingPathComponent("\(radio)/\(width)/\(file).webp") else { return nil }
        let bucket = Int(max(64, pixels).rounded(.up))
        let step = 1 << Int(ceil(log2(Double(bucket))))
        let lit = screen && unscreen
        let key = "\(radio)/\(file)@\(step)\(lit ? "+a" : "")"
        if let hit = cache[key] { return hit }
        guard let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
        let opts: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceThumbnailMaxPixelSize: step,
        ]
        guard let decoded = CGImageSourceCreateThumbnailAtIndex(src, 0, opts as CFDictionary) else { return nil }
        let img = lit ? unscreened(decoded) ?? decoded : decoded
        cache[key] = img
        return img
    }

    static func clearCache() { cache.removeAll() }

    /// A screen sprite (§2.9: the glass and the glow) is rendered opaque on black, black meaning "no light". The stack
    /// is a compositing group, and inside it a screen blend over a transparent backdrop paints the source as it is, so
    /// the sprite's black box covered the surround past the body's edge (the owner's tabletop frame, 1.2.6). Carrying
    /// the light as alpha (alpha = the brightest channel, the premultiplied color unchanged) is exactly screen over an
    /// opaque backdrop and adds only light over a transparent one.
    nonisolated static func unscreened(_ img: CGImage) -> CGImage? {
        let w = img.width, h = img.height
        guard let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                                  space: CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB(),
                                  bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue),
              let base = ctx.data else { return nil }
        ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
        let px = base.bindMemory(to: UInt8.self, capacity: w * h * 4)
        for i in stride(from: 0, to: w * h * 4, by: 4) {
            px[i + 3] = max(px[i], px[i + 1], px[i + 2])
        }
        return ctx.makeImage()
    }
}

/// One radio's sprites for one spec, in the radio's own units scaled to the view's width.
struct RadioSpriteStack: View {
    let data: RadioData
    let radioID: String
    let layout: RadioRender.Layout
    let spec: RadioSpec.Out
    var overrides: [String: Double] = [:]
    var needle: Double?
    var lifted: String?
    @Environment(\.colorScheme) private var scheme
    @Environment(\.colorSchemeContrast) private var contrast
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.displayScale) private var displayScale

    var body: some View {
        GeometryReader { geo in
            let k = geo.size.width / layout.view[0]
            let look = RadioLook(dark: scheme == .dark, plain: contrast == .increased)
            // §7.3: in the dark every layer but the lamp's light is dimmed as the room is.
            let dim = look.dark && !look.plain ? 0.82 : 1.0
            let fade = RadioSpec.motionSeconds(ms: spec.lamp.fadeMs, reduceMotion: reduceMotion).map { Animation.easeOut(duration: $0) }
            let controls = data.radios[radioID]?.controls ?? []
            let sprited = Set(layout.layers.compactMap { $0.role == "knob" ? $0.control : nil })
            ZStack(alignment: .topLeading) {
                ForEach(layout.layers, id: \.id) { l in
                    if l.id == "dial-lit" {
                        if !layout.lampless {
                            sprite(l, k: k)
                                .opacity(spec.lamp.level)
                                .animation(fade, value: spec.lamp.level)
                                .offset(x: l.box[0] * k, y: l.box[1] * k)
                        }
                        // §2.6 rule 5: ground, scale, needle, then the glass and escutcheon over them.
                        scale(look: look, size: geo.size)
                    } else if l.id == "glow" {
                        let gain = look.dark ? data.numbers.darkGlow : 1
                        sprite(l, k: k)
                            .opacity(min(1, spec.lamp.level * gain))
                            .animation(fade, value: spec.lamp.level)
                            .offset(x: l.box[0] * k, y: l.box[1] * k)
                            .blendMode(.screen)
                    } else if l.role == "knob", let c = controls.first(where: { $0.id == l.control }) {
                        sprite(l, k: k)
                            .colorMultiply(Color(white: dim))
                            .overlay {
                                if lifted == c.id { Circle().fill(Color.white.opacity(0.22)).blendMode(.screen) }
                            }
                            .rotationEffect(.degrees(overrides[c.id] ?? spec.controls[c.id]?.deg ?? 0),
                                            anchor: UnitPoint(x: (c.at[0] - l.box[0]) / l.box[2], y: (c.at[1] - l.box[1]) / l.box[3]))
                            .offset(x: l.box[0] * k, y: l.box[1] * k)
                    } else {
                        sprite(l, k: k)
                            .colorMultiply(Color(white: l.blend == "screen" ? 1 : dim))
                            .offset(x: l.box[0] * k, y: l.box[1] * k)
                            .blendMode(l.blend == "screen" ? .screen : .normal)
                    }
                }
                // Only what moves is drawn over the body: the eye's green, the clock's hands, a pressed button.
                ForEach(controls.filter { !sprited.contains($0.id) }, id: \.id) { ctl in
                    RadioControlCanvas(data: data, radioID: radioID, controlID: ctl.id, look: look,
                                       deg: overrides[ctl.id] ?? spec.controls[ctl.id]?.deg ?? 0,
                                       down: spec.buttons[ctl.id]?.down ?? false,
                                       eye: ctl.kind == "eye" ? spec.eye : nil, hands: ctl.kind == "clock" ? spec.clockHands : nil,
                                       lifted: lifted == ctl.id, onBody: true).equatable()
                        .frame(width: geo.size.width, height: geo.size.height)
                }
            }
            .frame(width: geo.size.width, height: geo.size.height, alignment: .topLeading)
        }
        .aspectRatio(layout.view[0] / layout.view[1], contentMode: .fit)
        .compositingGroup()
        .accessibilityIgnoresInvertColors()
    }

    @ViewBuilder private func sprite(_ l: RadioRender.Layer, k: CGFloat) -> some View {
        let w = l.box[2] * k, h = l.box[3] * k
        if let img = RadioSprites.image(radioID, l.file, pixels: w * displayScale, screen: l.blend == "screen" || l.id == "glow") {
            Image(decorative: img, scale: 1)
                .resizable()
                .interpolation(.high)
                .frame(width: w, height: h)
        } else {
            Color.clear.frame(width: w, height: h)
        }
    }

    /// The printed scale over the dial's ground (§2.6 rules 4 and 6): dark ink multiplied into the rendered ground like
    /// aged print; light ink on a dark face (the battery set, the transistor) laid on as it is; never multiplied under
    /// Increase Contrast.
    @ViewBuilder private func scale(look: RadioLook, size: CGSize) -> some View {
        if let sc = data.radios[radioID]?.scale {
            let sum: (String) -> Double = { m in
                let c = RadioPainter.rgba(data.materials[m]?.base ?? "#000000")
                return c.0 + c.1 + c.2
            }
            let multiply = !look.plain && sum(sc.ink) < sum(sc.face)
            RadioScaleCanvas(data: data, radioID: radioID, look: look, marks: spec.scale.marks, needle: needle ?? spec.needle).equatable()
                .frame(width: size.width, height: size.height)
                .blendMode(multiply ? .multiply : .normal)
                .blur(radius: look.plain ? 0 : 0.2)
        }
    }
}
