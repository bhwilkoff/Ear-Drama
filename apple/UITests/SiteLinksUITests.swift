import XCTest

/// Credits, Privacy, and Take-down requests are links to the website (iOS-DESIGN
/// §4.10a). The first test asserts they exist and taps none; the second taps
/// Credits and follows it to Safari and back.
final class SiteLinksUITests: DeviceTestCase {
    /// The three pages sit behind the foot's About Ear Drama row (direction B).
    private func openAbout(_ app: XCUIApplication) {
        let about = app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", "About Ear Drama")).firstMatch
        var n = 0
        while !about.waitForExistence(timeout: n == 0 ? 25 : 1) && n < 6 { app.scrollUp(); n += 1 }
        XCTAssertTrue(about.exists, "About row in Library")
        about.tap()
    }

    func testLibraryCarriesTheThreePages() throws {
        let app = launch(["APP_START_TAB": "library", "APP_DOOR_SECONDS": "60"])
        openAbout(app)
        for name in ["Acknowledgments", "Privacy", "Take-down requests"] {
            let link = app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", name)).firstMatch
            var n = 0
            while !link.waitForExistence(timeout: n == 0 ? 25 : 1) && n < 6 { app.scrollUp(); n += 1 }
            XCTAssertTrue(link.exists, "\(name) link in Library")
        }
        shot(app, "01-library-links")
        XCTAssertEqual(app.state, .runningForeground)
    }

    /// SiteLinkRows uses a SwiftUI Link, which hands the address to the system:
    /// Safari comes forward and the app leaves the foreground.
    func testCreditsOpensTheSiteAndComesBack() throws {
        let app = launch(["APP_START_TAB": "library", "APP_DOOR_SECONDS": "120"])
        openAbout(app)
        let link = app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", "Acknowledgments")).firstMatch
        var n = 0
        while !link.waitForExistence(timeout: n == 0 ? 25 : 1) && n < 6 { app.scrollUp(); n += 1 }
        XCTAssertTrue(link.exists, "Acknowledgments link in Library")
        link.tap()

        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        XCTAssertTrue(safari.wait(for: .runningForeground, timeout: 15), "Safari came forward")
        // The app's state lags Safari's by a moment (seen 2026-10-28): wait, never read once.
        XCTAssertTrue(app.wait(for: .runningBackground, timeout: 10)
                      || app.state == .runningBackgroundSuspended, "the app left the foreground")
        // The frame is taken once the page drew its own heading, not while it loads.
        let heading = safari.webViews.staticTexts["Credits"]
        XCTAssertTrue(heading.waitForExistence(timeout: 20), "the Credits page loaded")
        shot(safari, "01-safari")

        app.activate()
        XCTAssertTrue(app.wait(for: .runningForeground, timeout: 15), "back in the app")
        XCTAssertTrue(link.waitForExistence(timeout: 10), "Library is back")
        shot(app, "02-library-again")
        safari.terminate()
    }
}
