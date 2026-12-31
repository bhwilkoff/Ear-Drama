#if os(iOS) || os(macOS)
import AVFoundation
import SwiftUI
import UniformTypeIdentifiers

// Plays phase 1, pass the phone (docs/PLAYS-DESIGN.md, binding). The same seven
// verbs on iPhone, iPad, and Mac (§2): pick a play, read the cast sheet, take a
// part, record line by line, pass the phone, listen through, finish and keep it.
// iPhone pushes; iPad puts the cast and the script side by side; the Mac opens
// each production in its own window (ContentView_macOS.swift).

/// An ear drama's pushes, resolved by the one destination registry
/// (`RouteDestinations`, ListScreens.swift).
enum PlayRoute: Hashable {
    case script(String)
    case production(String)
    /// `line` set: replacing that one line of a finished part on a published play (P12).
    case recording(production: String, part: PartID, line: String? = nil)
    /// Adding a script, correcting one, and casting an episode by ear (PLAYS-DESIGN §13; never on a TV).
    case addScript
    case parts(String)
    case cast(String)
    /// Finding a play (B31 §3.2, §3.4): a collection whole, and every scene for N voices.
    case collection(String)
    case scenes(Int)
}

// MARK: - Record this

// Record is a section of its own (Decision 075): the plays, by facet, and the person's
// productions. Recording starts from the play's own page, Today's Scene, Surprise's play,
// or an episode whose script is castable.

/// "Record This" (PLAYS-DESIGN §2.1; was "Start an ear drama", Decision 075): makes the production and opens
/// its cast sheet, in place on iPhone and iPad and in its own window on the Mac.
struct StartEarDramaButton: View {
    private let script: PlayScript?
    private let scriptID: String
    @Environment(PlaysLibrary.self) private var plays
    @Environment(AppStore.self) private var app
    @Environment(AccountStore.self) private var account
    #if os(macOS)
    @Environment(\.openWindow) private var openWindow
    #endif
    @State private var error: String?
    @State private var starting = false
    @State private var asking = false

    init(script: PlayScript) {
        self.script = script
        scriptID = script.id
    }

    /// A play known by its id alone (an episode's link): the whole script is fetched when the button is pressed.
    init(scriptID: String) {
        script = nil
        self.scriptID = scriptID
    }

    /// A play known by its library row: the whole script is fetched when the button is pressed.
    init(row: PlayRow) {
        script = nil
        scriptID = row.id
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s2) {
            Button {
                Task { await start() }
            } label: {
                Label("Record This", systemImage: "mic")
            }
            .pageAction(primary: true)
            .disabled(starting)
            if let error {
                Label(error, systemImage: "exclamationmark.triangle").foregroundStyle(Color.semanticError)
            }
        }
        .sheet(isPresented: $asking) { SecondProductionSheet { Task { await start() } } }
    }

    /// A production with no take of this play is reused; signed out, a new one while another holds a take asks for an
    /// account instead (PLAYS-DESIGN §2.3 rules 3 and 3a).
    private func start() async {
        starting = true
        defer { starting = false }
        let store = plays.store
        if let empty = StudioCore.reusableEmpty(store.productions, isShared: { store.share($0) != nil }, scriptID: scriptID) {
            open(empty.id)
            return
        }
        if StudioCore.needsAccount(productions: store.productions, signedIn: account.status != .signedOut, makingNew: true,
                                   isShared: { store.share($0) != nil }) {
            asking = true
            return
        }
        do {
            let loaded = if let script { script } else { try await plays.script(id: scriptID) }
            guard let whole = loaded else {
                error = "This play could not be found."
                return
            }
            open(try store.create(whole).id)
        } catch {
            self.error = error.localizedDescription
        }
    }

    private func open(_ id: String) {
        #if os(macOS)
        openWindow(id: ProductionWindow_macOS.id, value: id)
        #else
        app.push(PlayRoute.production(id))
        #endif
    }
}

/// A production opens in place on iPhone and iPad, and in its own window on
/// the Mac (§2.2).
struct ProductionLink: View {
    let production: Production
    @Environment(PlaysLibrary.self) private var plays
    #if os(macOS)
    @Environment(\.openWindow) private var openWindow
    #endif
    @State private var confirming = false

    var body: some View {
        link
            .contextMenu {
                Button("Delete Ear Drama", role: .destructive) { confirming = true }
            }
            #if os(iOS)
            .swipeActions {
                Button(role: .destructive) { confirming = true } label: { Label("Delete", systemImage: "trash") }
            }
            #endif
            .deleteProductionDialog(production, isPresented: $confirming)
    }

    @ViewBuilder private var link: some View {
        #if os(macOS)
        Button { openWindow(id: ProductionWindow_macOS.id, value: production.id) } label: { label }
            .buttonStyle(.plain)
        #else
        NavigationLink(value: PlayRoute.production(production.id)) { label }
        #endif
    }

