import XCTest

/// The make-an-ear-drama flow pressed on a real device (December 2026 device pass): the stranger's first look at Record,
/// the director's studio with the real microphone, Join, and the interruptions. Every launch keeps its scripts and
/// productions in scratch (APP_SCRATCH) and is muted, so nothing of the owner's is read or changed.
final class MakeFlowUITests: DeviceTestCase {
    private let phone = "gut-53388"
    private let scenePlay = "gut-46058-1"

    private func start(_ env: [String: String]) -> XCUIApplication {
        XCUIDevice.shared.orientation = .portrait
        // Scratch never touches the person's own lists either: the tap tier's reset door stays shut here.
        return launch(["APP_SCRATCH": "1", "APP_DOOR_SECONDS": "900", "APP_RESET_USER_STATE": "0", "APP_NAV_DIAG": "1"].merging(env) { $1 })
    }

    private func any(_ app: XCUIApplication, _ id: String) -> XCUIElement {
        app.descendants(matching: .any).matching(identifier: id).firstMatch
    }

    private func label(_ app: XCUIApplication, _ rx: String) -> XCUIElement { text(app, matching: rx) }

    /// A frame and what is on it, as text, so a step can be read twice.
    private func snap(_ app: XCUIApplication, _ name: String) {
        shot(app, name)
        let tree = app.debugDescription
        let a = XCTAttachment(string: tree)
        a.name = "ui-\(name)"
        a.lifetime = .keepAlways
        add(a)
    }

    /// The system's microphone prompt, if one is up.
    private func allowMicrophone() {
        let sb = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let alert = sb.alerts.firstMatch
        guard alert.waitForExistence(timeout: 4) else { stage("no system alert"); return }
        stage("system alert: \(alert.label)")
        for b in ["Allow", "OK", "Allow While Using App"] {
            let button = alert.buttons.matching(NSPredicate(format: "label == %@", b)).firstMatch
            if button.exists { button.tap(); return }
        }
    }

    func testStranger() throws {
        let app = start(["APP_START_TAB": "record"])
        XCTAssertTrue(app.buttons["add-script"].waitForExistence(timeout: 40) || app.descendants(matching: .any)["add-script"].waitForExistence(timeout: 5), "Record's bar")
        sleep(4)
        snap(app, "stranger-1-record-5s")
        app.scrollUp(); sleep(1)
        snap(app, "stranger-2-record-scrolled")
        app.scrollUp(); sleep(1)
        snap(app, "stranger-3-record-scrolled-more")
    }

