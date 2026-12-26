import Foundation

// The rows the served projection carries (docs/CATALOG-CONTRACT.md §3). Every
// value here is a pipeline output; nothing is computed on the client except
// display formatting (§5.5).

/// A served image (contract §3.3a, Decision 069): a Commons file with its
/// evidence. `url` takes a width; `credit` is set only where the license asks.
nonisolated struct Artwork: Codable, Hashable, Sendable {
    let url: URL
    var width: Int? = nil
    var height: Int? = nil
    var credit: String? = nil
    var evidence: URL? = nil
    /// Where a small crop centers (contract §3.3a), computed once in the pipeline.
    var face: FaceBox? = nil
    /// The picture's published levels (uniform-imagery-design §2), "k,o" in `art.grade`; nil for the identity or a catalog without the column.
    var grade: Grade? = nil

    /// The linear levels `k * v + o` a picture takes after the monochrome, in sRGB.
    struct Grade: Codable, Hashable, Sendable {
        var k: Double
        var o: Double
        static let identity = Grade(k: 1, o: 0)

        init(k: Double, o: Double) {
            (self.k, self.o) = (k, o)
        }

        init?(_ text: String?) {
            let v = (text ?? "").split(separator: ",").compactMap { Double($0.trimmingCharacters(in: .whitespaces)) }
            guard v.count == 2 else { return nil }
            self.init(k: v[0], o: v[1])
        }
    }

    /// A face box normalized to the image, origin at its top left: "x,y,w,h" in the projection.
    struct FaceBox: Codable, Hashable, Sendable {
        let x, y, w, h: Double

        init(x: Double, y: Double, w: Double, h: Double) {
            (self.x, self.y, self.w, self.h) = (x, y, w, h)
        }

        init?(_ text: String?) {
            let v = (text ?? "").split(separator: ",").compactMap { Double($0.trimmingCharacters(in: .whitespaces)) }
            guard v.count == 4, v[2] > 0, v[3] > 0 else { return nil }
            self.init(x: v[0], y: v[1], w: v[2], h: v[3])
        }
    }

    /// A crop square normalized to the image: origin at its top left, `w` and `h` its share
    /// of the image's width and height.
    struct CropRect: Hashable, Sendable {
        let x, y, w, h: Double
    }

    /// The square a small slot (a row tile, a cast face) shows (iOS-DESIGN R11a, contract
    /// §3.3a, the web's `API.cropRect` with the same golden cases): around the published
    /// face, the face about half the square and at most `maxZoom` times the largest square;
    /// without a face the largest square at 50 % across and 20 % down; nil when the picture
    /// is wide with no face (not cropped) or its size is unknown (the plain fill crop). `least` is
    /// the smallest square a window can take, as a fraction of the height: the square opens out to it.
    func cropRect(maxZoom: Double = 4, least: Double = 0) -> CropRect? {
        guard let a = aspectRatio, face != nil || !isWide else { return nil }
        let full = min(a, 1)
        func clamp(_ v: Double, _ lo: Double, _ hi: Double) -> Double { min(hi, max(lo, v)) }
        var (s, left, top) = (full, 0.5 * (a - full), 0.2 * (1 - full))
        if let f = face {
            s = clamp(max(2 * max(f.w * a, f.h), least), full / maxZoom, full)
            left = clamp((f.x + f.w / 2) * a - s / 2, 0, a - s)
            top = clamp(f.y + f.h / 2 - s / 2, 0, 1 - s)
        }
        return CropRect(x: left / a, y: top, w: s / a, h: s)
    }

    /// The square, in pixels, a lock screen is handed from a decoded `width` x `height` copy
    /// of this picture: the largest square, moved onto the face (no zoom: the system shows it
    /// large), or nil to hand over the whole.
    func squareCrop(width: Int, height: Int) -> (x: Int, y: Int, side: Int)? {
        guard width > 0, height > 0, width != height else { return nil }
        var sized = self
        (sized.width, sized.height) = (width, height)
        guard let r = sized.cropRect(maxZoom: 1) else { return nil }
        return (Int((r.x * Double(width)).rounded()), Int((r.y * Double(height)).rounded()), min(width, height))
    }

    /// Commons' standard thumbnail steps; any other width is refused upstream.
    static let steps = [120, 330, 500, 960]

    /// The one image helper: the smallest standard width covering `pixels`.
    func url(pixels: Double) -> URL {
        let width = Self.steps.first { Double($0) >= pixels } ?? Self.steps[Self.steps.count - 1]
        var parts = URLComponents(url: url, resolvingAgainstBaseURL: false)
        parts?.queryItems = [URLQueryItem(name: "width", value: String(width))]
        return parts?.url ?? url
    }

    /// Past this width over height a picture is wide; anything else is upright, a square
    /// included (iOS-DESIGN R11a, the same number as WEB-DESIGN §6.4a and ANDROID-DESIGN).
    static let wideAspect = 1.15

    /// Width over height from the projection, or nil when the size was never read.
    var aspectRatio: Double? {
        guard let width, let height, width > 0, height > 0 else { return nil }
        return Double(width) / Double(height)
    }

    /// The print beside a heading, or the plate above it. An unknown size is upright.
    var isWide: Bool { (aspectRatio ?? 0) > Self.wideAspect }
}

