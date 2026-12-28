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

    // The first page of a script, turned: with the fix, and with the place kept as before it.
    private func open() {
        let device = XCUIDevice.shared
        guard device.responds(to: NSSelectorFromString("hinge")), let hinge = device.value(forKey: "hinge") as? NSObject else { return }
        if ProcessInfo.processInfo.isOperatingSystemAtLeast(OperatingSystemVersion(majorVersion: 27, minorVersion: 3, patchVersion: 0)) {
            hinge.setValue(Double.pi, forKey: "angle"); sleep(3)
        }
    }

    private func front(_ name: String, _ doors: [String: String], swipes: Int) {
        open()
        XCUIDevice.shared.orientation = .portrait
        let env = ["APP_READER": "gut-53388", "APP_SCRATCH": "1", "APP_STUDIO_STUB": "1", "APP_DOOR_SECONDS": "900"]
        let app = launch(env.merging(doors) { $1 })
        XCTAssertTrue(app.buttons["Close"].firstMatch.waitForExistence(timeout: 60), "the reader")
        sleep(4)
        note(app, "front-\(name)-0-opened")
        for _ in 0..<swipes { app.swipeLeft() }
        note(app, "front-\(name)-1-first-page")
        for (n, side) in [UIDeviceOrientation.landscapeLeft, .portrait, .landscapeLeft, .portrait].enumerated() {
            XCUIDevice.shared.orientation = side
            note(app, "front-\(name)-\(n + 2)-turned")
        }
        app.terminate()
    }

    func testFrontReader() {
        front("reader-fixed", ["APP_READER_PAGE": "0"], swipes: 1)
        front("reader-before", ["APP_READER_PAGE": "0", "APP_OLD_TURN": "1"], swipes: 1)
    }
    func testFrontTitle() { front("title-fixed", ["APP_READER_PAGE": "0"], swipes: 0) }
    func testFrontStudio() {
        front("studio-fixed", ["APP_READER_STUDIO": "1", "APP_READER_PART": "role:MRS. C"], swipes: 0)
        front("studio-before", ["APP_READER_STUDIO": "1", "APP_READER_PART": "role:MRS. C", "APP_OLD_TURN": "1"], swipes: 0)
    }
    /// The studio on a phone held sideways, its hairline below the title.
    func testSidewaysStudio() {
        for look in ["light", "dark"] {
            XCUIDevice.shared.orientation = .landscapeLeft
            let app = launch(["APP_READER": "gut-53388", "APP_READER_STUDIO": "1", "APP_READER_PART": "role:NORA", "APP_SCRATCH": "1",
                              "APP_STUDIO_STUB": "1", "APP_DOOR_SECONDS": "900", "APP_APPEARANCE": look])
            XCTAssertTrue(app.buttons["Close"].firstMatch.waitForExistence(timeout: 60), "the reader")
            note(app, "sideways-studio-\(look)")
            app.terminate()
        }
        XCUIDevice.shared.orientation = .portrait
    }

    /// An iPad on its side: simctl cannot turn one, so the review's sideways pictures come from here.
    func testSidewaysScreens() {
        let play = ["APP_READER": "gut-53388"], nora = ["APP_READER": "gut-53388", "APP_READER_PART": "role:NORA"]
        let studio = nora.merging(["APP_READER_STUDIO": "1"]) { $1 }
        let sound = ["APP_READER": "gut-67583", "APP_READER_PART": "sound", "APP_READER_STUDIO": "1", "APP_SOUND_DEMO": "1"]
        let screens: [(String, [String: String])] = [
            ("reader", play.merging(["APP_READER_PAGE": "6"]) { $1 }), ("reader-part", nora), ("studio", studio),
            ("studio-take", studio.merging(["APP_STUDIO_PHASE": "listening"]) { $1 }),
            ("studio-takes", studio.merging(["APP_STUDIO_PHASE": "takes"]) { $1 }),
            ("sound", sound), ("sound-board", sound.merging(["APP_SOUND_BOARD": "1"]) { $1 })
        ]
        for look in ["light", "dark"] {
            for (name, doors) in screens {
                XCUIDevice.shared.orientation = .landscapeLeft
                let env = ["APP_SCRATCH": "1", "APP_STUDIO_STUB": "1", "APP_DOOR_SECONDS": "900", "APP_APPEARANCE": look]
                let app = launch(env.merging(doors) { $1 })
                XCTAssertTrue(app.buttons["Close"].firstMatch.waitForExistence(timeout: 60), name)
                sleep(5)
                let size = app.windows.firstMatch.frame.size
                XCTAssertGreaterThan(size.width, size.height, "\(name) is sideways")
                let kept = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
                kept.name = "ipad-\(name)-\(look)"
                kept.lifetime = .keepAlways
                add(kept)
                app.terminate()
            }
        }
        XCUIDevice.shared.orientation = .portrait
    }

    /// An open Duo upright on the script's first page, then turned. The studio goes first: a fresh simulator has no saved place.
    private func duo(_ name: String, _ doors: [String: String]) {
        open()
        XCUIDevice.shared.orientation = .landscapeLeft
        sleep(3)
        let env = ["APP_READER": "gut-53388", "APP_SCRATCH": "1", "APP_STUDIO_STUB": "1", "APP_DOOR_SECONDS": "900"]
        let app = launch(env.merging(doors) { $1 })
        XCTAssertTrue(app.buttons["Close"].firstMatch.waitForExistence(timeout: 60), "the reader")
        sleep(4)
        note(app, "duo-\(name)-0-opened")
        for (n, side) in [UIDeviceOrientation.portrait, .landscapeLeft].enumerated() {
            XCUIDevice.shared.orientation = side
            note(app, "duo-\(name)-\(n + 1)-turned")
        }
        app.terminate()
    }

    func testDuoFirstPage() {
        let studio = ["APP_READER_STUDIO": "1", "APP_READER_PART": "role:MRS. C"]
        duo("studio-before", studio.merging(["APP_OLD_TURN": "1"]) { $1 })
        duo("studio-fixed", studio)
        duo("reader-before", ["APP_READER_PAGE": "1", "APP_OLD_TURN": "1"])
        duo("reader-fixed", ["APP_READER_PAGE": "1"])
    }

    /// Left alone on the fourth page of a long speech, sideways, then swiped: does the page stay?
    func testLongSpeech() {
        XCUIDevice.shared.orientation = .landscapeLeft
        for (name, doors) in [("still", ["APP_READER_PAGE": "8"]), ("swiped", ["APP_READER_PAGE": "6"])] {
            let env = ["APP_READER": "gut-53388", "APP_READER_PART": "role:NORA", "APP_SCRATCH": "1", "APP_DOOR_SECONDS": "900"]
            let app = launch(env.merging(doors) { $1 })
            XCTAssertTrue(app.buttons["Close"].firstMatch.waitForExistence(timeout: 60), "the reader")
            sleep(4)
            for n in 1...6 {
                if name == "swiped" { app.swipeLeft() } else { sleep(4) }
                note(app, "speech-\(name)-\(n)")
            }
            app.terminate()
        }
        XCUIDevice.shared.orientation = .portrait
    }
}
