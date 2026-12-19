package com.example.appname.plays

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.contentOrNull
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/**
 * Decision 098 (PLAYS-DESIGN §2.13): catalog/tests/golden/part_states.json through Relay.kt, the file the Worker and the
 * other clients run; then the store, which settles what it writes and what it reads.
 *
 * Broken control, applied by .github/workflows/android-build.yml to a checkout and never committed: "a claim is refused
 * while another part records" (Relay.take throwing NotOpen while any part is held) must fail `every move of the golden file`.
 */
class PartStatesTest {
    private val root: File = generateSequence(File("").absoluteFile) { it.parentFile }.first { File(it, "catalog/tests/golden/part_states.json").exists() }
    private val golden: JsonObject = CastableLibrary.json.parseToJsonElement(File(root, "catalog/tests/golden/part_states.json").readText()).jsonObject
    private val script: PlayScript = CastableLibrary.json.decodeFromString(PlayScript.serializer(), golden.getValue("script").toString())
    private val people: Map<String, String> = golden.getValue("people").jsonObject.mapValues { it.value.jsonPrimitive.content }
    private val cases: JsonArray = golden.getValue("cases").jsonArray

    private fun takeOf(o: JsonObject): Take {
        val line = o.getValue("lineID").jsonPrimitive.content
        val id = o.getValue("id").jsonPrimitive.content
        return Take(id, line, script.lines.first { it.id == line }.part, "$id.wav", 0.0, 48_000, 48_000.0, Take.Capture.Direct, emptyMap(), null, 0.5f,
            o["bleed"]?.jsonPrimitive?.boolean ?: false)
    }

    private fun productionOf(o: JsonObject): Production {
        val parts = o.getValue("parts").jsonObject.entries.associate { (id, s) ->
            val state = s.jsonObject
            PartID(id) to PartState(PartWords.status(state.getValue("status").jsonPrimitive.content), state["by"]?.jsonPrimitive?.content?.let(people::get))
        }
        return Production.create(script).copy(
            parts = parts,
            takes = o.getValue("takes").jsonArray.map { takeOf(it.jsonObject) },
            chosen = o.getValue("chosen").jsonObject.mapValues { it.value.jsonPrimitive.content },
        )
    }

    private fun kind(r: Relay.Refusal) = when (r) {
        is Relay.Refusal.NotOpen -> "notOpen"
        Relay.Refusal.SpeakingPartCannotBeSilent -> "speakingPartCannotBeSilent"
    }

    @Test fun `the golden lists the four states and the relay orders the cast as it does`() {
        assertEquals(setOf("open", "recording", "done", "silent"), golden.getValue("states").jsonArray.map { it.jsonPrimitive.content }.toSet())
        val cast = golden.getValue("cast").jsonArray.map { it.jsonArray[0].jsonPrimitive.content + "|" + it.jsonArray[1].jsonPrimitive.content }
        assertEquals(cast, script.castParts.map { "${it.id.raw}|${it.lineCount}" })
        assertTrue("the file was read", cases.size > 30)
    }

