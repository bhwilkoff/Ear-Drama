package com.example.appname.plays

import java.io.File
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** PLAYS-DESIGN §2.14 rule 11: the credits (catalog/tests/golden/credits.json, the web's and Apple's too) and the M4A tags. */
class CreditsTest {
    private val cases = Json.parseToJsonElement(File("../../catalog/tests/golden/credits.json").readText()).jsonObject.getValue("cases").jsonArray.map { it.jsonObject }

    private fun production(c: JsonObject): Pair<Production, PlayScript> {
        val script = ShareJson.decodeFromString(PlayScript.serializer(), c.getValue("script").toString())
        val takes = c.getValue("takes").jsonArray.map { it.jsonObject }.map { t ->
            val line = t.getValue("line").jsonPrimitive.content
            val cue = t["cue"]?.jsonPrimitive?.content
            Take(
                id = t.getValue("id").jsonPrimitive.content, lineID = line,
                part = if (cue != null) PartID.SOUND else script.lines.first { it.id == line }.part, file = "x.wav", created = 0.0,
                frames = 48_000, sampleRate = 48_000.0, capture = Take.Capture.Direct, heard = emptyMap(), peak = 0.5f,
                bleed = t.getValue("bleed").jsonPrimitive.boolean, cue = cue,
            )
        }
        val slots = takes.filter { it.cue != null }.map { SoundSlot(id = it.cue!!, line = it.lineID, sounds = listOf(SoundCue("c-${it.id}", SoundSource(take = it.id), "after"))) }
        return Production(
            id = "golden", scriptID = script.id, scriptRevision = script.revision, title = script.title, created = 0.0,
            parts = c.getValue("performers").jsonObject.entries.associate { PartID(it.key) to PartState(PartState.Status.Done, it.value.jsonPrimitive.content) },
            takes = takes,
            chosen = c.getValue("chosen").jsonObject.mapValues { it.value.jsonPrimitive.content },
            sound = slots.takeIf { it.isNotEmpty() }?.let { SoundBlock(slots = it) },
        ) to script
    }

    @Test fun `every golden case holds`() {
        assertTrue("cases found", cases.size >= 7)
        for (c in cases) {
            val (p, script) = production(c)
            val got = Credits.of(p, script, c.getValue("class").jsonPrimitive.boolean)
            val want = c.getValue("want").jsonObject
            val name = c.getValue("name").jsonPrimitive.content
            assertEquals(name, want.getValue("title").jsonPrimitive.content, got.title)
            assertEquals(name, want.getValue("parts").jsonArray.map { row -> row.jsonArray.map { it.jsonPrimitive.content } }, got.parts.map { listOf(it.first.raw, it.second) })
            assertEquals(name, want.getValue("sound").jsonArray.map { it.jsonPrimitive.content }, got.sound)
            assertEquals(name, want.getValue("artist").jsonPrimitive.content, got.artist)
            assertEquals(name, want.getValue("comment").jsonPrimitive.content, got.comment)
        }
    }

    @Test fun `a class production is a class room, a seat or the Worker's class record`() {
        val (p, _) = production(cases.first())
        assertTrue(!Credits.isClass(p, null))
        assertTrue(Credits.isClass(p, ShareLink("x", seat = SeatLink("k", "Sam"))))
        assertTrue(Credits.isClass(p, null, "k"))
        assertTrue("a room of unknown kind", Credits.isClass(p.copy(room = "ABCD"), null))
        assertTrue(Credits.isClass(p.copy(room = "ABCD", roomKind = "class"), null))
        assertTrue(!Credits.isClass(p.copy(room = "ABCD", roomKind = "adult"), null))
    }

    @Test fun `a published drama lists Sound last`() {
        val credits = listOf("directions", "sound", "role:DEMEA").map { FinishedCredit(it, "x") }
        assertEquals(listOf("directions", "role:DEMEA", "sound"), OpenPlaysView.pageCredits(credits).map { it.part })
    }

    /* A small MP4 built here: ftyp, then moov (one track, one chunk) and mdat in either order. */
    private val audio = ByteArray(64) { (it * 7 + 3).toByte() }

    private fun int(v: Int) = byteArrayOf((v ushr 24).toByte(), (v ushr 16).toByte(), (v ushr 8).toByte(), v.toByte())
    private fun box(type: String, vararg body: ByteArray): ByteArray {
        val inner = body.fold(ByteArray(0)) { a, b -> a + b }
        return int(inner.size + 8) + type.toByteArray(Charsets.ISO_8859_1) + inner
    }

    /** An item the encoder left in `ilst`, as Apple's gapless count is. */
    private val freeform = box("udta", box("meta", int(0), box("ilst", box("----", int(42)))))

    private fun file(moovFirst: Boolean): ByteArray {
        val ftyp = box("ftyp", "M4A ".toByteArray(), int(0))
        fun moov(offset: Int) = box("moov", box("trak", box("mdia", box("minf", box("stbl", box("stco", int(0), int(1), int(offset)))))), freeform)
        val mdat = box("mdat", audio)
        return if (moovFirst) ftyp + moov(ftyp.size + moov(0).size + 8) + mdat else ftyp + mdat + moov(ftyp.size + 8)
    }

    /** Read back with this test's own walk: the box at [path] as its body's range. */
    private fun find(b: ByteArray, path: List<String>, from: Int = 0, to: Int = b.size): Pair<Int, Int> {
        var at = from
        while (at < to) {
            val size = word(b, at)
            if (String(b, at + 4, 4, Charsets.ISO_8859_1) == path.first()) {
                // `meta` is a full box: four bytes of version and flags before its children.
                val body = at + if (path.first() == "meta") 12 else 8
                return if (path.size == 1) body to at + size else find(b, path.drop(1), body, at + size)
            }
            at += size
        }
        error("no ${path.first()}")
    }

    private fun word(b: ByteArray, at: Int) = (0..3).fold(0) { n, i -> (n shl 8) or (b[at + i].toInt() and 0xff) }

    private fun tag(b: ByteArray, name: String): String {
        val (from, to) = find(b, listOf("moov", "udta", "meta", "ilst", name, "data"))
        return String(b, from + 8, to - from - 8, Charsets.UTF_8)
    }

    private fun firstChunk(b: ByteArray): ByteArray {
        val (from, _) = find(b, listOf("moov", "trak", "mdia", "minf", "stbl", "stco"))
        val offset = word(b, from + 8)
        return b.copyOfRange(offset, offset + audio.size)
    }

    @Test fun `tags read back and the audio stays where the offsets say, in either layout`() {
        for (moovFirst in listOf(true, false)) {
            val plain = file(moovFirst)
            assertArrayEquals("the fixture is sound", audio, firstChunk(plain))
            val tagged = Mp4Tags.tagged(plain, "Adelphi, Scene II", "Ada, Ben", "By Gëorge; DEMEA: Ada")
            assertEquals("Adelphi, Scene II", tag(tagged, "\u00A9nam"))
            assertEquals("Ada, Ben", tag(tagged, "\u00A9ART"))
            assertEquals("By Gëorge; DEMEA: Ada", tag(tagged, "\u00A9cmt"))
            assertArrayEquals("moov first: $moovFirst", audio, firstChunk(tagged))
            val (from, to) = find(tagged, listOf("moov", "udta", "meta", "ilst", "----"))
            assertEquals("the encoder's own item is kept", 42, word(tagged, from).takeIf { to - from == 4 })
            val again = Mp4Tags.tagged(tagged, "Again", "", "")
            assertEquals("Again", tag(again, "\u00A9nam"))
            assertArrayEquals(audio, firstChunk(again))
        }
    }
}
