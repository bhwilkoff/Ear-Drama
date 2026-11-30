package com.example.appname.data

import java.io.File
import kotlin.math.abs
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The dial's printing (RADIOS-DESIGN §2.6) held to the web's own answers: catalog/tests/golden/radio_dial.json, written
 * by tools/radio_dial_golden.mjs from js/radio-core.js, read straight from the repo as RadioDialTests.swift reads it.
 * Names exactly; every label's text, face and arc side exactly and its place within the file's tolerance. Then the web's
 * scale-fit rule measured natively (separating axes, independent of the segment test RadioDial drops with): no label
 * crosses its dial's ground or a tick.
 *
 * Negative controls run on every pass: a label moved one unit, and the naming rule dropped (each label its station's
 * whole name), must each be seen by the comparator; a numeral set on its own tick must cross it.
 */
class RadioDialTest {
    private val golden = Json.parseToJsonElement(File("../../catalog/tests/golden/radio_dial.json").readText()) as JsonObject
    private val cases = (golden["cases"] as JsonArray).map { it as JsonObject }
    private val tolerance = (golden["tolerance"] as JsonPrimitive).doubleOrNull ?: 0.01
    private val data = RadioData.parse(File("../../design-radios.json").readText())!!

    private fun num(e: JsonElement?) = (e as? JsonPrimitive)?.takeIf { !it.isString }?.doubleOrNull ?: Double.NaN
    private fun str(e: JsonElement?) = (e as? JsonPrimitive)?.takeIf { it.isString }?.content

    private fun radio(c: JsonObject): RadioData.Radio {
        val r = data.radios.getValue(str(c["radio"])!!)
        val size = num(c["size"])
        return r.copy(layers = r.layers.map { if (it.kind == "scale") it.copy(size = size) else it })
    }

    private fun marks(c: JsonObject) = (c["marks"] as JsonArray).map { m ->
        m as JsonObject
        RadioSpec.Mark(num(m["at"]), str(m["text"]))
    }

    private fun want(c: JsonObject) = (c["want"] as JsonArray).map { it as JsonObject }

    /** The differences between what the port printed and what the web printed, empty when they agree. */
    private fun diff(got: List<RadioDial.Label>, want: List<JsonObject>): List<String> {
        if (got.size != want.size) return listOf("${got.size} labels ${got.map { it.text }}, wanted ${want.size} ${want.map { str(it["text"]) }}")
        val out = mutableListOf<String>()
        for ((g, w) in got.zip(want)) {
            if (g.text != str(w["text"])) out += "text ${g.text}, wanted ${str(w["text"])}"
            if (g.font != str(w["font"])) out += "${g.text} font ${g.font}, wanted ${str(w["font"])}"
            for ((k, v) in listOf("at" to g.at, "x" to g.x, "y" to g.y, "rot" to g.rot, "w" to g.w, "h" to g.h)) {
                if (abs(v - num(w[k])) > tolerance) out += "${g.text} $k $v, wanted ${num(w[k])}"
            }
            val wa = w["arc"] as? JsonObject
            if ((g.arc == null) != (wa == null)) out += "${g.text} arc ${if (g.arc == null) "none" else "set"}, wanted the other"
            val a = g.arc
            if (a != null && wa != null) {
                if (a.flip != ((wa["flip"] as? JsonPrimitive)?.booleanOrNull ?: false)) out += "${g.text} flip ${a.flip}"
                if (abs(a.a0 - num(wa["a0"])) > tolerance || abs(a.r - num(wa["r"])) > tolerance) out += "${g.text} arc a0/r ${a.a0}/${a.r}"
            }
        }
        return out
    }

    @Test fun goldenIsRead() {
        assertTrue(cases.size >= 100)
    }

    @Test fun dialNamesMatchTheWeb() {
        for (n in (golden["names"] as JsonArray).map { it as JsonObject }) {
            assertEquals("dialName(${str(n["in"])})", str(n["want"]), RadioDial.dialName(str(n["in"])))
        }
    }

    @Test fun labelsMatchTheWeb() {
        val fails = mutableListOf<String>()
        var seen = 0
        for (c in cases) {
            val d = diff(RadioDial.labels(radio(c), marks(c)), want(c))
            if (d.isNotEmpty()) fails += "${str(c["name"])}: ${d.take(4).joinToString("; ")}"
            seen += want(c).size
        }
        assertTrue(fails.take(10).joinToString("\n"), fails.isEmpty())
        assertTrue(seen > 300)
    }

    @Test fun comparatorSeesDrift() {
        val c = cases.first { want(it).size > 1 && str(it["name"])!!.contains("stations") }
        val got = RadioDial.labels(radio(c), marks(c))
        val moved = got.mapIndexed { i, l -> if (i == 0) l.copy(x = l.x + 1) else l }
        assertFalse("a label moved one unit went unseen", diff(moved, want(c)).isEmpty())
        val raw = got.map { l -> l.copy(text = (marks(c).first { it.at == l.at }.text ?: "").uppercase()) }
        assertFalse("a raw station name went unseen", diff(raw, want(c)).isEmpty())
    }

    // The web's no-crossing check (tools/test_radio_scale_fit.mjs), natively.
    private fun axes(q: List<DoubleArray>) = q.indices.map { i -> val p = q[i]; val r = q[(i + 1) % q.size]; doubleArrayOf(p[1] - r[1], r[0] - p[0]) }

    private fun overlap(a: List<DoubleArray>, b: List<DoubleArray>): Boolean {
        for (ax in axes(a) + axes(b)) {
            val pa = a.map { it[0] * ax[0] + it[1] * ax[1] }
            val pb = b.map { it[0] * ax[0] + it[1] * ax[1] }
            if (pa.max() <= pb.min() || pb.max() <= pa.min()) return false
        }
        return true
    }

    private fun crossings(r: RadioData.Radio, labels: List<RadioDial.Label>, marks: List<RadioSpec.Mark>): List<String> {
        val sc = r.scale ?: return emptyList()
        val bezel = RadioDial.bezelOf(r, sc)
        val out = mutableListOf<String>()
        for (l in labels) {
            val quads = RadioDial.labelQuads(l)
            if (bezel != null && !quads.all { q -> q.all { RadioDial.inside(it, bezel) } }) out += "${l.text} crosses the dial's edge"
            if (marks.any { m -> quads.any { overlap(it, RadioDial.tickOf(sc, m.at)) } }) out += "${l.text} crosses a tick"
        }
        return out
    }

    @Test fun noLabelCrossesTheBezelOrATick() {
        val fails = mutableListOf<String>()
        for (c in cases) {
            val r = radio(c)
            val x = crossings(r, RadioDial.labels(r, marks(c)), marks(c))
            if (x.isNotEmpty()) fails += "${str(c["name"])}: ${x.take(3).joinToString("; ")}"
        }
        assertTrue(fails.take(10).joinToString("\n"), fails.isEmpty())
        // control: every numeral set on its own tick must be seen crossing it
        val c = cases.first { str(it["name"])!!.startsWith("cathedral episode 1740") }
        val r = radio(c)
        val sc = r.scale!!
        val onTicks = RadioDial.labels(r, marks(c)).map { l -> val p = RadioDial.scalePt(sc, l.at, sc.r + sc.tick / 2); l.copy(x = p[0], y = p[1]) }
        assertTrue("labels on their ticks were not seen crossing", crossings(r, onTicks, marks(c)).size >= onTicks.size)
    }
}
