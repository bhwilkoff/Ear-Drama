package com.example.appname.plays

import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.max

/**
 * A QR code for a link (ISO/IEC 18004), the Kotlin twin of js/qr-core.js: byte mode, error correction M, versions 1
 * to 10 (up to 213 bytes, far past any link the app shares), the mask chosen by the standard's penalty score. Written
 * here because the app takes no third-party code for it. QrCoreTest holds it to the standard and to another encoder.
 */
object QrCore {
    class Code(val version: Int, val size: Int, val mask: Int, val modules: Array<IntArray>)

    /** Light modules kept clear on every side: a camera reads nothing without them. */
    const val QUIET = 4
    const val MAX_VERSION = 10

    /** Per version at level M: error-correction codewords per block, then the data codewords of each block. */
    private val BLOCKS: List<Pair<Int, List<Int>>> = listOf(
        0 to emptyList(),
        10 to listOf(16), 16 to listOf(28), 26 to listOf(44), 18 to listOf(32, 32), 24 to listOf(43, 43),
        16 to listOf(27, 27, 27, 27), 18 to listOf(31, 31, 31, 31), 22 to listOf(38, 38, 39, 39), 22 to listOf(36, 36, 36, 37, 37), 26 to listOf(43, 43, 43, 43, 44),
    )
    private val ALIGN: List<List<Int>> = listOf(
        emptyList(), emptyList(), listOf(6, 18), listOf(6, 22), listOf(6, 26), listOf(6, 30), listOf(6, 34), listOf(6, 22, 38), listOf(6, 24, 42), listOf(6, 26, 46), listOf(6, 28, 50),
    )
    private val EXP = IntArray(512)
    private val LOG = IntArray(256)

    init {
        var x = 1
        for (i in 0 until 255) {
            EXP[i] = x
            LOG[x] = i
            x = x shl 1
            if ((x and 0x100) != 0) x = x xor 0x11d
        }
        for (i in 255 until 512) EXP[i] = EXP[i - 255]
    }

    private fun mul(a: Int, b: Int) = if (a != 0 && b != 0) EXP[LOG[a] + LOG[b]] else 0

    /** The Reed-Solomon remainder of [data] for [n] error-correction codewords. */
    fun remainder(data: List<Int>, n: Int): IntArray {
        var gen = intArrayOf(1)
        for (i in 0 until n) {
            val next = IntArray(gen.size + 1)
            for (j in gen.indices) {
                next[j] = next[j] xor gen[j]
                next[j + 1] = next[j + 1] xor mul(gen[j], EXP[i])
            }
            gen = next
        }
        val rem = IntArray(n)
        for (b in data) {
            val f = b xor rem[0]
            for (j in 0 until n - 1) rem[j] = rem[j + 1]
            rem[n - 1] = 0
            for (j in 0 until n) rem[j] = rem[j] xor mul(gen[j + 1], f)
        }
        return rem
    }

    private fun capacity(v: Int) = BLOCKS[v].second.sum()

    private fun countBits(v: Int) = if (v < 10) 8 else 16

    /** The smallest version that holds [n] bytes, or 0 when none here does. */
    private fun versionFor(n: Int): Int {
        for (v in 1..MAX_VERSION) if (4 + countBits(v) + 8 * n <= 8 * capacity(v)) return v
        return 0
    }

