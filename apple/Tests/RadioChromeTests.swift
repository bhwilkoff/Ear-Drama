import CoreGraphics
import Foundation
import Testing

/// Radio mode's chrome rules (RADIOS-DESIGN §4.2 rules 2 to 5; R7d): the 4 s fade, the inputs that wake it and the one
/// that does not, every hold of rule 3, the stacked-or-side placement that keeps the set clear of the chrome, and the
/// sprite record the set is stacked from. The same cases js/radio-mode.test.js runs on the web.
struct RadioChromeTests {
    private static let repo = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
        .deletingLastPathComponent()
    private let t0 = Date(timeIntervalSince1970: 1_000_000)

    @Test func fadesAfterTheIdleWithoutInput() {
        var f = RadioChrome.Fader(idle: 4)
        f.start(at: t0)
        #expect(!f.hidden)
        f.tick(at: t0 + 3.9, held: false)
        #expect(!f.hidden)
        f.tick(at: t0 + 4, held: false)
        #expect(f.hidden)
    }

    @Test func aTapPointerKeyOrRemoteRevealsAndRearms() {
        for input in [RadioChrome.Input.tap, .pointer, .key, .remote] {
            var f = RadioChrome.Fader(idle: 4)
            f.start(at: t0)
            f.tick(at: t0 + 4, held: false)
            #expect(f.hidden)
            f.wake(input, at: t0 + 10)
            #expect(!f.hidden)
            f.tick(at: t0 + 13, held: false)
            #expect(!f.hidden, "re-armed from the wake, not the start")
            f.tick(at: t0 + 14, held: false)
            #expect(f.hidden)
        }
    }

    @Test func aKnobTurnDoesNotWake() {
        var f = RadioChrome.Fader(idle: 4)
        f.start(at: t0)
        f.tick(at: t0 + 4, held: false)
        f.wake(.radioControl, at: t0 + 5)
        #expect(f.hidden)
        // Nor does it postpone a fade that is due.
        var g = RadioChrome.Fader(idle: 4)
        g.start(at: t0)
        g.wake(.radioControl, at: t0 + 3)
        g.tick(at: t0 + 4, held: false)
        #expect(g.hidden)
    }

    @Test func heldNeverFadesAndAHoldRevealsAtOnce() {
        var f = RadioChrome.Fader(idle: 4)
        f.start(at: t0)
        for s in stride(from: 4.0, through: 40, by: 4) { f.tick(at: t0 + s, held: true) }
        #expect(!f.hidden)
        f.tick(at: t0 + 44, held: false)
        #expect(f.hidden)
        f.tick(at: t0 + 45, held: true)
        #expect(!f.hidden)
    }

    @Test func stoppedNeverHides() {
        var f = RadioChrome.Fader(idle: 4)
        f.start(at: t0)
        f.stop()
        f.tick(at: t0 + 10, held: false)
        #expect(!f.hidden && f.deadline == nil)
    }

