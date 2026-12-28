import XCTest

/// The studio beside the script (PLAYS-DESIGN §2.9 rule 7a), on an iPad in landscape and on an open iPhone Duo's
/// simulator. Muted, the stub engine (no microphone), scratch scripts. The owner's Duo takes no XCUITest, so
/// tools/studio_pane_check.py measures it there.
final class StudioPaneUITests: DeviceTestCase {
    /// Opens a Duo's simulator flat. XCUIHinge is new in Xcode 27.3, so it is reached by name and the tests still build
    /// with 27.1. A simulator before iOS 27.3 refuses the angle, and the refusal ends the test there as a pass, even
    /// inside XCTExpectFailure (frames run of 2026-12-27: three passes in 6 s, no picture), so it is skipped first.
    private func unfold() throws {
        let device = XCUIDevice.shared
        guard device.responds(to: NSSelectorFromString("hinge")), let hinge = device.value(forKey: "hinge") as? NSObject else { return }
        try XCTSkipUnless(ProcessInfo.processInfo.isOperatingSystemAtLeast(
            OperatingSystemVersion(majorVersion: 27, minorVersion: 3, patchVersion: 0)),
            "no pane measured: this simulator's hinge cannot be set before iOS 27.3")
        hinge.setValue(Double.pi, forKey: "angle")
        sleep(3)
    }

    /// The screen in use. An open Duo has two, and XCUITest fails the test for a screenshot of the dark one, so
    /// the window's own screenshot is taken there. A single screen is taken whole (a rotated window's is cut off).
    private func screen(_ app: XCUIApplication) -> XCUIScreenshot {
        XCUIScreen.screens.count > 1 ? app.windows.firstMatch.screenshot() : XCUIScreen.main.screenshot()
    }

    /// Sideways by what the window becomes, not by the orientation's name: an open Duo's simulator stands
    /// portrait in Landscape Left and sideways in Portrait, the reverse of an iPad.
    private func turnSideways(_ app: XCUIApplication) {
        let window = app.windows.firstMatch
        for side in [UIDeviceOrientation.portrait, .landscapeLeft] where window.frame.width <= window.frame.height {
            XCUIDevice.shared.orientation = side
            sleep(3)
        }
    }

    private func openPane(_ part: String, dark: Bool = false) throws -> XCUIApplication {
        try unfold()
        XCUIDevice.shared.orientation = .landscapeLeft
        let app = launch(["APP_READER": "gut-53388", "APP_SCRATCH": "1", "APP_STUDIO_STUB": "1", "APP_READER_STUDIO": "1",
                          "APP_READER_PART": part, "APP_DOOR_SECONDS": "900", "APP_LANDSCAPE": "1",
                          "APP_APPEARANCE": dark ? "dark" : "light"])
        let close = app.buttons["Close"].firstMatch
        XCTAssertTrue(close.waitForExistence(timeout: 60), "the reader")
        turnSideways(app)
        // The pane stands from 860 pt: a phone, or a closed Duo, has the dock in its place.
        try XCTSkipUnless(app.windows.firstMatch.frame.width >= 860, "no pane at \(app.windows.firstMatch.frame.width) pt")
        return app
    }

    override func tearDown() {
        XCUIDevice.shared.orientation = .portrait
        super.tearDown()
    }

    /// The pane's rows on screen, each with the words, buttons and headings standing in it.
    private func rows(_ app: XCUIApplication) -> [(cell: CGRect, words: [(String, CGRect)])] {
        // The script's pages are cells too, and come first: a ground sampled there can never differ from the page.
        let middle = app.windows.firstMatch.frame.midX
        return app.cells.allElementsBoundByIndex.filter { $0.frame.height > 0 && $0.frame.minX > middle }.compactMap { cell in
            // A strip of chips scrolls past its row's edges on purpose; a button that is the whole row is no word.
            guard cell.scrollViews.count == 0 else { return nil }
            let inside = cell.staticTexts.allElementsBoundByIndex + cell.buttons.allElementsBoundByIndex
            let words = inside.filter { $0.frame.width > 0 && $0.frame.width < cell.frame.width - 1 }.map { ($0.label, $0.frame) }
            return words.isEmpty ? nil : (cell.frame, words)
        }
    }

