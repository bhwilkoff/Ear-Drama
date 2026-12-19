import SwiftUI

// The period radio on Now Playing (Decision 093, RADIOS-DESIGN §1, §4, §5, §8): the switch, the host that turns the
// player's state into `RadioSpec.State`, and the panel whose every control does one verb the player already has.
// Nothing here starts audio of its own, delays it or mixes into it: the power knob is the player's own play/pause.
// The lock screen, CarPlay, the watch and Top Shelf never show it (§4.1 item 7).

/// One verb the player already has (§4.3).
enum RadioAction: Equatable {
    case toggle
    case volume(Double)
    case seek(Double)
    case station(Int)
    case band(String)
    case level(Bool)
    case sleep(String)
    case preset(Int)
}

// MARK: - The stations the Stations band names

/// Tonight and the genre stations, in `stations.json` order with Tonight first (§2.6), read once when a radio first
/// needs them, and the one tune-in Stations uses.
@Observable
final class RadioStations {
    static let shared = RadioStations()

    private(set) var day: TonightDay?
    private(set) var stations: [Station] = []
    @ObservationIgnored private var loading = false

    var names: [String] { (day.map { ["Tonight in \($0.year)"] } ?? []) + stations.map(\.name) }

    func index(_ live: LiveRadio) -> Int? {
        if live.day != nil { return day != nil ? 0 : nil }
        guard let genre = live.station, let i = stations.firstIndex(where: { $0.genre == genre }) else { return nil }
        return i + (day != nil ? 1 : 0)
    }

    func load() async {
        guard !loading, day == nil, stations.isEmpty else { return }
        loading = true
        defer { loading = false }
        if case let .ready(day, stations) = await OnAirLoad.load() {
            self.day = day
            self.stations = stations
        }
    }

    /// Turning to a name joins it live (§4.3): a new join, so the radio resolves again (§3.3).
    func join(_ index: Int, live: LiveRadio, player: AudioPlayer, catalog: CatalogStore, muted: Bool) async {
        let offset = day != nil ? 1 : 0
        if let day, index == 0 {
            let details = await StationsLoad.details(day.slots, catalog: catalog)
            player.isMuted = muted
            live.tuneIn(day, details: details)
        } else if stations.indices.contains(index - offset) {
            let station = stations[index - offset]
            let slots = StationClock.ahead(station.slots, from: Date())
            let details = await StationsLoad.details(slots, catalog: catalog)
            player.isMuted = muted
            live.tuneIn(station: station, slots: slots, details: details)
        }
    }
}

/// The set's width over its height, reported by `NowPlayingRadio` so radio mode can place it (§4.2 rule 4).
nonisolated struct RadioAspectKey: PreferenceKey {
    static let defaultValue: CGFloat = 0
    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) { value = max(value, nextValue()) }
}

// MARK: - The switch (§8)

/// Now Playing's Radio control: Off, Match the air date, the radios. Choosing anything but Off turns the radio on.
struct RadioMenu: View {
    @State private var prefs = RadioPrefs.shared

    var body: some View {
        if let data = RadioData.bundled {
            let choice = prefs.choice(data)
            Menu {
                Picker("Radio", selection: Binding(get: { prefs.choice(data) }, set: { prefs.choose($0) })) {
                    ForEach(RadioSpec.menu(data), id: \.value) { Text($0.text).tag($0.value) }
                }
            } label: {
                Label("Radio", systemImage: choice == "off" ? "radio" : "radio.fill")
            }
            .accessibilityLabel("Radio")
            .accessibilityValue(RadioSpec.menu(data).first { $0.value == choice }?.text ?? "Off")
            .accessibilityIdentifier("radio-menu")
            .help("Radio")
        }
    }
}