    private var label: some View {
        HStack(alignment: .top, spacing: Spacing.s3) {
            ArtTile(name: production.title, genre: nil, face: nil)
            VStack(alignment: .leading, spacing: Spacing.s1) {
                Text(verbatim: production.title).font(TypeRamp.bodyStrong)
                Text(verbatim: [ProductionProgress.row(production, script: plays.castScript(for: production)),
                                ProductionProgress.made(production.created, sameScript: plays.store.productions.filter { $0.scriptID == production.scriptID }.map(\.created))]
                    .filter { !$0.isEmpty }.joined(separator: " \u{00B7} "))
                    .font(TypeRamp.caption)
                    .foregroundStyle(Color.brandTextMuted)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

struct ScriptRow<Play: PlayListing>: View {
    let script: Play

    var body: some View {
        // R11a: a play's row leads with its tile, the title's letter (plays carry no genre).
        HStack(alignment: .top, spacing: Spacing.s3) {
            ArtTile(name: script.title, genre: PlayScript.boardGenre, face: nil)
            VStack(alignment: .leading, spacing: Spacing.s1) {
                Text(verbatim: script.title).font(TypeRamp.bodyStrong)
                Text(verbatim: [script.authorLine, "\(script.castLines.count) parts"]
                    .filter { !$0.isEmpty }.joined(separator: " · "))
                    .font(TypeRamp.caption)
                    .foregroundStyle(Color.brandTextMuted)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

// MARK: - The script and its rights line

struct PlayScriptScreen: View {
    let id: String
    @Environment(PlaysLibrary.self) private var plays
    @State private var script: PlayScript?
    @State private var failed = false

    var body: some View {
        Group {
            if let script {
                ScrollView { PlayPageBody(script: script) }
                    #if os(iOS)
                    .background(Color(uiColor: .systemGroupedBackground))
                    #endif
                    .navigationTitle(script.title)
            } else if failed, PlayScript.isOwnID(id) {
                EmptyState("This script is not on this device.", systemImage: "questionmark.square.dashed")
            } else if failed {
                VStack(spacing: Spacing.s3) {
                    EmptyState("Play not found", systemImage: "questionmark.square.dashed")
                    Button("Try Again") { failed = false; Task { await load() } }.buttonStyle(.bordered)
                }
            } else {
                ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
        .task(id: Key(id: id, changed: plays.own.row(id)?.updated)) { await load() }
        .navDiag("PlayScriptScreen \(id)")
    }

    /// An own script is read again when it is corrected.
    private struct Key: Hashable {
        let id: String
        let changed: Date?
    }

    private func load() async {
        script = plays.script(id)
        if script != nil { return }
        script = (try? await plays.script(id: id)) ?? nil
        failed = script == nil
    }
}

/// A play's page (D3-6; B31 §3.5, iOS-DESIGN §4.12): the head board on the form's board with the play's window (a
/// picture of the play, else its title page or author's portrait, else its label), the kicker with its form and One act,
/// the author, voices and minutes; Record This and Read; the parts; then for a library play its scenes for two voices,
/// Same voices and length, and More by the author, each absent when empty; the rights line.
struct PlayPageBody: View {
    let script: PlayScript
    @Environment(PlaysLibrary.self) private var plays

    var body: some View {
        // The index row carries what the script file does not: the form, era, life, scenes and pictures (contract §4.1).
        let row = script.isOwn ? nil : plays.rows.first { $0.id == script.id }
        let lead = row?.pageLead
        let named = script.authorLineWithYears.isEmpty ? (row?.authorLine ?? "") : script.authorLineWithYears
        let author: String? = named.isEmpty ? nil : named
        VStack(alignment: .leading, spacing: Spacing.s4) {
            if let row {
                ItemHeadBoard(kicker: ItemKicker.text(FindCore.kicker(kind: row.kind, form: row.form, oneAct: row.oneAct)), name: script.title,
                              genre: row.hue, art: lead, label: row.labelItem,
                              facts: [script.year.map(String.init), script.voicesText, script.minutesText],
                              credits: author.map { row.attributed ? "Attributed to \($0)" : $0 },
                              cast: CastSummary(script: script))
            } else {
                ItemHeadBoard(kicker: ItemKicker.text(PlayHead.kicker(script)), name: script.title, genre: PlayScript.boardGenre,
                              label: script.pageLabel, facts: PlayHead.facts(script), credits: script.authorLineWithYears,
                              cast: CastSummary(script: script),
                              customWindow: { side in AnyView(PlayOpeningWindow(script: script, side: side)) })
            }
            ActionRow {
                StartEarDramaButton(script: script)
                ReadButton(scriptID: script.id)
                // An own script is this device's: no room can read it until it is shared (PLAYS-DESIGN §13).
                if !script.isOwn { ReadStartButton(script: script) }
                ScriptPrintMenu(script: script).pageAction()
            }
            Text("Parts").font(TypeRamp.sectionHeader)
            PartGrid {
                ForEach(script.castParts) { part in
                    PartCard(script: script, part: part)
                }
            }
            if let row { PlayNeighbors(row: row) }
            if script.isOwn { OwnScriptFoot(script: script) } else { RightsLine(script: script) }
        }
        .padding(.vertical, Spacing.s4)
        .pageBarPadding()
        // The page margin and the episode page's measure (§3.6a): 720 left the open Duo 90 pt of empty margin.
        #if os(iOS)
        .modifier(ReadableColumn(width: 960))
        #else
        .modifier(ReadableColumn())
        #endif
    }
}

/// Under a library play's parts (B31 §3.5): its scenes for two voices, then Same voices and length (the rule as the
/// heading: within one voice and 15 minutes), then More by the author's surname (All when the catalog publishes the
/// author's collection). A section with nothing is absent.
private struct PlayNeighbors: View {
    let row: PlayRow
    @Environment(PlaysLibrary.self) private var plays

    var body: some View {
        let scenes = row.scenes.filter { $0.voices == 2 && !$0.line.isEmpty }
        let same = FindCore.sameShape(plays.rows, row)
        let by = FindCore.byAuthor(plays.rows, plays.collections, row)
        if !scenes.isEmpty {
            shelf("Scenes for two voices") {
                ForEach(scenes, id: \.line) { SceneCard(hit: .init(row: row, scene: $0), inPlay: true) }
            }
        }
        if !same.isEmpty {
            shelf("Same voices and length") { ForEach(same) { PlayTile(script: $0) } }
        }
        if !by.plays.isEmpty {
            let surname = LabelSpec.surnameOf(row.firstAuthor)
            let name = surname.isEmpty ? "the author" : String(surname.prefix(1)) + surname.dropFirst().lowercased()
            shelf("More by \(name)", all: by.id.flatMap { by.total > by.plays.count ? PlayRoute.collection($0) : nil }) {
                ForEach(by.plays) { PlayTile(script: $0) }
            }
        }
    }

    private func shelf<Content: View>(_ title: String, all: PlayRoute? = nil, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s2) {
            SectionHead(title: title) {
                if let all { PushLink(value: all) { Text("All") }.buttonStyle(.borderless) }
            }
            ScrollView(.horizontal) {
                HStack(alignment: .top, spacing: Spacing.s3) { content() }
                    .sharesNameHeight()
                    .padding(.vertical, Spacing.s1)
            }
            .scrollIndicators(.hidden)
        }
    }
}

/// A play's opening drawn as a page at tier L (WEB-DESIGN §6.4g): the first speeches in body type on the script's ground, the
/// voice bands at its foot. Words are the script's own.
struct PlayOpeningWindow: View {
    let script: PlayScript
    let side: CGFloat

    var body: some View {
        ZStack(alignment: .topLeading) {
            LabelView(item: script.pageLabel, side: side)
            // As many whole speeches as stand above the voice bands: a larger text size shows fewer, never one cut.
            let opening = script.opening(n: 4)
            ViewThatFits(in: .vertical) {
                page(opening)
                page(Array(opening.prefix(3)))
                page(Array(opening.prefix(2)))
                page(Array(opening.prefix(1)))
            }
            .frame(height: side * 0.86, alignment: .top)
            .clipped()
        }
        .frame(width: side, height: side, alignment: .topLeading)
        .clipShape(RoundedRectangle(cornerRadius: 4))
        .accessibilityLabel("The opening")
    }

    private func page(_ opening: [OpeningSpeech]) -> some View {
        ScenePage(opening: opening, hue: { SceneScript.hue(script, $0) }, current: nil, lines: 2, framed: false)
    }
}

/// The record's own evidence, linked so a reader can check it (§2.1).
private struct RightsLine: View {
    let script: PlayScript

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s1) {
            ForEach(Array(script.rights.evidence.enumerated()), id: \.offset) { _, evidence in
                if let claim = evidence.claim {
                    if let src = evidence.src, let url = URL(string: src) {
                        Link(destination: url) { Text(verbatim: claim) }
                    } else {
                        Text(verbatim: claim)
                    }
                }
            }
            if let url = URL(string: script.source.url) {
                Link(destination: url) { Text(verbatim: script.source.name) }
            }
        }
        .font(TypeRamp.caption)
    }
}

// MARK: - The cast sheet

/// iPhone: the cast sheet, pushing each part's recording. iPad (regular
/// width): the cast sheet and the part's script side by side, so the person
/// waiting their turn can follow along (§2.2).
struct ProductionScreen: View {
    let id: String
    @Environment(PlaysLibrary.self) private var plays
    @Environment(SharedPlays.self) private var shared
    @Environment(AppStore.self) private var app
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.openWindow) private var openWindow
    @State private var selected: PartID?
    @State private var replacing: String?

    /// A part being recorded opens the reader with the studio (PLAYS-DESIGN §2.9 rule 1); any other part its lines.
    private func open(_ part: PartID, line: String?, script: PlayScript, otherwise: () -> Void) {
        if let target = StudioOpen.target(for: part, production: id, replacing: line, plays: plays, shared: shared) {
            StudioOpen.open(target, scriptID: script.id, line: line ?? StudioOpen.firstOpen(part, production: id, script: script, plays: plays, shared: shared), app: app, openWindow: openWindow)
        } else {
            otherwise()
        }
    }

    var body: some View {
        content.modifier(ProductionPresenceModifier(id: id)).navDiag("ProductionScreen \(id)")
    }

    @ViewBuilder private var content: some View {
        if let production = plays.store.production(id), let script = plays.castScript(for: production) {
            Group {
                if sizeClass == .regular {
                    HStack(spacing: 0) {
                        CastSheet(production: production, script: script,
                                  open: { part in open(part, line: nil, script: script) { selected = part; replacing = nil } },
                                  replace: { part, line in open(part, line: line, script: script) { selected = part; replacing = line } })
                            .frame(width: 375)
                        Divider()
                        PartDetail(production: production, script: script, part: selected ?? Relay.firstHeld(production, script),
                                   replacing: replacing)
                            .frame(maxWidth: .infinity)
                    }
                } else {
                    CastSheet(production: production, script: script, open: { part in
                        open(part, line: nil, script: script) { app.push(PlayRoute.recording(production: production.id, part: part)) }
                    }, replace: { part, line in
                        open(part, line: line, script: script) {
                            app.push(PlayRoute.recording(production: production.id, part: part, line: line))
                        }
                    })
                }
            }
            .navigationTitle(production.title)
        } else {
            EmptyState("Ear drama not found", systemImage: "questionmark.square.dashed")
        }
    }
}

/// The productions whose cast sheet is on screen: leaving the studio never deletes one of them (PLAYS-DESIGN §2.3 rule
/// 3a; the store's load clears it later if it stays empty).
enum ProductionPresence {
    private static var open: [String: Int] = [:]
    static func shows(_ id: String) -> Bool { (open[id] ?? 0) > 0 }
    static func appear(_ id: String) { open[id, default: 0] += 1 }
    static func disappear(_ id: String) { open[id] = max(0, (open[id] ?? 0) - 1) }
}

struct ProductionPresenceModifier: ViewModifier {
    let id: String
    func body(content: Content) -> some View {
        content
            .onAppear { ProductionPresence.appear(id) }
            .onDisappear { ProductionPresence.disappear(id) }
    }
}

/// Who takes which part (§2.2-2.5). Parts are listed largest first; any open
/// part can be taken, the suggested one prominent, one at a time (C7).
struct CastSheet: View {
    @Environment(\.scenePhase) private var scenePhase
    let production: Production
    let script: PlayScript
    let open: (PartID) -> Void
    let replace: (PartID, String) -> Void
    @Environment(PlaysLibrary.self) private var plays
    @Environment(SharedPlays.self) private var shared
    @Environment(AccountStore.self) private var account
    @Environment(\.horizontalSizeClass) private var sizeClass
    /// The cast sheet beside the script (an iPad, an open Duo, the Mac), not a phone's whole page.
    private var column: Bool {
        #if os(macOS)
        true
        #else
        sizeClass == .regular
        #endif
    }
    @State private var taking: PartID?
    @State private var performer = ""
    @State private var deletingUnused = false
    @State private var refusal: String?
    @State private var voices: VoiceCastModel
    @State private var pickerPart: PartID?

    init(production: Production, script: PlayScript, open: @escaping (PartID) -> Void,
         replace: @escaping (PartID, String) -> Void) {
        self.production = production
        self.script = script
        self.open = open
        self.replace = replace
        _voices = State(initialValue: VoiceCastModel(cast: .production(production.id, script: script)))
    }

    var body: some View {
        let rec = shared.record(for: production, in: plays.store)
        let elsewhere = PlaysShare.recordedElsewhere(production, script, rec)
        let recorded = elsewhere != nil || Relay.isComplete(production, script)
        let lead = lead(rec, recorded: recorded)
        List {
            Section {
                HeadBoard(kicker: "Ear drama", name: production.title, genre: PlayScript.boardGenre, art: nil, first: nil,
                          last: nil, facts: PlayHead.facts(script) + [recorded ? "Recorded" : nil],
                          credits: script.authorLineWithYears, castScript: script)
                    .padding(.horizontal, Spacing.s4)
                    .plainRow()
            }
            if plays.store.droppedRanges.contains(production.id) {
                Section {
                    Text("The scene's lines changed. This ear drama is the whole play now.")
                        .font(TypeRamp.body)
                        .padding(.horizontal, Spacing.s4)
                        .plainRow()
                }
                .modifier(CastColumnRows(on: column))
            }
            Section {
                ListenThrough(production: production, script: script, elsewhere: elsewhere, leads: lead == .listen)
            }
            .modifier(CastColumnRows(on: column))
            let inviteAfter = !account.isSignedIn && plays.store.share(production.id) == nil
            if !inviteAfter {
                SharedProductionSection(production: production, script: script)
                    .modifier(CastColumnRows(on: column))
            }
            Section {
                PartGrid {
                    ForEach(PlaysShare.castParts(script, rec)) { part in
                        if let rec {
                            SharedPartRow(production: production, script: script, part: part, rec: rec, lead: lead, open: open)
                        } else {
                            card(part, lead: lead)
                        }
                    }
                }
                .padding(.horizontal, Spacing.s4)
                .plainRow()
            } footer: {
                if let refusal { Text(verbatim: refusal).foregroundStyle(Color.semanticError).padding(.horizontal, Spacing.s4) }
            }
            if inviteAfter {
                SharedProductionSection(production: production, script: script)
                    .modifier(CastColumnRows(on: column))
            }
            if let rec, PlaysShare.published(rec) {
                ChangeLinesSection(production: production, script: script, rec: rec, replace: replace)
                    .modifier(CastColumnRows(on: column))
            }
            Section {
                DeleteProductionButton(production: production)
                if !production.unusedTakes.isEmpty {
                    let n = production.unusedTakes.count
                    Button("Delete Unused Takes", role: .destructive) { deletingUnused = true }
                        .confirmationDialog(n == 1 ? "Delete 1 unused take?" : "Delete \(n) unused takes?",
                                            isPresented: $deletingUnused, titleVisibility: .visible) {
                            Button("Delete Unused Takes", role: .destructive) {
                                do { try plays.store.discardUnusedTakes(production.id) } catch {
                                    refusal = error.localizedDescription
                                }
                            }
                        } message: {
                            Text("The chosen take of each line stays.")
                        }
                }
                BetterVoicesLink()
                    #if os(iOS)
                    .sensoryFeedback(Haptic.selection.feedback, trigger: voices.revision)
                    #endif
            }
            .modifier(CastColumnRows(on: column))
        }
        .listStyle(.plain)
        .navDiag("CastSheet \(production.id)")
        .onChange(of: taking) { _, t in NavDiag.mark("taking -> \(t?.rawValue ?? "nil")") }
        .onDisappear { plays.store.acknowledgeDroppedRange(production.id) }
        .repaintsOnVoiceChange(voices)
        .voicesStepAtFirstUse()
        #if os(iOS)
        .onAppear { if let door = LaunchDoors.current.picker { pickerPart = PartID(rawValue: door) } }
        .navigationDestination(item: Binding(get: { sizeClass == .compact ? pickerPart : nil }, set: { pickerPart = $0 })) { part in
            VoicePickerScreen(model: voices, script: script, part: part)
        }
        .sheet(item: Binding(get: { sizeClass == .regular ? pickerPart : nil }, set: { pickerPart = $0 })) { part in
            NavigationStack {
                VoicePickerScreen(model: voices, script: script, part: part) { pickerPart = nil }
            }
            .presentationDetents([.medium, .large])
            .modifier(SheetGround())
        }
        #endif
        .alert("Take this part", isPresented: Binding(get: { taking != nil }, set: { if !$0 { taking = nil } })) {
            TextField("Your name", text: $performer)
            Button("Take Part") { take() }
            Button("Cancel", role: .cancel) { taking = nil }
        }
        .task(id: production.id) { await shared.refresh(production.id, store: plays.store, script: script) }
        #if os(iOS)
        .refreshable { await shared.refresh(production.id, store: plays.store, script: script) }
        #endif
        .onChange(of: scenePhase) { _, phase in
            guard phase == .active, plays.store.share(production.id) != nil else { return }
            Task { await shared.refresh(production.id, store: plays.store, script: script) }
        }
    }

    /// The one ink button of the sheet, computed once per draw (PLAYS-DESIGN §2.16 rule 2).
    private func lead(_ rec: SharedRecord?, recorded: Bool) -> PlayLead {
        let parts = PlaysShare.castParts(script, rec)
        let held = parts.map(\.id).filter { id in
            let mine = rec.map { PlaysShare.isMine($0, id, shared.userID) && $0.part(id).status == .recording }
                ?? (production.state(of: id).status == .recording)
            return mine && !Relay.missingLines(id, in: production, script: script).isEmpty
        }
        let take: PartID?
        if let rec {
            take = rec.next.map { PartID(rawValue: $0) }.flatMap { PlaysShare.canClaim(rec, $0) ? $0 : nil }
        } else {
            take = Relay.next(production, script)
        }
        return PlayLead.of(recorded: recorded, held: held, take: take)
    }

    /// Parts held on this device, one holder to a name typed at Take Part (BIBLE C2).
    private var doubled: [ScriptReading.DoubledFact] {
        ScriptReading.doubledFacts(script, script.castParts.compactMap { part in
            let state = production.state(of: part.id)
            guard state.status == .recording || state.status == .done else { return nil }
            return ScriptReading.Holding(part: part.id, holder: state.performer ?? "")
        })
    }

    @ViewBuilder private func card(_ part: CastPart, lead: PlayLead) -> some View {
        LocalPartCard(production: production, script: script, part: part, voices: voices, lead: lead,
                      both: doubled.first { $0.part == part.id }?.line,
                      pickVoice: { pickerPart = $0 }, open: { open(part.id) },
                      take: { performer = ""; taking = part.id },
                      leaveSilent: { apply { try Relay.leaveSilent(part.id, in: $0, script: script) } },
                      putDown: { apply { try Relay.putDown(part.id, in: $0, script: script) } })
    }

    private func take() {
        NavDiag.mark("take() part=\(taking?.rawValue ?? "nil")")
        guard let part = taking else { return }
        taking = nil
        if apply({ try Relay.take(part, performer: performer, in: $0, script: script) }) { open(part) }
    }

    @discardableResult
    private func apply(_ change: (Production) throws -> Production) -> Bool {
        guard let latest = plays.store.production(production.id) else { return false }
        do {
            plays.store.update(try change(latest))
            refusal = nil
            return true
        } catch let error as Relay.Refusal {
            refusal = RelayRefusalText.text(error)
        } catch {
            refusal = error.localizedDescription
        }
        return false
    }
}

/// One part as the device keeps it: who holds it, how far along, and the verbs that apply.
struct LocalPartCard: View {
    let production: Production
    let script: PlayScript
    let part: CastPart
    let voices: VoiceCastModel
    var lead: PlayLead = .listen
    /// A scene this part and another of its holder's both speak in.
    var both: String? = nil
    let pickVoice: (PartID) -> Void
    let open: () -> Void
    let take: () -> Void
    let leaveSilent: () -> Void
    let putDown: () -> Void

    var body: some View {
        let state = production.state(of: part.id)
        PartCard(script: script, part: part, holder: holder(state), recorded: state.status == .done,
                 who: who(state), current: state.status == .recording, onOpen: open,
                 voiceChip: state.status == .open ? chip : nil) {
            if let both { Text(verbatim: both).font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted) }
            switch state.status {
            case .recording:
                HeldPartActions(silent: part.id.isSpeaking ? nil : leaveSilent, putDown: putDown, leads: lead.leadsRecord(part.id), record: open)
            case .open, .silent:
                CardVerbs {
                    if !part.id.isSpeaking, state.status == .open {
                        Button("Leave Silent", action: leaveSilent).buttonStyle(.play(.way))
                    }
                    Button("Take Part", action: take).buttonStyle(.play(lead.leadsTake(part.id) ? .ink : .way))
                }
            case .done:
                DonePartActions(again: open)
            }
        }
    }

    private var chip: AnyView {
        #if os(iOS)
        AnyView(VoiceChip(model: voices, part: part.id) { pickVoice(part.id) })
        #else
        AnyView(VoiceChip(model: voices, script: script, part: part.id))
        #endif
    }

    private func holder(_ state: PartState) -> PartHolder {
        switch state.status {
        case .open: .deviceVoice
        case .recording, .done: .person(state.performer)
        case .silent: .silent
        }
    }

    private func who(_ state: PartState) -> String? {
        // Sound counts cues and beds; Stage directions what is recorded, the rest silent (B32 §2, §3.1 item 1).
        if state.status == .recording, !part.id.isSpeaking {
            let line = part.id == .sound ? SoundBoard.partLine(script, production, taken: true) : SoundBoard.directionsLine(script, production)
            return (state.performer.map { "\($0) \u{00B7} " } ?? "") + line
        }
        let have = part.lineCount - Relay.missingLines(part.id, in: production, script: script).count
        return PartWords.line(state.status, name: state.performer, have: have, of: part.lineCount)
    }
}

/// A card's verbs in a row, stacked when the card is too narrow for their labels (an iPad's split column showed "P..", "R..").
struct CardVerbs<Content: View>: View {
    @ViewBuilder let content: Content

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: Spacing.s2) { content }
            VStack(alignment: .leading, spacing: Spacing.s2) { content }
        }
    }
}

/// A held part's buttons: Record in ink, Put Down beside it; on a Mac Put Down and Leave Silent are the row's menu
/// (macOS-DESIGN §4.5d item 1).
struct HeldPartActions: View {
    var silent: (() -> Void)?
    var putDown: (() -> Void)?
    let leads: Bool
    let record: () -> Void

    var body: some View {
        CardVerbs {
            #if os(macOS)
            Button("Record", action: record).buttonStyle(.play(leads ? .ink : .way))
            if putDown != nil || silent != nil {
                Menu {
                    if let putDown { Button("Put Down", action: putDown) }
                    if let silent { Button("Leave Silent", action: silent) }
                } label: {
                    Image(systemName: "ellipsis.circle").accessibilityLabel("More")
                }
                .menuStyle(.borderlessButton)
                .fixedSize()
            }
            #else
            if let silent {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: Spacing.s2) {
                        Button("Leave Silent", action: silent).buttonStyle(.play(.way))
                        if let putDown { Button("Put Down", action: putDown).buttonStyle(.play(.way)) }
                    }
                    Menu {
                        if let putDown { Button("Put Down", action: putDown) }
                        Button("Leave Silent", action: silent)
                    } label: {
                        Image(systemName: "ellipsis.circle").accessibilityLabel("More")
                    }
                }
            } else if let putDown {
                Button("Put Down", action: putDown).buttonStyle(.play(.way))
            }
            Button("Record", action: record).buttonStyle(.play(leads ? .ink : .way))
            #endif
        }
        #if os(macOS)
        .contextMenu {
            if let putDown { Button("Put Down", action: putDown) }
            if let silent { Button("Leave Silent", action: silent) }
        }
        #endif
    }
}

