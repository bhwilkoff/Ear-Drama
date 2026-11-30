package com.example.appname.ui

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.BlendMode
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import androidx.core.graphics.createBitmap
import androidx.core.graphics.withClip
import androidx.core.graphics.withRotation
import androidx.core.graphics.withScale
import androidx.core.graphics.withSave
import androidx.core.graphics.withTranslation
import com.example.appname.data.RadioData
import com.example.appname.data.RadioDial
import com.example.appname.data.RadioPathCommand
import com.example.appname.data.RadioPathGrammar
import com.example.appname.data.RadioSpec
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

// The period radios drawn (Decision 093, RADIOS-DESIGN §2, §7) on android.graphics.Canvas, from design-radios.json, the
// way js/radio.js draws them as SVG and RadioArt.swift in SwiftUI: each layer's gradient, textures, sheens, wear, bevel
// and the dim of a dark room, in the radio's own units. Plain gradients and blur masks on every API level, no AGSL
// (§7.4). The body is painted once per size and look into a bitmap (RadioView); the lamp, the scale and each control
// are painted on change only. Nothing here touches audio.

/** How a radio is lit: the dim of a dark room (§7.3) and the plain form of Increase Contrast (§7.2). */
data class RadioLook(val dark: Boolean = false, val plain: Boolean = false)

/**
 * The faces a radio prints in: `text` (the body face, semibold) and `display` (Big Shoulders) for its controls' words,
 * and the dial's period type (§2.6): `dial` (League Gothic) and `dialGeo` (Jost), the OFL subsets in res/font.
 */
class RadioType(val text: Typeface, val display: Typeface, val dial: Typeface = text, val dialGeo: Typeface = text)

/**
 * The bitmaps the materials tile (§2.7), from the bundled assets' `radios` folder, decoded once and resampled once per
 * drawn size: a tile minified by halving steps, as a mipmap would, so the grille cloth does not alias (the Apple port's
 * finding) and API 29 draws as API 36 does.
 */
class RadioTiles(private val open: (String) -> Bitmap?) {
    private val raw = ConcurrentHashMap<String, Bitmap>()
    private val sized = ConcurrentHashMap<String, Bitmap>()

    fun tile(name: String, w: Int, h: Int): Bitmap? {
        val key = "$name@${w}x$h"
        sized[key]?.let { return it }
        val src = raw[name] ?: open(name)?.also { raw[name] = it } ?: return null
        var b = src
        while (b.width / 2 >= w && b.height / 2 >= h && b.width > 1 && b.height > 1) {
            b = Bitmap.createScaledBitmap(b, b.width / 2, b.height / 2, true)
        }
        if (b.width != w || b.height != h) b = Bitmap.createScaledBitmap(b, max(1, w), max(1, h), true)
        sized[key] = b
        return b
    }

    companion object {
        fun assets(context: Context): RadioTiles {
            val app = context.applicationContext
            return RadioTiles { name ->
                runCatching {
                    app.assets.open("radios/$name.png").use {
                        BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inPreferredConfig = Bitmap.Config.ARGB_8888 })
                    }
                }.getOrNull()
            }
        }
    }
}

/** Paths parsed once per string and fill rule. */
object RadioShapes {
    private val cache = ConcurrentHashMap<String, Path>()

    fun path(d: String, evenOdd: Boolean): Path {
        val key = (if (evenOdd) "e" else "w") + d
        cache[key]?.let { return it }
        val p = Path()
        for (c in RadioPathGrammar.parse(d).orEmpty()) when (c) {
            is RadioPathCommand.Move -> p.moveTo(c.x.toFloat(), c.y.toFloat())
            is RadioPathCommand.Line -> p.lineTo(c.x.toFloat(), c.y.toFloat())
            is RadioPathCommand.Cubic -> p.cubicTo(c.x1.toFloat(), c.y1.toFloat(), c.x2.toFloat(), c.y2.toFloat(), c.x.toFloat(), c.y.toFloat())
            is RadioPathCommand.Quad -> p.quadTo(c.x1.toFloat(), c.y1.toFloat(), c.x.toFloat(), c.y.toFloat())
            RadioPathCommand.Close -> p.close()
        }
        p.fillType = if (evenOdd) Path.FillType.EVEN_ODD else Path.FillType.WINDING
        cache[key] = p
        return p
    }

