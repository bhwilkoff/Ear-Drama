import CoreGraphics
import CoreImage
import Foundation

// The grammar's decisions (WEB-DESIGN §6.4b, catalog-experience-design rule 11), as pure
// functions: the web's `API.monogram`, `blockSize`, `nameStep`, `windowFill`, `eventParts`,
// `runSpan` and `gradeOf` with the same golden cases (CatalogQueryTests).

nonisolated enum Grammar {
    private static let monogramStops: Set<String> = [
        "the", "a", "an", "of", "and", "&", "in", "on", "to", "for", "el", "la", "le", "de", "der", "die",
    ]

    /// The title block's monogram: the initials of the first two words that start with a letter
    /// (articles and short joining words skipped), else the first letter or number.
    static func monogram(_ name: String?) -> String {
        let name = name ?? ""
        let separators: Set<Character> = [" ", "\t", "\n", "\r", "-", "\u{2013}", "/"]
        let words = name.split(whereSeparator: { separators.contains($0) }).compactMap { word -> Substring? in
            let rest = word.drop { !$0.isLetter && !$0.isNumber }
            return rest.isEmpty ? nil : rest
        }
        let lettered = words.filter { ($0.first?.isLetter ?? false) && !monogramStops.contains($0.lowercased()) }
        let initials = lettered.prefix(2).compactMap { $0.first.map { String($0).uppercased() } }.joined()
        if !initials.isEmpty { return initials }
        return name.first { $0.isLetter || $0.isNumber }.map { String($0).uppercased() } ?? ""
    }

    /// The monogram's size in hundredths of the window, so it stands inside it: Big Shoulders
    /// capitals are at most 0.50 em wide, M 0.76, W 0.78, J 0.45, I and 1 0.27 (the bundled Bold, the widest cut we ship, measured 2026-10-30); at most 104.
    static func blockSize(_ monogram: String) -> Int {
        let w = monogram.reduce(0.0) { sum, c in
            sum + (c == "M" ? 0.76 : c == "W" ? 0.78 : c == "J" ? 0.45 : "I1".contains(c) ? 0.27 : 0.5) + 0.02
        }
        return w > 0 ? min(104, Int((86 / w).rounded(.down))) : 104
    }

    /// A name's type step: 0 as set, 1 one level down (a word past 10 letters), 2 two (past 14).
    static func nameStep(_ name: String?) -> Int {
        let separators: Set<Character> = [" ", "\t", "\n", "\r", "-", "\u{2013}"]
        let longest = (name ?? "").split(whereSeparator: { separators.contains($0) })
            .map { $0.unicodeScalars.count }.max() ?? 0
        return longest > 14 ? 2 : longest > 10 ? 1 : 0
    }

    /// A head board's name step: the word rule, and one more step down for a long title (past 28
    /// characters), two past 48, so a title holds to three lines beside the window.
    static func headNameStep(_ name: String?) -> Int {
        let n = (name ?? "").unicodeScalars.count
        return max(nameStep(name), n > 48 ? 2 : n > 28 ? 1 : 0)
    }

    enum WindowFill: Equatable {
        case crop(Artwork.CropRect), whole, block
    }

    /// What a window of `slot` points holds: the crop around the face, the picture whole for a wide
    /// one with no face, or the title block for no picture or one under the size floor
    /// (uniform-imagery-design §4: the crop's pixel height at least the slot; a whole picture's
    /// short side at least half of it). An unknown size is a block.
    static func windowFill(_ art: Artwork?, slot: Double) -> WindowFill {
        guard let art, let w = art.width, let h = art.height, w > 0, h > 0 else { return .block }
        // A face crop opens out to the slot before the floor refuses: Gunsmoke's 296 px crop drew a
        // letter in a 300 pt tile though the picture holds a 571 px square.
        guard let rect = art.cropRect(least: slot / Double(h)) else { return Double(min(w, h)) >= slot / 2 ? .whole : .block }
        return rect.h * Double(h) >= slot - 0.001 ? .crop(rect) : .block
    }

    /// An event line's pieces: each fact with the separator kept at its end, so a line may end on a
    /// dot and never opens with one. Empty facts drop out.
    static func eventParts(_ facts: [String?]) -> [String] {
        let kept = facts.compactMap { $0 }.filter { !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
        return kept.enumerated().map { i, fact in i < kept.count - 1 ? "\(fact) \u{00B7}" : fact }
    }

    /// The run strip's fixed axis: every show's strip is the same object.
    static let runAxis = (lo: 1930, hi: 1962)

    /// True for a bar that is not the marked year's (an episode's head marks its year on the show's strip): `from` is the
    /// bar's start on the fixed axis.
    static func barDimmed(from: Double, markYear: Int?) -> Bool {
        guard let markYear else { return false }
        let n = Double(runAxis.hi - runAxis.lo + 1)
        return runAxis.lo + Int((from * n).rounded()) != markYear
    }

    /// The strip's bar as fractions of the axis, from the first to the last broadcast year; nil
    /// when undated (the baseline alone).
    static func runSpan(first: String?, last: String?) -> (from: Double, to: Double)? {
        func year(_ d: String?) -> Int? {
            guard let d, d.count >= 4, d.prefix(4).allSatisfy({ $0.isASCII && $0.isNumber }) else { return nil }
            return Int(d.prefix(4))
        }
        guard let a = year(first) else { return nil }
        let b = year(last) ?? a
        let n = Double(runAxis.hi - runAxis.lo + 1)
        func clamped(_ v: Int) -> Double { Double(min(runAxis.hi, max(runAxis.lo, v))) }
        return ((clamped(a) - Double(runAxis.lo)) / n, (clamped(max(a, b)) - Double(runAxis.lo) + 1) / n)
    }

    /// The strip's bars from the run histogram ("first year, count, count..." as `years`): one per year
    /// on the fixed axis, each bar's height its count over the busiest year (0...1); a year with no
    /// episode draws nothing; a year off the axis is held at the nearest edge. nil when the show has
    /// no histogram, and the strip falls back to the first-to-last span.
    static func runBars(years: [Int]?) -> [(from: Double, to: Double, height: Double)]? {
        guard let years, years.count >= 2 else { return nil }
        let counts = years.dropFirst()
        guard counts.contains(where: { $0 > 0 }) else { return nil }
        let n = Double(runAxis.hi - runAxis.lo + 1)
        var bySlot: [Int: Int] = [:]
        for (i, c) in counts.enumerated() where c > 0 {
            let slot = min(runAxis.hi, max(runAxis.lo, years[0] + i)) - runAxis.lo
            bySlot[slot, default: 0] += c
        }
        let top = Double(bySlot.values.max() ?? 1)
        return bySlot.keys.sorted().map { (Double($0) / n, Double($0 + 1) / n, Double(bySlot[$0] ?? 0) / top) }
    }

    /// The fewest years a page's own-span strip shows (V8, 2026-11-20: X Minus One's three seasons drew three
    /// bars a third of the board wide each; the web's fixed axis drew them as a strip).
    static let ownSpanMinYears = 12

    /// The axis a page about one show draws its bars on: from its first year to its last, but at least
    /// `ownSpanMinYears` long, starting at the first year (time still runs left to right). Nil without bars.
    static func ownSpanAxis(_ bars: [(from: Double, to: Double, height: Double)]?) -> (lo: Double, hi: Double)? {
        guard let lo = bars?.first?.from, let hi = bars?.last?.to, hi > lo else { return nil }
        let year = 1 / Double(runAxis.hi - runAxis.lo + 1)
        return (lo, max(hi, lo + Double(ownSpanMinYears) * year))
    }

    /// Parses `series.year_counts` ("1932,3,12,0,4"); nil when absent or malformed.
    static func parseYearCounts(_ text: String?) -> [Int]? {
        guard let text, !text.isEmpty else { return nil }
        let parts = text.split(separator: ",").map { Int($0.trimmingCharacters(in: .whitespaces)) }
        guard parts.count >= 2, !parts.contains(where: { $0 == nil }) else { return nil }
        return parts.compactMap { $0 }
    }

    /// An episode with neither a date nor a number: its row's leading slot shows the series' window
    /// rather than an empty date block.
    static func undatedBare(date: String?, number: Int?) -> Bool {
        let dated = date.map { $0.count >= 4 && $0.prefix(4).allSatisfy { $0.isASCII && $0.isNumber } } ?? false
        return !dated && number == nil
    }

    /// Browse's A to Z section letter: the sort key's first letter without accents, A to Z, else "#".
    static func azLetter(_ key: String) -> String {
        let c = key.trimmingCharacters(in: .whitespacesAndNewlines)
            .folding(options: .diacriticInsensitive, locale: nil).uppercased().first
        if let c, c >= "A", c <= "Z" { return String(c) }
        return "#"
    }

    /// The letters that have shows, "#" first (the sort puts numbers and symbols before A).
    static func azLetters(_ keys: [String]) -> [String] {
        let have = Set(keys.map(azLetter))
        return (["#"] + "ABCDEFGHIJKLMNOPQRSTUVWXYZ".map(String.init)).filter(have.contains)
    }

    /// The grade a picture takes (uniform-imagery-design §2): monochrome, then `k * v + o`. The
    /// projection publishes `art.grade` for a picture whose range was measured; any other picture,
    /// and a catalog without the column, takes the identity.
    static func gradeOf(_ art: Artwork?) -> Artwork.Grade { art?.grade ?? .identity }

    /// The picture that leads an episode's head board (WEB-DESIGN §6.4d, the web's `API.leadPicture`):
    /// the show's own image when the series picture is of the show, else the episode's star (the
    /// credit the row names, else the first cast with a picture), else the series' picture, else nil.
    static func leadPicture(series: SeriesRow?, credits: [Credit], star: String?) -> Artwork? {
        if let picture = series?.picture, series?.pictureKind == "show" { return picture }
        let cast = credits.filter { $0.art != nil && ($0.role ?? "cast") == "cast" }
        let pick = star.flatMap { star in cast.first { $0.personID == star } } ?? cast.first
        return pick?.art ?? series?.picture
    }

    /// Who is "On the air": the cast in billing order, each person once, at most `limit`.
    static func onAirOf(_ credits: [Credit], limit: Int = 6) -> [Credit] {
        var seen = Set<String>()
        var out: [Credit] = []
        for credit in credits where (credit.role ?? "cast") == "cast" {
            let key = credit.personID.isEmpty ? credit.name : credit.personID
            if !seen.insert(key).inserted { continue }
            out.append(credit)
            if out.count >= limit { break }
        }
        return out
    }

    /// The facts of an episode's event line: its date (or Undated), network, sponsor, length,
    /// season, and its number when the title does not already say it. `date` and `length` arrive
    /// formatted.
    static func episodeFacts(date: String?, airTime: String? = nil, network: String?, sponsor: String?,
                             sustaining: Bool = false, length: String?, season: String?, title: String?,
                             number: Int?) -> [String] {
        let named = !(title ?? "").isEmpty
        let dated = !(date ?? "").isEmpty
        let facts: [String?] = [
            dated ? date : "Undated", dated ? hourET(airTime) : nil, network,
            backer(sponsor: sponsor, sustaining: sustaining), length,
            (season ?? "").isEmpty ? nil : "Season \(season ?? "")",
            named ? number.map { "No. \($0)" } : nil,
        ]
        return facts.compactMap { $0 }.filter { !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
    }

    /// Now Playing's facts, the episode page's own: date, hour, network, sponsor or Sustaining.
    static func nowPlayingFacts(_ episode: EpisodeRow) -> [String?] {
        let dated = !(episode.airDate ?? "").isEmpty
        return [AirDate.display(episode.airDate), dated ? hourET(episode.broadcast?.airTime) : nil,
                episode.network, episode.broadcast?.backer]
    }

    /// Who paid: the sponsor's name, else "Sustaining" (the network paid), else nothing.
    static func backer(sponsor: String?, sustaining: Bool) -> String? {
        if let sponsor, !sponsor.isEmpty { return sponsor }
        return sustaining ? "Sustaining" : nil
    }

    /// A published hour ("20:00", always Eastern: contract §3.1a) as "8:00 PM ET", or nil.
    static func hourET(_ time: String?) -> String? {
        let parts = (time ?? "").split(separator: ":")
        guard parts.count == 2, parts[1].count == 2, let hour = Int(parts[0]), Int(parts[1]) != nil,
              (0...23).contains(hour) else { return nil }
        return "\(hour % 12 == 0 ? 12 : hour % 12):\(parts[1]) \(hour < 12 ? "AM" : "PM") ET"
    }

    /// The first view of a long night (§3.3b): 12 rows in order, moved down only as far as the row at
    /// `at` needs.
    static func nightWindow(count: Int, at: Int, cap: Int = 12) -> Range<Int> {
        let from = at < cap ? 0 : at - cap + 1
        return from..<min(count, from + cap)
    }

    private static let runDays = ["M", "Tu", "W", "Th", "F", "Sa", "Su"]
    private static let dayNames = ["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"]

    static func dayPhrase(_ days: [String]) -> String {
        let at = runDays.indices.filter { days.contains(runDays[$0]) }
        let names = at.map { dayNames[$0] }
        if names.count < 3 { return names.joined(separator: " and ") }
        if let first = at.first, let last = at.last, last - first == at.count - 1 { return "\(names[0]) to \(names[names.count - 1])" }
        return names.dropLast().joined(separator: ", ") + ", and " + names[names.count - 1]
    }

    /// One row of a show's Broadcast history: years, network, day and hour, who paid.
    static func runLine(_ run: BroadcastRun) -> String {
        let from = String(run.start.prefix(4)), to = String((run.end ?? "").prefix(4))
        let when = [dayPhrase(run.days), hourET(run.time)].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: ", ")
        return [to.isEmpty || to == from ? from : "\(from) to \(to)", run.network, when,
                backer(sponsor: run.sponsor, sustaining: run.sustaining == true)]
            .compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " \u{00B7} ")
    }

    /// Whether an episode aired on `date` belongs to a history row (contract §3.1a): a full date from start
    /// through end (a run with no end covers its first day) on one of the run's days.
    static func inRun(_ run: BroadcastRun, id: String, _ date: String?) -> Bool {
        guard run.unaired?.contains(id) != true else { return false }
        guard let date, date.count == 10, date >= run.start, date <= (run.end ?? run.start) else { return false }
        let parts = date.split(separator: "-").compactMap { Int($0) }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .gmt
        guard parts.count == 3,
              let day = calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2])) else { return false }
        // Calendar counts Sunday as 1; `runDays` starts on Monday.
        return run.days.contains(runDays[(calendar.component(.weekday, from: day) + 5) % 7])
    }

    /// The episodes a history row opens; a row the catalog gave no count opens nothing.
    static func runEpisodes(_ run: BroadcastRun, _ episodes: [EpisodeRow]) -> [EpisodeRow] {
        (run.count ?? 0) > 0 ? episodes.filter { inRun(run, id: $0.id, $0.airDate) } : []
    }

    /// The word for `recording_kind`, a label beside the copy's others.
    static func kindLine(_ kind: String?) -> String? {
        switch kind {
        case "audition": "Audition"
        case "rehearsal": "Rehearsal"
        default: nil
        }
    }

    /// The date block's two lines: the month and year over the day; an undated numbered episode
    /// says "No." over its number.
    static func dateBlock(date: String?, number: Int?) -> (small: String, big: String) {
        let months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        let d = date ?? ""
        let y = String(d.prefix(4))
        let mo = d.count >= 7 ? Int(d.dropFirst(5).prefix(2)) ?? 0 : 0
        let day = d.count >= 10 ? Int(d.dropFirst(8).prefix(2)) ?? 0 : 0
        let month = (1...12).contains(mo) ? months[mo - 1] : nil
        if day > 0, let month { return ("\(month) \(y)", String(day)) }
        if let month { return (y, month) }
        if !y.isEmpty { return ("", y) }
        if let number { return ("No.", String(number)) }
        return ("", "")
    }
}

