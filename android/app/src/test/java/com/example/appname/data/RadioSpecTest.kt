package com.example.appname.data

import java.io.File
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The period radios' Kotlin port held to the web's own cases (Decision 093, RADIOS-DESIGN §9.1):
 * catalog/tests/golden/radio_spec.json and design-radios.json, both read straight from the repo, as js/radio.test.js
 * and RadioSpecTests.swift read them. Numbers within the file's tolerance; strings, booleans, nulls and array lengths
 * exactly; an absent key and a null are the same.
 *
 * Negative controls: a pairing row moved (1934 to 1935), eyeFullS changed and a comparator that must see a difference run
 * on every pass below. The guest rule is a source mutant, seen to fail by hand on 2026-11-28: deleting the
 * `if (caps.guest) out = out.copy(role = Role.Readout)` line of the power branch in RadioSpec.kt failed the four
 * "guest" cases (`cathedral: guest $.controls.power.role: "control", wanted "readout"`), and the file was put back. So
 * was the R6a `power` label rule on 2026-11-29 (R6c): without `c.verb == "power-volume"` in `settable`, 36 cases failed
 * (`boxset: idle $.controls.power.label: "Power and volume", wanted "Power"`).
 */
class RadioSpecTest {
    private val golden = Json.parseToJsonElement(File("../../catalog/tests/golden/radio_spec.json").readText()) as JsonObject
    private val pairing = (golden["pairing"] as JsonArray).map { it as JsonObject }
    private val cases = (golden["cases"] as JsonArray).map { it as JsonObject }
    private val tolerance = (golden["tolerance"] as JsonPrimitive).doubleOrNull ?: 0.01
    private val data = RadioData.parse(File("../../design-radios.json").readText())

    private fun p(e: JsonElement?) = e as? JsonPrimitive
    private fun num(e: JsonElement?) = p(e)?.takeIf { !it.isString }?.doubleOrNull
    private fun int(e: JsonElement?) = num(e)?.toInt()
    private fun str(e: JsonElement?) = p(e)?.takeIf { it.isString }?.content
    private fun bool(e: JsonElement?) = p(e)?.takeIf { !it.isString }?.booleanOrNull

    private fun item(o: JsonObject) = RadioSpec.Item(
        year = int(o["year"]), date = str(o["date"]),
        held = (o["held"] as? JsonObject)?.let { RadioSpec.Item.Held(str(it["radio"]) ?: "", int(it["year"])) },
    )

    private fun prefs(o: JsonObject) = RadioSpec.Prefs(bool(o["on"]) ?: false, str(o["pin"]) ?: "", str(o["last"]) ?: "")

    private fun state(o: JsonObject): RadioSpec.State {
        val caps = o["caps"] as? JsonObject ?: JsonObject(emptyMap())
        val sl = o["sleep"] as? JsonObject
        val clock = o["clock"] as? JsonObject
        return RadioSpec.State(
            phase = RadioSpec.Phase.entries.firstOrNull { it.name.lowercase() == str(o["phase"]) } ?: RadioSpec.Phase.Idle,
            online = bool(o["online"]) ?: true,
            position = num(o["position"]) ?: 0.0,
            duration = num(o["duration"]),
            ahead = num(o["ahead"]),
            band = str(o["band"]) ?: "episode",
            live = bool(o["live"]) ?: false,
            stations = (o["stations"] as? JsonArray)?.mapNotNull { str(it) },
            station = int(o["station"]),
            volume = num(o["volume"]),
            caps = RadioSpec.Caps(bool(caps["volumeSettable"]) ?: false, bool(caps["levelAvailable"]) ?: false, bool(caps["remote"]) ?: false, bool(caps["guest"]) ?: false),
            level = bool(o["level"]),
            sleep = if (sl == null) RadioSpec.Sleep() else RadioSpec.Sleep(
                choice = when {
                    str(sl["choice"]) == "end" -> "end"
                    int(sl["choice"]) != null -> int(sl["choice"]).toString()
                    else -> "off"
                },
                remaining = num(sl["remaining"]), fade = num(sl["fade"]) ?: 1.0,
            ),
            clockH = int(clock?.get("h")) ?: 0,
            clockM = int(clock?.get("m")) ?: 0,
            year = int(o["year"]),
        )
    }

    // The outputs as JSON, in the golden's field names.
    private fun n(v: Double?): JsonElement = v?.let { JsonPrimitive(it) } ?: JsonNull
    private fun s(v: String?): JsonElement = v?.let { JsonPrimitive(it) } ?: JsonNull
    private fun value(v: RadioSpec.Value?): JsonElement = when (v) {
        null -> JsonNull
        is RadioSpec.Value.Number -> JsonPrimitive(v.n)
        is RadioSpec.Value.Bool -> JsonPrimitive(v.b)
        is RadioSpec.Value.Text -> JsonPrimitive(v.s)
    }
    private fun role(r: RadioSpec.Role) = JsonPrimitive(r.name.lowercase())

