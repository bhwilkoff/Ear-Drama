package com.example.appname.plays

import android.util.Xml
import java.io.ByteArrayInputStream
import java.io.FilterInputStream
import java.io.IOException
import java.io.InputStream
import java.nio.charset.Charset
import java.util.zip.ZipInputStream
import org.xmlpull.v1.XmlPullParser

/**
 * A script from a Word, OpenDocument, RTF or web-page file (PLAYS-DESIGN §13 item 2, ANDROID-DESIGN §4.23), the port of
 * js/script-import.js. Each reader answers the file's words as plain text, as the person would have pasted them: one line to a
 * paragraph, a table row to a line with its cells between tabs. Bold and italic, comments, headers, footnotes and pictures are left
 * out. A PDF is named and refused: this device has no text extraction for one.
 */
object ScriptImport {
    const val MAX_FILE = 5 * 1024 * 1024
    const val MAX_INFLATED = 32 * 1024 * 1024

    /** Rules switched off, so a test can show that each one is held by the cases and not by chance. Empty in the app. */
    @Volatile internal var without: Set<String> = emptySet()
    private fun on(rule: String) = rule !in without

    /** A stream's bytes, one more than [MAX_FILE] at most: nothing past that is read, and that many says "too big". */
    fun bytesOf(stream: InputStream): ByteArray {
        val out = java.io.ByteArrayOutputStream()
        val buffer = ByteArray(16 * 1024)
        while (out.size() <= MAX_FILE) {
            val n = stream.read(buffer, 0, minOf(buffer.size, MAX_FILE + 1 - out.size()))
            if (n <= 0) break
            out.write(buffer, 0, n)
        }
        return out.toByteArray()
    }

    /** The file's words, or why not: `too_big`, `pdf`, `unreadable`, `empty`, and what [OwnText.decode] says of a text file. */
    fun read(b: ByteArray, name: String): OwnText {
        if (b.size > MAX_FILE && on("size")) return OwnText.Refused("too_big")
        val text: String = try {
            when {
                starts(b, 0x25, 0x50, 0x44, 0x46) && on("pdf") -> return OwnText.Refused("pdf")
                starts(b, 0x7b, 0x5c, 0x72, 0x74, 0x66) -> fromRtf(String(b, Charset.forName("windows-1252")))
                starts(b, 0x50, 0x4b, 3, 4) -> fromZip(b) ?: return OwnText.Refused("unreadable")
                isHtml(b, name) -> when (val got = OwnText.decode(b)) {
                    is OwnText.Refused -> return got
                    is OwnText.Read -> fromHtml(got.text)
                }
                else -> return OwnText.decode(b)
            }
        } catch (_: IOException) {
            return OwnText.Refused("unreadable")
        } catch (_: org.xmlpull.v1.XmlPullParserException) {
            return OwnText.Refused("unreadable")
        } catch (_: RuntimeException) {
            return OwnText.Refused("unreadable")
        }
        return if (text.isBlank()) OwnText.Refused("empty") else OwnText.Read(text)
    }

    private fun starts(b: ByteArray, vararg x: Int) = b.size >= x.size && x.indices.all { (b[it].toInt() and 0xff) == x[it] }

    private fun isHtml(b: ByteArray, name: String): Boolean {
        val ext = name.substringAfterLast('.', "").lowercase()
        if (ext == "html" || ext == "htm" || ext == "xhtml") return true
        val head = String(b, 0, minOf(b.size, 512), Charsets.UTF_8)
        return Regex("^\\s*<(!doctype html|html)\\b", RegexOption.IGNORE_CASE).containsMatchIn(head)
    }

    // ---- The text so far ----

    /** The text so far, with a table cell's words held back until the cell closes. */
    private class Builder {
        var out = StringBuilder()
        var cell: StringBuilder? = null
        var depth = 0

