import XCTest

/// App Review screen recordings for the 1.3 flows (Guideline 2.1): joining a reading, a class with seat cards,
/// and a finished ear drama. Not part of the suite: run one at a time with tools/review_tour.py, which records the
/// device while the test drives it. Each prints TOUR-MARK lines; the recording is cut at "launch" and "end".
final class AppReviewNewFlowsUITests: DeviceTestCase {
    /// A short public-domain play that fits a phone (MakeFlowUITests uses the same one).
    private let play = "gut-53388"
    private var environment: [String: String] { ProcessInfo.processInfo.environment }

    private func mark(_ s: String) { print("TOUR-MARK \(Date().timeIntervalSince1970) \(s)") }
    private func pause(_ s: Double = 2) { usleep(UInt32(s * 1_000_000)) }

    private func dump(_ app: XCUIApplication, _ name: String) {
        let a = XCTAttachment(string: app.debugDescription)
        a.name = "tree-\(name)"
        a.lifetime = .keepAlways
        add(a)
    }

    private func any(_ app: XCUIApplication, _ id: String) -> XCUIElement {
        app.descendants(matching: .any).matching(identifier: id).firstMatch
    }

    /// A step the recording cannot do without: the tree is kept and the test stops there.
    private func require(_ e: XCUIElement, _ app: XCUIApplication, _ what: String, wait: Double = 30) throws {
        if e.waitForExistence(timeout: wait) { return }
        dump(app, "missing")
        shot(app, "missing")
        mark("missing \(what)")
        XCTFail("missing: \(what)")
        throw NSError(domain: "tour", code: 1)
    }

    /// The cold launch a reviewer sees first. `extra` holds only doors that leave the screen as a person finds it.
    private func coldLaunch(_ extra: [String: String] = [:]) -> XCUIApplication {
        let app = XCUIApplication()
        app.terminate()
        pause(2)
        app.launchEnvironment = ["APP_MUTE": "1", "APP_SKIP_ONBOARD": "1", "APP_UITEST_SESSION": "1",
                                 "APP_DOOR_SECONDS": "900"].merging(extra) { $1 }
        mark("launch")
        app.launch()
        pause(4)
        return app
    }

    /// The first six-character room code on screen ("ABC DEF").
    private func roomCode(_ app: XCUIApplication) -> String? {
        let rx = "[0-9A-HJKMNP-TV-Z]{3} [0-9A-HJKMNP-TV-Z]{3}"
        let e = app.descendants(matching: .any).matching(NSPredicate(format: "label MATCHES %@", rx)).firstMatch
        return e.waitForExistence(timeout: 5) ? e.label : nil
    }

    /// The other half of the join recording, run on a second device and not recorded: opens a reading, prints its
    /// code, turns a line every few seconds, and ends the reading.
    func testHostReading() throws {
        let app = coldLaunch(["APP_START_PLAY": play])
        let start = app.buttons["Read Together"].firstMatch
        try require(start, app, "Read Together", wait: 60)
        start.tap()
        // A leader alone is shown the code once (PLAYS-DESIGN 12.1); otherwise it is on the room's people button.
        var code = roomCode(app)
        if code == nil {
            try require(any(app, "room-people"), app, "the room")
            any(app, "room-people").tap()
            code = roomCode(app)
        }
        dump(app, "host-code")
        let found = try XCTUnwrap(code, "the room code")
        print("TOUR-ROOM \(found.replacingOccurrences(of: " ", with: ""))")
        let done = app.buttons["Done"].firstMatch
        if done.waitForExistence(timeout: 3) { done.tap() }
        let people = any(app, "room-people")
        try require(people, app, "the room bar")
        let joined = XCTNSPredicateExpectation(predicate: NSPredicate(format: "label BEGINSWITH '2 '"), object: people)
        XCTAssertEqual(XCTWaiter().wait(for: [joined], timeout: 420), .completed, "the second reader joined")
        for _ in 0..<6 {
            pause(5)
            let next = app.buttons["Next"].firstMatch
            if next.exists { next.tap() }
        }
        pause(12)
        any(app, "reading-menu").tap()
        let end = app.buttons["End the Reading"].firstMatch
        if end.waitForExistence(timeout: 5) { end.tap() }
        pause(1.5)
        let confirm = app.buttons.matching(identifier: "End the Reading").allElementsBoundByIndex.last { $0.isHittable }
        confirm?.tap()
        pause(3)
    }

