import XCTest

/// Frames of what was built after the 1.2.48 device pass (Re-pass 2026-12-20): Home kept on disk, the radio's Download ask,
/// Search with words, the reader's toolbar, Library's On this device. Muted, scratch scripts, and nothing is downloaded:
/// the ask is opened and left with Cancel.
final class RepassUITests: DeviceTestCase {
    private func snap(_ app: XCUIApplication, _ name: String) {
        shot(app, name)
        let w = XCTAttachment(screenshot: app.screenshot())
        w.name = "app-\(name)"
        w.lifetime = .keepAlways
        add(w)
        let a = XCTAttachment(string: app.debugDescription)
        a.name = "ui-\(name)"
        a.lifetime = .keepAlways
        add(a)
    }

    func testHomeColdAndOffline() throws {
        let app = launch(["APP_START_TAB": "home", "APP_SCRATCH": "1"])
        XCTAssertTrue(app.tabBars.buttons["Home"].waitForExistence(timeout: 40) || app.buttons["Home"].waitForExistence(timeout: 5))
        snap(app, "home-1-cold-1s")
        sleep(6)
        snap(app, "home-2-cold-7s")
        app.terminate()
        let off = launch(["APP_START_TAB": "home", "APP_SCRATCH": "1", "APP_FORCE_OFFLINE": "1"])
        XCTAssertTrue(off.tabBars.buttons["Home"].waitForExistence(timeout: 40) || off.buttons["Home"].waitForExistence(timeout: 5))
        sleep(2)
        snap(off, "home-3-offline-2s")
        sleep(5)
        snap(off, "home-4-offline-7s")
    }

    func testStationsDownloadAsk() throws {
        let app = launch(["APP_START_TAB": "stations", "APP_SCRATCH": "1"])
        sleep(8)
        snap(app, "stations-1")
        let menu = app.buttons["radio-download"].firstMatch
        guard menu.waitForExistence(timeout: 30) else {
            stage("no Download on Stations: nothing on the clock tonight is a clean episode (absent by design)")
            return
        }
        menu.tap(); sleep(1)
        snap(app, "stations-2-menu")
        let first = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Tonight'")).firstMatch
        let item = first.exists ? first : app.menuItems.firstMatch
        guard item.waitForExistence(timeout: 5) else { XCTFail("a menu item"); return }
        item.tap(); sleep(2)
        snap(app, "stations-3-ask")
        let title = text(app, matching: "Download [0-9]+ episodes?\\?|Download 1 episode\\?")
        XCTAssertTrue(title.exists, "the ask names the count")
        XCTAssertTrue(text(app, matching: "Wi-Fi only").exists, "the ask says Wi-Fi only")
        let cancel = app.buttons["Cancel"].firstMatch
        if cancel.exists { cancel.tap() } else { app.tap() }
        sleep(1)
        snap(app, "stations-4-after-cancel")
    }

    /// The Search tab as it opens. The typed-words step waits for the Series and Single recordings wording (the field is
    /// a system search bar this build draws only on a pull, so no field is asserted).
    func testSearchOpens() throws {
        let app = launch(["APP_START_TAB": "search", "APP_SCRATCH": "1"])
        sleep(6)
        snap(app, "search-0-open")
        for word in ["Series", "Single recordings", "single recordings", "Shows"] { stage("\(word): \(text(app, matching: word).exists)") }
    }

    func testReaderToolbar() throws {
        let app = launch(["APP_READER": "gut-53388", "APP_SCRATCH": "1", "APP_DOOR_SECONDS": "900"])
        sleep(25)
        snap(app, "reader-1-toolbar")
        let more = app.descendants(matching: .any).matching(identifier: "reader-more").firstMatch
        if more.waitForExistence(timeout: 10) { more.tap(); sleep(1); snap(app, "reader-2-more") }
        else { XCTFail("the reader's More menu") }
    }

    func testLibraryOnThisDevice() throws {
        let app = launch(["APP_START_TAB": "library", "APP_SCRATCH": "1"])
        sleep(6)
        snap(app, "library-1")
        let making = app.buttons["Making"].firstMatch
        if making.exists { making.tap(); sleep(2) }
        snap(app, "library-1b-making")
        let row = app.cells.containing(NSPredicate(format: "label CONTAINS 'On this device'")).firstMatch
        var n = 0
        while !row.exists && n < 8 { app.scrollUp(); n += 1 }
        snap(app, "library-2-found")
        if row.exists { row.tap(); sleep(3); snap(app, "library-3-on-this-device") }
        else { stage("On this device is absent (an empty section is absent by design)") }
    }
}