    func testDirector() throws {
        let app = start(["APP_START_PLAY": phone])
        let record = app.buttons["Record This"].firstMatch
        XCTAssertTrue(record.waitForExistence(timeout: 40), "the play's page and Record This")
        snap(app, "director-1-play-page")
        record.tap()

        let take = app.buttons["Take Part"].firstMatch
        XCTAssertTrue(take.waitForExistence(timeout: 60), "the cast sheet and Take Part")
        snap(app, "director-2-cast-sheet")
        XCTAssertFalse(app.buttons["Sign in with Apple"].exists, "the cast sheet's first screen is the parts, not a sign-in")
        XCTAssertTrue(take.isHittable, "Take Part is on the first screen")
        take.tap()
        let name = app.textFields["Your name"]
        if name.waitForExistence(timeout: 5) {
            name.tap(); name.typeText("Tester")
            snap(app, "director-3-take-alert")
            app.alerts.buttons["Take Part"].firstMatch.tap()
        }
        sleep(2)
        snap(app, "director-4-part-held")

        let begin = app.buttons["Start Recording"].firstMatch
        XCTAssertTrue(begin.waitForExistence(timeout: 30), "Start Recording in the studio")
        snap(app, "director-5-studio-gate")
        begin.tap()
        allowMicrophone()
        sleep(1)
        snap(app, "director-5b-after-start")
        if label(app, "needs the microphone to record").exists {
            stage("the microphone is refused: the refusal reads as PLAYS-DESIGN 4.7 rule 1")
            app.buttons["Open Settings"].firstMatch.tap()
            let settings = XCUIApplication(bundleIdentifier: "com.apple.Preferences")
            _ = settings.wait(for: .runningForeground, timeout: 15)
            sleep(2)
            shot(settings, "director-5c-settings")
            let toggle = settings.switches["Microphone"].firstMatch
            if toggle.waitForExistence(timeout: 8), (toggle.value as? String) == "0" {
                toggle.coordinate(withNormalizedOffset: CGVector(dx: 0.92, dy: 0.5)).tap(); sleep(1)
            }
            shot(settings, "director-5d-settings-allowed")
            app.activate()
            sleep(2)
            snap(app, "director-5e-back")
            app.buttons["Start Recording"].firstMatch.tap()
            allowMicrophone()
        }

        // The route decides the words: headphones on (an iPad often has a cabled or paired set) show "Headphones" and no
        // cue note; none show "No Headphones" and "Cues are shown, not played."
        let route = label(app, "Headphones")
        XCTAssertTrue(route.waitForExistence(timeout: 15), "the microphone check: the route as a fact")
        snap(app, "director-6-mic-check-0s")
        sleep(3)
        snap(app, "director-7-mic-check-3s")
        if label(app, "No Headphones").exists {
            XCTAssertTrue(label(app, "Cues are shown, not played").exists, "no headphones: cues shown, not played")
        } else {
            XCTAssertFalse(label(app, "Cues are shown, not played").exists, "headphones: the cue note is absent")
        }
        XCTAssertTrue(label(app, "(iPhone|iPad) Microphone").exists, "the input's name")
        XCTAssertFalse(label(app, "No sound from this microphone").exists, "a live microphone is not called dead")
        let startBtn = app.buttons["Start Recording"].firstMatch
        XCTAssertTrue(wait(startBtn, "isEnabled == true", timeout: 10, "Start Recording after the meter moved"))
        startBtn.tap()
        sleep(2)
        snap(app, "director-9-studio")
        recordLines(app, count: 2, tag: "director")
        snap(app, "director-10-after-two-lines")
        // Close the studio, Put Down the part, take it again.
        let close = app.buttons["Close"].firstMatch
        if close.exists { close.tap(); sleep(2) }
        snap(app, "director-11-closed")
        let putDown = app.buttons["Put Down"].firstMatch
        if putDown.waitForExistence(timeout: 10) {
            putDown.tap(); sleep(2)
            snap(app, "director-12-put-down")
            let again = app.buttons["Take Part"].firstMatch
            if again.waitForExistence(timeout: 10) {
                again.tap()
                let n2 = app.textFields["Your name"]
                if n2.waitForExistence(timeout: 5) { n2.tap(); n2.typeText("Tester"); app.alerts.buttons["Take Part"].firstMatch.tap() }
                sleep(2)
                snap(app, "director-13-taken-again")
            }
        } else {
            snap(app, "director-12-no-put-down")
        }
    }

    /// Step mode: Record, a few seconds of the room, Stop, Keep; the take list after each.
    private func dock(_ app: XCUIApplication, _ labels: [String]) -> XCUIElement {
        app.buttons.matching(NSPredicate(format: "identifier != 'mic' AND label IN %@", labels)).firstMatch
    }

    private func recordLines(_ app: XCUIApplication, count: Int, tag: String) {
        for n in 1...count {
            let rec = dock(app, ["Record"])
            guard rec.waitForExistence(timeout: 20) else { snap(app, "\(tag)-take\(n)-no-record"); XCTFail("the round record control"); return }
            rec.tap()
            sleep(3)
            snap(app, "\(tag)-take\(n)-recording")
            let stop = dock(app, ["Stop", "Cancel"])
            if stop.exists, !dock(app, ["Keep"]).exists { stage("ending the take with: \(stop.label)"); stop.tap() }
            else { stage("the take had already ended (no Stop to press)") }
            sleep(3)
            snap(app, "\(tag)-take\(n)-after")
            let keep = dock(app, ["Keep"])
            if keep.waitForExistence(timeout: 5) { keep.tap(); sleep(2); snap(app, "\(tag)-take\(n)-kept") }
            else if n < count {
                // Line by line (the Duo remembers it) keeps the take and leaves the line current: Next moves on.
                let next = app.buttons["Next Line"].firstMatch
                if next.exists { stage("line by line: Next Line"); next.tap(); sleep(1) }
            }
        }
    }

