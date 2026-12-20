import XCTest

final class BrowseUITests: DeviceTestCase {
    /// The first show tile's name. Not `cells.firstMatch`: on the iPad that is the sidebar's Home,
    /// and in design D the first List row is the count line, the same under every sort.
    private func firstRow(_ app: XCUIApplication) -> String {
        app.buttons.matching(identifier: "show-tile").firstMatch.label
    }

    private func row(_ app: XCUIApplication, beginning name: String) -> XCUIElement {
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", name)).firstMatch
    }

    /// One Filters control (WEB-DESIGN §4.7a): a choice sets a filter with its count, the set value is a chip that
    /// removes itself, Clear leads once anything is set, and Sort is a choice inside the panel.
    func testFiltersPanelAndSort() throws {
        let app = launch(["APP_START_TAB": "search", "APP_DOOR_SECONDS": "120"])
        let filters = app.buttons["search-filters"]
        XCTAssertTrue(filters.waitForExistence(timeout: 30), "the Filters control")
        XCTAssertTrue(app.buttons.matching(identifier: "show-tile").firstMatch.waitForExistence(timeout: 30), "show tiles")
        XCTAssertEqual(filters.label, "Filters", "nothing set")
        shot(app, "01-browse")

        filters.tap()
        let script = row(app, beginning: "Has a script (")
        XCTAssertTrue(script.waitForExistence(timeout: 5), "Has a script carries its count")
        script.tap()
        shot(app, "02-filters-panel")
        app.buttons["filters-done"].tap()
        XCTAssertTrue(app.buttons["Clear filters"].waitForExistence(timeout: 5), "Clear appears once a filter is set")
        XCTAssertTrue(app.buttons["Remove Has a script Has a script"].exists, "the set value is a chip")
        XCTAssertEqual(filters.label, "Filters \u{00B7} 1")
        shot(app, "03-has-a-script")

        app.buttons["Clear filters"].tap()
        XCTAssertFalse(app.buttons["Clear filters"].exists, "Clear leaves with the last filter")
        XCTAssertTrue(app.buttons.matching(identifier: "show-tile").firstMatch.waitForExistence(timeout: 30), "show tiles after Clear")

        let before = firstRow(app)
        filters.tap()
        let az = app.buttons["A to Z"]
        XCTAssertTrue(az.waitForExistence(timeout: 5), "the panel offers A to Z")
        az.tap()
        app.buttons["filters-done"].tap()
        XCTAssertEqual(filters.label, "Filters \u{00B7} 1", "a sort other than Popular counts, as the web")
        sleep(2)
        let tiles = app.buttons.matching(identifier: "show-tile")
        for _ in 0..<8 where !tiles.firstMatch.exists { app.scrollUp() }
        XCTAssertTrue(tiles.firstMatch.waitForExistence(timeout: 10), "tiles under A to Z")
        XCTAssertNotEqual(firstRow(app), before, "the list reordered")
        shot(app, "04-sort-az")
    }

    /// Decision 092: words in the field keep the filters, a link's filters land on the chips, and a filter narrows the
    /// results, taking People away while it is set.
    func testWordsAndFiltersAreOnePage() throws {
        let app = launch(["APP_START_TAB": "search", "APP_DOOR_SECONDS": "120"])
        XCTAssertTrue(app.buttons["search-filters"].waitForExistence(timeout: 30), "Browse's Filters on Search")
        sleep(2)
        app.open(URL(string: "eardrama://browse?q=night&decade=1940")!)
        XCTAssertTrue(app.buttons["Remove Decade 1940s"].waitForExistence(timeout: 15), "the link's decade on its chip")
        XCTAssertTrue(app.buttons["Clear filters"].waitForExistence(timeout: 5), "a filter is set")
        let found = text(app, matching: "(?i:^(series|episodes)$)")
        XCTAssertTrue(found.waitForExistence(timeout: 20), "results for the words, narrowed")
        XCTAssertFalse(text(app, matching: "(?i:^people$)").exists, "People leave while a filter is set")
        shot(app, "05-words-and-decade")

        app.buttons["Clear filters"].tap()
        XCTAssertFalse(app.buttons["Remove Decade 1940s"].exists, "the decade cleared")
        XCTAssertTrue(found.waitForExistence(timeout: 20), "the words stay")
        shot(app, "06-words-cleared")

        app.buttons["search-filters"].tap()
        let counted = app.buttons.matching(NSPredicate(format: "label MATCHES %@", "^.+ \\([0-9,]+\\)$")).firstMatch
        XCTAssertTrue(counted.waitForExistence(timeout: 5), "the panel counts the query's matches")
        counted.tap()
        app.buttons["filters-done"].tap()
        XCTAssertTrue(app.buttons["Clear filters"].waitForExistence(timeout: 5), "a choice set")
        XCTAssertTrue(text(app, matching: "(?i:^(series|episodes)$)").waitForExistence(timeout: 20), "a counted choice never yields nothing")
        shot(app, "07-words-and-genre")
    }
}