/// Library's foot row (§8.2): "Radio", its state on the right, the same choices disclosed in place.
struct RadioFootRow: View {
    @State private var prefs = RadioPrefs.shared
    @State private var open = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        if let data = RadioData.bundled {
            let menu = RadioSpec.menu(data)
            let choice = prefs.choice(data)
            Button { withAnimation(reduceMotion ? nil : .default) { open.toggle() } } label: {
                HStack {
                    Label("Radio", systemImage: "radio").foregroundStyle(Color.brandText)
                    Spacer(minLength: Spacing.s3)
                    Text(verbatim: menu.first { $0.value == choice }?.text ?? "Off").foregroundStyle(Color.brandTextMuted)
                    Image(systemName: "chevron.right")
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(Color.brandTextMuted)
                        .rotationEffect(.degrees(open ? 90 : 0))
                }
                .contentShape(Rectangle())
            }
            #if !os(tvOS)
            .buttonStyle(.plain)
            #endif
            .accessibilityValue(menu.first { $0.value == choice }?.text ?? "Off")
            .accessibilityIdentifier("radio-foot-row")
            if open {
                Picker("Radio", selection: Binding(get: { prefs.choice(data) }, set: { prefs.choose($0) })) {
                    ForEach(menu, id: \.value) { Text($0.text).tag($0.value) }
                }
                #if os(tvOS)
                .pickerStyle(.automatic)
                #else
                .pickerStyle(.inline)
                #endif
                .labelsHidden()
            }
        }
    }
}

// MARK: - The host: the player's state as `RadioSpec.State` (§6.1)

/// The radio in Now Playing's picture window for what is playing, or `picture` where it has no room (under 240 pt
/// tall, §4.2 item 3) or the data cannot be read.
struct NowPlayingRadio<Picture: View>: View {
    /// The window's bound: the radio narrows to its own aspect inside it.
    let bound: CGSize
    var tenFoot = false
    var onExitDown: (() -> Void)? = nil
    /// Radio mode (§4.2 rule 2): a tap on the set that is not on a control or the scale reveals the chrome.
    var onWake: (() -> Void)? = nil
    @ViewBuilder var picture: () -> Picture

    @Environment(AudioPlayer.self) private var player
    @Environment(LiveRadio.self) private var live
    @Environment(CatalogStore.self) private var catalog
    @Environment(AppStore.self) private var store
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var prefs = RadioPrefs.shared
    @State private var stations = RadioStations.shared
    @State private var output = OutputVolume.shared
    @State private var band = "episode"
    @State private var started: String?
    @State private var now = Date()

    static var minHeight: CGFloat { 240 }

    /// The live session's key: one set holds for the whole session (§3.3).
    private var session: String? { live.day.map { "tonight:\($0.evening)" } ?? live.station.map { "station:\($0)" } }

    private func pairing(_ data: RadioData) -> RadioSpec.Pairing {
        var item = RadioSpec.Item(date: player.item?.episode.airDate)
        if let key = session {
            if let held = prefs.held, held.session == key { item.held = .init(radio: held.radio, year: held.year) }
            else if let day = live.day { item.year = Int(day.year) }
        }
        return RadioSpec.pairRadio(data, item: item, prefs: prefs.prefs)
    }

    private func state(_ data: RadioData, radio: RadioData.Radio, year: Int?) -> RadioSpec.State {
        var s = RadioSpec.State()
        let id = player.item?.episode.id
        if player.item == nil { s.phase = .idle }
        else if player.errorMessage != nil { s.phase = .error }
        else if !player.isPlaying { s.phase = .paused }
        else if player.isBuffering { s.phase = started == id ? .buffering : .loading }
        else { s.phase = .playing }
        s.online = catalog.isOnline
        #if os(iOS)
        let step: Double = ProcessInfo.processInfo.isLowPowerModeEnabled ? 5 : 1
        #else
        let step: Double = 1
        #endif
        s.position = (player.elapsed / step).rounded(.down) * step
        s.duration = player.duration ?? player.item?.episode.lengthSeconds
        s.ahead = player.bufferedAhead.map { $0.rounded(.down) }
        s.band = radio.controls.contains { $0.verb == "band" } ? band : "episode"
        s.live = session != nil
        let names = stations.names
        s.stations = names.isEmpty ? nil : names
        s.station = stations.index(live)
        #if os(macOS)
        s.volume = Double(player.appVolume)
        s.caps.volumeSettable = true
        #elseif os(iOS)
        s.volume = output.value
        #endif
        s.caps.levelAvailable = true
        s.caps.remote = player.isExternalPlayback
        s.caps.guest = player.isFollowing
        s.level = player.isLeveling
        switch player.sleep.mode {
        case .endOfEpisode: s.sleep.choice = .end
        case let .until(deadline):
            s.sleep.choice = player.sleep.minutes.map { .minutes($0) } ?? .off
            s.sleep.remaining = max(0, deadline.timeIntervalSince(player.clock)).rounded(.up)
        case .off, .fired: s.sleep.choice = .off
        }
        let remaining = player.duration.map { max(0, $0 - player.elapsed) / Double(max(player.speed, 0.01)) }
        s.sleep.fade = Double(player.sleep.gain(now: player.clock, remainingInEpisode: remaining))
        let parts = Calendar.current.dateComponents([.hour, .minute], from: now)
        s.clock = (parts.hour ?? 0, parts.minute ?? 0)
        s.year = year
        return s
    }

