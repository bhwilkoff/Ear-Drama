import XCTest

/// What happens to the page in view when an iPad or an open Duo is turned. This branch only: a probe, not a test.
final class TurnProbeUITests: DeviceTestCase {
    private func unfold() {
        let device = XCUIDevice.shared
        guard device.responds(to: NSSelectorFromString("hinge")), let hinge = device.value(forKey: "hinge") as? NSObject,
              ProcessInfo.processInfo.isOperatingSystemAtLeast(OperatingSystemVersion(majorVersion: 27, minorVersion: 3, patchVersion: 0)),
              ProcessInfo.processInfo.environment["PROBE_FOLD"] != "closed" else { return }
        hinge.setValue(Double.pi, forKey: "angle")
        sleep(3)
    }

    private func stand(_ app: XCUIApplication, sideways: Bool) {
        let window = app.windows.firstMatch
        for side in [UIDeviceOrientation.portrait, .landscapeLeft, .portrait]
        where (window.frame.width > window.frame.height) != sideways {
            XCUIDevice.shared.orientation = side
            sleep(3)
        }
    }

    private func note(_ app: XCUIApplication, _ name: String) {
        let page = app.staticTexts.matching(NSPredicate(format: "label MATCHES %@", "[0-9]+(.[0-9]+)? of [0-9]+")).allElementsBoundByIndex.map(\.label)
        print("[probe] \(name): window \(app.windows.firstMatch.frame.size) page \(page)")
        let picture = XCUIScreen.screens.count > 1 ? app.windows.firstMatch.screenshot() : XCUIScreen.main.screenshot()
        let kept = XCTAttachment(screenshot: picture)
        kept.name = name
        kept.lifetime = .keepAlways
        add(kept)
    }

    private func probe(_ name: String, _ doors: [String: String]) {
        unfold()
        let env = ["APP_READER": "gut-53388", "APP_READER_PAGE": "12", "APP_SCRATCH": "1", "APP_STUDIO_STUB": "1", "APP_DOOR_SECONDS": "900"]
        let app = launch(env.merging(doors) { $1 })
        XCTAssertTrue(app.buttons["Close"].firstMatch.waitForExistence(timeout: 60), "the reader")
        stand(app, sideways: false)
        sleep(3)
        note(app, "\(name)-1-upright")
        for (n, sideways) in [(2, true), (3, false), (4, true)] {
            stand(app, sideways: sideways)
            sleep(3)
            note(app, "\(name)-\(n)-\(sideways ? "sideways" : "upright")")
        }
        XCUIDevice.shared.orientation = .portrait
    }

    func testReader() { probe("reader", [:]) }
    func testStudio() { probe("studio", ["APP_READER_STUDIO": "1", "APP_READER_PART": "role:NORA"]) }
}
