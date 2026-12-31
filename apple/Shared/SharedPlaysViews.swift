#if os(iOS) || os(macOS)
import SwiftUI

// Shared ear dramas, phase 2 (PLAYS-DESIGN §11.7; iOS-DESIGN §4.12a,
// macOS-DESIGN §4.5a). The verbs are PlaysShare's; these views only offer
// them, with the web's words. The TV offers none of it.

// MARK: - The cast sheet's sharing rows

/// Invite, signed out: the refusal and the platform's sign-in, asked for when the person presses Invite, so the
/// cast sheet's first screen is the parts (PLAYS-DESIGN §2.3 casting row: Take Part leads, Invite outlined).
struct InviteSignInSheet: View {
    @Environment(AccountStore.self) private var account
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            VStack(spacing: Spacing.s4) {
                Text("Inviting needs an account.")
                SignInButtons()
            }
            .padding(Spacing.s6)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
        }
        #if os(macOS)
        .frame(minWidth: 360, minHeight: 240)
        #else
        .presentationDetents([.medium])
        .modifier(SheetGround())
        #endif
        .onChange(of: account.isSignedIn) { _, signedIn in if signedIn { dismiss() } }
        .accessibilityIdentifier("invite-sign-in")
    }
}

/// Above the parts: Invite, and for a shared ear drama People
/// and the facts the Worker gives. Publish asks the CC0 consent first (`ConsentSheet`).
struct SharedProductionSection: View {
    let production: Production
    let script: PlayScript
    @Environment(PlaysLibrary.self) private var plays
    @Environment(SharedPlays.self) private var shared
    @Environment(AccountStore.self) private var account
    @State private var naming = false
    @State private var name = ""
    @State private var people = false
    @State private var consent: PlaysConsent?
    @State private var asking = false
    @State private var notNow = false
    @State private var age = AgeQuestion()
    @State private var deleting = false
    @State private var signingIn = false
    @State private var sharing: InviteLink?
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        if account.status != .unavailable {
            Section {
                if let rec = shared.record(for: production, in: plays.store) {
                    sharedRows(rec)
                } else if plays.store.share(production.id) != nil {
                    ProgressView()
                } else if account.isSignedIn {
                    Button {
                        age.ask {
                            name = ""
                            naming = true
                        }
                    } label: {
                        Label("Invite", systemImage: "envelope")
                    }
                    .buttonStyle(.play(.way))
                    if script.isOwn { Text(OwnShare.readers).font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted) }
                } else {
                    VStack(alignment: .leading, spacing: Spacing.s2) {
                        Button("Invite") { signingIn = true }
                            .buttonStyle(.play(.way))
                        Text("Inviting needs an account.").font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
                        if script.isOwn { Text(OwnShare.readers).font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted) }
                    }
                }
                if let refusal = shared.refusal(production.id) {
                    Label(refusal, systemImage: "exclamationmark.triangle").foregroundStyle(Color.semanticError)
                }
            }
            .disabled(shared.busy.contains(production.id))
            .sheet(isPresented: $signingIn) { InviteSignInSheet() }
            .ageQuestion(age)
            .alert("Invite", isPresented: $naming) {
                TextField("Your name", text: $name)
                Button("Invite") {
                    Task {
                        await shared.share(production, script: script, store: plays.store, name: name, own: plays.own)
                        // One act (§2.15): the link is made with the share, unless an own script's text is still owed.
                        if let rec = shared.record(for: production, in: plays.store),
                           OwnShare.state(rec.ownScript, me: shared.userID).map({ $0.state == "kept" }) ?? true {
                            await shared.invite(production.id, store: plays.store)
                            present(shared.lastInvite[production.id])
                        }
                    }
                }
                Button("Cancel", role: .cancel) {}
            }
            .sheet(isPresented: $people) {
                PeopleSheet(production: production, script: script)
            }
            #if os(iOS)
            .sheet(item: $sharing) { link in
                ActivitySheet(items: [link.url]).presentationDetents([.medium, .large])
            }
            #endif
            .task { consent = await shared.consent() }
            .sheet(isPresented: $asking) {
                if let consent {
                    ConsentSheet(consent: consent, ownSounds: !SoundBoard.sources(production).own.isEmpty) {
                        Task { await shared.publish(production.id, store: plays.store, script: script, consent: consent) }
                    }
                }
            }
        }
    }

    /// The first Invite opens the system share sheet once the link is made; the link row stays when it is dismissed.
    private func present(_ invite: MadeInvite?) {
        #if os(iOS)
        if let invite { sharing = InviteLink(url: PlaysShare.inviteLink(invite.token)) }
        #endif
    }

    @ViewBuilder private func sharedRows(_ rec: SharedRecord) -> some View {
        let me = shared.userID
        // No invitation is made until an own script's text is there (docs/WORKER.md "Own scripts"): `kept`, or no own script at all.
        let ownState = OwnShare.state(rec.ownScript, me: me)
        if rec.director == me, ownState == nil || ownState?.state == "kept" {
            InviteRow(productionID: production.id, age: age, present: present)
        }
        if script.isOwn { OwnShareRows(production: production, script: script, rec: rec) }
        uploadRow(rec, me: me)
        Button {
            people = true
        } label: {
            Label("People", systemImage: "person.2")
        }
        if rec.hiddenTakes > 0 {
            Text(rec.hiddenTakes == 1 ? "1 take is hidden from you." : "\(rec.hiddenTakes) takes are hidden from you.")
                .foregroundStyle(Color.brandTextMuted)
        }
        if rec.director == me, rec.archive == nil {
            Button("Delete for Everyone", role: .destructive) { deleting = true }
                .confirmationDialog("Delete \(production.title) for everyone in it?", isPresented: $deleting, titleVisibility: .visible) {
                    Button("Delete for Everyone", role: .destructive) {
                        Task { if await shared.deleteForEveryone(production.id, store: plays.store) { dismiss() } }
                    }
                } message: {
                    Text("Its takes leave the server.")
                }
        }
        if let line = PlaysShare.archiveLine(rec) {
            archiveRow(line, rec)
        } else if shared.queued.contains(rec.id) {
            Text("Queued for archive.org").foregroundStyle(Color.brandTextMuted)
        } else if PlaysShare.needsMyConsent(rec, script, me) {
            if let consent, consent.publishes == true, !notNow {
                ConsentWords(text: consent.text)
                Button("I agree to publish my recording under CC0.") {
                    age.ask { Task { await shared.agree(production.id, store: plays.store, script: script, consent: consent) } }
                }
                .buttonStyle(.borderedProminent)
                .tint(Color.brandPrimary)
                Button("Not Now") { notNow = true }
            }
        } else if let why = OwnShare.neverPublishes(rec), rec.director == me, !script.isOwn {
            Text(verbatim: why).foregroundStyle(Color.brandTextMuted)
        } else if PlaysShare.canPublish(rec, script, me) {
            if consent?.publishes == true {
                ForEach(PlaysShare.performers(rec)) { m in
                    let agreed = m.consented == true
                    Label(m.displayName ?? "No name", systemImage: agreed ? "checkmark.circle.fill" : "circle")
                        .accessibilityValue(agreed ? "Agreed" : "Not yet")
                }
                Button {
                    age.ask { asking = true }
                } label: {
                    Label("Publish", systemImage: "tray.and.arrow.up")
                }
                .disabled(!PlaysShare.waitingOn(rec).isEmpty)
            } else if consent != nil {
                Text(PlaysShare.publishWaits).foregroundStyle(Color.brandTextMuted)
            }
        }
    }

    /// The archive.org job in essential words (rule 9): quiet while it waits, the item's link
    /// (the system opens it), or the Worker's reason with Publish Again.
    @ViewBuilder private func archiveRow(_ line: PlaysShare.ArchiveLine, _ rec: SharedRecord) -> some View {
        switch line {
        case let .waiting(text):
            Text(verbatim: text).foregroundStyle(Color.brandTextMuted)
        case let .published(url):
            if let url { Link("On archive.org", destination: url) } else { Text("On archive.org") }
        case let .failed(reason):
            Label(reason, systemImage: "exclamationmark.triangle").foregroundStyle(Color.semanticError)
            if PlaysShare.canPublishAgain(rec, shared.userID) {
                Button("Publish Again") {
                    Task { await shared.publishAgain(production.id, store: plays.store, script: script) }
                }
            }
        }
    }

    /// While the owner's switch is off, the warning stands before anyone records (§11.7 rule 5); a flagged take
    /// is never sent.
    @ViewBuilder private func uploadRow(_ rec: SharedRecord, me: String?) -> some View {
        if !PlaysShare.uploadsOpen(rec) {
            Label("Uploads are off.", systemImage: "exclamationmark.triangle").foregroundStyle(Color.semanticWarning)
        } else if PlaysShare.flagged(production, script, rec, me) > 0 {
            Label(PlaysShare.line(PlaysRefusal.code("bleed_flagged")), systemImage: "exclamationmark.triangle")
                .foregroundStyle(Color.semanticWarning)
        }
    }
}

