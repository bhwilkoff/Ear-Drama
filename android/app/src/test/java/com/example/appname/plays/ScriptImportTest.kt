package com.example.appname.plays

import java.io.ByteArrayOutputStream
import java.util.zip.CRC32
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream
import org.junit.After
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * A script from a Word, OpenDocument, RTF or web-page file (PLAYS-DESIGN §13 item 2), the port of js/script-import.test.js over the
 * shipped [ScriptImport]: tiny real .docx and .odt files built here (a stored ZIP and a deflated one), an .rtf, an .html; each must
 * read back as the lines of the script. Every rule is switched off in turn ([ScriptImport.without]) and the same cases must fail.
 * Robolectric supplies the platform's XmlPullParser.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class ScriptImportTest {
    @After fun restore() { ScriptImport.without = emptySet() }

    private fun zip(files: Map<String, ByteArray>, deflated: Boolean): ByteArray {
        val out = ByteArrayOutputStream()
        ZipOutputStream(out).use { z ->
            for ((name, raw) in files) {
                val e = ZipEntry(name)
                if (deflated) {
                    e.method = ZipEntry.DEFLATED
                } else {
                    e.method = ZipEntry.STORED
                    e.size = raw.size.toLong()
                    e.compressedSize = raw.size.toLong()
                    e.crc = CRC32().also { it.update(raw) }.value
                }
                z.putNextEntry(e)
                z.write(raw)
                z.closeEntry()
            }
        }
        return out.toByteArray()
    }

    private fun zipOf(deflated: Boolean, vararg files: Pair<String, String>) = zip(files.associate { it.first to it.second.toByteArray() }, deflated)

    private fun w(body: String) = "<?xml version=\"1.0\"?><w:document xmlns:w=\"w\" xmlns:mc=\"mc\"><w:body>$body</w:body></w:document>"
    private fun p(vararg runs: String) = "<w:p><w:pPr><w:rPr><w:b/></w:rPr></w:pPr>${runs.joinToString("")}</w:p>"
    private fun r(t: String) = "<w:r><w:rPr><w:b/><w:i/></w:rPr><w:t xml:space=\"preserve\">$t</w:t></w:r>"

    private val docxBody = w(
        p(r("ANNA"), "<w:r><w:tab/></w:r>", r("Who is there &amp; why?")) +
            p("<w:r><w:rPr><w:i/></w:rPr><w:t>(A knock.)</w:t></w:r>") +
            p() +
            p(
                r("BEN: Only me."), "<w:r><w:br/></w:r>", r("Let me in."), "<w:r><w:instrText>PAGE</w:instrText></w:r>",
                "<w:del><w:r><w:delText>gone</w:delText></w:r></w:del>",
                "<mc:AlternateContent><mc:Choice><w:r><w:t>box</w:t></w:r></mc:Choice><mc:Fallback><w:r><w:t>box</w:t></w:r></mc:Fallback></mc:AlternateContent>",
            ) +
            "<w:tbl><w:tr><w:tc><w:p><w:r><w:t>CAL</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Hello</w:t></w:r></w:p><w:p><w:r><w:t>there.</w:t></w:r></w:p></w:tc></w:tr>" +
            "<w:tr><w:tc><w:p><w:r><w:t>DOT</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Hi.</w:t></w:r></w:p></w:tc></w:tr></w:tbl>" +
            p(r("Caf&#233; ")),
    )
    private val docxWant = "ANNA\tWho is there & why?\n(A knock.)\n\nBEN: Only me.\nLet me in.box\nCAL\tHello there.\nDOT\tHi.\nCafé"
    private val docxFiles = arrayOf(
        "[Content_Types].xml" to "<Types/>", "word/document.xml" to docxBody,
        "word/comments.xml" to "<w:comments><w:comment><w:p><w:r><w:t>NOTE</w:t></w:r></w:p></w:comment></w:comments>",
        "word/header1.xml" to "<w:hdr><w:p><w:r><w:t>HEAD</w:t></w:r></w:p></w:hdr>",
        "word/footnotes.xml" to "<w:footnotes><w:p><w:r><w:t>FOOT</w:t></w:r></w:p></w:footnotes>",
    )

    private val odt = """<?xml version="1.0"?><office:document-content xmlns:office="o" xmlns:style="s" xmlns:text="t" xmlns:table="b"><office:automatic-styles><style:style>STYLE</style:style></office:automatic-styles><office:body><office:text>
  <text:h text:outline-level="1">THE PLAY</text:h>
  <text:p text:style-name="P1">ANNA<text:tab/>Who  is <text:span text:style-name="B">there</text:span>?<text:line-break/>Say it<text:s text:c="3"/>again.<office:annotation><text:p>COMMENT</text:p></office:annotation><text:note><text:note-body><text:p>FOOTNOTE</text:p></text:note-body></text:note></text:p>
  <text:p/>
  <table:table><table:table-row><table:table-cell><text:p>BEN</text:p></table:table-cell><table:table-cell><text:p>Only me.</text:p></table:table-cell></table:table-row></table:table>
  <text:p>Caf&#xe9; &amp; co</text:p></office:text></office:body></office:document-content>"""
    private val odtWant = "THE PLAY\nANNA\tWho is there?\nSay it   again.\n\nBEN\tOnly me.\nCafé & co"

    private val rtfText = """{\rtf1\ansi\ansicpg1252\deff0{\fonttbl{\f0 Arial;}}{\colortbl;\red0\green0\blue0;}{\stylesheet{\s0 Normal;}}{\info{\title SECRET}}{\*\generator Word;}\pard\b ANNA\b0\tab Who is there?\par (A knock.)\par\par BEN\tab Caf\'e9 \u8212? and \u-10179?\u-8976?\uc0\u233 x\line Next\par {\pict\wmetafile8 deadbeef}{\header HEADTEXT}\trowd\intbl A\cell B\cell\row\pard Last \{ok\} \\ done\par}"""
    private val rtfWant = "ANNA\tWho is there?\n(A knock.)\n\nBEN\tCafé — and 📰éx\nNext\nA\tB\nLast {ok} \\ done"

    private val htmlText = """<!DOCTYPE html><html><head><title>TITLE</title></head><body><style>p{color:red}</style><script>var x = "<p>no</p>";</script>
<h1>THE PLAY</h1>
<p><b>ANNA:</b> Who is there?</p>
<p><br></p>
<p>(A knock.)<br>BEN: Only&nbsp;me &amp; you.</p>
<table><tr><td>CAL</td><td>Hello</td></tr><tr><td>DOT</td><td>Hi.</td></tr></table>
<pre>kept
rows</pre><div>Caf&eacute; &#233; &#xE9;</div></body></html>"""
    private val htmlWant = "THE PLAY\nANNA: Who is there?\n\n(A knock.)\nBEN: Only me & you.\nCAL\tHello\nDOT\tHi.\nkept\nrows\nCafé é é"

    private fun text(b: ByteArray, name: String): OwnText = ScriptImport.read(b, name)
    private fun words(b: ByteArray, name: String): String? = (text(b, name) as? OwnText.Read)?.text
    private fun why(b: ByteArray, name: String): String? = (text(b, name) as? OwnText.Refused)?.why

    private class Fails {
        val list = mutableListOf<String>()
        fun eq(got: Any?, want: Any?, name: String) { if (got != want) list += "$name\n   got  $got\n   want $want" }
    }

    private val groups: Map<String, (Fails) -> Unit> = linkedMapOf(
        "docxStored" to { f -> f.eq(words(zipOf(false, *docxFiles), "play.docx"), docxWant, "docx stored") },
        "docxDeflated" to { f -> f.eq(words(zipOf(true, *docxFiles), "play.docx"), docxWant, "docx deflated") },
        "odtStored" to { f -> f.eq(words(zipOf(false, "mimetype" to "application/vnd.oasis.opendocument.text", "content.xml" to odt, "meta.xml" to "<m>META</m>"), "play.odt"), odtWant, "odt stored") },
        "odtDeflated" to { f -> f.eq(words(zipOf(true, "mimetype" to "application/vnd.oasis.opendocument.text", "content.xml" to odt, "meta.xml" to "<m>META</m>"), "play.odt"), odtWant, "odt deflated") },
        "rtf" to { f -> f.eq(words(rtfText.toByteArray(Charsets.ISO_8859_1), "play.rtf"), rtfWant, "rtf") },
        "html" to { f -> f.eq(words(htmlText.toByteArray(), "play.html"), htmlWant, "html") },
        "textRouting" to { f ->
            f.eq(words("<p>ANNA: Hi.</p>".toByteArray(), "notes.txt"), "<p>ANNA: Hi.</p>", "a .txt without a doctype is text as it is")
            f.eq(words("<!doctype html><p>ANNA: Hi.</p>".toByteArray(), "notes.txt"), "ANNA: Hi.", "a page with a doctype is read as a page whatever its name")
            f.eq(words("ANNA: Hi.\nBEN: Yo.\n".toByteArray(), "play.txt"), "ANNA: Hi.\nBEN: Yo.\n", "plain text is read as it was")
            f.eq(words("ANNA: Hi.".toByteArray(), "x.docx"), "ANNA: Hi.", "a .docx name over plain text is read as text")
            f.eq(words(zipOf(false, *docxFiles), "a.zip"), docxWant, "a Word file is known by what is in it, not its name")
        },
        "pdf" to { f ->
            f.eq(why("%PDF-1.4\n".toByteArray(), "x.pdf"), "pdf", "a PDF is named, by its bytes")
            f.eq(why("plain".toByteArray(), "x.pdf"), null, "a PDF by name alone is not guessed")
        },
        "notADocument" to { f -> f.eq(why(zipOf(false, "a.txt" to "x"), "x.docx"), "unreadable", "a ZIP that is not a document is refused") },
        "cutShort" to { f ->
            val broken = zipOf(true, *docxFiles)
            val at = String(broken, Charsets.ISO_8859_1).indexOf("word/document.xml") + 17
            f.eq(why(broken.copyOf(at + 100), "x.docx"), "unreadable", "a ZIP cut short is refused")
        },
        "notDeflate" to { f ->
            val lie = zipOf(true, *docxFiles)
            val at = String(lie, Charsets.ISO_8859_1).indexOf("word/document.xml") + 17
            for (i in at until at + 40) lie[i] = (lie[i].toInt() xor 0xff).toByte()
            f.eq(why(lie, "x.docx"), "unreadable", "a deflate stream that is not one is refused")
        },
        "noWords" to { f -> f.eq(why(zipOf(false, "word/document.xml" to w("<w:p/>")), "x.docx"), "empty", "a document with no words is refused") },
        "tooBig" to { f -> f.eq(why(ByteArray(5 * 1024 * 1024 + 1), "x.docx"), "too_big", "a file over 5 MB is refused before it is read") },
        "inflatesPastBound" to { f ->
            val line = "<w:p><w:r><w:t>${"a".repeat(1000)}</w:t></w:r></w:p>"
            val huge = ("<w:document xmlns:w=\"w\"><w:body>" + line.repeat(34 * 1024) + "</w:body></w:document>").toByteArray()
            f.eq(why(zip(mapOf("word/document.xml" to huge), true), "x.docx"), "unreadable", "an entry that inflates past 32 MB is refused")
        },
        "blocksAndCells" to { f ->
            f.eq(ScriptImport.fromHtml("<p>a</p>\n  <p>b</p>"), "a\nb", "whitespace between blocks makes no line")
            val nested = w("<w:p><w:r><w:t>x</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:tbl><w:tr><w:tc><w:p><w:r><w:t>in</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:tc><w:tc><w:p><w:r><w:t>out</w:t></w:r></w:p></w:tc></w:tr></w:tbl>")
            f.eq(words(zipOf(false, "word/document.xml" to nested), "n.docx"), "x\nin\tout", "a table inside a cell stays in it")
        },
    )

    private fun run(name: String): List<String> = Fails().also { groups.getValue(name)(it) }.list
    private fun suite(): List<String> = groups.keys.flatMap(::run)
    private fun check(name: String) { val fails = run(name); assertTrue(fails.joinToString("\n"), fails.isEmpty()) }

    @Test fun docxStored() = check("docxStored")
    @Test fun docxDeflated() = check("docxDeflated")
    @Test fun odtStored() = check("odtStored")
    @Test fun odtDeflated() = check("odtDeflated")
    @Test fun rtf() = check("rtf")
    @Test fun html() = check("html")
    @Test fun textRouting() = check("textRouting")
    @Test fun pdf() = check("pdf")
    @Test fun notADocument() = check("notADocument")
    @Test fun cutShort() = check("cutShort")
    @Test fun notDeflate() = check("notDeflate")
    @Test fun noWords() = check("noWords")
    @Test fun tooBig() = check("tooBig")
    @Test fun inflatesPastBound() = check("inflatesPastBound")
    @Test fun blocksAndCells() = check("blocksAndCells")

    /** The cases that can see [rule] go; the 33 MB one only for the bound it tests. */
    private fun held(rule: String) {
        ScriptImport.without = setOf(rule)
        val fails = groups.keys.filter { (it == "inflatesPastBound") == (rule == "bound") }.flatMap(::run)
        ScriptImport.without = emptySet()
        assertTrue("no case fails without the rule $rule", fails.isNotEmpty())
    }

    @Test fun heldCells() = held("cells")
    @Test fun heldDocxTabs() = held("docx-tabs")
    @Test fun heldDocxBreaks() = held("docx-breaks")
    @Test fun heldDocxParagraph() = held("docx-paragraph")
    @Test fun heldDocxDeleted() = held("docx-deleted")
    @Test fun heldDocxFallback() = held("docx-fallback")
    @Test fun heldDocxInstr() = held("docx-instr")
    @Test fun heldOdtNotes() = held("odt-notes")
    @Test fun heldOdtComments() = held("odt-comments")
    @Test fun heldOdtSpaces() = held("odt-spaces")
    @Test fun heldOdtCollapse() = held("odt-collapse")
    @Test fun heldRtfFonttbl() = held("rtf-fonttbl")
    @Test fun heldRtfInfo() = held("rtf-info")
    @Test fun heldRtfHex() = held("rtf-hex")
    @Test fun heldRtfDrop() = held("rtf-drop")
    @Test fun heldRtfUnicode() = held("rtf-unicode")
    @Test fun heldRtfPar() = held("rtf-par")
    @Test fun heldHtmlScript() = held("html-script")
    @Test fun heldHtmlEntities() = held("html-entities")
    @Test fun heldHtmlBlocks() = held("html-blocks")
    @Test fun heldBound() = held("bound")
    @Test fun heldSize() = held("size")
    @Test fun heldPdf() = held("pdf")
}
