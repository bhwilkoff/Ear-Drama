#if os(iOS) || os(macOS)
import AVFoundation
import Foundation
#if os(macOS)
import CoreAudio
#else
import UIKit
#endif

/// Where the device's sound goes (PLAYS-DESIGN §4.1 route check).
nonisolated enum AudioRoute: Equatable, Sendable {
    /// Wired, Bluetooth A2DP, or USB headphones.
    case headphones
    case speaker
    /// AirPlay is refused for recording: its delay can reach two seconds.
    case airPlay
}

/// What plays to the performer before their line.
nonisolated enum CueAudio: Sendable {
    case standIn(StandInAudio)
    case take(URL)
}

/// The recording device seam: the app's is one `AVAudioEngine`; the tests'
/// is a fake that plays nothing aloud and records nothing.
protocol LiveAudio: AnyObject {
    func outputRoute() -> AudioRoute
    func start() throws
    func play(_ cue: CueAudio) async
    /// Microphone chunks, mono at the take rate, delivered on the main actor.
    func beginCapture(_ onChunk: @escaping @MainActor @Sendable ([Float]) -> Void)
    func endCapture() -> MicrophoneCapture
    /// Ends whatever `play` is playing now, so its call returns (Run through's Pause).
    func stopPlayback()
    func stop()
    /// Told, on the main actor, when the microphone closes without the person's press: an interruption, a route or
    /// input that went away, the app leaving the front. The capture is already closed to new sound when it is called.
    func watch(_ onLoss: @escaping @MainActor (MicLoss) -> Void)
    /// The input in use, named as the system names it, for the microphone check (PLAYS-DESIGN §4.3 rule 3).
    func input() -> MicInput?
    /// Every input the person may choose between; empty where the system chooses (§4.3 rule 3: the Mac offers a menu).
    func inputs() -> [MicInput]
    /// Records from this input from now on.
    func useInput(_ key: String) throws
}

extension LiveAudio {
    func stopPlayback() {}
    func input() -> MicInput? { MicInput(key: "microphone", name: "Microphone") }
    func inputs() -> [MicInput] { [] }
    func useInput(_ key: String) throws {}
    func watch(_ onLoss: @escaping @MainActor (MicLoss) -> Void) {}
}

/// One engine, one clock (research 08a §4.2): a player node for human takes
/// and stand-in buffers, and a tap on the microphone. The output reaches the
/// performer's ears only; only the tap is ever written, and only as a take.
final class EngineLiveAudio: LiveAudio {
    private let engine = AVAudioEngine()
    private let player = AVAudioPlayerNode()
    private var sink: CaptureSink?
    private var running = false
    private var pending: PlaybackGate?
    private var onLoss: (@MainActor (MicLoss) -> Void)?
    /// A loss closed the open capture: its tap stays off until the next `beginCapture`.
    private var lost = false
    #if os(macOS)
    private var inputAtCapture: UInt32?
    /// The input chosen in the check, or nil for the system's default.
    private var chosenInput: AudioDeviceID?
    #endif
    nonisolated(unsafe) private var observers: [NSObjectProtocol] = []

    init() {
        engine.attach(player)
        engine.connect(player, to: engine.mainMixerNode, format: TakeAudio.format)
        // The mute door (APP_MUTE) silences every cue and take played back; the microphone is untouched.
        player.volume = SpeechMute.volume
        observeReconfiguration()
    }

    deinit {
        observers.forEach(NotificationCenter.default.removeObserver)
    }

