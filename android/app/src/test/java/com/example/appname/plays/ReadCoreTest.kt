package com.example.appname.plays

import java.io.File
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.double
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * ReadCore's Kotlin port held to worker/test/read-golden.json, the file the Worker's own protocol writes and the web and
 * Swift ports read. Every case of a function a client ports; a snapshot must land a client on the server's own next
 * line. Negative controls (2026-11-19, each seen to fail before it was kept):
 *   leaderGone letting a class hand the lead on: the leaderGone goldens failed.
 *   assignmentFor ignoring a range's `to`: partsOf/whoReads/nextMine goldens failed.
 *   canRemove letting a class's leader remove (2026-11-24): the canRemove golden failed.
 *   recordRefusal without the holds check (T5, 2026-11-19, seen to fail with the other T5 rules broken in one run): the recordRefusal golden "not another part's line" failed.
 */
class ReadCoreTest {
    private val golden: JsonObject = Json.parseToJsonElement(File("../../worker/test/read-golden.json").readText()).jsonObject
    private val cases: List<JsonObject> = golden["cases"]!!.jsonArray.map { it.jsonObject }

    private fun str(e: JsonElement?): String? = (e as? JsonPrimitive)?.takeIf { it !is JsonNull }?.contentOrNull
    private fun num(e: JsonElement?): Double = (e as JsonPrimitive).double

    private fun strings(e: JsonElement?): List<String> = (e as? JsonArray)?.mapNotNull(::str).orEmpty()
    private fun heard(e: JsonElement): List<ReadCore.Heard> = e.jsonArray.map { ReadCore.Heard(num(it.jsonObject["n"]).toInt(), str(it.jsonObject["cue"]), num(it.jsonObject["at"])) }

    private fun room(e: JsonElement): ReadCore.Room {
        val o = e.jsonObject
        return ReadCore.Room(
            kind = str(o["kind"]) ?: "adult", mode = str(o["mode"]) ?: "read", cursor = str(o["cursor"]).orEmpty(),
            cursorGen = o["cursor_gen"]?.jsonPrimitive?.int ?: 0, generation = o["generation"]?.jsonPrimitive?.int ?: 0,
            leader = str(o["leader"]).orEmpty(),
            claims = o["claims"]?.jsonObject?.mapValues { it.value.jsonPrimitive.content }.orEmpty(),
            seats = o["seats"]?.jsonArray?.map { ReadCore.Seat(str(it.jsonObject["id"])!!, str(it.jsonObject["label"])!!) }.orEmpty(),
            assignments = o["assignments"]?.jsonArray?.map {
                val a = it.jsonObject
                ReadCore.Assignment(str(a["part"])!!, str(a["seat"])!!, str(a["from"]), str(a["to"]))
            }.orEmpty(),
            done = o["done"]?.jsonArray?.map { it.jsonPrimitive.content }.orEmpty(),
            locked = o["locked"]?.jsonPrimitive?.boolean ?: false, ended = o["ended"]?.jsonPrimitive?.boolean ?: false,
            owner = str(o["owner"]), ownerName = str(o["owner_name"]),
            recorded = o["recorded"]?.jsonPrimitive?.boolean ?: false,
            soundBy = str(o["sound_by"]), pads = strings(o["pads"]), everyone = strings(o["everyone"]),
        )
    }

    private fun member(e: JsonElement): ReadCore.Member? {
        if (e is JsonNull) return null
        val o = e.jsonObject
        return ReadCore.Member(str(o["id"])!!, str(o["role"]) ?: "reader", str(o["seat"]), num(o["joined_at"]), num(o["seen_at"]), str(o["name"]))
    }

    private fun members(e: JsonElement): List<ReadCore.Member> = e.jsonArray.mapNotNull(::member)
    private fun cast(e: JsonElement): List<Pair<String, String>> = e.jsonArray.map { it.jsonArray[0].jsonPrimitive.content to it.jsonArray[1].jsonPrimitive.content }
    private fun orNull(s: String?): JsonElement = s?.let(::JsonPrimitive) ?: JsonNull

    private fun range(r: ReadCore.PartRange) = buildJsonObject { put("part", JsonPrimitive(r.part)); put("from", orNull(r.from)); put("to", orNull(r.to)) }

