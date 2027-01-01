import CoreGraphics
import CoreText
import Foundation

// A script on paper (PLAYS-DESIGN §2.17, bible B24): a radio script in a monospaced face, 72 columns by 46 rows, so a
// page breaks in the same place on every platform and prints alike on A4 and Letter. The mirror of js/print-core.js,
// held to catalog/tests/golden/print_pages.json. Every word is the script's (§8 rule 2): the page adds only its
// layout's punctuation, the colon after a name and a direction's parentheses.

nonisolated struct PrintPage: Equatable, Sendable {
    let lines: [String]
    let foot: String
}

nonisolated enum PrintPages {
    static let width = 72
    static let height = 46
    /// The number's column: four digits and a space.
    private static let gutter = 5

    private struct Row {
        var number: Int? = nil
        var speaker: String? = nil
        var text: String
        var kind: Kind
        var half = false
        enum Kind { case say, cue, direction, heading }
    }

    private struct Block {
        var rows: [Row]
        var lead = false
        var heading = false
    }

    // MARK: Text

    private static func length(_ s: String) -> Int { s.unicodeScalars.count }

    private static func words(_ s: String) -> [String] {
        s.unicodeScalars.split { $0 == " " || $0 == "\t" || $0 == "\r" || $0 == "\n" }.map { String(String.UnicodeScalarView($0)) }
    }

    private static func take(_ s: String, _ n: Int) -> (head: String, rest: String) {
        let u = s.unicodeScalars
        return (String(String.UnicodeScalarView(u.prefix(n))), String(String.UnicodeScalarView(u.dropFirst(n))))
    }

    /// Greedy wrap: the first row holds `first` characters, the rest `rest`; a longer word is cut.
    static func wrap(_ text: String, _ first: Int, _ rest: Int) -> [String] {
        var out: [String] = []
        var row = ""
        func room() -> Int { out.isEmpty ? first : rest }
        for var word in words(text) {
            if !row.isEmpty, length(row) + 1 + length(word) <= room() { row += " " + word; continue }
            if !row.isEmpty { out.append(row); row = "" }
            while length(word) > room() {
                let cut = take(word, room())
                out.append(cut.head)
                word = cut.rest
            }
            row = word
        }
        if !row.isEmpty { out.append(row) }
        return out
    }

    private static func opens(_ s: String) -> Bool { s.drop { $0.isWhitespace }.first.map { "([".contains($0) } ?? false }

    private static func closes(_ s: String) -> Bool {
        var t = Substring(s)
        while let c = t.last, c.isWhitespace { t = t.dropLast() }
        while let c = t.last, ".,;:!?".contains(c) { t = t.dropLast() }
        return t.last.map { ")]".contains($0) } ?? false
    }

    /// A layout row's words: a printed direction inside a speech in parentheses.
    private static func rowText(_ row: PageRow, speech: Bool) -> String {
        var out = ""
        let runs = row.runs
        for (i, r) in runs.enumerated() {
            if i > 0, r.piece != runs[i - 1].piece, ScriptReading.spaceBetween(runs[i - 1].text, r.text) { out += " " }
            if !speech || row.cue || r.said { out += r.text; continue }
            let whole = runs.filter { $0.piece == r.piece && !$0.said }.map(\.text).joined()
            let open = (i == 0 || runs[i - 1].piece != r.piece) && !opens(whole)
            let close = (i == runs.count - 1 || runs[i + 1].piece != r.piece) && !closes(whole)
            out += (open ? "(" : "") + r.text + (close ? ")" : "")
        }
        return words(out).joined(separator: " ")
    }

    private static func plain(_ s: String) -> String { words(s.replacingOccurrences(of: "_", with: "")).joined(separator: " ") }

    // MARK: Blocks

    private static func layout(_ script: PlayScript, _ line: ScriptLine) -> PageLine {
        PlayPage.layoutOf(line, roles: script.roles.map(\.name), emphasis: !script.isOwn)
    }

    /// The parts that speak a line: more than one where the print ran a second speaker in.
    private static func speakers(_ script: PlayScript, _ line: ScriptLine) -> [PartID] {
        line.kind == .speech && line.parts != nil ? layout(script, line).speeches.map { PartID.role($0.role) } : [line.part]
    }

    private static func rows(_ script: PlayScript, _ line: ScriptLine, number: Int, heading: Bool) -> [Row] {
        var out: [Row] = []
        if heading {
            out = [Row(text: plain(line.source ?? ""), kind: .heading)]
        } else if line.kind == .speech, line.parts != nil {
            for sp in layout(script, line).speeches {
                let name = (sp.name?.text ?? sp.role).uppercased()
                var named = name.isEmpty
                for r in sp.rows {
                    let text = rowText(r, speech: true)
                    if r.cue {
                        if !named { out.append(Row(speaker: name, text: "", kind: .say)); named = true }
                        out.append(Row(text: text, kind: .cue))
                    } else {
                        out.append(Row(speaker: named ? nil : name, text: text, kind: .say, half: r.indent))
                        named = true
                    }
                }
                if !named { out.append(Row(speaker: name, text: "", kind: .say)) }
            }
        } else {
            let text = rowText(layout(script, line).rows.first ?? PageRow(cue: false, indent: false, runs: []), speech: false)
            out = line.kind == .direction
                ? [Row(text: (opens(text) && closes(text)) || text.isEmpty ? text : "(\(text))", kind: .direction)]
                : [Row(text: text, kind: .cue)]
        }
        if !out.isEmpty { out[0].number = number }
        return out
    }

    /// The script (with `part`, its sides: its lines, each with the line before it) as blocks in reading order.
    private static func blocks(_ script: PlayScript, part: PartID?) -> [Block] {
        let offset = max(0, script.whole.lines.firstIndex { $0.id == script.lines.first?.id } ?? 0)
        var heads = Set<String>()
        var before: [String: [String]] = [:]
        for s in ScriptReading.sectionsOf(script) {
            if s.isLine { heads.insert(s.line) } else { before[s.line, default: []].append(s.title) }
        }
        var mine = Set<Int>()
        if let part {
            for (i, l) in script.lines.enumerated() where speakers(script, l).contains(part) { mine.insert(i) }
        }
        var out: [Block] = []
        for (i, line) in script.lines.enumerated() {
            let lead = part != nil && !mine.contains(i) && mine.contains(i + 1)
            if part != nil, !mine.contains(i), !lead { continue }
            if part == nil {
                for title in before[line.id] ?? [] { out.append(Block(rows: [Row(text: plain(title), kind: .heading)], heading: true)) }
            }
            out.append(Block(rows: rows(script, line, number: offset + i + 1, heading: heads.contains(line.id)),
                             lead: lead, heading: heads.contains(line.id)))
        }
        return out
    }

    /// A block's printed rows: the number's column, then the words.
    private static func print(_ block: Block, width: Int) -> [String] {
        let body = width - gutter
        var out: [String] = []
        for r in block.rows {
            var indent = 0, turn = 0, text = r.text
            if r.kind == .say {
                if let speaker = r.speaker { text = speaker + ":" + (r.text.isEmpty ? "" : " " + r.text); turn = 4 }
                else { indent = r.half ? 6 : 4; turn = 2 }
            } else if r.kind == .direction {
                indent = 8
            }
            let first = body - indent
            for (i, line) in wrap(text, first, first - turn).enumerated() {
                var number = String(repeating: " ", count: gutter)
                if out.isEmpty, let n = r.number {
                    let digits = String(n)
                    number = String(repeating: " ", count: max(0, 4 - digits.count)) + digits + " "
                }
                var row = number + String(repeating: " ", count: indent + (i > 0 ? turn : 0)) + line
                while row.last == " " { row.removeLast() }
                out.append(row)
            }
        }
        return out
    }

    /// Blocks that stay together where they fit a page: a heading with what follows, a line before with mine.
    private static func units(_ list: [Block]) -> [[Block]] {
        var out: [[Block]] = []
        var held: [Block] = []
        for b in list {
            held.append(b)
            if b.heading || b.lead { continue }
            out.append(held)
            held = []
        }
        if !held.isEmpty { out.append(held) }
        return out
    }

    /// The first page's head: the title, the authors, and the parts (sides: the one), each with a cast name held here.
    private static func header(_ script: PlayScript, part: PartID?, cast: [PartID: String], width: Int) -> [[String]] {
        let ids = part.map { [$0] } ?? script.castParts.map(\.id).filter(\.isSpeaking)
        let named = ids.map { id in
            let person = (cast[id] ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            return id.title.uppercased() + (person.isEmpty ? "" : " (\(person))")
        }
        let by = script.authorLine
        let title = wrap(script.title, width, width) + (by.isEmpty ? [] : wrap(by, width, width))
        if named.isEmpty { return [title] }
        return [title, named.flatMap { wrap($0, width, width - 4).enumerated().map { $0.offset > 0 ? "    " + $0.element : $0.element } }]
    }

    private static func foot(_ title: String, _ page: Int, _ count: Int, width: Int) -> String {
        let at = "\(page) of \(count)"
        let room = width - length(at) - 2
        let t = words(title).joined(separator: " ")
        let cut = length(t) > room ? take(t, room - 1).head + "\u{2026}" : t
        return cut + String(repeating: " ", count: width - length(at) - length(cut)) + at
    }

    /// The pages. `part` gives sides; `cast` is the names this device holds. A block moves whole to the next page;
    /// only one longer than a page is cut.
    static func pages(_ script: PlayScript, part: PartID? = nil, cast: [PartID: String] = [:],
                      width: Int = width, height: Int = height) -> [PrintPage] {
        var pages: [[String]] = [[]]
        func flush() { if !pages[pages.count - 1].isEmpty { pages.append([]) } }
        func place(_ unit: [[String]]) {
            let lines = Array(unit.enumerated().map { $0.offset > 0 ? [""] + $0.element : $0.element }.joined())
            let gap = pages[pages.count - 1].isEmpty ? 0 : 1
            if pages[pages.count - 1].count + gap + lines.count <= height {
                if gap > 0 { pages[pages.count - 1].append("") }
                pages[pages.count - 1] += lines
                return
            }
            if lines.count <= height { flush(); pages[pages.count - 1] += lines; return }
            if unit.count > 1 { for b in unit { place([b]) }; return }
            for i in stride(from: 0, to: lines.count, by: height) {
                flush()
                pages[pages.count - 1] += lines[i..<min(i + height, lines.count)]
            }
        }
        for block in header(script, part: part, cast: cast, width: width) { place([block]) }
        for unit in units(blocks(script, part: part)) {
            let printed = unit.map { print($0, width: width) }.filter { !$0.isEmpty }
            if !printed.isEmpty { place(printed) }
        }
        return pages.enumerated().map { PrintPage(lines: $0.element, foot: foot(script.title, $0.offset + 1, pages.count, width: width)) }
    }

    // MARK: Paper

    /// Courier's advance is 0.6 em: 72 columns at 11 points are 475 points, inside A4 and Letter.
    private static let fontSize: CGFloat = 11
    private static let leading: CGFloat = 14

    /// The pages drawn as a PDF on `paper` (A4 or Letter); nil when no context opens.
    static func pdf(_ pages: [PrintPage], paper: CGSize) -> Data? {
        let data = NSMutableData()
        var box = CGRect(origin: .zero, size: paper)
        guard let consumer = CGDataConsumer(data: data), let ctx = CGContext(consumer: consumer, mediaBox: &box, nil) else { return nil }
        let font = CTFontCreateWithName("Courier" as CFString, fontSize, nil)
        let left = (paper.width - CGFloat(width) * fontSize * 0.6) / 2
        let top = (paper.height - CGFloat(height + 2) * leading) / 2
        func draw(_ s: String, row: Int) {
            let attrs = [kCTFontAttributeName as NSAttributedString.Key: font]
            ctx.textPosition = CGPoint(x: left, y: paper.height - top - CGFloat(row) * leading - fontSize)
            CTLineDraw(CTLineCreateWithAttributedString(NSAttributedString(string: s, attributes: attrs)), ctx)
        }
        for page in pages {
            ctx.beginPDFPage(nil)
            for (i, line) in page.lines.enumerated() where !line.isEmpty { draw(line, row: i) }
            draw(page.foot, row: height + 1)
            ctx.endPDFPage()
        }
        ctx.closePDF()
        return data as Data
    }
}