        fun add(t: String) { cell?.append(t) ?: out.append(t) }
        fun eol() { cell?.append(' ') ?: out.append('\n') }
        fun atLine() = cell == null && (out.isEmpty() || out.last() == '\n')
        fun soft() { if (cell == null && out.isNotEmpty() && out.last() != '\n') out.append('\n') }
        fun cellOpen() { if (depth++ == 0) cell = StringBuilder() }
        fun cellClose() {
            if (depth > 0 && --depth == 0) {
                out.append(cell.toString().trim()).append(if (on("cells")) '\t' else ' ')
                cell = null
            }
        }
        fun rowClose() {
            if (depth == 0) {
                val endsLine = out.isNotEmpty() && out.last() == '\n'
                if (out.isNotEmpty() && out.last() == '\t') out.setLength(out.length - 1)
                if (!endsLine) out.append('\n')
            }
        }
        fun done(): String = out.toString().replace(Regex("\r\n?"), "\n").replace('\u00a0', ' ').replace(Regex("[ \t]+\n"), "\n")
            .removePrefix("\uFEFF").replace(Regex("\n{4,}"), "\n\n\n").trim()
    }

    /** Keeps a subtree out: `active()` is true from an open of one of `names` to its matching close. */
    private class Skipper(val names: Set<String>) {
        var name: String? = null
        var depth = 0
        fun open(n: String): Boolean {
            if (name == null) {
                if (n in names) { name = n; depth = 1; return true }
                return false
            }
            if (n == name) depth += 1
            return true
        }
        fun close(n: String): Boolean {
            if (name == null) return false
            if (n == name && --depth == 0) name = null
            return true
        }
        fun active() = name != null
    }

    // ---- ZIP: .docx and .odt ----

    /** At most [MAX_INFLATED] bytes come out of an entry; past that the file is refused. */
    private class Bounded(stream: InputStream) : FilterInputStream(stream) {
        var n = 0L
        override fun read(): Int {
            val c = super.read()
            if (c >= 0) count(1)
            return c
        }
        override fun read(b: ByteArray, off: Int, len: Int): Int {
            val c = super.read(b, off, len)
            if (c > 0) count(c)
            return c
        }
        private fun count(k: Int) {
            n += k
            if (n > MAX_INFLATED && on("bound")) throw IOException("inflates past the bound")
        }
    }

    private fun fromZip(b: ByteArray): String? {
        ZipInputStream(ByteArrayInputStream(b)).use { zip ->
            while (true) {
                val entry = zip.nextEntry ?: return null
                val word = entry.name == "word/document.xml"
                if (!word && entry.name != "content.xml") continue
                val parser = Xml.newPullParser()
                parser.setInput(Bounded(zip), null)
                return if (word) fromWordXml(parser) else fromOdfXml(parser)
            }
        }
    }

    /** The tag as written, `w:p`, whether the parser answers it whole or as a prefix and a local name. */
    private fun qualified(parser: XmlPullParser): String {
        val name = parser.name
        val prefix = parser.prefix
        return (if (prefix.isNullOrEmpty() || name.contains(':')) name else "$prefix:$name").lowercase()
    }

    private fun attribute(parser: XmlPullParser, qualified: String): String? {
        for (i in 0 until parser.attributeCount) {
            val name = parser.getAttributeName(i)
            val prefix = parser.getAttributePrefix(i)
            if ((if (prefix.isNullOrEmpty() || name.contains(':')) name else "$prefix:$name") == qualified) return parser.getAttributeValue(i)
        }
        return null
    }

    private fun walk(parser: XmlPullParser, open: (String, XmlPullParser) -> Unit, close: (String) -> Unit, text: (String) -> Unit) {
        var ev = parser.eventType
        while (ev != XmlPullParser.END_DOCUMENT) {
            when (ev) {
                XmlPullParser.START_TAG -> open(qualified(parser), parser)
                XmlPullParser.END_TAG -> close(qualified(parser))
                XmlPullParser.TEXT, XmlPullParser.CDSECT -> text(parser.text)
            }
            ev = parser.next()
        }
    }

    private val WORD_SKIP = setOf("w:rpr", "w:ppr", "w:instrtext", "mc:fallback", "w:commentreference")

    /** word/document.xml: paragraphs, line breaks, tabs, runs; a table is lines of cells between tabs. */
    internal fun fromWordXml(parser: XmlPullParser): String {
        val b = Builder()
        val skip = Skipper(WORD_SKIP.filter { (it != "mc:fallback" || on("docx-fallback")) && (it != "w:instrtext" || on("docx-instr")) }.toSet())
        var inText = false
        walk(
            parser,
            open = { n, _ ->
                if (!skip.open(n)) {
                    when {
                        n == "w:t" || (n == "w:deltext" && !on("docx-deleted")) || (n == "w:instrtext" && !on("docx-instr")) -> inText = true
                        (n == "w:tab" && on("docx-tabs")) || n == "w:ptab" -> b.add("\t")
                        (n == "w:br" && on("docx-breaks")) || n == "w:cr" -> b.eol()
                        n == "w:nobreakhyphen" -> b.add("-")
                        n == "w:tc" -> b.cellOpen()
                    }
                }
            },
            close = { n ->
                if (!skip.close(n)) {
                    when {
                        n == "w:t" || n == "w:deltext" || n == "w:instrtext" -> inText = false
                        n == "w:p" && on("docx-paragraph") -> b.eol()
                        n == "w:tc" -> b.cellClose()
                        n == "w:tr" -> b.rowClose()
                    }
                }
            },
            text = { t -> if (inText && !skip.active()) b.add(t) },
        )
        return b.done()
    }