// MARK: - Replace or remove a published line (P12, PLAYS-DESIGN §11.7 rule 13)

private struct Removal: Identifiable {
    var change: PlaysShare.Change
    var reason: String
    var id: String { change.id }
}

/// A performer's own lines of a published play offer Replace and Remove; the director's
/// every line offers Remove, and the director picks the reason. Removing asks first with
/// the system's confirmation; the action takes the error color, never red.
struct ChangeLinesSection: View {
    let production: Production
    let script: PlayScript
    let rec: SharedRecord
    let replace: (PartID, String) -> Void
    @Environment(PlaysLibrary.self) private var plays
    @Environment(SharedPlays.self) private var shared
    @State private var removing: Removal?

    var body: some View {
        let items = PlaysShare.changeableLines(rec, script, shared.userID)
        if !items.isEmpty {
            Section(rec.director == shared.userID ? "Lines" : "Your Lines") {
                ForEach(items) { item in
                    VStack(alignment: .leading, spacing: Spacing.s2) {
                        ScriptLineText(line: item.line)
                        if shared.removed.contains("\(rec.id) \(item.id)") {
                            Text("Removed").font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
                        } else {
                            HStack(spacing: Spacing.s4) {
                                if item.replace {
                                    Button("Replace") { replace(item.line.part, item.id) }
                                }
                                remove(item)
                            }
                            .buttonStyle(.borderless)
                        }
                    }
                }
            }
            .disabled(shared.busy.contains(production.id))
        }
    }