    var body: some View {
        if let base = RadioData.bundled {
            let data = tenFoot ? base.tenFoot(heightPt: Double(bound.height)) : base
            let pairing = pairing(data)
            if let radio = data.radios[pairing.radio] {
                let height = min(bound.height, bound.width / radio.aspect)
                if height >= Self.minHeight || tenFoot {
                    let s = state(data, radio: radio, year: pairing.year)
                    if let spec = RadioSpec.radioSpec(data, radio: pairing.radio, state: s) {
                        RadioPanel(data: data, radioID: pairing.radio, spec: spec, state: s, tenFoot: tenFoot,
                                   onExitDown: onExitDown, onWake: onWake) { act($0) }
                            .frame(width: height * radio.aspect, height: height)
                            .id(pairing.radio)
                            .transition(.opacity)
                            .animation(RadioSpec.motionSeconds(ms: data.numbers.swapMs, reduceMotion: reduceMotion).map { Animation.easeInOut(duration: $0) }, value: pairing.radio)
                            .accessibilityElement(children: .contain)
                            .accessibilityLabel(spec.label)
                            .accessibilityIdentifier("radio-\(pairing.radio)")
                            .preference(key: RadioAspectKey.self, value: CGFloat(radio.aspect))
                            .onAppear { output.start() }
                            .onDisappear { output.stop() }
                            .task { await stations.load() }
                            .task(id: radio.id) { await tickClock(radio) }
                            .onChange(of: pairing.radio, initial: true) { prefs.shown(pairing.radio) }
                            .onChange(of: session, initial: true) { hold(data) }
                            .onChange(of: player.isPlaying && !player.isBuffering, initial: true) { _, sounding in
                                if sounding { started = player.item?.episode.id }
                            }
                            .sensoryFeedback(Haptic.selection.feedback, trigger: pairing.radio)
                    } else {
                        picture()
                    }
                } else {
                    picture()
                }
            } else {
                picture()
            }
        } else {
            picture()
        }
    }

    /// A live session resolves once, when the person joins (§3.3).
    private func hold(_ data: RadioData) {
        guard let key = session else { prefs.held = nil; return }
        guard prefs.held?.session != key else { return }
        var item = RadioSpec.Item(date: player.item?.episode.airDate)
        if let day = live.day { item.year = Int(day.year) }
        let p = RadioSpec.pairRadio(data, item: item, prefs: prefs.prefs)
        prefs.held = (key, p.radio, p.year)
    }

    /// The clock radio's hands move on the minute, and nothing else ticks (§7.4).
    private func tickClock(_ radio: RadioData.Radio) async {
        now = Date()
        guard radio.controls.contains(where: { $0.kind == "clock" }) else { return }
        while !Task.isCancelled {
            let next = 60 - Calendar.current.component(.second, from: Date())
            guard (try? await Task.sleep(for: .seconds(next))) != nil else { return }
            now = Date()
        }
    }

    private func act(_ action: RadioAction) {
        switch action {
        case .toggle: player.togglePlayPause()
        case let .volume(v):
            #if os(macOS)
            player.appVolume = Float(max(0, min(1, v)))
            #else
            _ = v
            #endif
        case let .seek(s): player.seek(to: s)
        case let .station(i):
            Task { await stations.join(i, live: live, player: player, catalog: catalog, muted: store.isMuted) }
        case let .band(b): band = b
        case let .level(on): player.isLeveling = on
        case let .sleep(v):
            switch v {
            case "off": player.cancelSleep()
            case "end": player.setSleep(.endOfEpisode)
            default: if let m = Int(v) { player.setSleep(.minutes(m)) }
            }
        case let .preset(i):
            if i == 0 { band = "episode" } else { act(.station(i - 1)) }
        }
    }
}