    /// A piece of a screenshot at its full resolution, `area` in points of the screen, as [red, green, blue] pixels.
    private func pixels(_ image: UIImage, _ area: CGRect, of screen: CGSize) -> [[Int]] {
        let k = image.size.width * image.scale / screen.width
        let size = CGSize(width: max(1, (area.width * k).rounded()), height: max(1, (area.height * k).rounded()))
        let piece = UIGraphicsImageRenderer(size: size, format: .init(for: .init(displayScale: 1))).image { _ in
            image.draw(in: CGRect(x: -(area.minX * k).rounded(), y: -(area.minY * k).rounded(),
                                  width: screen.width * k, height: screen.height * k))
        }
        let (width, height) = (Int(size.width), Int(size.height))
        var rgba = [UInt8](repeating: 0, count: width * height * 4)
        let context = CGContext(data: &rgba, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                                space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
        context?.draw(piece.cgImage!, in: CGRect(origin: .zero, size: size))
        return stride(from: 0, to: rgba.count, by: 4).map { [Int(rgba[$0]), Int(rgba[$0 + 1]), Int(rgba[$0 + 2])] }
    }

    private func pixel(_ image: UIImage, _ point: CGPoint, of screen: CGSize) -> [Int] {
        pixels(image, CGRect(origin: point, size: .zero), of: screen)[0]
    }

    /// The WCAG contrast of the words drawn in `area` with what they stand on. Most of the area is ground, so that is
    /// the middle pixel; the words are its hundredth that stands out most. A blur spreads the ink and lowers it.
    private func contrast(_ image: UIImage, _ area: CGRect, of screen: CGSize) -> Double {
        let light = pixels(image, area, of: screen).map { rgb -> Double in
            let c = rgb.map { v -> Double in
                let x = Double(v) / 255
                return x <= 0.04045 ? x / 12.92 : pow((x + 0.055) / 1.055, 2.4)
            }
            return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
        }.sorted()
        let ground = light[light.count / 2]
        let ratios = light.map { (max($0, ground) + 0.05) / (min($0, ground) + 0.05) }.sorted()
        return ratios[ratios.count * 99 / 100]
    }

    /// No word at the edge of what it stands on, and one ground for the script and the pane, in light and in dark.
    private func check(_ part: String, _ name: String, also: (XCUIApplication) -> Void = { _ in }) throws {
        var pages: [[Int]] = []
        for dark in [false, true] {
            let app = try openPane(part, dark: dark)
            let window = app.windows.firstMatch.frame
            also(app)
            sleep(2)
            let picture = screen(app)
            let kept = XCTAttachment(screenshot: picture)
            kept.name = "\(name)-\(dark ? "dark" : "light")"
            kept.lifetime = .keepAlways
            add(kept)
            let found = rows(app)
            XCTAssertGreaterThan(found.count, 3, "the pane's rows")
            for row in found {
                for (label, frame) in row.words {
                    XCTAssertGreaterThanOrEqual(frame.minX - row.cell.minX, 15.5, "\(name): \u{201C}\(label)\u{201D} touches its row's leading edge")
                    XCTAssertGreaterThanOrEqual(row.cell.maxX - frame.maxX, 11.5, "\(name): \u{201C}\(label)\u{201D} touches its row's trailing edge")
                }
            }
            guard let first = found.first else { return }
            let image = picture.image
            let page = pixel(image, CGPoint(x: window.minX + 6, y: window.midY), of: window.size)
            pages.append(page)
            for (where_, x) in [("beside the rows", first.cell.minX - 4), ("in a row", first.cell.minX + 6)] {
                let pane = pixel(image, CGPoint(x: x, y: first.cell.midY), of: window.size)
                XCTAssertLessThanOrEqual(zip(page, pane).map { abs($0 - $1) }.max() ?? 255, 2,
                                         "\(name): the pane's ground \(where_) is \(pane), the page's is \(page)")
            }
        }
        XCTAssertGreaterThan(pages[0][0], 200, "the light page")
        XCTAssertLessThan(pages[1][0], 60, "the dark page")
    }

    // MEASURES (design): the pane is the page's other column: the same ground, and no word touching the edge of its row
    // IF RED (2): hold the merge; words are cut against a card's edge, or script and studio read as two screens
    // EXPECTS: docs/PLAYS-DESIGN.md "the page's own ground"
    // SEEN RED: apple/Shared/StudioViews.swift: `static let inset = Spacing.s4` -> `static let inset: CGFloat = 0`
    func testThePaneIsTheScriptsOtherColumn() throws {
        try check("role:NORA", "studio-pane")
    }

    // MEASURES (design): the sound board in the pane keeps the same column
    // IF RED (2): hold the merge; the board stands in square boxes beside the script
    // EXPECTS: docs/PLAYS-DESIGN.md "the page's own ground"
    // SEEN RED: apple/Shared/StudioViews.swift: `.listRowBackground(Color.clear)` -> `.listRowBackground(Color(.secondarySystemGroupedBackground))`
    func testTheSoundBoardIsTheSameColumn() throws {
        try check("sound", "sound-pane") { app in
            let field = app.textFields["sound-search"]
            XCTAssertTrue(field.waitForExistence(timeout: 10), "the board's search field, in the pane")
            XCTAssertLessThanOrEqual(field.frame.width, 340, "Search sounds stands across the script")
            let heading = app.descendants(matching: .any).matching(identifier: "pane-heading").firstMatch
            let chip = app.buttons["All"].firstMatch
            XCTAssertTrue(heading.waitForExistence(timeout: 10) && chip.waitForExistence(timeout: 10), "the heading, and the first kind of sound")
            // The heading's element is its whole row, so its words stand one inset (16 pt) inside it.
            XCTAssertEqual(chip.frame.minX, heading.frame.minX + 16, accuracy: 1, "the first kind of sound is off the pane's column")
        }
    }

    // MEASURES (design): the pane's heading, the studio's and the sound board's, stands out from its ground as text must
    // IF RED (2): hold the merge; the pane does not say whose part it is or how much is recorded
    // EXPECTS: docs/PLAYS-DESIGN.md "nothing is drawn over"
    // SEEN RED: apple/Shared/StudioViews.swift: `.scrollEdgeEffectHidden(strip != nil, for: .top)` -> `.scrollEdgeEffectHidden(false, for: .top)`
    func testThePanesHeadingCanBeRead() throws {
        // Each heading has words at both ends, the part and the count, and one can be lost alone.
        for (part, ends) in [("role:NORA", 2), ("sound", 2)] {
            for dark in [false, true] {
                let app = try openPane(part, dark: dark)
                let heading = app.descendants(matching: .any).matching(identifier: "pane-heading").firstMatch
                XCTAssertTrue(heading.waitForExistence(timeout: 10), "\(part): the pane's heading")
                sleep(2)
                let (picture, frame, window) = (screen(app), heading.frame, app.windows.firstMatch.frame)
                let look = dark ? "dark" : "light"
                let kept = XCTAttachment(screenshot: picture)
                kept.name = "heading-\(part)-\(look)"
                kept.lifetime = .keepAlways
                add(kept)
                for end in 0..<ends {
                    let half = CGRect(x: frame.minX + CGFloat(end) * frame.width / 2, y: frame.minY, width: frame.width / 2, height: frame.height)
                    let ratio = contrast(picture.image, half, of: window.size)
                    print("[heading] \(part) \(look) end \(end): \(ratio) in \(half)")
                    XCTAssertGreaterThanOrEqual(ratio, 4.5, "\(look): \u{201C}\(heading.label)\u{201D} cannot be read")
                }
            }
        }
    }

    // MEASURES (design): the script side has no bar under it, and the reader keeps its toolbar
    // IF RED (2): hold the merge; the studio would crowd or overlap the script
    // EXPECTS: docs/PLAYS-DESIGN.md "nothing is drawn in a"
    // SEEN RED: apple/Shared/ScriptReader.swift: `if place == .pane { folio }` -> `if place == .none { folio }`
    func testNothingStandsUnderTheScript() throws {
        let app = try openPane("role:NORA")
        let button = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Start Recording' OR label BEGINSWITH 'Check'")).firstMatch
        XCTAssertTrue(button.waitForExistence(timeout: 10), "the record button")
        XCTAssertTrue(app.descendants(matching: .any).matching(identifier: "reader-hide").firstMatch.exists, "Hide My Lines is a toolbar button")
        let folio = app.staticTexts["reader-page-label"]
        XCTAssertTrue(folio.exists, "the page count")
        XCTAssertLessThanOrEqual(folio.frame.height, 30, "a folio, not a bar")
        XCTAssertFalse(text(app, matching: "Takes \u{00B7} Line [0-9]+").exists, "no heading over nothing")
    }
}