/// The first letter or digit of a name, skipping a leading article.
nonisolated enum ArtInitial {
    static func of(_ name: String) -> String {
        var rest = Substring(name).drop { !$0.isLetter && !$0.isNumber }
        for article in ["The ", "A ", "An "] where rest.lowercased().hasPrefix(article.lowercased()) {
            rest = rest.dropFirst(article.count)
            break
        }
        return rest.first { $0.isLetter || $0.isNumber }.map { String($0).uppercased() } ?? ""
    }
}

/// Whose face a series or episode wears: a person's name and served portrait.
nonisolated struct Face: Codable, Hashable, Sendable {
    let name: String
    let art: Artwork
}

/// Browse's orders (iOS-DESIGN §4.2): Popular is the default, then the web's three.
nonisolated enum SeriesSort: String, CaseIterable, Hashable, Sendable {
    case popular, name, episodes, firstAired
    var title: String {
        switch self {
        case .popular: "Most downloaded"
        case .name: "A to Z"
        case .episodes: "Most episodes"
        case .firstAired: "Oldest first"
        }
    }
}

nonisolated struct SeriesRow: Hashable, Sendable, Identifiable {
    let key: String
    let name: String
    let genre: String?
    let firstDate: String?
    let lastDate: String?
    let networks: [String]
    let episodeCount: Int
    /// The series' star and portrait (contract §3.3a), or nil: its art is then the typographic card.
    var face: Face? = nil
    /// The series' own picture (contract §3.3a): its show image, else its star, else the person heard
    /// most; nil on a catalog that predates `series.picture`. `pictureKind` is never said on a tile.
    var picture: Artwork? = nil
    var pictureKind: String? = nil
    /// The run histogram (`series.year_counts`): the first year, then one count per year; nil where
    /// the catalog has none, and the strip draws the first-to-last span.
    var yearCounts: [Int]? = nil
    /// The key the A to Z order sorts on, for Browse's letter index; nil where the catalog has none.
    var sortName: String? = nil
    /// `series.network` (contract §3.3): the one primary network the head, rows and the label's rim name;
    /// never parsed from `networks` (V8, 2026-11-20). Nil when the catalog names none.
    var network: String? = nil
    /// The landscape show image and the further pictures (R3b §5.5 `series.hero`, `series.gallery`); empty on a
    /// catalog that predates them, and the page falls back to the picture, then the label.
    var hero: Artwork? = nil
    var gallery: [Artwork] = []

    var id: String { key }

    /// The picture that leads the series page (WEB-DESIGN §6.4g): a wide hero, else the window's picture; nil is the label.
    var lead: Artwork? { ItemLead.seriesLead(hero: hero, picture: windowArt) }

    /// What the window draws: the published picture, else the star's portrait an older catalog carries.
    var windowArt: Artwork? { picture ?? face?.art }

    var yearSpan: String? {
        let first = firstDate.map { String($0.prefix(4)) }
        let last = lastDate.map { String($0.prefix(4)) }
        switch (first, last) {
        case let (f?, l?) where f == l: return f
        case let (f?, l?): return "\(f)–\(l)"
        case let (f?, nil): return f
        default: return nil
        }
    }

    /// `CBS · 1942–1962 · 1,098 episodes`: the one meta line a series card carries.
    var metaLine: String {
        var parts: [String] = []
        if let network { parts.append(network) }
        if let span = yearSpan { parts.append(span) }
        parts.append(episodeCount == 1 ? "1 episode" : "\(episodeCount.formatted()) episodes")
        return parts.joined(separator: " · ")
    }
}

