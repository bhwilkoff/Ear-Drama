import Foundation
import Testing

struct AgeGateTests {
    @Test func aYearAloneCountsTheSaferWay() {
        #expect(AgeGate.isUnder13(birthYear: 2013, year: 2026))
        #expect(!AgeGate.isUnder13(birthYear: 2012, year: 2026))
        #expect(AgeGate.isUnder13(birthYear: 2026, year: 2026))
    }

    @Test func theYearsRunBackOneHundredTwenty() {
        let years = AgeGate.years(now: 2026)
        #expect(years.first == 2026)
        #expect(years.count == 120)
        #expect(years.last == 1907)
    }

    /// Decision 099: the answer belongs to the person. The break: one device-wide key.
    @Test func theAnswerBelongsToTheAccountNotTheDevice() throws {
        let defaults = try #require(UserDefaults(suiteName: "AgeGateTests.\(UUID().uuidString)"))
        #expect(AgeGate.stored(account: "A", defaults) == nil)
        AgeGate.keep(over13: false, account: "A", defaults)
        #expect(AgeGate.stored(account: "A", defaults) == false)
        #expect(AgeGate.stored(account: "B", defaults) == nil, "account B is asked, and passes")
        AgeGate.keep(over13: true, account: "B", defaults)
        #expect(AgeGate.stored(account: "A", defaults) == false, "A signs in again and is still under 13")
        AgeGate.forget(account: "A", defaults)
        #expect(AgeGate.stored(account: "A", defaults) == nil, "sign-out removes the answer")
        #expect(AgeGate.stored(account: "B", defaults) == true)
    }

    @Test func nobodySignedInKeepsNothing() throws {
        let defaults = try #require(UserDefaults(suiteName: "AgeGateTests.\(UUID().uuidString)"))
        AgeGate.keep(over13: true, account: nil, defaults)
        #expect(AgeGate.stored(account: nil, defaults) == nil)
        #expect(defaults.dictionaryRepresentation().keys.filter { $0.hasPrefix(AgeGate.key) }.isEmpty, "nothing is written")
    }

    @Test func theOldDeviceWideAnswerIsDeletedUnread() throws {
        let defaults = try #require(UserDefaults(suiteName: "AgeGateTests.\(UUID().uuidString)"))
        defaults.set(true, forKey: AgeGate.key)
        #expect(AgeGate.stored(account: "A", defaults) == nil, "never read as a default")
        AgeGate.discardLegacy(defaults)
        #expect(defaults.object(forKey: AgeGate.key) == nil)
    }

    @Test func theSevenRefusalsHaveTheirWords() {
        let words = ["confirmations_required": "Check both boxes first.", "reference_required": "Name the school or district.",
                     "pending_owner_policy": "Not open yet.", "bad_end_date": "That is not a date.",
                     "end_date_past": "Pick a later date.", "end_date_too_far": "Pick an earlier date.",
                     "submitted": "A published play stays."]
        for (code, line) in words { #expect(ReadCore.refusal(code) == line) }
        #expect(PlaysShare.line(PlaysRefusal.code("submitted")) == "A published play stays.")
    }
}