    /// Recording 1: a second person joins the reading from the Join field, with no account.
    func testJoinReading() throws {
        let code = environment["APPREVIEW_ROOM"] ?? ""
        if code.isEmpty { throw XCTSkip("TEST_RUNNER_APPREVIEW_ROOM: the code testHostReading prints") }
        let app = coldLaunch()
        mark("record")
        openTab(app, "Record")
        let field = app.textFields["join-field"]
        try require(field, app, "the Join field")
        pause(2)
        mark("type-code")
        field.tap()
        field.typeText(code)
        pause(1.5)
        any(app, "join-go").tap()
        let name = app.textFields["read-name"]
        if name.waitForExistence(timeout: 20) {
            mark("name")
            if (name.value as? String ?? "").isEmpty || name.value as? String == "Your name" {
                name.tap()
                name.typeText("Demo Reader")
            }
            pause(1.5)
            any(app, "read-join").tap()
        }
        try require(any(app, "room-bar"), app, "the reading")
        mark("reading")
        pause(30)
        mark("menu")
        any(app, "reading-menu").tap()
        pause(2)
        let leave = app.buttons["Leave the Reading"].firstMatch
        if leave.waitForExistence(timeout: 5) { leave.tap() }
        pause(3)
        mark("end")
    }

    /// Recording 2: a teacher makes a class, adds two names, prints the seat cards; a student takes a seat with the
    /// class code and PIN at the Join field. Signed out, Make a Class asks for the account: the owner confirms
    /// Apple's sheet with Face ID, or the test is skipped. The class it makes is deleted at the end.
    func testClassSeatCards() throws {
        let app = coldLaunch()
        mark("record")
        openTab(app, "Record")
        let make = any(app, "make-class")
        try require(app.textFields["join-field"], app, "Record")
        if !reveal(make, in: app) { throw XCTSkip("Make a Class is not on screen") }
        pause()
        make.tap()
        if any(app, "class-account").waitForExistence(timeout: 4) {
            mark("sign-in")
            pause()
            app.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'Sign in with Apple'")).firstMatch.tap()
            let signedIn = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"),
                                                     object: any(app, "class-account"))
            let ok = XCTWaiter().wait(for: [signedIn], timeout: 150) == .completed
            if !ok { throw XCTSkip("OWNER STEP: nobody confirmed Sign in with Apple on the device") }
            mark("signed-in")
            pause()
            _ = reveal(make, in: app)
            make.tap()
        }
        let name = app.textFields["Name"]
        try require(name, app, "the class name")
        mark("make")
        name.tap()
        name.typeText("Review Class")
        pause()
        app.buttons["Make"].firstMatch.tap()
        let paste = app.textFields["Paste names, one a line"].exists
            ? app.textFields["Paste names, one a line"] : app.textViews["Paste names, one a line"]
        _ = any(app, "class-way-in").waitForExistence(timeout: 30)
        if !reveal(paste, in: app) { throw XCTSkip("the names field") }
        mark("names")
        paste.tap()
        paste.typeText("Ada\nGrace")
        pause()
        let add = app.buttons["Add Names"].firstMatch
        _ = reveal(add, in: app)
        add.tap()
        pause(4)

        mark("cards")
        let print_ = any(app, "class-print-cards")
        try require(print_, app, "Print Seat Cards")
        _ = reveal(print_, in: app)
        print_.tap()
        let done = any(app, "cards-done")
        try require(done, app, "the seat cards")
        pause(5)
        dump(app, "cards")
        let card = app.descendants(matching: .any)
            .matching(NSPredicate(format: "label CONTAINS 'PIN ' AND label CONTAINS 'Ada'")).firstMatch
        try require(card, app, "Ada's card")
        let pin = String(card.label.components(separatedBy: "PIN ").last?.filter(\.isNumber) ?? "")
        done.tap()
        pause()

        mark("code")
        let show = any(app, "class-show-code")
        for _ in 0..<6 where !show.isHittable { app.scrollDown() }
        try require(show, app, "Show Code")
        show.tap()
        pause(4)
        let rx = "[0-9A-HJKMNP-TV-Z]{4} [0-9A-HJKMNP-TV-Z]{4}"
        let shown = app.descendants(matching: .any).matching(NSPredicate(format: "label MATCHES %@", rx)).firstMatch
        dump(app, "class-code")
        try require(shown, app, "the class code")
        let classCode = shown.label.replacingOccurrences(of: " ", with: "")
        let close = app.buttons["Done"].firstMatch
        if close.exists { close.tap() } else { app.swipeDown(velocity: .fast) }
        pause()

        // The student's side: the class code at the Join field, then the card's PIN. No account is asked.
        mark("student")
        openTab(app, "Record")
        let back = app.navigationBars.firstMatch.buttons.element(boundBy: 0)
        let field = app.textFields["join-field"]
        for _ in 0..<2 where !field.exists && back.exists { back.tap(); pause(1) }
        for _ in 0..<6 where !field.isHittable { app.scrollDown() }
        try require(field, app, "the Join field")
        field.tap()
        field.typeText(classCode)
        any(app, "join-go").tap()
        let entry = app.textFields["seat-pin"]
        if entry.waitForExistence(timeout: 20) {
            mark("pin")
            entry.typeText(pin)
            pause()
            any(app, "seat-pin-join").tap()
            pause(6)
        }
        dump(app, "seated")
        shot(app, "seated")

