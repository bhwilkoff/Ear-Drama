#if os(tvOS)
import SwiftUI

// Shared ear dramas on the Apple TV (PLAYS-DESIGN §11.7 rule 12, tvOS-DESIGN
// §4.12): listen and report, nothing else. The TV records, claims, invites,
// and publishes nothing; the takes it fetches live in Caches only.

/// A shared production pushed from Library.
struct SharedPlayRoute: Hashable {
    let id: String
    let title: String
}

/// Library's Ear dramas, signed in: the shared productions this person is in.
struct SharedEarDramasSection_tvOS: View {
    @Environment(AccountStore.self) private var account
    @Environment(CatalogStore.self) private var catalog
    @State private var rows: [RemoteProduction]?
    @State private var refusal: String?
    @State private var load = 0
    /// Set when the list has something to show (rows or a refusal), so Library draws no empty state above it.
    var shows: Binding<Bool> = .constant(false)

    var body: some View {
        VStack(alignment: .leading, spacing: TV.rowGap) {
            if account.isSignedIn && (refusal != nil || !(rows ?? []).isEmpty) {
                Section("Ear dramas") {
                    if let refusal {
                        Label(catalog.isOnline ? refusal : Connectivity.offlineLine, systemImage: "exclamationmark.triangle")
                            .foregroundStyle(Color.semanticError)
                        Button("Try Again") { load += 1 }
                    } else if let rows {
                        ForEach(rows) { row in
                            NavigationLink(value: SharedPlayRoute(id: row.id, title: row.title)) {
                                Text(row.title).font(TypeRamp.bodyStrong)
                            }
                        }
                    }
                }
            }
        }
        .task(id: "\(account.isSignedIn)#\(load)") {
            guard account.isSignedIn else { return }
            guard !LaunchDoors.current.emptyLibrary else { rows = []; return }
            do {
                let list = try await WorkerPlays(api: .shared).list()
                rows = list.sorted { ($0.updatedAt ?? 0) > ($1.updatedAt ?? 0) }
                refusal = nil
                shows.wrappedValue = !(rows ?? []).isEmpty
            } catch {
                refusal = PlaysShare.line(error)
                shows.wrappedValue = true
            }
        }
    }
}

/// One shared production at ten feet: Listen Through, the parts, People.
struct SharedPlayScreen_tvOS: View {
    let route: SharedPlayRoute
    @Environment(CatalogStore.self) private var catalog
    @Environment(\.scenePhase) private var scenePhase
    @State private var rec: SharedRecord?
    @State private var refusal: String?
    @State private var line: String?
    @State private var load = 0
    @State private var fetching = false
    @State private var live = LiveListenThrough.system()
    @State private var reporting: SharedRecord.Member?
    @State private var blocking: SharedRecord.Member?
    @FocusState private var listenFocused: Bool

    /// The play at the revision the production was cast from: the published library's, else the bundle's.
    @State private var script: PlayScript?
    @State private var scriptLine: String?
    @State private var scriptLoading = false
    private let api = WorkerPlays(api: .shared)
    private var me: String? { APIClient.shared.storedSession()?.userId }

