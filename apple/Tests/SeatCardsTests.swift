import CoreGraphics
import Foundation
import Testing
#if canImport(PDFKit)
import PDFKit
#endif

/// Seat cards (H7; the web's `js/join.test.js` and `js/class.test.js` cases): the PIN rule, the words of each refusal,
/// the way in, and the printed pages.
struct SeatCardsTests {
    @Test func pinCleaning() {
        #expect(SeatPin.clean("0427") == "0427")
        #expect(SeatPin.clean(" 04 27 ") == "0427")
        for bad in ["", "427", "04271", "o427", "04-27", "٠٤٢٧"] { #expect(SeatPin.clean(bad) == nil, "refused PIN: \(bad)") }
        #expect(SeatPin.field("04 27 1") == "0427")
    }

    @Test func refusalWords() {
        #expect(ReadCore.refusal("seat_pin_required") == "Type the PIN on your card.")
        #expect(ReadCore.refusal("seat_pin_wrong") == "No card has that PIN.")
        #expect(ReadCore.refusal("seat_pin_locked") == "Too many wrong PINs. Ask your teacher.")
        #expect(ReadCore.refusal("seat_cards_required") == "An under-13 class joins by seat card.")
        #expect(SeatDoor.line("seat_in_use") == "Someone is already in on another device. Your teacher can free it.")
        #expect(SeatDoor.line("seat_pin_wrong") == "No card has that PIN.")
    }

    @Test func theWayIn() {
        #expect(SeatDoor.way(ofRefusal: "seat_pin_required") == .card)
        #expect(SeatDoor.way(ofRefusal: "seat_required") == .names)
        #expect(SeatDoor.way(ofRefusal: "class_not_found") == nil)
        #expect(SeatDoor.emptiesField("seat_pin_wrong"))
        #expect(!SeatDoor.emptiesField("seat_pin_locked"))
    }

    @Test func aShortPinAsksBeforeAnyRequestAndOfflineSaysSo() {
        #expect(SeatDoor.precheck("427", online: true).line == "Type the PIN on your card.")
        #expect(SeatDoor.precheck("427", online: false).line == "Type the PIN on your card.")
        #expect(SeatDoor.precheck("0427", online: false).line == "You are offline.")
        let ok = SeatDoor.precheck("0427", online: true)
        #expect(ok.pin == "0427" && ok.line == nil)
    }

    @Test func classWayAsksWithNoPin() async throws {
        let wire = WayWire(answer: "seat_pin_required")
        #expect(try await wire.classWay(code: "ABCD2345") == .card)
        #expect(wire.asked == [""])
        #expect(try await WayWire(answer: "seat_required").classWay(code: "ABCD2345") == .names)
        await #expect(throws: ReadFailure.self) { try await WayWire(answer: "class_not_found").classWay(code: "ABCD2345") }
    }

    @Test func tenCardsAreTwoPagesOnA4AndOnLetter() throws {
        let cards = (1...10).map { SeatCard(id: "s\($0)", label: "Seat \($0)", pin: String(format: "%04d", $0 * 37)) }
        for metric in [true, false] {
            let paper = SeatCardsLayout.paper(metric: metric)
            #expect(SeatCardsLayout.fits(paper))
            let data = try #require(SeatCardsPDF.render(className: "Ms. Ortiz", code: "ABCD2345", cards: cards, paper: paper))
            let doc = try #require(CGPDFDocument(try #require(CGDataProvider(data: data as CFData))))
            #expect(doc.numberOfPages == 2)
        }
        let one = try #require(SeatCardsPDF.render(className: "Ms. Ortiz", code: "ABCD2345", cards: Array(cards.prefix(8)), paper: SeatCardsLayout.paper(metric: true)))
        #expect(CGPDFDocument(try #require(CGDataProvider(data: one as CFData)))?.numberOfPages == 1)
        let single = try #require(SeatCardsPDF.render(className: "Ms. Ortiz", code: "ABCD2345", cards: [cards[0]], paper: SeatCardsLayout.paper(metric: false)))
        #expect(CGPDFDocument(try #require(CGDataProvider(data: single as CFData)))?.numberOfPages == 1)
        #expect(SeatCardsPDF.render(className: "x", code: "ABCD2345", cards: [], paper: SeatCardsLayout.paper(metric: true)) == nil)
    }

    #if canImport(PDFKit)
    @Test func theCardCarriesItsNameAndItsPin() throws {
        let data = try #require(SeatCardsPDF.render(className: "Ms. Ortiz", code: "ABCD2345",
                                                    cards: [SeatCard(id: "a", label: "Ada Lovelace", pin: "0427")], paper: SeatCardsLayout.paper(metric: false)))
        let text = try #require(PDFDocument(data: data)?.string)
        #expect(text.contains("0427") && text.contains("Ada Lovelace") && text.contains("Ms. Ortiz"))
        #expect(text.contains("ABCD 2345") && text.contains("eardrama.org/parts"))
    }
    #endif

    @Test func slotsStayInsideThePaper() {
        for paper in [SeatCardsLayout.paper(metric: true), SeatCardsLayout.paper(metric: false)] {
            for i in 0..<SeatCardsLayout.perPage {
                let s = SeatCardsLayout.slot(i, paper: paper)
                #expect(s.minX >= SeatCardsLayout.margin - 0.01 && s.maxX <= paper.width - SeatCardsLayout.margin + 0.01)
                #expect(s.minY >= SeatCardsLayout.margin - 0.01 && s.maxY <= paper.height - SeatCardsLayout.margin + 0.01)
            }
        }
    }

    @Test func fileNameIsSafe() {
        #expect(SeatCardsPDF.fileName("Period 3: A/B") == "Period 3 AB seat cards.pdf")
        #expect(SeatCardsPDF.fileName("///") == "Class seat cards.pdf")
    }

    @Test func aSeatLinkWrittenBeforeTheCodeStillReads() throws {
        let old = Data(#"{"classID":"c1","label":"Ada"}"#.utf8)
        #expect(try JSONDecoder().decode(SeatLink.self, from: old).code == nil)
    }
}