    /// A take outlives a change of hardware under it (Decision 080: a fold never stops a take). When the input or
    /// output changes (a fold, a format), the engine stops itself and posts a configuration change; it restarts here
    /// and its tap goes back on the same capture, so the take holds what came before and after. A take does not
    /// outlive the microphone being taken away (research 11 E29, E32): an interruption, the input or the headphones
    /// going, the app leaving the front. Those close the capture and say so through `watch`, and nothing here opens
    /// it again; the engine comes back for the next press.
    private func observeReconfiguration() {
        let center = NotificationCenter.default
        observers.append(center.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: .main) {
            @Sendable [weak self] _ in
            MainActor.assumeIsolated { self?.reconfigured() }
        })
        #if os(iOS)
        observers.append(center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) {
            @Sendable [weak self] note in
            let type = (note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt).flatMap(AVAudioSession.InterruptionType.init)
            MainActor.assumeIsolated {
                if type == .began {
                    self?.lose(.interrupted)
                } else if type == .ended {
                    try? AVAudioSession.sharedInstance().setActive(true)
                    self?.resume()
                }
            }
        })
        observers.append(center.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) {
            @Sendable [weak self] note in
            let reason = (note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt).flatMap(AVAudioSession.RouteChangeReason.init)
            let before = note.userInfo?[AVAudioSessionRouteChangePreviousRouteKey] as? AVAudioSessionRouteDescription
            let inputsBefore = before?.inputs.map(\.uid) ?? []
            let headphonesBefore = before.map { EngineLiveAudio.hasHeadphones($0) } ?? false
            MainActor.assumeIsolated {
                guard reason == .oldDeviceUnavailable, let self else { return }
                let now = AVAudioSession.sharedInstance().currentRoute
                if MicWatch.routeLost(inputsBefore: inputsBefore, inputsNow: now.inputs.map(\.uid),
                                      headphonesBefore: headphonesBefore, headphonesNow: EngineLiveAudio.hasHeadphones(now)) {
                    self.lose(.stopped)
                }
            }
        })
        observers.append(center.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: .main) {
            @Sendable [weak self] _ in
            MainActor.assumeIsolated { self?.lose(.stopped) }
        })
        observers.append(center.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) {
            @Sendable [weak self] _ in
            MainActor.assumeIsolated { self?.lose(.stopped) }
        })
        #endif
    }

    #if os(iOS)
    nonisolated private static func hasHeadphones(_ route: AVAudioSessionRouteDescription) -> Bool {
        route.outputs.contains { [.headphones, .bluetoothA2DP, .usbAudio].contains($0.portType) }
    }
    #endif

    func watch(_ onLoss: @escaping @MainActor (MicLoss) -> Void) {
        self.onLoss = onLoss
    }

    /// The microphone is gone from the take: its tap comes off now (what it heard stays for `endCapture`), and the
    /// session is told.
    private func lose(_ loss: MicLoss) {
        guard running else { return }
        if sink != nil {
            lost = true
            engine.inputNode.removeTap(onBus: 0)
        }
        onLoss?(loss)
    }

    private func reconfigured() {
        #if os(macOS)
        if sink != nil, !lost, MicWatch.inputLost(atCapture: inputAtCapture, now: MacInput.current()) {
            lose(.stopped)
        }
        #endif
        resume()
    }

    /// Puts a stopped engine back as it was: the player connected, the tap on the microphone in its new format
    /// feeding the capture already open (never one a loss closed), the engine running, a cue playing on.
    private func resume() {
        guard running, !engine.isRunning else { return }
        let playing = player.isPlaying
        engine.connect(player, to: engine.mainMixerNode, format: TakeAudio.format)
        if let sink, !lost {
            let input = engine.inputNode
            let format = input.outputFormat(forBus: 0)
            guard CaptureFormat.usable(sampleRate: format.sampleRate, channels: format.channelCount) else {
                lose(.stopped)
                return
            }
            sink.retarget(from: format)
            input.removeTap(onBus: 0)
            input.installTap(onBus: 0, bufferSize: 2048, format: format, block: sink.block)
        }
        engine.prepare()
        do {
            try engine.start()
            if playing { player.play() }
        } catch {
            print("[LiveAudio] restart after a reconfiguration failed: \(error)")
        }
    }

    /// A press finds the engine stopped (an interruption whose end never came): it starts again for this press.
    private func revive() {
        guard running, !engine.isRunning else { return }
        #if os(iOS)
        try? AVAudioSession.sharedInstance().setActive(true)
        #endif
        resume()
    }

    func outputRoute() -> AudioRoute {
        #if os(iOS)
        let outputs = AVAudioSession.sharedInstance().currentRoute.outputs.map(\.portType)
        if outputs.contains(.airPlay) { return .airPlay }
        if outputs.contains(where: { [.headphones, .bluetoothA2DP, .usbAudio].contains($0) }) { return .headphones }
        return .speaker
        #else
        return MacOutputRoute.current()
        #endif
    }

    func start() throws {
        guard !running else { return }
        #if os(iOS)
        let session = AVAudioSession.sharedInstance()
        // A2DP for headphone output, never HFP: a hands-free microphone is
        // narrowband, and HFP would win the route if both were allowed (§4.3).
        try session.setCategory(.playAndRecord, mode: .default, options: [.allowBluetoothA2DP, .defaultToSpeaker])
        try session.setPreferredIOBufferDuration(0.01)
        try session.setActive(true)
        #endif
        // The input node is touched before the engine starts, so the engine builds its input with the session's
        // hardware format; touched after, it reads 2 ch at 0 Hz and a tap on it aborts the app.
        _ = engine.inputNode.outputFormat(forBus: 0)
        engine.prepare()
        try engine.start()
        running = true
    }

    func input() -> MicInput? {
        #if os(iOS)
        return AVAudioSession.sharedInstance().currentRoute.inputs.first.map { MicInput(key: $0.uid, name: $0.portName) }
        #else
        return (chosenInput ?? MacInput.current()).map { MicInput(key: String($0), name: MacInput.name($0)) }
        #endif
    }

    func inputs() -> [MicInput] {
        #if os(macOS)
        return MacInput.devices()
        #else
        return []
        #endif
    }

    func useInput(_ key: String) throws {
        #if os(macOS)
        guard var device = AudioDeviceID(key), let unit = engine.inputNode.audioUnit else { return }
        let wasRunning = engine.isRunning
        engine.stop()
        let status = AudioUnitSetProperty(unit, kAudioOutputUnitProperty_CurrentDevice, kAudioUnitScope_Global, 0, &device,
                                          UInt32(MemoryLayout<AudioDeviceID>.size))
        guard status == noErr else { throw NSError(domain: NSOSStatusErrorDomain, code: Int(status)) }
        chosenInput = device
        engine.prepare()
        if wasRunning { try engine.start() }
        #endif
    }

    func play(_ cue: CueAudio) async {
        let buffer: AVAudioPCMBuffer?
        switch cue {
        case let .standIn(audio):
            buffer = TakeAudio.buffer(audio.samples, format: TakeAudio.format)
        case let .take(url):
            buffer = (try? TakeAudio.read(url)).flatMap { TakeAudio.buffer($0.samples, format: TakeAudio.format) }
        }
        guard running, let buffer else { return }
        revive()
        if !player.isPlaying { player.play() }
        let gate = PlaybackGate()
        pending = gate
        await withCheckedContinuation { (done: CheckedContinuation<Void, Never>) in
            gate.arm(done)
            player.scheduleBuffer(buffer, at: nil, options: [], completionCallbackType: .dataPlayedBack) { @Sendable _ in
                gate.finish()
            }
        }
    }

    func beginCapture(_ onChunk: @escaping @MainActor @Sendable ([Float]) -> Void) {
        guard running else { return }
        revive()
        lost = false
        #if os(macOS)
        inputAtCapture = MacInput.current()
        #endif
        let input = engine.inputNode
        var format = input.outputFormat(forBus: 0)
        if !CaptureFormat.usable(sampleRate: format.sampleRate, channels: format.channelCount) {
            engine.stop()
            engine.prepare()
            try? engine.start()
            format = input.outputFormat(forBus: 0)
        }
        guard CaptureFormat.usable(sampleRate: format.sampleRate, channels: format.channelCount) else {
            onLoss?(.stopped)
            return
        }
        let sink = CaptureSink(from: format, onChunk: onChunk)
        self.sink = sink
        input.removeTap(onBus: 0)
        input.installTap(onBus: 0, bufferSize: 2048, format: format, block: sink.block)
    }

    func endCapture() -> MicrophoneCapture {
        engine.inputNode.removeTap(onBus: 0)
        let samples = sink?.drain() ?? []
        sink = nil
        lost = false
        return MicrophoneCapture(samples: samples, sampleRate: TakeAudio.sampleRate)
    }

    func stopPlayback() {
        pending?.finish()
        player.stop()
    }

    func stop() {
        guard running else { return }
        engine.inputNode.removeTap(onBus: 0)
        player.stop()
        engine.stop()
        running = false
        #if os(iOS)
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        #endif
    }
}

