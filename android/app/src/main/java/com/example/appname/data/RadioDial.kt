package com.example.appname.data

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.sin

/**
 * The dial's printing (RADIOS-DESIGN §2.6), the Kotlin port of `RadioCore.dialName` and `RadioCore.dialLabels` in
 * js/radio-core.js: pure, so RadioDialTest holds it to catalog/tests/golden/radio_dial.json, written by the web's own
 * code (tools/radio_dial_golden.mjs), as RadioDialTests.swift holds the Swift port. Change all three the same day.
 */
object RadioDial {
    data class Arc(val c: List<Double>, val r: Double, val a0: Double, val flip: Boolean)

    /** One printed label in the radio's units; [at] is its mark's place even when an end label slid inward to fit. */
    data class Label(
        val at: Double, val text: String, val x: Double, val y: Double, val rot: Double, val w: Double, val h: Double,
        val font: String, val arc: Arc? = null,
    ) {
        /** The letter spacing, in em: capitals 0.12, numerals 0.06 (§2.6 rule 2). */
        val tracking: Double get() = tracking(text)
    }

    private const val GLYPHS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ &'-."
    private val ADV = mapOf(
        "dial" to doubleArrayOf(354.0, 240.0, 363.0, 352.0, 351.0, 342.0, 342.0, 307.0, 340.0, 342.0, 389.0, 364.0, 358.0, 372.0, 327.0,
            301.0, 363.0, 380.0, 188.0, 212.0, 375.0, 295.0, 484.0, 395.0, 358.0, 352.0, 358.0, 357.0, 338.0, 332.0, 368.0, 362.0, 512.0,
            374.0, 358.0, 316.0, 154.0, 423.0, 151.0, 217.0, 157.0),
        "dial-geo" to doubleArrayOf(625.0, 474.0, 604.0, 576.0, 629.0, 597.0, 614.0, 556.0, 579.0, 614.0, 690.0, 601.0, 691.0, 701.0,
            571.0, 521.0, 791.0, 744.0, 275.0, 276.0, 619.0, 481.0, 843.0, 783.0, 803.0, 578.0, 820.0, 595.0, 579.0, 504.0, 656.0, 690.0,
            1020.0, 608.0, 601.0, 575.0, 300.0, 706.0, 294.0, 215.0, 309.0),
    )
    private val CAP = mapOf("dial" to 0.735, "dial-geo" to 0.7)
    private const val ALLOWED = "ABCDEFGHIJKLMNOPQRSTUVWXYZ&'.-"

    fun fontOf(sc: RadioData.Layer): String = if (sc.font == "dial-geo") "dial-geo" else "dial"

    fun isNumeral(t: String): Boolean = t.isNotEmpty() && t.all { it in '0'..'9' }

    /** A station's dial name: its first word in capitals ("Tonight in 1943" -> TONIGHT); numerals stay numerals. */
    fun dialName(text: String?): String {
        val t = (text ?: "").trim()
        if (isNumeral(t)) return t
        val first = t.split(Regex("\\s+")).firstOrNull() ?: ""
        return first.uppercase(java.util.Locale.ROOT).filter { it in ALLOWED }
    }

    fun tracking(t: String): Double = if (isNumeral(t)) 0.06 else 0.12

    fun labelWidth(t: String, font: String, size: Double): Double {
        val table = ADV[font] ?: ADV.getValue("dial")
        var em = 0.0
        for (ch in t) {
            val i = GLYPHS.indexOf(ch)
            em += if (i < 0) 0.5 else table[i] / 1000
        }
        return (em + tracking(t) * max(0, t.length - 1)) * size
    }

    /** A path's points, curves flattened at 12 steps (the grammar of §2.2: absolute M L C Q Z). */
    fun pathPoints(d: String): List<DoubleArray>? {
        val tk = d.replace(',', ' ').trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
        val pts = mutableListOf<DoubleArray>()
        var i = 0
        var p = doubleArrayOf(0.0, 0.0)
        fun n(k: Int): Double = tk.getOrNull(k)?.toDoubleOrNull() ?: Double.NaN
        while (i < tk.size) {
            when (tk[i]) {
                "M", "L" -> { p = doubleArrayOf(n(i + 1), n(i + 2)); pts.add(p); i += 3 }
                "C" -> {
                    val a = doubleArrayOf(n(i + 1), n(i + 2)); val b = doubleArrayOf(n(i + 3), n(i + 4)); val e = doubleArrayOf(n(i + 5), n(i + 6))
                    for (k in 1..12) {
                        val t = k / 12.0; val u = 1 - t
                        pts.add(DoubleArray(2) { j -> u * u * u * p[j] + 3 * u * u * t * a[j] + 3 * u * t * t * b[j] + t * t * t * e[j] })
                    }
                    p = e; i += 7
                }
                "Q" -> {
                    val a = doubleArrayOf(n(i + 1), n(i + 2)); val e = doubleArrayOf(n(i + 3), n(i + 4))
                    for (k in 1..12) {
                        val t = k / 12.0; val u = 1 - t
                        pts.add(DoubleArray(2) { j -> u * u * p[j] + 2 * u * t * a[j] + t * t * e[j] })
                    }
                    p = e; i += 5
                }
                "Z" -> { i += 1; if (i < tk.size) return pts }
                else -> return null
            }
        }
        return pts
    }