    /// The confirmation hangs on the line's own Remove (iOS-DESIGN §3.6c): on the whole section it drew as a
    /// popover pointing at nothing at regular width.
    @ViewBuilder private func remove(_ item: PlaysShare.Change) -> some View {
        removeControl(item)
            .confirmationDialog("Remove this line from archive.org?",
                                isPresented: Binding(get: { removing?.change.id == item.id }, set: { if !$0 { removing = nil } }),
                                titleVisibility: .visible) {
                Button("Remove", role: .destructive) {
                    guard let r = removing else { return }
                    Task { await shared.removeLine(production.id, lineID: r.change.id, reason: r.reason, store: plays.store) }
                }
            }
    }

    @ViewBuilder private func removeControl(_ item: PlaysShare.Change) -> some View {
        if item.needsReason {
            Menu {
                ForEach(ReportReason.forTakes) { reason in
                    Button(reason.title) { removing = Removal(change: item, reason: reason.rawValue) }
                }
            } label: {
                Text("Remove").foregroundStyle(Color.semanticError)
            }
        } else {
            Button { removing = Removal(change: item, reason: "withdrawn") } label: {
                Text("Remove").foregroundStyle(Color.semanticError)
            }
        }
    }
}

/// The director's Invite: the Worker makes the link once. The link row stands first (the link, Share Link, how long it
/// works) and the system share sheet carries it; dismissing the sheet leaves the link on screen.
private struct InviteRow: View {
    let productionID: String
    let age: AgeQuestion
    let present: (MadeInvite?) -> Void
    @Environment(PlaysLibrary.self) private var plays
    @Environment(SharedPlays.self) private var shared

