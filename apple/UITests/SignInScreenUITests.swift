import XCTest

/// The signed-out Account page (iOS-DESIGN §3.6d), drawn with APP_ACCOUNT_DRAW so the stored session is never
/// touched: Apple's button first, Google's under it at the same width and height, the pair centered on the page and a
/// phone wide at most, and Apple's "could not connect" line under them. Owner 2026-12-21: "the login page that has the
/// login with apple or login with google looks quite malformed because the buttons are small within a large box."
/// Each state holds for a few seconds so a whole-display capture (tools/signin_frames.py) sees it: XCUITest's own
/// screenshot is blank on an open Duo. Never resets the person's lists.
final class SignInScreenUITests: DeviceTestCase {
    private func attach(_ app: XCUIApplication, _ name: String) {
        let a = XCTAttachment(screenshot: app.screenshot()); a.name = name; a.lifetime = .keepAlways; add(a)
    }

    private func openAccount(_ app: XCUIApplication) {
        XCTAssertTrue(app.buttons["Listening"].waitForExistence(timeout: 30), "Library loaded")
        let account = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Account'")).firstMatch
        XCTAssertTrue(reveal(account, in: app), "Account row reachable")
        account.tap()
    }

    private func checkPair(_ app: XCUIApplication, _ state: String) {
        let apple = app.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'Sign in with Apple'")).firstMatch
        XCTAssertTrue(apple.waitForExistence(timeout: 10), "\(state): Sign in with Apple")
        let google = app.buttons["Sign in with Google"]
        let a = apple.frame
        let window = app.windows.firstMatch.frame
        print("SIGNIN-LAYOUT \(state) window \(window) apple \(a) google \(google.exists ? "\(google.frame)" : "absent")")
        XCTAssertGreaterThanOrEqual(a.height, 49, "\(state): Apple's button is a primary action's height")
        XCTAssertLessThanOrEqual(a.width, 376, "\(state): a phone's measure at most")
        XCTAssertGreaterThanOrEqual(a.width, min(300, window.width - 80), "\(state): the button fills the column")
        if google.exists {
            let g = google.frame
            XCTAssertLessThan(a.maxY, g.minY, "\(state): Apple first")
            XCTAssertEqual(a.width, g.width, accuracy: 1, "\(state): the same width")
            XCTAssertEqual(a.height, g.height, accuracy: 1, "\(state): the same height")
            XCTAssertEqual(a.midX, g.midX, accuracy: 1, "\(state): one column")
        }
    }

    func testSignedOutAndError() throws {
        let base = ["APP_START_TAB": "library", "APP_RESET_USER_STATE": "0", "APP_DOOR_SECONDS": "600",
                    "APP_LIBRARY_SIDE": "listening"]
        var app = launch(base.merging(["APP_ACCOUNT_DRAW": "signedOut"]) { $1 })
        openAccount(app)
        checkPair(app, "signedOut")
        XCTAssertTrue(app.staticTexts["What this device has played is kept and added to your account."].exists, "the merge line")
        attach(app, "signin-signedOut")
        print("SIGNIN-STATE signedOut")
        sleep(8)
        app.terminate()

        app = launch(base.merging(["APP_ACCOUNT_DRAW": "error"]) { $1 })
        openAccount(app)
        checkPair(app, "error")
        let error = app.staticTexts["Apple could not connect. Try again."]
        XCTAssertTrue(error.waitForExistence(timeout: 5), "the error line")
        let apple = app.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'Sign in with Apple'")).firstMatch
        XCTAssertTrue(apple.isEnabled && apple.isHittable, "the buttons stay pressable above the line")
        XCTAssertLessThan(apple.frame.maxY, error.frame.minY, "the line under the buttons")
        let retry = app.buttons["Try Again"]
        XCTAssertTrue(retry.exists && retry.isHittable, "Try Again")
        XCTAssertLessThan(error.frame.maxY, retry.frame.minY, "Try Again under the line")
        print("SIGNIN-LAYOUT retry \(retry.frame)")
        attach(app, "signin-error")
        print("SIGNIN-STATE error")
        sleep(8)
        app.terminate()
    }
}