/// A done part's one verb: a new take like any other, and the part stays done.
struct DonePartActions: View {
    let again: () -> Void

    var body: some View {
        #if os(macOS)
        Menu {
            Button("Record Again", action: again)
        } label: {
            Image(systemName: "ellipsis.circle").accessibilityLabel("More")
        }
        .menuStyle(.borderlessButton)
        .fixedSize()
        .contextMenu { Button("Record Again", action: again) }
        #else
        Button("Record Again", action: again).buttonStyle(.play(.way))
        #endif
    }
}

/// The cast sheet in its 375 pt column at regular width (iOS-DESIGN §3.6e): every row 16 pt from both edges of the
/// column, where the board and the part cards stand. The plain List's own rows began 20 pt in and ran to the column's
/// edge, so the Personal Voice switch and the sign-in buttons touched the divider (owner, 2026-11-16: *"The spacing
/// between the left column and the regular content is not right"*).
private struct CastColumnRows: ViewModifier {
    let on: Bool

    /// Buttons and a sentence, not a list of like rows: no hairline between them (§3.6e).
    func body(content: Content) -> some View { inset(content).listRowSeparator(.hidden) }

    @ViewBuilder private func inset(_ content: Content) -> some View {
        #if os(iOS)
        if on, #available(iOS 26.0, *) {
            content.listRowInsets(.horizontal, Spacing.s4)
        } else {
            content
        }
        #elseif os(macOS)
        // The Mac's plain List starts its rows 5 pt in, left of the board and the cards.
        content.listRowInsets(EdgeInsets(top: Spacing.s1, leading: Spacing.s4, bottom: Spacing.s1, trailing: Spacing.s4))
        #else
        content
        #endif
    }
}

