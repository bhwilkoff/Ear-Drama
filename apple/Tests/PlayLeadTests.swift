import Testing

/// One ink lead per cast sheet (PLAYS-DESIGN §2.16 rule 2), the mirror of js/plays-ui.js: recorded first, then a held part
/// with a line missing, then the suggested open part, else Listen Through. Seen to fail with the held check moved below the
/// take check (heldPartLeadsOverTake failed).
@Suite("PlayLead")
struct PlayLeadTests {
    let a = PartID(rawValue: "role:A")
    let b = PartID(rawValue: "role:B")

    @Test func castingLeadsWithTakePart() {
        #expect(PlayLead.of(recorded: false, held: [], take: a) == .take(a))
    }

    @Test func heldPartLeadsOverTake() {
        #expect(PlayLead.of(recorded: false, held: [b], take: a) == .record(b))
    }

    @Test func firstHeldInCastOrderLeads() {
        #expect(PlayLead.of(recorded: false, held: [a, b], take: nil) == .record(a))
    }

    @Test func nothingOpenListens() {
        #expect(PlayLead.of(recorded: false, held: [], take: nil) == .listen)
    }

    @Test func recordedPlays() {
        #expect(PlayLead.of(recorded: true, held: [a], take: b) == .play)
    }

    @Test func onlyTheLeadingPartIsInk() {
        let lead = PlayLead.of(recorded: false, held: [a], take: b)
        #expect(lead.leadsRecord(a) && !lead.leadsRecord(b) && !lead.leadsTake(b))
    }

    @Test func seatsWithNoLinesAreSaidPlainly() {
        let totals = [ReadCore.SeatTotal(seat: "a", lines: 4, words: 20), ReadCore.SeatTotal(seat: "b", lines: 0, words: 0),
                      ReadCore.SeatTotal(seat: "c", lines: 0, words: 0)]
        #expect(ReadCore.noLinesLine(totals) == "2 seats have no lines.")
        #expect(ReadCore.noLinesLine(Array(totals.prefix(2))) == "1 seat has no lines.")
        #expect(ReadCore.noLinesLine(Array(totals.prefix(1))) == nil)
    }

    @Test func aSeatCountsTheLinesTheWorkerHolds() {
        let lines = ["l1", "l2", "l3"].map { ScriptLine(id: $0, kind: .speech, role: "A", parts: [.say("Words of \($0) and a few more.")]) }
        let remote = ["l1": SeatHome.Take(id: "t1", lineID: "l1", chosen: true, review: nil),
                      "l2": SeatHome.Take(id: "t2", lineID: "l2", chosen: false, review: nil)]
        #expect(RelayCore.sentCount(lines: lines, remote: remote) == 1)
        #expect(RelayCore.sentLine(1, of: 3) == "1 of 3 sent")
    }

    @Test func theTVPairingBacksOffAfterRefusals() {
        #expect((0...6).map { ReadPairingModel.delay(failures: $0) } == [2, 4, 8, 16, 30, 30, 30])
    }
}