nonisolated private final class WayWire: ReadClassWire, @unchecked Sendable {
    let answer: String
    var asked: [String] = []
    init(answer: String) { self.answer = answer }
    func seatJoin(code: String, pin: String) async throws -> ReadSeatJoin { asked.append(pin); throw ReadFailure(code: answer) }
    func seatList(code: String) async throws -> ReadSeatList { fatalError() }
    func seatClaim(code: String, seat: String, move: Bool) async throws -> ReadSeatClaim { fatalError() }
    func seatCards(_ id: String) async throws -> ReadSeatCards { fatalError() }
    func newPin(_ id: String, seat: String) async throws -> ReadNewPin { fatalError() }
    func setAccess(_ id: String, access: String) async throws { fatalError() }
    func detail(_ id: String) async throws -> ReadClassDetail { fatalError() }
    func progress(_ id: String) async throws -> ReadProgress { fatalError() }
    func production(_ pid: String) async throws -> ReadProductionInfo { fatalError() }
    func addSeats(_ id: String, text: String) async throws { fatalError() }
    func removeSeat(_ id: String, seat: String) async throws { fatalError() }
    func releaseSeat(_ id: String, seat: String) async throws { fatalError() }
    func rotateCode(_ id: String) async throws -> String { fatalError() }
    func classProduction(_ id: String, scriptID: String, revision: String, cast: [PlaysShare.CastLine]) async throws -> ReadClassProduction { fatalError() }
    func classProduction(_ id: String, own body: OwnShare.MakeBody) async throws -> ReadClassProduction { fatalError() }
    func assign(_ pid: String, assignments: [ReadCore.Assignment]) async throws -> [ReadCore.Assignment] { fatalError() }
    func deleteClass(_ id: String) async throws { fatalError() }
    func setEnd(_ id: String, endsOn: String) async throws -> ReadClassEnd { fatalError() }
    func exportClass(_ id: String) async throws -> Data { fatalError() }
    func schoolConsent(_ id: String, reference: String) async throws { fatalError() }
}
