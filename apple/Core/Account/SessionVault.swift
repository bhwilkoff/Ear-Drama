import Foundation
import Security

/// Where the Worker's session pair lives. Tokens never touch UserDefaults or a
/// file (AGENTS.md: secrets never in cleartext on disk).
nonisolated protocol SessionVault: Sendable {
    func load() -> WorkerSession?
    func save(_ session: WorkerSession)
    func clear()
}

/// The Keychain, this device only, readable after the first unlock so a
/// background sync can refresh.
#if SHOTS
/// The capture build reads no keychain (tools/shots.json): its session is invented and kept in memory.
nonisolated struct KeychainVault: SessionVault {
    private static let memory = ShotsServer.sessionVault()
    func load() -> WorkerSession? { Self.memory.load() }
    func save(_ session: WorkerSession) { Self.memory.save(session) }
    func clear() { Self.memory.clear() }
}
#else
nonisolated struct KeychainVault: SessionVault {
    var service = "app.eardrama.session"
    var account = "worker"
    /// A test run keeps secrets in memory and never touches a keychain: a test Mac may
    /// have none, and one write then raises a dialog on the owner's screen (2027-01-01).
    static let underTests = ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] != nil
        || NSClassFromString("XCTestCase") != nil
    private static let testMemory = MemoryVault()

    private var query: [String: Any] {
        var q: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
        #if os(macOS)
        q[kSecUseDataProtectionKeychain as String] = true
        #endif
        return q
    }

    func load() -> WorkerSession? {
        if Self.underTests { return Self.testMemory.load() }
        var q = query
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: AnyObject?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
        return try? JSONDecoder().decode(WorkerSession.self, from: data)
    }

    func save(_ session: WorkerSession) {
        if Self.underTests { Self.testMemory.save(session); return }
        guard let data = try? JSONEncoder().encode(session) else { return }
        let update: [String: Any] = [
            kSecValueData as String: data,
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
        ]
        if SecItemUpdate(query as CFDictionary, update as CFDictionary) == errSecItemNotFound {
            var add = query
            add.merge(update) { $1 }
            SecItemAdd(add as CFDictionary, nil)
        }
    }

    func clear() {
        if Self.underTests { Self.testMemory.clear(); return }
        SecItemDelete(query as CFDictionary)
    }
}
#endif

/// For tests: the same contract with nothing persisted.
nonisolated final class MemoryVault: SessionVault, @unchecked Sendable {
    private let lock = NSLock()
    private var session: WorkerSession?

    init(_ session: WorkerSession? = nil) { self.session = session }

    func load() -> WorkerSession? { lock.withLock { session } }
    func save(_ session: WorkerSession) { lock.withLock { self.session = session } }
    func clear() { lock.withLock { session = nil } }
}
