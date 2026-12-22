import SwiftUI
#if os(iOS)
import UIKit
#endif

/// APP_NAV_DIAG=1: one line per navigation event in Library/Caches/navdiag.log, stamped with seconds since the first
/// line: every change to a tab's stack (and who made it), the selected tab, the pages of the make flow appearing and
/// disappearing, the production store's writes, and the keyboard. Nothing here changes what is drawn. Without the
/// variable `mark` is a no-op.
nonisolated enum NavDiag {
    static let enabled = ProcessInfo.processInfo.environment["APP_NAV_DIAG"] == "1"

    private static let lock = NSLock()
    private static let t0 = Date()
    /// Each launch starts the file again.
    private static let fresh: Bool = {
        guard let dir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first else { return false }
        try? Data().write(to: dir.appendingPathComponent("navdiag.log"))
        return true
    }()

    static func mark(_ line: @autoclosure () -> String) {
        guard enabled, let dir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first else { return }
        let text = String(format: "%7.2f %@\n", Date().timeIntervalSince(t0), line())
        lock.lock(); defer { lock.unlock() }
        _ = fresh
        let url = dir.appendingPathComponent("navdiag.log")
        if let h = try? FileHandle(forWritingTo: url) {
            _ = try? h.seekToEnd(); try? h.write(contentsOf: Data(text.utf8)); try? h.close()
        } else {
            try? Data(text.utf8).write(to: url)
        }
    }

    /// The caller's frames, the system's frames trimmed to their symbol, for a write whose author is the question.
    static func stack(_ n: Int = 18) -> String {
        Thread.callStackSymbols.dropFirst(2).prefix(n).map { frame in
            let parts = frame.split(separator: " ", omittingEmptySubsequences: true)
            return parts.count > 3 ? "\(parts[1]):\(parts[3...].prefix(1).joined())" : frame
        }.joined(separator: " < ")
    }
}

extension View {
    /// Marks this page's appear and disappear in the navigation log (APP_NAV_DIAG=1); otherwise nothing.
    @ViewBuilder func navDiag(_ name: String) -> some View {
        if NavDiag.enabled {
            onAppear { NavDiag.mark("appear \(name)") }.onDisappear { NavDiag.mark("disappear \(name)") }
        } else {
            self
        }
    }
}

#if os(iOS)
extension NavDiag {
    /// The keyboard's show and hide, once per process.
    @MainActor static func watchKeyboard() {
        guard enabled, !watching else { return }
        watching = true
        for name in [UIResponder.keyboardWillShowNotification, UIResponder.keyboardDidShowNotification,
                     UIResponder.keyboardWillHideNotification] {
            NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { _ in mark("keyboard \(name.rawValue)") }
        }
    }

    @MainActor private static var watching = false
}
#endif