    private fun json(pr: RadioSpec.Pairing) = JsonObject(mapOf("radio" to s(pr.radio), "year" to n(pr.year?.toDouble())))

    fun json(o: RadioSpec.Out?): JsonElement = if (o == null) JsonNull else JsonObject(
        mapOf(
            "radio" to s(o.radio),
            "label" to s(o.label),
            "lamp" to JsonObject(mapOf("level" to n(o.lamp.level), "fadeMs" to n(o.lamp.fadeMs))),
            "eye" to (o.eye?.let { JsonObject(mapOf("on" to JsonPrimitive(it.on), "wedgeDeg" to n(it.wedgeDeg))) } ?: JsonNull),
            "scale" to JsonObject(
                mapOf(
                    "band" to s(o.scale.band),
                    "marks" to JsonArray(o.scale.marks.map { JsonObject(mapOf("at" to n(it.at), "text" to s(it.text))) }),
                ),
            ),
            "needle" to n(o.needle),
            "controls" to JsonObject(
                o.controls.mapValues { (_, c) ->
                    JsonObject(
                        mapOf(
                            "deg" to n(c.deg), "detent" to s(c.detent), "role" to role(c.role), "value" to value(c.value),
                            "valueText" to s(c.valueText), "label" to s(c.label),
                        ),
                    )
                },
            ),
            "buttons" to JsonObject(o.buttons.mapValues { (_, b) -> JsonObject(mapOf("text" to s(b.text), "down" to JsonPrimitive(b.down), "role" to role(b.role))) }),
            "clockHands" to JsonObject(mapOf("hourDeg" to n(o.clockHands.hourDeg), "minuteDeg" to n(o.clockHands.minuteDeg))),
        ),
    )

    private fun isBool(v: JsonPrimitive) = !v.isString && (v.content == "true" || v.content == "false")

    /** The first difference between [got] and [want], as a path and the two values; null when equal. */
    fun difference(got: JsonElement?, want: JsonElement?, path: String = "$"): String? {
        val g = if (got is JsonNull) null else got
        val w = if (want is JsonNull) null else want
        return when {
            g == null && w == null -> null
            g is JsonObject && w is JsonObject -> (g.keys + w.keys).sorted().firstNotNullOfOrNull { difference(g[it], w[it], "$path.$it") }
            g is JsonArray && w is JsonArray ->
                if (g.size != w.size) "$path: ${g.size} items, wanted ${w.size}"
                else g.indices.firstNotNullOfOrNull { difference(g[it], w[it], "$path[$it]") }
            g is JsonPrimitive && w is JsonPrimitive -> when {
                g.isString || w.isString -> if (g.isString == w.isString && g.content == w.content) null else "$path: $g, wanted $w"
                isBool(g) != isBool(w) -> "$path: $g, wanted $w"
                isBool(g) -> if (g.content == w.content) null else "$path: $g, wanted $w"
                else -> {
                    val a = g.doubleOrNull
                    val b = w.doubleOrNull
                    if (a != null && b != null && kotlin.math.abs(a - b) <= tolerance) null else "$path: $g, wanted $w"
                }
            }
            else -> "$path: $g, wanted $w"
        }
    }

    /** Every case that fails against [d], by name and first difference. */
    private fun failures(d: RadioData): List<String> {
        val pairs = pairing.mapNotNull { c ->
            val got = RadioSpec.pairRadio(d, item(c["item"] as JsonObject), prefs(c["prefs"] as JsonObject))
            difference(json(got), c["want"])?.let { "${str(c["name"])} $it" }
        }
        val specs = cases.mapNotNull { c ->
            val got = RadioSpec.radioSpec(d, str(c["radio"]) ?: "", state(c["state"] as JsonObject))
            difference(json(got), c["want"])?.let { "${str(c["name"])} $it" }
        }
        return pairs + specs
    }

    @Test fun theFilesAreThere() {
        assertTrue("radio_spec.json was not read from the repo", pairing.size >= 20 && cases.size >= 100)
        assertNotNull("design-radios.json did not parse", data)
        assertEquals(listOf("boxset", "cathedral", "tombstone", "console", "tabletop", "clock", "transistor"), data!!.set)
        assertEquals("tabletop", data.fallback)
        assertEquals("${pairing.size} pairing, ${cases.size} spec cases", 34 to 267, pairing.size to cases.size)
    }

    /** R6a: the battery set's toggle carries `power` alone, so it is "Power" even where volume can be set. */
    @Test fun aPowerToggleIsNeverPowerAndVolume() {
        val s = RadioSpec.State(phase = RadioSpec.Phase.Playing, volume = 0.5, caps = RadioSpec.Caps(volumeSettable = true))
        assertEquals("Power", RadioSpec.radioSpec(data!!, "boxset", s)?.controls?.get("power")?.label)
        assertEquals("Power and volume", RadioSpec.radioSpec(data, "transistor", s)?.controls?.get("power")?.label)
    }

