#if os(iOS) || os(macOS)
import SwiftUI

// Stations on the iPhone, iPad, and Mac (iOS-DESIGN §4.9, macOS-DESIGN §4.3):
// a row a station, Tonight in 19xx first and then the genre stations, each
// with what is on now and Listen live; then tonight's evening as a List of its
// slots on the one clock. The TV has its own focus-driven screen.

struct RadioScreen: View {
    @Environment(CatalogStore.self) private var catalog
    @State private var load: RadioLoad = .loading
    @State private var stations: StationsLoad = .loading
    @State private var attempt = 0
    /// The year the listener picked for today, or nil for the published one.
    @State private var picked: String?
    @State private var offer = RadioDownloadOffer()

    private struct Key: Hashable { let date: String; let load: Int; let attempt: Int; let picked: String? }
    private struct OfferKey: Hashable { let evening: String?; let stations: [String]; let load: Int }

    private var eveningID: String? {
        if case let .evening(evening) = load { return evening.day.evening }
        return nil
    }

    /// What the radio could save: tonight's evening, then each genre station's next hours.
    private func downloadSources(now: Date) -> [RadioDownloadSource] {
        var sources: [RadioDownloadSource] = []
        if case let .evening(evening) = load {
            sources.append(RadioDownloadSource(id: "tonight", name: "Tonight in \(evening.day.year)",
                                               slots: RadioDownload.slots(evening.day.slots, now: now)))
        }
        for station in stations.stations {
            sources.append(RadioDownloadSource(id: station.genre, name: station.name,
                                               slots: RadioDownload.slots(station.slots, now: now, span: RadioDownload.stationSpan)))
        }
        return sources
    }

    var body: some View {
        TimelineView(.periodic(from: .now, by: 15)) { context in
            content(now: context.date)
                .task(id: Key(date: RadioClock.localDate(context.date), load: catalog.loadKey, attempt: attempt,
                              picked: picked)) {
                    load = await RadioLoad.load(catalog: catalog, now: context.date, evening: picked)
                }
        }
        .task(id: attempt) { stations = await StationsLoad.load() }
        .task(id: OfferKey(evening: eveningID, stations: stations.stations.map(\.genre), load: catalog.loadKey)) {
            await offer.resolve(downloadSources(now: Date()), catalog: catalog)
        }
        .navigationTitle("Stations")
    }

    @ViewBuilder private func content(now: Date) -> some View {
        switch load {
        case .loading:
            List { SkeletonRows() }
        case .nothing where !stations.stations.isEmpty:
            PageBody { StationsSection(evening: nil, stations: stations.stations, now: now) }
        case .nothing:
            EmptyState("No evening is published for today", systemImage: "radio")
        case .failed:
            EmptyState("Tonight could not load", systemImage: "wifi.slash",
                       action: .init(title: "Try Again") { attempt += 1 })
        case let .evening(evening):
            EveningList(evening: evening, stations: stations.stations, now: now, picked: $picked,
                        download: RadioDownloadMenu(offer: offer, sources: downloadSources(now: now)))
        }
    }
}

private struct EveningList: View {
    let evening: RadioEvening
    let stations: [Station]
    let now: Date
    @Binding var picked: String?
    let download: RadioDownloadMenu
    @Environment(AudioPlayer.self) private var player
    @Environment(AppStore.self) private var store
    @Environment(LiveRadio.self) private var live
    /// Moves VoiceOver to tonight's heading when Tonight's row is pressed before the evening.
    @AccessibilityFocusState private var scheduleFocused: Bool
    private static let scheduleID = "tonight-schedule"

    var body: some View {
        #if os(macOS)
        // Radio's two ways in, side by side: what is on each station, and tonight's listing (macOS-DESIGN §4.3).
        WidePage {
            TwoPanes {
                StationsSection(evening: evening, stations: stations, now: now)
            } right: {
                heading
                listing
                witness
            }
        }
        #else
        ScrollViewReader { scroll in
            List {
                StationsSection(evening: evening, stations: stations, now: now) {
                    withAnimation { scroll.scrollTo(Self.scheduleID, anchor: .top) }
                    scheduleFocused = true
                }
                Section { heading.id(Self.scheduleID) }
                Section { listing }
                if evening.day.witness?.url != nil, evening.day.witnessLine != nil { Section { witness } }
            }
            .pageMargins()
        }
        #endif
    }

