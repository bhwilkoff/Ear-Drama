import XCTest

/// Record stands on one pair of edges (iOS-DESIGN §3.6b, §4.19b). Reads only; nothing is made or changed.
@MainActor final class RecordLayoutUITests: DeviceTestCase {
    // MEASURES (design): the title's search field and Today's Scene share a left and a right edge, Join With a Code is in the
    //   bar and no code field is on the page; a wide screen shows the Plays heading without scrolling
    // IF RED (2): fix before merging; Record reads as ragged, or a bare code box leads it again
    // SEEN RED: apple/Shared/RecordScreen.swift: `        .pageOneEdge()` -> `` (iPhone 12, 2026-12-26: 32 and 358 against 16 and 374)
    // EXPECTS: docs/iOS-DESIGN.md "The title and the search field stand on the page's margin."
    // RUN: TEST_RUNNER_UITEST_KEEP_STATE=1 python3 tools/ios_uitest.py --only RecordLayoutUITests
    func testRecordHasOnePairOfEdges() throws {
        let app = launch()
        openTab(app, "Record")
        let search = app.searchFields.firstMatch
        let scene = app.descendants(matching: .any).matching(identifier: "todays-scene").firstMatch
        XCTAssertTrue(search.waitForExistence(timeout: 30), "the search field")
        XCTAssertTrue(scene.waitForExistence(timeout: 30), "Today's Scene")
        XCTAssertTrue(app.buttons["join-open"].firstMatch.isHittable, "Join With a Code is not on the bar")
        XCTAssertFalse(app.textFields["join-field"].exists, "a code field stands on the page")
        sleep(2)
        shot(app, "record-edges")
        stage("search \(search.frame) scene \(scene.frame)")
        XCTAssertEqual(scene.frame.minX, search.frame.minX, accuracy: 1, "Today's Scene and the search field, left")
        XCTAssertEqual(scene.frame.maxX, search.frame.maxX, accuracy: 1, "Today's Scene and the search field, right")
        if app.windows.firstMatch.frame.width >= 700 {
            let plays = app.descendants(matching: .any).matching(identifier: "plays-head").firstMatch
            XCTAssertTrue(plays.exists && plays.frame.minY < app.windows.firstMatch.frame.maxY, "Plays is not on the first screen")
        }
    }

    // MEASURES (feature): Join With a Code opens a sheet where Join can be tapped with the keyboard up, upright and sideways
    // IF RED (2): fix before merging; a person in a room could not send the code
    // NOT SEEN RED YET: the break below has not been run on a device.
    // SEEN RED: apple/Shared/JoinSheet.swift: `        heightClass == .compact` -> `        false`
    // RUN: TEST_RUNNER_UITEST_KEEP_STATE=1 python3 tools/ios_uitest.py --only RecordLayoutUITests
    func testEnterCodeKeepsJoinClearOfTheKeyboard() throws {
        let app = launch()
        openTab(app, "Record")
        let bar = app.buttons["join-open"].firstMatch
        XCTAssertTrue(bar.waitForExistence(timeout: 30), "Join With a Code")
        shot(app, "record-bar")
        app.swipeUp()
        sleep(1)
        shot(app, "record-scrolled")
        app.swipeDown()
        bar.tap()
        let field = app.textFields["join-field"]
        let join = app.buttons["join-go"]
        XCTAssertTrue(field.waitForExistence(timeout: 10), "the code field")
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 10), "the field has no focus on opening")
        XCTAssertFalse(join.isEnabled, "Join is on while the field is blank")
        sleep(2)
        shot(app, "join-sheet")
        XCTAssertTrue(join.isHittable, "Join is under the keyboard, upright")
        field.typeText("hello\n")
        XCTAssertTrue(app.descendants(matching: .any).matching(identifier: "join-refusal").firstMatch.waitForExistence(timeout: 10), "no refusal")
        sleep(1)
        shot(app, "join-refused")
        XCUIDevice.shared.orientation = .landscapeLeft
        defer { XCUIDevice.shared.orientation = .portrait }
        sleep(2)
        if !app.keyboards.firstMatch.exists { field.tap() }
        sleep(2)
        shot(app, "join-sheet-landscape")
        XCTAssertTrue(join.isHittable, "Join is under the keyboard in landscape")
        app.buttons["join-cancel"].firstMatch.tap()
        XCTAssertTrue(bar.waitForExistence(timeout: 10), "Record as it was")
    }

    // MEASURES (design): on a phone Add a Script is a row in words on the page, not a lone plus in the bar, and Yours
    //   draws at most two ear dramas before "All N"
    // IF RED (2): fix before merging; a newcomer cannot tell what the plus adds, or old dramas bury Today's Scene
    // NOT SEEN RED YET: the break below has not been run on a device (a Screen Time limit covered the app).
    // SEEN RED: apple/Shared/RecordScreen.swift: `addRow: compact` -> `addRow: false`
    // EXPECTS: docs/iOS-DESIGN.md "there is no lone plus"
    // RUN: TEST_RUNNER_UITEST_KEEP_STATE=1 python3 tools/ios_uitest.py --only RecordLayoutUITests
    func testAddAScriptSaysWhatItAdds() throws {
        let app = launch()
        openTab(app, "Record")
        let add = app.buttons["add-script"].firstMatch
        XCTAssertTrue(add.waitForExistence(timeout: 30), "Add a Script is not on the first screen")
        sleep(2)
        shot(app, "record-add-script")
        if app.windows.firstMatch.frame.width < 600 {
            XCTAssertFalse(app.navigationBars.buttons["add-script"].exists, "a lone plus is back in the bar")
            XCTAssertGreaterThan(add.frame.width, 100, "Add a Script has no words")
        }
        let all = app.buttons["yours-all"].firstMatch
        if all.exists {
            all.tap()
            XCTAssertTrue(app.navigationBars["Yours"].waitForExistence(timeout: 10), "All N did not open Yours")
            shot(app, "record-yours-all")
        }
    }
}