/// One cue's playback ends once: when the buffer has played, or when Pause stops it first.
private nonisolated final class PlaybackGate: @unchecked Sendable {
    private let lock = NSLock()
    private var done: CheckedContinuation<Void, Never>?
    private var finished = false

    func arm(_ continuation: CheckedContinuation<Void, Never>) {
        lock.lock()
        if finished {
            lock.unlock()
            continuation.resume()
        } else {
            done = continuation
            lock.unlock()
        }
    }

    func finish() {
        lock.lock()
        finished = true
        let continuation = done
        done = nil
        lock.unlock()
        continuation?.resume()
    }
}

/// The microphone tap's buffer, filled on the audio thread and drained on the
/// main actor. It converts the hardware format to mono at the take rate. One
/// capture outlives a reconfiguration: `retarget` swaps the converter for the
/// new hardware format and keeps every sample already heard.
nonisolated final class CaptureSink: @unchecked Sendable {
    private let lock = NSLock()
    private var samples: [Float] = []
    private var converter: AVAudioConverter?
    private var inFormat: AVAudioFormat
    private let onChunk: @MainActor @Sendable ([Float]) -> Void

    init(from format: AVAudioFormat, onChunk: @escaping @MainActor @Sendable ([Float]) -> Void) {
        inFormat = format
        converter = AVAudioConverter(from: format, to: TakeAudio.format)
        self.onChunk = onChunk
    }

    var block: AVAudioNodeTapBlock {
        { @Sendable [self] buffer, _ in self.receive(buffer) }
    }

    private var currentFormat: AVAudioFormat {
        lock.lock()
        defer { lock.unlock() }
        return inFormat
    }

    /// The hardware changed under an open capture (a fold, a headset): convert from its new format from here on.
    func retarget(from format: AVAudioFormat) {
        lock.lock()
        defer { lock.unlock() }
        guard format != inFormat else { return }
        inFormat = format
        converter = AVAudioConverter(from: format, to: TakeAudio.format)
    }

    func receive(_ buffer: AVAudioPCMBuffer) {
        // A buffer in a format the converter was not made for retargets it rather than being lost.
        if buffer.format != currentFormat { retarget(from: buffer.format) }
        lock.lock()
        let converter = converter, inFormat = inFormat
        lock.unlock()
        guard let converter else { return }
        let capacity = AVAudioFrameCount(Double(buffer.frameLength) * TakeAudio.sampleRate / inFormat.sampleRate) + 64
        guard let out = AVAudioPCMBuffer(pcmFormat: TakeAudio.format, frameCapacity: capacity) else { return }
        let feed = TapInput(buffer)
        var error: NSError?
        converter.convert(to: out, error: &error, withInputFrom: feed.block)
        guard error == nil, out.frameLength > 0 else { return }
        let chunk = Array(UnsafeBufferPointer(start: out.floatChannelData![0], count: Int(out.frameLength)))
        lock.lock()
        samples += chunk
        lock.unlock()
        let deliver = onChunk
        Task { @MainActor in deliver(chunk) }
    }

    func drain() -> [Float] {
        lock.lock()
        defer { lock.unlock() }
        let out = samples
        samples = []
        return out
    }
}