extension View {
    /// A list row that carries its own layout: no insets, no separator, no row background.
    func plainRow() -> some View {
        listRowInsets(EdgeInsets()).listRowSeparator(.hidden).listRowBackground(Color.clear)
    }
}

enum RelayRefusalText {
    static func text(_ refusal: Relay.Refusal) -> String {
        switch refusal {
        case .notOpen: "This part is taken."
        case .speakingPartCannotBeSilent: "A speaking part needs a voice."
        }
    }
}

struct DeleteProductionButton: View {
    let production: Production
    @Environment(PlaysLibrary.self) private var plays
    @Environment(\.dismiss) private var dismiss
    @State private var confirming = false

    var body: some View {
        Button("Delete Ear Drama", role: .destructive) { confirming = true }
            .deleteProductionDialog(production, isPresented: $confirming) { dismiss() }
    }
}

extension View {
    /// Deleting a production deletes its folder: every take, the room tone, the mix (§6).
    func deleteProductionDialog(_ production: Production, isPresented: Binding<Bool>,
                                then done: @escaping () -> Void = {}) -> some View {
        modifier(DeleteProductionDialog(production: production, isPresented: isPresented, done: done))
    }
}

private struct DeleteProductionDialog: ViewModifier {
    let production: Production
    @Binding var isPresented: Bool
    let done: () -> Void
    @Environment(PlaysLibrary.self) private var plays

