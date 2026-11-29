import Foundation
import Observation

/// The radio switch on this device (RADIOS-DESIGN §8.3): `ed.radio.on`, `ed.radio.pin`, `ed.radio.last` in
/// UserDefaults, never synced; off by default. The APP_RADIO launch door (DEBUG) sets a choice for the run and writes
/// nothing, so a frame never changes the owner's own setting.
@Observable
final class RadioPrefs {
    static let shared = RadioPrefs()

    private(set) var prefs: RadioSpec.Prefs
    @ObservationIgnored private let defaults: UserDefaults
    @ObservationIgnored private let writes: Bool
    /// A live session's held set (§3.3), keyed by the session; in memory only.
    @ObservationIgnored var held: (session: String, radio: String, year: Int?)?

    init(defaults: UserDefaults = .standard, door: String? = LaunchDoors.current.radio) {
        self.defaults = defaults
        if let door, !door.isEmpty {
            writes = false
            prefs = door == "off" ? .init() : .init(on: true, pin: door == "match" ? "" : door, last: "")
        } else {
            writes = true
            prefs = .init(on: defaults.bool(forKey: RadioSpec.keys.on),
                          pin: defaults.string(forKey: RadioSpec.keys.pin) ?? "",
                          last: defaults.string(forKey: RadioSpec.keys.last) ?? "")
        }
    }

    /// The menu's value: off, match, or a radio id (§8.1).
    func choice(_ data: RadioData?) -> String { RadioSpec.choice(prefs, data: data) }

    /// Choosing anything but Off turns the radio on; it is the toggle and the pin in one control.
    func choose(_ value: String) {
        prefs.on = value != "off"
        if value != "off" { prefs.pin = value == "match" ? "" : value }
        held = nil
        save()
    }

    /// Every resolved radio writes `last` (§3.2).
    func shown(_ radio: String) {
        guard prefs.last != radio else { return }
        prefs.last = radio
        save()
    }

    private func save() {
        guard writes else { return }
        defaults.set(prefs.on, forKey: RadioSpec.keys.on)
        defaults.set(prefs.pin, forKey: RadioSpec.keys.pin)
        defaults.set(prefs.last, forKey: RadioSpec.keys.last)
    }
}