    private func tap(_ app: XCUIApplication, _ id: String) {
        app.descendants(matching: .any).matching(identifier: id).firstMatch.tap()
    }

    /// A two-part script of four lines typed in, recorded to the end by two parts: Recorded, Play, Save a Copy, Share.
    func testShort() throws {
        let app = start(["APP_START_TAB": "record"])
        let add = any(app, "add-script")
        XCTAssertTrue(add.waitForExistence(timeout: 60), "Add a Script")
        add.tap()
        let title = app.textFields["own-title"]
        XCTAssertTrue(title.waitForExistence(timeout: 10))
        title.tap(); title.typeText("Two Doors")
        let text = app.textViews["own-text"]
        text.tap(); text.typeText("ANNA: Who is there?\nBEN: Only me.\nANNA: Come in, then.\nBEN: Thank you.")
        let next = any(app, "own-next")
        XCTAssertTrue(wait(next, "isEnabled == true", timeout: 15, "Next"))
        next.tap()
        let done = any(app, "own-done")
        XCTAssertTrue(done.waitForExistence(timeout: 15), "the parts page")
        snap(app, "short-1-parts")
        done.tap()
        let record = app.buttons["Record This"].firstMatch
        XCTAssertTrue(record.waitForExistence(timeout: 30), "the script's page and Record This")
        snap(app, "short-2-page")
        record.tap()
        for who in 1...2 {
            let take = app.buttons["Take Part"].firstMatch
            guard take.waitForExistence(timeout: 40) else { snap(app, "short-no-take-part-\(who)"); XCTFail("Take Part for part \(who)"); return }
            if who == 1 { snap(app, "short-3-cast-sheet") }
            take.tap()
            let name = app.textFields["Your name"]
            if name.waitForExistence(timeout: 5) { name.tap(); name.typeText("Tester"); app.alerts.buttons["Take Part"].firstMatch.tap() }
            sleep(3)
            let start = app.buttons["Start Recording"].firstMatch
            if start.waitForExistence(timeout: 30) {
                start.tap()
                allowMicrophone()
                let go = app.buttons["Start Recording"].firstMatch
                if go.waitForExistence(timeout: 10) {
                    _ = wait(go, "isEnabled == true", timeout: 15, "way on")
                    go.tap()
                }
                sleep(2)
            }
            snap(app, "short-4-studio-part\(who)")
            recordLines(app, count: 2, tag: "short-part\(who)")
            let finish = dock(app, ["Done"])
            if finish.waitForExistence(timeout: 5) { finish.tap(); sleep(2) }
            snap(app, "short-5-after-part\(who)")
            let close = app.buttons["Close"].firstMatch
            if close.exists { close.tap(); sleep(2) }
        }
        snap(app, "short-6-recorded")
        let play = any(app, "recorded-play")
        XCTAssertTrue(play.waitForExistence(timeout: 30), "Recorded leads with Play")
        play.tap()
        sleep(8)
        snap(app, "short-7-playing-muted")
        let save = any(app, "recorded-save")
        if save.exists { save.tap(); sleep(20); snap(app, "short-8-saved") }
        let share = any(app, "recorded-share")
        if share.exists { share.tap(); sleep(6); snap(app, "short-9-share-sheet") }
    }