/// One tap buffer for the converter, then "no data for now" (the stream goes on).
private nonisolated final class TapInput: @unchecked Sendable {
    private var buffer: AVAudioPCMBuffer?
    init(_ buffer: AVAudioPCMBuffer) { self.buffer = buffer }

    var block: AVAudioConverterInputBlock {
        { @Sendable [self] _, status in
            if let buffer = self.buffer {
                self.buffer = nil
                status.pointee = .haveData
                return buffer
            }
            status.pointee = .noDataNow
            return nil
        }
    }
}

#if os(macOS)
/// The Mac's default output device, read from Core Audio: built-in headphones
/// (the data source reads 'hdpn'), USB or Bluetooth count as headphones.
nonisolated enum MacOutputRoute {
    static func current() -> AudioRoute {
        var device = AudioDeviceID(0)
        guard get(AudioObjectID(kAudioObjectSystemObject), kAudioHardwarePropertyDefaultOutputDevice,
                  kAudioObjectPropertyScopeGlobal, &device) else { return .speaker }
        var transport: UInt32 = 0
        guard get(device, kAudioDevicePropertyTransportType, kAudioObjectPropertyScopeGlobal, &transport) else {
            return .speaker
        }
        switch transport {
        case kAudioDeviceTransportTypeAirPlay: return .airPlay
        case kAudioDeviceTransportTypeUSB, kAudioDeviceTransportTypeBluetooth, kAudioDeviceTransportTypeBluetoothLE:
            return .headphones
        case kAudioDeviceTransportTypeBuiltIn:
            var source: UInt32 = 0
            let headphones: UInt32 = 0x6864_706E  // 'hdpn'
            return get(device, kAudioDevicePropertyDataSource, kAudioDevicePropertyScopeOutput, &source)
                && source == headphones ? .headphones : .speaker
        default: return .speaker
        }
    }

    /// Every property read here is a UInt32 (an AudioDeviceID is one too).
    fileprivate static func get(_ object: AudioObjectID, _ selector: AudioObjectPropertySelector,
                            _ scope: AudioObjectPropertyScope, _ value: inout UInt32) -> Bool {
        var address = AudioObjectPropertyAddress(mSelector: selector, mScope: scope,
                                                 mElement: kAudioObjectPropertyElementMain)
        var size = UInt32(MemoryLayout<UInt32>.size)
        return AudioObjectGetPropertyData(object, &address, 0, nil, &size, &value) == noErr
    }
}

