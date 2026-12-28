import XCTest

/// The Record page as the store pictures show it: light, a new listener, the iPad on its side, the Duo open.
final class StoreShotUITests: DeviceTestCase {
    func testRecord() throws {
        let device = XCUIDevice.shared
        if device.responds(to: NSSelectorFromString("hinge")), let hinge = device.value(forKey: "hinge") as? NSObject {
            hinge.setValue(Double.pi, forKey: "angle")
            sleep(3)
        }
        if UIDevice.current.userInterfaceIdiom == .pad { device.orientation = .landscapeLeft }
        for wait in [70, 25] {
            let app = XCUIApplication()
            for (key, value) in ["APP_MUTE": "1", "APP_SKIP_ONBOARD": "1", "APP_SCRATCH": "1", "APP_START_TAB": "record",
                                 "APP_APPEARANCE": "light", "APP_DOOR_SECONDS": "900"] { app.launchEnvironment[key] = value }
            app.launch()
            sleep(UInt32(wait))
            let shot = XCUIScreen.screens.count > 1 ? app.windows.firstMatch.screenshot() : XCUIScreen.main.screenshot()
            let kept = XCTAttachment(screenshot: shot)
            kept.name = "record"
            kept.lifetime = .keepAlways
            add(kept)
        }
        XCTAssertTrue(XCUIApplication().buttons["Join With a Code"].waitForExistence(timeout: 5), "no Join With a Code button")
    }
}