    var body: some View {
        if let invite = shared.lastInvite[productionID] {
            let link = PlaysShare.inviteLink(invite.token)
            VStack(alignment: .leading, spacing: Spacing.s1) {
                Text(verbatim: link.absoluteString).font(TypeRamp.caption).textSelection(.enabled).lineLimit(2)
                ShareLink(item: link) {
                    Label("Share Link", systemImage: "square.and.arrow.up")
                }
                .buttonStyle(.play(.way))
                let days = PlaysShare.inviteDays(invite)
                Text(days == 1 ? "Works for 1 day." : "Works for \(days) days.")
                    .font(TypeRamp.caption)
                    .foregroundStyle(Color.brandTextMuted)
            }
        } else {
            Button {
                age.ask {
                    Task {
                        await shared.invite(productionID, store: plays.store)
                        present(shared.lastInvite[productionID])
                    }
                }
            } label: {
                Label("Invite", systemImage: "envelope")
            }
            .buttonStyle(.play(.way))
        }
    }
}

struct InviteLink: Identifiable {
    let url: URL
    var id: String { url.absoluteString }
}

#if os(iOS)
/// The system share sheet over one link (a ShareLink cannot be opened by code).
private struct ActivitySheet: UIViewControllerRepresentable {
    let items: [Any]

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }

    func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}
}
#endif

// MARK: - A shared part's row

/// One part as the Worker has it (§2.13 rule 6): held by me, Record and Put Down; open or silent, Take Part
/// whatever else is held (the suggestion in ink) and, for sound and directions, Leave Silent; done and mine,
/// Record Again; held by another, the name and count, and for the director Put Down.
struct SharedPartRow: View {
    let production: Production
    let script: PlayScript
    let part: CastPart
    let rec: SharedRecord
    var lead: PlayLead = .listen
    let open: (PartID) -> Void
    @Environment(PlaysLibrary.self) private var plays
    @Environment(SharedPlays.self) private var shared

    var body: some View {
        let state = rec.part(part.id)
        let me = shared.userID
        let mine = PlaysShare.isMine(rec, part.id, me)
        // My part reads recorded from this device's takes until the director has them (rule 6).
        let local = production.state(of: part.id).status
        let status: PartState.Status = mine && local == .done ? .done : state.status
        VStack(alignment: .leading, spacing: Spacing.s1) {
            PartCard(script: script, part: part, holder: holder(state), recorded: status == .done,
                     who: who(state, status, mine: mine), current: mine && status == .recording,
                     onOpen: { open(part.id) }) {
                if mine, status == .done {
                    DonePartActions(again: { open(part.id) })
                } else if mine {
                    HeldPartActions(silent: part.id.isSpeaking ? nil : { act("silent") }, putDown: { act("release") },
                                    leads: lead.leadsRecord(part.id), record: { open(part.id) })
                } else if PlaysShare.canClaim(rec, part.id) {
                    CardVerbs {
                        if !part.id.isSpeaking, state.status == .open {
                            Button("Leave Silent") { act("silent") }.buttonStyle(.play(.way))
                        }
                        Button("Take Part") { claim() }.buttonStyle(.play(lead.leadsTake(part.id) ? .ink : .way))
                    }
                } else if state.status == .recording, rec.director == me, me != nil {
                    Menu {
                        Button("Put Down") { act("release") }
                    } label: {
                        Image(systemName: "ellipsis.circle").accessibilityLabel("More")
                    }
                    .menuStyle(.borderlessButton)
                    .fixedSize()
                }
            }
            if mine { fact }
            if let both { Text(verbatim: both).font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted) }
        }
        .disabled(shared.busy.contains(production.id))
    }

    /// A scene this part of mine shares with another of mine (BIBLE C2).
    private var both: String? {
        let me = shared.userID
        let holds = script.castParts.filter { PlaysShare.isMine(rec, $0.id, me) }.map { ScriptReading.Holding(part: $0.id, holder: me ?? "") }
        return ScriptReading.doubledFacts(script, holds).first { $0.part == part.id }?.line
    }

    /// Under my card: what has not reached the director yet, or that nothing can.
    @ViewBuilder private var fact: some View {
        if !PlaysShare.uploadsOpen(rec) {
            Text("Uploads are off.").font(TypeRamp.caption).foregroundStyle(Color.semanticWarning)
        } else {
            let n = PlaysShare.onThisDevice(production, script, rec, shared.userID, sent: plays.store.share(production.id)?.sent)
            if n > 0 {
                Text(verbatim: PlaysShare.onThisDeviceLine(n)).font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
            }
        }
    }

    private func holder(_ state: SharedRecord.Part) -> PartHolder {
        switch state.status {
        case .open: .deviceVoice
        case .recording, .done: .person(state.performer)
        case .silent: .silent
        }
    }

    private func who(_ state: SharedRecord.Part, _ status: PartState.Status, mine: Bool) -> String? {
        let have = mine
            ? part.lineCount - Relay.missingLines(part.id, in: production, script: script).count
            : script.lines(for: part.id).filter { rec.chosen[$0.id] != nil }.count
        return PartWords.line(status, name: state.performer, have: have, of: part.lineCount)
    }

    private func act(_ action: String) {
        Task { await shared.act(production.id, part: part.id, action: action, store: plays.store) }
    }

    private func claim() {
        Task {
            await shared.act(production.id, part: part.id, action: nil, store: plays.store)
            if let now = plays.store.production(production.id)?.state(of: part.id).status, now == .recording || now == .done { open(part.id) }
        }
    }
}