/// The grade, applied when a picture is decoded (uniform-imagery-design §2): neutral monochrome
/// (`CIColorControls` saturation 0) then the linear levels `k * v + o` (`CIColorMatrix`) on the
/// encoded sRGB values, so it reads as the web's `feColorMatrix` then `feComponentTransfer` with
/// `color-interpolation-filters: sRGB`.
nonisolated enum PictureGrade {
    private final class Box: @unchecked Sendable {
        let image: CGImage
        init(_ image: CGImage) { self.image = image }
    }

    /// No color management inside the filters: the matrix sees the encoded values.
    private static let context = CIContext(options: [.workingColorSpace: NSNull(), .outputColorSpace: NSNull()])
    nonisolated(unsafe) private static let cache: NSCache<NSString, Box> = {
        let c = NSCache<NSString, Box>()
        c.countLimit = 200
        return c
    }()

    static func apply(_ image: CGImage, grade: Artwork.Grade) -> CGImage {
        let input = CIImage(cgImage: image)
        let mono = input.applyingFilter("CIColorControls", parameters: [kCIInputSaturationKey: 0])
        let k = CGFloat(grade.k), o = CGFloat(grade.o)
        let leveled = mono.applyingFilter("CIColorMatrix", parameters: [
            "inputRVector": CIVector(x: k, y: 0, z: 0, w: 0),
            "inputGVector": CIVector(x: 0, y: k, z: 0, w: 0),
            "inputBVector": CIVector(x: 0, y: 0, z: k, w: 0),
            "inputAVector": CIVector(x: 0, y: 0, z: 0, w: 1),
            "inputBiasVector": CIVector(x: o, y: o, z: o, w: 0),
        ])
        return context.createCGImage(leveled, from: input.extent) ?? image
    }

    static func cached(_ url: URL, _ grade: Artwork.Grade) -> CGImage? {
        cache.object(forKey: key(url, grade))?.image
    }

    /// Puts a decoded picture in the cache for `url`, so a render rig can draw a window that holds a picture without a network.
    static func seed(_ image: CGImage, url: URL, grade: Artwork.Grade = .identity) {
        cache.setObject(Box(image), forKey: key(url, grade))
    }

    /// How a load ended. `cancelled` is no verdict on the picture: a window that scrolled away or
    /// resized cancels its fetch, and only `failed` may turn it into a title block.
    enum Outcome {
        case image(CGImage)
        case cancelled
        case failed
    }

    /// Commons answers half of a 30-wide burst with 429 (measured 2026-11-04), and a screen of tiles
    /// is that burst: at most `limit` run at once, and a 429 holds the whole queue as long as it asks.
    private actor Gate {
        private let limit = 6
        private var running = 0
        private var waiting: [CheckedContinuation<Void, Never>] = []
        private var heldUntil = ContinuousClock.now

        func enter() async {
            if running >= limit {
                await withCheckedContinuation { waiting.append($0) }
            } else {
                running += 1
            }
            if heldUntil > .now { try? await Task.sleep(until: heldUntil, clock: .continuous) }
        }

        func leave() {
            if waiting.isEmpty {
                running -= 1
            } else {
                waiting.removeFirst().resume()
            }
        }

        func hold(for seconds: Double) {
            heldUntil = max(heldUntil, .now + .seconds(seconds))
        }
    }

    private static let gate = Gate()
    private static let attempts = 5

    /// Seconds to wait after try `attempt` (from 1): what the server asked for, else 1, 2, 4, 8.
    static func retryDelay(attempt: Int, retryAfter: String?) -> Double {
        if let asked = retryAfter.flatMap(Double.init), asked > 0 { return min(asked, 30) }
        return Double(1 << min(max(attempt - 1, 0), 4))
    }

    /// The decoded, graded picture at `url`. Throttling and a dropped connection are tried again.
    static func load(_ url: URL, grade: Artwork.Grade, session: URLSession = .shared) async -> Outcome {
        if let hit = cached(url, grade) { return .image(hit) }
        for attempt in 1...attempts {
            await gate.enter()
            let data: Data, response: URLResponse
            do {
                try Task.checkCancellation()
                (data, response) = try await session.data(from: url)
                await gate.leave()
            } catch {
                await gate.leave()
                if Task.isCancelled || (error as? URLError)?.code == .cancelled { return .cancelled }
                await gate.hold(for: retryDelay(attempt: attempt, retryAfter: nil))
                continue
            }
            let http = response as? HTTPURLResponse
            if let http, http.statusCode == 429 || http.statusCode == 503 {
                let wait = retryDelay(attempt: attempt, retryAfter: http.value(forHTTPHeaderField: "Retry-After"))
                await gate.hold(for: wait + Double.random(in: 0...0.5))
                continue
            }
            guard http.map({ (200..<300).contains($0.statusCode) }) ?? true,
                  let source = CGImageSourceCreateWithData(data as CFData, nil),
                  let decoded = CGImageSourceCreateImageAtIndex(source, 0, nil) else { return .failed }
            let graded = apply(decoded, grade: grade)
            cache.setObject(Box(graded), forKey: key(url, grade))
            return .image(graded)
        }
        return Task.isCancelled ? .cancelled : .failed
    }

    private static func key(_ url: URL, _ grade: Artwork.Grade) -> NSString {
        "\(url.absoluteString)|\(grade.k)|\(grade.o)" as NSString
    }
}

