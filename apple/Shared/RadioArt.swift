import ImageIO
import SwiftUI

// The period radios drawn (Decision 093, RADIOS-DESIGN §2, §7) in SwiftUI `Canvas`, from design-radios.json, the
// way js/radio.js draws them as SVG: each layer's gradient, textures, sheens, wear, bevel and the dim of a dark room,
// in the radio's own units. The body is drawn by canvases that depend only on the radio, the color scheme and the
// contrast setting, so it is not redrawn as the player moves; the lamp, the scale and each control redraw on change
// only (§7.4). Nothing here touches audio.

/// The bitmaps the materials tile (§2.7), shipped in the bundle's `radios` folder, decoded once into RGB.
@MainActor enum RadioTiles {
    static var root: URL? = Bundle.main.resourceURL?.appendingPathComponent("radios")
    private static var cache: [String: Image] = [:]

    static func image(_ name: String) -> Image? {
        if let hit = cache[name] { return hit }
        guard let url = root?.appendingPathComponent("\(name).png"),
              let src = CGImageSourceCreateWithURL(url as CFURL, nil),
              let read = CGImageSourceCreateImageAtIndex(src, 0, nil) else { return nil }
        // The tiles are untagged gray; a browser reads their values as sRGB, so they are tagged gamma 2.2 here
        // (read as linear they draw a lighter, weaker grain), then redrawn as RGB: a gray image tiled under a blend
        // draws wrong on some GPUs.
        let gray = read.copy(colorSpace: CGColorSpace(name: CGColorSpace.genericGrayGamma2_2)!) ?? read
        let w = gray.width, h = gray.height
        guard let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
                                  space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                  bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
        ctx.draw(gray, in: CGRect(x: 0, y: 0, width: w, height: h))
        guard let rgb = ctx.makeImage() else { return nil }
        let image = Image(decorative: rgb, scale: 1).interpolation(.high).antialiased(true)
        cache[name] = image
        return image
    }
}

/// How a radio is lit: the dim of a dark room (§7.3) and the plain form of Increase Contrast (§7.2).
nonisolated struct RadioLook: Equatable, Sendable {
    var dark = false
    var plain = false
}

/// Paints layers of one radio into a context already scaled to its units.
@MainActor struct RadioPainter {
    let data: RadioData
    let radio: RadioData.Radio
    let look: RadioLook
    /// Every surface layer by id, for `clip`, `spill` and `halo.clip` (§2.4).
    let shapes: [String: RadioData.Layer]
    let controls: [String: RadioData.Control]