// MARK: - People: report and block (guideline 1.2)

private struct ReportTarget: Identifiable {
    var takeID: String?
    var userID: String?
    var id: String { takeID ?? userID ?? "" }
}

/// The members by display name, "You" and "Director" as tags; everyone else
/// has Report and Block (§11.7 rule 8).
struct PeopleSheet: View {
    let production: Production
    let script: PlayScript
    @Environment(PlaysLibrary.self) private var plays
    @Environment(SharedPlays.self) private var shared
    @Environment(\.dismiss) private var dismiss
    @State private var reporting: ReportTarget?
    @State private var blocking: SharedRecord.Member?

    var body: some View {
        NavigationStack {
            List {
                if let rec = shared.record(for: production, in: plays.store) {
                    ForEach(rec.members) { member in
                        row(member)
                    }
                }
                if let refusal = shared.refusal(production.id) {
                    Label(refusal, systemImage: "exclamationmark.triangle").foregroundStyle(Color.semanticError)
                }
            }
            .navigationTitle("People")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
            .sheet(item: $reporting) { target in
                ReportSheet(production: production, script: script, takeID: target.takeID, userID: target.userID)
            }
        }
        #if os(macOS)
        .frame(minWidth: 380, minHeight: 320)
        #endif
    }

    @ViewBuilder private func row(_ member: SharedRecord.Member) -> some View {
        let me = member.userID == shared.userID
        HStack(spacing: Spacing.s3) {
            Text(verbatim: name(member)).font(TypeRamp.body)
            if me {
                Text("You").font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
            } else if member.director {
                Text("Director").font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
            }
            Spacer()
            if !me {
                Button("Report") { reporting = ReportTarget(userID: member.userID) }.buttonStyle(.borderless)
                // The dialog hangs off the button itself: on a regular width (iPad, an open
                // iPhone Duo) iOS draws it as a popover pointing at what it is attached to.
                Button("Block", role: .destructive) { blocking = member }
                    .buttonStyle(.borderless)
                    .confirmationDialog("Block \(name(member))?",
                                        isPresented: Binding(get: { blocking?.id == member.id },
                                                             set: { if !$0 { blocking = nil } }),
                                        titleVisibility: .visible) {
                        Button("Block", role: .destructive) {
                            Task { await shared.block(production.id, store: plays.store, userID: member.userID, script: script) }
                        }
                    } message: {
                        Text("You will no longer hear their takes.")
                    }
            }
        }
    }

    private func name(_ member: SharedRecord.Member) -> String { member.displayName ?? "No name" }
}

/// Report a take or a member: a reason and an optional note.
struct ReportSheet: View {
    let production: Production
    let script: PlayScript
    let takeID: String?
    let userID: String?
    @Environment(PlaysLibrary.self) private var plays
    @Environment(SharedPlays.self) private var shared
    @Environment(\.dismiss) private var dismiss
    @State private var reason: ReportReason = .offensive
    @State private var note = ""