    private val ODF_SKIP = setOf(
        "office:annotation", "text:note", "text:tracked-changes", "office:automatic-styles", "office:font-face-decls", "office:scripts", "office:settings",
    )

    /** content.xml: paragraphs and headings, breaks, tabs, runs of spaces; comments and notes left out. */
    internal fun fromOdfXml(parser: XmlPullParser): String {
        val b = Builder()
        val skip = Skipper(ODF_SKIP.filter { (it != "text:note" || on("odt-notes")) && (it != "office:annotation" || on("odt-comments")) }.toSet())
        var para = 0
        walk(
            parser,
            open = { n, p ->
                if (!skip.open(n)) {
                    when (n) {
                        "text:p", "text:h" -> para += 1
                        "text:line-break" -> b.eol()
                        "text:tab" -> b.add("\t")
                        "text:s" -> if (on("odt-spaces")) b.add(" ".repeat(minOf(200, attribute(p, "text:c")?.toIntOrNull() ?: 1)))
                        "table:table-cell", "table:covered-table-cell" -> b.cellOpen()
                    }
                }
            },
            close = { n ->
                if (!skip.close(n)) {
                    when (n) {
                        "text:p", "text:h" -> { para = maxOf(0, para - 1); b.eol() }
                        "table:table-cell", "table:covered-table-cell" -> b.cellClose()
                        "table:table-row" -> b.rowClose()
                    }
                }
            },
            text = { t -> if (para > 0 && !skip.active()) b.add(if (on("odt-collapse")) t.replace(Regex("[ \t\r\n]+"), " ") else t) },
        )
        return b.done()
    }

    // ---- HTML ----

    private val ENTITY = mapOf(
        "amp" to "&", "lt" to "<", "gt" to ">", "quot" to "\"", "apos" to "'", "nbsp" to " ", "mdash" to "—", "ndash" to "–", "hellip" to "…",
        "lsquo" to "‘", "rsquo" to "’", "ldquo" to "“", "rdquo" to "”", "copy" to "©", "eacute" to "é", "egrave" to "è", "agrave" to "à",
        "aacute" to "á", "iacute" to "í", "oacute" to "ó", "uacute" to "ú", "uuml" to "ü", "ouml" to "ö", "auml" to "ä", "ccedil" to "ç",
        "ntilde" to "ñ", "middot" to "·", "bull" to "•",
    )
    private val ENTITY_RE = Regex("&(#x[0-9a-f]+|#\\d+|[a-z]+);", RegexOption.IGNORE_CASE)

    private fun unescape(s: String): String {
        if (!on("html-entities")) return s
        return ENTITY_RE.replace(s) { m ->
            val e = m.groupValues[1]
            if (e[0] == '#') {
                val n = if (e[1] == 'x' || e[1] == 'X') e.substring(2).toIntOrNull(16) else e.substring(1).toIntOrNull()
                if (n != null && n > 0 && n <= 0x10ffff) String(Character.toChars(n)) else ""
            } else {
                ENTITY[e.lowercase()] ?: m.value
            }
        }
    }

    private val HTML_SKIP = setOf("head", "script", "style", "noscript", "template", "title", "svg")
    private val HTML_BLOCK = setOf(
        "p", "div", "h1", "h2", "h3", "h4", "h5", "h6", "li", "ul", "ol", "blockquote", "section", "article", "header", "footer",
        "pre", "table", "tbody", "thead", "tfoot", "dl", "dt", "dd", "hr", "center", "figure", "main", "form",
    )
    private val SPACES = Regex("[ \t\r\n\u000c]+")

    private fun isNameChar(c: Char) = c.isLetterOrDigit() && c.code < 128 || c == '_' || c == ':' || c == '.' || c == '-'

