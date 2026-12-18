package com.example.appname.plays

import java.io.File
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

/**
 * The QR encoder, held to ISO/IEC 18004 by things this file knows independently, as js/qr.test.js holds the web's:
 * the standard's own format strings for level M, the finder and timing patterns, a decoder written here (format read
 * back, unmasked, de-interleaved, every block's Reed-Solomon syndromes zero, the bytes read out), and the reference
 * matrix another encoder made (qrencode 4.1.1; js/qr.test.ref.json, the file the web's test reads).
 */
class QrCoreTest {
    /* Table C.1 of the standard, level M, masks 0 to 7. */
    private val formatM = listOf(
        "101010000010010", "101000100100101", "101111001111100", "101101101001011",
        "100010111111001", "100000011001110", "100111110010111", "100101010100000",
    )
    private val blocks = mapOf(
        1 to (10 to listOf(16)), 2 to (16 to listOf(28)), 3 to (26 to listOf(44)), 4 to (18 to listOf(32, 32)), 5 to (24 to listOf(43, 43)),
        6 to (16 to listOf(27, 27, 27, 27)), 7 to (18 to listOf(31, 31, 31, 31)), 8 to (22 to listOf(38, 38, 39, 39)),
        9 to (22 to listOf(36, 36, 36, 37, 37)), 10 to (26 to listOf(43, 43, 43, 43, 44)),
    )
    private val align: Map<Int, List<Int>> = mapOf(
        1 to emptyList(), 2 to listOf(6, 18), 3 to listOf(6, 22), 4 to listOf(6, 26), 5 to listOf(6, 30), 6 to listOf(6, 34),
        7 to listOf(6, 22, 38), 8 to listOf(6, 24, 42), 9 to listOf(6, 26, 46), 10 to listOf(6, 28, 50),
    )

    private fun maskOf(k: Int, x: Int, y: Int): Int = when (k) {
        0 -> (x + y) % 2
        1 -> y % 2
        2 -> x % 3
        3 -> (x + y) % 3
        4 -> (x / 3 + y / 2) % 2
        5 -> (x * y) % 2 + (x * y) % 3
        6 -> ((x * y) % 2 + (x * y) % 3) % 2
        else -> ((x + y) % 2 + (x * y) % 3) % 2
    }

    /* GF(256) by slow multiplication, sharing nothing with the encoder's tables. */
    private fun gmul(a0: Int, b0: Int): Int {
        var a = a0
        var b = b0
        var r = 0
        while (b != 0) {
            if ((b and 1) != 0) r = r xor a
            a = a shl 1
            if ((a and 0x100) != 0) a = a xor 0x11d
            b = b shr 1
        }
        return r
    }

    private fun gpow(n: Int): Int {
        var r = 1
        repeat(n) { r = gmul(r, 2) }
        return r
    }

    private fun isFunction(v: Int, size: Int, x: Int, y: Int): Boolean {
        if ((x < 9 && y < 9) || (x >= size - 8 && y < 9) || (x < 9 && y >= size - 8)) return true
        if (x == 6 || y == 6) return true
        if (v >= 7 && ((x >= size - 11 && y < 6) || (y >= size - 11 && x < 6))) return true
        for (cy in align.getValue(v)) for (cx in align.getValue(v)) {
            if ((cx == 6 && cy == 6) || (cx == 6 && cy == size - 7) || (cx == size - 7 && cy == 6)) continue
            if (kotlin.math.abs(x - cx) <= 2 && kotlin.math.abs(y - cy) <= 2) return true
        }
        return false
    }

    private class Read(val text: String, val mask: Int, val version: Int)

    private fun decode(m: Array<IntArray>): Read {
        val size = m.size
        val v = (size - 17) / 4
        assertTrue("a size this decoder knows: $size", (size - 17) % 4 == 0 && v in blocks)
        // Format, the copy beside the top-left finder, most significant bit first (Figure 25).
        val at = listOf(8 to 0, 8 to 1, 8 to 2, 8 to 3, 8 to 4, 8 to 5, 8 to 7, 8 to 8, 7 to 8, 5 to 8, 4 to 8, 3 to 8, 2 to 8, 1 to 8, 0 to 8)
        val f1 = at.map { (x, y) -> m[y][x] }.reversed().joinToString("")
        val f2 = ((0 until 7).map { m[size - 1 - it][8] } + (0 until 8).map { m[8][size - 8 + it] }).joinToString("")
        assertEquals("the two format copies agree", f1, f2)
        val mask = formatM.indexOf(f1)
        assertTrue("format is a level M string: $f1", mask >= 0)
        assertEquals("the dark module", 1, m[size - 8][8])
        val bits = ArrayList<Int>()
        var up = true
        var right = size - 1
        while (right > 0) {
            if (right == 6) right -= 1
            for (k in 0 until size) {
                val y = if (up) size - 1 - k else k
                for (x in listOf(right, right - 1)) if (!isFunction(v, size, x, y)) bits.add(m[y][x] xor (if (maskOf(mask, x, y) == 0) 1 else 0))
            }
            up = !up
            right -= 2
        }
        val (ec, sizes) = blocks.getValue(v)
        val total = sizes.sum() + ec * sizes.size
        assertTrue("data modules: ${bits.size} for $total codewords", bits.size >= total * 8 && bits.size - total * 8 < 8)
        val words = (0 until total).map { i -> bits.subList(i * 8, i * 8 + 8).fold(0) { a, b -> (a shl 1) or b } }
        val read = sizes.map { ArrayList<Int>() }
        var w = 0
        for (i in 0 until sizes.last()) sizes.forEachIndexed { b, n -> if (i < n) read[b].add(words[w++]) }
        for (i in 0 until ec) sizes.indices.forEach { b -> read[b].add(words[w++]) }
        read.forEachIndexed { b, block ->
            for (s in 0 until ec) {
                var acc = 0
                for (c in block) acc = gmul(acc, gpow(s)) xor c
                if (acc != 0) throw AssertionError("block $b: syndrome $s is not zero")
            }
        }
        val data = read.flatMapIndexed { b, block -> block.take(sizes[b]) }
        val stream = data.joinToString("") { it.toString(2).padStart(8, '0') }
        assertEquals("byte mode", "0100", stream.take(4))
        val lenBits = if (v < 10) 8 else 16
        val n = stream.substring(4, 4 + lenBits).toInt(2)
        val out = ByteArray(n) { i -> stream.substring(4 + lenBits + i * 8, 12 + lenBits + i * 8).toInt(2).toByte() }
        return Read(String(out, Charsets.UTF_8), mask, v)
    }

