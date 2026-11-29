import Foundation
import Observation
#if os(iOS)
import AVFoundation
#endif

/// The system's output volume, read only (RADIOS-DESIGN §4.3: an iOS app cannot set it, so the radio's volume knob
/// follows it). Observed only while someone holds `start()`; nil where it cannot be read (tvOS, the Mac reads the
/// player's own level instead).
@Observable
final class OutputVolume {
    static let shared = OutputVolume()

    private(set) var value: Double?
    @ObservationIgnored private var holders = 0
    #if os(iOS)
    @ObservationIgnored private var observation: NSKeyValueObservation?
    #endif

    func start() {
        holders += 1
        #if os(iOS)
        guard observation == nil else { return }
        let session = AVAudioSession.sharedInstance()
        value = Double(session.outputVolume)
        observation = session.observe(\.outputVolume, options: [.new]) { @Sendable [weak self] session, _ in
            let v = Double(session.outputVolume)
            Task { @MainActor in self?.value = v }
        }
        #endif
    }

    func stop() {
        holders = max(0, holders - 1)
        #if os(iOS)
        if holders == 0 { observation = nil }
        #endif
    }
}