    /** The tight box of a path's curves (SVG's getBBox, CoreGraphics' boundingBoxOfPath), not its control points. */
    fun tightBox(d: String): RectF {
        val cmds = RadioPathGrammar.parse(d) ?: return RectF()
        var x0 = Double.MAX_VALUE; var y0 = Double.MAX_VALUE; var x1 = -Double.MAX_VALUE; var y1 = -Double.MAX_VALUE
        fun add(x: Double, y: Double) { x0 = min(x0, x); y0 = min(y0, y); x1 = max(x1, x); y1 = max(y1, y) }
        fun roots(a: Double, b: Double, c: Double): List<Double> {
            if (kotlin.math.abs(a) < 1e-12) return if (kotlin.math.abs(b) < 1e-12) emptyList() else listOf(-c / b)
            val disc = b * b - 4 * a * c
            if (disc < 0) return emptyList()
            val s = sqrt(disc)
            return listOf((-b + s) / (2 * a), (-b - s) / (2 * a))
        }
        var px = 0.0; var py = 0.0; var sx = 0.0; var sy = 0.0
        for (c in cmds) when (c) {
            is RadioPathCommand.Move -> { px = c.x; py = c.y; sx = px; sy = py; add(px, py) }
            is RadioPathCommand.Line -> { px = c.x; py = c.y; add(px, py) }
            is RadioPathCommand.Cubic -> {
                add(c.x, c.y)
                fun at(p0: Double, p1: Double, p2: Double, p3: Double, t: Double): Double {
                    val u = 1 - t
                    return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3
                }
                for (axis in 0..1) {
                    val (p0, p1, p2, p3) = if (axis == 0) listOf(px, c.x1, c.x2, c.x) else listOf(py, c.y1, c.y2, c.y)
                    val a = -p0 + 3 * p1 - 3 * p2 + p3
                    val b = 2 * (p0 - 2 * p1 + p2)
                    val cc = p1 - p0
                    for (t in roots(a, b, cc)) if (t > 0 && t < 1) {
                        add(at(px, c.x1, c.x2, c.x, t), at(py, c.y1, c.y2, c.y, t))
                    }
                }
                px = c.x; py = c.y
            }
            is RadioPathCommand.Quad -> {
                add(c.x, c.y)
                for (axis in 0..1) {
                    val (p0, p1, p2) = if (axis == 0) listOf(px, c.x1, c.x) else listOf(py, c.y1, c.y)
                    val den = p0 - 2 * p1 + p2
                    if (kotlin.math.abs(den) > 1e-12) {
                        val t = (p0 - p1) / den
                        if (t > 0 && t < 1) {
                            val u = 1 - t
                            add(u * u * px + 2 * u * t * c.x1 + t * t * c.x, u * u * py + 2 * u * t * c.y1 + t * t * c.y)
                        }
                    }
                }
                px = c.x; py = c.y
            }
            RadioPathCommand.Close -> { px = sx; py = sy }
        }
        if (x0 > x1) return RectF()
        return RectF(x0.toFloat(), y0.toFloat(), x1.toFloat(), y1.toFloat())
    }
}

