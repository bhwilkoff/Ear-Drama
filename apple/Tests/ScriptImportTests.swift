import Foundation
import Testing

// A script from a Word, OpenDocument, RTF, web-page or PDF file (PLAYS-DESIGN §13 item 2): the port of
// js/script-import.test.js over the same fixtures (ScriptFixtures), and the words the person reads when a file is refused.

nonisolated private func plain(_ d: Data) throws -> String { String(decoding: d, as: UTF8.self) }

nonisolated private func read(_ bytes: [UInt8], _ name: String) throws -> String {
    try ScriptImport.read(Data(bytes), name: name, decodeText: plain)
}

nonisolated private func why(_ bytes: [UInt8], _ name: String) -> ScriptImport.Failure? {
    do { _ = try read(bytes, name); return nil } catch { return error as? ScriptImport.Failure }
}

struct ScriptImportTests {
    @Test(arguments: [false, true]) func aWordFileReadsAsTheLinesOfTheScript(deflated: Bool) throws {
        let docx = ScriptFixtures.zip(ScriptFixtures.docxFiles, deflated: deflated)
        #expect(try read(docx, "play.docx") == ScriptFixtures.docxWant, "paragraphs, tabs, breaks and tables; no comments, header, footnote, bold or deleted text")
    }

    @Test(arguments: [false, true]) func anOpenDocumentFileReadsAsTheLinesOfTheScript(deflated: Bool) throws {
        let odt = ScriptFixtures.zip(ScriptFixtures.odtFiles, deflated: deflated)
        #expect(try read(odt, "play.odt") == ScriptFixtures.odtWant, "paragraphs, breaks, spaces and cells; no comment, note or styles")
    }

    @Test func anRTFFileAndAPageReadAsTheLinesOfTheScript() throws {
        #expect(try read(Array(ScriptFixtures.rtf.utf8), "play.rtf") == ScriptFixtures.rtfWant, "par, line, tab, hex and unicode escapes, the groups to skip, a table row")
        #expect(try read(Array(ScriptFixtures.html.utf8), "play.html") == ScriptFixtures.htmlWant, "block elements are lines, scripts and styles are not read, a row is cells between tabs")
        #expect(ScriptImport.fromHTML(Array("<p>a</p>\n  <p>b</p>".utf8)) == "a\nb", "whitespace between blocks makes no line")
    }

    @Test func aTableInsideACellStaysInIt() {
        let xml = ScriptFixtures.w("<w:p><w:r><w:t>x</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:tbl><w:tr><w:tc><w:p><w:r><w:t>in</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:tc>"
            + "<w:tc><w:p><w:r><w:t>out</w:t></w:r></w:p></w:tc></w:tr></w:tbl>")
        #expect(ScriptImport.fromWordXML(Array(xml.utf8)) == "x\nin\tout")
    }

    @Test func aFileIsKnownByItsBytesFirstAndItsNameAfter() throws {
        #expect(try read(Array("<p>ANNA: Hi.</p>".utf8), "notes.txt") == "<p>ANNA: Hi.</p>", "a .txt without a doctype is text as it is")
        #expect(try read(Array("<!doctype html><p>ANNA: Hi.</p>".utf8), "notes.txt") == "ANNA: Hi.", "a page with a doctype is read as a page whatever its name")
        #expect(try read(Array("ANNA: Hi.\nBEN: Yo.\n".utf8), "play.txt") == "ANNA: Hi.\nBEN: Yo.\n", "plain text goes to the text reader as it was")
        #expect(ScriptImport.kind(of: ScriptFixtures.zip(ScriptFixtures.docxFiles, deflated: false), name: "a.zip") == .docx, "a Word file is known by what is in it, not its name")
        #expect(ScriptImport.kind(of: Array("%PDF-1.4\n".utf8), name: "x.txt") == .pdf)
        #expect(ScriptImport.kind(of: Array("plain".utf8), name: "x.pdf") == .text, "a PDF by name alone is not guessed")
    }

