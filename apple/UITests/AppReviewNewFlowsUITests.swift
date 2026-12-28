import XCTest

/// App Review screen recordings for the 1.3 flows (Guideline 2.1): joining a reading, a class with seat cards,
/// and a finished ear drama. Not part of the suite: run one at a time with tools/review_tour.py, which records the
/// device while the test drives it. Each prints TOUR-MARK lines; the recording is cut at "launch" and "end".
final class AppReviewNewFlowsUITests: DeviceTestCase {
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

    /// Recording 1: a second person joins the reading under Join With a Code, with no account.
    // NOT SEEN RED YET: the break below has not been run; it needs a tour build on a bench iPhone.
    // MEASURES (feature): a second person joins a reading by typing its code under Join With a Code
    // IF RED (2): fix before merging; readers could not join
    // SEEN RED: apple/Shared/JoinSheet.swift: `Button { go() } label: {` -> `Button { } label: {`
    // RUN: python3 tools/review_tour.py run <tour-build>/Products --test testJoinReading --env APPREVIEW_ROOM=<code from `review_tour.py host`>
    func testJoinReading() throws {
        let code = environment["APPREVIEW_ROOM"] ?? ""
        if code.isEmpty { throw XCTSkip("APPREVIEW_ROOM: the code `review_tour.py host` prints") }
        let app = coldLaunch()
        mark("record")
        openTab(app, "Record")
        let open = app.buttons["join-open"].firstMatch
        try require(open, app, "Join With a Code")
        open.tap()
        let field = app.textFields["join-field"]
        try require(field, app, "the code field")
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
        app.buttons["Reading"].firstMatch.tap()
        pause(2)
        let leave = app.buttons["Leave the Reading"].firstMatch
        if leave.waitForExistence(timeout: 5) { leave.tap() }
        pause(3)
        mark("end")
    }

    /// Make a Class is on the screen as Record opens, with every play under it and no scrolling, and it answers.
    /// Nothing is made: the sheet it opens is cancelled.
    // MEASURES (feature): a teacher or a reviewer can make a class as Record opens, without scrolling past the plays
    // IF RED (2): fix before merging; Make a Class would be out of reach again
    // SEEN RED: apple/Shared/RecordScreen.swift: `.accessibilityIdentifier("make-class")` -> ``
    // RUN: python3 tools/review_tour.py run <tour-build>/Products --test testMakeClassAtTop (a bench iPhone)
    func testMakeClassAtTop() throws {
        let app = coldLaunch()
        openTab(app, "Record")
        let make = app.buttons["make-class"].firstMatch
        try require(make, app, "Make a Class", wait: 30)
        XCTAssertTrue(make.isHittable, "Make a Class cannot be tapped as Record opens")
        shot(app, "record-top")
        make.tap()
        // Signed out the account sheet; signed in the class's name.
        XCTAssertTrue(any(app, "class-account").waitForExistence(timeout: 8) || app.textFields["Name"].exists,
                      "Make a Class opened nothing")
        shot(app, "make-a-class")
        app.buttons["Cancel"].firstMatch.tap()
    }

    /// Recording 2: a teacher makes a class, adds two names, prints the seat cards; a student takes a seat with the
    /// class code and PIN under Join With a Code. Signed out, Make a Class asks for the account: the owner confirms
    /// Apple's sheet with Face ID, or the test is skipped. The class it makes is deleted at the end.
    // NOT SEEN RED YET: the break below has not been run; it needs a tour build on a bench iPhone.
    // MEASURES (feature): a teacher makes a class, adds names, gets Ada's seat card with a PIN, and is shown the class code
    // IF RED (2): fix before merging; a class could not hand out its seats
    // SEEN RED: apple/Shared/ReadViews.swift: `cardsPage = SeatCardsPage(className: r.class.name, code: r.class.code, cards: r.cards)` -> `cardsPage = nil`
    // RUN: python3 tools/review_tour.py run <tour-build>/Products --test testClassSeatCards (the owner confirms Apple's sign-in sheet)
    func testClassSeatCards() throws {
        let app = coldLaunch()
        mark("record")
        openTab(app, "Record")
        let make = app.buttons["make-class"].firstMatch
        try require(make, app, "Make a Class")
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

        // The student's side: the class code under Join With a Code, then the card's PIN. No account is asked.
        mark("student")
        openTab(app, "Record")
        let back = app.navigationBars.firstMatch.buttons.element(boundBy: 0)
        let open = app.buttons["join-open"].firstMatch
        for _ in 0..<2 where !open.exists && back.exists { back.tap(); pause(1) }
        try require(open, app, "Join With a Code")
        open.tap()
        let field = app.textFields["join-field"]
        try require(field, app, "the code field")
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
    // NOT SEEN RED YET: the break below has not been run; it needs a tour build on a bench iPhone.
    // MEASURES (feature): once both parts of a typed script are recorded, the finished block and its Play button appear
    // IF RED (2): fix before merging; a finished recording could not be played
    // SEEN RED: apple/Shared/PlaysScreens.swift: `RecordedBlock(production: production, script: script, sources: sources, lacking: lacking)` -> `EmptyView()`
    // RUN: python3 tools/review_tour.py run <tour-build>/Products --test testFinishedRecording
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