    @Test fun `every move of the golden file`() {
        for (element in cases) {
            val c = element.jsonObject
            if (c["only"]?.jsonPrimitive?.contentOrNull == "worker") continue
            val name = c.getValue("name").jsonPrimitive.content
            val before = productionOf(c.getValue("production").jsonObject)
            val part = PartID(c["part"]?.jsonPrimitive?.contentOrNull ?: "")
            val want = c.getValue("want").jsonObject
            var after = before
            var refused: String? = null
            var next: PartID? = null
            val op = c.getValue("op").jsonPrimitive.content
            try {
                when (op) {
                    "take" -> after = Relay.take(part, c["by"]?.jsonPrimitive?.contentOrNull?.let(people::get), before, script)
                    "putDown" -> after = Relay.putDown(part, before)
                    "leaveSilent" -> after = Relay.leaveSilent(part, before, script)
                    "addTake" -> after = Relay.settle(before.add(takeOf(c.getValue("take").jsonObject)), script)
                    "choose" -> after = Relay.settle(before.choose(c.getValue("takeID").jsonPrimitive.content), script)
                    "deleteTake" -> after = Relay.settle(before.deleteTake(c.getValue("takeID").jsonPrimitive.content).first, script)
                    "settle" -> after = Relay.settle(before, script)
                    "next" -> next = Relay.next(before, script)
                    else -> error("$name: an op this runner does not know")
                }
            } catch (e: Relay.Refusal) {
                refused = kind(e)
            }
            assertEquals("$name: refused", want["refused"]?.jsonPrimitive?.contentOrNull, refused)
            if (op == "next") {
                assertEquals("$name: next", want["next"]?.jsonPrimitive?.contentOrNull, next?.raw)
                continue
            }
            val parts = want["parts"]?.jsonObject
            if (parts != null) {
                assertEquals("$name: every part", parts.keys, after.parts.keys.map { it.raw }.toSet())
                for ((id, s) in parts) {
                    val state = s.jsonObject
                    val got = after.state(PartID(id))
                    assertEquals("$name: $id", state.getValue("status").jsonPrimitive.content, when (got.status) {
                        PartState.Status.Open -> "open"; PartState.Status.Recording -> "recording"
                        PartState.Status.Done -> "done"; PartState.Status.Silent -> "silent"
                    })
                    when (got.status) {
                        PartState.Status.Recording, PartState.Status.Done -> assertEquals("$name: $id holder", state["by"]?.jsonPrimitive?.contentOrNull?.let(people::get), got.performer)
                        PartState.Status.Open -> assertEquals("$name: $id has no name once open", null, got.performer)
                        PartState.Status.Silent -> {}
                    }
                }
            } else {
                assertEquals("$name: a refusal changes nothing", before.parts, after.parts)
            }
            assertEquals("$name: chosen", want["chosen"]?.jsonObject?.mapValues { it.value.jsonPrimitive.content } ?: before.chosen, after.chosen)
            val takes = want["takes"]?.jsonArray?.map { it.jsonPrimitive.content }
                ?: (before.takes.map { it.id } + if (op == "addTake") listOf(c.getValue("take").jsonObject.getValue("id").jsonPrimitive.content) else emptyList())
            assertEquals("$name: takes", takes, after.takes.map { it.id })
        }
    }

    private val syrus = PartID.role("SYRUS")
    private val demea = PartID.role("DEMEA")

    @Test fun `the last take of a held part makes it done in the store and a flagged one holds it again`() {
        val store = ProductionStore(temporaryRoot())
        var p = store.create(script)
        p = Relay.take(syrus, "Ben", p, script)
        p = Relay.take(demea, "Ada", p, script)
        store.save(p.add(takeOf(take("T2", "L0002"))))
        assertEquals("one line in: still held", PartState.Status.Recording, store.production(p.id)!!.state(syrus).status)
        store.save(store.production(p.id)!!.add(takeOf(take("T5", "L0005"))))
        val settled = store.production(p.id)!!
        assertEquals("the part is done by itself", PartState.Status.Done, settled.state(syrus).status)
        assertEquals("the name stays", "Ben", settled.state(syrus).performer)
        assertEquals("another part stays held", PartState.Status.Recording, settled.state(demea).status)
        store.save(settled.add(takeOf(take("T5f", "L0005", bleed = true))))
        assertEquals("a flagged chosen take holds it again", PartState.Status.Recording, store.production(p.id)!!.state(syrus).status)
    }

    @Test fun `a record an older app left with a part held and every line in is done when read`() {
        val dir = temporaryRoot()
        val store = ProductionStore(dir)
        var p = store.create(script)
        p = Relay.take(syrus, "Ben", p, script)
        store.save(p.add(takeOf(take("T2", "L0002"))).add(takeOf(take("T5", "L0005"))))
        val file = File(dir, "${p.id}/production.json").takeIf { it.isFile } ?: dir.walkTopDown().first { it.name == "production.json" }
        file.writeText(file.readText().replace("\"done\"", "\"recording\""))
        assertTrue("the stale record is held on disk", file.readText().contains("\"recording\""))
        assertEquals("settled on load, no migration", PartState.Status.Done, ProductionStore(dir).production(p.id)!!.state(syrus).status)
    }

    private fun take(id: String, line: String, bleed: Boolean = false): JsonObject =
        buildJsonObject {
            put("id", JsonPrimitive(id))
            put("lineID", JsonPrimitive(line))
            put("bleed", JsonPrimitive(bleed))
        }
}