    func body(content: Content) -> some View {
        content.confirmationDialog("Delete \(production.title)?", isPresented: $isPresented) {
            Button("Delete Ear Drama and Its Recordings", role: .destructive) {
                try? plays.store.delete(production.id)
                VoiceCast.forget(production: production.id)
                done()
            }
        } message: {
            Text("Every take is removed from this device.")
        }
    }
}

/// iPhone's push for one part.
struct PartScreen: View {
    let productionID: String
    let part: PartID
    var replacing: String?
    @Environment(PlaysLibrary.self) private var plays

    var body: some View {
        if let production = plays.store.production(productionID), let script = plays.castScript(for: production) {
            PartDetail(production: production, script: script, part: part, replacing: replacing, dismissWhenDone: true)
        } else {
            EmptyState("Ear drama not found", systemImage: "questionmark.square.dashed")
        }
    }
}

/// The part's own panel: its recording when it is the part being recorded,
/// otherwise its lines to read along.
struct PartDetail: View {
    let production: Production
    let script: PlayScript
    let part: PartID?
    /// A line of a finished part being replaced on a published play (P12): the recorder opens on it.
    var replacing: String?
    /// Only iPhone's pushed screen goes back when the part is done; beside the
    /// cast sheet (iPad, the Mac window) the panel simply turns to the lines.
    var dismissWhenDone = false