    /** The data and error-correction codewords in the order they are laid down. */
    private fun codewords(bytes: List<Int>, v: Int): List<Int> {
        val total = capacity(v)
        val bits = ArrayList<Int>()
        fun put(value: Int, len: Int) { for (i in len - 1 downTo 0) bits.add((value ushr i) and 1) }
        put(4, 4)
        put(bytes.size, countBits(v))
        for (b in bytes) put(b, 8)
        put(0, minOf(4, total * 8 - bits.size))
        while (bits.size % 8 != 0) bits.add(0)
        val data = ArrayList<Int>()
        for (i in bits.indices step 8) data.add(bits.subList(i, i + 8).fold(0) { a, b -> (a shl 1) or b })
        var pad = 0xec
        while (data.size < total) {
            data.add(pad)
            pad = pad xor (0xec xor 0x11)
        }
        val (ec, sizes) = BLOCKS[v]
        val blocks = ArrayList<Pair<List<Int>, IntArray>>()
        var at = 0
        for (n in sizes) {
            val d = data.subList(at, at + n).toList()
            at += n
            blocks.add(d to remainder(d, ec))
        }
        val out = ArrayList<Int>()
        for (i in 0 until sizes.last()) for (b in blocks) if (i < b.first.size) out.add(b.first[i])
        for (i in 0 until ec) for (b in blocks) out.add(b.second[i])
        return out
    }

    /** A BCH remainder: [value] shifted past [bits] places and reduced by [poly]. */
    private fun bch(value: Int, poly: Int, bits: Int): Int {
        var r = value shl bits
        var i = 31 - Integer.numberOfLeadingZeros(r)
        while (i >= bits) {
            r = r xor (poly shl (i - bits))
            i = 31 - Integer.numberOfLeadingZeros(r)
        }
        return r
    }

    fun formatBits(mask: Int): Int = ((mask shl 10) or bch(mask, 0x537, 10)) xor 0x5412

    fun versionBits(v: Int): Int = (v shl 12) or bch(v, 0x1f25, 12)

    private fun masked(k: Int, x: Int, y: Int): Boolean = when (k) {
        0 -> (x + y) % 2 == 0
        1 -> y % 2 == 0
        2 -> x % 3 == 0
        3 -> (x + y) % 3 == 0
        4 -> (x / 3 + y / 2) % 2 == 0
        5 -> (x * y) % 2 + (x * y) % 3 == 0
        6 -> ((x * y) % 2 + (x * y) % 3) % 2 == 0
        else -> ((x + y) % 2 + (x * y) % 3) % 2 == 0
    }

    private class Frame(val size: Int, val m: Array<IntArray>, val fn: Array<BooleanArray>)

    /** The function patterns of a version: `m` the modules, `fn` which of them carry no data. */
    private fun frame(v: Int): Frame {
        val size = 17 + 4 * v
        val m = Array(size) { IntArray(size) }
        val fn = Array(size) { BooleanArray(size) }
        fun set(x: Int, y: Int, dark: Boolean) {
            if (x >= 0 && y >= 0 && x < size && y < size) {
                m[y][x] = if (dark) 1 else 0
                fn[y][x] = true
            }
        }
        fun finder(cx: Int, cy: Int) {
            for (dy in -4..4) for (dx in -4..4) {
                val d = max(abs(dx), abs(dy))
                set(cx + dx, cy + dy, d != 2 && d != 4)
            }
        }
        finder(3, 3)
        finder(size - 4, 3)
        finder(3, size - 4)
        for (i in 8 until size - 8) {
            set(i, 6, i % 2 == 0)
            set(6, i, i % 2 == 0)
        }
        val centers = ALIGN[v]
        for (cy in centers) for (cx in centers) {
            if ((cx == 6 && cy == 6) || (cx == 6 && cy == size - 7) || (cx == size - 7 && cy == 6)) continue
            for (dy in -2..2) for (dx in -2..2) set(cx + dx, cy + dy, max(abs(dx), abs(dy)) != 1)
        }
        for (i in 0 until 9) {
            set(8, i, i == 6)
            set(i, 8, i == 6)
        }
        for (i in 0 until 8) {
            set(size - 1 - i, 8, false)
            set(8, size - 1 - i, i == 7)
        }
        if (v >= 7) {
            val bits = versionBits(v)
            for (i in 0 until 18) {
                val a = size - 11 + (i % 3)
                val b = i / 3
                val dark = ((bits ushr i) and 1) == 1
                set(a, b, dark)
                set(b, a, dark)
            }
        }
        return Frame(size, m, fn)
    }

