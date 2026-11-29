import XCTest

/// Radio mode (RADIOS-DESIGN §4.2, R7d): with a radio chosen for the run (APP_RADIO, never the device's own setting),
/// Now Playing is the radio full screen; the chrome shows on entry, fades after 4 s, and comes back on a tap off the set.
final class RadioModeUITests: DeviceTestCase {
    func testChromeShowsFadesAndReturns() throws {
        let app = launch(["APP_START_ITEM": Fixture.short, "APP_AUTOPLAY": "1", "APP_DOOR_SECONDS": "300",
                          "APP_RADIO": "cathedral"])
        let close = app.buttons["radio-mode-close"]
        XCTAssertTrue(close.waitForExistence(timeout: 30), "radio mode opened with its chrome shown")
        let set = app.otherElements["radio-cathedral"]
        XCTAssertTrue(set.waitForExistence(timeout: 5), "the cathedral is drawn")
        let shown = set.frame
        // The player under the cover has its own Position slider; radio mode's is the lower of the two.
        let position = app.sliders.matching(identifier: "Position").allElementsBoundByIndex.map(\.frame).max { $0.minY < $1.minY } ?? .zero
        // Rule 4: nothing of the chrome lies over the set.
        XCTAssertLessThanOrEqual(shown.maxY, position.minY + 1, "the set stands clear above the panel (set \(shown), scrubber \(position))")
        shot(app, "01-radio-mode-shown")

        // Rule 2: after 4 s the chrome fades and the set grows back, centered (it moves: its frame changes).
        let started = Date()
        while set.frame == shown, Date().timeIntervalSince(started) < 15 { usleep(250_000) }
        sleep(1)
        XCTAssertNotEqual(set.frame, shown, "the chrome faded and the set moved to its full place (\(set.frame))")
        shot(app, "02-radio-mode-faded")

        // Below the set, where the panel stands when shown: with the chrome faded a tap there lands on the room.
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.86)).tap()
        sleep(1)
        XCTAssertEqual(set.frame, shown, "a tap off the set brought the chrome back and the set made room for it")
        shot(app, "03-radio-mode-woken")
        app.terminate()
    }
}