    init(data: RadioData, radio: RadioData.Radio, look: RadioLook) {
        self.data = data
        self.radio = radio
        self.look = look
        var shapes: [String: RadioData.Layer] = [:]
        for l in radio.layers where !["shadow", "group", "glass", "fretwork", "lamp", "scale", "part"].contains(l.kind) { shapes[l.id] = l }
        self.shapes = shapes
        self.controls = Dictionary(radio.controls.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
    }

    // MARK: Colors

    static func rgba(_ hex: String) -> (Double, Double, Double, Double) {
        let s = hex.hasPrefix("#") ? String(hex.dropFirst()) : hex
        func byte(_ i: Int) -> Double {
            guard s.count >= i + 2 else { return 0 }
            let a = s.index(s.startIndex, offsetBy: i)
            return Double(Int(s[a..<s.index(a, offsetBy: 2)], radix: 16) ?? 0) / 255
        }
        return (byte(0), byte(2), byte(4), s.count >= 8 ? byte(6) : 1)
    }

    static func color(_ hex: String, aging: (String, Double)? = nil, alpha: Double? = nil) -> Color {
        var (r, g, b, a) = rgba(hex)
        if let (tint, amount) = aging, amount > 0 {
            let t = rgba(tint)
            r += (t.0 - r) * amount; g += (t.1 - g) * amount; b += (t.2 - b) * amount
        }
        return Color(.sRGB, red: r, green: g, blue: b, opacity: alpha ?? a)
    }

    private func aging(_ m: RadioData.Material) -> (String, Double)? { m.agingTint.map { ($0, m.agingAmount) } }

    private func gradient(_ stops: [(Double, String)], aging: (String, Double)? = nil) -> Gradient {
        Gradient(stops: stops.map { .init(color: Self.color($0.1, aging: aging), location: $0.0) })
    }

    // MARK: Geometry

    func path(_ l: RadioData.Layer) -> Path {
        if let d = l.d { return RadioShapes.path(d) }
        if l.isEllipse, let cx = l.cx, let rx = l.rx {
            return Path(ellipseIn: CGRect(x: cx - rx, y: l.cy - l.ry, width: 2 * rx, height: 2 * l.ry))
        }
        let rect = CGRect(x: l.x, y: l.y, width: l.w, height: l.h)
        if let rx = l.rx, rx > 0 { return Path(roundedRect: rect, cornerSize: CGSize(width: rx, height: rx), style: .circular) }
        return Path(rect)
    }

    private func style(_ l: RadioData.Layer) -> FillStyle { FillStyle(eoFill: l.kind == "fretwork") }

    /// The web's `bbox`: control points counted for a path, as js/radio.js measures it.
    func numberBox(_ l: RadioData.Layer) -> CGRect {
        if let cx = l.cx, let rx = l.rx { return CGRect(x: cx - rx, y: l.cy - l.ry, width: 2 * rx, height: 2 * l.ry) }
        if let d = l.d { let b = RadioPathGrammar.numberBox(d); return CGRect(x: b.x, y: b.y, width: b.w, height: b.h) }
        return CGRect(x: l.x, y: l.y, width: l.w, height: l.h)
    }

    /// A gradient in the layer's own box (SVG's objectBoundingBox): stretched with the box, padded past it.
    private func fillInBox(_ ctx: GraphicsContext, _ p: Path, _ fs: FillStyle, box: CGRect, opacity: Double = 1,
                           _ shading: GraphicsContext.Shading) {
        guard box.width > 0, box.height > 0 else { return }
        var c = ctx
        c.clip(to: p, style: fs)
        c.opacity *= opacity
        c.translateBy(x: box.minX, y: box.minY)
        c.scaleBy(x: box.width, y: box.height)
        c.fill(Path(CGRect(x: -2, y: -2, width: 5, height: 5)), with: shading)
    }

    private func linear(_ angle: Double, _ stops: [(Double, String)], aging: (String, Double)? = nil) -> GraphicsContext.Shading {
        let a = angle * .pi / 180, dx = sin(a) / 2, dy = -cos(a) / 2
        return .linearGradient(gradient(stops, aging: aging), startPoint: CGPoint(x: 0.5 - dx, y: 0.5 - dy),
                               endPoint: CGPoint(x: 0.5 + dx, y: 0.5 + dy))
    }

    private func radial(_ center: [Double], _ r: Double, _ stops: [(Double, String)], aging: (String, Double)? = nil) -> GraphicsContext.Shading {
        .radialGradient(gradient(stops, aging: aging), center: CGPoint(x: center[0], y: center[1]), startRadius: 0, endRadius: r)
    }

    /// A material's base: its gradient, or its flat color when plain or when it has none.
    func fill(_ ctx: GraphicsContext, _ p: Path, _ fs: FillStyle, material m: RadioData.Material?) {
        guard let m else { ctx.fill(p, with: .color(.black), style: fs); return }
        // A light overlay (every stop translucent, as light-falloff) is lighting, not a surface: Increase Contrast drops
        // it, where its flat base would paint the cabinet black (§7.2).
        if look.plain, let g = m.gradient, g.stops.allSatisfy({ Self.rgba($0.1).3 < 1 }) { return }
        guard !look.plain, let g = m.gradient else {
            ctx.fill(p, with: .color(Self.color(m.base, aging: aging(m))), style: fs)
            return
        }
        let box = p.cgPath.boundingBoxOfPath
        fillInBox(ctx, p, fs, box: box, g.linear ? linear(g.angleDeg, g.stops, aging: aging(m)) : radial(g.center, g.r, g.stops, aging: aging(m)))
    }

    // MARK: Surfaces

    private func texture(_ ctx: GraphicsContext, _ p: Path, _ fs: FillStyle, _ t: RadioData.TextureUse, grain: RadioData.Grain?) {
        guard let image = RadioTiles.image(t.tile) else { return }
        var c = ctx
        c.clip(to: p, style: fs)
        c.opacity *= t.opacity
        c.blendMode = t.blend == "multiply" ? .multiply : t.blend == "screen" ? .screen : .normal
        let shift = grain?.shift ?? [0, 0]
        c.translateBy(x: shift[0], y: shift[1])
        c.rotate(by: .degrees(grain?.angleDeg ?? 0))
        if grain?.mirror == true { c.scaleBy(x: -1, y: 1) }
        // The tile grid laid by hand over the shape's box, mapped into the tile's space (shift, rotate, mirror).
        guard let tex = data.textures[t.tile] else { return }
        let tw = tex.w * t.scale, th = tex.h * t.scale
        var toTile = CGAffineTransform(translationX: shift[0], y: shift[1]).rotated(by: (grain?.angleDeg ?? 0) * .pi / 180)
        if grain?.mirror == true { toTile = toTile.scaledBy(x: -1, y: 1) }
        let box = p.cgPath.boundingBoxOfPath.applying(toTile.inverted())
        guard box.width.isFinite, box.height.isFinite else { return }
        let resolved = c.resolve(image)
        var y = (box.minY / th).rounded(.down) * th
        while y < box.maxY {
            var x = (box.minX / tw).rounded(.down) * tw
            while x < box.maxX {
                c.draw(resolved, in: CGRect(x: x, y: y, width: tw, height: th))
                x += tw
            }
            y += th
        }
    }

    /// A sheen: a band or a spot, or a crescent (the shape less a copy of itself moved by `offset`, §2.3).
    func gloss(_ ctx: GraphicsContext, _ l: RadioData.Layer, _ s: RadioData.Sheen) {
        let p = path(l), fs = style(l), box = p.cgPath.boundingBoxOfPath
        switch s.kind {
        case "spot":
            fillInBox(ctx, p, fs, box: box, opacity: s.opacity, radial(s.center, s.r, [(0, "#ffffff"), (1, "#ffffff00")]))
        case "crescent":
            let nb = numberBox(l)
            // The moved copy, softened, cut out as an inverse mask (the web's luminance mask; Android's DIFFERENCE).
            var c = ctx
            c.clipToLayer(options: .inverse) { cut in
                if s.soft > 0 { cut.addFilter(.blur(radius: s.soft)) }
                cut.translateBy(x: s.offset[0] * nb.width, y: s.offset[1] * nb.height)
                cut.fill(p, with: .color(.black), style: fs)
            }
            fillInBox(c, p, fs, box: box, opacity: s.opacity, linear(s.angleDeg, [(0, "#ffffff"), (s.at, "#ffffff00")]))
        default:
            fillInBox(ctx, p, fs, box: box, opacity: s.opacity,
                      linear(s.angleDeg, [(max(0, s.at - s.width), "#ffffff00"), (s.at, "#ffffff"), (min(1, s.at + s.width), "#ffffff00")]))
        }
    }

    /// A stroke of the layer's outline, moved and softened, inside the shape: the bevel and the rubbed edge.
    private func line(_ ctx: GraphicsContext, _ p: Path, clip: Path, color: String, opacity: Double, width: Double,
                      offset: Double, blur: Double) {
        guard opacity > 0 else { return }
        var c = ctx
        c.clip(to: clip, style: FillStyle(eoFill: true))
        c.opacity *= opacity
        if blur > 0 { c.addFilter(.blur(radius: blur)) }
        c.translateBy(x: offset, y: offset)
        c.stroke(p, with: .color(Self.color(color)), lineWidth: width)
    }

    /// Lit from the upper left, shaded at the lower right (§2.4): a soft roll, then the molding's crisp edges.
    private func bevel(_ ctx: GraphicsContext, _ l: RadioData.Layer, _ b: RadioData.Bevel) {
        let p = path(l)
        let s: Double = b.inset ? -1 : 1
        let cw = max(1.5, b.w * 0.3)
        line(ctx, p, clip: p, color: "#ffffff", opacity: b.hi * 0.75, width: b.w, offset: s * b.w * 0.55, blur: b.w / 3)
        line(ctx, p, clip: p, color: "#000000", opacity: b.lo * 0.75, width: b.w, offset: -s * b.w * 0.55, blur: b.w / 3)
        line(ctx, p, clip: p, color: "#ffffff", opacity: min(1, b.hi * 1.3), width: cw, offset: s * cw / 2, blur: 0)
        line(ctx, p, clip: p, color: "#000000", opacity: min(1, b.lo * 1.2), width: cw, offset: -s * cw / 2, blur: 0)
        if b.spec > 0 { line(ctx, p, clip: p, color: "#ffffff", opacity: b.spec, width: max(1, cw * 0.5), offset: s * (cw + b.w * 0.25), blur: 0) }
    }

    /// A painted surface: gradient, textures, sheens, wear, bevel, and the dim of a dark room.
    func surface(_ ctx: GraphicsContext, _ l: RadioData.Layer) {
        let draw: (GraphicsContext) -> Void = { c in
            let p = path(l), fs = style(l)
            let m = l.material.flatMap { data.materials[$0] }
            fill(c, p, fs, material: m)
            if !look.plain, let m {
                for t in m.textures { texture(c, p, fs, t, grain: l.grain) }
                for s in m.sheens { gloss(c, l, s) }
            }
            if !look.plain {
                for w in l.wear {
                    switch w.kind {
                    case "edge":
                        line(c, p, clip: p, color: "#f6dcae", opacity: w.strength, width: w.width * 2, offset: 0, blur: w.width / 2)
                    case "fade":
                        fillInBox(c, p, fs, box: p.cgPath.boundingBoxOfPath, opacity: w.strength,
                                  linear(180, [(0, "#f0dcb4"), (w.from, "#f0dcb400")]))
                    case "ring":
                        if let around = w.around, let ctl = controls[around] {
                            let rr = ctl.r + w.width
                            let circle = Path(ellipseIn: CGRect(x: ctl.at[0] - rr, y: ctl.at[1] - rr, width: 2 * rr, height: 2 * rr))
                            var cc = c
                            cc.clip(to: p, style: FillStyle(eoFill: true))
                            fillInBox(cc, circle, FillStyle(), box: circle.boundingRect, opacity: w.strength,
                                      radial([0.5, 0.5], 0.5, [(ctl.r / rr * 0.9, "#f6dcae00"), (ctl.r / rr * 1.05, "#f6dcae"), (1, "#f6dcae00")]))
                        }
                    default: break
                    }
                }
            }
            if let b = l.bevel { bevel(c, l, b) }
            if look.dark, let amb = l.darkAmbient, amb < 1 {
                var dim = c
                dim.opacity *= 1 - amb
                dim.fill(p, with: .color(Self.color(l.darkTint ?? "#000000")), style: fs)
            }
        }
        if let o = l.opacity, o < 1 {
            // Group opacity, as SVG's <g opacity>: drawn whole in a layer, then the layer laid down at `o`, so a
            // texture multiplies against an opaque fill.
            var g = ctx
            g.opacity *= o
            g.drawLayer { layer in draw(layer) }
        } else {
            draw(ctx)
        }
    }

    // MARK: Layers

    /// One layer of the body (lamp and scale are drawn by their own live canvases).
    func layer(_ ctx: GraphicsContext, _ l: RadioData.Layer) {
        var c = ctx
        if let clip = l.clip, let s = shapes[clip] { c.clip(to: path(s), style: FillStyle(eoFill: true)) }
        switch l.kind {
        case "shadow":
            guard let d = l.d else { return }
            var sc = c
            sc.opacity *= l.opacity ?? 1
            if l.blur > 0 { sc.addFilter(.blur(radius: l.blur)) }
            sc.translateBy(x: l.offset[0], y: l.offset[1])
            sc.fill(RadioShapes.path(d), with: .color(.black))
        case "group":
            var gc = c
            gc.opacity *= l.opacity ?? 1
            gc.drawLayer { g in
                for x in l.layers { layer(g, x) }
            }
        case "glass":
            if let m = l.material.flatMap({ data.materials[$0] }), !look.plain { fill(c, path(l), style(l), material: m) }
            if !look.plain { for s in l.highlight { gloss(c, l, s) } }
            if let b = l.bevel { bevel(c, l, b) }
        case "fretwork":
            if let clothID = l.cloth, let cloth = radio.layers.first(where: { $0.id == clothID }), let d = l.d {
                var sc = c
                sc.clip(to: path(cloth), style: FillStyle(eoFill: true))
                sc.opacity *= 0.6
                sc.addFilter(.blur(radius: 5))
                sc.translateBy(x: 5, y: 9)
                sc.fill(RadioShapes.path(d), with: .color(.black), style: FillStyle(eoFill: true))
            }
            surface(c, l)
        case "part":
            // Trim (§2.4): a shared part set once at `deg`, never moved, with no hit area, focus or label.
            var pc = c
            pc.translateBy(x: l.at[0], y: l.at[1])
            part(pc, l.part, sx: l.r / 100, sy: l.r / 100, deg: l.deg)
        case "lamp", "scale":
            break
        default:
            surface(c, l)
        }
    }

    // MARK: Live parts

    /// The lamp's warm spill over its window (§2.5); drawn at full strength, its view's opacity is the lamp's level.
    func lampSpill(_ ctx: GraphicsContext, _ l: RadioData.Layer) {
        guard let spill = l.spill.flatMap({ shapes[$0] }) else { return }
        let nb = numberBox(spill)
        let p = path(spill)
        let box = p.cgPath.boundingBoxOfPath
        let cx = (l.at[0] - nb.minX) / nb.width, cy = (l.at[1] - nb.minY) / nb.height
        let r = max(0.6, (l.r * 2.4) / max(nb.width, nb.height))
        fillInBox(ctx, p, FillStyle(), box: box, opacity: 0.85,
                  radial([cx, cy], r, [(0, "#fff4c8"), (0.3, "#ffd57e"), (0.75, "#f0a040a0"), (1, "#9a5418c0")]))
    }

    /// The lamp's halo, screened over the cabinet in its view.
    func lampHalo(_ ctx: GraphicsContext, _ l: RadioData.Layer) {
        guard !look.plain, let m = data.materials["lamp-warm"] else { return }
        var c = ctx
        if let clip = l.haloClip, let s = shapes[clip] { c.clip(to: path(s), style: FillStyle(eoFill: true)) }
        let glow = look.dark ? data.numbers.darkGlow : 1
        let circle = Path(ellipseIn: CGRect(x: l.at[0] - l.haloR, y: l.at[1] - l.haloR, width: 2 * l.haloR, height: 2 * l.haloR))
        fillInBox(c, circle, FillStyle(), box: circle.boundingRect, opacity: min(1, 0.5 * glow),
                  radial([0.5, 0.5], 0.5, [(0, m.base), (0.35, m.base + "66"), (1, m.base + "00")]))
    }

    static func scalePoint(_ l: RadioData.Layer, _ t: Double, _ rr: Double) -> CGPoint {
        if l.shape == "line" { return CGPoint(x: l.from[0] + (l.to[0] - l.from[0]) * t, y: l.from[1] + (l.to[1] - l.from[1]) * t) }
        let a = (l.fromDeg + (l.toDeg - l.fromDeg) * t) * .pi / 180
        return CGPoint(x: l.c[0] + rr * sin(a), y: l.c[1] - rr * cos(a))
    }

    /// The printed scale (the one place a radio prints words, every word from `radioSpec`) and its needle.
    func scale(_ ctx: GraphicsContext, _ l: RadioData.Layer, marks: [RadioSpec.Mark], needle t: Double) {
        var c = ctx
        if let clip = l.clip, let s = shapes[clip] { c.clip(to: path(s), style: FillStyle(eoFill: true)) }
        let inkHex = data.materials[l.ink]?.base ?? "#000000"
        // High contrast (§7.2): black ink, or white on a dark face (the web's channel sum under 383).
        let face = Self.rgba(data.materials[l.face]?.base ?? "#ffffff")
        let plainInk: Color = (face.0 + face.1 + face.2) * 255 < 383 ? .white : .black
        let ink: Color = look.plain ? plainInk : Self.color(inkHex)
        for m in marks {
            if l.shape == "line" {
                let p = Self.scalePoint(l, m.at, 0)
                c.fill(Path(CGRect(x: p.x - 1.5, y: p.y - l.tick, width: 3, height: l.tick)), with: .color(ink))
            } else {
                var tick = Path()
                tick.move(to: Self.scalePoint(l, m.at, l.r))
                tick.addLine(to: Self.scalePoint(l, m.at, l.r + l.tick))
                c.stroke(tick, with: .color(ink), style: StrokeStyle(lineWidth: 3, lineCap: .round))
            }
        }
        // §2.6: the labels RadioDial places (the web's dialLabels): numerals upright on their ticks, dial names turned to
        // the arc's tangent, tracked wide, in League Gothic or Jost, sized in the radio's units; the baseline half the cap
        // height below the label's center, as js/radio.js sets it.
        var scaleLayer = radio
        if scaleLayer.scale?.size != l.size { scaleLayer.layers = scaleLayer.layers.map { $0.kind == "scale" ? l : $0 } }
        for lb in RadioDial.labels(scaleLayer, marks: marks) {
            var t = c
            t.translateBy(x: lb.x, y: lb.y)
            if lb.rot != 0 { t.rotate(by: .degrees(lb.rot)) }
            let track = lb.tracking * l.size
            let text = t.resolve(Text(verbatim: lb.text).font(.custom(RadioDial.postScriptName(lb.font), fixedSize: l.size))
                .tracking(track).foregroundStyle(ink))
            let sz = text.measure(in: CGSize(width: 10_000, height: 10_000))
            let base = text.firstBaseline(in: sz)
            t.draw(text, in: CGRect(x: -sz.width / 2 + track / 2, y: lb.h / 2 - base, width: sz.width, height: sz.height))
        }
        guard let nd = l.needle else { return }
        let ncol: Color = look.plain ? plainInk : Self.color(nd.material.flatMap { data.materials[$0]?.base } ?? inkHex)
        var n = c
        if l.shape == "arc" {
            n.translateBy(x: nd.pivot[0], y: nd.pivot[1])
            n.rotate(by: .degrees(l.fromDeg + (l.toDeg - l.fromDeg) * t))
            n.fill(Path(roundedRect: CGRect(x: -nd.width / 2, y: -nd.len, width: nd.width, height: nd.len), cornerRadius: nd.width / 2), with: .color(ncol))
            if let hub = nd.hub { n.fill(Path(ellipseIn: CGRect(x: -hub, y: -hub, width: 2 * hub, height: 2 * hub)), with: .color(ncol)) }
        } else {
            n.translateBy(x: (l.to[0] - l.from[0]) * t, y: 0)
            n.fill(Path(roundedRect: CGRect(x: l.from[0] - nd.width / 2, y: nd.y - nd.len / 2, width: nd.width, height: nd.len),
                        cornerRadius: nd.width / 2), with: .color(ncol))
        }
    }

    /// A part's layers around its own origin; those not `fixed` turn by `deg` (§2.5).
    private func part(_ ctx: GraphicsContext, _ name: String?, sx: Double, sy: Double, deg: Double) {
        guard let layers = name.flatMap({ data.parts[$0] }) else { return }
        let sub = RadioPainter(data: data, radio: RadioData.Radio(id: radio.id, name: radio.name, viewBox: radio.viewBox,
                                                                  layers: layers, controls: radio.controls), look: look)
        var c = ctx
        c.scaleBy(x: sx, y: sy)
        for l in layers {
            if l.fixed || deg == 0 { sub.layer(c, l) } else {
                var r = c
                r.rotate(by: .degrees(deg))
                sub.layer(r, l)
            }
        }
    }

    /// One control as drawn for its state: a knob at its angle, a button up or latched, the eye, the clock.
    /// `onBody`: over a rendered body (§2.9) whose fixed parts are already in the render, only what moves is drawn:
    /// a button its press, the eye its green sector, the clock its hands.
    func control(_ ctx: GraphicsContext, _ ctl: RadioData.Control, deg: Double, down: Bool, eye: RadioSpec.Eye?,
                 hands: RadioSpec.Hands?, onBody: Bool = false) {
        var c = ctx
        c.translateBy(x: ctl.at[0], y: ctl.at[1])
        switch ctl.kind {
        case "knob", "thumbwheel", "toggle":
            // A knob's part by r/100; a thumbwheel's or toggle's in a 200-unit box by w/200 and h/200 (§5).
            if ctl.r > 0 { part(c, ctl.part, sx: ctl.r / 100, sy: ctl.r / 100, deg: deg) }
            else { part(c, ctl.part, sx: ctl.w / 200, sy: ctl.h / 200, deg: deg) }
        case "button":
            if down && !onBody { c.translateBy(x: 0, y: 7) }
            if !onBody { part(c, ctl.part, sx: ctl.w / 100, sy: ctl.h / 100, deg: 0) }
            if down {
                var shade = c
                shade.opacity *= 0.16
                shade.fill(Path(roundedRect: CGRect(x: -ctl.w / 2, y: -ctl.h / 2, width: ctl.w, height: ctl.h), cornerRadius: 8), with: .color(.black))
            }
        case "eye":
            let s = ctl.r / 100
            if !onBody { part(c, ctl.part, sx: s, sy: s, deg: 0) }
            var f = c
            f.scaleBy(x: s, y: s)
            let disc = Path(ellipseIn: CGRect(x: -72, y: -72, width: 144, height: 144))
            var glow = f
            glow.opacity *= (eye?.on ?? false) ? 1 : 0.14
            fill(glow, disc, FillStyle(), material: data.materials["eye-green"])
            let w = (eye?.wedgeDeg ?? ctl.maxDeg) / 2, r = 72.0
            func p(_ d: Double, _ k: Double = 1) -> CGPoint { CGPoint(x: k * r * sin(d * .pi / 180), y: -k * r * cos(d * .pi / 180)) }
            var wedge = Path()
            wedge.move(to: .zero)
            wedge.addLine(to: p(-w))
            wedge.addQuadCurve(to: p(w), control: p(0, 1.3))
            wedge.closeSubpath()
            f.fill(wedge, with: .color(Self.color("#03160a")))
            f.fill(Path(ellipseIn: CGRect(x: -24, y: -24, width: 48, height: 48)), with: .color(Self.color("#0b0a08")))
            if !look.plain && !onBody {
                fillInBox(f, disc, FillStyle(), box: disc.boundingRect, opacity: 0.25, radial([0.35, 0.3], 0.4, [(0, "#ffffff"), (1, "#ffffff00")]))
            }
        case "clock":
            let s = ctl.r / 100
            if !onBody { part(c, ctl.part, sx: s, sy: s, deg: 0) }
            guard let hour = ctl.hour, let minute = ctl.minute else { return }
            let col = look.plain ? Color.black : Self.color(ctl.handMaterial.flatMap { data.materials[$0]?.base } ?? "#000000")
            func hand(_ g: GraphicsContext, _ h: RadioData.Hand, _ deg: Double, _ color: Color) {
                var hc = g
                hc.rotate(by: .degrees(deg))
                hc.addFilter(.blur(radius: 1))
                hc.fill(Path(roundedRect: CGRect(x: -h.w / 2, y: -h.len, width: h.w, height: h.len + h.w * 1.5), cornerRadius: h.w / 2), with: .color(color))
            }
            var shadow = c
            shadow.translateBy(x: 3, y: 5)
            shadow.opacity *= 0.25
            hand(shadow, hour, hands?.hourDeg ?? 0, col)
            hand(shadow, minute, hands?.minuteDeg ?? 0, col)
            hand(c, hour, hands?.hourDeg ?? 0, col)
            hand(c, minute, hands?.minuteDeg ?? 0, col)
            c.fill(Path(ellipseIn: CGRect(x: -10, y: -10, width: 20, height: 20)), with: .color(col))
            if !look.plain && !onBody {
                let rr = 90 * s
                let disc = Path(ellipseIn: CGRect(x: -rr, y: -rr, width: 2 * rr, height: 2 * rr))
                fillInBox(c, disc, FillStyle(), box: disc.boundingRect, opacity: 0.45, radial([0.32, 0.26], 0.45, [(0, "#ffffff"), (1, "#ffffff00")]))
            }
        default:
            break
        }
    }
}

/// Paths parsed once per string.
@MainActor enum RadioShapes {
    private static var cache: [String: Path] = [:]