    /// D3 (1.2.48 pass): the round control read Cancel while the status row read Recording. The control is read by its own
    /// identifier every half second after Record, on the first three lines; a Cancel beside a Recording row fails.
    func testControlMatchesStatus() throws {
        let app = start(["APP_START_PLAY": phone])
        let record = app.buttons["Record This"].firstMatch
        XCTAssertTrue(record.waitForExistence(timeout: 60))
        record.tap()
        let take = app.buttons["Take Part"].firstMatch
        XCTAssertTrue(take.waitForExistence(timeout: 60))
        take.tap()
        let name = app.textFields["Your name"]
        if name.waitForExistence(timeout: 5) { name.tap(); name.typeText("Tester"); app.alerts.buttons["Take Part"].firstMatch.tap() }
        let begin = app.buttons["Start Recording"].firstMatch
        XCTAssertTrue(begin.waitForExistence(timeout: 30))
        begin.tap()
        allowMicrophone()
        let go = app.buttons["Start Recording"].firstMatch
        _ = wait(go, "isEnabled == true", timeout: 15, "way on")
        go.tap()
        sleep(2)
        var seen = Set<String>()
        for n in 1...3 {
            let ends = ["Record", "Stop", "Cancel", "Pause"]
            let control = dock(app, ["Record"])
            XCTAssertTrue(control.waitForExistence(timeout: 20), "the round control, line \(n)")
            control.tap()
            for i in 0..<16 {
                let words = dock(app, ends).label
                let status = label(app, "Recording \\d").exists
                seen.insert("\(words)/\(status ? "status" : "no status")")
                if words == "Cancel" && status { snap(app, "d3-mismatch-line\(n)-\(i)"); XCTFail("Cancel beside a Recording row, line \(n), \(Double(i) * 0.5) s") }
                usleep(500_000)
            }
            snap(app, "d3-line\(n)-end")
            let stop = dock(app, ["Stop"])
            if stop.exists { stop.tap(); sleep(2) }
            let keep = dock(app, ["Keep"])
            if keep.waitForExistence(timeout: 5) { keep.tap(); sleep(2) }
        }
        stage("D3 control/status pairs seen: \(seen.sorted())")
    }

    /// Leaving mid-take (Home), coming back, and turning the phone: a take is kept and never resumes (PLAYS-DESIGN 4.7 rule 4).
    func testInterruptions() throws {
        let app = start(["APP_START_PLAY": phone])
        let record = app.buttons["Record This"].firstMatch
        XCTAssertTrue(record.waitForExistence(timeout: 60))
        record.tap()
        let take = app.buttons["Take Part"].firstMatch
        XCTAssertTrue(take.waitForExistence(timeout: 60))
        take.tap()
        let name = app.textFields["Your name"]
        if name.waitForExistence(timeout: 5) { name.tap(); name.typeText("Tester"); app.alerts.buttons["Take Part"].firstMatch.tap() }
        let begin = app.buttons["Start Recording"].firstMatch
        XCTAssertTrue(begin.waitForExistence(timeout: 30))
        begin.tap()
        allowMicrophone()
        let go = app.buttons["Start Recording"].firstMatch
        _ = wait(go, "isEnabled == true", timeout: 15, "way on")
        go.tap()
        sleep(2)
        let rec = dock(app, ["Record"])
        XCTAssertTrue(rec.waitForExistence(timeout: 20))
        rec.tap()
        sleep(4)
        snap(app, "interrupt-1-recording")
        XCUIDevice.shared.press(.home)
        sleep(4)
        app.activate()
        sleep(4)
        snap(app, "interrupt-2-back-after-home")
        stage("after home: \(dock(app, ["Stop", "Cancel", "Record", "Keep"]).label)")
        XCUIDevice.shared.orientation = .landscapeLeft
        sleep(3)
        snap(app, "interrupt-3-landscape")
        XCUIDevice.shared.orientation = .portrait
        sleep(3)
        snap(app, "interrupt-4-portrait-again")
    }

    func testJoin() throws {
        let app = start(["APP_START_TAB": "record"])
        let field = app.textFields["join-field"].firstMatch
        let alt = any(app, "join-field")
        XCTAssertTrue(field.waitForExistence(timeout: 40) || alt.waitForExistence(timeout: 5), "the Code or Link field")
        snap(app, "join-1-record")
        let f = field.exists ? field : alt
        func attempt(_ typed: String, _ name: String) {
            f.tap()
            sleep(1)
            if let v = f.value as? String, !v.isEmpty, v != "Code or link" { f.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: v.count)) }
            f.typeText(typed)
            sleep(1)
            snap(app, "join-\(name)-typed")
            let go = any(app, "join-go")
            if go.exists && go.isEnabled { go.tap() } else { app.keyboards.buttons["Go"].firstMatch.tap() }
            sleep(5)
            snap(app, "join-\(name)-result")
            let back = app.buttons["BackButton"].firstMatch
            if back.exists && !any(app, "join-field").exists { back.tap(); sleep(2) }
        }
        attempt("ABCD", "2-short")
        attempt("KBCDEF", "3-room")
        attempt("https://eardrama.org/read/KBCDEF", "4-link")
        attempt("KBCDEFGH", "5-class")
    }
}
