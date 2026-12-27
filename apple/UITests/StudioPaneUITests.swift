import XCTest

/// The studio beside the script on an iPad in landscape (PLAYS-DESIGN §2.9 rule 7a). Muted, the stub engine (no
/// microphone), scratch scripts. The open Duo takes no XCUITest, so tools/studio_pane_check.py measures it there.
final class StudioPaneUITests: DeviceTestCase {
    // MEASURES (design): on an iPad the pane's cards stand off the script, with no bar or empty heading
    // IF RED (2): hold the merge; the studio would crowd or overlap the script
    // EXPECTS: docs/PLAYS-DESIGN.md "nothing is drawn in a"
    // SEEN RED: apple/Shared/ScriptReader.swift: `if place == .pane { folio }` -> `if place == .none { folio }`
    func testThePaneIsAColumnWithNothingUnderTheScript() throws {
        try XCTSkipUnless(UIDevice.current.userInterfaceIdiom == .pad, "the pane stands from 860 pt")
        XCUIDevice.shared.orientation = .landscapeLeft
        defer { XCUIDevice.shared.orientation = .portrait }
        let app = launch(["APP_READER": "gut-53388", "APP_SCRATCH": "1", "APP_STUDIO_STUB": "1", "APP_READER_STUDIO": "1",
                          "APP_READER_PART": "role:NORA", "APP_DOOR_SECONDS": "900"])
        let panel = app.descendants(matching: .any).matching(identifier: "studio-panel").firstMatch
        XCTAssertTrue(panel.waitForExistence(timeout: 40), "the studio pane")
        shot(app, "studio-pane")
        // The panel's identifier lands on its children, so its frame is no edge to measure from. The pane runs to the
        // screen's trailing edge, and a card's button stands 16 (the pane) and 8 (the card) in from it.
        let button = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Start Recording' OR label BEGINSWITH 'Check'")).firstMatch
        XCTAssertTrue(button.waitForExistence(timeout: 10), "the first card's button")
        XCTAssertGreaterThanOrEqual(app.windows.firstMatch.frame.maxX - button.frame.maxX, 24, "the card stands off the screen's edge")
        XCTAssertTrue(app.navigationBars.buttons["Close"].exists, "the reader keeps its toolbar")
        XCTAssertTrue(app.navigationBars.descendants(matching: .any).matching(identifier: "reader-hide").firstMatch.exists,
                      "Hide My Lines is a toolbar button")
        let folio = app.staticTexts["reader-page-label"]
        XCTAssertTrue(folio.exists, "the page count")
        XCTAssertLessThanOrEqual(folio.frame.height, 30, "a folio, not a bar")
        XCTAssertFalse(text(app, matching: "Takes \u{00B7} Line [0-9]+").exists, "no heading over nothing")
    }
}
