package com.example.appname.plays

import java.io.File
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.int
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * A scene's production (PLAYS-DESIGN §2.12), held to catalog/tests/golden/production_range.json, the file
 * js/plays.test.js and apple/Tests/ProductionRangeTests.swift read: the cast, Done, Listen Through and the mix
 * hold only the range, a cue outside it is out of the mix, a moved bound drops the range, and an old record is
 * read as it is.
 */
class ProductionRangeTest {
    private val golden = Json.parseToJsonElement(File("../../catalog/tests/golden/production_range.json").readText()).jsonObject
    private val lenient = Json { ignoreUnknownKeys = true }
    private val script = lenient.decodeFromJsonElement(PlayScript.serializer(), golden.getValue("script"))
    private val range = lenient.decodeFromJsonElement(ProductionRange.serializer(), golden.getValue("range"))
    private val heading = golden.getValue("heading").jsonPrimitive.content
    private val expect = golden.getValue("expect").jsonObject
    private val done = golden.getValue("done").jsonObject
    private val sound = ProductionStore.json.decodeFromJsonElement(SoundBlock.serializer(), golden.getValue("sound"))

    private fun strings(a: JsonArray) = a.map { it.jsonPrimitive.content }
    private fun pairs(a: JsonArray) = a.map { it.jsonArray[0].jsonPrimitive.content to it.jsonArray[1].jsonPrimitive.int }
    private fun cast(s: PlayScript) = s.castParts.map { it.id.raw to it.lineCount }

    private fun rangeProduction(chosen: Map<String, String>, withSound: Boolean = false): Production {
        val takes = golden.getValue("takes").jsonArray.map { it.jsonObject }.map { t ->
            take(
                t.getValue("id").jsonPrimitive.content, t.getValue("lineID").jsonPrimitive.content,
                PartID(t.getValue("part").jsonPrimitive.content), t.getValue("frames").jsonPrimitive.int,
                t.getValue("loudness").jsonPrimitive.content.toDouble(), t.getValue("peak").jsonPrimitive.content.toFloat(),
            ).copy(cue = t["cue"]?.jsonPrimitive?.content)
        }
        return Production.create(script, "golden", range, heading).copy(takes = takes, chosen = chosen, sound = if (withSound) sound else null)
    }

    private fun chosenOf(d: JsonObject) = d.getValue("chosen").jsonObject.mapValues { it.value.jsonPrimitive.content }