    private fun placeFormat(m: Array<IntArray>, size: Int, mask: Int) {
        val bits = formatBits(mask)
        fun bit(i: Int) = (bits ushr i) and 1
        for (i in 0..5) m[i][8] = bit(i)
        m[7][8] = bit(6)
        m[8][8] = bit(7)
        m[8][7] = bit(8)
        for (i in 9 until 15) m[8][14 - i] = bit(i)
        for (i in 0 until 8) m[8][size - 1 - i] = bit(i)
        for (i in 8 until 15) m[size - 15 + i][8] = bit(i)
    }

    private val FINDER_LIKE = listOf(intArrayOf(1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0), intArrayOf(0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1))

    /** The standard's four penalty rules. */
    private fun penalty(m: Array<IntArray>, size: Int): Int {
        var score = 0
        fun runs(get: (Int, Int) -> Int) {
            for (a in 0 until size) {
                var run = 1
                for (b in 1..size) {
                    if (b < size && get(a, b) == get(a, b - 1)) { run += 1; continue }
                    if (run >= 5) score += run - 2
                    run = 1
                }
                var b = 0
                while (b + 10 < size) {
                    if (FINDER_LIKE.any { p -> (0 until 11).all { k -> get(a, b + k) == p[k] } }) score += 40
                    b += 1
                }
            }
        }
        runs { a, b -> m[a][b] }
        runs { a, b -> m[b][a] }
        for (y in 0 until size - 1) for (x in 0 until size - 1) {
            val c = m[y][x]
            if (c == m[y][x + 1] && c == m[y + 1][x] && c == m[y + 1][x + 1]) score += 3
        }
        val dark = m.sumOf { row -> row.sum() }
        score += floor(abs(dark * 100.0 / (size * size) - 50) / 5).toInt() * 10
        return score
    }

    /**
     * The code for [text] (UTF-8), `modules[y][x]` 1 for dark; null when it is longer than version 10 holds. [mask]
     * (0 to 7) is chosen by penalty unless given.
     */
    fun encode(text: String, mask: Int? = null): Code? {
        val bytes = text.toByteArray(Charsets.UTF_8).map { it.toInt() and 0xFF }
        val version = versionFor(bytes.size)
        if (version == 0) return null
        val words = codewords(bytes, version)
        val f = frame(version)
        val size = f.size
        var i = 0
        var right = size - 1
        while (right >= 1) {
            if (right == 6) right = 5
            for (vert in 0 until size) for (j in 0 until 2) {
                val x = right - j
                val y = if (((right + 1) and 2) == 0) size - 1 - vert else vert
                if (f.fn[y][x]) continue
                if (i < words.size * 8) f.m[y][x] = (words[i ushr 3] ushr (7 - (i and 7))) and 1
                i += 1
            }
            right -= 2
        }
        var best: Code? = null
        var bestScore = Int.MAX_VALUE
        for (k in 0 until 8) {
            if (mask != null && k != mask) continue
            val out = Array(size) { f.m[it].copyOf() }
            for (y in 0 until size) for (x in 0 until size) if (!f.fn[y][x] && masked(k, x, y)) out[y][x] = out[y][x] xor 1
            placeFormat(out, size, k)
            val score = penalty(out, size)
            if (best == null || score < bestScore) {
                best = Code(version, size, k, out)
                bestScore = score
            }
        }
        return best
    }

    /** The dark modules as runs along each row, `(x, y, width)` in module units with no quiet zone: what a canvas fills. */
    fun runs(code: Code): List<Triple<Int, Int, Int>> {
        val out = ArrayList<Triple<Int, Int, Int>>()
        for (y in 0 until code.size) {
            var x = 0
            while (x < code.size) {
                if (code.modules[y][x] == 0) { x += 1; continue }
                var w = 1
                while (x + w < code.size && code.modules[y][x + w] == 1) w += 1
                out.add(Triple(x, y, w))
                x += w
            }
        }
        return out
    }
}