    /**
     * Calls [open] (name, selfClosing), [close] and [text] (raw, cdata) in document order, names lowercased. A hand scan, not a
     * regex: a long attribute would overflow the stack of an alternation.
     */
    private fun scan(src: String, open: (String, Boolean) -> Unit, close: (String) -> Unit, text: (String, Boolean) -> Unit) {
        var at = 0
        var i = 0
        val n = src.length
        fun flush(to: Int) { if (to > at) text(src.substring(at, to), false) }
        while (true) {
            val lt = src.indexOf('<', i)
            if (lt < 0 || lt + 1 >= n) break
            val c = src[lt + 1]
            if (c == '!' || c == '?') {
                if (src.startsWith("<!--", lt)) {
                    val e = src.indexOf("-->", lt + 4)
                    if (e >= 0) { flush(lt); at = e + 3; i = at; continue }
                }
                if (src.startsWith("<![CDATA[", lt)) {
                    val e = src.indexOf("]]>", lt + 9)
                    if (e >= 0) { flush(lt); text(src.substring(lt + 9, e), true); at = e + 3; i = at; continue }
                }
                val e = src.indexOf('>', lt + 2)
                if (e >= 0) { flush(lt); at = e + 1; i = at; continue }
                i = lt + 1
                continue
            }
            var p = lt + 1
            val closing = c == '/'
            if (closing) p += 1
            if (p >= n || !(src[p].isLetter() && src[p].code < 128)) { i = lt + 1; continue }
            val nameStart = p
            while (p < n && isNameChar(src[p])) p += 1
            val name = src.substring(nameStart, p).lowercase()
            val restStart = p
            while (p < n && src[p] != '>') {
                if (src[p] == '"' || src[p] == '\'') {
                    val q = src.indexOf(src[p], p + 1)
                    if (q < 0) { p = n; break }
                    p = q + 1
                } else {
                    p += 1
                }
            }
            if (p >= n) { i = lt + 1; continue }
            val end = p
            flush(lt)
            at = end + 1
            i = at
            if (closing) { close(name); continue }
            val rest = src.substring(restStart, end)
            val self = rest.trimEnd().endsWith("/")
            open(name, self)
            if (self) close(name)
        }
        if (at < n) text(src.substring(at), false)
    }

    /** A page's body: block elements become lines, `<br>` a line, a table row a line of cells between tabs. */
    internal fun fromHtml(src: String): String {
        val b = Builder()
        val skip = Skipper(if (on("html-script")) HTML_SKIP else HTML_SKIP - "script")
        var pre = 0
        val block = if (on("html-blocks")) HTML_BLOCK else setOf("pre")
        scan(
            src,
            open = { n, _ ->
                if (!skip.open(n)) {
                    when {
                        n == "br" -> b.eol()
                        n == "td" || n == "th" -> b.cellOpen()
                        n == "tr" -> b.soft()
                        n in block -> { b.soft(); if (n == "pre") pre += 1 }
                    }
                }
            },
            close = { n ->
                if (!skip.close(n)) {
                    when {
                        n == "td" || n == "th" -> b.cellClose()
                        n == "tr" -> b.rowClose()
                        n in block -> { b.soft(); if (n == "pre") pre = maxOf(0, pre - 1) }
                    }
                }
            },
            text = { t, raw ->
                if (!skip.active()) {
                    val s = if (raw) t else unescape(t)
                    val t2 = if (pre > 0) s else s.replace(SPACES, " ")
                    if (t2 != " " || !b.atLine()) b.add(t2)
                }
            },
        )
        return b.done().replace(Regex("(?m)^ +| +$"), "")
    }

    // ---- RTF ----

    private val RTF_SKIP = setOf(
        "fonttbl", "colortbl", "stylesheet", "info", "pict", "header", "headerl", "headerr", "headerf", "footer", "footerl", "footerr", "footerf",
        "footnote", "annotation", "listtable", "listoverridetable", "revtbl", "rsidtbl", "generator", "themedata", "colorschememapping", "latentstyles",
        "datastore", "fldinst", "xmlnstbl", "private", "bkmkstart", "bkmkend", "object", "shpinst", "nonshppict", "filetbl", "listtext", "pnseclvl",
        "atnid", "atnauthor",
    )
    private val RTF_CHAR = mapOf(
        "par" to "\n", "line" to "\n", "tab" to "\t", "cell" to "\t", "emdash" to "—", "endash" to "–", "lquote" to "‘", "rquote" to "’",
        "ldblquote" to "“", "rdblquote" to "”", "bullet" to "•", "emspace" to " ", "enspace" to " ", "qmspace" to " ", "page" to "\n", "sect" to "\n",
    )
    private val CODEPAGE = mapOf(932 to "shift_jis", 936 to "gbk", 949 to "euc-kr", 950 to "big5", 65001 to "utf-8")