    static func path(_ d: String) -> Path {
        if let hit = cache[d] { return hit }
        var p = Path()
        for cmd in RadioPathGrammar.parse(d) ?? [] {
            switch cmd {
            case let .move(x, y): p.move(to: CGPoint(x: x, y: y))
            case let .line(x, y): p.addLine(to: CGPoint(x: x, y: y))
            case let .cubic(a, b, c, d2, e, f):
                p.addCurve(to: CGPoint(x: e, y: f), control1: CGPoint(x: a, y: b), control2: CGPoint(x: c, y: d2))
            case let .quad(a, b, c, d2): p.addQuadCurve(to: CGPoint(x: c, y: d2), control: CGPoint(x: a, y: b))
            case .close: p.closeSubpath()
            }
        }
        cache[d] = p
        return p
    }
}

// MARK: - The views

/// A run of the body's layers, drawn once per size, scheme and contrast (its inputs are its equality).
struct RadioBodyCanvas: View, Equatable {
    let data: RadioData
    let radioID: String
    let range: Range<Int>
    let look: RadioLook

    nonisolated static func == (a: Self, b: Self) -> Bool { a.radioID == b.radioID && a.range == b.range && a.look == b.look }

    var body: some View {
        Canvas { ctx, size in
            guard let radio = data.radios[radioID] else { return }
            var c = ctx
            c.scaleBy(x: size.width / radio.viewBox[0], y: size.height / radio.viewBox[1])
            let painter = RadioPainter(data: data, radio: radio, look: look)
            for i in range where radio.layers.indices.contains(i) { painter.layer(c, radio.layers[i]) }
        }
    }
}

/// The lamp, in two views: its spill over the dial, and its halo screened over the cabinet (§2.5, §7.3).
struct RadioLampCanvas: View, Equatable {
    let data: RadioData
    let radioID: String
    let look: RadioLook
    let halo: Bool

