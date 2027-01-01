import Foundation

// Item pages wear Home's hero (WEB-DESIGN §6.4g, Decision 081, Round 3 V7): which picture leads a page, which further
// pictures draw as a row, and how big the head's window is. The web's `API.seriesLead`, `galleryOf`, `playLead` and
// `heroArt`, with the same golden cases (ItemLeadTests).

nonisolated enum ItemLead {
    /// A picture whose short side is under this many pixels is not shown in a head window (it gives way to the label).
    static let floor = 160

    /// The picture that leads a series page: its landscape hero when it is wide, else its picture; nil is the label.
    static func seriesLead(hero: Artwork?, picture: Artwork?) -> Artwork? {
        if let hero, hero.isWide { return hero }
        return picture
    }

    /// A series' further pictures, each with its own evidence and a size, without the lead and without repeats; a row
    /// draws only from two.
    static func gallery(_ pictures: [Artwork], lead: Artwork?) -> [Artwork] {
        var seen: Set<URL> = lead.map { [$0.url] } ?? []
        var out: [Artwork] = []
        for art in pictures {
            guard art.evidence != nil, (art.width ?? 0) > 0, (art.height ?? 0) > 0, !seen.contains(art.url) else { continue }
            seen.insert(art.url)
            out.append(art)
        }
        return out.count >= 2 ? out : []
    }

    /// The picture that leads a play's page: its title page, else a photograph of its production, else its author's
    /// portrait; nil is its page as the label.
    static func playLead(titlePage: Artwork?, production: Artwork? = nil, authorArt: Artwork?) -> Artwork? { titlePage ?? production ?? authorArt }

    /// The picture a head window can show: its size is known and its short side holds the floor.
    static func shown(_ art: Artwork?) -> Artwork? {
        guard let art, let w = art.width, let h = art.height, w > 0, h > 0, min(w, h) >= floor else { return nil }
        return art
    }

    /// What a phone's first screen holds besides Home's hero window: bars, the words, the actions, Resume, and the dial.
    static let heroReserve: CGFloat = 605
    static let heroMin: CGFloat = 120

    /// The height of a phone's hero window, which is the board's full width (WEB-DESIGN §4.2r, Decision 105). It does
    /// not depend on the history, so Resume never moves the hero.
    /// The window's side beside the words: 320, or 208 on a screen under 480 tall (a phone sideways), so the show's name
    /// and Listen Live are on the first screen (the same numbers as Android's `ItemLead.hero`).
    static func heroColumn(screenHeight: CGFloat) -> CGFloat { screenHeight < 480 ? 208 : column }

    static func heroHeight(width: CGFloat, screenHeight: CGFloat) -> CGFloat { min(width * 2 / 3, max(heroMin, screenHeight - heroReserve)) }

    /// Where a square that fills a phone's page head sits down an upright picture with a face, 0 (top) to 1 (bottom);
    /// nil when the picture is not cropped (WEB-DESIGN §6.4g rule 2; the web's `API.headCrop`).
    static func headCrop(_ art: Artwork) -> CGFloat? {
        guard let a = art.aspectRatio, let f = art.face, a < 1 else { return nil }
        return CGFloat(min(1, max(0, (f.y + f.h / 2 - Double(a) / 2) / (1 - Double(a)))))
    }

    /// Past this board width the window stands beside the words (Home's hero, 560); under it, across the top.
    static let besideFrom: CGFloat = 560
    /// The window's column beside the words, and the tallest an upright picture stands.
    static let column: CGFloat = 320
    static let uprightHeight: CGFloat = 400

    /// A picture its height cap would leave at this share of the board's width or more spans the board instead
    /// (WEB-DESIGN §6.4g rule 2): under 15% of board beside a picture reads as a mistake (This Is Your FBI, 13 pt).
    static let nearFill: CGFloat = 0.85

    /// A picture over the words, at most `cap` tall, unless the cap would leave a thin strip of board beside it.
    private static func over(_ aspect: CGFloat, cap: CGFloat, width: CGFloat) -> CGSize {
        let w = min(width, cap * aspect)
        return w >= nearFill * width ? CGSize(width: width, height: width / aspect) : CGSize(width: w, height: w / aspect)
    }

    /// The window's frame inside a board `width` wide: a label is a square (the column's width on a phone, 320 beside
    /// the words); a picture keeps its own shape. A wide one is a plate over the words at the board's full width, at
    /// most 360 tall (440 beside); an upright or square one stands in the window's place, at most 400 tall and 320
    /// wide beside the words. A cap that leaves a strip of board under 15% of its width is lifted (`over`). The picture
    /// is never cropped.
    static func window(art: Artwork?, width: CGFloat, maxHeight: CGFloat = .infinity, short: Bool = false) -> (size: CGSize, plate: Bool) {
        let drawn = uncapped(art: art, width: width)
        // A phone on its side: the window always stands beside the words, a wide picture too, and gives up its height.
        if short, width >= besideFrom {
            let k = min(1, maxHeight / drawn.size.height, width * 0.45 / drawn.size.width)
            return (CGSize(width: drawn.size.width * k, height: drawn.size.height * k), false)
        }
        // A phone's first screen ends with the page's primary action (iOS-DESIGN §4.3g): the window gives up height,
        // keeping its shape, so the buttons under the board stand above the tab bar.
        guard width < besideFrom, drawn.size.height > maxHeight else { return drawn }
        let k = maxHeight / drawn.size.height
        return (CGSize(width: drawn.size.width * k, height: maxHeight), drawn.plate)
    }

    /// What a phone's page holds besides the head's window: bars, the words, the strip, and the actions under the board.
    static let headReserve: CGFloat = 580
    static let headMin: CGFloat = 150

    static func headCap(screenHeight: CGFloat) -> CGFloat {
        isShort(screenHeight) ? max(shortMin, screenHeight - shortReserve) : max(headMin, screenHeight - headReserve)
    }

    /// A phone on its side (iOS-DESIGN §4.3g): every upright iPhone is over 600 pt tall and every one on its side under 460.
    static func isShort(_ screenHeight: CGFloat) -> Bool { screenHeight < 500 }
    /// What such a page holds besides the window: the bar, the row of buttons under the board, and the tab bar.
    static let shortReserve: CGFloat = 232
    static let shortMin: CGFloat = 120

    private static func uncapped(art: Artwork?, width: CGFloat) -> (size: CGSize, plate: Bool) {
        let beside = width >= besideFrom
        guard let art = shown(art), let a = art.aspectRatio else {
            let side = beside ? column : width
            return (CGSize(width: side, height: side), false)
        }
        if art.isWide {
            return (over(a, cap: beside ? 440 : 360, width: width), true)
        }
        if !beside, headCrop(art) != nil { return (CGSize(width: width, height: width), false) }
        if !beside { return (over(a, cap: uprightHeight, width: width), false) }
        let h = min(uprightHeight, min(column, width) / a)
        return (CGSize(width: h * a, height: h), false)
    }

    /// An episode's heading: its own title, or, when the title still carries an upload's tag, the broadcast's date, else
    /// its number, else its show (raw upload text never shows).
    static func episodeTitle(_ episode: EpisodeRow) -> String {
        if let title = episode.title, HomeShows.uploadTagged(title) {
            if let date = episode.airDate { return AirDate.long(date) ?? AirDate.medium(date) }
            if let number = episode.number { return "No. \(number)" }
            return episode.seriesName
        }
        return episode.displayTitle
    }
}