nonisolated struct EpisodeRow: Codable, Hashable, Sendable, Identifiable {
    let id: String
    let seriesKey: String
    let seriesName: String
    let airDate: String?
    let season: String?
    let number: Int?
    let title: String?
    let lengthSeconds: Double?
    let rights: String
    let rightsBasis: String?
    let network: String?
    /// The default copy's integrated loudness (LUFS) and true peak (dBTP),
    /// contract §3.1; nil until measured. Read only by `episodeDetail`.
    var loudnessI: Double? = nil
    var loudnessTP: Double? = nil
    /// archive.org's automatic transcript, set only where the quality gate
    /// passed (contract §3.1, `has_transcript = 1`); fetched on demand, never
    /// bundled. Read only by `episodeDetail`.
    var transcriptURL: URL? = nil
    /// The series' genre and face, so a row that mixes series can draw its tile.
    var seriesGenre: String? = nil
    var seriesFace: Face? = nil
    var seriesPicture: Artwork? = nil
    var seriesWindowArt: Artwork? { seriesPicture ?? seriesFace?.art }
    /// The hour and who paid (contract §3.1a), nil for a catalog that predates them. Read only by `episodeDetail`.
    var broadcast: Broadcast? = nil

    /// The episode's display title. A row the pipeline left untitled shows its
    /// log number, then its date, and only then the series name.
    var displayTitle: String {
        if let title, !title.isEmpty { return AirDate.spellingDates(in: title) }
        if let number { return "No. \(number)" }
        if let airDate { return AirDate.medium(airDate) }
        return seriesName
    }

    var durationText: String? { lengthSeconds.map(Self.clock) }

    static func clock(_ seconds: Double) -> String {
        let total = max(0, Int(seconds.rounded()))
        let h = total / 3600, m = (total % 3600) / 60, s = total % 60
        return h > 0 ? String(format: "%d:%02d:%02d", h, m, s) : String(format: "%d:%02d", m, s)
    }
}

/// What a dated run of the series says about one broadcast: its hour ("20:00", Eastern) and who paid,
/// the sponsor's name or "Sustaining".
nonisolated struct Broadcast: Codable, Hashable, Sendable {
    let airTime: String?
    let backer: String?
}

/// One row of `series.runs` (contract §3.1a): a run on a national network.
nonisolated struct BroadcastRun: Codable, Hashable, Sendable {
    let start: String
    let end: String?
    let days: [String]
    let time: String
    let network: String
    var sponsor: String? = nil
    var sustaining: Bool? = nil
    /// The episodes that belong to the run and the earliest of them; nil in an older catalog (§3.1a).
    var count: Int? = nil
    var first: String? = nil
    /// Auditions and rehearsals dated inside the run: not among its broadcasts.
    var unaired: [String]? = nil
}

nonisolated struct Recording: Hashable, Sendable, Identifiable {
    let rank: Int
    let archiveID: String
    let url: URL
    let format: String?
    let kbps: Int?
    let lengthSeconds: Double?
    let variant: String?
    let partial: Bool
    /// The catalog's clean collection or uploader name (`recordings.label`), or nil.
    var label: String? = nil
    /// "audition" or "rehearsal" (`episodes.recording_kind`), the episode's, said beside each copy's own labels.
    var kind: String? = nil

    var id: Int { rank }

    /// §5.5 display vocabulary; a recording with nothing to say says nothing.
    var notes: [String] {
        var out: [String] = []
        if let line = Grammar.kindLine(kind) { out.append(line) }
        if let variant, variant == "AFRS" || variant == "AFRTS" { out.append("Armed Forces Radio rebroadcast") }
        if partial { out.append("Incomplete copy") }
        return out
    }
}

