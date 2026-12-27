import XCTest

/// Record stands on one pair of edges (iOS-DESIGN §3.6b, §4.19b). Reads only; nothing is made or changed.
@MainActor final class RecordLayoutUITests: DeviceTestCase {
    // MEASURES (design): the title's search field, the Join row and Today's Scene share a left and a right edge, the
    //   field and Join are one height, and a wide screen shows the Plays heading without scrolling
    // IF RED (2): fix before merging; Record reads as ragged
    // SEEN RED: apple/Shared/RecordScreen.swift: `        .pageOneEdge()` -> `` (iPhone 12, 2026-12-26: 32 and 358 against 16 and 374)
    // EXPECTS: docs/iOS-DESIGN.md "The title and the search field stand on the page's margin."
    // RUN: TEST_RUNNER_UITEST_KEEP_STATE=1 python3 tools/ios_uitest.py --only RecordLayoutUITests
    func testRecordHasOnePairOfEdges() throws {
        let app = launch()
        openTab(app, "Record")
        let search = app.searchFields.firstMatch
        let field = app.textFields["join-field"]
        let join = app.buttons["join-go"]
        let scene = app.descendants(matching: .any).matching(identifier: "todays-scene").firstMatch
        XCTAssertTrue(search.waitForExistence(timeout: 30), "the search field")
        XCTAssertTrue(field.waitForExistence(timeout: 10), "the Join field")
        XCTAssertTrue(scene.waitForExistence(timeout: 30), "Today's Scene")
        sleep(2)
        shot(app, "record-edges")
        stage("search \(search.frame) field \(field.frame) join \(join.frame) scene \(scene.frame)")
        for (name, frame) in [("the Join field", field.frame), ("Today's Scene", scene.frame)] {
            XCTAssertEqual(frame.minX, search.frame.minX, accuracy: 1, "\(name) and the search field, left")
        }
        for (name, frame) in [("Join", join.frame), ("Today's Scene", scene.frame)] {
            XCTAssertEqual(frame.maxX, search.frame.maxX, accuracy: 1, "\(name) and the search field, right")
        }
        XCTAssertEqual(field.frame.height, join.frame.height, accuracy: 1, "the field and Join")
        if app.windows.firstMatch.frame.width >= 700 {
            let plays = app.descendants(matching: .any).matching(identifier: "plays-head").firstMatch
            XCTAssertTrue(plays.exists && plays.frame.minY < app.windows.firstMatch.frame.maxY, "Plays is not on the first screen")
        }
    }
}