// MARK: - The panel: the drawing and its real controls (§5)

struct RadioPanel: View {
    let data: RadioData
    let radioID: String
    let spec: RadioSpec.Out
    let state: RadioSpec.State
    var tenFoot = false
    var onExitDown: (() -> Void)? = nil
    var onWake: (() -> Void)? = nil
    let act: (RadioAction) -> Void

    private struct Drag {
        let id: String
        let start: CGPoint
        let deg: Double
        var moved = false
        var rotary = false
        var angle = 0.0
        var base = 0.0
        var on = false
        var last = Date()
        var lastPoint = CGPoint.zero
        var slow = false
        var cur: Double?
        var mark: Double?
    }

    @State private var drag: Drag?
    @State private var overrides: [String: Double] = [:]
    @State private var needle: Double?
    @State private var lifted: String?
    @State private var light = 0
    @State private var select = 0
    @State private var selected = 0
    @FocusState private var tvFocused: Bool

    private var radio: RadioData.Radio? { data.radios[radioID] }

    var body: some View {
        GeometryReader { geo in
            let k = geo.size.width / (radio?.viewBox[0] ?? 1000)
            ZStack(alignment: .topLeading) {
                RadioArt(data: data, radioID: radioID, spec: spec, overrides: overrides, needle: needle,
                         lifted: tenFoot ? (tvFocused ? interactive[safe: selected]?.id : nil) : lifted)
                    .accessibilityHidden(true)
                    #if !os(tvOS)
                    .gesture(SpatialTapGesture().onEnded { if !tapScale(at: $0.location, k: k) { onWake?() } })
                    #endif
                #if os(tvOS)
                tvFocus
                #else
                ForEach(radio?.controls ?? [], id: \.id) { c in
                    control(c, k: k)
                }
                #endif
            }
        }
        .sensoryFeedback(Haptic.light.feedback, trigger: light)
        .sensoryFeedback(Haptic.selection.feedback, trigger: select)
    }

    /// The controls that can act now, in reading order.
    private var interactive: [RadioData.Control] {
        (radio?.controls ?? []).filter { c in
            if c.kind == "button" { return spec.buttons[c.id]?.role == .control }
            return spec.controls[c.id]?.role == .control
        }
    }

    // MARK: Hit areas and assistive elements
    #if !os(tvOS)

    @ViewBuilder private func control(_ c: RadioData.Control, k: CGFloat) -> some View {
        let isButton = c.kind == "button"
        let role = isButton ? spec.buttons[c.id]?.role ?? .trim : spec.controls[c.id]?.role ?? .trim
        if role != .trim {
            let w = isButton ? max(c.w * k, 44) : max((c.hitR ?? c.r) * k, 22) * 2
            let h = isButton ? max(c.h * k, 44) : w
            let shape = isButton ? AnyShape(Rectangle()) : AnyShape(Circle())
            shape.fill(Color.clear)
                .contentShape(shape)
                .frame(width: w, height: h)
                .modifier(RadioControlAccess(c: c, spec: spec, state: state, step: { step(c, $0, big: false) },
                                             press: { tap(c) }))
                .gesture(role == .control ? dragGesture(c, k: k) : nil)
                #if os(macOS)
                .onHover { lifted = $0 && role == .control ? c.id : (lifted == c.id ? nil : lifted) }
                #endif
                #if os(iOS) || os(macOS)
                // Focusable before it is positioned, so the focus ring hugs the control rather than landing off it.
                .focusable(role == .control)
                .onKeyPress(keys: [.leftArrow, .rightArrow, .upArrow, .downArrow, .pageUp, .pageDown, .home, .end, .space, .return]) { press in
                    key(c, press.key) ? .handled : .ignored
                }
                #endif
                .position(x: c.at[0] * k, y: c.at[1] * k)
        }
    }
    #endif