    nonisolated static func == (a: Self, b: Self) -> Bool { a.radioID == b.radioID && a.look == b.look && a.halo == b.halo }

    var body: some View {
        Canvas { ctx, size in
            guard let radio = data.radios[radioID], let lamp = radio.layers.first(where: { $0.kind == "lamp" }) else { return }
            var c = ctx
            c.scaleBy(x: size.width / radio.viewBox[0], y: size.height / radio.viewBox[1])
            let painter = RadioPainter(data: data, radio: radio, look: look)
            if halo { painter.lampHalo(c, lamp) } else { painter.lampSpill(c, lamp) }
        }
    }
}

struct RadioScaleCanvas: View, Equatable {
    let data: RadioData
    let radioID: String
    let look: RadioLook
    let marks: [RadioSpec.Mark]
    let needle: Double

    nonisolated static func == (a: Self, b: Self) -> Bool {
        a.radioID == b.radioID && a.look == b.look && a.marks == b.marks && a.needle == b.needle
    }

    var body: some View {
        Canvas { ctx, size in
            guard let radio = data.radios[radioID], let sc = radio.scale else { return }
            var c = ctx
            c.scaleBy(x: size.width / radio.viewBox[0], y: size.height / radio.viewBox[1])
            RadioPainter(data: data, radio: radio, look: look).scale(c, sc, marks: marks, needle: needle)
        }
    }
}

struct RadioControlCanvas: View, Equatable {
    let data: RadioData
    let radioID: String
    let controlID: String
    let look: RadioLook
    let deg: Double
    let down: Bool
    let eye: RadioSpec.Eye?
    let hands: RadioSpec.Hands?
    let lifted: Bool
    var onBody = false

