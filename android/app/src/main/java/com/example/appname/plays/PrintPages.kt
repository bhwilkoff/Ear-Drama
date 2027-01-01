package com.example.appname.plays

/**
 * A script on paper (PLAYS-DESIGN §2.17, B24): a radio script in a monospaced face, 72 columns by 46 rows, so a page breaks
 * in the same place on every platform and prints alike on A4 and Letter. The mirror of js/print-core.js, held to
 * catalog/tests/golden/print_pages.json. Every word is the script's (§8 rule 2): the page adds only its layout's
 * punctuation, the colon after a name and a direction's parentheses.
 */
data class PrintPage(val lines: List<String>, val foot: String)

object PrintPages {
    const val WIDTH = 72
    const val HEIGHT = 46

    /** The number's column: four digits and a space. */
    private const val GUTTER = 5

    private enum class Kind { Say, Cue, Direction, Heading }

    private class Row(val speaker: String? = null, val text: String, val kind: Kind, val half: Boolean = false, var number: Int? = null)

    private class Block(val rows: List<Row>, val lead: Boolean = false, val heading: Boolean = false)

    // MARK: Text

    private val SPACES = Regex("[ \t\r\n]+")

    private fun length(s: String) = s.codePointCount(0, s.length)

    private fun words(s: String) = s.split(SPACES).filter { it.isNotEmpty() }

    private fun at(s: String, n: Int) = s.offsetByCodePoints(0, n)

    /** Greedy wrap: the first row holds [first] characters, the rest [rest]; a longer word is cut. */
    fun wrap(text: String, first: Int, rest: Int): List<String> {
        val out = ArrayList<String>()
        var row = ""
        fun room() = if (out.isEmpty()) first else rest
        for (next in words(text)) {
            var word = next
            if (row.isNotEmpty() && length(row) + 1 + length(word) <= room()) { row += " $word"; continue }
            if (row.isNotEmpty()) { out.add(row); row = "" }
            while (length(word) > room()) {
                val cut = at(word, room())
                out.add(word.substring(0, cut))
                word = word.substring(cut)
            }
            row = word
        }
        if (row.isNotEmpty()) out.add(row)
        return out
    }

    private fun opens(s: String) = s.trimStart().firstOrNull()?.let { it in "([" } == true

    private fun closes(s: String) = s.trimEnd().trimEnd { it in ".,;:!?" }.lastOrNull()?.let { it in ")]" } == true

    /** A layout row's words: a printed direction inside a speech in parentheses. */
    private fun rowText(row: PageRow, speech: Boolean): String {
        val out = StringBuilder()
        val runs = row.runs
        runs.forEachIndexed { i, r ->
            if (i > 0 && r.piece != runs[i - 1].piece && ScriptReading.spaceBetween(runs[i - 1].text, r.text)) out.append(' ')
            if (!speech || row.cue || r.said) {
                out.append(r.text)
            } else {
                val whole = runs.filter { it.piece == r.piece && !it.said }.joinToString("") { it.text }
                val open = (i == 0 || runs[i - 1].piece != r.piece) && !opens(whole)
                val close = (i == runs.size - 1 || runs[i + 1].piece != r.piece) && !closes(whole)
                if (open) out.append('(')
                out.append(r.text)
                if (close) out.append(')')
            }
        }
        return words(out.toString()).joinToString(" ")
    }

    private fun plain(s: String) = words(s.replace("_", "")).joinToString(" ")

    // MARK: Blocks

    private fun layout(script: PlayScript, line: ScriptLine) = PlayPage.layoutOf(line, script.roles.map { it.name }, emphasis = !script.isOwn)

    /** The parts that speak a line: more than one where the print ran a second speaker in. */
    private fun speakers(script: PlayScript, line: ScriptLine): List<PartID> =
        if (line.kind == ScriptLine.Kind.Speech && line.parts != null) layout(script, line).speeches.map { PartID.role(it.role) } else listOf(line.part)

    private fun rows(script: PlayScript, line: ScriptLine, number: Int, heading: Boolean): List<Row> {
        val out = ArrayList<Row>()
        if (heading) {
            out.add(Row(text = plain(line.source.orEmpty()), kind = Kind.Heading))
        } else if (line.kind == ScriptLine.Kind.Speech && line.parts != null) {
            for (sp in layout(script, line).speeches) {
                val name = (sp.name?.text ?: sp.role).uppercase()
                var named = name.isEmpty()
                for (r in sp.rows) {
                    val text = rowText(r, speech = true)
                    if (r.cue) {
                        if (!named) { out.add(Row(speaker = name, text = "", kind = Kind.Say)); named = true }
                        out.add(Row(text = text, kind = Kind.Cue))
                    } else {
                        out.add(Row(speaker = if (named) null else name, text = text, kind = Kind.Say, half = r.indent))
                        named = true
                    }
                }
                if (!named) out.add(Row(speaker = name, text = "", kind = Kind.Say))
            }
        } else {
            val text = rowText(layout(script, line).rows.firstOrNull() ?: PageRow(cue = false, indent = false), speech = false)
            out.add(
                if (line.kind == ScriptLine.Kind.Direction) {
                    Row(text = if ((opens(text) && closes(text)) || text.isEmpty()) text else "($text)", kind = Kind.Direction)
                } else {
                    Row(text = text, kind = Kind.Cue)
                },
            )
        }
        out.firstOrNull()?.number = number
        return out
    }