    /** What failed; empty when every expectation of the golden holds. */
    private fun answers(): List<String> {
        val bad = ArrayList<String>()
        fun want(got: Any?, exp: Any?, name: String) { if (got != exp) bad += "$name: got $got, want $exp" }
        val p0 = Production.create(script, "golden", range, heading)
        want(p0.title, expect.getValue("title").jsonPrimitive.content, "title")
        want(p0.format, expect.getValue("format").jsonPrimitive.int, "format")
        want(p0.range, range, "range stored")
        want(p0.parts.keys.map { it.raw }.sorted(), strings(expect.getValue("parts").jsonArray).sorted(), "parts of the range only")
        val s = p0.scoped(script)
        want(s.lines.map { it.id }, strings(expect.getValue("lineIDs").jsonArray), "line ids")
        val wantCast = pairs(expect.getValue("cast").jsonArray)
        want(script.castParts(range).map { it.id.raw to it.lineCount }, wantCast, "castParts(script, range)")
        want(cast(s), wantCast, "cast of the scoped script")
        want(cast(script), pairs(expect.getValue("wholeCast").jsonArray), "whole cast unchanged")
        want(s.voices to s.minutes, expect.getValue("voices").jsonPrimitive.int to expect.getValue("minutes").jsonPrimitive.int, "voices and minutes are the range's")
        want(Relay.listenPlan(p0, script).map { it.lineID }, strings(expect.getValue("listenBeforeAnyTake").jsonArray), "listen before any take")
        for (k in listOf("before", "after")) {
            val d = done.getValue(k).jsonObject
            val p = rangeProduction(chosenOf(d))
            want(Relay.isComplete(p, script), d.getValue("complete").jsonPrimitive.content.toBoolean(), "$k: Done")
            want(Relay.missingSpeech(p, script), strings(d.getValue("missing").jsonArray), "$k: missing")
            for ((part, lines) in d.getValue("partMissing").jsonObject) {
                want(Relay.missingLines(PartID(part), p, script), strings(lines.jsonArray), "$k: $part missing")
            }
            d["wholeMissing"]?.let { want(Relay.missingSpeech(p.copy(range = null), script), strings(it.jsonArray), "$k: the whole play is not done") }
        }
        val finished = rangeProduction(chosenOf(done.getValue("after").jsonObject), withSound = true)
        want(
            Relay.listenPlan(finished, script).map { it.lineID to if (it is Relay.ListenEntry.TakeEntry) "take" else "voice" },
            golden.getValue("listenAfter").jsonArray.map { it.jsonArray[0].jsonPrimitive.content to it.jsonArray[1].jsonPrimitive.content },
            "listen through after",
        )
        val export = golden.getValue("export").jsonObject
        try {
            val t = MixTimeline.build(script, finished)
            want(t.placements.map { it.lineID }, strings(export.getValue("voice").jsonArray), "export voice lines")
            want(t.sounds.map { it.soundID }, strings(export.getValue("sounds").jsonArray), "export sounds")
            want(t.sounds.map { it.slotID }, listOf("S1"), "export sound slots")
        } catch (e: Exception) {
            bad += "export threw ${e::class.simpleName}"
        }
        val rec = Relay.take(PartID("role:DEMEA"), "", rangeProduction(chosenOf(done.getValue("after").jsonObject)), script)
        want(rec.state(PartID("role:DEMEA")).status, PartState.Status.Done, "taken with every line in, done at once in range")
        try {
            Relay.take(PartID("role:SYRUS"), "", p0, script)
            bad += "a part outside the range was taken"
        } catch (e: Relay.Refusal.NotOpen) {
            // the part is not on the range's cast sheet
        }
        for (c in golden.getValue("drift").jsonArray.map { it.jsonObject }) {
            val removed = c["remove"]?.jsonArray?.let(::strings).orEmpty()
            val revised = script.copy(revision = "r2", lines = script.lines.filter { it.id !in removed })
            val r = c["range"]?.let { lenient.decodeFromJsonElement(ProductionRange.serializer(), it) } ?: range
            want(p0.copy(range = r).rangeDrifted(revised), c.getValue("drifted").jsonPrimitive.content.toBoolean(), c.getValue("name").jsonPrimitive.content)
        }
        val dropped = p0.copy(listenedThrough = true, mixedFrom = "x").dropRange(script)
        val gd = golden.getValue("dropped").jsonObject
        want(
            listOf(dropped.title, dropped.range, dropped.listenedThrough, dropped.parts.keys.map { it.raw }.sorted()),
            listOf(gd.getValue("title").jsonPrimitive.content, null, false, strings(gd.getValue("parts").jsonArray).sorted()),
            "dropped range",
        )
        val old = golden.getValue("old").jsonObject
        val oldRecord = ProductionStore.json.decodeFromJsonElement(Production.serializer(), old.getValue("record"))
        val migrated = oldRecord.migrated()
        val fingerprint = old.getValue("fingerprint").jsonPrimitive.content
        want(
            listOf(oldRecord.chosenFingerprint, migrated.chosenFingerprint, migrated.format, migrated.isFinished),
            listOf(fingerprint, fingerprint, 2, true), "old record migrated, fingerprint unchanged",
        )
        want(cast(migrated.scoped(script)), pairs(old.getValue("cast").jsonArray), "an old production is the whole play")
        want(Relay.listenPlan(migrated, script).size, script.lines.count { it.kind == ScriptLine.Kind.Speech }, "an old production listens through the whole play")
        want(oldRecord.copy(format = golden.getValue("tooNew").jsonObject.getValue("format").jsonPrimitive.intOrNull).tooNew, true, "a newer format is refused")
        want(migrated.tooNew, false, "control: the current format is read")
        return bad
    }

    @Test fun `the golden every platform runs holds for the core`() {
        val bad = answers()
        assertTrue(bad.joinToString("\n"), bad.isEmpty())
    }

    @Test fun `a record keeps its range only when set and a newer record is not listed`() {
        val whole = ProductionStore.encodeRecord(Production.create(script, "W"))
        assertTrue("no range key on a whole play", !whole.contains("\"range\""))
        assertTrue("format 2 on a new production", whole.contains("\"format\":2"))
        val one = ProductionStore.encodeRecord(Production.create(script, "R", range, heading))
        assertEquals(range, ProductionStore.json.decodeFromString(Production.serializer(), one).range)
    }
}