    /** What a ported function answers for a golden case, shaped as the JSON the Worker wrote. */
    private fun answer(c: JsonObject): JsonElement? {
        val a = c["args"]!!.jsonArray
        return when (c["fn"]!!.jsonPrimitive.content) {
            "normalizeCode" -> orNull(ReadCore.normalizeCode(a[0].jsonPrimitive.content))
            "codeFromBytes" -> JsonPrimitive(ReadCore.codeFromBytes(a[0].jsonArray.map { it.jsonPrimitive.int }))
            "clockOffset" -> ReadCore.clockOffset(a[0].jsonArray.map { ReadCore.ClockSample(num(it.jsonObject["t0"]), num(it.jsonObject["server_time"]), num(it.jsonObject["t1"])) })
                ?.let(::JsonPrimitive) ?: JsonNull
            "canRemove" -> JsonPrimitive(ReadCore.canRemove(room(a[0]), str(a[1])))
            "canLead" -> JsonPrimitive(ReadCore.canLead(room(a[0]), str(a[1])))
            "partsOf" -> JsonArray(ReadCore.partsOf(room(a[0]), member(a[1])).map(::range))
            "whoReads" -> {
                val r = room(a[0])
                val w = ReadCore.whoReads(r, cast(a[1]), members(a[2]), a[3].jsonPrimitive.content, num(a[4]))
                if (w == null) JsonNull else buildJsonObject {
                    put("part", JsonPrimitive(w.part))
                    put("seat", orNull(w.seat))
                    put("members", buildJsonArray { w.members.forEach { add(JsonPrimitive(it)) } })
                    if (r.kind != "class" || w.everyone) put("holder", orNull(w.holder))
                    if (w.everyone) put("everyone", JsonPrimitive(true))
                }
            }
            "nextMine" -> ReadCore.nextMine(room(a[0]), cast(a[1]), member(a[2]), a[3].jsonPrimitive.content)
                ?.let { n -> buildJsonObject { put("line", JsonPrimitive(n.line)); put("in", JsonPrimitive(n.inLines)) } } ?: JsonNull
            "cleanName" -> ReadCore.cleanName(room(a[0]), str(a[1])).let { if (it == ReadCore.NAME_REFUSED) JsonPrimitive(false) else orNull(it) }
            "receiverOf" -> orNull(ReadCore.receiverOf(room(a[0])))
            "recordRefusal" -> orNull(ReadCore.recordRefusal(room(a[0]), cast(a[1]), member(a[2]), a[3].jsonPrimitive.content))
            "scenePads" -> JsonArray(ReadCore.scenePads(strings(a[0]), strings(a[1])).map(::JsonPrimitive))
            "soundRefusal" -> orNull(ReadCore.soundRefusal(room(a[0]), members(a[1]), str(a[2]), num(a[3])))
            "pressRefusal" -> orNull(ReadCore.pressRefusal(room(a[0]), members(a[1]), str(a[2]), str(a[3]), num(a[4])))
            "soundsAfter" -> JsonArray(ReadCore.soundsAfter(heard(a[0]), num(a[1]).toInt()).map {
                buildJsonObject { put("n", JsonPrimitive(it.n)); put("cue", orNull(it.cue)); put("at", JsonPrimitive(it.at)) }
            })
            "leaderName" -> orNull(ReadCore.leaderName(room(a[0]), members(a[1])))
            "leaderGone" -> ReadCore.leaderGone(room(a[0]), members(a[1]), num(a[2])).let { l ->
                buildJsonObject { put("leader", JsonPrimitive(l.leader)); put("waiting", JsonPrimitive(l.waiting)) }
            }
            else -> null
        }
    }

    private val ported = setOf("normalizeCode", "codeFromBytes", "clockOffset", "canLead", "canRemove", "partsOf", "whoReads", "nextMine", "leaderGone", "cleanName", "receiverOf", "recordRefusal", "leaderName", "scenePads", "soundRefusal", "pressRefusal", "soundsAfter")

    /** JSON numbers compare by value, as the web's `JSON.stringify` and Swift's NSNumber compare them. */
    private fun same(x: JsonElement?, y: JsonElement?): Boolean = when {
        x is JsonPrimitive && y is JsonPrimitive && !x.isString && !y.isString && x.contentOrNull?.toDoubleOrNull() != null && y.contentOrNull?.toDoubleOrNull() != null ->
            x.content.toDouble() == y.content.toDouble()
        x is JsonObject && y is JsonObject -> x.keys == y.keys && x.keys.all { same(x[it], y[it]) }
        x is JsonArray && y is JsonArray -> x.size == y.size && x.indices.all { same(x[it], y[it]) }
        else -> x == y
    }

