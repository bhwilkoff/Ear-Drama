import CoreGraphics
import CoreText
import Foundation

/// Seat cards (PLAYS-DESIGN §12.4, §12.12 item 11; the web's `js/read-core.js` `cleanPin` and `cardPages`, `js/class-ui.js`
/// `cardsPage`): a student joins a class with the PIN on a card instead of picking a name. A PIN is never stored on a
/// device; it lives in memory only while the card page is open.
nonisolated enum SeatPin {
    static let length = 4

    /// A PIN as typed: four digits, spaces forgiven; nil for anything else.
    static func clean(_ typed: String) -> String? {
        let d = typed.filter { !$0.isWhitespace }
        return d.count == length && d.allSatisfy { $0.isASCII && $0.isNumber } ? d : nil
    }

    /// What the field keeps while a person types: spaces dropped, four characters at most.
    static func field(_ typed: String) -> String { String(typed.filter { !$0.isWhitespace }.prefix(length)) }
}

/// Which way a class lets a student in, and the one sentence under the field for each refusal.
nonisolated enum SeatDoor {
    enum Way: Equatable, Sendable { case card, names }

    static let noCards = "Every seat is on a device."
    static let newCodeTitle = "Give the class a new code?"
    static let newCodeMessage = "The old code stops working."

    /// The answer to a join with no PIN: `seat_pin_required` is Seat cards, `seat_required` is Code and name.
    static func way(ofRefusal code: String) -> Way? {
        switch code {
        case "seat_pin_required": .card
        case "seat_required": .names
        default: nil
        }
    }

    static func line(_ code: String) -> String {
        code == "seat_in_use" ? ReadCore.refusal(code) + " Your teacher can free it." : ReadCore.refusal(code)
    }

    /// The line a typed PIN earns before any request: too short reads as the missing PIN, then offline.
    static func precheck(_ typed: String, online: Bool) -> (pin: String?, line: String?) {
        guard let pin = SeatPin.clean(typed) else { return (nil, ReadCore.refusal("seat_pin_required")) }
        guard online else { return (nil, ReadCore.refusal("offline")) }
        return (pin, nil)
    }

    /// A wrong PIN empties the field; every other refusal keeps what was typed.
    static func emptiesField(_ code: String) -> Bool { code == "seat_pin_wrong" }
}

nonisolated struct ReadSeatJoin: Codable, Equatable, Sendable {
    struct Seat: Codable, Equatable, Sendable { var id: String; var label: String }
    struct Klass: Codable, Equatable, Sendable { var id: String; var name: String }
    var seatKey: String
    var seat: Seat
    var `class`: Klass
    enum CodingKeys: String, CodingKey { case seatKey = "seat_key", seat, `class` }
}

nonisolated struct SeatCard: Codable, Equatable, Sendable, Identifiable {
    var id: String
    var label: String
    var pin: String
}

nonisolated struct ReadSeatCards: Codable, Equatable, Sendable {
    struct Klass: Codable, Equatable, Sendable { var id: String; var name: String; var code: String }
    var `class`: Klass
    var cards: [SeatCard]
}

nonisolated struct ReadNewPin: Codable, Equatable, Sendable {
    var seat: ReadSeatJoin.Seat
    var pin: String
}

/// The card page's geometry: 8 to a page, two across and four down, each 62 mm tall on 12 mm margins, so A4 and
/// Letter both hold 8.
nonisolated enum SeatCardsLayout {
    static let perPage = 8
    static let columns = 2
    static let rows = 4
    static let margin: CGFloat = 12 * 72 / 25.4
    static let cardHeight: CGFloat = 62 * 72 / 25.4

    static func pages<T>(_ cards: [T], per: Int = perPage) -> [[T]] {
        stride(from: 0, to: cards.count, by: per).map { Array(cards[$0..<min($0 + per, cards.count)]) }
    }

    /// A4 for a metric locale, else Letter, in points.
    static func paper(metric: Bool) -> CGSize { metric ? CGSize(width: 595, height: 842) : CGSize(width: 612, height: 792) }

    /// A slot's frame with its origin at the page's top left.
    static func slot(_ index: Int, paper: CGSize) -> CGRect {
        let w = (paper.width - 2 * margin) / CGFloat(columns)
        return CGRect(x: margin + CGFloat(index % columns) * w, y: margin + CGFloat(index / columns) * cardHeight,
                      width: w, height: cardHeight)
    }

    static func fits(_ paper: CGSize) -> Bool {
        paper.height >= 2 * margin + CGFloat(rows) * cardHeight && paper.width > 2 * margin
    }
}

