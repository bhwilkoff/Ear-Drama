import Compression
import Foundation

// The fixtures of js/script-import.test.js, byte for byte: tiny real .docx and .odt files (a stored ZIP and a deflated
// one), an .rtf and an .html, each with the lines it must read back as.
nonisolated enum ScriptFixtures {
    private static let crcTable: [UInt32] = (0..<256).map { n in
        var c = UInt32(n)
        for _ in 0..<8 { c = c & 1 == 1 ? 0xEDB8_8320 ^ (c >> 1) : c >> 1 }
        return c
    }

    private static func crc32(_ b: [UInt8]) -> UInt32 {
        var c: UInt32 = 0xFFFF_FFFF
        for x in b { c = crcTable[Int((c ^ UInt32(x)) & 0xFF)] ^ (c >> 8) }
        return c ^ 0xFFFF_FFFF
    }

    private static func le(_ n: Int, _ w: Int) -> [UInt8] { (0..<w).map { UInt8((n >> (8 * $0)) & 0xFF) } }

    static func deflate(_ raw: [UInt8]) -> [UInt8] {
        guard !raw.isEmpty else { return [] }
        var dst = [UInt8](repeating: 0, count: raw.count + raw.count / 8 + 1024)
        let n = raw.withUnsafeBufferPointer { s in
            dst.withUnsafeMutableBufferPointer { d in compression_encode_buffer(d.baseAddress!, d.count, s.baseAddress!, s.count, nil, COMPRESSION_ZLIB) }
        }
        return Array(dst[0..<n])
    }

    /// A ZIP of `files` in order (name to text), each stored or deflated.
    static func zip(_ files: [(String, String)], deflated: Bool) -> [UInt8] {
        var out: [UInt8] = []
        var central: [UInt8] = []
        var count = 0
        for (name, text) in files {
            let raw = Array(text.utf8)
            let data = deflated ? deflate(raw) : raw
            let nm = Array(name.utf8)
            let method = deflated ? 8 : 0
            let at = out.count
            out += le(0x04034b50, 4) + le(20, 2) + le(0, 2) + le(method, 2) + le(0, 4) + le(Int(crc32(raw)), 4) + le(data.count, 4) + le(raw.count, 4) + le(nm.count, 2) + le(0, 2) + nm + data
            central += le(0x02014b50, 4) + le(20, 2) + le(20, 2) + le(0, 2) + le(method, 2) + le(0, 4) + le(Int(crc32(raw)), 4) + le(data.count, 4) + le(raw.count, 4)
                + le(nm.count, 2) + le(0, 2) + le(0, 2) + le(0, 2) + le(0, 2) + le(0, 4) + le(at, 4) + nm
            count += 1
        }
        return out + central + le(0x06054b50, 4) + le(0, 2) + le(0, 2) + le(count, 2) + le(count, 2) + le(central.count, 4) + le(out.count, 4) + le(0, 2)
    }

    static func w(_ body: String) -> String { "<?xml version=\"1.0\"?><w:document xmlns:w=\"w\"><w:body>\(body)</w:body></w:document>" }
    static func p(_ runs: String...) -> String { "<w:p><w:pPr><w:rPr><w:b/></w:rPr></w:pPr>\(runs.joined())</w:p>" }
    static func r(_ t: String) -> String { "<w:r><w:rPr><w:b/><w:i/></w:rPr><w:t xml:space=\"preserve\">\(t)</w:t></w:r>" }

    static let docxBody = w([
        p(r("ANNA"), "<w:r><w:tab/></w:r>", r("Who is there &amp; why?")),
        p("<w:r><w:rPr><w:i/></w:rPr><w:t>(A knock.)</w:t></w:r>"),
        p(),
        p(r("BEN: Only me."), "<w:r><w:br/></w:r>", r("Let me in."), "<w:r><w:instrText>PAGE</w:instrText></w:r>", "<w:del><w:r><w:delText>gone</w:delText></w:r></w:del>",
          "<mc:AlternateContent><mc:Choice><w:r><w:t>box</w:t></w:r></mc:Choice><mc:Fallback><w:r><w:t>box</w:t></w:r></mc:Fallback></mc:AlternateContent>"),
        "<w:tbl><w:tr><w:tc><w:p><w:r><w:t>CAL</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Hello</w:t></w:r></w:p><w:p><w:r><w:t>there.</w:t></w:r></w:p></w:tc></w:tr>"
            + "<w:tr><w:tc><w:p><w:r><w:t>DOT</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Hi.</w:t></w:r></w:p></w:tc></w:tr></w:tbl>",
        p(r("Caf&#233; ")),
    ].joined())
    static let docxWant = "ANNA\tWho is there & why?\n(A knock.)\n\nBEN: Only me.\nLet me in.box\nCAL\tHello there.\nDOT\tHi.\nCaf\u{E9}"
    static let docxFiles: [(String, String)] = [
        ("[Content_Types].xml", "<Types/>"), ("word/document.xml", docxBody),
        ("word/comments.xml", "<w:comments><w:comment><w:p><w:r><w:t>NOTE</w:t></w:r></w:p></w:comment></w:comments>"),
        ("word/header1.xml", "<w:hdr><w:p><w:r><w:t>HEAD</w:t></w:r></w:p></w:hdr>"),
        ("word/footnotes.xml", "<w:footnotes><w:p><w:r><w:t>FOOT</w:t></w:r></w:p></w:footnotes>"),
    ]

    static let odt = """
    <?xml version="1.0"?><office:document-content><office:automatic-styles><style:style>STYLE</style:style></office:automatic-styles><office:body><office:text>
      <text:h text:outline-level="1">THE PLAY</text:h>
      <text:p text:style-name="P1">ANNA<text:tab/>Who  is <text:span text:style-name="B">there</text:span>?<text:line-break/>Say it<text:s text:c="3"/>again.<office:annotation><text:p>COMMENT</text:p></office:annotation><text:note><text:note-body><text:p>FOOTNOTE</text:p></text:note-body></text:note></text:p>
      <text:p/>
      <table:table><table:table-row><table:table-cell><text:p>BEN</text:p></table:table-cell><table:table-cell><text:p>Only me.</text:p></table:table-cell></table:table-row></table:table>
      <text:p>Caf&#xe9; &amp; co</text:p></office:text></office:body></office:document-content>
    """
    static let odtWant = "THE PLAY\nANNA\tWho is there?\nSay it   again.\n\nBEN\tOnly me.\nCaf\u{E9} & co"
    static let odtFiles: [(String, String)] = [("mimetype", "application/vnd.oasis.opendocument.text"), ("content.xml", odt), ("meta.xml", "<m>META</m>")]

    static let rtf = #"{\rtf1\ansi\ansicpg1252\deff0{\fonttbl{\f0 Arial;}}{\colortbl;\red0\green0\blue0;}{\stylesheet{\s0 Normal;}}{\info{\title SECRET}}{\*\generator Word;}\pard\b ANNA\b0\tab Who is there?\par (A knock.)\par\par BEN\tab Caf\'e9 \u8212? and \u-10179?\u-8976?\uc0\u233 x\line Next\par {\pict\wmetafile8 deadbeef}{\header HEADTEXT}\trowd\intbl A\cell B\cell\row\pard Last \{ok\} \\ done\par}"#
    static let rtfWant = "ANNA\tWho is there?\n(A knock.)\n\nBEN\tCaf\u{E9} \u{2014} and \u{1F4F0}\u{E9}x\nNext\nA\tB\nLast {ok} \\ done"

    static let html = """
    <!DOCTYPE html><html><head><title>TITLE</title></head><body><style>p{color:red}</style><script>var x = "<p>no</p>";</script>
    <h1>THE PLAY</h1>
    <p><b>ANNA:</b> Who is there?</p>
    <p><br></p>
    <p>(A knock.)<br>BEN: Only&nbsp;me &amp; you.</p>
    <table><tr><td>CAL</td><td>Hello</td></tr><tr><td>DOT</td><td>Hi.</td></tr></table>
    <pre>kept
    rows</pre><div>Caf&eacute; &#233; &#xE9;</div></body></html>
    """
    static let htmlWant = "THE PLAY\nANNA: Who is there?\n\n(A knock.)\nBEN: Only me & you.\nCAL\tHello\nDOT\tHi.\nkept\nrows\nCaf\u{E9} \u{E9} \u{E9}"
}