    @ViewBuilder private var heading: some View {
        VStack(alignment: .leading, spacing: Spacing.s1) {
            Text(verbatim: "Tonight in \(evening.day.year)")
                .font(TypeRamp.sectionHeader)
            Text(verbatim: RadioClock.longDate(evening.day.evening))
                .font(TypeRamp.body)
            if let line = evening.day.stationLine {
                Text(verbatim: line)
                    .font(TypeRamp.caption)
                    .foregroundStyle(Color.brandTextMuted)
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
        .accessibilityFocused($scheduleFocused)
        if evening.choices.count > 1 {
            // Decision 067: another published year for the same date.
            Picker("Year", selection: Binding(get: { evening.day.evening }, set: { year in
                if live.day == evening.day { live.stop() }
                picked = year
            })) {
                // Two evenings can share a year; only their dates tell them apart.
                ForEach(evening.choices, id: \.self) { choice in
                    let year = String(choice.prefix(4))
                    Text(verbatim: evening.choices.filter { $0.hasPrefix(year) }.count > 1 ? AirDate.medium(choice) : year).tag(choice)
                }
            }
            .pickerStyle(.menu)
            #if os(macOS)
            .fixedSize()
            #endif
        }
        download
    }

    private var listing: some View {
        let slots = evening.day.slots
        let onAir = RadioClock.onAir(slots, at: now)
        return VStackOnMac {
            ForEach(RadioClock.entries(slots, isDead: { evening.detail(for: $0) == nil }), id: \.self) { entry in
                switch entry {
                case .slot(let index):
                    SlotRow(slot: slots[index], zone: evening.zone, detail: evening.detail(for: slots[index]),
                            isNow: index == onAir.index) { detail in
                        live.stop()
                        player.isMuted = store.isMuted
                        player.play(detail, from: 0)
                    }
                    .pageRow()
                case .run(let indices):
                    GapRun(slots: indices.map { slots[$0] }, zone: evening.zone,
                           isNow: onAir.index.map(indices.contains) ?? false)
                        .pageRow()
                }
            }
        }
    }

    @ViewBuilder private var witness: some View {
        if let url = evening.day.witness?.url, let line = evening.day.witnessLine {
            Link(destination: url) {
                Text(verbatim: "Schedule: \(line)")
                    .font(TypeRamp.caption)
            }
        }
    }
}

/// Rows stacked tight on a Mac page; a List stacks its own.
private struct VStackOnMac<Rows: View>: View {
    @ViewBuilder let rows: () -> Rows

    var body: some View {
        #if os(macOS)
        VStack(alignment: .leading, spacing: 0) { rows() }
        #else
        rows()
        #endif
    }
}

/// The stations row (iOS-DESIGN §4.9): Tonight in 19xx first, then each genre
/// station, each with what is on now and one Listen live. A genre station's
/// episodes are resolved only when someone tunes in.
private struct StationsSection: View {
    @State private var tuning = false
    let evening: RadioEvening?
    let stations: [Station]
    let now: Date
    /// Set where tonight's schedule is further down the same list: before the evening, Tonight's row goes there.
    var toSchedule: (() -> Void)? = nil
    @Environment(AudioPlayer.self) private var player
    @Environment(AppStore.self) private var store
    @Environment(LiveRadio.self) private var live
    @Environment(CatalogStore.self) private var catalog

    var body: some View {
        PageSection {
            VStackOnMac {
                if let evening { tonight(evening).pageRow() }
                ForEach(stations) { station(for: $0).pageRow() }
            }
        }
    }

    private func tonight(_ evening: RadioEvening) -> some View {
        let slots = evening.day.slots
        let onAir = RadioClock.onAir(slots, at: now)
        let slot = onAir.index.map { slots[$0] }
        let note: String? = switch onAir.phase {
        case .before: slots.first.map { "Starts at \(RadioClock.clock($0.utcStart))" }
        case .after: RadioClock.end(of: slots).map { "Ended at \(RadioClock.clock($0))" }
        case .during: slot.flatMap { evening.detail(for: $0) == nil ? RadioClock.gapNote($0) : nil }
        }
        let ended = onAir.phase == .after
        return StationRow(name: "Tonight in \(evening.day.year)", genre: nil, slot: slot, note: note,
                          isLive: live.day == evening.day,
                          canListen: ended ? evening.firstPlayable != nil : slot.flatMap { evening.detail(for: $0) } != nil,
                          startOver: ended, jump: onAir.phase == .before ? toSchedule : nil) {
            player.isMuted = store.isMuted
            if ended, let first = evening.firstPlayable {
                live.stop()
                player.play(first, from: 0)
            } else {
                live.tuneIn(evening.day, details: evening.details)
            }
        } stop: { stopLive() }
    }

    private func station(for station: Station) -> some View {
        let on = StationClock.onNow(station.slots, at: now)
        return StationRow(name: station.name, genre: station.genre, slot: on?.slot,
                          note: on?.slot.playableEpisode == nil ? RadioClock.stationGap(station.slots, at: now) : nil,
                          isLive: live.station == station.genre,
                          canListen: on?.slot.playableEpisode != nil && !tuning) {
            guard !tuning else { return }
            tuning = true
            Task {
                let slots = StationClock.ahead(station.slots, from: Date())
                let details = await StationsLoad.details(slots, catalog: catalog)
                player.isMuted = store.isMuted
                live.tuneIn(station: station, slots: slots, details: details)
                tuning = false
            }
        } stop: { stopLive() }
    }

    private func stopLive() {
        player.pause()
        live.stop()
    }
}

/// A station as the grammar's row: its show's window (the picture, else the star, else the title
/// block), the station's name, an event line of what is on. The whole row is its one action: a page of
/// stations is eight equal choices, so the mark is a hollow ring and ink is kept for the one on the air.
struct StationRow: View {
    let name: String
    let genre: String?
    let slot: RadioSlot?
    let note: String?
    let isLive: Bool
    let canListen: Bool
    var startOver = false
    var jump: (() -> Void)? = nil
    let listen: () -> Void
    let stop: () -> Void
    @Environment(\.horizontalSizeClass) private var sizeClass

    private var row: some View {
        let episode = slot?.playableEpisode
        return HStack(spacing: Spacing.s3) {
            if let episode {
                SeriesKeyWindow(key: GrammarSlot.seriesKey(episode.id), name: episode.series, side: 48)
            } else {
                PictureWindow(art: nil, name: name, genre: genre, side: 48)
            }
            VStack(alignment: .leading, spacing: 2) {
                Text(verbatim: name)
                    .font(TypeRamp.bodyStrong)
                    .foregroundStyle(Color.brandText)
                    .multilineTextAlignment(.leading)
                EventLine(facts: [episode?.series, episode?.title, note])
            }
            Spacer(minLength: 0)
            if isLive {
                if sizeClass != .compact {
                    Text("Listening live").font(TypeRamp.bodyStrong).foregroundStyle(Color.brandText)
                }
                Image(systemName: "dot.radiowaves.left.and.right")
                    .font(TypeRamp.body)
                    .foregroundStyle(Color.brandOnPrimary)
                    .frame(width: 36, height: 36)
                    .background(Circle().fill(Color.brandPrimary))
            } else if jump != nil {
                Image(systemName: "chevron.down")
                    .font(TypeRamp.body)
                    .foregroundStyle(Color.brandText)
                    .frame(width: 36, height: 36)
                    .accessibilityHidden(true)
            } else if canListen {
                Image(systemName: startOver ? "arrow.counterclockwise" : "play.fill")
                    .font(TypeRamp.body)
                    .foregroundStyle(Color.brandText)
                    .frame(width: 36, height: 36)
                    .overlay { Circle().strokeBorder(Color.brandBorder, lineWidth: 1) }
            }
        }
        .frame(minHeight: 64)
        .contentShape(Rectangle())
    }

    var body: some View {
        let episode = slot?.playableEpisode
        let facts = [episode?.series, episode?.title, note].compactMap { $0 }.joined(separator: ", ")
        Group {
            if isLive {
                Button(action: stop) { row }
                    .stationButtonStyle()
                    .accessibilityLabel("Listening live to \(name)")
                    .accessibilityValue(facts)
                    .accessibilityHint("Stops listening live")
            } else if let jump {
                Button(action: jump) { row }
                    .stationButtonStyle()
                    .accessibilityLabel("\(name) schedule")
                    .accessibilityValue(facts)
            } else if canListen {
                Button(action: listen) { row }
                    .stationButtonStyle()
                    .accessibilityLabel(startOver ? "Replay \(name) from the start" : "Listen live to \(name)")
                    .accessibilityValue(facts)
            } else {
                row.accessibilityElement(children: .combine)
            }
        }
        // Without this the separator starts under the row's mark instead of the name.
        .alignmentGuide(.listRowSeparatorLeading) { _ in 48 + Spacing.s3 }
        .listRowBackground(isLive ? Color.brandSurfaceAlt : nil)
    }
}

/// A slot on the evening's clock as the grammar's row: the series' window, the series, an event
/// line of the time and the episode, and the length, or "Now" in ink on the slot on the air.
struct SlotRow: View {
    let slot: RadioSlot
    let zone: String
    let detail: EpisodeDetail?
    let isNow: Bool
    let play: (EpisodeDetail) -> Void

    var body: some View {
        let time = RadioClock.timeLabel(slot, zone: zone).local
        let length = slot.lengthMin > 0 ? "\(slot.lengthMin) min" : nil
        if let detail {
            let series = slot.playableEpisode?.series ?? detail.episode.seriesName
            // The length rides the event line where a Play button crowds the right edge (375 pt).
            NavigationLink(value: Route.episode(detail.episode.id)) {
                GrammarRow(visual: .window(detail.episode.seriesWindowArt, name: detail.episode.seriesName,
                                           genre: detail.episode.seriesGenre),
                           title: series, sub: [time, length, detail.episode.displayTitle], badge: isNow ? "Now" : nil,
                           playLabel: "Play \(detail.episode.displayTitle), \(series)",
                           onPlay: { play(detail) })
            }
            .navigationLinkIndicatorVisibility(.hidden)
            .listRowBackground(isNow ? Color.brandSurfaceAlt : nil)
            .accessibilityAddTraits(isNow ? .isSelected : [])
        } else {
            // A gap is stated, never filled (R9): one quiet line with no picture frame. The paper's printed text is not drawn until the owner rules on it.
            GapLine(time: time, name: slot.knownSeries ?? RadioClock.gapNote(slot), isNow: isNow)
                .listRowBackground(isNow ? Color.brandSurfaceAlt : nil)
                .accessibilityAddTraits(isNow ? .isSelected : [])
        }
    }
}

/// A run of slots with no recording: one quiet line that opens to the individual lines (their
/// names where the data has them).
struct GapRun: View {
    let slots: [RadioSlot]
    let zone: String
    let isNow: Bool
    @State private var open = false

    var body: some View {
        let label = RadioClock.runLabel(slots)
        Button {
            withAnimation { open.toggle() }
        } label: {
            HStack(alignment: .firstTextBaseline, spacing: Spacing.s2) {
                Text(verbatim: "\(label.span) \u{00B7} \(label.note)")
                    .font(TypeRamp.caption)
                    .multilineTextAlignment(.leading)
                Spacer(minLength: 0)
                if isNow {
                    Text(verbatim: "Now")
                        .font(TypeRamp.caption.weight(.semibold))
                        .foregroundStyle(Color.brandOnPrimary)
                        .padding(.horizontal, Spacing.s2)
                        .padding(.vertical, 2)
                        .background(Capsule().fill(Color.brandPrimary))
                }
                Image(systemName: open ? "chevron.up" : "chevron.down").font(TypeRamp.caption)
            }
            .foregroundStyle(Color.brandTextMuted)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityHint(open ? "Hides the programs" : "Lists the programs")
        if open {
            ForEach(slots) { slot in
                GapLine(time: RadioClock.timeLabel(slot, zone: zone).local,
                        name: slot.knownSeries ?? RadioClock.gapNote(slot), isNow: false)
            }
        }
    }
}

/// A slot with no surviving recording: its time, then the program's name where the data has one, else
/// the reason. Nothing is there to show, so there is no window.
struct GapLine: View {
    let time: String
    let name: String
    let isNow: Bool

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: Spacing.s3) {
            Text(verbatim: time)
                .font(TypeRamp.tabular)
            Text(verbatim: name)
                .font(TypeRamp.caption)
                .lineLimit(2)
            Spacer(minLength: 0)
            if isNow {
                Text(verbatim: "Now")
                    .font(TypeRamp.caption.weight(.semibold))
                    .foregroundStyle(Color.brandOnPrimary)
                    .padding(.horizontal, Spacing.s2)
                    .padding(.vertical, 2)
                    .background(Capsule().fill(Color.brandPrimary))
            }
        }
        .foregroundStyle(Color.brandTextMuted)
        .accessibilityElement(children: .combine)
    }
}

private extension View {
    /// Borderless: the control draws its own round or capsule face.
    func stationButtonStyle() -> some View { buttonStyle(.borderless) }
}

#endif
