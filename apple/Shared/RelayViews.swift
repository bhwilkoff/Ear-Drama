#if os(iOS) || os(macOS)
import SwiftUI

// Your parts, and the teacher's receiving end (PLAYS-DESIGN §12.11, iOS-DESIGN §4.20, macOS-DESIGN §4.10): a seat at home.
// Its parts from the class, each line with its take's state on this device ("On this device · sends when Ms. Ortiz is in
// Ear Drama", "Sending", "Sent") and the teacher's review. The takes are the studio's own, recorded in a production kept on
// this device; the sender is RelayHub. Every word is a label, a fact, a warning or a refusal.

/// The lines of a part with each take's state. A plain stack (no List), so it draws in a screen and to a PNG.
struct RelayLinesView: View {
    let rows: [RelayCore.Row]

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(rows) { row in
                VStack(alignment: .leading, spacing: 2) {
                    Text(verbatim: row.text).font(TypeRamp.body)
                    if let state = row.state { Text(verbatim: state).font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted) }
                    if let review = row.review {
                        Text(verbatim: review).font(TypeRamp.caption).foregroundStyle(row.again ? Color.semanticError : Color.brandTextMuted)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.vertical, 8)
                .accessibilityElement(children: .combine)
                Divider()
            }
        }
    }
}

/// The classes this device holds a seat in (names only; the key is in the Keychain).
nonisolated enum HomeSeats {
    private static let key = "ed.homeSeats"
    static func load() -> [SeatLink] {
        guard let d = UserDefaults.standard.data(forKey: key), let l = try? JSONDecoder().decode([SeatLink].self, from: d) else { return [] }
        return l
    }
    static func add(_ s: SeatLink) {
        let l = load().filter { $0.classID != s.classID } + [s]
        if let d = try? JSONEncoder().encode(l) { UserDefaults.standard.set(d, forKey: key) }
    }
}

struct PartsScreen: View {
    @Environment(PlaysLibrary.self) private var plays
    @Environment(AppStore.self) private var app
    @Environment(\.openWindow) private var openWindow
    @State private var blocks: [Block] = []
    @State private var loaded = false
    @State private var failure: String?
    @State private var classCode = ""
    @State private var seatList: ReadSeatList?
    @State private var way: SeatDoor.Way?
    @State private var fromLink = JoinHold.classCode != nil
    /// A class code from a link or the Join field goes to that class's names, unless this device already holds a seat in it.
    @State private var asked = JoinHold.classCode != nil

    private let classWire = WorkerReadClass(api: .shared)
    private let vault: any SeatKeyVault = KeychainSeatVault()

    struct Block: Identifiable {
        var id: String { seat.classID + "/" + production.id }
        var seat: SeatLink
        var className: String
        var production: SeatHome.Production
        var script: PlayScript
        var key: String
    }

    var body: some View {
        List {
            if asked || HomeSeats.load().isEmpty {
                if way == nil, !fromLink {
                    Section {
                        TextField("Class code", text: $classCode)
                            #if os(iOS)
                            .textInputAutocapitalization(.characters)
                            #endif
                            .autocorrectionDisabled()
                        Button("Next") { Task { await loadSeats() } }.disabled(classCode.isEmpty)
                    }
                }
                if way == .card {
                    Section { SeatPinStep(code: classCode) { got in await seated(got) } }
                }
                if let seatList {
                    Section(seatList.class.name) {
                        ForEach(seatList.seats) { s in
                            Button { Task { await claim(s, seatList.class.id) } } label: { Text(verbatim: s.label).font(TypeRamp.body) }
                        }
                    }
                }
            } else if loaded && blocks.isEmpty && failure == nil {
                Text("No parts yet.").font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
            }
            ForEach(asked ? [] : blocks) { b in
                Section("\(b.seat.label) \u{00B7} \(b.className)") {
                    Text(verbatim: b.production.title).font(TypeRamp.bodyStrong)
                    let first = parts(b).first { seatSent(b, $0) < seatLines(b, $0).count }
                    ForEach(parts(b), id: \.self) { part in partBlock(b, part, leads: part == first) }
                }
            }
            if let failure { Label(failure, systemImage: "exclamationmark.triangle").foregroundStyle(Color.semanticError) }
        }
        .navigationTitle("Your Parts")
        .task {
            if let held = JoinHold.classCode {
                classCode = held
                await loadSeats()
            }
            // While a class's names are asked for, the page is those names: loading the parts would clear their refusal.
            if !asked { await load() }
        }
        .onChange(of: plays.relay.revision) { _, _ in rebuild() }
        .refreshable { await load() }
    }

    private func parts(_ b: Block) -> [String] {
        var seen = Set<String>()
        return b.production.assignments.map(\.part).filter { seen.insert($0).inserted }
    }