    /** Names of the golden cases the port answers differently from the Worker. */
    private fun failures(of: List<JsonObject>): List<String> {
        val bad = mutableListOf<String>()
        for (c in of) {
            val fn = c["fn"]!!.jsonPrimitive.content
            if (fn in ported) {
                if (!same(answer(c), c["expect"])) bad += "$fn: ${str(c["note"])}"
            } else if (fn == "joinSnapshot") {
                val snap = ShareJson.decodeFromString(ReadSnapshot.serializer(), c["expect"].toString())
                val got = ReadCore.nextMine(snap.room, cast(c["args"]!!.jsonArray[1]), snap.meMember, snap.cursor)
                val want = snap.nextMine
                if (got?.line != want?.line || got?.inLines != want?.inLines) bad += "snapshot next line: ${str(c["note"])}"
            }
        }
        return bad
    }

    @Test fun `every ported golden case holds`() {
        val ran = cases.count { it["fn"]!!.jsonPrimitive.content in ported || it["fn"]!!.jsonPrimitive.content == "joinSnapshot" }
        assertTrue("the golden file has its cases ($ran)", ran >= 50)
        assertEquals(emptyList<String>(), failures(cases))
    }

    @Test fun `the constants are the protocol's`() {
        val k = golden["constants"]!!.jsonObject
        assertEquals(k["CODE_ALPHABET"]!!.jsonPrimitive.content, ReadCore.CODE_ALPHABET)
        assertEquals(k["CODE_LENGTH"]!!.jsonPrimitive.int, ReadCore.CODE_LENGTH)
        assertEquals(k["MAX_MEMBERS"]!!.jsonPrimitive.int, ReadCore.MAX_MEMBERS)
        assertEquals(k["MEMBER_GONE_MS"]!!.jsonPrimitive.double.toLong(), ReadCore.MEMBER_GONE_MS)
        assertEquals(k["LEADER_GONE_MS"]!!.jsonPrimitive.double.toLong(), ReadCore.LEADER_GONE_MS)
        assertEquals(k["POLL_MS"]!!.jsonPrimitive.double.toLong(), ReadCore.POLL_MS)
        assertEquals(k["MODES"]!!.jsonArray.map { it.jsonPrimitive.content }, ReadCore.MODES)
    }

    @Test fun `who may remove a member, and what each is called`() {
        val members = listOf(ReadSnapshot.Member("t", "reader"), ReadSnapshot.Member("d1", "reader", seat = "s1", live = false), ReadSnapshot.Member("tv", "screen"), ReadSnapshot.Member("ann", "reader", name = "Ann"))
        fun snap(you: ReadSnapshot.You, kind: String) = ReadSnapshot("ABC123", kind, "read", cursor = "l1", you = you, members = members, seats = listOf(ReadSnapshot.Seat("s1", "Lucy")))
        assertEquals(
            listOf(ReadCore.Removable("d1", "Lucy", false), ReadCore.Removable("tv", "A screen", true), ReadCore.Removable("ann", "Ann", true)),
            ReadCore.removable(snap(ReadSnapshot.You("t", "reader", owner = true), "class")),
        )
        assertEquals("a student who leads removes nobody", emptyList<ReadCore.Removable>(), ReadCore.removable(snap(ReadSnapshot.You("d1", "reader", leads = true), "class")))
        assertEquals("an adult room's leader does", listOf("d1", "tv", "ann"), ReadCore.removable(snap(ReadSnapshot.You("t", "reader", leads = true), "adult")).map { it.id })
        assertEquals("a reader does not", emptyList<ReadCore.Removable>(), ReadCore.removable(snap(ReadSnapshot.You("ann", "reader"), "adult")))
        assertEquals("You are no longer in this reading.", ReadCore.refusal("not_a_member"))
        assertEquals("They already left.", ReadCore.refusal("no_such_member"))
    }

    // MEASURES (feature): the shared screen plays each press once, plays nothing pressed before it joined, and is silent in Record
    // IF RED (2): hold the merge; the room would hear a press twice, or a sound over a take
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/ReadSound.kt: `val from = seen ?: top` -> `val from = seen ?: 0`
    @Test fun `the screen plays each press once`() {
        fun snap(mode: String, vararg heard: ReadCore.Heard) = ReadSnapshot("ABC123", "adult", mode, cursor = "l1", heard = heard.toList())
        val joined = ReadSound.step(snap("read", ReadCore.Heard(1, "door")), null)
        assertEquals(ReadSound.Step(emptyList(), false, 1), joined)
        assertEquals(ReadSound.Step(listOf<String?>(null), false, 2), ReadSound.step(snap("read", ReadCore.Heard(1, "door"), ReadCore.Heard(2)), joined.seen))
        assertEquals(ReadSound.Step(emptyList(), true, 3), ReadSound.step(snap("record", ReadCore.Heard(3, "door")), 2))
    }