nonisolated struct Credit: Hashable, Sendable, Identifiable {
    let personID: String
    let name: String
    let role: String?
    let character: String?
    /// The person's served portrait (contract §3.3a), or nil.
    var art: Artwork? = nil

    var id: String { "\(personID)|\(role ?? "")|\(character ?? "")" }
}

nonisolated struct EpisodeDetail: Hashable, Sendable {
    let episode: EpisodeRow
    let sponsor: String?
    let credits: [Credit]
    let recordings: [Recording]
    /// The published rights words (contract §5.5); nil shows no line.
    let rightsLine: String?
    /// The episode's face, a person credited in it (contract §3.3a), or nil.
    var star: String? = nil
    /// A castable script this episode can be recorded from (contract §3.1), or nil.
    var script: String? = nil
    /// How this broadcast's script can be read (`episodes.script_id`, `script_url`), or nil.
    var scriptAccess: ScriptAccess? = nil
    var defaultRecording: Recording? { recordings.first }
    /// The credited star with a portrait, drawn beside the heading.
    var starFace: Face? {
        guard let star, let credit = credits.first(where: { $0.personID == star && $0.art != nil }),
              let art = credit.art else { return nil }
        return Face(name: credit.name, art: art)
    }
    /// What Now Playing and the lock screen show: the episode's face, else the series'.
    var face: Face? { starFace ?? episode.seriesFace }
    /// The portraits whose license asks for a credit, once each, leaving out
    /// the heading's face, which carries its own (Decision 069).
    var owedCredits: [Credit] {
        let headed = starFace == nil ? nil : star
        var seen = Set<String>()
        return credits.filter { credit in
            guard credit.art?.credit != nil, credit.personID != headed, !seen.contains(credit.personID)
            else { return false }
            seen.insert(credit.personID)
            return true
        }
    }
}

nonisolated struct SeasonGroup: Hashable, Sendable, Identifiable {
    /// The broadcast season (`1949-50`), or nil for the undated episodes.
    let season: String?
    let episodes: [EpisodeRow]
    var id: String { season ?? "undated" }
}

nonisolated struct SeriesPage: Hashable, Sendable {
    let series: SeriesRow
    let seasons: [SeasonGroup]
    /// What the show is about, in its source's words (`series.about_text`), or nil: nothing is written in its place.
    var about: SeriesAbout? = nil
    /// Broadcast history, oldest first (`series.runs`); empty when the catalog has none.
    var runs: [BroadcastRun] = []
    var episodes: [EpisodeRow] { seasons.flatMap(\.episodes) }
}

/// A page somewhere else that a screen names and links: its address and whose it is.
nonisolated struct SourceLink: Hashable, Sendable {
    let url: URL
    let source: String?

    /// A link only to a web page; anything else is no link.
    init?(url: String?, source: String?) {
        guard let raw = url?.trimmingCharacters(in: .whitespacesAndNewlines), let url = URL(string: raw),
              let scheme = url.scheme?.lowercased(), scheme == "https" || scheme == "http", url.host() != nil
        else { return nil }
        self.url = url
        let name = source?.trimmingCharacters(in: .whitespacesAndNewlines)
        self.source = (name?.isEmpty ?? true) ? nil : name
    }

    /// Whose page it is: the published name, else the site's own address.
    var sourceName: String {
        if let source { return source }
        guard let host = url.host() else { return url.absoluteString }
        return host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
    }
}

/// The one seam behind "Read the script" (owner, 2026-11-09: a reader that follows the voices is
/// coming). Resolved from the episode's columns; a screen asks only `reading`, so when hosted, timed
/// text arrives the same control opens the in-app reader, from Detail or Now Playing, and no screen
/// changes. Today the only way to read is the source's own page.
nonisolated struct ScriptAccess: Hashable, Sendable {
    /// The script's stable id (`episodes.script_id`, `grw:<id>`, the castable plays' scheme), or nil.
    let scriptID: String?
    /// The script's page on the site that holds it (`script_url`, `script_source`), or nil.
    let link: SourceLink?

    enum Reading: Hashable, Sendable {
        /// The source's page, outside the app.
        case external(SourceLink)
    }

    /// Nil when there is nothing to read: neither column resolves to a way in.
    init?(scriptID: String?, url: String?, source: String?) {
        let id = scriptID?.trimmingCharacters(in: .whitespacesAndNewlines)
        self.scriptID = (id?.isEmpty ?? true) ? nil : id
        self.link = SourceLink(url: url, source: source)
        guard reading != nil else { return nil }
    }

    /// How the control opens the script.
    var reading: Reading? { link.map(Reading.external) }
}