#if os(macOS)
import CoreGraphics
import CoreText

extension ScriptFixtures {
    /// A one-page PDF with a text layer: one line of text per element, top to bottom.
    static func pdf(lines: [String]) -> Data {
        let data = NSMutableData()
        var box = CGRect(x: 0, y: 0, width: 612, height: 792)
        let ctx = CGContext(consumer: CGDataConsumer(data: data)!, mediaBox: &box, nil)!
        ctx.beginPDFPage(nil)
        for (i, line) in lines.enumerated() {
            let s = NSAttributedString(string: line, attributes: [kCTFontAttributeName as NSAttributedString.Key: CTFontCreateWithName("Helvetica" as CFString, 14, nil)])
            ctx.textPosition = CGPoint(x: 72, y: 700 - Double(i) * 24)
            CTLineDraw(CTLineCreateWithAttributedString(s), ctx)
        }
        ctx.endPDFPage()
        ctx.closePDF()
        return data as Data
    }

    /// A one-page PDF that is only a picture: no text layer, as a scan is.
    static func scan() -> Data {
        let data = NSMutableData()
        var box = CGRect(x: 0, y: 0, width: 200, height: 200)
        let ctx = CGContext(consumer: CGDataConsumer(data: data)!, mediaBox: &box, nil)!
        let pixels = CGContext(data: nil, width: 8, height: 8, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue)!
        pixels.setFillColor(gray: 0.5, alpha: 1)
        pixels.fill(CGRect(x: 0, y: 0, width: 8, height: 8))
        ctx.beginPDFPage(nil)
        ctx.draw(pixels.makeImage()!, in: CGRect(x: 10, y: 10, width: 180, height: 180))
        ctx.endPDFPage()
        ctx.closePDF()
        return data as Data
    }
}
#endif