    var body: some View {
        NavigationStack {
            Form {
                Picker("Reason", selection: $reason) {
                    ForEach(ReportReason.allCases) { Text(verbatim: $0.title).tag($0) }
                }
                TextField("Note", text: $note, axis: .vertical)
            }
            .navigationTitle(takeID == nil ? "Report" : "Report Take")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Report") {
                        Task {
                            await shared.report(production.id, store: plays.store, takeID: takeID, userID: userID,
                                                reason: reason, note: String(note.prefix(500)), script: script)
                        }
                        dismiss()
                    }
                }
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
            }
        }
        #if os(macOS)
        .frame(minWidth: 380, minHeight: 240)
        #endif
    }
}

/// A read-along line voiced by someone else carries Report Take (rule 8).
struct ReportTakeMenu: ViewModifier {
    let production: Production
    let script: PlayScript
    let lineID: String
    @Environment(PlaysLibrary.self) private var plays
    @Environment(SharedPlays.self) private var shared
    @State private var reporting = false

    func body(content: Content) -> some View {
        if let rec = shared.record(for: production, in: plays.store), let takeID = rec.chosen[lineID],
           let take = rec.takes.first(where: { $0.id == takeID }), take.userID != shared.userID {
            content
                .contextMenu { Button("Report Take") { reporting = true } }
                .sheet(isPresented: $reporting) {
                    ReportSheet(production: production, script: script, takeID: takeID, userID: nil)
                }
        } else {
            content
        }
    }
}

// MARK: - Library's Ear dramas: the shared productions, classes

/// A shared production this person is in that this device has not opened:
/// opening it makes it here from the bundle's script (rule 11).
struct RemoteProductionRow: View {
    let remote: RemoteProduction
    let open: (Production) -> Void
    @Environment(PlaysLibrary.self) private var plays
    @Environment(SharedPlays.self) private var shared

    var body: some View {
        Button {
            Task {
                await plays.load()
                if let p = await shared.open(remote.id, plays: plays) { open(p) }
            }
        } label: {
            Text(verbatim: remote.title).font(TypeRamp.bodyStrong).foregroundStyle(Color.brandText)
                .frame(maxWidth: .infinity, alignment: .leading)
                .contentShape(Rectangle())
        }
        .buttonStyle(.borderless)
    }
}

/// Library's Classes (rule 10): a roster only, one line per class. A teacher sees each code in two groups of
/// four; an under-13 class waits for the school's consent. Absent with no class; Make lives at Record, and a class is joined by its code at the Join field.
struct ClassesSection: View {
    @Environment(SharedPlays.self) private var shared

    var body: some View {
        Group {
            if let classes = shared.classes, !(classes.teaching.isEmpty && classes.memberOf.isEmpty) {
                Section("Classes") {
                    ForEach(classes.teaching) { c in
                        PushLink(value: Route.classPage(c.id)) {
                            ClassListRow(name: c.name, code: c.code, waitsForSchool: c.under13 && c.schoolConsent != true,
                                         deletesOn: c.deletesOn)
                        }
                    }
                    ForEach(classes.memberOf) { c in
                        PushLink(value: Route.parts) { Text(verbatim: c.name).font(TypeRamp.body) }
                    }
                }
            }
        }
    }
}

/// Record's classes (owner 2026-11-23 direction B): each class this person teaches, a link to its page.
struct ClassDoors: View {
    @Environment(SharedPlays.self) private var shared

    var body: some View {
        Group {
            ForEach(shared.classes?.teaching ?? []) { c in
                PushLink(value: Route.classPage(c.id)) {
                    ClassListRow(name: c.name, code: c.code, waitsForSchool: c.under13 && c.schoolConsent != true,
                                 deletesOn: c.deletesOn)
                }
            }
            if let refusal = shared.classRefusal {
                Label(refusal, systemImage: "exclamationmark.triangle").foregroundStyle(Color.semanticError)
            }
        }
    }
}

extension View {
    /// Make a Class and its account sheet, hung on the page, not on the toolbar button. Make opens the new class's
    /// page. Signed out, the button asks for the account with its reason. The account-based Join a Class is retired
    /// (December 2026 audit A4): it gave no seat; a student types the class code under Join With a Code.
    func makeClassSheets(making: Binding<Bool>, asking: Binding<Bool>) -> some View {
        modifier(MakeClassSheets(making: making, asking: asking))
    }
}

