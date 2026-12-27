import XCTest

/// History lists what was half heard and what was finished, and a press plays (owner 2026-12-26).
final class HistoryUITests: DeviceTestCase {
    /// Plays `id` with the player up, moves the scrubber to `position`, and leaves it there a moment.
    private func listen(_ id: String, to position: CGFloat) {
        let app = launch(["APP_START_ITEM": id, "APP_AUTOPLAY": "1", "APP_DOOR_SECONDS": "300"])
        let slider = app.sliders["Position"]
        XCTAssertTrue(slider.waitForExistence(timeout: 40), "the player for \(id)")
        XCTAssertTrue(wait(slider, "value MATCHES '.*[1-9].*'", timeout: 40, "playback moving"))
        slider.adjust(toNormalizedSliderPosition: position)
        sleep(8)
        app.terminate()
    }

    // MEASURES (function): History shows a half-heard episode with its time left and a finished one as Played, and a press plays
    // IF RED (2): fix before merging; a listener could not find what they had heard
    // SEEN RED: apple/Shared/LibraryPlaces.swift: `status: ResumeCard.historyStatus(episode, entry))` -> `status: nil)`
    func testHalfHeardAndFinishedAreListed() throws {
        listen(Fixture.short, to: 0.97)
        listen(Fixture.long, to: 0.3)

        let app = launch(["APP_START_TAB": "library", "APP_LIBRARY_SIDE": "listening", "APP_DOOR_SECONDS": "300"])
        let link = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'History'")).firstMatch
        XCTAssertTrue(app.staticTexts["Up next"].waitForExistence(timeout: 30), "Library")
        XCTAssertTrue(reveal(link, in: app), "the History line")
        shot(app, "01-library")
        link.tap()
        XCTAssertTrue(app.navigationBars["History"].waitForExistence(timeout: 10), "History")
        XCTAssertTrue(text(app, matching: "min left").waitForExistence(timeout: 10), "a half-heard row says the time left")
        XCTAssertTrue(text(app, matching: "Played").exists, "a finished row says Played")
        shot(app, "02-history")

        let half = app.staticTexts[Fixture.longTitle].firstMatch
        half.press(forDuration: 1.2)
        XCTAssertTrue(app.buttons["Open Episode"].waitForExistence(timeout: 5), "Open Episode in the row's menu")
        shot(app, "03-menu")
        app.buttons["Open Episode"].tap()
        XCTAssertTrue(app.navigationBars.buttons["History"].waitForExistence(timeout: 10), "the episode page over History")
        app.navigationBars.buttons["History"].tap()

        app.staticTexts[Fixture.shortTitle].firstMatch.tap()
        let playing = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Now playing'")).firstMatch
        XCTAssertTrue(playing.waitForExistence(timeout: 30), "a press on a row plays it")
        shot(app, "04-playing")
        app.terminate()

        let home = launch(["APP_START_TAB": "home"])
        XCTAssertTrue(home.buttons["all-stations"].waitForExistence(timeout: 30), "Home's hero")
        sleep(6)
        shot(home, "05-home")
    }
}