    /** The ground a scale is printed on: the last layer before it in the scale's `face` material (§2.6). */
    fun bezelOf(radio: RadioData.Radio, sc: RadioData.Layer): List<DoubleArray>? {
        val i = radio.layers.indexOfFirst { it.kind == "scale" }
        if (i < 0) return null
        val l = radio.layers.subList(0, i).lastOrNull { it.material == sc.face && (!it.d.isNullOrEmpty() || it.kind == "ellipse") } ?: return null
        if (l.kind == "ellipse") {
            val cx = l.cx ?: 0.0
            val rx = l.rx ?: 0.0
            return List(72) { k -> doubleArrayOf(cx + rx * cos(k * PI / 36), l.cy + l.ry * sin(k * PI / 36)) }
        }
        return pathPoints(l.d ?: "")
    }

    fun scalePt(sc: RadioData.Layer, t: Double, rr: Double = 0.0): DoubleArray {
        if (sc.shape == "line") return doubleArrayOf(sc.from[0] + (sc.to[0] - sc.from[0]) * t, sc.from[1] + (sc.to[1] - sc.from[1]) * t)
        val a = (sc.fromDeg + (sc.toDeg - sc.fromDeg) * t) * PI / 180
        return doubleArrayOf(sc.c[0] + rr * sin(a), sc.c[1] - rr * cos(a))
    }

    fun labelBox(x: Double, y: Double, rot: Double, w: Double, h: Double): List<DoubleArray> {
        val a = rot * PI / 180; val c = cos(a); val s = sin(a); val hw = w / 2; val hh = h / 2
        return listOf(doubleArrayOf(-hw, -hh), doubleArrayOf(hw, -hh), doubleArrayOf(hw, hh), doubleArrayOf(-hw, hh))
            .map { q -> doubleArrayOf(x + q[0] * c - q[1] * s, y + q[0] * s + q[1] * c) }
    }

    /** The quads a label covers: one box, or for a word set along an arc, short boxes each on its own tangent. */
    fun labelQuads(l: Label, inset: Double = 0.0): List<List<DoubleArray>> {
        val arc = l.arc ?: return listOf(labelBox(l.x, l.y, l.rot, l.w + 2 * inset, l.h + 2 * inset))
        val n = max(2, ceil(l.w / (l.h * 0.8)).toInt())
        val span = ((l.w + 2 * inset) / arc.r) * (180 / PI)
        return List(n) { i ->
            val a = arc.a0 + ((i + 0.5) / n - 0.5) * span
            val rad = a * PI / 180
            labelBox(arc.c[0] + arc.r * sin(rad), arc.c[1] - arc.r * cos(rad), if (arc.flip) a + 180 else a, (l.w + 2 * inset) / n + 0.01, l.h + 2 * inset)
        }
    }