    @Test fun everyGoldenCasePasses() {
        val bad = failures(data!!)
        assertTrue("${bad.size} failing:\n" + bad.take(6).joinToString("\n"), bad.isEmpty())
        println("[RadioSpecTest] ${pairing.size} pairing + ${cases.size} spec cases pass")
    }

    @Test fun aMovedPairingRowFailsTheGoldens() {
        val d = data!!
        val i = d.rows.indexOfFirst { it.to == 1934 }
        assertTrue(i >= 0)
        val moved = d.copy(rows = d.rows.toMutableList().also { it[i] = it[i].copy(to = 1935) })
        assertFalse("a moved row passed every golden", failures(moved).isEmpty())
    }

    @Test fun aChangedEyeFullSFailsTheGoldens() {
        val d = data!!
        assertFalse("a changed eyeFullS passed every golden", failures(d.copy(numbers = d.numbers.copy(eyeFullS = 25.0))).isEmpty())
    }

    @Test fun theComparatorSeesADifference() {
        val c = cases.first { str(it["radio"]) == "tombstone" && (str(it["name"]) ?: "").endsWith("playing") }
        val want = c["want"] as JsonObject
        assertNull(difference(want, want))
        val eye = want["eye"] as JsonObject
        val movedEye = JsonObject(eye + ("wedgeDeg" to JsonPrimitive((num(eye["wedgeDeg"]) ?: 0.0) + 0.02)))
        assertNotNull("a 0.02 degree change passed", difference(JsonObject(want + ("eye" to movedEye)), want))
        val scale = want["scale"] as JsonObject
        val marks = (scale["marks"] as JsonArray).toMutableList()
        marks[1] = JsonObject((marks[1] as JsonObject) + ("text" to JsonNull))
        val dropped = JsonObject(want + ("scale" to JsonObject(scale + ("marks" to JsonArray(marks)))))
        assertNotNull("a dropped mark label passed", difference(dropped, want))
        assertNotNull("a boolean read as a number", difference(JsonPrimitive(true), JsonPrimitive(1)))
        assertNotNull("a number read as text", difference(JsonPrimitive("1"), JsonPrimitive(1)))
    }

    @Test fun theMenuAndTheKeys() {
        val d = data!!
        assertEquals(
            listOf("Off", "Match the air date", "Battery set", "Cathedral", "Tombstone", "Console", "Tabletop", "Clock radio", "Transistor"),
            RadioSpec.menu(d).map { it.second },
        )
        assertEquals(
            listOf("off", "match", "boxset", "cathedral", "tombstone", "console", "tabletop", "clock", "transistor"),
            RadioSpec.menu(d).map { it.first },
        )
        assertEquals("off", RadioSpec.choice(RadioSpec.Prefs(on = false, pin = "clock"), d))
        assertEquals("match", RadioSpec.choice(RadioSpec.Prefs(on = true, pin = ""), d))
        assertEquals("tombstone", RadioSpec.choice(RadioSpec.Prefs(on = true, pin = "tombstone"), d))
        assertEquals("match", RadioSpec.choice(RadioSpec.Prefs(on = true, pin = "crystal"), d))
        assertEquals(listOf("ed.radio.on", "ed.radio.pin", "ed.radio.last"), listOf(RadioSpec.KEY_ON, RadioSpec.KEY_PIN, RadioSpec.KEY_LAST))
    }

    /** §2.2: every path in the file reads with the grammar, and anything outside it (an arc, a relative command) does not. */
    @Test fun everyPathReadsAndArcsDoNot() {
        val d = data!!
        fun paths(layers: List<RadioData.Layer>): List<String> = layers.flatMap { listOfNotNull(it.d) + paths(it.layers) }
        val all = d.radios.values.flatMap { paths(it.layers) } + d.parts.values.flatMap { paths(it) }
        assertTrue(all.size > 50)
        for (path in all) assertNotNull("unreadable path ${path.take(40)}", RadioPathGrammar.parse(path))
        assertNull(RadioPathGrammar.parse("M 0 0 A 5 5 0 0 1 10 10 Z"))
        assertNull(RadioPathGrammar.parse("M 0 0 l 5 5 Z"))
        assertEquals(5, RadioPathGrammar.parse("M 0 0 L 10 0 Q 10 10 0 10 C 0 5 0 5 0 0 Z")?.size)
    }

    /** §10.3: at ten feet the scale prints at most five marks, in words no smaller than the floor. */
    @Test fun theTenFootScale() {
        val d = data!!.tenFoot(height = 280.0, floor = 15.0)
        for (id in d.set) {
            val radio = d.radios.getValue(id)
            val sc = radio.scale!!
            assertTrue(sc.maxMarks <= 5)
            assertTrue(sc.size * 280.0 / radio.viewBox[1] >= 15.0 - 1e-9)
        }
    }

    @Test fun aNewerFormatDrawsNothing() {
        assertNull(RadioData.parse("""{"v": 2, "set": []}"""))
    }
}
