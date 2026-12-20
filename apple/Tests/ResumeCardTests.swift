import Foundation
import Testing

/// Home's Resume card (December 2026 audit WK-10): the first half-heard episode, with its time left, and nothing when
/// nothing is half heard.
/// Seen to fail: `pick` taking a finished entry (the finished test); the time left taken from the position, not the length.
struct ResumeCardTests {
    private func episode(_ id: String, length: Double? = 1800) -> EpisodeRow {
        EpisodeRow(id: id, seriesKey: "s", seriesName: "Suspense", airDate: "1950-01-01", season: nil, number: nil,
                   title: id, lengthSeconds: length, rights: "unclaimed", rightsBasis: nil, network: nil)
    }

    private func entry(_ position: Double, duration: Double? = 1800, finished: Bool = false) -> ListeningHistory.Entry {
        ListeningHistory.Entry(position: position, duration: duration, updatedAt: Date(), finished: finished)
    }

    @Test func theFirstHalfHeardEpisodeLeadsWithItsTimeLeft() throws {
        let entries = ["a": entry(5), "b": entry(900), "c": entry(300)]
        let card = try #require(ResumeCard.pick([episode("a"), episode("b"), episode("c")]) { entries[$0] })
        #expect(card.episode.id == "b", "a is under 30 s in: not started")
        #expect(card.secondsLeft == 900)
        #expect(card.leftText == "15 min left")
    }

    @Test func nothingInProgressMeansNoCard() {
        let entries = ["a": entry(1790), "b": entry(1000, finished: true)]
        #expect(ResumeCard.pick([episode("a"), episode("b"), episode("z")]) { entries[$0] } == nil)
        #expect(ResumeCard.pick([]) { _ in nil } == nil)
    }

    @Test func theCataloguesLengthStandsInWhenTheHistoryHasNone() throws {
        let card = try #require(ResumeCard.pick([episode("a", length: 3600)]) { _ in entry(600, duration: nil) })
        #expect(card.secondsLeft == 3000)
        let unknown = try #require(ResumeCard.pick([episode("a", length: nil)]) { _ in entry(600, duration: nil) })
        #expect(unknown.leftText == nil)
    }

    @Test func timeLeftIsWordedInMinutesAndHours() {
        #expect(ResumeCard.leftText(20) == "Under a minute left")
        #expect(ResumeCard.leftText(61) == "2 min left")
        #expect(ResumeCard.leftText(3600) == "1 hr left")
        #expect(ResumeCard.leftText(3900) == "1 hr 5 min left")
    }
}