/// The Mac's default input device, to tell a take's microphone going away from a change of format.
nonisolated enum MacInput {
    static func current() -> UInt32? {
        var device = AudioDeviceID(0)
        guard MacOutputRoute.get(AudioObjectID(kAudioObjectSystemObject), kAudioHardwarePropertyDefaultInputDevice,
                                 kAudioObjectPropertyScopeGlobal, &device), device != 0 else { return nil }
        return device
    }

    static func name(_ device: AudioDeviceID) -> String {
        var address = AudioObjectPropertyAddress(mSelector: kAudioObjectPropertyName, mScope: kAudioObjectPropertyScopeGlobal,
                                                 mElement: kAudioObjectPropertyElementMain)
        var name: Unmanaged<CFString>?
        var size = UInt32(MemoryLayout<Unmanaged<CFString>?>.size)
        guard AudioObjectGetPropertyData(device, &address, 0, nil, &size, &name) == noErr, let name else { return "Microphone" }
        return name.takeRetainedValue() as String
    }

    /// Every device that has an input stream, for the check's menu.
    static func devices() -> [MicInput] {
        var address = AudioObjectPropertyAddress(mSelector: kAudioHardwarePropertyDevices, mScope: kAudioObjectPropertyScopeGlobal,
                                                 mElement: kAudioObjectPropertyElementMain)
        var size: UInt32 = 0
        let system = AudioObjectID(kAudioObjectSystemObject)
        guard AudioObjectGetPropertyDataSize(system, &address, 0, nil, &size) == noErr else { return [] }
        var ids = [AudioDeviceID](repeating: 0, count: Int(size) / MemoryLayout<AudioDeviceID>.size)
        guard AudioObjectGetPropertyData(system, &address, 0, nil, &size, &ids) == noErr else { return [] }
        return ids.compactMap { id in
            var config = AudioObjectPropertyAddress(mSelector: kAudioDevicePropertyStreamConfiguration,
                                                    mScope: kAudioDevicePropertyScopeInput,
                                                    mElement: kAudioObjectPropertyElementMain)
            var bytes: UInt32 = 0
            guard AudioObjectGetPropertyDataSize(id, &config, 0, nil, &bytes) == noErr, bytes > 0 else { return nil }
            let raw = UnsafeMutableRawPointer.allocate(byteCount: Int(bytes), alignment: MemoryLayout<AudioBufferList>.alignment)
            defer { raw.deallocate() }
            guard AudioObjectGetPropertyData(id, &config, 0, nil, &bytes, raw) == noErr else { return nil }
            let list = UnsafeMutableAudioBufferListPointer(raw.assumingMemoryBound(to: AudioBufferList.self))
            guard list.contains(where: { $0.mNumberChannels > 0 }) else { return nil }
            return MicInput(key: String(id), name: name(id))
        }
    }
}
#endif
#endif

/// An input node that reports no rate or no channels cannot take a tap: `installTap` raises an Objective-C exception
/// no Swift code can catch, and the app is gone (iPhone 12, 2026-12-19, the first Start Recording after the
/// microphone was allowed).
nonisolated enum CaptureFormat {
    static func usable(sampleRate: Double, channels: UInt32) -> Bool { sampleRate > 0 && channels > 0 }
}
