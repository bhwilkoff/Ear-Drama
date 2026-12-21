import XCTest

/// Sign in with Apple, attempted up to four times from Library > Account, with APP_SIGNIN_DIAG on: the app writes
/// Apple's error code, the token's claims, the scene phase and the Worker's answer to Caches/signindiag.log, and this
/// test records what the screen and the system sheet did at each attempt. The Apple ID step itself (Face ID, password)
/// is the owner's: the test never enters one. It waits for the owner's finger, then cancels the sheet if none comes.
/// Not part of the suite: run by hand with tools/signin_probe.py.
final class SignInAttemptsUITests: DeviceTestCase {
    private func mark(_ s: String) { print("SIGNIN-MARK \(String(format: "%.1f", Date().timeIntervalSince(started))) \(s)") }
    private func pause(_ s: Double = 1) { usleep(UInt32(s * 1_000_000)) }

    private func signInButton(_ app: XCUIApplication) -> XCUIElement {
        app.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'Sign in with Apple'")).firstMatch
    }

    private func attach(_ app: XCUIApplication, _ name: String) {
        let a = XCTAttachment(screenshot: app.screenshot()); a.name = name; a.lifetime = .keepAlways; add(a)
    }

    /// Four sign-in cycles: sign in (one tap, the owner's finger), then sign out keeping lists, four times. Each
    /// cycle's first tap either signs in or does not; a failure is retried up to twice inside the cycle. The
    /// RESULT line is first-tap successes out of four, the number that matters to someone signing in.
    func testFourCycles() throws { try cycles([:]) }

    /// The same four cycles through an ASAuthorizationController the view holds (APP_SIGNIN_PATH=controller, DEBUG).
    func testFourCyclesController() throws { try cycles(["APP_SIGNIN_PATH": "controller"]) }

    private func cycles(_ extra: [String: String]) throws {
        let app = launch(["APP_START_TAB": "library", "APP_SIGNIN_DIAG": "1", "APP_RESET_USER_STATE": "0", "APP_DOOR_SECONDS": "900"]
            .merging(extra) { _, new in new })
        XCTAssertTrue(app.buttons["Listening"].waitForExistence(timeout: 30), "Library loaded")
        for _ in 0..<4 { app.scrollUp(); pause(0.6) }
        let account = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Account'")).firstMatch
        let cell = app.cells.matching(NSPredicate(format: "label BEGINSWITH 'Account'")).firstMatch
        if account.waitForExistence(timeout: 5), account.isHittable { account.tap() } else { cell.tap() }
        pause(3)
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        var firstTap = 0
        for cycle in 1...4 {
            if app.buttons["Sign Out"].waitForExistence(timeout: 3) {
                app.buttons["Sign Out"].tap()
                let keep = app.buttons["Keep on This Device"]
                XCTAssertTrue(keep.waitForExistence(timeout: 4), "sign-out choice")
                keep.tap(); pause(3)
                mark("cycle \(cycle): signed out")
            }
            for tapN in 1...3 {
                let button = signInButton(app)
                guard button.waitForExistence(timeout: 8), button.isHittable else { mark("cycle \(cycle) tap \(tapN): no button"); break }
                mark("cycle \(cycle) tap \(tapN): tap")
                let t0 = Date()
                button.tap()
                var done = false
                for _ in 0..<30 {
                    sleep(2)
                    if app.buttons["Sign Out"].exists { done = true; break }
                    let failed = NSPredicate(format: "label CONTAINS[c] 'Could Not Connect' OR label CONTAINS[c] 'Not Completed'")
                    if springboard.staticTexts.matching(failed).firstMatch.exists || app.staticTexts.matching(failed).firstMatch.exists {
                        mark("cycle \(cycle) tap \(tapN): Apple's sheet shows an error after \(String(format: "%.1f", Date().timeIntervalSince(t0)))s")
                        break
                    }
                }
                if done {
                    mark("cycle \(cycle) tap \(tapN): SIGNED IN after \(String(format: "%.1f", Date().timeIntervalSince(t0)))s")
                    if tapN == 1 { firstTap += 1 }
                    break
                }
                mark("cycle \(cycle) tap \(tapN): NOT signed in after \(String(format: "%.1f", Date().timeIntervalSince(t0)))s")
                // Dismiss Apple's alert and sheet wherever XCUITest can reach them; otherwise wait for the owner to.
                let dismiss = NSPredicate(format: "label IN {'OK','Cancel','Close'}")
                for _ in 0..<15 where !(signInButton(app).isHittable && app.state == .runningForeground && !app.buttons.matching(dismiss).firstMatch.exists) {
                    for q in [springboard.buttons, app.alerts.buttons, app.buttons] {
                        let b = q.matching(dismiss).firstMatch
                        if b.exists, b.isHittable { b.tap(); break }
                    }
                    pause(2)
                }
                pause(2)
            }
        }
        mark("RESULT \(firstTap) of 4 cycles signed in on the first tap")
        app.terminate()
    }

