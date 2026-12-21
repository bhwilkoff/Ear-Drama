import Foundation
#if canImport(Darwin)
import Darwin
#endif
#if os(tvOS)
import UIKit
import ObjectiveC
#endif

/// APP_LAUNCH_DIAG=1 (a Release build reads it too, unlike the debug doors): the app writes one line per launch
/// and press stage to Library/Caches/launchdiag.log, each stamped with the milliseconds since the process
/// started, and plays muted. A harness pulls the file; nothing here reads the network or changes what is drawn.
/// Without the variable `mark` is a no-op.
nonisolated enum LaunchDiag {
    /// The variable, or a file `launchdiag.on` in Library/Caches (a harness copies it in), for a launch the system makes
    /// without an environment (a remote's launch_app).
    private static let mode: String = {
        if let value = ProcessInfo.processInfo.environment["APP_LAUNCH_DIAG"] { return value }
        guard let dir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first,
              let text = try? String(contentsOf: dir.appendingPathComponent("launchdiag.on"), encoding: .utf8) else { return "" }
        return text.trimmingCharacters(in: .whitespacesAndNewlines)
    }()
    static let enabled = ["1", "cold"].contains(mode)
    /// APP_LAUNCH_DIAG=cold: Home is read as a first-ever launch would find it, with no kept snapshot.
    static let coldHome = mode == "cold"

    private static let handle: FileHandle? = {
        guard enabled, let dir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first else { return nil }
        let url = dir.appendingPathComponent("launchdiag.log")
        try? Data().write(to: url)
        return try? FileHandle(forWritingTo: url)
    }()

    private static let started: Date? = {
        var info = kinfo_proc()
        var size = MemoryLayout<kinfo_proc>.stride
        var mib: [Int32] = [CTL_KERN, KERN_PROC, KERN_PROC_PID, getpid()]
        guard sysctl(&mib, 4, &info, &size, nil, 0) == 0 else { return nil }
        let t = info.kp_proc.p_un.__p_starttime
        return Date(timeIntervalSince1970: Double(t.tv_sec) + Double(t.tv_usec) / 1_000_000)
    }()

    private final class Last: @unchecked Sendable { var at = Date() }
    private static let lock = NSLock()

    static func mark(_ message: @autoclosure () -> String) {
        guard enabled, let handle else { return }
        let ms = Int((Date().timeIntervalSince(started ?? Date())) * 1000)
        lock.lock()
        defer { lock.unlock() }
        handle.write(Data("\(ms) \(message())\n".utf8))
    }

    /// Logs every gap over 150 ms between two ticks of the main run loop, so a stall shows as a line.
    static func watchMain() {
        guard enabled else { return }
        #if os(tvOS)
        watchPresses()
        NotificationCenter.default.addObserver(forName: UIFocusSystem.didUpdateNotification, object: nil, queue: .main) { note in
            let box = UncheckedNote(note)
            MainActor.assumeIsolated {
                let context = box.value.userInfo?[UIFocusSystem.focusUpdateContextUserInfoKey] as? UIFocusUpdateContext
                let item = context?.nextFocusedItem
                let label = (item as? UIView)?.accessibilityLabel ?? ""
                mark("focus.update \(item.map { String(describing: type(of: $0)) } ?? "nil") \(label)")
            }
        }
        #endif
        DispatchQueue.main.async {
            let last = Last()
            let timer = Timer(timeInterval: 0.05, repeats: true) { _ in
                let now = Date()
                let gap = now.timeIntervalSince(last.at)
                if gap > 0.15 { mark("main.stall \(Int(gap * 1000)) ms") }
                last.at = now
            }
            RunLoop.main.add(timer, forMode: .common)
        }
    }

    private struct UncheckedNote: @unchecked Sendable { let value: Notification; init(_ v: Notification) { value = v } }

    #if os(tvOS)
    /// Logs every remote press that reaches the window (before any view sees it), so a press the app never got can be told
    /// from one it got and did nothing with.
    private static func watchPresses() {
        let original = class_getInstanceMethod(UIWindow.self, #selector(UIWindow.sendEvent(_:)))
        guard let original else { return }
        let previous = method_getImplementation(original)
        typealias Send = @convention(c) (AnyObject, Selector, UIEvent) -> Void
        let call = unsafeBitCast(previous, to: Send.self)
        let block: @convention(block) (AnyObject, UIEvent) -> Void = { window, event in
            MainActor.assumeIsolated {
                if let presses = (event as? UIPressesEvent)?.allPresses {
                    for press in presses where press.phase != .stationary && press.phase != .changed {
                        mark("press.event \(press.type.rawValue) phase=\(press.phase.rawValue)")
                    }
                }
            }
            call(window, #selector(UIWindow.sendEvent(_:)), event)
        }
        method_setImplementation(original, imp_implementationWithBlock(block))
    }
    #endif
}
