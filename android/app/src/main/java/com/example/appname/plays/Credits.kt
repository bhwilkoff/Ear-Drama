package com.example.appname.plays

import java.io.File

/**
 * What a finished play's file and a published drama's page say about who made it (PLAYS-DESIGN §2.14 rule 11, §11.5), from
 * data alone. js/plays-core.js `creditsOf`; Apple's Credits.swift. Cases: catalog/tests/golden/credits.json.
 */
data class Credits(
    val title: String,
    /** Each part heard, in the order it first speaks; the name is "" when the performer gave none. */
    val parts: List<Pair<PartID, String>>,
    val sound: List<String>,
    val artist: String,
    val comment: String,
) {
    companion object {
        /** A class's production, whose file names no seat: a class room's or one of unknown kind, a seat's, the Worker's class record. */
        fun isClass(production: Production, share: ShareLink?, classId: String? = null): Boolean =
            (production.room != null && production.roomKind != "adult") || share?.seat != null || classId != null

        fun of(production: Production, script: PlayScript, classOnly: Boolean = false): Credits {
            val cut = production.scoped(script)
            fun name(part: PartID) = production.state(part).performer?.trim().orEmpty()
            val spoken = LinkedHashSet<PartID>()
            val recorded = HashSet<PartID>()
            val makers = ArrayList<String>()
            val lines = if (classOnly) emptyList() else cut.lines
            for (line in lines) {
                val part = line.part
                val heard = production.usableTake(line.id) != null
                if (part == PartID.SOUND) {
                    if (heard) makers += name(PartID.SOUND)
                    continue
                }
                spoken += part
                if (heard) recorded += part
            }
            val ids = lines.mapTo(HashSet()) { it.id }
            for (slot in production.sound?.slots.orEmpty()) {
                if (slot.silent || slot.line !in ids) continue
                for (sound in slot.sounds) sound.src.take?.let(production::take)?.let { makers += name(it.part) }
            }
            val parts = spoken.filter { it in recorded }.map { it to name(it) }
            val soundNames = makers.filter { it.isNotEmpty() }.distinct()
            val author = cut.authorLine
            val by = if (cut.isAttributed && author.isNotEmpty()) "Attributed to $author" else author
            val comment = buildList {
                if (by.isNotEmpty()) add(if (cut.isAttributed) by else "By $by")
                parts.filter { it.second.isNotEmpty() }.forEach { add("${it.first.title}: ${it.second}") }
                if (soundNames.isNotEmpty()) add("Sound: ${soundNames.joinToString(", ")}")
            }.joinToString("; ")
            val artists = (parts.map { it.second } + soundNames).filter { it.isNotEmpty() }.distinct()
            return Credits(production.title, parts, soundNames, if (artists.isEmpty()) by else artists.joinToString(", "), comment)
        }
    }
}

/**
 * The finished M4A's tags: `moov/udta/meta/ilst`, as music players read them, chunk offsets moved with the `moov`.
 * MediaMuxer writes no names, so the copy that leaves the device is tagged after it is made.
 */
object Mp4Tags {
    private class Box(val type: String, val at: Int, val size: Int, val head: Int)

    private val containers = setOf("moov", "trak", "mdia", "minf", "stbl")

    private fun number(b: ByteArray, at: Int, width: Int): Long = (at until at + width).fold(0L) { n, i -> (n shl 8) or (b[i].toLong() and 0xff) }

    private fun bytes(value: Long, width: Int) = ByteArray(width) { (value shr (8 * (width - 1 - it))).toByte() }

    private fun boxes(b: ByteArray, from: Int, to: Int): List<Box> {
        val out = ArrayList<Box>()
        var at = from
        while (at + 8 <= to) {
            var size = number(b, at, 4)
            var head = 8
            if (size == 1L && at + 16 <= to) {
                size = number(b, at + 8, 8)
                head = 16
            } else if (size == 0L) {
                size = (to - at).toLong()
            }
            require(size >= head && size <= to - at) { "not an MP4 this writes tags into" }
            out += Box(String(b, at + 4, 4, Charsets.ISO_8859_1), at, size.toInt(), head)
            at += size.toInt()
        }
        return out
    }

    private fun join(parts: List<ByteArray>): ByteArray {
        val out = ByteArray(parts.sumOf { it.size })
        var at = 0
        for (p in parts) {
            p.copyInto(out, at)
            at += p.size
        }
        return out
    }

    private fun box(type: String, vararg body: ByteArray): ByteArray {
        val inner = join(body.asList())
        return join(listOf(bytes(inner.size + 8L, 4), type.toByteArray(Charsets.ISO_8859_1), inner))
    }

    private fun shift(b: ByteArray, from: Int, to: Int, past: Int, delta: Int) {
        for (child in boxes(b, from, to)) {
            if (child.type in containers) {
                shift(b, child.at + child.head, child.at + child.size, past, delta)
            } else if (child.type == "stco" || child.type == "co64") {
                val width = if (child.type == "co64") 8 else 4
                var at = child.at + child.head + 8
                repeat(number(b, child.at + child.head + 4, 4).toInt()) {
                    val offset = number(b, at, width)
                    if (offset >= past) bytes(offset + delta, width).copyInto(b, at)
                    at += width
                }
            }
        }
    }

    /** [b] (an M4A) with its title, artist and comment written, any tags it had replaced; empty fields are left out. */
    fun tagged(b: ByteArray, title: String, artist: String, comment: String): ByteArray {
        // `©nam`, `©ART`, `©cmt`: in ISO 8859-1 the sign is the one byte 0xA9 the format means.
        val items = listOf("\u00A9nam" to title, "\u00A9ART" to artist, "\u00A9cmt" to comment).filter { it.second.isNotEmpty() }
            .map { (name, text) -> box(name, box("data", byteArrayOf(0, 0, 0, 1, 0, 0, 0, 0), text.toByteArray(Charsets.UTF_8))) }
        if (items.isEmpty()) return b
        val moov = requireNotNull(boxes(b, 0, b.size).firstOrNull { it.type == "moov" }) { "no moov to tag" }
        val handler = box("hdlr", ByteArray(8), "mdirappl".toByteArray(Charsets.ISO_8859_1), ByteArray(9))
        fun piece(x: Box) = b.copyOfRange(x.at, x.at + x.size)
        val children = boxes(b, moov.at + moov.head, moov.at + moov.size)
        val inside = children.firstOrNull { it.type == "udta" }?.let { boxes(b, it.at + it.head, it.at + it.size) }.orEmpty()
        val kept = inside.filter { it.type != "meta" }.map(::piece)
        // What the encoder wrote beside the names stays (Apple's gapless count is an `ilst` item).
        val written = setOf("\u00A9nam", "\u00A9ART", "\u00A9cmt")
        val others = inside.filter { it.type == "meta" }.flatMap { boxes(b, it.at + it.head + 4, it.at + it.size) }
            .filter { it.type == "ilst" }.flatMap { boxes(b, it.at + it.head, it.at + it.size) }.filter { it.type !in written }.map(::piece)
        val meta = box("meta", ByteArray(4), handler, box("ilst", *(others + items).toTypedArray()))
        val next = box("moov", *(children.filter { it.type != "udta" }.map(::piece) + box("udta", *(kept + meta).toTypedArray())).toTypedArray())
        shift(next, 8, next.size, moov.at + moov.size, next.size - moov.size)
        return join(listOf(b.copyOfRange(0, moov.at), next, b.copyOfRange(moov.at + moov.size, b.size)))
    }

    fun tag(file: File, credits: Credits) = file.writeBytes(tagged(file.readBytes(), credits.title, credits.artist, credits.comment))
}