    func testFourAttempts() throws {
        let app = launch(["APP_START_TAB": "library", "APP_SIGNIN_DIAG": "1", "APP_RESET_USER_STATE": "0", "APP_DOOR_SECONDS": "600"])
        XCTAssertTrue(app.buttons["Listening"].waitForExistence(timeout: 30), "Library loaded")
        for _ in 0..<4 { app.scrollUp(); pause(0.6) }
        let account = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Account'")).firstMatch
        let cell = app.cells.matching(NSPredicate(format: "label BEGINSWITH 'Account'")).firstMatch
        if account.waitForExistence(timeout: 5), account.isHittable { account.tap() } else { cell.tap() }
        pause(3)

        // Signed in from an earlier run: sign out, keeping this device's lists, so there is a sign-in to attempt.
        if app.buttons["Sign Out"].waitForExistence(timeout: 3) {
            mark("signed in at start: signing out (Keep on This Device)")
            app.buttons["Sign Out"].tap()
            let keep = app.buttons["Keep on This Device"]
            XCTAssertTrue(keep.waitForExistence(timeout: 4), "sign-out choice")
            keep.tap(); pause(3)
        }

        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        var signedInAt: Int?
        for attempt in 1...4 {
            let button = signInButton(app)
            guard button.waitForExistence(timeout: 8), button.isHittable else {
                mark("attempt \(attempt): no hittable Sign in with Apple button")
                attach(app, "attempt\(attempt)-no-button")
                continue
            }
            // After a failure the page offers Try Again under the error line (iOS-DESIGN §3.6d): press that, as a person would.
            let retry = app.buttons["Try Again"]
            let t0 = Date()
            if retry.exists, retry.isHittable {
                mark("attempt \(attempt): Try Again (error on screen: \(app.staticTexts["Apple could not connect. Try again."].exists))")
                retry.tap()
            } else {
                mark("attempt \(attempt): tap")
                button.tap()
            }

            // The system sheet is another process; it shows as a springboard-hosted element or a sheet over the app.
            var sheetAfter: Double?
            for _ in 0..<40 {
                usleep(250_000)
                let hostedSheet = springboard.buttons.matching(NSPredicate(format: "label IN {'Continue with Passcode','Cancel','Continue','Use Password'}")).firstMatch
                if hostedSheet.exists || app.state != .runningForeground { sheetAfter = Date().timeIntervalSince(t0); break }
            }
            mark("attempt \(attempt): sheet \(sheetAfter.map { String(format: "appeared after %.1fs", $0) } ?? "NOT seen in 10s"), app state \(app.state.rawValue)")
            attach(app, "attempt\(attempt)-after-tap")

            // Wait for the owner's Face ID; signed in shows as the Sign Out row.
            var done = false
            for _ in 0..<30 {
                sleep(2)
                if app.buttons["Sign Out"].exists { done = true; break }
            }
            if done {
                signedInAt = attempt
                mark("attempt \(attempt): SIGNED IN after \(String(format: "%.1f", Date().timeIntervalSince(t0)))s")
                attach(app, "attempt\(attempt)-signed-in")
                break
            }
            mark("attempt \(attempt): not signed in after 60s; error on screen: \(app.staticTexts.matching(NSPredicate(format: "label CONTAINS 'Sign-in' OR label CONTAINS 'server'")).firstMatch.label)")
            attach(app, "attempt\(attempt)-not-signed-in")
            let cancel = springboard.buttons.matching(NSPredicate(format: "label IN {'Cancel','Close'}")).firstMatch
            if cancel.exists { cancel.tap() } else if app.state == .runningForeground { /* sheet already gone */ }
            pause(2)
        }
        mark(signedInAt.map { "RESULT signed in on attempt \($0)" } ?? "RESULT never signed in in 4 attempts")
        app.terminate()
    }
}
