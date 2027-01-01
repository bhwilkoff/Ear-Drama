import XCTest

/// Home leads with live radio and holds what was half heard to one row (owner 2026-12-26, Decision 105).
final class HomeResumeUITests: DeviceTestCase {
    // EXPECTS: docs/iOS-DESIGN.md "It never wraps, scrolls, or grows."
    // MEASURES (design): with nine half heard, a phone shows one Resume card (a wide screen two) and History,
    // wholly above the tab bar, and no Continue list
    // IF RED (2): hold the merge; old listening comes back above everything new
    // SEEN RED: apple/Core/Player/HomeStarted.swift: `tv || width >= twoFrom ? 2 : 1` -> `? 2 : 2` (iPhone 12)
    func testNineStartedShowOneRow() throws {
        let app = launch(["APP_START_TAB": "home", "APP_STARTED_COUNT": "9"])
        XCTAssertTrue(app.buttons["all-stations"].waitForExistence(timeout: 40), "Home's hero")
        let cards = app.descendants(matching: .any).matching(identifier: "home-resume")
        XCTAssertTrue(cards.firstMatch.waitForExistence(timeout: 20), "a Resume card")
        shot(app, "01-home")
        let wide = app.windows.firstMatch.frame.width >= 700
        XCTAssertEqual(Set(cards.allElementsBoundByIndex.map { $0.frame.minX.rounded() }).count, wide ? 2 : 1, "cards in the row")
        XCTAssertTrue(app.buttons["home-history"].exists, "History beside Resume")
        let tabs = app.tabBars.firstMatch
        if !wide && tabs.exists { XCTAssertLessThanOrEqual(cards.firstMatch.frame.maxY, tabs.frame.minY, "Resume above the tab bar") }
        XCTAssertFalse(app.staticTexts["Continue"].exists, "no Continue list")
    }
}