    private fun finders(code: QrCore.Code) {
        val size = code.size
        val m = code.modules
        val ring = listOf("1111111", "1000001", "1011101", "1011101", "1011101", "1000001", "1111111")
        for ((ox, oy) in listOf(0 to 0, size - 7 to 0, 0 to size - 7)) {
            for (y in 0 until 7) assertEquals("finder at $ox,$oy row $y", ring[y], (0 until 7).joinToString("") { m[oy + y][ox + it].toString() })
        }
        for (i in 0 until 8) {
            assertEquals("separators are light", 0, m[7][i] + m[i][7] + m[7][size - 1 - i] + m[i][size - 8] + m[size - 8][i] + m[size - 1 - i][7])
        }
        for (i in 8 until size - 8) {
            assertEquals("timing row", (i + 1) % 2, m[6][i])
            assertEquals("timing column", (i + 1) % 2, m[i][6])
        }
    }

    private val links = listOf(
        "https://eardrama.org/read/7K3M9Q", "https://eardrama.org/parts#class=ABCD2345", "https://eardrama.org/read/7K3M9Q#class=ABCD2345",
        "a", "x".repeat(14), "x".repeat(15), "café · naïve", "v".repeat(70), "u".repeat(100), "y".repeat(107), "t".repeat(140), "z".repeat(180), "w".repeat(213),
    )

    private fun copy(m: Array<IntArray>) = Array(m.size) { m[it].copyOf() }

    @Test fun `the format and version bits are the standard's`() {
        formatM.forEachIndexed { k, bits -> assertEquals("format bits, mask $k", bits, QrCore.formatBits(k).toString(2).padStart(15, '0')) }
        /* Table D.1: version 7 is 000111110010010100. */
        assertEquals("version bits, 7", "000111110010010100", QrCore.versionBits(7).toString(2).padStart(18, '0'))
    }

    @Test fun `every link reads back at every mask and every version is covered`() {
        val versions = HashSet<Int>()
        for (text in links) {
            val code = QrCore.encode(text)
            assertNotNull("encodes ${text.length} characters", code)
            code!!
            assertEquals(17 + 4 * code.version, code.size)
            finders(code)
            val back = decode(copy(code.modules))
            assertEquals("reads back: ${text.take(30)}", text, back.text)
            assertEquals(code.mask, back.mask)
            versions.add(code.version)
            for (k in 0 until 8) assertEquals("mask $k", text, decode(copy(QrCore.encode(text, k)!!.modules)).text)
        }
        assertEquals("14 bytes fit version 1", 1, QrCore.encode("x".repeat(14))!!.version)
        assertEquals("15 bytes need version 2", 2, QrCore.encode("x".repeat(15))!!.version)
        assertEquals("a class room link is version 4", 4, QrCore.encode("https://eardrama.org/read/7K3M9Q#class=ABCD2345")!!.version)
        assertTrue("versions covered: $versions", (1..10).all { it in versions })
        assertNull("past version 10 is refused, never truncated", QrCore.encode("w".repeat(214)))
    }

    /** The decoder is no rubber stamp: one flipped data module fails a syndrome. */
    @Test fun `a flipped module is caught`() {
        val m = copy(QrCore.encode(links[0])!!.modules)
        m[m.size - 1][m.size - 1] = m[m.size - 1][m.size - 1] xor 1
        try {
            decode(m)
        } catch (e: AssertionError) {
            assertTrue(e.message, e.message!!.contains("syndrome"))
            return
        }
        fail("a flipped module read back")
    }

    /** Another encoder's matrix for the same text, the file the web's test reads: module for module. */
    @Test fun `equals the reference encoder`() {
        val ref = Json.parseToJsonElement(File("../../js/qr.test.ref.json").readText()).jsonObject
        val ours = QrCore.encode(ref.getValue("text").jsonPrimitive.content, ref.getValue("mask").jsonPrimitive.int)!!
        assertEquals(ref.getValue("version").jsonPrimitive.int, ours.version)
        assertEquals(ref.getValue("rows").jsonArray.map { it.jsonPrimitive.content }, ours.modules.map { it.joinToString("") })
    }

    @Test fun `the runs draw every dark module once`() {
        val code = QrCore.encode(links[0])!!
        val seen = Array(code.size) { IntArray(code.size) }
        for ((x, y, w) in QrCore.runs(code)) for (i in 0 until w) seen[y][x + i] += 1
        assertEquals(code.modules.map { it.toList() }, seen.map { it.toList() })
    }
}