    @Test fun `the snapshot carries the leader's name and read open parts`() {
        val snaps = cases.filter { it["fn"]!!.jsonPrimitive.content == "joinSnapshot" }.map { it["expect"]!!.jsonObject }
        val named = snaps.first { str(it["leader_name"]) == "Ben" }
        val snap = ShareJson.decodeFromString(ReadSnapshot.serializer(), named.toString())
        assertEquals("Ben", ReadCore.waitingFor(snap))
        assertTrue(snap.readOpen)
    }

    @Test fun `a reader says when its next line is coming`() {
        assertEquals("Next: you, in 3 lines", ReadCore.nextLine(ReadCore.Next("l4", 3)))
        assertEquals("Next: you, in 1 line", ReadCore.nextLine(ReadCore.Next("l4", 1)))
        assertEquals("Your line", ReadCore.nextLine(ReadCore.Next("l4", 0)))
        assertEquals(null, ReadCore.nextLine(null))
    }

    @Test fun `fill evenly is deterministic and keeps the casting made`() {
        val cast = listOf("a" to "P1", "b" to "P2", "c" to "P1", "d" to "P3", "e" to "P2")
        val words = listOf(10, 4, 10, 2, 4)
        val facts = ReadCore.partFacts(cast, words, listOf(0))
        assertEquals(20, facts.first { it.part == "P1" }.words)
        val seats = listOf(ReadCore.Seat("s1", "Ann"), ReadCore.Seat("s2", "Bo"))
        val made = listOf(ReadCore.Assignment("P3", "s1"))
        val out = ReadCore.fillEvenly(facts, seats, made, cast, words)
        assertEquals(made.first(), out.first())
        assertEquals("s2", out.first { it.part == "P1" }.seat)
        assertEquals(out, ReadCore.fillEvenly(facts, seats, made, cast, words))
        assertEquals(2, ReadCore.sceneRanges(cast, "P1", listOf(0, 2)).size)
    }

    // MEASURES (copy): the casting board names a split scene by the play's own heading, never a count of the part's own scenes
    // EXPECTS: docs/PLAYS-DESIGN.md "scene range is named by the play's own heading"
    // IF RED (2): hold the merge; a teacher would read "Scene 1" for a part that first speaks in Scene II
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/ReadClass.kt: `?: "Opening"` -> `?: ""`
    @Test fun `the casting board names scenes by the play's headings`() {
        val facts = ReadClass.Facts(twoSceneScript())
        val mine = ReadCore.sceneRanges(facts.cast, PartID.role("FIBBER").raw, facts.starts)
        assertEquals(1, mine.size)
        assertEquals("SCENE II.", facts.place(mine[0].scene))
        assertEquals("Opening", facts.place(-1))
    }

    // MEASURES (feature): a table read's time against the play's, and a tapped note joined to typed words (§12.3, §12.4)
    // IF RED (2): hold the merge; the room would show a wrong time, or a teacher's note would lose a word
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/ReadCore.kt: `had.last() in ".!?,;:"` -> `had.last() in ""`
    @Test fun `table read time and one-tap notes`() {
        assertEquals(null, ReadCore.tableTime(null, 9000.0, 30))
        assertEquals("12:40 of about 30 min", ReadCore.tableTime(1000.0, 761_000.0, 30))
        assertEquals("60:00 of about 30 min", ReadCore.tableTime(1000.0, 3_601_000.0, 30))
        assertEquals("Slower", ReadCore.addNote("", "Slower"))
        assertEquals("Slower. Closer", ReadCore.addNote("Slower", "Closer"))
        assertEquals("Too loud! Once more", ReadCore.addNote("Too loud! ", "Once more"))
        assertEquals("x".repeat(499), ReadCore.addNote("x".repeat(499), "Louder"))
        assertEquals(listOf("Slower", "Faster", "Louder", "Softer", "Closer", "Farther", "Once more"), ReadCore.NOTE_WORDS)
        val json = Json { ignoreUnknownKeys = true }
        val snap = json.decodeFromString(ReadSnapshot.serializer(), """{"code":"ABC123","kind":"adult","mode":"read","cursor":"l1","read_at":1234}""")
        assertEquals(1234.0, snap.readAt)
    }
}