private struct MakeClassSheets: ViewModifier {
    @Binding var making: Bool
    @Binding var asking: Bool
    @Environment(SharedPlays.self) private var shared
    @Environment(AccountStore.self) private var account
    @Environment(CatalogStore.self) private var catalog
    @Environment(AppStore.self) private var app
    @State private var name = ""
    @State private var under13 = false
    @State private var refused: String?

    func body(content: Content) -> some View {
        content
            .task(id: account.isSignedIn) { if account.isSignedIn { await shared.loadClasses() } }
            .sheet(isPresented: $making) {
                NavigationStack {
                    Form {
                        TextField("Name", text: $name)
                        Toggle("Under 13", isOn: $under13)
                    }
                    .navigationTitle("Make a Class")
                    .toolbar {
                        ToolbarItem(placement: .confirmationAction) {
                            Button("Make") {
                                making = false
                                Task {
                                    if let id = await shared.makeClass(name, under13: under13) { app.push(Route.classPage(id)) }
                                    else { refused = shared.classRefusal }
                                }
                            }
                            .disabled(name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                        }
                        ToolbarItem(placement: .cancellationAction) { Button("Cancel") { making = false } }
                    }
                }
                #if os(macOS)
                .frame(minWidth: 360, minHeight: 200)
                #endif
            }
            .sheet(isPresented: $asking) {
                NavigationStack {
                    VStack(spacing: Spacing.s4) {
                        Text("Classes need an account.")
                            .font(TypeRamp.bodyStrong)
                            .multilineTextAlignment(.center)
                        if catalog.isOnline {
                            SignInButtons()
                        } else {
                            Label(Connectivity.offlineLine, systemImage: "wifi.slash")
                                .font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
                        }
                    }
                    .padding(Spacing.s6)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) { Button("Cancel") { asking = false } }
                    }
                }
                #if os(macOS)
                .frame(minWidth: 360, minHeight: 240)
                #else
                .presentationDetents([.medium])
                .modifier(SheetGround())
                #endif
                .onChange(of: account.isSignedIn) { _, signedIn in if signedIn { asking = false } }
                .accessibilityIdentifier("class-account")
            }
            .onChange(of: making) { _, open in if open { name = ""; under13 = false } }
            // The refusal line under the classes is below every play; a refused Make says so where it was asked.
            .alert(refused ?? "", isPresented: Binding(get: { refused != nil }, set: { if !$0 { refused = nil } })) {}
    }
}

// MARK: - The CC0 consent (PLAYS-DESIGN §11.7 rule 6)

/// The served consent words as a lead and a bulleted list, none changed.
struct ConsentWords: View {
    let text: String

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s2) {
            ForEach(Array(ConsentText.blocks(text).enumerated()), id: \.offset) { _, block in
                switch block.kind {
                case .lead:
                    Text(block.text).font(TypeRamp.bodyStrong)
                case .paragraph:
                    Text(block.text).font(TypeRamp.body)
                case .item:
                    HStack(alignment: .firstTextBaseline, spacing: Spacing.s2) {
                        Text("•").accessibilityHidden(true)
                        Text(block.text)
                    }
                    .font(TypeRamp.body)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// The Worker's words exactly as served, then the agreement or Not Now.
struct ConsentSheet: View {
    let consent: PlaysConsent
    /// The production places the person's own sounds, which never leave the device (B32 §3.4 item 3): said first.
    var ownSounds = false
    let onAgree: () -> Void
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.s3) {
                    if ownSounds {
                        Label("Your own sounds stay on this device. The published play leaves them out.",
                              systemImage: "exclamationmark.triangle")
                            .font(TypeRamp.body)
                            .foregroundStyle(Color.semanticWarning)
                            .accessibilityIdentifier("publish-own-sounds")
                    }
                    ConsentWords(text: consent.text)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding()
            }
            .navigationTitle("Publish")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Not Now") { dismiss() }
                }
            }
            .safeAreaInset(edge: .bottom) {
                Button {
                    dismiss()
                    onAgree()
                } label: {
                    Text("I agree to publish my recording under CC0.").frame(maxWidth: .infinity)
                }
                .buttonStyle(.borderedProminent)
                .tint(Color.brandPrimary)
                .padding()
            }
        }
        #if os(macOS)
        .frame(minWidth: 420, minHeight: 420)
        #endif
    }
}
#endif