/// A show's description as its source published it (`series.about_text`, `about_source`, `about_url`).
/// Wikipedia's text is CC BY-SA 4.0, so it is never drawn without its source line.
nonisolated struct SeriesAbout: Hashable, Sendable {
    let paragraphs: [String]
    let source: String?
    let link: SourceLink?

    init?(text: String?, source: String?, url: String?) {
        let paragraphs = (text ?? "").components(separatedBy: .newlines)
            .map { $0.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty }
        guard !paragraphs.isEmpty else { return nil }
        self.paragraphs = paragraphs
        let name = source?.trimmingCharacters(in: .whitespacesAndNewlines)
        self.source = (name?.isEmpty ?? true) ? nil : name
        self.link = SourceLink(url: url, source: self.source)
    }

    var text: String { paragraphs.joined(separator: "\n\n") }

    /// "From Wikipedia", the attribution the license asks for; nil when the catalog names no source.
    var sourceLine: String? {
        (source ?? link?.sourceName).map { "From \($0)" }
    }
}

nonisolated struct SearchResults: Hashable, Sendable {
    var series: [SeriesRow] = []
    var episodes: [EpisodeRow] = []
    /// `searchPeople(q)` (contract §5): every credited person found, most episodes first; the screen pages them.
    var people: [PersonRow] = []
    /// What aired on the date the query names, or nil when it names none.
    var aired: AiredResults? = nil
    /// Episodes whose shown transcript says the query's words, less those in
    /// `episodes`; each carries its `transcriptURL` (contract §3.4).
    var transcript: [EpisodeRow] = []
    var isEmpty: Bool { isEmpty(ignoringPeople: false) }

    /// Empty but for the people, which Search hides while a filter is set (Decision 092).
    func isEmpty(ignoringPeople: Bool) -> Bool {
        series.isEmpty && episodes.isEmpty && (ignoringPeople || people.isEmpty) && (aired?.episodes.isEmpty ?? true)
            && transcript.isEmpty
    }
}

nonisolated struct AiredResults: Hashable, Sendable {
    /// YYYY, YYYY-MM, or YYYY-MM-DD (`DateQuery`).
    let prefix: String
    let episodes: [EpisodeRow]
    var title: String { "Aired \(DateQuery.label(prefix))" }
}

// MARK: - People (withPerson, contract §5)

/// A credited person: facts from the `people` row only, never a written bio.
nonisolated struct Person: Hashable, Sendable, Identifiable {
    let id: String
    let name: String
    let birth: String?
    let death: String?
    /// The person's served portrait (contract §3.3a), or nil.
    var art: Artwork? = nil

    var face: Face? { art.map { Face(name: name, art: $0) } }
    var years: String? { Self.years(birth: birth, death: death) }

    /// The years as every platform writes them (`API.lifeYears` on the web).
    static func years(birth: String?, death: String?) -> String? {
        let b = birth.map { String($0.prefix(4)) }.flatMap { $0.isEmpty ? nil : $0 }
        let d = death.map { String($0.prefix(4)) }.flatMap { $0.isEmpty ? nil : $0 }
        switch (b, d) {
        case let (b?, d?): return "\(b)–\(d)"
        case let (b?, nil): return "Born \(b)"
        case let (nil, d?): return "Died \(d)"
        case (nil, nil): return nil
        }
    }
}

/// A people search row.
nonisolated struct PersonRow: Hashable, Sendable, Identifiable {
    let person: Person
    /// Distinct served episodes crediting the person.
    let episodes: Int
    var id: String { person.id }
}

