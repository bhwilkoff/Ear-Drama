package com.example.appname.plays

import android.util.Xml
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class ScriptImportDiagTest {
    private fun events(xml: String): String {
        val p = Xml.newPullParser()
        p.setInput(ByteArrayInputStream(xml.toByteArray()), null)
        val sb = StringBuilder()
        var ev = p.eventType
        while (ev != org.xmlpull.v1.XmlPullParser.END_DOCUMENT) {
            when (ev) {
                org.xmlpull.v1.XmlPullParser.START_TAG -> sb.append("S:${p.name} ")
                org.xmlpull.v1.XmlPullParser.END_TAG -> sb.append("E:${p.name} ")
                org.xmlpull.v1.XmlPullParser.TEXT -> sb.append("T:${p.text} ")
                else -> sb.append("?$ev ")
            }
            ev = p.next()
        }
        return sb.toString().trim()
    }
    private fun docx(body: String): ByteArray {
        val out = ByteArrayOutputStream()
        ZipOutputStream(out).use { z -> z.putNextEntry(ZipEntry("word/document.xml")); z.write(body.toByteArray()); z.closeEntry() }
        return out.toByteArray()
    }
    private fun read(body: String) = (ScriptImport.read(docx(body), "a.docx") as? OwnText.Read)?.text
    private fun first(xml: String): org.xmlpull.v1.XmlPullParser {
        val p = Xml.newPullParser()
        p.setInput(ByteArrayInputStream(xml.toByteArray()), null)
        while (p.next() != org.xmlpull.v1.XmlPullParser.START_TAG) Unit
        return p
    }
    @Test fun nameIsQualified() = assertEquals("w:p", first("<w:p><w:t>x</w:t></w:p>").name)
    @Test fun nameIsLocal() = assertEquals("p", first("<w:p><w:t>x</w:t></w:p>").name)
    @Test fun prefixIsW() = assertEquals("w", first("<w:p><w:t>x</w:t></w:p>").prefix)
    @Test fun prefixIsNull() = assertEquals(null, first("<w:p><w:t>x</w:t></w:p>").prefix)
    @Test fun eventsPlain() = assertEquals("S:a S:b T:x E:b E:a", events("<a><b>x</b></a>"))
    @Test fun eventsQualified() = assertEquals("S:w:p S:w:t T:x E:w:t E:w:p", events("<w:p xmlns:w=\"w\"><w:t>x</w:t></w:p>"))
    @Test fun eventsDecl() = assertEquals("S:a T:x E:a", events("<?xml version=\"1.0\"?><a>x</a>"))
    @Test fun eventsUndeclared() = assertEquals("S:w:p S:w:t T:x E:w:t E:w:p", events("<w:p><w:t>x</w:t></w:p>"))
    @Test fun zipSimple() = assertEquals("x", read("<w:p><w:r><w:t>x</w:t></w:r></w:p>"))
    @Test fun zipDeclared() = assertEquals("x", read("<w:document xmlns:w=\"w\"><w:body><w:p><w:r><w:t>x</w:t></w:r></w:p></w:body></w:document>"))
    @Test fun zipPpr() = assertEquals("x", read("<w:p><w:pPr><w:rPr><w:b/></w:rPr></w:pPr><w:r><w:t>x</w:t></w:r></w:p>"))
    @Test fun zipTwo() = assertEquals("x\ny", read("<w:p><w:r><w:t>x</w:t></w:r></w:p><w:p><w:r><w:t>y</w:t></w:r></w:p>"))
    @Test fun zipOdt() {
        val out = ByteArrayOutputStream()
        ZipOutputStream(out).use { z -> z.putNextEntry(ZipEntry("content.xml")); z.write("<o><text:p>x</text:p></o>".toByteArray()); z.closeEntry() }
        assertEquals("x", (ScriptImport.read(out.toByteArray(), "a.odt") as? OwnText.Read)?.text)
    }
}