/// The printed cards as a PDF (Core Graphics and Core Text only): the class, the seat's name, the PIN large, the QR
/// code of the class link, the address and the code in 4 + 4; black on white whatever the theme.
nonisolated enum SeatCardsPDF {
    static let address = JoinCore.address(JoinCore.site, "parts")

    static func fileName(_ className: String) -> String {
        let bad = CharacterSet(charactersIn: "/\\:*?\"<>|").union(.controlCharacters)
        let clean = className.unicodeScalars.filter { !bad.contains($0) }.map(String.init).joined()
            .trimmingCharacters(in: .whitespaces)
        return (clean.isEmpty ? "Class" : String(clean.prefix(60))) + " seat cards.pdf"
    }

    static func render(className: String, code: String, cards: [SeatCard], paper: CGSize) -> Data? {
        guard !cards.isEmpty else { return nil }
        let data = NSMutableData()
        var box = CGRect(origin: .zero, size: paper)
        guard let consumer = CGDataConsumer(data: data as CFMutableData),
              let ctx = CGContext(consumer: consumer, mediaBox: &box, nil) else { return nil }
        let qr = ShareCode.image(JoinCore.partsLink(klass: code), scale: 4)
        for page in SeatCardsLayout.pages(cards) {
            ctx.beginPDFPage(nil)
            ctx.setFillColor(CGColor(gray: 1, alpha: 1))
            ctx.fill(box)
            for (i, card) in page.enumerated() {
                draw(card, className: className, code: code, qr: qr, in: ctx, slot: SeatCardsLayout.slot(i, paper: paper), paperHeight: paper.height)
            }
            ctx.endPDFPage()
        }
        ctx.closePDF()
        return data as Data
    }

    private static func draw(_ card: SeatCard, className: String, code: String, qr: CGImage?, in ctx: CGContext,
                             slot: CGRect, paperHeight: CGFloat) {
        let pad: CGFloat = 10
        let qrSide: CGFloat = 84
        let frame = CGRect(x: slot.minX, y: paperHeight - slot.maxY, width: slot.width, height: slot.height)
        ctx.setStrokeColor(CGColor(gray: 0.55, alpha: 1))
        ctx.setLineWidth(0.5)
        ctx.stroke(frame.insetBy(dx: 1, dy: 1))
        let left = frame.minX + pad
        let inner = frame.width - 2 * pad
        let column = inner - qrSide - 10
        let top = frame.maxY
        text(className, ctx, x: left, y: top - pad - 9, size: 9, bold: false, width: inner)
        text(card.label, ctx, x: left, y: top - 48, size: 15, bold: true, width: column)
        text(card.pin, ctx, x: left, y: top - 96, size: 34, bold: true, width: column, kern: 4)
        if let qr {
            ctx.interpolationQuality = .none
            ctx.draw(qr, in: CGRect(x: frame.maxX - pad - qrSide, y: top - 36 - qrSide, width: qrSide, height: qrSide))
        }
        text(address, ctx, x: left, y: frame.minY + 26, size: 9, bold: false, width: inner)
        text(JoinCore.grouped(code), ctx, x: left, y: frame.minY + 13, size: 9, bold: true, width: inner)
    }

    private static func text(_ s: String, _ ctx: CGContext, x: CGFloat, y: CGFloat, size: CGFloat, bold: Bool, width: CGFloat,
                             kern: CGFloat = 0) {
        let font = CTFontCreateWithName((bold ? "Helvetica-Bold" : "Helvetica") as CFString, size, nil)
        let attrs: [NSAttributedString.Key: Any] = [
            NSAttributedString.Key(kCTFontAttributeName as String): font,
            NSAttributedString.Key(kCTForegroundColorAttributeName as String): CGColor(gray: 0, alpha: 1),
            NSAttributedString.Key(kCTKernAttributeName as String): kern,
        ]
        var line = CTLineCreateWithAttributedString(NSAttributedString(string: s, attributes: attrs))
        if CTLineGetTypographicBounds(line, nil, nil, nil) > Double(width) {
            let token = CTLineCreateWithAttributedString(NSAttributedString(string: "\u{2026}", attributes: attrs))
            line = CTLineCreateTruncatedLine(line, Double(width), .end, token) ?? line
        }
        ctx.textPosition = CGPoint(x: x, y: y)
        CTLineDraw(line, ctx)
    }
}