/// One of a person's credits on an episode: the role and, for cast, whom they played.
nonisolated struct PersonRole: Hashable, Sendable {
    let role: String?
    let character: String?

    /// A role as a heading word, on Detail's credits and a person's rows.
    static func title(_ role: String) -> String {
        switch role.lowercased() {
        case "cast": "Cast"
        case "m. c.", "emcee": "Emcee"
        default: role.prefix(1).uppercased() + role.dropFirst()
        }
    }
}

/// One episode on a person's page, with every role it credits them in.
nonisolated struct PersonEpisode: Hashable, Sendable, Identifiable {
    let episode: EpisodeRow
    var roles: [PersonRole]
    var id: String { episode.id }

    /// "Cast as Mrs. Stevenson, Narrator": every role this episode credits the person in. A plain
    /// cast credit says nothing (every Jack Benny row read "Cast"), so it is left out.
    var rolesLine: String {
        roles.filter { $0.character != nil || ($0.role ?? "cast").lowercased() != "cast" }.map { r in
            let title = PersonRole.title(r.role ?? "cast")
            return r.character.map { "\(title) as \($0)" } ?? title
        }.joined(separator: ", ")
    }
}

nonisolated struct PersonSeriesGroup: Hashable, Sendable, Identifiable {
    let seriesKey: String
    let seriesName: String
    let episodes: [PersonEpisode]
    var id: String { seriesKey }
}

nonisolated struct PersonPage: Hashable, Sendable {
    let person: Person
    /// Every served episode crediting the person, oldest first (R1).
    let episodes: [PersonEpisode]

    /// By series, oldest or newest first, undated last either way; a series
    /// sits where its first episode in that order does (`API.personGroups`).
    func groups(newestFirst: Bool) -> [PersonSeriesGroup] {
        let ordered = newestFirst
            ? episodes.filter { $0.episode.airDate != nil }.reversed() + episodes.filter { $0.episode.airDate == nil }
            : episodes
        var order: [String] = []
        var byKey: [String: [PersonEpisode]] = [:]
        for item in ordered {
            let key = item.episode.seriesKey
            if byKey[key] == nil { order.append(key) }
            byKey[key, default: []].append(item)
        }
        return order.map { key in
            PersonSeriesGroup(seriesKey: key, seriesName: byKey[key]?.first?.episode.seriesName ?? key,
                              episodes: byKey[key] ?? [])
        }
    }
}

/// The Listen tab's shelves. Each is a RULE over data (R13), never a list
/// someone wrote, and every one applies `recommendAnd` (contract §5).
nonisolated enum ShelfRule: Hashable, Sendable, Identifiable {
    /// Episodes first broadcast on this calendar day in any year.
    case onThisDay(month: Int, day: Int)
    /// The first surviving episode of each series in a genre.
    case genreFirsts(String)
    /// Decision 067: the series archive.org's listeners downloaded most, each
    /// by its first surviving episode. Only ever published; never run here.
    case mostDownloaded
    /// Decision 075: the first episode of each series whose episode runs in a length band
    /// (`under15`, `about30`, `hour`). Only ever published; never run here.
    case byLength(String)

    /// Decision 075's bands, in their published order, with the client's word for each.
    static let lengthBands: [(band: String, title: String)] = [
        ("under15", "Under 15 min"), ("about30", "About 30 min"), ("hour", "An hour"),
    ]

    var id: String {
        switch self {
        case let .onThisDay(m, d): "day-\(m)-\(d)"
        case let .genreFirsts(g): "genre-\(g)"
        case .mostDownloaded: "most-downloaded"
        case let .byLength(b): "length-\(b)"
        }
    }

    var title: String {
        switch self {
        case .onThisDay: "This day in radio"
        case let .genreFirsts(g): GenreDisplay.name(g)
        case .mostDownloaded: "Most downloaded"
        case let .byLength(b): Self.lengthBands.first { $0.band == b }?.title ?? b
        }
    }
}