    #if os(iOS) || os(macOS)
    private func key(_ c: RadioData.Control, _ k: KeyEquivalent) -> Bool {
        if c.kind == "button" { if k == .space || k == .return { tap(c); return true }; return false }
        switch k {
        case .rightArrow, .upArrow: step(c, 1, big: false)
        case .leftArrow, .downArrow: step(c, -1, big: false)
        case .pageUp: step(c, 1, big: true)
        case .pageDown: step(c, -1, big: true)
        case .home: step(c, -1_000_000, big: false)
        case .end: step(c, 1_000_000, big: false)
        case .space, .return: if c.verb == "power-volume" || c.verb == "power" { act(.toggle) }
        default: return false
        }
        return true
    }
    #endif

    #if os(tvOS)
    /// Ten feet (§10.3): the radio is one focus stop above the transport; Up and Down walk its controls (Down past
    /// the last returns to the transport), Left and Right turn the lit one a step, Select presses it.
    private var tvFocus: some View {
        let list = interactive
        let current = list[safe: selected]
        return Button { if let current { tap(current) } } label: {
            Color.clear.contentShape(Rectangle())
        }
        .buttonStyle(TVBareButtonStyle())
        .focused($tvFocused)
        .onMoveCommand { dir in
            switch dir {
            case .left: if let current { step(current, -1, big: false) }
            case .right: if let current { step(current, 1, big: false) }
            case .up: selected = max(0, selected - 1)
            case .down:
                if selected >= list.count - 1 { onExitDown?() } else { selected += 1 }
            @unknown default: break
            }
        }
        .accessibilityElement()
        .accessibilityLabel(current.flatMap { spec.controls[$0.id]?.label ?? spec.buttons[$0.id]?.text } ?? spec.label)
        .accessibilityValue(current.flatMap { spec.controls[$0.id]?.valueText } ?? "")
        .accessibilityAdjustableAction { dir in
            guard let current else { return }
            step(current, dir == .increment ? 1 : -1, big: false)
        }
        .accessibilityIdentifier("radio-focus")
    }
    #endif

    // MARK: Turning (§5.1)

    #if !os(tvOS)
    private func dragGesture(_ c: RadioData.Control, k: CGFloat) -> some Gesture {
        DragGesture(minimumDistance: 0)
            .onChanged { v in
                if drag?.id != c.id {
                    let o = spec.controls[c.id]
                    drag = Drag(id: c.id, start: v.startLocation, deg: o?.deg ?? 0, on: o?.detent == "on", last: Date(), lastPoint: v.location)
                }
                guard var d = drag, c.kind != "button" else { return }
                let dx = v.location.x - d.start.x, dy = v.location.y - d.start.y
                if !d.moved && hypot(dx, dy) < 5 { return }
                let cx = c.at[0] * k, cy = c.at[1] * k
                let ang = atan2(v.location.x - cx, -(v.location.y - cy)) * 180 / .pi
                if !d.moved {
                    d.moved = true
                    let far = hypot(v.location.x - cx, v.location.y - cy) > c.r * k * 0.3
                    // A thumbwheel or a toggle moves by vertical drag only (§5).
                    d.rotary = c.kind == "knob" && far && abs(dx) > abs(dy) * 0.6
                    d.angle = ang
                    d.base = d.deg
                }
                var deg: Double
                if d.rotary {
                    var delta = ang - d.angle
                    if delta > 180 { delta -= 360 } else if delta < -180 { delta += 360 }
                    d.base += delta
                    d.angle = ang
                    deg = d.base
                } else {
                    deg = d.deg - dy * (360 / 200)
                }
                let now = Date()
                let dt = max(0.001, now.timeIntervalSince(d.last))
                d.slow = hypot(v.location.x - d.lastPoint.x, v.location.y - d.lastPoint.y) / dt < data.numbers.slowDragPtS
                d.last = now
                d.lastPoint = v.location
                drag = d
                drag?.cur = setDeg(c, deg, commit: false, slow: d.slow)
            }
            .onEnded { _ in
                guard let d = drag else { return }
                drag = nil
                if !d.moved { tap(c) } else { _ = setDeg(c, d.cur ?? d.deg, commit: true, slow: d.slow) }
                overrides[c.id] = nil
                needle = nil
            }
    }

    #endif

    private func detentNear(_ c: RadioData.Control, _ deg: Double) -> RadioData.Detent? {
        c.detents.min { abs($0.deg - deg) < abs($1.deg - deg) }
    }