    nonisolated static func == (a: Self, b: Self) -> Bool {
        a.radioID == b.radioID && a.controlID == b.controlID && a.look == b.look && a.deg == b.deg && a.down == b.down
            && a.eye == b.eye && a.hands == b.hands && a.lifted == b.lifted && a.onBody == b.onBody
    }

    var body: some View {
        Canvas { ctx, size in
            guard let radio = data.radios[radioID], let ctl = radio.controls.first(where: { $0.id == controlID }) else { return }
            var c = ctx
            c.scaleBy(x: size.width / radio.viewBox[0], y: size.height / radio.viewBox[1])
            let painter = RadioPainter(data: data, radio: radio, look: look)
            painter.control(c, ctl, deg: deg, down: down, eye: eye, hands: hands, onBody: onBody)
            if lifted {
                // Hover and ten-foot focus: the control lifts a shade (RADIOS-DESIGN §10.2, §10.3).
                let r = ctl.kind == "button" ? max(ctl.w, ctl.h) / 2 + 8 : ctl.r > 0 ? ctl.r * 1.12 : max(ctl.w, ctl.h) / 2 * 1.06
                var lit = c
                lit.blendMode = .screen
                lit.opacity = 0.22
                lit.fill(Path(ellipseIn: CGRect(x: ctl.at[0] - r, y: ctl.at[1] - r, width: 2 * r, height: 2 * r)), with: .color(.white))
            }
        }
    }
}

/// The whole drawing for one spec: the body runs, the lamp, the scale, every control. `overrides` turns a knob
/// while a drag holds it; `needle` moves the needle during a tuning drag.
struct RadioArt: View {
    let data: RadioData
    let radioID: String
    let spec: RadioSpec.Out
    var overrides: [String: Double] = [:]
    var needle: Double?
    var lifted: String?
    @Environment(\.colorScheme) private var scheme
    @Environment(\.colorSchemeContrast) private var contrast
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        // §2.9: a radio the render index names, with its sprites in the bundle, is stacked from them.
        if let layout = RadioSprites.layout(radioID) {
            RadioSpriteStack(data: data, radioID: radioID, layout: layout, spec: spec, overrides: overrides, needle: needle,
                             lifted: lifted)
        } else {
            drawn
        }
    }

