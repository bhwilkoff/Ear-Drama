import XCTest

final class BrowseUITests: DeviceTestCase {
    /// The first show tile's name. Not `cells.firstMatch`: on the iPad that is the sidebar's Home,
    /// and in design D the first List row is the count line, the same under every sort.
    private func firstRow(_ app: XCUIApplication) -> String {
        app.buttons.matching(identifier: "show-tile").firstMatch.label
    }

    func testFilterChipAndSort() throws {
        let app = launch(["APP_START_TAB": "search", "APP_DOOR_SECONDS": "120"])
        let script = app.buttons["Has a script"]
        XCTAssertTrue(script.waitForExistence(timeout: 30), "Has a script chip")
        XCTAssertTrue(app.buttons.matching(identifier: "show-tile").firstMatch.waitForExistence(timeout: 30), "show tiles")
        shot(app, "01-browse")

        script.tap()
        XCTAssertTrue(app.buttons["Clear filters"].waitForExistence(timeout: 5), "Clear appears once a filter is set")
        shot(app, "02-has-a-script")

        app.buttons["Clear filters"].tap()
        XCTAssertTrue(app.buttons["Has a script"].waitForExistence(timeout: 5), "cleared")
        XCTAssertFalse(app.buttons["Clear filters"].exists, "Clear leaves with the last filter")

        let popular = app.buttons["Sort: Popular"]
        XCTAssertTrue(popular.waitForExistence(timeout: 5), "Sort chip")
        XCTAssertTrue(app.buttons.matching(identifier: "show-tile").firstMatch.waitForExistence(timeout: 30), "show tiles after Clear")
        let before = firstRow(app)
        if popular.frame.maxX > app.frame.width { app.buttons["Decade"].swipeLeft() }
        popular.tap()
        let az = app.buttons["A to Z"]
        XCTAssertTrue(az.waitForExistence(timeout: 5), "Sort menu offers A to Z")
        az.tap()
        XCTAssertTrue(app.buttons["Sort: A to Z"].waitForExistence(timeout: 5), "sort chip names the order")
        sleep(2)
        shot(app, "03a-az-top")
        // A to Z is sections of lazy rows under the genre field: the first tile exists once scrolled to.
        let tiles = app.buttons.matching(identifier: "show-tile")
        for _ in 0..<8 where !tiles.firstMatch.exists { app.scrollUp() }
        XCTAssertTrue(tiles.firstMatch.waitForExistence(timeout: 10), "tiles under A to Z")
        XCTAssertNotEqual(firstRow(app), before, "the list reordered")
        shot(app, "03-sort-az")
        for _ in 0..<12 where !app.buttons["Sort: A to Z"].isHittable { app.swipeDown(velocity: .fast) }

        if app.buttons["Sort: A to Z"].frame.maxX > app.frame.width { app.buttons["Decade"].swipeLeft() }
        app.buttons["Sort: A to Z"].tap()
        app.buttons["Popular"].tap()
        XCTAssertTrue(app.buttons["Sort: Popular"].waitForExistence(timeout: 5), "default restored")
    }

    /// Decision 092: words in the field keep the filters, a link's filters land on the chips, and a filter narrows the
    /// results, taking People away while it is set.
    func testWordsAndFiltersAreOnePage() throws {
        let app = launch(["APP_START_TAB": "search", "APP_DOOR_SECONDS": "120"])
        XCTAssertTrue(app.buttons["Has a script"].waitForExistence(timeout: 30), "Browse's chips on Search")
        sleep(2)
        app.open(URL(string: "eardrama://browse?q=night&decade=1940")!)
        XCTAssertTrue(app.buttons["1940s"].waitForExistence(timeout: 15), "the link's decade on its chip")
        XCTAssertTrue(app.buttons["Clear filters"].waitForExistence(timeout: 5), "a filter is set")
        let found = text(app, matching: "(?i:^(series|episodes)$)")
        XCTAssertTrue(found.waitForExistence(timeout: 20), "results for the words, narrowed")
        XCTAssertFalse(text(app, matching: "(?i:^people$)").exists, "People leave while a filter is set")
        shot(app, "04-words-and-decade")

        app.buttons["Clear filters"].tap()
        XCTAssertTrue(app.buttons["Decade"].waitForExistence(timeout: 5), "the decade cleared")
        XCTAssertTrue(found.waitForExistence(timeout: 20), "the words stay")
        shot(app, "05-words-cleared")

        app.buttons["Genre"].tap()
        let counted = app.buttons.matching(NSPredicate(format: "label MATCHES %@", "^.+ \\([0-9,]+\\)$")).firstMatch
        XCTAssertTrue(counted.waitForExistence(timeout: 5), "the genre menu counts the query's matches")
        counted.tap()
        XCTAssertTrue(app.buttons["Clear filters"].waitForExistence(timeout: 5), "the genre set")
        XCTAssertTrue(text(app, matching: "(?i:^(series|episodes)$)").waitForExistence(timeout: 20), "a counted genre never yields nothing")
        shot(app, "06-words-and-genre")
    }
}