    @Environment(PlaysLibrary.self) private var plays
    @Environment(SharedPlays.self) private var shared
    @Environment(AppStore.self) private var app
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        if let part {
            // The part being recorded is recorded in the reader (PLAYS-DESIGN §2.9); this panel keeps its lines.
            let studio = StudioOpen.target(for: part, production: production.id, replacing: replacing, plays: plays, shared: shared)
            List {
                if let studio {
                    Button {
                        StudioOpen.open(studio, scriptID: script.id,
                                        line: replacing ?? StudioOpen.firstOpen(part, production: production.id, script: script, plays: plays, shared: shared),
                                        app: app, openWindow: openWindow)
                    } label: {
                        Label("Open the Studio", systemImage: "mic")
                    }
                    .accessibilityIdentifier("open-studio")
                }
                ForEach(script.lines(for: part)) { line in
                    ScriptLineText(line: line)
                        .modifier(ReportTakeMenu(production: production, script: script, lineID: line.id))
                }
            }
            .navigationTitle(part.title)
        } else {
            EmptyState("Choose a part", systemImage: "theatermasks")
        }
    }
}

// MARK: - Listen through, finish, keep

/// Listen through, any time (C5, C6; §2.6-2.7). A complete play is Recorded (§2.14): the finished block leads, with
/// Play, Share and Save a Copy. An incomplete one runs the listen plan live: takes from their files, the other
/// speaking lines read by the device voice, labeled, never stored.
struct ListenThrough: View {
    let production: Production
    let script: PlayScript
    /// Set where this device does not hold every take of a Recorded shared play: the one fact in the block's place.
    var elsewhere: String? = nil
    /// Ink only when nothing to record or take leads (PLAYS-DESIGN §2.16).
    var leads = true
    @Environment(PlaysLibrary.self) private var plays
    @Environment(AudioPlayer.self) private var player
    @State private var live: LiveListenThrough
    @State private var error: String?
    /// Sounds this device lacks, named before a mix, a share or a save (B32 §7).
    @State private var lacking: [String] = []