    /** The script (with [part], its sides: its lines, each with the line before it) as blocks in reading order. */
    private fun blocks(script: PlayScript, part: PartID?): List<Block> {
        val offset = script.wholeScript.lines.indexOfFirst { it.id == script.lines.firstOrNull()?.id }.coerceAtLeast(0)
        val heads = HashSet<String>()
        val before = HashMap<String, MutableList<String>>()
        for (s in ScriptReading.sectionsOf(script)) {
            if (s.isLine) heads.add(s.line) else before.getOrPut(s.line) { ArrayList() }.add(s.title)
        }
        val mine = HashSet<Int>()
        if (part != null) script.lines.forEachIndexed { i, l -> if (part in speakers(script, l)) mine.add(i) }
        val out = ArrayList<Block>()
        script.lines.forEachIndexed { i, line ->
            val lead = part != null && i !in mine && (i + 1) in mine
            if (part != null && i !in mine && !lead) return@forEachIndexed
            if (part == null) before[line.id]?.forEach { out.add(Block(listOf(Row(text = plain(it), kind = Kind.Heading)), heading = true)) }
            val isHead = line.id in heads
            out.add(Block(rows(script, line, offset + i + 1, isHead), lead = lead, heading = isHead))
        }
        return out
    }

    /** A block's printed rows: the number's column, then the words. */
    private fun print(block: Block, width: Int): List<String> {
        val body = width - GUTTER
        val out = ArrayList<String>()
        for (r in block.rows) {
            var indent = 0
            var turn = 0
            var text = r.text
            if (r.kind == Kind.Say) {
                if (r.speaker != null) {
                    text = r.speaker + ":" + if (r.text.isEmpty()) "" else " ${r.text}"
                    turn = 4
                } else {
                    indent = if (r.half) 6 else 4
                    turn = 2
                }
            } else if (r.kind == Kind.Direction) {
                indent = 8
            }
            val first = body - indent
            wrap(text, first, first - turn).forEachIndexed { i, line ->
                val n = r.number
                val number = if (out.isEmpty() && n != null) n.toString().padStart(4) + " " else " ".repeat(GUTTER)
                out.add((number + " ".repeat(indent + if (i > 0) turn else 0) + line).trimEnd())
            }
        }
        return out
    }

    /** Blocks that stay together where they fit a page: a heading with what follows, a line before with mine. */
    private fun units(list: List<Block>): List<List<Block>> {
        val out = ArrayList<List<Block>>()
        var held = ArrayList<Block>()
        for (b in list) {
            held.add(b)
            if (b.heading || b.lead) continue
            out.add(held)
            held = ArrayList()
        }
        if (held.isNotEmpty()) out.add(held)
        return out
    }

    /** The first page's head: the title, the authors, and the parts (sides: the one), each with a cast name held here. */
    private fun header(script: PlayScript, part: PartID?, cast: Map<PartID, String>, width: Int): List<List<String>> {
        val ids = if (part != null) listOf(part) else script.castParts.map { it.id }.filter { it.isSpeaking }
        val named = ids.map { id ->
            val person = cast[id]?.trim().orEmpty()
            id.title.uppercase() + if (person.isEmpty()) "" else " ($person)"
        }
        val by = script.authorLine
        val title = wrap(script.title, width, width) + if (by.isEmpty()) emptyList() else wrap(by, width, width)
        if (named.isEmpty()) return listOf(title)
        return listOf(title, named.flatMap { n -> wrap(n, width, width - 4).mapIndexed { i, l -> if (i > 0) "    $l" else l } })
    }

    private fun foot(title: String, page: Int, count: Int, width: Int): String {
        val of = "$page of $count"
        val room = width - length(of) - 2
        val t = words(title).joinToString(" ")
        val cut = if (length(t) > room) t.substring(0, at(t, room - 1)) + "\u2026" else t
        return cut + " ".repeat(width - length(of) - length(cut)) + of
    }

    /** The pages. [part] gives sides; [cast] is the names this device holds. A block moves whole to the next page; only one longer than a page is cut. */
    fun pages(script: PlayScript, part: PartID? = null, cast: Map<PartID, String> = emptyMap(), width: Int = WIDTH, height: Int = HEIGHT): List<PrintPage> {
        val pages = ArrayList<MutableList<String>>().apply { add(ArrayList()) }
        fun flush() { if (pages.last().isNotEmpty()) pages.add(ArrayList()) }
        fun place(unit: List<List<String>>) {
            val lines = unit.flatMapIndexed { i, b -> if (i > 0) listOf("") + b else b }
            val gap = if (pages.last().isEmpty()) 0 else 1
            if (pages.last().size + gap + lines.size <= height) {
                if (gap > 0) pages.last().add("")
                pages.last().addAll(lines)
                return
            }
            if (lines.size <= height) { flush(); pages.last().addAll(lines); return }
            if (unit.size > 1) { unit.forEach { place(listOf(it)) }; return }
            lines.chunked(height).forEach { flush(); pages.last().addAll(it) }
        }
        header(script, part, cast, width).forEach { place(listOf(it)) }
        for (unit in units(blocks(script, part))) {
            val printed = unit.map { print(it, width) }.filter { it.isNotEmpty() }
            if (printed.isNotEmpty()) place(printed)
        }
        return pages.mapIndexed { i, lines -> PrintPage(lines, foot(script.title, i + 1, pages.size, width)) }
    }
}