    fun inside(pt: DoubleArray, poly: List<DoubleArray>): Boolean {
        var c = false
        var j = poly.size - 1
        for (i in poly.indices) {
            val (xi, yi) = poly[i].let { it[0] to it[1] }
            val (xj, yj) = poly[j].let { it[0] to it[1] }
            if ((yi > pt[1]) != (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c
            j = i
        }
        return c
    }

    private fun cross(o: DoubleArray, a: DoubleArray, b: DoubleArray) = (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    private fun segsMeet(p: DoubleArray, q: DoubleArray, r: DoubleArray, s: DoubleArray): Boolean {
        val d1 = cross(r, s, p); val d2 = cross(r, s, q); val d3 = cross(p, q, r); val d4 = cross(p, q, s)
        return ((d1 > 0) != (d2 > 0)) && ((d3 > 0) != (d4 > 0))
    }

    fun boxesMeet(a: List<DoubleArray>, b: List<DoubleArray>): Boolean {
        for (i in 0 until 4) for (j in 0 until 4) if (segsMeet(a[i], a[(i + 1) % 4], b[j], b[(j + 1) % 4])) return true
        return inside(a[0], b) || inside(b[0], a)
    }

    /** A tick as a thin box (3 units wide, as drawn). */
    fun tickOf(sc: RadioData.Layer, at: Double): List<DoubleArray> {
        val p: DoubleArray
        val q: DoubleArray
        if (sc.shape == "line") {
            val xy = scalePt(sc, at)
            p = doubleArrayOf(xy[0], xy[1] - sc.tick); q = xy
        } else {
            p = scalePt(sc, at, sc.r); q = scalePt(sc, at, sc.r + sc.tick)
        }
        val len = hypot(q[0] - p[0], q[1] - p[1]).let { if (it == 0.0) 1.0 else it }
        val nx = (q[1] - p[1]) / len * 1.5
        val ny = -(q[0] - p[0]) / len * 1.5
        return listOf(doubleArrayOf(p[0] + nx, p[1] + ny), doubleArrayOf(q[0] + nx, q[1] + ny), doubleArrayOf(q[0] - nx, q[1] - ny), doubleArrayOf(p[0] - nx, p[1] - ny))
    }

    /** Where a label sits: numerals upright on their tick, words along an arc's tangent, upright on a line. */
    fun placeLabel(sc: RadioData.Layer, markAt: Double, at: Double, text: String): Label {
        val font = fontOf(sc)
        val w = labelWidth(text, font, sc.size)
        val h = (CAP[font] ?: 0.735) * sc.size
        if (sc.shape == "line") {
            val xy = scalePt(sc, at)
            return Label(markAt, text, xy[0], xy[1] + sc.textDy, 0.0, w, h, font)
        }
        val xy = scalePt(sc, at, sc.textR)
        if (isNumeral(text)) return Label(markAt, text, xy[0], xy[1], 0.0, w, h, font)
        val a0 = sc.fromDeg + (sc.toDeg - sc.fromDeg) * at
        // a word on the lower half of a round dial reads the right way up, its tops toward the center
        val flip = abs(a0) > 90
        return Label(markAt, text, xy[0], xy[1], if (flip) a0 + 180 else a0, w, h, font, Arc(sc.c, sc.textR, a0, flip))
    }

    /** Whether a placed label prints: inside its ground by [inset] and clear of every tick (rule 7). */
    fun labelFits(sc: RadioData.Layer, bezel: List<DoubleArray>?, marks: List<RadioSpec.Mark>, l: Label, inset: Double): Boolean {
        if (bezel != null && !labelQuads(l, inset).all { q -> q.all { inside(it, bezel) } }) return false
        val quads = labelQuads(l)
        return marks.none { mk -> val t = tickOf(sc, mk.at); quads.any { boxesMeet(it, t) } }
    }

    /**
     * The labels a scale prints at its drawn size (§2.6): dial names, placed, dropped when they cross the ground's edge, a
     * tick, or a kept neighbor. The first and last always print where they can: one that would cross the ground's edge
     * slides along the scale toward the center until it fits; the last wins over its neighbor.
     */
    fun labels(radio: RadioData.Radio, marks: List<RadioSpec.Mark>): List<Label> {
        val sc = radio.scale ?: return emptyList()
        val bezel = bezelOf(radio, sc)
        val out = mutableListOf<Label>()
        val gap = sc.size * 0.3
        marks.forEachIndexed { i, m ->
            val raw = m.text ?: return@forEachIndexed
            val text = dialName(raw)
            if (text.isEmpty()) return@forEachIndexed
            var l = placeLabel(sc, m.at, m.at, text)
            val end = i == 0 || i == marks.size - 1
            var k = 1
            while (end && !labelFits(sc, bezel, marks, l, 2.0) && k <= 50) {
                val at = m.at + (if (m.at < 0.5) 1 else -1) * k * 0.01
                l = placeLabel(sc, m.at, at, text)
                k++
            }
            if (!labelFits(sc, bezel, marks, l, 2.0)) return@forEachIndexed
            val prev = out.lastOrNull()
            if (prev != null && labelQuads(prev, gap / 2).any { a -> labelQuads(l).any { b -> boxesMeet(a, b) } }) {
                if (i == marks.size - 1 && out.size > 1) out.removeAt(out.size - 1) else return@forEachIndexed
            }
            out.add(l)
        }
        return out
    }
}
