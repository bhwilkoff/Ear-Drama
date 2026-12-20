import SwiftUI

// Voices (contract §3.3 `voices`): the most heard people as round faces, a person's portrait or
// their monogram, each opening the person's page. Browse's third scope and Home's "Most heard
// voices" shelf read the same published list; a catalog without it has none, and nothing draws.

/// A voice: the round face over the name and the episodes they are heard in.
struct VoiceFace: View {
    let row: PersonRow
    var side: CGFloat = 84

    var body: some View {
        VStack(spacing: Spacing.s1) {
            PictureWindow(art: row.person.art, name: row.person.name, genre: nil, side: side, round: true)
            Text(verbatim: row.person.name)
                .font(TypeRamp.caption.weight(.semibold))
                .foregroundStyle(Color.brandText)
                .lineLimit(2)
            Text(verbatim: PersonRowLabel.count(row.episodes))
                .font(TypeRamp.caption)
                .foregroundStyle(Color.brandTextMuted)
                .lineLimit(1)
        }
        .multilineTextAlignment(.center)
        .frame(width: side + Spacing.s6)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(row.person.name), \(PersonRowLabel.count(row.episodes))")
    }
}

/// The face as a link to the person's page.
struct VoiceLink: View {
    let row: PersonRow
    var side: CGFloat = 84

    var body: some View {
        #if os(tvOS)
        PushLink(value: Route.person(row.person.id)) {
            TVFace(art: row.person.art, name: row.person.name, line: PersonRowLabel.count(row.episodes))
        }
        .buttonStyle(TVBareButtonStyle())
        .accessibilityIdentifier("voice-face")
        #else
        PushLink(value: Route.person(row.person.id)) { VoiceFace(row: row, side: side) }
            .buttonStyle(.plain)
            .navigationLinkIndicatorVisibility(.hidden)
            .accessibilityIdentifier("voice-face")
        #endif
    }
}

/// Search's Voices scope: the count, then the faces, most heard first. Words in Search's field keep the names they
/// begin (Decision 092).
struct VoicesBrowse: View {
    var matching = ""
    @Environment(CatalogStore.self) private var catalog
    @State private var loaded: [PersonRow]?

    private var voices: [PersonRow]? { loaded }

    #if os(tvOS)
    private let side: CGFloat = 190
    #else
    private let side: CGFloat = 84
    #endif

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            if let voices {
                if voices.isEmpty {
                    EmptyState(typing ? "No matches for “\(matching)”" : "No voices listed yet",
                               systemImage: "person.wave.2")
                } else {
                    Text(verbatim: countText(voices.count, "voice", "voices"))
                        .font(TypeRamp.bodyStrong)
                        .foregroundStyle(Color.brandText)
                    #if os(tvOS)
                    // Six fixed columns (§3.0): every count fits and every face sits on one grid.
                    LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: TV.cardGap, alignment: .top), count: 6),
                              alignment: .leading, spacing: 56) {
                        ForEach(voices) { VoiceLink(row: $0) }
                    }
                    #else
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: side + Spacing.s6), spacing: Spacing.s3, alignment: .top)],
                              alignment: .leading, spacing: Spacing.s4) {
                        ForEach(voices) { VoiceLink(row: $0, side: side) }
                    }
                    #endif
                    PictureCredit(arts: voices.map(\.person.art), slot: side)
                }
            } else {
                ProgressView().frame(maxWidth: .infinity).padding(.top, Spacing.s6)
            }
        }
        .frame(maxWidth: .infinity, alignment: .topLeading)
        .task(id: "\(catalog.loadKey)#\(matching)") {
            guard catalog.state == .ready else { return }
            let asked = matching
            let found = typing ? await catalog.people(matching: asked) : await catalog.voices(limit: 300)
            guard !Task.isCancelled else { return }
            if typing, found.isEmpty {
                let all = await catalog.voices(limit: 100_000)
                guard !Task.isCancelled else { return }
                loaded = all.filter { SearchNarrowing.nameMatches($0.person.name, asked) }
            } else {
                loaded = found
            }
        }
    }

    private var typing: Bool { !matching.trimmingCharacters(in: .whitespaces).isEmpty }
}

/// Home's "Most heard voices": a row of faces that scrolls sideways, All opening Browse's scope.
struct VoicesShelf: View {
    let voices: [PersonRow]

    #if os(tvOS)
    private let side: CGFloat = 160
    #else
    private let side: CGFloat = 84
    #endif

    var body: some View {
        ScrollView(.horizontal) {
            HStack(alignment: .top, spacing: Spacing.s3) {
                ForEach(voices) { VoiceLink(row: $0, side: side) }
            }
            #if os(tvOS)
            .padding(.horizontal, 60)
            .padding(.vertical, Spacing.s6)
            #else
            .padding(.horizontal, Spacing.s4)
            .padding(.vertical, Spacing.s2)
            #endif
        }
        .scrollIndicators(.hidden)
        #if os(tvOS)
        .scrollClipDisabled()
        #endif
    }
}
