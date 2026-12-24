import XCTest

final class QueueUITests: DeviceTestCase {
    /// The title's row in the Queue section: Continue and History can list the
    /// same episode above or below it, and only a Queue row carries Move down.
    private func row(_ app: XCUIApplication, _ title: String) -> XCUIElement {
        let header = app.staticTexts["Up next"]
        let top = header.exists ? header.frame.maxY : 0
        let matches = app.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", title)).allElementsBoundByIndex
        let below = matches.filter { $0.exists && $0.frame.minY >= top }.sorted { $0.frame.minY < $1.frame.minY }
        return below.first ?? app.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", title)).firstMatch
    }

    /// Opens Detail for `id` and leaves the episode in the queue, starting clean.
    private func enqueue(_ id: String) {
        let app = launch(["APP_START_ITEM": id, "APP_DOOR_SECONDS": "300"])
        let inQueue = app.buttons["In Queue"]
        let add = app.buttons["Add to Queue"]
        XCTAssertTrue(add.waitForExistence(timeout: 30) || inQueue.exists, "queue verb on Detail")
        if inQueue.exists { inQueue.tap(); XCTAssertTrue(add.waitForExistence(timeout: 5)) }
        add.tap()
        XCTAssertTrue(app.buttons["In Queue"].waitForExistence(timeout: 5), "added")
        shot(app, "queued-\(id.prefix(8))")
        app.terminate()
    }

    func testAddReorderRemove() throws {
        enqueue(Fixture.long)
        enqueue(Fixture.short)

        let app = launch(["APP_START_TAB": "library", "APP_LIBRARY_SIDE": "listening", "APP_DOOR_SECONDS": "300"])
        XCTAssertTrue(app.staticTexts["Up next"].waitForExistence(timeout: 20), "Up next section in Library")
        let first = row(app, Fixture.longTitle)
        XCTAssertTrue(first.waitForExistence(timeout: 10), "queued row")
        XCTAssertTrue(row(app, Fixture.shortTitle).exists, "second queued row")
        shot(app, "02-library-queue")
        XCTAssertLessThan(first.frame.minY, row(app, Fixture.shortTitle).frame.minY, "added order")

        // Reorder: Move down on the head puts it below the second item.
        let before = first.frame.minY
        first.press(forDuration: 1.2)
        let down = app.buttons["Move Down"]
        XCTAssertTrue(down.waitForExistence(timeout: 3), "Move down verb")
        down.tap(); sleep(1)
        XCTAssertGreaterThan(row(app, Fixture.longTitle).frame.minY, before, "row moved down")
        shot(app, "03-moved-down")

        // Restore: remove both. Library direction B: a part with nothing in it is absent, so Up next goes,
        // and a Listening side with nothing at all says "Nothing played yet" with Browse.
        for title in [Fixture.longTitle, Fixture.shortTitle] {
            row(app, title).swipeLeft()
            let remove = app.buttons["Remove from Queue"]
            XCTAssertTrue(remove.waitForExistence(timeout: 3), "swipe action on \(title)")
            remove.tap(); sleep(1)
        }
        shot(app, "04-removed")
        XCTAssertTrue(app.staticTexts["Up next"].waitForNonExistence(timeout: 5), "queue emptied: Up next is absent")
        let others = ["Shows you follow", "History", "Downloads"].filter {
            app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", $0)).firstMatch.exists
        }
        if others.isEmpty {
            XCTAssertTrue(app.staticTexts["Nothing played yet"].waitForExistence(timeout: 5),
                          "nothing left on the Listening side: it says so")
        }
    }
}