    var body: some View {
        Group {
            if let rec {
                content(rec)
            } else if let refusal {
                EmptyState(catalog.isOnline ? refusal : Connectivity.offlineLine, systemImage: "exclamationmark.triangle",
                           action: .init(title: "Try Again") { load += 1 })
            } else {
                ProgressView()
            }
        }
        .task(id: load) { await read() }
        .task(id: "\(rec?.scriptID ?? "")#\(rec?.scriptRevision ?? "")#\(load)") { await readScript() }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active, !live.isRunning { load += 1 }
        }
        .onDisappear { live.stop() }
    }

    @ViewBuilder private func content(_ rec: SharedRecord) -> some View {
        List {
            Section {
                Text(rec.title).font(TypeRamp.pageTitle)
                if let script, PlaysShare.complete(rec, script), PlaysShare.archiveLine(rec) == nil {
                    Text("Recorded").foregroundStyle(Color.brandTextMuted)
                }
                if let script {
                    Button {
                        if live.isRunning { live.stop() } else { Task { await listen(rec, script) } }
                    } label: {
                        Label(live.isRunning ? "Stop" : "Listen Through", systemImage: live.isRunning ? "stop.fill" : "play.fill")
                    }
                    .focused($listenFocused)
                    .disabled(fetching)
                    .accessibilityIdentifier("shared-listen")
                    if fetching { ProgressView() }
                    if let entry = live.current { ReadAlongPanel_tvOS(lineID: entry.lineID, deviceVoice: entry.isDeviceVoice, script: script) }
                } else if scriptLoading {
                    ProgressView()
                } else {
                    Text(scriptLine ?? PlaysShare.line(PlaysRefusal.code("revision_mismatch"))).foregroundStyle(Color.brandTextMuted)
                }
                if let archive = PlaysShare.archiveLine(rec) {
                    switch archive {
                    case let .waiting(text): Text(verbatim: text).foregroundStyle(Color.brandTextMuted)
                    case .published: Text("On archive.org").foregroundStyle(Color.brandTextMuted)
                    case let .failed(reason): Text(verbatim: reason).foregroundStyle(Color.semanticError)
                    }
                }
                if rec.hiddenTakes > 0 {
                    Text(rec.hiddenTakes == 1 ? "1 take is hidden from you." : "\(rec.hiddenTakes) takes are hidden from you.")
                        .foregroundStyle(Color.brandTextMuted)
                }
                if let line {
                    Label(line, systemImage: "exclamationmark.triangle").foregroundStyle(Color.semanticError)
                }
                if !catalog.isOnline { OfflineNotice() }
            }
            if let script {
                Section("Parts") {
                    ForEach(PlaysShare.castParts(script, rec)) { part in
                        VStack(alignment: .leading, spacing: Spacing.s1) {
                            Text(part.title).font(TypeRamp.bodyStrong)
                            Text(SharedListen.status(rec, part, script: script)).font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
                        }
                        .focusable()
                    }
                }
                .focusSection()
            }
            Section("People") {
                ForEach(rec.members) { member in
                    PersonRow_tvOS(member: member, me: me, report: { reporting = member }, block: { blocking = member })
                }
            }
            .focusSection()
        }
        .defaultFocus($listenFocused, true)
        .confirmationDialog("Report", isPresented: Binding(get: { reporting != nil }, set: { if !$0 { reporting = nil } }),
                            presenting: reporting) { member in
            ForEach(ReportReason.forTakes) { reason in
                Button(reason.title) { Task { await report(member, reason) } }
            }
            Button("Cancel", role: .cancel) {}
        }
        .confirmationDialog("Block \(blocking?.displayName ?? "No name")?",
                            isPresented: Binding(get: { blocking != nil }, set: { if !$0 { blocking = nil } }),
                            presenting: blocking) { member in
            Button("Block", role: .destructive) { Task { await block(member) } }
            Button("Cancel", role: .cancel) {}
        } message: { _ in
            Text("You will no longer hear their takes.")
        }
    }

    // MARK: The Worker and the cache

    private func read() async {
        do {
            rec = try await api.get(route.id)
            refusal = nil
        } catch {
            if rec == nil { refusal = PlaysShare.line(error) } else { line = PlaysShare.line(error) }
        }
    }

    private func readScript() async {
        guard let rec else { return }
        if let have = script, have.id == rec.scriptID, have.revision == rec.scriptRevision { return }
        script = nil
        scriptLine = nil
        scriptLoading = true
        defer { scriptLoading = false }
        do {
            if PlayScript.isOwnID(rec.scriptID) {
                script = try await OwnShare.resolve(id: rec.scriptID, revision: rec.scriptRevision, who: .member(pid: rec.id), fit: OwnShare.Fit.record(rec))
            } else {
                script = try await LibraryScripts.script(id: rec.scriptID, revision: rec.scriptRevision)
                if script == nil { scriptLine = PlaysShare.line(PlaysRefusal.code("revision_mismatch")) }
            }
        } catch is CancellationError {
        } catch {
            scriptLine = PlaysShare.line(error)
        }
    }

    private var folder: URL {
        URL.cachesDirectory.appending(path: "SharedPlays", directoryHint: .isDirectory)
            .appending(path: route.id, directoryHint: .isDirectory)
    }

    /// Take id to cached file name, read from the folder.
    private func cached() -> [String: String] {
        let names = (try? FileManager.default.contentsOfDirectory(atPath: folder.path(percentEncoded: false))) ?? []
        var out: [String: String] = [:]
        for name in names where name.hasPrefix("m-") {
            out[String(name.dropFirst(2).split(separator: ".").first ?? "")] = name
        }
        return out
    }

    private func listen(_ rec: SharedRecord, _ script: PlayScript) async {
        line = nil
        fetching = true
        let files = cached()
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            // No route serves another person's take (Decision 082); the TV plays what is on it and the voice reads the rest.
        } catch {
            line = PlaysShare.line(error)
        }
        fetching = false
        let plan = SharedListen.plan(rec, script: script, files: files)
        live.setCast(.production(rec.id, script: script))
        live.speed = ReadAlong.savedSpeed()
        await live.run(plan) { folder.appending(path: $0.file) }
    }

    private func report(_ member: SharedRecord.Member, _ reason: ReportReason) async {
        do {
            try await api.report(route.id, takeID: nil, userID: member.userID, reason: reason, note: nil)
            load += 1
        } catch { line = PlaysShare.line(error) }
    }

    private func block(_ member: SharedRecord.Member) async {
        do {
            try await api.block(member.userID)
            live.stop()
            load += 1
        } catch { line = PlaysShare.line(error) }
    }
}