/// One entry of `meta.listenShelves` (contract §5.1): the pipeline's list,
/// drawn in order. `onThisDay` is a query by rule on the person's date;
/// `genreFirsts` carries its episode ids, drawn as published.
nonisolated enum PublishedShelf: Hashable, Sendable {
    case onThisDay
    case genreFirsts(genre: String, episodes: [String])
    case mostDownloaded(episodes: [String])
    case byLength(band: String, episodes: [String])

    /// The published list, or nil when the value is not a JSON array (an
    /// older catalog). A rule this build does not know is skipped.
    static func parse(_ json: String) -> [PublishedShelf]? {
        guard let data = json.data(using: .utf8),
              let list = try? JSONSerialization.jsonObject(with: data) as? [Any] else { return nil }
        return list.compactMap { item in
            guard let s = item as? [String: Any] else { return nil }
            switch s["rule"] as? String {
            case "onThisDay": return .onThisDay
            case "genreFirsts":
                guard let g = s["genre"] as? String, let ids = s["episodes"] as? [String] else { return nil }
                return .genreFirsts(genre: g, episodes: ids)
            case "mostDownloaded":
                guard let ids = s["episodes"] as? [String] else { return nil }
                return .mostDownloaded(episodes: ids)
            case "byLength":
                guard let band = s["band"] as? String, ShelfRule.lengthBands.contains(where: { $0.band == band }),
                      let ids = s["episodes"] as? [String] else { return nil }
                return .byLength(band: band, episodes: ids)
            default: return nil
            }
        }
    }
}

nonisolated struct Shelf: Hashable, Sendable, Identifiable {
    let rule: ShelfRule
    let episodes: [EpisodeRow]
    var id: String { rule.id }
}

/// Contract §5.5. The words are published in `meta.rightsLines`; this table is
/// the contract's same strings for a catalog that predates the key. A basis
/// with no published words shows NO line, never the unclaimed one.
nonisolated enum RightsDisplay {
    static var contract: [String: String] { contract(year: Calendar(identifier: .gregorian).component(.year, from: Date())) }

    /// The published-age year is the calendar year minus 100 (catalog/tools/audit_audio_rights.py
    /// `pd_published_year` + 1), so it moves every January and is never typed here.
    static func contract(year: Int) -> [String: String] {
        [
            "unclaimed": "No rights claim known. Removed on request.",
            "rec_gov_work": "Government recording",
            "rec_librivox": "LibriVox recording",
            "rec_pd_published_age": "Published before \(year - 100)",
            "rec_cc_corroborated": "Creative Commons recording",
        ]
    }

    static func line(rights: String, basis: String?, lines: [String: String] = contract) -> String? {
        switch rights {
        case "unclaimed": return lines["unclaimed"]
        case "clean": return basis.flatMap { lines[$0] }
        default: return nil
        }
    }

    /// The line a screen draws. Unclaimed is every show's default, so saying it on each episode says
    /// nothing (owner, 2026-11-09); the take-down page says it once. The published words stay as they are.
    static func shown(rights: String, basis: String?, lines: [String: String] = contract) -> String? {
        rights == "unclaimed" ? nil : line(rights: rights, basis: basis, lines: lines)
    }
}

/// The eight genres' names (contract §5.5). The pipeline decides the genre
/// (catalog/tools/genres.py, NAMES); a client only spells it. An older catalog
/// carried archive.org subjects (`OTR-Comedy`), shown without the prefix.
nonisolated enum GenreDisplay {
    static let names: [String: String] = [
        "drama": "Drama", "mystery": "Mystery", "scifi": "Science fiction", "western": "Western",
        "comedy": "Comedy", "news": "News", "documentary": "Documentary", "serial": "Serials",
    ]

    static func name(_ genre: String) -> String {
        if let name = names[genre] { return name }
        return genre.hasPrefix("OTR-") ? String(genre.dropFirst(4)) : genre
    }
}

