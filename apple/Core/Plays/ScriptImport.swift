// A script from a Word, OpenDocument, RTF, web-page or PDF file (PLAYS-DESIGN §13 item 2, iOS-DESIGN §4.21, macOS-DESIGN §4.11):
// the port of js/script-import.js, reader for reader, held to the same fixtures (ScriptImportTests). Each reader answers a
// file's words as plain text, as the person would have pasted them: a paragraph or line break is a newline, a table row is
// one line with its cells between tabs. Bold, italic, comments, headers, footnotes and pictures are left out; no word is
// corrected. The ZIP is read here over Foundation, its deflate by the Compression framework; the markup by one small
// tokenizer, so nothing is fetched or run. A PDF is read by PDFKit where the platform has it.
//
// PURE: no screen, no storage, no network, no clock.

import Compression
import Foundation
#if canImport(PDFKit) && !os(tvOS)
import PDFKit
#endif

nonisolated enum ScriptImport {
    enum Failure: Error, Equatable, Sendable {
        /// Over 5 MB, judged on the size before anything is read.
        case tooBig
        /// A PDF with no text layer (a scan).
        case noPDFText
        /// A ZIP that is not a Word or OpenDocument file, a cut-short or corrupt one, an entry that inflates past the bound, a locked PDF.
        case unreadable
        /// Read, and no words.
        case empty
    }

    static let maxFile = 5 * 1024 * 1024
    static let maxInflated = 32 * 1024 * 1024

    typealias Sc = Unicode.Scalar

    // MARK: Entities

    private static let entities: [String: String] = [
        "amp": "&", "lt": "<", "gt": ">", "quot": "\"", "apos": "'", "nbsp": " ", "mdash": "\u{2014}", "ndash": "\u{2013}", "hellip": "\u{2026}",
        "lsquo": "\u{2018}", "rsquo": "\u{2019}", "ldquo": "\u{201C}", "rdquo": "\u{201D}", "copy": "\u{A9}", "eacute": "\u{E9}", "egrave": "\u{E8}",
        "agrave": "\u{E0}", "aacute": "\u{E1}", "iacute": "\u{ED}", "oacute": "\u{F3}", "uacute": "\u{FA}", "uuml": "\u{FC}", "ouml": "\u{F6}",
        "auml": "\u{E4}", "ccedil": "\u{E7}", "ntilde": "\u{F1}", "middot": "\u{B7}", "bull": "\u{2022}",
    ]

    private static func isHex(_ c: Sc) -> Bool { (c.value >= 48 && c.value <= 57) || (c.value >= 65 && c.value <= 70) || (c.value >= 97 && c.value <= 102) }
    private static func isDigit(_ c: Sc) -> Bool { c.value >= 48 && c.value <= 57 }
    private static func isLetter(_ c: Sc) -> Bool { (c.value >= 65 && c.value <= 90) || (c.value >= 97 && c.value <= 122) }

    static func unescape(_ s: String) -> String {
        guard s.contains("&") else { return s }
        let u = Array(s.unicodeScalars)
        var out = String.UnicodeScalarView()
        var i = 0
        while i < u.count {
            guard u[i] == "&" else { out.append(u[i]); i += 1; continue }
            var j = i + 1
            var replaced: String?
            if j < u.count, u[j] == "#" {
                j += 1
                if j < u.count, u[j] == "x" || u[j] == "X" {
                    var k = j + 1
                    var n: UInt64 = 0
                    while k < u.count, isHex(u[k]) { n = min(n * 16 + UInt64(Int(String(u[k]), radix: 16)!), 0xFFFF_FFFF); k += 1 }
                    if k > j + 1, k < u.count, u[k] == ";" { replaced = codePoint(n); j = k + 1 }
                }
                if replaced == nil {
                    var k = i + 2
                    var n: UInt64 = 0
                    while k < u.count, isDigit(u[k]) { n = min(n * 10 + UInt64(u[k].value - 48), 0xFFFF_FFFF); k += 1 }
                    if k > i + 2, k < u.count, u[k] == ";" { replaced = codePoint(n); j = k + 1 }
                }
            } else {
                var k = j
                while k < u.count, isLetter(u[k]) { k += 1 }
                if k > j, k < u.count, u[k] == ";" {
                    let name = String(String.UnicodeScalarView(u[j..<k])).lowercased()
                    if let v = entities[name] { replaced = v; j = k + 1 }
                }
            }
            if let replaced { out.append(contentsOf: replaced.unicodeScalars); i = j } else { out.append(u[i]); i += 1 }
        }
        return String(out)
    }

    private static func codePoint(_ n: UInt64) -> String {
        guard n > 0, n <= 0x10FFFF, let s = Sc(UInt32(n)) else { return "" }
        return String(s)
    }

    // MARK: Tokenizer

    private static let lt = UInt8(ascii: "<"), gt = UInt8(ascii: ">"), bang = UInt8(ascii: "!"), qm = UInt8(ascii: "?")
    private static let dq = UInt8(ascii: "\""), sq = UInt8(ascii: "'"), slash = UInt8(ascii: "/"), minus = UInt8(ascii: "-")

    private static func isSpace(_ b: UInt8) -> Bool { b == 32 || (b >= 9 && b <= 13) }
    private static func isNameByte(_ b: UInt8) -> Bool {
        (b >= 48 && b <= 57) || (b >= 65 && b <= 90) || (b >= 97 && b <= 122) || b == 95 || b == 58 || b == 46 || b == minus
    }
    private static func isAlpha(_ b: UInt8) -> Bool { (b >= 65 && b <= 90) || (b >= 97 && b <= 122) }

    private static func find(_ pat: [UInt8], in src: [UInt8], from: Int) -> Int? {
        guard from >= 0, src.count >= pat.count else { return nil }
        var i = from
        let last = src.count - pat.count
        while i <= last {
            if src[i] == pat[0] {
                var k = 1
                while k < pat.count, src[i + k] == pat[k] { k += 1 }
                if k == pat.count { return i }
            }
            i += 1
        }
        return nil
    }

    private static func has(_ pat: [UInt8], _ src: [UInt8], at: Int) -> Bool {
        at + pat.count <= src.count && src[at..<(at + pat.count)].elementsEqual(pat)
    }

    private static func text(_ src: [UInt8], _ from: Int, _ to: Int) -> String { String(decoding: src[from..<to], as: UTF8.self) }

    /// name="value" pairs in a tag's remains, names lowercased, values unescaped; later ones win.
    private static func attributes(_ rest: ArraySlice<UInt8>) -> [String: String] {
        var out: [String: String] = [:]
        let b = Array(rest)
        var i = 0
        while i < b.count {
            var j = i
            while j < b.count, isNameByte(b[j]) { j += 1 }
            guard j > i else { i += 1; continue }
            var k = j
            while k < b.count, isSpace(b[k]) { k += 1 }
            guard k < b.count, b[k] == UInt8(ascii: "=") else { i += 1; continue }
            k += 1
            while k < b.count, isSpace(b[k]) { k += 1 }
            guard k < b.count, b[k] == dq || b[k] == sq, let close = b[(k + 1)...].firstIndex(of: b[k]) else { i += 1; continue }
            out[text(b, i, j).lowercased()] = unescape(text(b, k + 1, close))
            i = close + 1
        }
        return out
    }

    /// Calls `open(name, attrs, selfClosing)`, `close(name)` and `text(raw, isCData)` in document order. Names are lowercased.
    private static func scan(_ src: [UInt8], open: (String, [String: String]) -> Void, close: (String) -> Void, text emit: (String, Bool) -> Void) {
        var at = 0
        var i = 0
        let n = src.count
        while i < n {
            guard src[i] == lt else { i += 1; continue }
            var end = -1
            if has([lt, bang, minus, minus], src, at: i), let c = find([minus, minus, gt], in: src, from: i + 4) {
                if i > at { emit(text(src, at, i), false) }
                end = c + 3
            } else if has(Array("<![CDATA[".utf8), src, at: i), let c = find(Array("]]>".utf8), in: src, from: i + 9) {
                if i > at { emit(text(src, at, i), false) }
                emit(text(src, i + 9, c), true)
                end = c + 3
            } else if i + 1 < n, src[i + 1] == bang || src[i + 1] == qm {
                guard let c = src[(i + 2)...].firstIndex(of: gt) else { i += 1; continue }
                if i > at { emit(text(src, at, i), false) }
                end = c + 1
            } else {
                var j = i + 1
                let closing = j < n && src[j] == slash
                if closing { j += 1 }
                guard j < n, isAlpha(src[j]) else { i += 1; continue }
                let nameStart = j
                while j < n, isNameByte(src[j]) { j += 1 }
                let nameEnd = j
                var ok = false
                while j < n {
                    let c = src[j]
                    if c == gt { ok = true; break }
                    if c == dq || c == sq {
                        guard let q = src[(j + 1)...].firstIndex(of: c) else { break }
                        j = q + 1
                    } else { j += 1 }
                }
                guard ok else { i += 1; continue }
                if i > at { emit(text(src, at, i), false) }
                let name = text(src, nameStart, nameEnd).lowercased()
                if closing { close(name) } else {
                    let rest = src[nameEnd..<j]
                    var last = rest.endIndex
                    while last > rest.startIndex, isSpace(rest[last - 1]) { last -= 1 }
                    let selfClosing = last > rest.startIndex && rest[last - 1] == slash
                    open(name, rest.contains(UInt8(ascii: "=")) ? attributes(rest) : [:])
                    if selfClosing { close(name) }
                }
                end = j + 1
            }
            at = end
            i = end
        }
        if at < n { emit(text(src, at, n), false) }
    }

    // MARK: Builder

    private static func jsTrim(_ s: [Sc]) -> [Sc] {
        func blank(_ c: Sc) -> Bool { c.properties.isWhitespace || c.value == 0xFEFF }
        var a = 0, b = s.count
        while a < b, blank(s[a]) { a += 1 }
        while b > a, blank(s[b - 1]) { b -= 1 }
        return Array(s[a..<b])
    }

    /// The text so far, with a table cell's words held back until the cell closes.
    private final class Builder {
        var out: [Sc] = []
        var cell: [Sc]?
        var depth = 0

        func add(_ t: [Sc]) { if cell != nil { cell!.append(contentsOf: t) } else { out.append(contentsOf: t) } }
        func add(_ t: String) { add(Array(t.unicodeScalars)) }
        func eol() { if cell != nil { cell!.append(" ") } else { out.append("\n") } }
        func atLine() -> Bool { cell == nil && (out.isEmpty || out.last == "\n") }
        func soft() { if cell == nil, let l = out.last, l != "\n" { out.append("\n") } }
        func cellOpen() { if depth == 0 { cell = [] }; depth += 1 }
        func cellClose() {
            guard depth > 0 else { return }
            depth -= 1
            if depth == 0, let c = cell { out.append(contentsOf: jsTrim(c)); out.append("\t"); cell = nil }
        }
        func rowClose() {
            guard depth == 0 else { return }
            if out.last == "\t" { out.removeLast(); out.append("\n") } else if out.last != "\n" { out.append("\n") }
        }
        func done() -> String { String(String.UnicodeScalarView(clean(out))) }
    }

    /// CR and CRLF to LF, no-break spaces to spaces, no trailing blanks, no leading byte order mark, no run of four blank lines, trimmed.
    static func clean(_ s: [Sc]) -> [Sc] {
        var a: [Sc] = []
        a.reserveCapacity(s.count)
        var i = 0
        while i < s.count {
            var c = s[i]
            if c == "\r" { if i + 1 < s.count, s[i + 1] == "\n" { i += 1 }; c = "\n" }
            if c.value == 0xA0 { c = " " }
            a.append(c)
            i += 1
        }
        var b: [Sc] = []
        b.reserveCapacity(a.count)
        for c in a {
            if c == "\n" { while let l = b.last, l == " " || l == "\t" { b.removeLast() } }
            b.append(c)
        }
        var run = 0
        b = b.filter { c in
            if c == "\n" { run += 1; return run <= 3 }
            run = 0
            return true
        }
        if b.first?.value == 0xFEFF { b.removeFirst() }
        return jsTrim(b)
    }

    /// Keeps a subtree out: `active` from an open of one of `names` to its matching close.
    private final class Skipper {
        let names: Set<String>
        var name: String?
        var depth = 0
        init(_ names: Set<String>) { self.names = names }
        func open(_ n: String) -> Bool {
            guard let current = name else {
                if names.contains(n) { name = n; depth = 1; return true }
                return false
            }
            if n == current { depth += 1 }
            return true
        }
        func close(_ n: String) -> Bool {
            guard let current = name else { return false }
            if n == current { depth -= 1; if depth == 0 { name = nil } }
            return true
        }
        var active: Bool { name != nil }
    }

    // MARK: Readers

    /// word/document.xml: paragraphs, line breaks, tabs, runs; a table is lines of cells between tabs.
    static func fromWordXML(_ xml: [UInt8]) -> String {
        let b = Builder()
        let skip = Skipper(["w:rpr", "w:ppr", "w:instrtext", "mc:fallback", "w:commentreference"])
        var inText = false
        scan(xml, open: { n, _ in
            if skip.open(n) { return }
            if n == "w:t" { inText = true } else if n == "w:tab" || n == "w:ptab" { b.add("\t") } else if n == "w:br" || n == "w:cr" { b.eol() } else if n == "w:nobreakhyphen" { b.add("-") } else if n == "w:tc" { b.cellOpen() }
        }, close: { n in
            if skip.close(n) { return }
            if n == "w:t" { inText = false } else if n == "w:p" { b.eol() } else if n == "w:tc" { b.cellClose() } else if n == "w:tr" { b.rowClose() }
        }, text: { t, _ in
            if inText, !skip.active { b.add(unescape(t)) }
        })
        return b.done()
    }

    private static func collapse(_ s: String) -> String {
        var out = String.UnicodeScalarView()
        var gap = false
        for c in s.unicodeScalars {
            if c == " " || c == "\t" || c == "\r" || c == "\n" { gap = true } else {
                if gap { out.append(" "); gap = false }
                out.append(c)
            }
        }
        if gap { out.append(" ") }
        return String(out)
    }

    /// content.xml: paragraphs and headings, breaks, tabs, runs of spaces; comments and notes left out.
    static func fromODFXML(_ xml: [UInt8]) -> String {
        let b = Builder()
        let skip = Skipper(["office:annotation", "text:note", "text:tracked-changes", "office:automatic-styles", "office:font-face-decls", "office:scripts", "office:settings"])
        var para = 0
        scan(xml, open: { n, a in
            if skip.open(n) { return }
            if n == "text:p" || n == "text:h" { para += 1 } else if n == "text:line-break" { b.eol() } else if n == "text:tab" { b.add("\t") } else if n == "text:s" {
                b.add(String(repeating: " ", count: min(200, max(1, Int(a["text:c"] ?? "") ?? 1))))
            } else if n == "table:table-cell" || n == "table:covered-table-cell" { b.cellOpen() }
        }, close: { n in
            if skip.close(n) { return }
            if n == "text:p" || n == "text:h" { para = max(0, para - 1); b.eol() } else if n == "table:table-cell" || n == "table:covered-table-cell" { b.cellClose() } else if n == "table:table-row" { b.rowClose() }
        }, text: { t, _ in
            if para > 0, !skip.active { b.add(collapse(unescape(t))) }
        })
        return b.done()
    }

    private static let htmlSkip: Set<String> = ["head", "script", "style", "noscript", "template", "title", "svg"]
    private static let htmlBlock: Set<String> = ["p", "div", "h1", "h2", "h3", "h4", "h5", "h6", "li", "ul", "ol", "blockquote", "section", "article", "header", "footer",
                                                 "pre", "table", "tbody", "thead", "tfoot", "dl", "dt", "dd", "hr", "center", "figure", "main", "form"]

    /// A page's body: block elements become lines, `<br>` a line, a table row a line of cells between tabs.
    static func fromHTML(_ src: [UInt8]) -> String {
        let b = Builder()
        let skip = Skipper(htmlSkip)
        var pre = 0
        scan(src, open: { n, _ in
            if skip.open(n) { return }
            if n == "br" { b.eol() } else if n == "td" || n == "th" { b.cellOpen() } else if n == "tr" { b.soft() } else if htmlBlock.contains(n) {
                b.soft()
                if n == "pre" { pre += 1 }
            }
        }, close: { n in
            if skip.close(n) { return }
            if n == "td" || n == "th" { b.cellClose() } else if n == "tr" { b.rowClose() } else if htmlBlock.contains(n) {
                b.soft()
                if n == "pre" { pre = max(0, pre - 1) }
            }
        }, text: { t, raw in
            if skip.active { return }
            let s = raw ? t : unescape(t)
            let t2 = pre > 0 ? s : collapseHTML(s)
            if t2 != " " || !b.atLine() { b.add(t2) }
        })
        let lines = b.done().split(separator: "\n", omittingEmptySubsequences: false).map { $0.trimmingCharacters(in: CharacterSet(charactersIn: " ")) }
        return lines.joined(separator: "\n")
    }

    private static func collapseHTML(_ s: String) -> String {
        var out = String.UnicodeScalarView()
        var gap = false
        for c in s.unicodeScalars {
            if c == " " || c == "\t" || c == "\r" || c == "\n" || c.value == 12 { gap = true } else {
                if gap { out.append(" "); gap = false }
                out.append(c)
            }
        }
        if gap { out.append(" ") }
        return String(out)
    }

    // MARK: RTF

    private static let rtfSkip: Set<String> = [
        "fonttbl", "colortbl", "stylesheet", "info", "pict", "header", "headerl", "headerr", "headerf", "footer", "footerl", "footerr", "footerf",
        "footnote", "annotation", "listtable", "listoverridetable", "revtbl", "rsidtbl", "generator", "themedata", "colorschememapping", "latentstyles", "datastore",
        "fldinst", "xmlnstbl", "private", "bkmkstart", "bkmkend", "object", "shpinst", "nonshppict", "filetbl", "listtext", "pnseclvl", "atnid", "atnauthor",
    ]
    private static let rtfChar: [String: String] = [
        "tab": "\t", "emdash": "\u{2014}", "endash": "\u{2013}", "lquote": "\u{2018}", "rquote": "\u{2019}", "ldblquote": "\u{201C}", "rdblquote": "\u{201D}",
        "bullet": "\u{2022}", "emspace": " ", "enspace": " ", "qmspace": " ",
    ]

    /// Windows-1252's 0x80 to 0x9F, as the Encoding Standard maps them.
    private static let high: [UInt32] = [
        0x20AC, 0x81, 0x201A, 0x0192, 0x201E, 0x2026, 0x2020, 0x2021, 0x02C6, 0x2030, 0x0160, 0x2039, 0x0152, 0x8D, 0x017D, 0x8F,
        0x90, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014, 0x02DC, 0x2122, 0x0161, 0x203A, 0x0153, 0x9D, 0x017E, 0x0178,
    ]
    private static func cp1252(_ x: UInt8) -> Sc { Sc(x >= 0x80 && x < 0xA0 ? high[Int(x) - 0x80] : UInt32(x)) ?? "\u{FFFD}" }
    private static func decode1252(_ bytes: [UInt8]) -> [Sc] { bytes.map(cp1252) }

    private static func decodeRTF(_ bytes: [UInt8], codepage: Int) -> [Sc] {
        let encodings: [Int: String.Encoding] = [932: .shiftJIS, 1250: .windowsCP1250, 1251: .windowsCP1251, 1253: .windowsCP1253, 1254: .windowsCP1254, 65001: .utf8]
        if let e = encodings[codepage], let s = String(data: Data(bytes), encoding: e) { return Array(s.unicodeScalars) }
        return decode1252(bytes)
    }

    private static func hexPrefix(_ b: ArraySlice<UInt8>) -> UInt8? {
        var n: UInt8?
        for c in b {
            guard let d = Int(String(UnicodeScalar(c)), radix: 16) else { break }
            n = (n ?? 0) &* 16 &+ UInt8(d)
        }
        return n
    }

    static func fromRTF(_ src: [UInt8]) -> String {
        let b = Builder()
        var codepage = 1252
        if let at = find(Array("\\ansicpg".utf8), in: src, from: 0) {
            var j = at + 8
            var n = 0
            while j < src.count, src[j] >= 48, src[j] <= 57 { n = min(n * 10 + Int(src[j] - 48), 999_999); j += 1 }
            if j > at + 8 { codepage = n }
        }
        var stack: [(Int, Int)] = []
        var skip = 0, uc = 1, drop = 0
        var bytes: [UInt8] = []
        var high: UInt16?
        let flush = {
            if !bytes.isEmpty { b.add(decodeRTF(bytes, codepage: codepage)); bytes = [] }
        }
        let loose = {
            if high != nil { b.add("\u{FFFD}"); high = nil }
        }
        let out: ([Sc]) -> Void = { t in
            if skip == 0 { flush(); loose(); b.add(t) }
        }
        var i = 0
        let n = src.count
        while i < n {
            let c = src[i]
            if c == UInt8(ascii: "{") { stack.append((skip, uc)); i += 1; if skip > 0 { skip += 1 }; continue }
            if c == UInt8(ascii: "}") { if let top = stack.popLast() { skip = top.0; uc = top.1 }; i += 1; continue }
            if c == 13 || c == 10 { i += 1; continue }
            if c != UInt8(ascii: "\\") {
                if drop > 0 { drop -= 1 } else if skip == 0 { out([cp1252(c)]) }
                i += 1
                continue
            }
            guard i + 1 < n else { break }
            let nx = src[i + 1]
            if nx == UInt8(ascii: "'") {
                let byte = hexPrefix(src[min(i + 2, n)..<min(i + 4, n)])
                i += 4
                if drop > 0 { drop -= 1; continue }
                if skip == 0, let byte { loose(); bytes.append(byte) }
                continue
            }
            if !isAlpha(nx) {
                i += 2
                switch nx {
                case UInt8(ascii: "*"): if skip == 0 { skip = 1 }
                case UInt8(ascii: "~"): out([" "])
                case UInt8(ascii: "_"): out(["-"])
                case UInt8(ascii: "\\"), UInt8(ascii: "{"), UInt8(ascii: "}"): out([Sc(nx)])
                case 10, 13: out(["\n"])
                default: break
                }
                continue
            }
            var j = i + 1
            let limit = min(n, i + 40)
            while j < limit, isAlpha(src[j]) { j += 1 }
            let word = text(src, i + 1, j)
            var arg: Int?
            var k = j
            if k < limit, src[k] == minus || (src[k] >= 48 && src[k] <= 57) {
                var m = k
                if src[m] == minus { m += 1 }
                let digits = m
                while m < limit, src[m] >= 48, src[m] <= 57 { m += 1 }
                if m > digits { arg = Int(text(src, k, m)); k = m }
            }
            if k < limit, src[k] == 32 { k += 1 }
            i = k
            if rtfSkip.contains(word) { if skip == 0 { skip = 1 }; continue }
            if skip > 0 { continue }
            switch word {
            case "uc": uc = arg ?? 1
            case "u":
                if let arg {
                    let unit = UInt16(truncatingIfNeeded: arg < 0 ? arg + 65536 : arg)
                    flush()
                    if let h = high {
                        high = nil
                        if unit >= 0xDC00, unit <= 0xDFFF, let s = Sc(0x10000 + ((UInt32(h) - 0xD800) << 10) + (UInt32(unit) - 0xDC00)) { b.add([s]) } else {
                            b.add("\u{FFFD}")
                            if unit >= 0xD800, unit <= 0xDBFF { high = unit } else { b.add([Sc(UInt32(unit)) ?? "\u{FFFD}"]) }
                        }
                    } else if unit >= 0xD800, unit <= 0xDBFF { high = unit } else { b.add([Sc(UInt32(unit)) ?? "\u{FFFD}"]) }
                    drop = uc
                }
            case "row": flush(); loose(); b.rowClose()
            case "par", "line", "page", "sect": flush(); loose(); b.eol()
            case "cell": flush(); loose(); b.add("\t")
            case "bin": if let arg, arg > 0 { i += arg }
            default: if let v = rtfChar[word] { out(Array(v.unicodeScalars)) }
            }
        }
        flush()
        loose()
        var lines = b.done()
        while lines.contains("\t\n") { lines = lines.replacingOccurrences(of: "\t\n", with: "\n") }
        return lines
    }

    // MARK: ZIP

    private static func u16(_ v: [UInt8], _ p: Int) -> Int { p >= 0 && p + 1 < v.count ? Int(v[p]) | Int(v[p + 1]) << 8 : 0 }
    private static func u32(_ v: [UInt8], _ p: Int) -> Int {
        p >= 0 && p + 3 < v.count ? Int(v[p]) | Int(v[p + 1]) << 8 | Int(v[p + 2]) << 16 | Int(v[p + 3]) << 24 : 0
    }

    struct ZipEntry: Equatable, Sendable {
        let method: Int
        let packed: Int
        let size: Int
        let at: Int
    }

    /// Every file in a ZIP, or nil when these bytes are not one.
    static func zipEntries(_ b: [UInt8]) -> [String: ZipEntry]? {
        var e = -1
        var p = b.count - 22
        let floor = max(0, b.count - 22 - 65535)
        while p >= floor {
            if u32(b, p) == 0x06054b50 { e = p; break }
            p -= 1
        }
        if e < 0 { return nil }
        let count = u16(b, e + 10)
        p = u32(b, e + 16)
        var out: [String: ZipEntry] = [:]
        for _ in 0..<count {
            if p + 46 > b.count || u32(b, p) != 0x02014b50 { return nil }
            let nameLen = u16(b, p + 28)
            let name = String(decoding: b[(p + 46)..<min(b.count, p + 46 + nameLen)], as: UTF8.self)
            out[name] = ZipEntry(method: u16(b, p + 10), packed: u32(b, p + 20), size: u32(b, p + 24), at: u32(b, p + 42))
            p += 46 + nameLen + u16(b, p + 30) + u16(b, p + 32)
        }
        return out
    }

    /// One entry's bytes, stored or deflated; nil when it cannot be read or does not inflate to the size it declares.
    static func zipRead(_ b: [UInt8], _ entry: ZipEntry) -> [UInt8]? {
        let p = entry.at
        guard p + 30 <= b.count, u32(b, p) == 0x04034b50 else { return nil }
        let start = p + 30 + u16(b, p + 26) + u16(b, p + 28)
        guard start >= 0, start + entry.packed <= b.count, entry.size <= maxInflated else { return nil }
        let data = Array(b[start..<(start + entry.packed)])
        if entry.method == 0 { return data }
        guard entry.method == 8 else { return nil }
        if entry.size == 0 { return [] }
        var dst = [UInt8](repeating: 0, count: entry.size + 1)
        let got = data.withUnsafeBufferPointer { s in
            dst.withUnsafeMutableBufferPointer { d in
                compression_decode_buffer(d.baseAddress!, d.count, s.baseAddress!, s.count, nil, COMPRESSION_ZLIB)
            }
        }
        guard got == entry.size else { return nil }
        return Array(dst[0..<got])
    }

    // MARK: Kind and read

    enum Kind: Equatable, Sendable { case docx, odt, rtf, pdf, html, text, zip }

    private static func starts(_ b: [UInt8], _ x: UInt8...) -> Bool { b.count >= x.count && zip(b, x).allSatisfy { $0 == $1 } }

    /// From the bytes first and the name after.
    static func kind(of b: [UInt8], name: String) -> Kind {
        if starts(b, 0x25, 0x50, 0x44, 0x46) { return .pdf }
        if starts(b, 0x7b, 0x5c, 0x72, 0x74, 0x66) { return .rtf }
        if starts(b, 0x50, 0x4b, 3, 4) {
            guard let z = zipEntries(b) else { return .zip }
            if z["word/document.xml"] != nil { return .docx }
            if z["content.xml"] != nil { return .odt }
            return .zip
        }
        let x = (name as NSString).pathExtension.lowercased()
        if ["html", "htm", "xhtml"].contains(x) { return .html }
        let head = String(decoding: b.prefix(512), as: UTF8.self).unicodeScalars.drop { $0.properties.isWhitespace || $0.value == 0xFEFF }
        let low = String(String.UnicodeScalarView(head)).lowercased()
        for tag in ["<!doctype html", "<html"] where low.hasPrefix(tag) {
            let after = low.unicodeScalars.dropFirst(tag.unicodeScalars.count).first
            if after == nil || !(isLetter(after!) || isDigit(after!) || after! == "_") { return .html }
        }
        return .text
    }

    /// A file's words, or why not. `decodeText` is the app's own reader of a plain text file; it also reads a page's bytes.
    static func read(_ data: Data, name: String, decodeText: (Data) throws -> String) throws -> String {
        if data.count > maxFile { throw Failure.tooBig }
        let b = [UInt8](data)
        let kind = kind(of: b, name: name)
        let text: String
        switch kind {
        case .pdf: text = try pdfText(data)
        case .zip: throw Failure.unreadable
        case .docx, .odt:
            guard let z = zipEntries(b), let entry = z[kind == .docx ? "word/document.xml" : "content.xml"], let part = zipRead(b, entry) else { throw Failure.unreadable }
            text = kind == .docx ? fromWordXML(part) : fromODFXML(part)
        case .rtf: text = fromRTF(b)
        case .html: text = fromHTML(Array(try decodeText(data).utf8))
        case .text: return try decodeText(data)
        }
        if kind == .pdf { return text }
        guard !jsTrim(Array(text.unicodeScalars)).isEmpty else { throw Failure.empty }
        return text
    }

    // MARK: PDF

    /// The lines of every page in reading order, as PDFKit finds them; a PDF with no text layer is a scan.
    static func pdfText(_ data: Data) throws -> String {
        #if canImport(PDFKit) && !os(tvOS)
        guard let doc = PDFDocument(data: data), !doc.isLocked else { throw Failure.unreadable }
        var pages: [String] = []
        for i in 0..<doc.pageCount { if let s = doc.page(at: i)?.string { pages.append(s) } }
        let words = String(String.UnicodeScalarView(clean(Array(pages.joined(separator: "\n").unicodeScalars.filter { $0.value != 12 }))))
        guard !words.isEmpty else { throw Failure.noPDFText }
        return words
        #else
        throw Failure.noPDFText
        #endif
    }
}