        // Leave nothing behind: the class this test made is deleted from its own page.
        mark("delete-class")
        openTab(app, "Record")
        for _ in 0..<3 where !make.exists && back.exists { back.tap(); pause(1) }
        let row = app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'Review Class'")).firstMatch
        if !reveal(row, in: app) { throw XCTSkip("OWNER STEP: delete the class named Review Class") }
        row.tap()
        let delete = app.buttons.matching(NSPredicate(format: "label BEGINSWITH[c] 'Delete Class'")).firstMatch
        for _ in 0..<8 where !delete.isHittable { app.scrollUp() }
        try require(delete, app, "Delete class")
        delete.tap()
        pause()
        let confirm = app.buttons.matching(NSPredicate(format: "label BEGINSWITH[c] 'Delete'")).allElementsBoundByIndex
            .last { $0.isHittable }
        confirm?.tap()
        pause(4)
        mark("end")
    }

    /// Recording 3: a four-line script typed in, recorded by two parts, then Recorded with Play, Share and Save a
    /// Copy. APP_SCRATCH keeps the script and its takes apart from the device's own; they go at the next launch.
    /// Share and Save a Copy are shown and not pressed (the share sheet names the owner's contacts).
    func testFinishedRecording() throws {
        let app = coldLaunch(["APP_SCRATCH": "1"])
        mark("record")
        openTab(app, "Record")
        let add = any(app, "add-script")
        try require(add, app, "Add a Script")
        _ = reveal(add, in: app)
        pause()
        add.tap()
        let title = app.textFields["own-title"]
        try require(title, app, "the title")
        mark("script")
        title.tap()
        title.typeText("Two Doors")
        let text = app.textViews["own-text"]
        text.tap()
        text.typeText("ANNA: Who is there?\nBEN: Only me.\nANNA: Come in, then.\nBEN: Thank you.")
        pause()
        let next = any(app, "own-next")
        _ = wait(next, "isEnabled == true", timeout: 15, "Next")
        next.tap()
        let done = any(app, "own-done")
        try require(done, app, "the parts page")
        pause()
        done.tap()
        let record = app.buttons["Record This"].firstMatch
        try require(record, app, "Record This")
        pause()
        record.tap()
        for who in 1...2 {
            let take = app.buttons["Take Part"].firstMatch
            try require(take, app, "Take Part \(who)", wait: 40)
            mark("part-\(who)")
            pause()
            take.tap()
            let name = app.textFields["Your name"]
            if name.waitForExistence(timeout: 5) {
                name.typeText("Reader")
                app.alerts.buttons["Take Part"].firstMatch.tap()
            }
            pause(3)
            let start = app.buttons["Start Recording"].firstMatch
            if start.waitForExistence(timeout: 30) {
                pause()
                start.tap()
                allowMicrophone()
                let go = app.buttons["Start Recording"].firstMatch
                if go.waitForExistence(timeout: 10) {
                    _ = wait(go, "isEnabled == true", timeout: 15, "the microphone check")
                    pause()
                    go.tap()
                }
                pause()
            }
            recordTwoLines(app)
            let finish = control(app, ["Done"])
            if finish.waitForExistence(timeout: 5) { finish.tap(); pause() }
            let close = app.buttons["Close"].firstMatch
            if close.exists { close.tap(); pause() }
        }
        let playIt = any(app, "recorded-play")
        try require(playIt, app, "Recorded leads with Play")
        mark("recorded")
        pause(4)
        playIt.tap()
        pause(9)
        dump(app, "recorded")
        shot(app, "recorded")
        mark("end")
    }

    private func control(_ app: XCUIApplication, _ labels: [String]) -> XCUIElement {
        app.buttons.matching(NSPredicate(format: "identifier != 'mic' AND label IN %@", labels)).firstMatch
    }

    private func recordTwoLines(_ app: XCUIApplication) {
        for n in 1...2 {
            let record = control(app, ["Record"])
            guard record.waitForExistence(timeout: 20) else { XCTFail("the record control, line \(n)"); return }
            record.tap()
            pause(3)
            let stop = control(app, ["Stop", "Cancel"])
            if stop.exists, !control(app, ["Keep"]).exists { stop.tap() }
            pause(2)
            let keep = control(app, ["Keep"])
            if keep.waitForExistence(timeout: 5) {
                keep.tap()
                pause()
            } else if n == 1 {
                let next = app.buttons["Next Line"].firstMatch
                if next.exists { next.tap(); pause(1) }
            }
        }
    }

    private func allowMicrophone() {
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let alert = springboard.alerts.firstMatch
        guard alert.waitForExistence(timeout: 4) else { return }
        pause()
        for label in ["Allow", "OK"] where alert.buttons[label].exists {
            alert.buttons[label].tap()
            return
        }
    }
}