    @discardableResult
    private func setDeg(_ c: RadioData.Control, _ deg: Double, commit: Bool, slow: Bool) -> Double {
        guard let o = spec.controls[c.id] else { return deg }
        if c.verb == "tune" {
            let turns = 360 * (c.turns ?? 1)
            let d = max(0, min(turns, deg))
            tune(to: d / turns, commit: commit, slow: slow)
            overrides[c.id] = d
            return d
        }
        if c.verb == "power-volume" || c.verb == "power" {
            let off = c.detentDeg("off") ?? -150, on = c.detentDeg("on") ?? -120
            let d = max(off, min(c.range?.to ?? on, deg))
            let wasOn = o.detent == "on"
            let nowOn = d > (off + on) / 2
            if o.label != "Power and volume" {
                overrides[c.id] = nowOn ? on : off
                if commit && nowOn != wasOn { light += 1; act(.toggle) }
                return d
            }
            overrides[c.id] = d
            if nowOn != (drag?.on ?? wasOn) { drag?.on = nowOn; light += 1; act(.toggle) }
            if nowOn, let range = c.range, d >= range.from { act(.volume((d - range.from) / (range.to - range.from))) }
            return d
        }
        guard !c.detents.isEmpty else { return deg }
        let lo = c.detents.map(\.deg).min()!, hi = c.detents.map(\.deg).max()!
        let d = max(lo, min(hi, deg))
        let near = detentNear(c, d)
        if let near, drag?.mark != near.deg { drag?.mark = near.deg; if drag != nil { select += 1 } }
        overrides[c.id] = commit ? near?.deg : d
        if commit, let near, near.value != o.detent { commitDetent(c, near.value) }
        return d
    }

    /// The needle to a point of the scale: a seek (by the minute, by the second when slow) or a station (§5.1).
    private func tune(to t: Double, commit: Bool, slow: Bool) {
        if spec.scale.band == "stations" {
            let marks = spec.scale.marks
            guard !marks.isEmpty else { return }
            let i = marks.indices.min { abs(marks[$0].at - t) < abs(marks[$1].at - t) }!
            if needle != marks[i].at, drag != nil { select += 1 }
            needle = marks[i].at
            if commit { act(.station(i)) }
            return
        }
        let dur = state.duration ?? 0
        guard dur > 0 else { return }
        var s = t * dur
        if !slow { s = (s / 60).rounded() * 60 }
        s = max(0, min(dur, s))
        let minute = (s / 60).rounded(.down)
        if drag?.mark != minute, drag != nil { drag?.mark = minute; select += 1 }
        needle = s / dur
        if commit { act(.seek(s)) }
    }

    private func commitDetent(_ c: RadioData.Control, _ v: String) {
        select += 1
        switch c.verb {
        case "band": act(.band(v))
        case "tone": act(.level(v == "on"))
        case "sleep": act(.sleep(v))
        default: break
        }
    }

    /// One step (§5.1): a detent, 30 s (a minute when big) on seek, 5% on volume, one station.
    private func step(_ c: RadioData.Control, _ dir: Int, big: Bool) {
        guard let o = spec.controls[c.id], o.role == .control else { return }
        if c.verb == "power-volume" || c.verb == "power" {
            guard o.label == "Power and volume" else { if (dir > 0) != (o.detent == "on") { light += 1; act(.toggle) }; return }
            if o.detent == "off" { if dir > 0 { light += 1; act(.toggle) }; return }
            let cur = o.value?.number ?? 1
            let v = cur + Double(dir) * data.numbers.volumeStep
            if v < 0.001 && dir < 0 && cur <= data.numbers.volumeStep + 1e-9 { light += 1; act(.toggle); return }
            act(.volume(max(0, min(1, v))))
        } else if c.verb == "tune" {
            if spec.scale.band == "stations" {
                let n = state.stations?.count ?? 0
                select += 1
                act(.station(max(0, min(n - 1, Int(o.value?.number ?? -1) + dir))))
            } else {
                let dur = state.duration ?? 0
                act(.seek(max(0, min(dur, state.position + Double(dir) * (big ? 60 : 30)))))
            }
        } else if !c.detents.isEmpty {
            let i = c.detents.firstIndex { $0.value == o.detent } ?? 0
            let j = max(0, min(c.detents.count - 1, i + dir))
            if j != i { commitDetent(c, c.detents[j].value) }
        }
    }