    init(production: Production, script: PlayScript, elsewhere: String? = nil, leads: Bool = true) {
        self.leads = leads
        self.production = production
        self.script = script
        self.elsewhere = elsewhere
        _live = State(initialValue: .system(cast: .production(production.id, script: script)))
    }

    var body: some View {
        let missing = Relay.missingSpeech(production, script).count
        let retake = Relay.needsRetake(production, script).count
        let complete = missing == 0 && retake == 0
        Group {
            if complete {
                RecordedBlock(production: production, script: script, sources: sources, lacking: lacking)
            } else if live.isRunning {
                liveTransport
            } else {
                if let elsewhere {
                    Text(verbatim: elsewhere).foregroundStyle(Color.brandTextMuted)
                }
                ActionRow {
                    Button {
                        Task { await listenLive() }
                    } label: {
                        Label("Listen Through", systemImage: "play.fill")
                    }
                    .pageAction(primary: leads)
                    #if os(iOS) || os(macOS)
                    ReadAlongButton(production: production)
                    #endif
                }
                PersonalVoiceToggle(live: live)
            }
            if missing > 0 {
                Text(missing == 1 ? "1 line still needs a voice." : "\(missing) lines still need a voice.")
                    .foregroundStyle(Color.brandTextMuted)
            } else if retake > 0 {
                Text(retake == 1 ? "1 line needs a re-take with headphones." : "\(retake) lines need a re-take with headphones.")
                    .foregroundStyle(Color.brandTextMuted)
            }
            if let error {
                Label(error, systemImage: "exclamationmark.triangle").foregroundStyle(Color.semanticError)
            }
        }
        .task(id: production.chosenFingerprint) { lacking = missingSounds() }
        .onChange(of: production.chosenFingerprint) { live.stop() }
        .onDisappear { live.stop() }
    }