// Home and Browse's decisions (WEB-DESIGN §6.4c, R11c): the web's `isShow`, `dayYears`,
// `nightShows`, `decadeField` and `fieldSide`, with the same golden cases (HomeBrowseRulesTests).

/// How many rows Search draws before Show more: every person and play found is reachable (I100, the web's
/// `pagedRows`).
nonisolated enum SearchPaging {
    static let peopleFirst = 8
    static let playsFirst = 30
}

nonisolated enum ShowLine {
    /// A show is a series of at least this many episodes (owner, 2026-10-29: "Having more shows is
    /// better, so 5."); the rest are single recordings, counted.
    static let showMin = 5
    static func isShow(_ episodes: Int?) -> Bool { (episodes ?? 0) >= showMin }

    /// Search's order of series rows: the shows, then the single recordings, each in the order it came (H3; the web's
    /// `API.partitionShows`). A query never ranks an upload-named one-off above a show of the same words.
    static func partition(_ rows: [SeriesRow]) -> (shows: [SeriesRow], singles: [SeriesRow]) {
        (rows.filter { isShow($0.episodeCount) }, rows.filter { !isShow($0.episodeCount) })
    }

    /// Single recordings drawn before Show more: three under a matched show, eight when no show matched.
    static func singlesFirst(showsFound: Bool) -> Int { showsFound ? 3 : 8 }

    /// The genre order of every stacked mark and legend; a series with no genre stacks last, in no hue.
    static let genreOrder = ["drama", "mystery", "comedy", "serial", "western", "scifi", "documentary", "news"]

    struct Year: Equatable {
        let year: Int
        var total: Int
        var genres: [String: Int]
    }

    struct Day: Equatable {
        let years: [Year]
        let peak: Int?
        let count: Int
        let genres: [String]

        /// The year shown on the strip: the one picked when the day has it, else the busiest.
        func shown(picked: Int?) -> Int? {
            if let picked, years.contains(where: { $0.year == picked }) { return picked }
            return peak
        }
    }

    private static func year(_ date: String?) -> Int? {
        guard let date, date.count >= 4, date.prefix(4).allSatisfy({ $0.isASCII && $0.isNumber }) else { return nil }
        return Int(date.prefix(4))
    }

    /// One day's broadcasts by year, oldest first; the year with most (the earlier on a tie) is the
    /// peak. A row without a four-digit year is not on the strip; no genre stacks under "".
    static func dayYears<R>(_ rows: [R], date: (R) -> String?, genre: (R) -> String?) -> Day {
        var by: [Int: Year] = [:]
        for row in rows {
            guard let y = year(date(row)) else { continue }
            let g = genre(row) ?? ""
            var entry = by[y] ?? Year(year: y, total: 0, genres: [:])
            entry.total += 1
            entry.genres[g, default: 0] += 1
            by[y] = entry
        }
        let years = by.values.sorted { $0.year < $1.year }
        var peak: Year?
        for y in years where peak == nil || y.total > peak!.total { peak = y }
        let seen = Set(years.flatMap { $0.genres.keys })
        return Day(years: years, peak: peak?.year, count: years.reduce(0) { $0 + $1.total },
                   genres: genreOrder.filter(seen.contains))
    }

    /// One night's rows as shows: a show's first row of the night only (the same title folded once),
    /// singles counted and left out. `episodes` is the row's series' episode count, nil when unknown.
    static func nightShows<R>(_ rows: [R], title: (R) -> String?, episodes: (R) -> Int?) -> (shows: [R], singles: Int) {
        func normal(_ t: String?) -> String {
            String((t ?? "").lowercased().filter { $0.isASCII && ($0.isLetter || $0.isNumber) })
        }
        var seen = Set<String>(), shows: [R] = []
        var singles = 0
        for row in rows {
            guard isShow(episodes(row)) else { singles += 1; continue }
            if seen.insert(normal(title(row))).inserted { shows.append(row) }
        }
        return (shows, singles)
    }

    struct DecadeField: Equatable {
        let decades: [Int]
        let genres: [String]
        let cells: [String: Int]
        let max: Int
        let none: Int
        func count(_ genre: String, _ decade: Int) -> Int { cells["\(genre)|\(decade)"] ?? 0 }
    }

    /// Browse's decade by genre field: the shows per cell, decades in order. A show counts in every
    /// decade it ran, first through last (no last, or one before the first: the first's alone), as the
    /// Decade filter lists it. A show with no genre or no first year is counted in `none`, off the field.
    static func decadeField(_ shows: [(genre: String?, first: String?, last: String?)]) -> DecadeField {
        var cells: [String: Int] = [:], decades = Set<Int>()
        var none = 0
        for s in shows {
            guard let g = s.genre, !g.isEmpty, let y = year(s.first) else { none += 1; continue }
            let d0 = y / 10 * 10
            let d1 = max(d0, (year(s.last) ?? y) / 10 * 10)
            for d in stride(from: d0, through: d1, by: 10) {
                decades.insert(d)
                cells["\(g)|\(d)", default: 0] += 1
            }
        }
        let ds = decades.sorted()
        let genres = genreOrder.filter { g in ds.contains { cells["\(g)|\($0)"] != nil } }
        return DecadeField(decades: ds, genres: genres, cells: cells, max: cells.values.max() ?? 0, none: none)
    }

    /// A cell's mark side: the square root of its share of the biggest cell (so area carries the
    /// count), 6 to 32 points, 0 for an empty cell.
    static func fieldSide(_ n: Int, max: Int) -> Int {
        n > 0 && max > 0 ? Swift.max(6, Int((32 * (Double(n) / Double(max)).squareRoot()).rounded())) : 0
    }
}