    /// The single-pointer alternative (WCAG 2.2 §2.5.7): power toggles, a band or tone flips, sleep steps, a button
    /// presses.
    private func tap(_ c: RadioData.Control) {
        if c.kind == "button" {
            guard spec.buttons[c.id]?.role == .control else { return }
            select += 1
            act(.preset(c.index))
            return
        }
        guard let o = spec.controls[c.id], o.role == .control else { return }
        switch c.verb {
        case "power-volume", "power": light += 1; act(.toggle)
        case "band", "tone": if let other = c.detents.first(where: { $0.value != o.detent }) { commitDetent(c, other.value) }
        case "sleep": step(c, 1, big: false)
        default: break
        }
    }

    /// A tap on the dial's scale moves the needle there (§5.1).
    /// Whether the tap tuned; a tap that did not is the screen's (radio mode wakes its chrome).
    @discardableResult private func tapScale(at p: CGPoint, k: CGFloat) -> Bool {
        guard let sc = radio?.scale, let tc = radio?.controls.first(where: { $0.verb == "tune" }),
              spec.controls[tc.id]?.role == .control else { return false }
        let x = p.x / k, y = p.y / k
        var t: Double?
        if sc.shape == "line" {
            if abs(y - sc.from[1]) <= 70, x >= sc.from[0] - 30, x <= sc.to[0] + 30 { t = (x - sc.from[0]) / (sc.to[0] - sc.from[0]) }
        } else if abs(hypot(x - sc.c[0], y - sc.c[1]) - sc.r) <= 80 {
            let a = atan2(x - sc.c[0], -(y - sc.c[1])) * 180 / .pi
            if a >= sc.fromDeg - 8, a <= sc.toDeg + 8 { t = (a - sc.fromDeg) / (sc.toDeg - sc.fromDeg) }
        }
        guard let t else { return false }
        tune(to: max(0, min(1, t)), commit: true, slow: true)
        needle = nil
        return true
    }
}

/// Each knob one adjustable element, each button a button, each readout a value (§5.2).
private struct RadioControlAccess: ViewModifier {
    let c: RadioData.Control
    let spec: RadioSpec.Out
    let state: RadioSpec.State
    let step: (Int) -> Void
    let press: () -> Void

    func body(content: Content) -> some View {
        let o = spec.controls[c.id]
        if c.kind == "button", let b = spec.buttons[c.id] {
            content
                .accessibilityElement()
                .accessibilityLabel(b.text ?? "")
                .accessibilityAddTraits(b.down ? [.isButton, .isSelected] : .isButton)
                .accessibilityAction { press() }
                .accessibilityIdentifier("radio-control-\(c.id)")
        } else if let o, o.role == .readout || c.kind == "eye" || c.kind == "clock" {
            content
                .accessibilityElement()
                .accessibilityLabel(o.label ?? "")
                .accessibilityValue(c.kind == "clock" ? clockText : (o.valueText ?? ""))
                .accessibilityIdentifier("radio-control-\(c.id)")
        } else if let o, (c.verb == "power-volume" || c.verb == "power"), o.label != "Power and volume" {
            content
                .accessibilityElement()
                .accessibilityLabel(o.label ?? "Power")
                .accessibilityValue(o.valueText ?? "")
                .accessibilityAddTraits(o.detent == "on" ? [.isButton, .isSelected] : .isButton)
                .accessibilityAction { press() }
                .accessibilityIdentifier("radio-control-\(c.id)")
        } else if let o {
            content
                .accessibilityElement()
                .accessibilityLabel(o.label ?? "")
                .accessibilityValue(o.valueText ?? "")
                .accessibilityAdjustableAction { dir in step(dir == .increment ? 1 : -1) }
                .accessibilityAction { press() }
                .accessibilityIdentifier("radio-control-\(c.id)")
        } else {
            content.accessibilityHidden(true)
        }
    }

    private var clockText: String {
        let date = Calendar.current.date(bySettingHour: state.clock.h, minute: state.clock.m, second: 0, of: Date()) ?? Date()
        return date.formatted(date: .omitted, time: .shortened)
    }
}

private extension Array {
    subscript(safe i: Int) -> Element? { indices.contains(i) ? self[i] : nil }
}