    private fun rtfCharset(cp: Int): Charset {
        for (label in listOfNotNull(CODEPAGE[cp], "windows-$cp", "windows-1252")) {
            try { return Charset.forName(label) } catch (_: Exception) { /* the next label */ }
        }
        return Charset.forName("windows-1252")
    }

    /** The RTF's words: groups, control words with a number and one space after, `\'hh` bytes in its code page, `\uN` with `\uc` skipped. */
    internal fun fromRtf(src: String): String {
        val b = Builder()
        val cp = Regex("\\\\ansicpg(\\d+)").find(src)?.groupValues?.get(1)?.toIntOrNull() ?: 1252
        val charset = rtfCharset(cp)
        val stack = ArrayList<IntArray>()
        var skip = 0
        var uc = 1
        var drop = 0
        val bytes = java.io.ByteArrayOutputStream()
        fun flush() { if (bytes.size() > 0) { b.add(String(bytes.toByteArray(), charset)); bytes.reset() } }
        fun out(t: String) { if (skip == 0) { flush(); b.add(t) } }
        var i = 0
        while (i < src.length) {
            val c = src[i]
            if (c == '{') { stack.add(intArrayOf(skip, uc)); i += 1; if (skip > 0) skip += 1; continue }
            if (c == '}') { stack.removeLastOrNull()?.let { skip = it[0]; uc = it[1] }; i += 1; continue }
            if (c == '\r' || c == '\n') { i += 1; continue }
            if (c != '\\') {
                if (drop > 0) drop -= 1 else if (skip == 0) out(c.toString())
                i += 1
                continue
            }
            if (i + 1 >= src.length) break
            val n = src[i + 1]
            if (n == '\'') {
                val byte = src.substring(minOf(i + 2, src.length), minOf(i + 4, src.length)).toIntOrNull(16)
                i += 4
                if (drop > 0) { drop -= 1; continue }
                if (skip == 0 && byte != null && on("rtf-hex")) bytes.write(byte)
                continue
            }
            if (!(n.isLetter() && n.code < 128)) {
                i += 2
                when {
                    n == '*' -> if (skip == 0) skip = 1
                    n == '~' -> out(" ")
                    n == '_' -> out("-")
                    n == '\\' || n == '{' || n == '}' -> out(n.toString())
                    n == '\n' || n == '\r' -> out("\n")
                }
                continue
            }
            var j = i + 1
            while (j < src.length && src[j].isLetter() && src[j].code < 128) j += 1
            val word = src.substring(i + 1, j)
            var arg: Int? = null
            var k = j
            if (k < src.length && src[k] == '-') k += 1
            val digits = k
            while (k < src.length && src[k] in '0'..'9') k += 1
            if (k > digits) { arg = src.substring(j, k).toIntOrNull() ?: 0; j = k }
            if (j < src.length && src[j] == ' ') j += 1
            i = j
            if (word in RTF_SKIP && !(word == "fonttbl" && !on("rtf-fonttbl")) && !(word == "info" && !on("rtf-info"))) { if (skip == 0) skip = 1; continue }
            if (skip > 0) continue
            when {
                word == "uc" -> uc = arg ?: 1
                word == "u" -> if (on("rtf-unicode")) {
                    val v = arg ?: 0
                    out((if (v < 0) v + 65536 else v).toChar().toString())
                    drop = if (on("rtf-drop")) uc else 0
                }
                word == "row" -> { flush(); b.rowClose() }
                (word == "par" && on("rtf-par")) || word == "line" || word == "page" || word == "sect" -> { flush(); b.eol() }
                word == "par" -> Unit
                word == "cell" -> { flush(); b.add("\t") }
                RTF_CHAR.containsKey(word) -> out(RTF_CHAR.getValue(word))
                word == "bin" && arg != null && arg > 0 -> i += arg
            }
        }
        flush()
        return b.done().replace(Regex("\t+\n"), "\n")
    }
}
