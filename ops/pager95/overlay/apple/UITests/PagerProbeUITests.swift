import XCTest

/// Where the page stands on a phone held sideways, now and with two other pagers. This branch only: a probe, not a test.
final class PagerProbeUITests: DeviceTestCase {
    private func note(_ app: XCUIApplication, _ name: String) {
        sleep(3)
        let page = app.staticTexts.matching(NSPredicate(format: "label MATCHES %@", "[0-9]+(.[0-9]+)? of [0-9]+")).allElementsBoundByIndex.map(\.label)
        print("[pager] \(name): window \(app.windows.firstMatch.frame.size) page \(page)")
        let kept = XCTAttachment(screenshot: app.windows.firstMatch.screenshot())
        kept.name = name
        kept.lifetime = .keepAlways
        add(kept)
    }

    private func probe(_ pager: String) {
        for page in ["6", "25"] {
            XCUIDevice.shared.orientation = .landscapeLeft
            let app = launch(["APP_READER": "gut-53388", "APP_READER_PAGE": page, "APP_READER_PART": "role:NORA", "APP_SCRATCH": "1",
                              "APP_DOOR_SECONDS": "900", "APP_PAGER": pager])
            XCTAssertTrue(app.buttons["Close"].firstMatch.waitForExistence(timeout: 60), "the reader")
            sleep(4)
            note(app, "\(pager)-\(page)-1-opened")
            for n in 2...4 { app.swipeLeft(); note(app, "\(pager)-\(page)-\(n)-swiped") }
            XCUIDevice.shared.orientation = .portrait
            note(app, "\(pager)-\(page)-5-upright")
            XCUIDevice.shared.orientation = .landscapeLeft
            note(app, "\(pager)-\(page)-6-sideways")
            app.terminate()
        }
        XCUIDevice.shared.orientation = .portrait
    }

    func testNow() { probe("now") }
    func testPad() { probe("pad") }
    func testAligned() { probe("aligned") }
}
