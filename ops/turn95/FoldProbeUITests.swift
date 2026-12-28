import XCTest

/// What happens to the page in view when a Duo is folded, opened, and turned. This branch only: a probe, not a test.
final class FoldProbeUITests: DeviceTestCase {
    private func hinge(_ angle: Double) {
        let device = XCUIDevice.shared
        guard device.responds(to: NSSelectorFromString("hinge")), let hinge = device.value(forKey: "hinge") as? NSObject else {
            print("[fold] no hinge"); return
        }
        hinge.setValue(angle, forKey: "angle")
    }

    private func note(_ app: XCUIApplication, _ name: String) {
        sleep(4)
        let page = app.staticTexts.matching(NSPredicate(format: "label MATCHES %@", "[0-9]+(.[0-9]+)? of [0-9]+")).allElementsBoundByIndex.map(\.label)
        print("[fold] \(name): window \(app.windows.firstMatch.frame.size) page \(page)")
        let kept = XCTAttachment(screenshot: app.windows.firstMatch.screenshot())
        kept.name = name
        kept.lifetime = .keepAlways
        add(kept)
    }

    private func probe(_ name: String, _ doors: [String: String]) {
        hinge(0)
        XCUIDevice.shared.orientation = .portrait
        sleep(3)
        let env = ["APP_READER": "gut-53388", "APP_READER_PAGE": "12", "APP_SCRATCH": "1", "APP_STUDIO_STUB": "1", "APP_DOOR_SECONDS": "900"]
        let app = launch(env.merging(doors) { $1 })
        XCTAssertTrue(app.buttons["Close"].firstMatch.waitForExistence(timeout: 60), "the reader")
        note(app, "\(name)-01-folded")
        let steps: [(String, () -> Void)] = [
            ("02-folded-sideways", { XCUIDevice.shared.orientation = .landscapeLeft }),
            ("03-folded-upright", { XCUIDevice.shared.orientation = .portrait }),
            ("04-opened", { self.hinge(.pi) }),
            ("05-folded-again", { self.hinge(0) }),
            ("06-opened-again", { self.hinge(.pi) }),
            ("07-open-turned", { XCUIDevice.shared.orientation = .landscapeLeft }),
            ("08-folded-turned", { self.hinge(0) }),
            ("09-opened-turned", { self.hinge(.pi) }),
            ("10-half", { self.hinge(.pi / 2) }),
            ("11-flat", { self.hinge(.pi) }),
            // No wait between them: the second lands while the first is still being laid out.
            ("12-turned-twice-fast", { XCUIDevice.shared.orientation = .portrait; XCUIDevice.shared.orientation = .landscapeLeft })
        ]
        for (step, act) in steps { act(); note(app, "\(name)-\(step)") }
        XCUIDevice.shared.orientation = .portrait
    }

    func testReader() { probe("reader", [:]) }
    func testStudio() { probe("studio", ["APP_READER_STUDIO": "1", "APP_READER_PART": "role:NORA"]) }
}