/// Air dates are `YYYY`, `YYYY-MM` or `YYYY-MM-DD` strings (R1: the date is the
/// identity, kept at the precision the catalog has). An ISO date never reaches the
/// screen (owner, 2026-10-31): `medium` is the system's abbreviated form for rows
/// and event lines ("Sep 17, 1949"), `display` the long form for a Detail page;
/// both keep the precision (a year stays a year, a month a month).
nonisolated enum AirDate {
    static func medium(_ date: String?, locale: Locale = .current) -> String {
        guard let date, !date.isEmpty else { return "Undated" }
        return format(date, long: false, locale: locale) ?? date
    }

    static func display(_ date: String?, locale: Locale = .current) -> String {
        guard let date, !date.isEmpty else { return "Undated" }
        return long(date, locale: locale) ?? date
    }

    /// A title the upload spelled with an ISO date ("Show (1947-04-14)") shows that date as a person reads it.
    static func spellingDates(in title: String, locale: Locale = .current) -> String {
        title.replacing(/\b\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/) { medium(String($0.output.0), locale: locale) }
    }

    static func long(_ date: String, locale: Locale = .current) -> String? {
        format(date, long: true, locale: locale)
    }

    private static func format(_ date: String, long: Bool, locale: Locale) -> String? {
        let parts = date.split(separator: "-", omittingEmptySubsequences: false).map { Int($0) }
        guard (1...3).contains(parts.count), parts.allSatisfy({ $0 != nil }),
              let year = parts[0], date.prefix(4).count == 4 else { return nil }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .gmt
        var wanted = DateComponents(calendar: calendar, timeZone: .gmt, year: year, month: 1, day: 1)
        if parts.count > 1 { wanted.month = parts[1] }
        if parts.count > 2 { wanted.day = parts[2] }
        guard let day = calendar.date(from: wanted),
              calendar.dateComponents([.year, .month, .day], from: day).month == wanted.month else { return nil }
        var style = Date.FormatStyle(locale: locale, calendar: calendar, timeZone: .gmt)
        switch parts.count {
        case 1: style = style.year()
        case 2: style = long ? style.month(.wide).year() : style.month(.abbreviated).year()
        default: style = long ? style.weekday(.wide).month(.wide).day().year() : style.month(.abbreviated).day().year()
        }
        return day.formatted(style)
    }
}

/// A copy of a broadcast is named from data, never from the archive.org upload
/// text (AGENTS.md: raw upload text never shows). `label` is the catalog's clean
/// collection or uploader name when it publishes one; otherwise the copy is named
/// by what tells it apart, its notes, length and bit rate, never "Recording 2"
/// (owner, 2026-11-09). The identifier stays in the link target only.
nonisolated enum RecordingLabel {
    static func title(_ recording: Recording, position: Int) -> String {
        if let label = cleanLabel(recording) { return label }
        let parts = distinguishing(recording)
        if !parts.isEmpty { return parts.joined(separator: separator) }
        return recording.rank == 0 ? "Best copy" : "Another copy"
    }

    /// "Best copy · 128 kbps · 29:50" under a named copy; under one its facts name, only what the
    /// title does not already say.
    static func facts(_ recording: Recording, isBest: Bool) -> String {
        let named = cleanLabel(recording) != nil
        var parts = named ? distinguishing(recording) : []
        if isBest, named || !distinguishing(recording).isEmpty { parts.insert("Best copy", at: 0) }
        return parts.joined(separator: separator)
    }

    private static let separator = " \u{00B7} "

    private static func cleanLabel(_ recording: Recording) -> String? {
        guard let label = recording.label?.trimmingCharacters(in: .whitespacesAndNewlines),
              !label.isEmpty, !looksLikeIdentifier(label) else { return nil }
        return label
    }

    /// What tells one copy from another: its notes, then its bit rate and length, in the facts line's order.
    private static func distinguishing(_ recording: Recording) -> [String] {
        var parts = recording.notes
        if let kbps = recording.kbps { parts.append("\(kbps) kbps") }
        if let length = recording.lengthSeconds { parts.append(EpisodeRow.clock(length)) }
        return parts
    }

    /// An archive.org identifier: underscores, or a long unspaced run of letters and numerals.
    static func looksLikeIdentifier(_ text: String) -> Bool {
        text.split(whereSeparator: \.isWhitespace).contains { word in
            word.contains("_")
                || (word.count >= 10 && word.contains(where: \.isLetter) && word.contains(where: \.isNumber))
                || (word.count >= 24 && word.contains(where: \.isLetter) && word.filter(\.isUppercase).count >= 4)
        }
    }
}