/** Paints layers of one radio into a canvas already scaled to its units; [k] is pixels per unit, for the tiles. */
class RadioPainter(
    val data: RadioData,
    val radio: RadioData.Radio,
    val look: RadioLook,
    private val tiles: RadioTiles?,
    private val type: RadioType?,
    private val k: Float,
) {
    /** Every surface layer by id, for `clip`, `spill` and `halo.clip` (§2.4). */
    private val shapes: Map<String, RadioData.Layer> =
        radio.layers.filter { it.kind !in setOf("shadow", "group", "glass", "fretwork", "lamp", "scale", "part") }.associateBy { it.id }
    private val controls: Map<String, RadioData.Control> = radio.controls.associateBy { it.id }

    // Colors

    private fun rgba(hex: String): FloatArray {
        val s = hex.removePrefix("#")
        fun byte(i: Int): Float = if (s.length >= i + 2) (s.substring(i, i + 2).toIntOrNull(16) ?: 0) / 255f else 0f
        return floatArrayOf(byte(0), byte(2), byte(4), if (s.length >= 8) byte(6) else 1f)
    }

    fun hexColor(hex: String, aging: Pair<String, Double>? = null, alpha: Float? = null): Int {
        val c = rgba(hex)
        if (aging != null && aging.second > 0) {
            val t = rgba(aging.first)
            val a = aging.second.toFloat()
            for (i in 0..2) c[i] += (t[i] - c[i]) * a
        }
        val a = (alpha ?: c[3]).coerceIn(0f, 1f)
        return android.graphics.Color.argb((a * 255).roundToInt(), (c[0] * 255).roundToInt(), (c[1] * 255).roundToInt(), (c[2] * 255).roundToInt())
    }

    private fun aging(m: RadioData.Material) = m.agingTint?.let { it to m.agingAmount }

    private fun stopsOf(stops: List<Pair<Double, String>>, aging: Pair<String, Double>? = null): Pair<IntArray, FloatArray> {
        val list = if (stops.size >= 2) stops else stops + stops.ifEmpty { listOf(0.0 to "#000000") }
        var last = 0f
        val pos = FloatArray(list.size) { i -> max(last, list[i].first.toFloat().coerceIn(0f, 1f)).also { last = it } }
        return IntArray(list.size) { hexColor(list[it].second, aging) } to pos
    }

    private fun linear(angle: Double, stops: List<Pair<Double, String>>, aging: Pair<String, Double>? = null): Shader {
        val a = angle * Math.PI / 180
        val dx = (sin(a) / 2).toFloat()
        val dy = (-cos(a) / 2).toFloat()
        val (cs, ps) = stopsOf(stops, aging)
        return LinearGradient(0.5f - dx, 0.5f - dy, 0.5f + dx, 0.5f + dy, cs, ps, Shader.TileMode.CLAMP)
    }

    private fun radial(center: List<Double>, r: Double, stops: List<Pair<Double, String>>, aging: Pair<String, Double>? = null): Shader {
        val (cs, ps) = stopsOf(stops, aging)
        return RadialGradient(center[0].toFloat(), center[1].toFloat(), max(1e-4, r).toFloat(), cs, ps, Shader.TileMode.CLAMP)
    }

    private fun paint() = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

    /** A blur of standard deviation [sigma] units, as feGaussianBlur's; Skia's radius is sigma's inverse. */
    private fun blurMask(sigma: Double): BlurMaskFilter =
        BlurMaskFilter(max(0.01, (sigma - 0.5) / 0.57735).toFloat(), BlurMaskFilter.Blur.NORMAL)

    // Geometry

    fun path(l: RadioData.Layer, evenOdd: Boolean = l.kind == "fretwork"): Path {
        l.d?.let { return RadioShapes.path(it, evenOdd) }
        val p = Path()
        if (l.isEllipse) {
            val cx = l.cx!!.toFloat(); val rx = l.rx!!.toFloat()
            p.addOval(RectF(cx - rx, (l.cy - l.ry).toFloat(), cx + rx, (l.cy + l.ry).toFloat()), Path.Direction.CW)
        } else {
            val rect = RectF(l.x.toFloat(), l.y.toFloat(), (l.x + l.w).toFloat(), (l.y + l.h).toFloat())
            val rx = l.rx ?: 0.0
            if (rx > 0) p.addRoundRect(rect, rx.toFloat(), rx.toFloat(), Path.Direction.CW) else p.addRect(rect, Path.Direction.CW)
        }
        p.fillType = if (evenOdd) Path.FillType.EVEN_ODD else Path.FillType.WINDING
        return p
    }

    private fun clipPath(l: RadioData.Layer) = path(l, evenOdd = true)

    private fun box(l: RadioData.Layer): RectF = when {
        l.d != null -> RadioShapes.tightBox(l.d)
        l.isEllipse -> RectF((l.cx!! - l.rx!!).toFloat(), (l.cy - l.ry).toFloat(), (l.cx + l.rx).toFloat(), (l.cy + l.ry).toFloat())
        else -> RectF(l.x.toFloat(), l.y.toFloat(), (l.x + l.w).toFloat(), (l.y + l.h).toFloat())
    }

    /** The web's `bbox`: control points counted for a path, as js/radio.js measures it. */
    private fun numberBox(l: RadioData.Layer): RectF {
        if (l.isEllipse) return box(l)
        l.d?.let { val b = RadioPathGrammar.numberBox(it); return RectF(b[0].toFloat(), b[1].toFloat(), (b[0] + b[2]).toFloat(), (b[1] + b[3]).toFloat()) }
        return box(l)
    }

    /** A gradient in the layer's own box (SVG's objectBoundingBox): stretched with the box, padded past it. */
    private fun fillInBox(cv: Canvas, p: Path, box: RectF, alpha: Float, shader: Shader, blend: BlendMode? = null) {
        if (box.width() <= 0 || box.height() <= 0 || alpha <= 0f) return
        val pt = paint()
        pt.shader = shader
        pt.alpha = (alpha.coerceIn(0f, 1f) * 255).roundToInt()
        if (blend != null) pt.blendMode = blend
        cv.withClip(p) {
            translate(box.left, box.top)
            scale(box.width(), box.height())
            drawRect(-2f, -2f, 3f, 3f, pt)
        }
    }

    /** A material's base: its gradient, or its flat color when plain or when it has none. */
    fun fill(cv: Canvas, p: Path, box: RectF, m: RadioData.Material?, alpha: Float = 1f) {
        val pt = paint()
        if (m == null) { pt.color = android.graphics.Color.BLACK; pt.alpha = (alpha * 255).roundToInt(); cv.drawPath(p, pt); return }
        val g = m.gradient
        // A light overlay (every stop translucent, as light-falloff) is lighting, not a surface: Increase Contrast drops it,
        // where its flat base would paint the cabinet black (§7.2; found on Apple and the web in R6b).
        if (look.plain && g != null && g.stops.all { rgba(it.second)[3] < 1f }) return
        if (look.plain || g == null) {
            pt.color = hexColor(m.base, aging(m))
            pt.alpha = (pt.alpha * alpha).roundToInt()
            cv.drawPath(p, pt)
            return
        }
        fillInBox(cv, p, box, alpha, if (g.linear) linear(g.angleDeg, g.stops, aging(m)) else radial(g.center, g.r, g.stops, aging(m)))
    }

    // Surfaces

    private fun texture(cv: Canvas, p: Path, t: RadioData.TextureUse, grain: RadioData.Grain?) {
        val tex = data.textures[t.tile] ?: return
        val tw = tex.w * t.scale
        val th = tex.h * t.scale
        val bmp = tiles?.tile(t.tile, max(1, (tw * k).roundToInt()), max(1, (th * k).roundToInt())) ?: return
        val shader = BitmapShader(bmp, Shader.TileMode.REPEAT, Shader.TileMode.REPEAT)
        // The tile's space, placed in the radio's units: translate by `shift`, then rotate, then mirror (§2.4).
        val m = Matrix()
        m.setScale((tw / bmp.width).toFloat(), (th / bmp.height).toFloat())
        if (grain?.mirror == true) m.postScale(-1f, 1f)
        m.postRotate((grain?.angleDeg ?: 0.0).toFloat())
        val shift = grain?.shift ?: listOf(0.0, 0.0)
        m.postTranslate(shift[0].toFloat(), shift[1].toFloat())
        shader.setLocalMatrix(m)
        val pt = paint()
        pt.shader = shader
        pt.alpha = (t.opacity.coerceIn(0.0, 1.0) * 255).roundToInt()
        when (t.blend) {
            "multiply" -> pt.blendMode = BlendMode.MULTIPLY
            "screen" -> pt.blendMode = BlendMode.SCREEN
        }
        cv.drawPath(p, pt)
    }

    /** A sheen: a band or a spot, or a crescent (the shape less a copy of itself moved by `offset`, §2.3). */
    fun gloss(cv: Canvas, l: RadioData.Layer, s: RadioData.Sheen) {
        val p = path(l)
        val b = box(l)
        when (s.kind) {
            "spot" -> fillInBox(cv, p, b, s.opacity.toFloat(), radial(s.center, s.r, listOf(0.0 to "#ffffff", 1.0 to "#ffffff00")))
            "crescent" -> {
                val nb = numberBox(l)
                val pad = (s.soft * 3).toFloat() + 2f
                val bounds = RectF(b.left - pad, b.top - pad, b.right + pad, b.bottom + pad)
                cv.saveLayer(bounds, null)
                fillInBox(cv, p, b, s.opacity.toFloat(), linear(s.angleDeg, listOf(0.0 to "#ffffff", s.at to "#ffffff00")))
                // The moved copy, softened, cut out (the web's luminance mask; Apple's destinationOut).
                val cut = paint()
                cut.color = android.graphics.Color.BLACK
                cut.xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_OUT)
                if (s.soft > 0) cut.maskFilter = blurMask(s.soft)
                cv.save()
                cv.translate((s.offset[0] * nb.width()).toFloat(), (s.offset[1] * nb.height()).toFloat())
                cv.drawPath(p, cut)
                cv.restore()
                cv.restore()
            }
            else -> fillInBox(
                cv, p, b, s.opacity.toFloat(),
                linear(s.angleDeg, listOf(max(0.0, s.at - s.width) to "#ffffff00", s.at to "#ffffff", min(1.0, s.at + s.width) to "#ffffff00")),
            )
        }
    }

    /** A stroke of the layer's outline, moved and softened, inside the shape: the bevel and the rubbed edge. */
    private fun line(cv: Canvas, p: Path, clip: Path, color: String, opacity: Double, width: Double, offset: Double, blur: Double) {
        if (opacity <= 0) return
        val pt = paint()
        pt.style = Paint.Style.STROKE
        pt.strokeWidth = width.toFloat()
        pt.color = hexColor(color, alpha = opacity.toFloat())
        if (blur > 0) pt.maskFilter = blurMask(blur)
        cv.withClip(clip) {
            translate(offset.toFloat(), offset.toFloat())
            drawPath(p, pt)
        }
    }

    /** Lit from the upper left, shaded at the lower right (§2.4): a soft roll, then the molding's crisp edges. */
    private fun bevel(cv: Canvas, l: RadioData.Layer, b: RadioData.Bevel) {
        val p = path(l)
        val clip = clipPath(l)
        val s = if (b.inset) -1.0 else 1.0
        val cw = max(1.5, b.w * 0.3)
        line(cv, p, clip, "#ffffff", b.hi * 0.75, b.w, s * b.w * 0.55, b.w / 3)
        line(cv, p, clip, "#000000", b.lo * 0.75, b.w, -s * b.w * 0.55, b.w / 3)
        line(cv, p, clip, "#ffffff", min(1.0, b.hi * 1.3), cw, s * cw / 2, 0.0)
        line(cv, p, clip, "#000000", min(1.0, b.lo * 1.2), cw, -s * cw / 2, 0.0)
        if (b.spec > 0) line(cv, p, clip, "#ffffff", b.spec, max(1.0, cw * 0.5), s * (cw + b.w * 0.25), 0.0)
    }

    private fun circle(cx: Double, cy: Double, r: Double): Path =
        Path().apply { addCircle(cx.toFloat(), cy.toFloat(), r.toFloat(), Path.Direction.CW) }

    private fun circleBox(cx: Double, cy: Double, r: Double) = RectF((cx - r).toFloat(), (cy - r).toFloat(), (cx + r).toFloat(), (cy + r).toFloat())

    /** A painted surface: gradient, textures, sheens, wear, bevel, and the dim of a dark room. */
    fun surface(cv: Canvas, l: RadioData.Layer) {
        val o = l.opacity
        if (o != null && o < 1) {
            // Group opacity, as SVG's <g opacity>: drawn whole in a layer laid down at `o`, so a texture multiplies against
            // an opaque fill (the Apple port's finding).
            cv.saveLayerAlpha(null, (o * 255).roundToInt())
            surfaceBody(cv, l)
            cv.restore()
        } else {
            surfaceBody(cv, l)
        }
    }

    private fun surfaceBody(cv: Canvas, l: RadioData.Layer) {
        val p = path(l)
        val b = box(l)
        val m = l.material?.let { data.materials[it] }
        fill(cv, p, b, m)
        if (!look.plain && m != null) {
            if (m.textures.isNotEmpty()) {
                cv.withClip(p) { for (t in m.textures) texture(this, p, t, l.grain) }
            }
            for (s in m.sheens) gloss(cv, l, s)
        }
        if (!look.plain) for (w in l.wear) when (w.kind) {
            "edge" -> line(cv, p, clipPath(l), "#f6dcae", w.strength, w.width * 2, 0.0, w.width / 2)
            "fade" -> fillInBox(cv, p, b, w.strength.toFloat(), linear(180.0, listOf(0.0 to "#f0dcb4", w.from to "#f0dcb400")))
            "ring" -> {
                val ctl = w.around?.let { controls[it] }
                if (ctl != null) {
                    val rr = ctl.r + w.width
                    cv.withClip(clipPath(l)) {
                        fillInBox(
                            this, circle(ctl.at[0], ctl.at[1], rr), circleBox(ctl.at[0], ctl.at[1], rr), w.strength.toFloat(),
                            radial(listOf(0.5, 0.5), 0.5, listOf(ctl.r / rr * 0.9 to "#f6dcae00", ctl.r / rr * 1.05 to "#f6dcae", 1.0 to "#f6dcae00")),
                        )
                    }
                }
            }
        }
        l.bevel?.let { bevel(cv, l, it) }
        val amb = l.darkAmbient
        if (look.dark && amb != null && amb < 1) {
            val pt = paint()
            pt.color = hexColor(l.darkTint ?: "#000000", alpha = (1 - amb).toFloat())
            cv.drawPath(p, pt)
        }
    }

    // Layers

    /** One layer of the body (lamp and scale are drawn live). */
    fun layer(cv: Canvas, l: RadioData.Layer) {
        cv.withSave {
            l.clip?.let { id -> shapes[id]?.let { clipPath(clipPath(it)) } }
            layerBody(this, l)
        }
    }

    private fun layerBody(cv: Canvas, l: RadioData.Layer) {
        when (l.kind) {
            "shadow" -> l.d?.let { d ->
                val pt = paint()
                pt.color = hexColor("#000000", alpha = (l.opacity ?: 1.0).toFloat())
                if (l.blur > 0) pt.maskFilter = blurMask(l.blur)
                cv.withTranslation(l.offset[0].toFloat(), l.offset[1].toFloat()) { drawPath(RadioShapes.path(d, false), pt) }
            }
            "group" -> {
                cv.saveLayerAlpha(null, ((l.opacity ?: 1.0) * 255).roundToInt())
                for (x in l.layers) layer(cv, x)
                cv.restore()
            }
            "glass" -> {
                val m = l.material?.let { data.materials[it] }
                if (m != null && !look.plain) fill(cv, path(l), box(l), m)
                if (!look.plain) for (s in l.highlight) gloss(cv, l, s)
                l.bevel?.let { bevel(cv, l, it) }
            }
            "fretwork" -> {
                val cloth = l.cloth?.let { id -> radio.layers.firstOrNull { it.id == id } }
                if (cloth != null && l.d != null) {
                    val pt = paint()
                    pt.color = hexColor("#000000", alpha = 0.6f)
                    pt.maskFilter = blurMask(5.0)
                    val holes = RadioShapes.path(l.d, true)
                    cv.withClip(clipPath(cloth)) {
                        translate(5f, 9f)
                        drawPath(holes, pt)
                    }
                }
                surface(cv, l)
            }
            // Trim (§2.4): a shared part set once at `deg`, never moved, with no hit area, focus or label.
            "part" -> cv.withTranslation(l.at[0].toFloat(), l.at[1].toFloat()) { part(this, l.part, l.r / 100, l.r / 100, l.deg) }
            "lamp", "scale" -> Unit
            else -> surface(cv, l)
        }
    }

    // Live parts

    /** The lamp's warm spill over its window (§2.5), at full strength; the caller lays it down at the lamp's level. */
    fun lampSpill(cv: Canvas, l: RadioData.Layer) {
        val spill = l.spill?.let { shapes[it] } ?: return
        val nb = numberBox(spill)
        if (nb.width() <= 0 || nb.height() <= 0) return
        val cx = (l.at[0] - nb.left) / nb.width()
        val cy = (l.at[1] - nb.top) / nb.height()
        val r = max(0.6, (l.r * 2.4) / max(nb.width(), nb.height()))
        fillInBox(cv, path(spill), box(spill), 0.85f, radial(listOf(cx, cy), r, listOf(0.0 to "#fff4c8", 0.3 to "#ffd57e", 0.75 to "#f0a040a0", 1.0 to "#9a5418c0")))
    }

    /** The lamp's halo over the cabinet; the caller screens it at the lamp's level. */
    fun lampHalo(cv: Canvas, l: RadioData.Layer) {
        if (look.plain) return
        val m = data.materials["lamp-warm"] ?: return
        val glow = if (look.dark) data.numbers.darkGlow else 1.0
        cv.withSave {
            l.haloClip?.let { id -> shapes[id]?.let { clipPath(clipPath(it)) } }
            fillInBox(
                this, circle(l.at[0], l.at[1], l.haloR), circleBox(l.at[0], l.at[1], l.haloR), min(1.0, 0.5 * glow).toFloat(),
                radial(listOf(0.5, 0.5), 0.5, listOf(0.0 to m.base, 0.35 to m.base + "66", 1.0 to m.base + "00")),
            )
        }
    }

    private fun scalePoint(l: RadioData.Layer, t: Double, rr: Double): FloatArray {
        if (l.shape == "line") return floatArrayOf((l.from[0] + (l.to[0] - l.from[0]) * t).toFloat(), (l.from[1] + (l.to[1] - l.from[1]) * t).toFloat())
        val a = (l.fromDeg + (l.toDeg - l.fromDeg) * t) * Math.PI / 180
        return floatArrayOf((l.c[0] + rr * sin(a)).toFloat(), (l.c[1] - rr * cos(a)).toFloat())
    }

    /** The printed scale (the one place a radio prints words, every word from `radioSpec`) and its needle. */
    fun scale(cv: Canvas, l: RadioData.Layer, marks: List<RadioSpec.Mark>, needle: Double) {
        cv.withSave {
            l.clip?.let { id -> shapes[id]?.let { clipPath(clipPath(it)) } }
            scaleBody(this, l, marks, needle)
        }
    }

    private fun scaleBody(cv: Canvas, l: RadioData.Layer, marks: List<RadioSpec.Mark>, needle: Double) {
        val inkHex = data.materials[l.ink]?.base ?: "#000000"
        // High contrast (§7.2): black ink, or white on a dark face (the web's channel sum under 383).
        val face = rgba(data.materials[l.face]?.base ?: "#ffffff")
        val plainInk = if ((face[0] + face[1] + face[2]) * 255 < 383) android.graphics.Color.WHITE else android.graphics.Color.BLACK
        val ink = if (look.plain) plainInk else hexColor(inkHex)
        val tick = paint().apply { color = ink; style = Paint.Style.STROKE; strokeWidth = 3f; strokeCap = Paint.Cap.ROUND }
        val solid = paint().apply { color = ink }
        for (m in marks) {
            if (l.shape == "line") {
                val p = scalePoint(l, m.at, 0.0)
                cv.drawRect(p[0] - 1.5f, p[1] - l.tick.toFloat(), p[0] + 1.5f, p[1], solid)
            } else {
                val a = scalePoint(l, m.at, l.r)
                val b = scalePoint(l, m.at, l.r + l.tick)
                cv.drawLine(a[0], a[1], b[0], b[1], tick)
            }
        }
        // §2.6: the labels RadioDial places (the web's dialLabels): numerals upright on their ticks, dial names turned to
        // the arc's tangent, tracked wide, in League Gothic or Jost, sized in the radio's units; the baseline half the cap
        // height below the label's center, as js/radio.js sets it. Android spaces letters half before and half after each
        // glyph, so a centered label needs no shift.
        val text = paint().apply {
            color = ink
            textSize = l.size.toFloat()
            textAlign = Paint.Align.CENTER
        }
        val withScale = if (radio.scale?.size == l.size) radio else radio.copy(layers = radio.layers.map { if (it.kind == "scale") l else it })
        for (lb in RadioDial.labels(withScale, marks)) {
            text.typeface = if (lb.font == "dial-geo") type?.dialGeo else type?.dial
            text.letterSpacing = lb.tracking.toFloat()
            cv.withSave {
                translate(lb.x.toFloat(), lb.y.toFloat())
                if (lb.rot != 0.0) rotate(lb.rot.toFloat())
                drawText(lb.text, 0f, (lb.h / 2).toFloat(), text)
            }
        }
        val nd = l.needle
        if (nd != null) {
            val ncol = paint().apply { color = if (look.plain) plainInk else hexColor(nd.material?.let { data.materials[it]?.base } ?: inkHex) }
            val w = nd.width.toFloat()
            val len = nd.len.toFloat()
            cv.withSave {
                if (l.shape == "arc") {
                    translate(nd.pivot[0].toFloat(), nd.pivot[1].toFloat())
                    rotate((l.fromDeg + (l.toDeg - l.fromDeg) * needle).toFloat())
                    drawRoundRect(-w / 2, -len, w / 2, 0f, w / 2, w / 2, ncol)
                    nd.hub?.let { drawCircle(0f, 0f, it.toFloat(), ncol) }
                } else {
                    translate(((l.to[0] - l.from[0]) * needle).toFloat(), 0f)
                    val x = l.from[0].toFloat()
                    val y = nd.y.toFloat()
                    drawRoundRect(x - w / 2, y - len / 2, x + w / 2, y + len / 2, w / 2, w / 2, ncol)
                }
            }
        }
    }

    /** A part's layers around its own origin; those not `fixed` turn by [deg] (§2.5). */
    private fun part(cv: Canvas, name: String?, sx: Double, sy: Double, deg: Double) {
        val layers = name?.let { data.parts[it] } ?: return
        val sub = RadioPainter(data, radio.copy(layers = layers), look, tiles, type, k * sqrt(sx * sy).toFloat())
        cv.withScale(sx.toFloat(), sy.toFloat()) {
            for (l in layers) {
                if (l.fixed || deg == 0.0) sub.layer(this, l) else withRotation(deg.toFloat()) { sub.layer(this, l) }
            }
        }
    }

    /**
     * One control as drawn for its state: a knob at its angle, a button up or latched, the eye, the clock. [onBody]: over a
     * rendered body (§2.9) whose fixed parts are already in the render, only what moves is drawn: a button its press, the
     * eye its green sector, the clock its hands.
     */
    fun control(
        cv: Canvas, ctl: RadioData.Control, deg: Double, down: Boolean, eye: RadioSpec.Eye?, hands: RadioSpec.Hands?, lifted: Boolean,
        onBody: Boolean = false,
    ) {
        cv.save()
        cv.translate(ctl.at[0].toFloat(), ctl.at[1].toFloat())
        when (ctl.kind) {
            // A knob's part by r/100; a thumbwheel's or toggle's in a 200-unit box by w/200 and h/200 (§5).
            "knob", "thumbwheel", "toggle" ->
                if (ctl.r > 0) part(cv, ctl.part, ctl.r / 100, ctl.r / 100, deg) else part(cv, ctl.part, ctl.w / 200, ctl.h / 200, deg)
            "button" -> {
                if (down && !onBody) cv.translate(0f, 7f)
                if (!onBody) part(cv, ctl.part, ctl.w / 100, ctl.h / 100, 0.0)
                if (down) {
                    val shade = paint().apply { color = hexColor("#000000", alpha = 0.16f) }
                    cv.drawRoundRect((-ctl.w / 2).toFloat(), (-ctl.h / 2).toFloat(), (ctl.w / 2).toFloat(), (ctl.h / 2).toFloat(), 8f, 8f, shade)
                }
            }
            "eye" -> {
                val s = ctl.r / 100
                if (!onBody) part(cv, ctl.part, s, s, 0.0)
                cv.save()
                cv.scale(s.toFloat(), s.toFloat())
                val disc = circle(0.0, 0.0, 72.0)
                val discBox = circleBox(0.0, 0.0, 72.0)
                fill(cv, disc, discBox, data.materials["eye-green"], alpha = if (eye?.on == true) 1f else 0.14f)
                val w = (eye?.wedgeDeg ?: ctl.maxDeg) / 2
                val r = 72.0
                fun pt(d: Double, kk: Double = 1.0) = floatArrayOf((kk * r * sin(d * Math.PI / 180)).toFloat(), (-kk * r * cos(d * Math.PI / 180)).toFloat())
                val wedge = Path()
                wedge.moveTo(0f, 0f)
                pt(-w).let { wedge.lineTo(it[0], it[1]) }
                val c = pt(0.0, 1.3)
                val e = pt(w)
                wedge.quadTo(c[0], c[1], e[0], e[1])
                wedge.close()
                cv.drawPath(wedge, paint().apply { color = hexColor("#03160a") })
                cv.drawCircle(0f, 0f, 24f, paint().apply { color = hexColor("#0b0a08") })
                if (!look.plain && !onBody) fillInBox(cv, disc, discBox, 0.25f, radial(listOf(0.35, 0.3), 0.4, listOf(0.0 to "#ffffff", 1.0 to "#ffffff00")))
                cv.restore()
            }
            "clock" -> {
                val s = ctl.r / 100
                if (!onBody) part(cv, ctl.part, s, s, 0.0)
                val hour = ctl.hour
                val minute = ctl.minute
                if (hour != null && minute != null) {
                    val col = if (look.plain) android.graphics.Color.BLACK else hexColor(ctl.handMaterial?.let { data.materials[it]?.base } ?: "#000000")
                    fun hand(h: RadioData.Hand, d: Double, alpha: Float) {
                        val pt = paint().apply { color = col; this.alpha = (alpha * 255).roundToInt(); maskFilter = blurMask(1.0) }
                        cv.withRotation(d.toFloat()) {
                            drawRoundRect((-h.w / 2).toFloat(), (-h.len).toFloat(), (h.w / 2).toFloat(), (h.w * 1.5).toFloat(), (h.w / 2).toFloat(), (h.w / 2).toFloat(), pt)
                        }
                    }
                    // The hands' shadows turn with the hands (the web's R3b frames left them at twelve; fixed with this port).
                    cv.withTranslation(3f, 5f) {
                        hand(hour, hands?.hourDeg ?: 0.0, 0.25f)
                        hand(minute, hands?.minuteDeg ?: 0.0, 0.25f)
                    }
                    hand(hour, hands?.hourDeg ?: 0.0, 1f)
                    hand(minute, hands?.minuteDeg ?: 0.0, 1f)
                    cv.drawCircle(0f, 0f, 10f, paint().apply { color = col })
                    if (!look.plain && !onBody) {
                        val rr = 90 * s
                        fillInBox(cv, circle(0.0, 0.0, rr), circleBox(0.0, 0.0, rr), 0.45f, radial(listOf(0.32, 0.26), 0.45, listOf(0.0 to "#ffffff", 1.0 to "#ffffff00")))
                    }
                }
            }
        }
        cv.restore()
        if (lifted) {
            // Ten-foot focus and a keyboard's focus: the control lifts a shade (RADIOS-DESIGN §10.3).
            val r = when {
                ctl.kind == "button" -> max(ctl.w, ctl.h) / 2 + 8
                ctl.r > 0 -> ctl.r * 1.12
                else -> max(ctl.w, ctl.h) / 2 * 1.06
            }
            val pt = paint().apply { color = hexColor("#ffffff", alpha = 0.22f); blendMode = BlendMode.SCREEN }
            cv.drawCircle(ctl.at[0].toFloat(), ctl.at[1].toFloat(), r.toFloat(), pt)
        }
    }

    companion object {
        /**
         * The body's layers in [range], painted into a new bitmap [w] x [h] pixels: drawn once per size and look (§7.4), off
         * the main thread.
         */
        fun body(data: RadioData, radio: RadioData.Radio, look: RadioLook, tiles: RadioTiles?, type: RadioType?, range: IntRange, w: Int, h: Int): Bitmap {
            val bmp = createBitmap(max(1, w), max(1, h))
            if (range.isEmpty()) return bmp
            val cv = Canvas(bmp)
            val k = w / radio.viewBox[0].toFloat()
            cv.scale(k, h / radio.viewBox[1].toFloat())
            val painter = RadioPainter(data, radio, look, tiles, type, k)
            for (i in range) radio.layers.getOrNull(i)?.let { painter.layer(cv, it) }
            return bmp
        }

        /** The whole radio for one spec in one bitmap, the order RadioView lays it down in: renders and frames. */
        fun whole(data: RadioData, radio: RadioData.Radio, look: RadioLook, tiles: RadioTiles?, type: RadioType?, spec: RadioSpec.Out, w: Int, h: Int): Bitmap {
            val bmp = createBitmap(max(1, w), max(1, h))
            val cv = Canvas(bmp)
            val k = w / radio.viewBox[0].toFloat()
            cv.scale(k, h / radio.viewBox[1].toFloat())
            val painter = RadioPainter(data, radio, look, tiles, type, k)
            for (l in radio.layers) when (l.kind) {
                "lamp" -> if (spec.lamp.level > 0) {
                    cv.saveLayerAlpha(null, (spec.lamp.level * 255).roundToInt())
                    painter.lampSpill(cv, l)
                    cv.restore()
                    cv.saveLayer(null, Paint().apply { alpha = (spec.lamp.level * 255).roundToInt(); blendMode = BlendMode.SCREEN })
                    painter.lampHalo(cv, l)
                    cv.restore()
                }
                "scale" -> painter.scale(cv, l, spec.scale.marks, spec.needle)
                else -> painter.layer(cv, l)
            }
            for (ctl in radio.controls) {
                painter.control(
                    cv, ctl, spec.controls[ctl.id]?.deg ?: 0.0, spec.buttons[ctl.id]?.down == true,
                    if (ctl.kind == "eye") spec.eye else null, if (ctl.kind == "clock") spec.clockHands else null, false,
                )
            }
            return bmp
        }
    }
}