    @Test func everyRule3HoldHolds() {
        let base = RadioChrome.Facts()
        #expect(!RadioChrome.holds(base))
        var cases: [(String, RadioChrome.Facts)] = []
        func with(_ name: String, _ change: (inout RadioChrome.Facts) -> Void) {
            var f = base
            change(&f)
            cases.append((name, f))
        }
        with("VoiceOver") { $0.voiceOver = true }
        with("Switch Control") { $0.switchControl = true }
        with("Full Keyboard Access") { $0.fullKeyboardAccess = true }
        with("guest") { $0.guest = true }
        with("loading") { $0.phase = .loading }
        with("buffering") { $0.phase = .buffering }
        with("error") { $0.phase = .error }
        with("offline") { $0.online = false }
        with("focus in the chrome") { $0.focusInChrome = true }
        with("menu open") { $0.menuOpen = true }
        with("sheet open") { $0.sheetOpen = true }
        for (name, f) in cases { #expect(RadioChrome.holds(f), "\(name) must hold the chrome") }
        // For the whole session only the assistive technologies and a guest hold.
        #expect(RadioChrome.holds(cases[0].1, forGood: true))
        #expect(!RadioChrome.holds(cases[4].1, forGood: true))
        var paused = base
        paused.phase = .paused
        #expect(!RadioChrome.holds(paused))
    }

    @Test func phonePortraitIsStackedAndClearOfTheChrome() {
        let room = CGSize(width: 390, height: 844)
        let p = RadioChrome.place(room: room, aspect: 1000 / 1120, top: 52, stackHeight: 330)
        #expect(!p.side)
        #expect(RadioChrome.gutter(room) == 8)
        let shown = try! #require(p.shown)
        #expect(shown.maxY <= p.panel.minY)
        #expect(shown.minY >= 52)
        // A phone in portrait is width-bound shown and faded alike: the set keeps its size and moves up.
        #expect(p.faded.height >= shown.height)
        #expect(p.faded.minX >= 8 && p.faded.maxX <= 390 - 8 + 0.5)
    }

    @Test func landscapeIsSideAndClearOfTheBand() {
        let room = CGSize(width: 1180, height: 820)
        let p = RadioChrome.place(room: room, aspect: 1000 / 1120, top: 52, stackHeight: 330)
        #expect(p.side)
        #expect(p.panel.width == 400)
        let shown = try! #require(p.shown)
        #expect(shown.maxX <= p.panel.minX)
        #expect(shown.minY >= 52)
    }

    @Test func aPhoneInPortraitIsNeverSideEvenWithATallPanel() {
        // The device case: a panel tall enough that the stacked set is smaller than a 156 pt band's would be.
        let p = RadioChrome.place(room: CGSize(width: 390, height: 763), aspect: 1000 / 1120, top: 60, stackHeight: 500)
        #expect(!p.side)
    }

    @Test func aBandThatDoesNotFitIsStacked() {
        let p = RadioChrome.place(room: CGSize(width: 1920, height: 1080), aspect: 1000 / 1120, top: 0, stackHeight: 320,
                                  bandFits: false)
        #expect(!p.side)
    }

    @Test func underTheFloorTheSetStepsOutWhileShown() {
        let p = RadioChrome.place(room: CGSize(width: 844, height: 390), aspect: 1000 / 760, top: 52, stackHeight: 330,
                                  bandFits: false)
        #expect(p.shown == nil)
        #expect(p.faded.height >= RadioChrome.floor)
    }

    @Test func neverUpscaledPastTheSprites() {
        let p = RadioChrome.place(room: CGSize(width: 3000, height: 3000), aspect: 1, maxHeight: 1000, top: 0, stackHeight: 0)
        #expect(p.faded.height == 1000)
    }

    @Test func awakeOnlyWhileShowingAndPlaying() {
        #expect(RadioChrome.keepAwake(showing: true, playing: true))
        #expect(!RadioChrome.keepAwake(showing: true, playing: false))
        #expect(!RadioChrome.keepAwake(showing: false, playing: true))
    }

    @Test func theSpriteRecordNamesEveryRadioAndItsBundledFiles() throws {
        let data = try Data(contentsOf: Self.repo.appendingPathComponent("art/radios/render/index.json"))
        let render = try #require(RadioRender.parse(data))
        let radios = try #require(RadioData.parse(Data(contentsOf: Self.repo.appendingPathComponent("design-radios.json"))))
        for id in radios.set {
            let lay = try #require(render.radios[id], "\(id) is not rendered")
            #expect(lay.layers.first?.role == "body")
            for l in lay.layers {
                let file = Self.repo.appendingPathComponent("apple/Resources/RadioArt/\(id)/2160/\(l.file).webp")
                #expect(FileManager.default.fileExists(atPath: file.path), "\(id)/\(l.file) is not in the bundle")
                if l.role == "knob" {
                    let c = radios.radios[id]?.controls.first { $0.id == l.control }
                    #expect(c != nil, "\(id) \(l.id) names no control")
                }
            }
        }
        #expect(render.radios["boxset"]?.lampless == true)
        #expect(render.radios["transistor"]?.lampless == true)
        #expect(render.radios["cathedral"]?.lampless == false)
    }
}
