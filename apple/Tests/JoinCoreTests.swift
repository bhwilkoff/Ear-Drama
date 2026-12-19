import Foundation
import Testing

/// The Join field's rule, the web's `js/join.test.js` case for case: a reading's code, a class's code or a pasted link
/// each open the right page, forgiving case, spaces and dashes, and nothing else opens anything.
/// Broken controls, 2026-12-18, each seen to fail before the rule was kept (`swiftc` over JoinCore.swift and these cases):
///   `clean` without the O, I and L rule: "oil 2ab" fails.
///   `target` without the `screen` check: the screen link reads as a room.
///   `target` without the host list: example.com opens a room.
struct JoinCoreTests {
    private func room(_ code: String, _ klass: String? = nil) -> JoinCore.Target { .room(code, classCode: klass) }

    @Test func aTypedCodeOpensAReadingOrAClass() {
        #expect(JoinCore.target("7K3M9Q") == room("7K3M9Q"))
        #expect(JoinCore.target("7k3m9q") == room("7K3M9Q"), "lower case")
        #expect(JoinCore.target(" 7k3 m9q ") == room("7K3M9Q"), "a space in the middle, as it is shown")
        #expect(JoinCore.target("7K3-M9Q") == room("7K3M9Q"), "a dash")
        #expect(JoinCore.target("oil 2ab") == room("0112AB"), "O is 0, I and L are 1")
        #expect(JoinCore.target("ABCD2345") == .klass("ABCD2345"))
        #expect(JoinCore.target("abcd 2345") == .klass("ABCD2345"), "a class code as it is shown")
        #expect(JoinCore.target("abcd-2345") == .klass("ABCD2345"))
        for bad in ["", "   ", "7K3M9", "7K3M9QA", "ABCD23456", "7K3M9U", "hello there", "!!!!!!"] {
            #expect(JoinCore.target(bad) == nil, "refused: \"\(bad)\"")
        }
    }

    @Test func aPastedLinkOpensWhatItNames() {
        let token = String(repeating: "A", count: 43)
        #expect(JoinCore.target("https://eardrama.org/read/7K3M9Q") == room("7K3M9Q"))
        #expect(JoinCore.target("eardrama.org/read/7k3m9q") == room("7K3M9Q"), "typed without https")
        #expect(JoinCore.target("www.eardrama.org/read/7K3M9Q") == room("7K3M9Q"))
        #expect(JoinCore.target("https://eardrama.org/read/7K3M9Q#class=abcd2345") == room("7K3M9Q", "ABCD2345"), "a class room link carries the class")
        #expect(JoinCore.target("https://eardrama.org/?read-room=7K3M9Q") == room("7K3M9Q"), "the query form")
        #expect(JoinCore.target("https://eardrama.org/parts#class=ABCD2345") == .klass("ABCD2345"))
        #expect(JoinCore.target("https://eardrama.org/parts") == .link("/parts"))
        #expect(JoinCore.target("https://eardrama.org/read/7K3M9Q?screen") == .link("/read/7K3M9Q?screen"), "a screen link stays a screen")
        #expect(JoinCore.target("https://eardrama.org/invite#" + token) == .link("/invite#" + token))
        #expect(JoinCore.target("https://eardrama.org/?room=ABC123") == .link("/?room=ABC123"), "Listen Together")
        #expect(JoinCore.target("https://example.com/read/7K3M9Q") == nil, "another site opens nothing")
        #expect(JoinCore.target("javascript://eardrama.org/%0aalert(1)") == nil, "only http and https")
        #expect(JoinCore.target("http://localhost:8300/read/7K3M9Q", host: "localhost:8300") == room("7K3M9Q"), "the page's own host")
        #expect(JoinCore.target("http://localhost:8300/read/7K3M9Q") == nil, "a local link on the site is refused")
    }

    @Test func theCardsWordsAndLinks() {
        #expect(JoinCore.grouped("7K3M9Q") == "7K3 M9Q")
        #expect(JoinCore.grouped("ABCD2345") == "ABCD 2345")
        #expect(JoinCore.spoken("7K3") == "Code 7 K 3")
        #expect(JoinCore.roomLink("https://eardrama.org", code: "7K3M9Q") == "https://eardrama.org/read/7K3M9Q")
        #expect(JoinCore.roomLink("https://eardrama.org", code: "7K3M9Q", klass: "ABCD2345") == "https://eardrama.org/read/7K3M9Q#class=ABCD2345")
        #expect(JoinCore.partsLink("https://eardrama.org", klass: "ABCD2345") == "https://eardrama.org/parts#class=ABCD2345")
        #expect(JoinCore.address("eardrama.org", "read") == "eardrama.org/read")
        #expect(JoinCore.origin == "https://" + JoinCore.site)
    }

    /// Every link the card shares is one the field opens again, and one the deep-link parser opens too.
    @Test func aSharedLinkComesBack() {
        let classRoom = JoinCore.roomLink(code: "7K3M9Q", klass: "ABCD2345")
        #expect(JoinCore.target(classRoom) == room("7K3M9Q", "ABCD2345"), "round trip, a class room")
        #expect(JoinCore.target(JoinCore.partsLink(klass: "ABCD2345")) == .klass("ABCD2345"), "round trip, a class")
        #expect(DeepLink.parse(URL(string: classRoom)!) == .seat(classCode: "ABCD2345", room: "7K3M9Q"))
        #expect(DeepLink.parse(URL(string: JoinCore.partsLink(klass: "ABCD2345"))!) == .seat(classCode: "ABCD2345", room: nil))
        #expect(DeepLink.parse(URL(string: JoinCore.roomLink(code: "7K3M9Q"))!) == .readRoom("7K3M9Q", screen: false))
    }

    /// The same codes as the read room's own normalizer, and the Worker's class code length (read from the shipped file).
    @Test func theCodesAreTheWorkers() throws {
        for typed in ["7K3M9Q", "7k3 m9q", "oil2ab", "7K3M9U", "7K3M9", "ab_c1-23"] {
            #expect(JoinCore.roomCode(typed) == ReadCore.normalizeCode(typed), "room code: \(typed)")
        }
        #expect(JoinCore.classCode("abcd 2345") == "ABCD2345")
        #expect(JoinCore.classCode("OIL0-1234") == "01101234")
        #expect(JoinCore.classCode("ABCD2345") == "ABCD2345")
        #expect(SharedPlays.grouped("ABCD2345") == JoinCore.grouped("ABCD2345"))
        #expect(ReadScreenText.grouped("7K3M9Q") == JoinCore.grouped("7K3M9Q"))
        let worker = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
            .deletingLastPathComponent().appendingPathComponent("worker/src/plays.js")
        let source = try String(contentsOf: worker, encoding: .utf8)
        let found = try #require(source.firstMatch(of: /CLASS_CODE_LENGTH = (\d+)/))
        #expect(Int(found.1) == JoinCore.classLength)
    }

    /// A class code is held for the run with the reading it came with, and a room's card opens itself once.
    @MainActor @Test func aHeldClassAndTheFirstSight() {
        JoinHold.hold("ABCD2345", room: "7K3M9Q")
        #expect(JoinHold.classCode == "ABCD2345" && JoinHold.held?.room == "7K3M9Q")
        JoinHold.hold(nil)
        #expect(JoinHold.classCode == nil)
        #expect(JoinHold.firstSight("ZZZZ99"))
        #expect(!JoinHold.firstSight("ZZZZ99"))
    }
}