    /// The drawn path, for a radio with no render.
    @ViewBuilder private var drawn: some View {
        let look = RadioLook(dark: scheme == .dark, plain: contrast == .increased)
        let layers = data.radios[radioID]?.layers ?? []
        let lampAt = layers.firstIndex { $0.kind == "lamp" } ?? layers.count
        let scaleAt = layers.firstIndex { $0.kind == "scale" } ?? layers.count
        let first = min(lampAt, scaleAt), second = max(lampAt, scaleAt)
        let fade = RadioSpec.motionSeconds(ms: spec.lamp.fadeMs, reduceMotion: reduceMotion).map { Animation.easeOut(duration: $0) }
        ZStack {
            RadioBodyCanvas(data: data, radioID: radioID, range: 0..<first, look: look).equatable()
            ForEach([first, second], id: \.self) { at in
                if layers.indices.contains(at), layers[at].kind == "lamp" {
                    RadioLampCanvas(data: data, radioID: radioID, look: look, halo: false).equatable()
                        .opacity(spec.lamp.level)
                        .animation(fade, value: spec.lamp.level)
                    RadioLampCanvas(data: data, radioID: radioID, look: look, halo: true).equatable()
                        .blendMode(.screen)
                        .opacity(spec.lamp.level)
                        .animation(fade, value: spec.lamp.level)
                } else if layers.indices.contains(at), layers[at].kind == "scale" {
                    RadioScaleCanvas(data: data, radioID: radioID, look: look, marks: spec.scale.marks, needle: needle ?? spec.needle).equatable()
                }
                if at == first {
                    RadioBodyCanvas(data: data, radioID: radioID, range: (first + 1)..<max(first + 1, second), look: look).equatable()
                }
            }
            RadioBodyCanvas(data: data, radioID: radioID, range: (second + 1)..<max(second + 1, layers.count), look: look).equatable()
            ForEach(data.radios[radioID]?.controls ?? [], id: \.id) { ctl in
                let out = spec.controls[ctl.id]
                RadioControlCanvas(data: data, radioID: radioID, controlID: ctl.id, look: look,
                                   deg: overrides[ctl.id] ?? out?.deg ?? 0, down: spec.buttons[ctl.id]?.down ?? false,
                                   eye: ctl.kind == "eye" ? spec.eye : nil, hands: ctl.kind == "clock" ? spec.clockHands : nil,
                                   lifted: lifted == ctl.id).equatable()
            }
        }
        .compositingGroup()
        .accessibilityIgnoresInvertColors()
    }
}