    @ViewBuilder
    private func partBlock(_ b: Block, _ part: String, leads: Bool) -> some View {
        let lines = seatLines(b, part)
        let sent = seatSent(b, part)
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(verbatim: "\(PartID(rawValue: part).title) \u{00B7} \(lines.count == 1 ? "1 line" : "\(lines.count) lines")").font(TypeRamp.bodyStrong)
                Text(verbatim: RelayCore.sentLine(sent, of: lines.count)).font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
                    .monospacedDigit()
            }
            Spacer()
            if sent < lines.count {
                Button("Record") { record(b, PartID(rawValue: part)) }
                    .buttonStyle(.play(leads ? .ink : .way))
                    .accessibilityIdentifier("parts-record")
            }
        }
        RelayLinesView(rows: rowsFor(b, lines))
    }

    private func seatLines(_ b: Block, _ part: String) -> [ScriptLine] {
        b.script.lines.filter { $0.part.rawValue == part && mine(b).contains($0.id) }
    }

    private func seatSent(_ b: Block, _ part: String) -> Int {
        RelayCore.sentCount(lines: seatLines(b, part), remote: Dictionary(b.production.takes.map { ($0.lineID, $0) }, uniquingKeysWith: { _, n in n }))
    }

    private func mine(_ b: Block) -> Set<String> {
        Set(RelayCore.assignedLines(cast: b.script.lines.map { ($0.id, $0.part.rawValue) }, assignments: b.production.assignments))
    }

    private func rowsFor(_ b: Block, _ lines: [ScriptLine]) -> [RelayCore.Row] {
        let local = plays.store.findShared(b.production.id)
        let remote = Dictionary(b.production.takes.map { ($0.lineID, $0) }, uniquingKeysWith: { _, n in n })
        let link = local.flatMap { plays.store.share($0.id) }
        let sender = local.flatMap { plays.relay.sender(for: $0.id) }
        return RelayCore.rows(lines: lines, local: local, remote: remote, sentHere: Set(link?.sent ?? []), refused: link?.refused ?? [:],
                              sending: sender?.sending, name: sender?.name ?? receiverName[b.production.id])
    }

    @State private var receiverName: [String: String] = [:]

    private func rebuild() { blocks = blocks }

    private func load() async {
        failure = nil
        var out: [Block] = []
        for seat in HomeSeats.load() {
            guard let key = vault.key(forClass: seat.classID) else { continue }
            do {
                let home = try await WorkerSeat(api: .shared).home(key: key)
                for p in home.productions where !p.assignments.isEmpty {
                    let got = await plays.resolved(id: p.scriptID, revision: p.scriptRevision, who: .seat(key: key, pid: p.id), fit: OwnShare.Fit.seat(p.assignments))
                    guard let script = got.script else { failure = OwnShare.scriptLine(got.failure).isEmpty ? ReadCore.refusal("revision_mismatch") : OwnShare.scriptLine(got.failure); continue }
                    out.append(Block(seat: seat, className: home.class.name, production: p, script: script, key: key))
                    if let r = try? await WorkerSeat(api: .shared).receiver(key: key, pid: p.id), let n = r.name { receiverName[p.id] = n }
                }
            } catch let f as ReadFailure { failure = ReadCore.refusal(f.code == "seat_key_required" ? "seat_key_required" : f.code) } catch { failure = ReadCore.refusal("error") }
        }
        blocks = out
        loaded = true
        for b in out { if let l = plays.store.findShared(b.production.id) { await plays.relay.kick(l.id) } }
    }

    private func loadSeats() async {
        failure = nil
        seatList = nil
        way = nil
        do {
            switch try await classWire.classWay(code: classCode) {
            case .card:
                if asked, HomeSeats.load().contains(where: { $0.code != nil && $0.code == JoinCore.clean(classCode) }) { settle(); return }
                way = .card
            case .names:
                let list = try await classWire.seatList(code: classCode)
                if asked, HomeSeats.load().contains(where: { $0.classID == list.class.id }) { settle(); return }
                seatList = list
                way = .names
            }
        } catch let f as ReadFailure { failure = ReadCore.refusal(f.code); fromLink = false; JoinHold.hold(nil) } catch { failure = ReadCore.refusal("error"); fromLink = false; JoinHold.hold(nil) }
    }

    /// The asked class is answered: the held code is let go and the page is this device's parts again.
    private func settle() {
        JoinHold.hold(nil)
        asked = false
        seatList = nil
        way = nil
        fromLink = false
        classCode = ""
    }

    private func seated(_ got: ReadSeatJoin) async {
        vault.set(got.seatKey, forClass: got.class.id)
        HomeSeats.add(SeatLink(classID: got.class.id, label: got.seat.label, code: JoinCore.clean(classCode)))
        settle()
        await load()
    }

    private func claim(_ s: ReadSeatList.Seat, _ classID: String) async {
        failure = nil
        do {
            let r = try await classWire.seatClaim(code: classCode, seat: s.id, move: false)
            vault.set(r.seatKey, forClass: classID)
            HomeSeats.add(SeatLink(classID: classID, label: s.label, code: JoinCore.clean(classCode)))
            settle()
            await load()
        } catch let f as ReadFailure { failure = ReadCore.refusal(f.code) } catch { failure = ReadCore.refusal("error") }
    }

    /// Opens the studio on a production kept on this device, linked to the seat; its takes then pass through whenever the teacher's app is open.
    private func record(_ b: Block, _ part: PartID) {
        do {
            let target = try plays.store.seatStudio(part: part, script: b.script, pid: b.production.id, classID: b.seat.classID,
                                                    label: b.seat.label, key: b.key, assignments: b.production.assignments, vault: vault)
            Task { await plays.relay.kick(target.production) }
            StudioOpen.open(target, scriptID: b.script.id, line: nil, app: app, openWindow: openWindow)
        } catch { failure = ReadCore.refusal("error") }
    }
}
#endif