    private var sources: SoundSources? {
        SoundMix.hasSound(production.sound) ? SoundSources(own: plays.ownSounds, pack: plays.soundPack) : nil
    }

    /// The names of the sounds the mix would need that this device lacks (an own sound made elsewhere, a pack file not
    /// downloaded): the mix and the export refuse them by name, never drop them silently.
    private func missingSounds() -> [String] {
        guard let sources else { return [] }
        do {
            _ = try MixTimeline.build(script: script, production: production, resolveSound: { sources.info($0, $1) })
            return []
        } catch let MixTimeline.Failure.missingSounds(ids) {
            return MissingSounds.names(ids, in: production, plays: plays)
        } catch {
            return []
        }
    }

    /// The line being heard, its speaker, and "Device voice" when the device
    /// reads it, so a stand-in never passes as a person (§5 rule 3).
    @ViewBuilder private var liveTransport: some View {
        if let entry = live.current, let line = script.lines.first(where: { $0.id == entry.lineID }) {
            VStack(alignment: .leading, spacing: Spacing.s1) {
                if entry.isDeviceVoice {
                    Label("Device voice", systemImage: "waveform").font(TypeRamp.caption)
                        .foregroundStyle(Color.brandSecondary)
                }
                ScriptLineText(line: line)
            }
        }
        Button {
            live.stop()
        } label: {
            Label("Stop", systemImage: "stop.fill")
                .foregroundStyle(Color.brandPrimary)
        }
        .tint(Color.brandPrimary)
    }

    private func listenLive() async {
        guard let latest = plays.store.production(production.id) else { return }
        player.pause()
        error = nil
        let store = plays.store
        let reads: (PartID) -> Bool = { [live] part in !part.isSpeaking && live.reads(part) }
        let plan = Relay.listenPlan(latest, script, reads: reads)
        // The Sound part's cues at their lines, ducked under each voice (B32 §4.4).
        let cues = sources.map { sources in
            ListenCues(entries: SoundBoard.listenCues(script, latest, plan: plan, isMusic: sources.isMusic), url: { src in
                if case let .take(id) = src { return latest.take(id).map { store.takeURL(latest, $0) } }
                return sources.url(src)
            }, player: SystemCuePlayer())
        }
        await live.run(plan, takeURL: { store.takeURL(latest, $0) }, cues: cues)
    }
}

/// "Use my Personal Voice" (§5 rule 6): offered where the system has Personal
/// Voice, for the live listen-through only. Turning it on asks once.
private struct PersonalVoiceToggle: View {
    let live: LiveListenThrough
    @State private var status = SystemListenSpeaker.personalVoiceStatus

    var body: some View {
        if status == .authorized || status == .notDetermined {
            Toggle("Use my Personal Voice", isOn: Binding(get: { live.usesPersonalVoice && status == .authorized }) { on in
                guard on else {
                    live.usesPersonalVoice = false
                    return
                }
                Task {
                    if status == .notDetermined {
                        status = await AVSpeechSynthesizer.requestPersonalVoiceAuthorization()
                    }
                    live.usesPersonalVoice = status == .authorized
                }
            })
        }
    }
}

// MARK: - A line as printed

/// A script line with its printed directions kept apart from the words said
/// (§3, Decision 059); nothing is rewritten.
struct ScriptLineText: View {
    let line: ScriptLine
    var large = false
    /// The text color on a board (the performer's own line box); nil is the page's.
    var ink: Color? = nil
    var showsRole = true

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s1) {
            if showsRole, let role = line.role {
                Text(verbatim: role).font(TypeRamp.caption).foregroundStyle(ink ?? Color.brandTextMuted)
            }
            if line.kind == .speech {
                spoken
                .font(large ? TypeRamp.sectionHeader : TypeRamp.body)
                .foregroundStyle(ink ?? Color.brandText)
                .fixedSize(horizontal: false, vertical: true)
            } else {
                Text(verbatim: PlayPage.plain(line.source ?? ""))
                    .italic()
                    .font(large ? TypeRamp.sectionHeader : TypeRamp.body)
                    .foregroundStyle(ink ?? Color.brandTextMuted)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }

    private var spoken: Text {
        let parts = line.parts ?? []
        guard let first = parts.first else { return Text(verbatim: "") }
        return parts.dropFirst().reduce(styled(first)) { text, part in Text("\(text) \(styled(part))") }
    }

    private func styled(_ part: LinePart) -> Text {
        switch part {
        case let .say(words): Text(verbatim: words)
        case let .direction(words), let .mic(words), let .sound(words):
            Text(verbatim: "(\(words))").italic().foregroundStyle(ink ?? Color.brandTextMuted)
        }
    }
}
#endif