/// Browse's layout from the width of its column alone (R11c): the field beside the grid when the grid
/// keeps at least three columns, else stacked above it. Nothing here reads a child, so a wide child
/// can never widen the column that holds it.
nonisolated enum BrowseLayout {
    #if os(tvOS)
    static let labelWidth: CGFloat = 220, cellWidth: CGFloat = 200
    #else
    static let labelWidth: CGFloat = 96, cellWidth: CGFloat = 36
    #endif
    #if os(tvOS)
    /// A focused tile lifts, so tiles keep the shelf's gap (tvOS-DESIGN §3.1).
    static let gap: CGFloat = 40
    #else
    static let gap: CGFloat = 12
    #endif
    static let sideGap: CGFloat = 24
    static let sideMinColumns = 3

    struct Plan: Equatable {
        let sideBySide: Bool
        let fieldWidth: CGFloat
        let gridWidth: CGFloat
        let columns: Int
        let tileWidth: CGFloat
    }

    static func fieldWidth(decades: Int) -> CGFloat { labelWidth + cellWidth * CGFloat(decades) }

    /// How many tiles of at least `tileMin` fit a row of `width`, one at least.
    static func columns(width: CGFloat, tileMin: CGFloat) -> Int {
        max(1, Int(((width + gap) / (tileMin + gap)).rounded(.down)))
    }

    static func tileWidth(width: CGFloat, columns: Int) -> CGFloat {
        max(1, (width - gap * CGFloat(columns - 1)) / CGFloat(columns))
    }

    /// Whole tile rows that fit beside a field of `fieldHeight`, one at least; the rest of the grid
    /// runs the full width.
    static func rowsBeside(fieldHeight: CGFloat, rowHeight: CGFloat) -> Int {
        guard fieldHeight > 0, rowHeight > 0 else { return 2 }
        return max(1, Int(((fieldHeight + gap) / (rowHeight + gap)).rounded(.up)))
    }

    static func plan(width: CGFloat, decades: Int, tileMin: CGFloat) -> Plan {
        let field = fieldWidth(decades: decades)
        let beside = decades > 0 && width - field - sideGap >= CGFloat(sideMinColumns) * tileMin + gap * CGFloat(sideMinColumns - 1)
        let grid = beside ? width - field - sideGap : width
        let cols = columns(width: grid, tileMin: tileMin)
        return Plan(sideBySide: beside, fieldWidth: field, gridWidth: grid, columns: cols,
                    tileWidth: tileWidth(width: grid, columns: cols))
    }
}

/// What a tab stack reserves at the foot of its scroll views for the bar it draws above them (the mini
/// player and the offline line): their measured height, never negative, nothing before it is measured.
nonisolated enum MiniPlayerInsetRule {
    static func scrollMargin(barHeight: CGFloat) -> CGFloat { barHeight.isFinite ? max(0, barHeight) : 0 }
}