/// The read-along panel (PLAYS-DESIGN §2.11 rule 10, tvOS-DESIGN §4.13): the line heard with one before and one after,
/// the speaker in the part's hue, "Device voice" when the device reads it. Body 29 pt or larger, no marks, no
/// recording, never focusable: focus stays on the transport.
struct ReadAlongPanel_tvOS: View {
    let lineID: String
    let deviceVoice: Bool
    let script: PlayScript

    var body: some View {
        let panel = ReadAlong.panel(script.lines, around: lineID)
        VStack(alignment: .leading, spacing: Spacing.s3) {
            if let before = panel.before { row(before, now: false) }
            if let current = panel.current { row(current, now: true) }
            if let after = panel.after { row(after, now: false) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("read-along-panel")
    }

    private func row(_ line: ScriptLine, now: Bool) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s1) {
            HStack(spacing: Spacing.s2) {
                Text(line.part.title)
                    .font(TypeRamp.bodyStrong)
                    .foregroundStyle(Color.genre(script.partHue(line.part)) ?? Color.brandTextMuted)
                if now, deviceVoice {
                    Text("Device voice").font(TypeRamp.body).foregroundStyle(Color.brandTextMuted)
                }
            }
            Text(line.spokenText)
                .font(now ? TypeRamp.bodyStrong : TypeRamp.body)
                .foregroundStyle(now ? Color.brandText : Color.brandTextMuted)
        }
    }
}

/// A member by display name, with "You" and "Director" as tags; Report and
/// Block for everyone else (guideline 1.2).
private struct PersonRow_tvOS: View {
    let member: SharedRecord.Member
    let me: String?
    let report: () -> Void
    let block: () -> Void

    var body: some View {
        let tag = member.userID == me ? "You" : member.director ? "Director" : nil
        HStack(spacing: Spacing.s4) {
            VStack(alignment: .leading, spacing: Spacing.s1) {
                Text(member.displayName ?? "No name").font(TypeRamp.bodyStrong)
                if let tag { Text(tag).font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted) }
            }
            Spacer()
            if member.userID != me {
                Button("Report", action: report)
                Button("Block", action: block)
            }
        }
        .focusSection()
    }
}
#endif