    @Test func aFileThatCannotBeReadIsRefused() {
        #expect(why(ScriptFixtures.zip([("a.txt", "x")], deflated: false), "x.docx") == .unreadable, "a ZIP that is not a document")
        let whole = ScriptFixtures.zip(ScriptFixtures.docxFiles, deflated: true)
        #expect(why(Array(whole.prefix(whole.count - 30)), "x.docx") == .unreadable, "a ZIP cut short")
        var lie = whole
        let name = Array("word/document.xml".utf8)
        let at = (0..<(lie.count - name.count)).first { lie[$0..<($0 + name.count)].elementsEqual(name) }!
        for i in (at + name.count)..<(at + name.count + 40) { lie[i] ^= 0xFF }
        #expect(why(lie, "x.docx") == .unreadable, "a deflate stream that is not one")
        #expect(why(ScriptFixtures.zip([("word/document.xml", ScriptFixtures.w("<w:p/>"))], deflated: false), "x.docx") == .empty, "a document with no words")
    }

    @Test func aFileOverFiveMegabytesIsRefusedBeforeItIsRead() {
        #expect(why([UInt8](repeating: 0, count: 5 * 1024 * 1024 + 1), "x.docx") == .tooBig)
        #expect(why([UInt8](repeating: 0x41, count: 5 * 1024 * 1024 + 1), "x.txt") == .tooBig)
    }

    @Test func theWordsOfARefusalAreTheWebs() {
        #expect(OwnFile.Refusal.too_big.words == "That file is over 5 MB.")
        #expect(OwnFile.Refusal.unreadable.words == "That file could not be read.")
        #expect(OwnFile.Refusal.empty.words == "There are no words.")
        #expect(OwnFile.Refusal.no_pdf_text.words == "This PDF has no text to read. Copy the text and paste it.")
        #expect(OwnFile.Refusal.too_long.words == "That file is too long." && OwnFile.Refusal.not_text.words == "That is not a text file. Copy the words and paste them.")
    }

    @Test func theAppReadsAWordFileThroughItsOwnTextReader() throws {
        let docx = Data(ScriptFixtures.zip(ScriptFixtures.docxFiles, deflated: true))
        #expect(try OwnFile.words(docx, name: "play.docx") == ScriptFixtures.docxWant)
        #expect(try OwnFile.words(Data("ANNA: Caf\u{E9}".utf8), name: "play.txt") == "ANNA: Caf\u{E9}", "plain text as it was")
        #expect(throws: OwnFile.Refusal.unreadable) { try OwnFile.words(Data(ScriptFixtures.zip([("a.txt", "x")], deflated: false)), name: "x.docx") }
        #expect(throws: OwnFile.Refusal.too_big) { try OwnFile.words(Data(count: ScriptImport.maxFile + 1), name: "x.txt") }
    }

    @Test func theDoorOffersEveryKindAndTheFieldShowsTheSample() {
        for id in ["public.plain-text", "public.rtf", "public.html", "com.adobe.pdf", "org.openxmlformats.wordprocessingml.document", "org.oasis.opendocument.text"] {
            #expect(OwnFile.openTypes.contains { $0.identifier == id }, "\(id)")
        }
        #expect(OwnText.sample == "ANNA: Who is there.\nSOUND: A KNOCK.\nBEN: (OFF) Only me.")
        let read = OwnScript.parse(OwnText.sample)
        #expect(read.parts.count == 2 && read.lines.map(\.kind) == ["speech", "sound", "speech"], "\(read.lines.map(\.kind))")
    }

    @Test func aTextWithNoPartIsStillAScriptToContinueWith() {
        let read = OwnScript.parse("Somebody knocks twice.\nNobody answers.")
        #expect(!read.lines.isEmpty, "\(read.lines.map(\.kind)) \(read.parts.count)")
        #expect(OwnScript.textRefusal("Somebody knocks twice.") == nil)
        #expect(OwnScript.builtRefusal(read.lines) == nil, "Next is not refused for want of a part: the parts page shows every line as No part")
    }

    #if os(macOS)
    @Test func aPDFReadsAsItsLinesAndAScanIsNamed() throws {
        let lines = ["ANNA: Who is there.", "(A knock.)", "BEN: Only me."]
        #expect(try ScriptImport.read(ScriptFixtures.pdf(lines: lines), name: "play.pdf", decodeText: plain) == lines.joined(separator: "\n"))
        #expect(why([UInt8](ScriptFixtures.scan()), "scan.pdf") == .noPDFText)
        #expect(why(Array("%PDF-1.4 not a pdf".utf8), "x.pdf") == .unreadable)
        #expect(throws: OwnFile.Refusal.no_pdf_text) { try OwnFile.words(ScriptFixtures.scan(), name: "scan.pdf") }
    }
    #endif
}
