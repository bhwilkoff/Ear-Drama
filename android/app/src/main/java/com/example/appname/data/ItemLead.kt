package com.example.appname.data

/**
 * Item pages wear Home's hero (WEB-DESIGN §6.4g, ANDROID-DESIGN §4.3g, Decision 081, Round 3 V7): which picture leads a page,
 * which further pictures draw as a row, and how big the head's window is. The web's `API.seriesLead`, `galleryOf`,
 * `playLead` and `heroArt`, with the same golden cases (ItemLeadTest).
 */
object ItemLead {
    /** A picture whose short side is under this many pixels is not shown in a head window (it gives way to the label). */
    const val FLOOR = 160

    /** Past this board width (dp) the window stands beside the words (Home's hero, 560); under it, across the top. */
    const val BESIDE_FROM = 560f

    /** A plate narrower than this share of the board stands beside the words, not alone over them (a TV's capped plate). */
    const val PLATE_SPAN_MIN = 0.7f

    /** True when a plate is capped so far under the board's width that it stands left of the words like an upright picture. */
    fun cappedPlate(frame: Window, width: Float): Boolean = frame.plate && width >= BESIDE_FROM && frame.width < width * PLATE_SPAN_MIN

    /**
     * Home's hero: its window, and whether the words stand beside it. A TV, and a window under [SHORT_WINDOW] tall (a
     * phone sideways), cap the picture at [TV_HERO_PICTURE], so the name and Listen live are drawn on the first screen.
     */
    fun hero(art: Artwork?, width: Float, screenHeight: Float, tv: Boolean): Pair<Window, Boolean> {
        if (!tv && width < BESIDE_FROM) return Window(width, heroHeight(width, screenHeight), false) to false
        val capped = tv || screenHeight < SHORT_WINDOW
        var frame = window(art, width, if (capped) TV_HERO_PICTURE else null)
        // window() caps only a plate; the label and an upright portrait are held to the same height.
        if (capped && frame.height > TV_HERO_PICTURE) frame = Window(frame.width * TV_HERO_PICTURE / frame.height, TV_HERO_PICTURE, frame.plate)
        return frame to (width >= BESIDE_FROM && (!frame.plate || cappedPlate(frame, width)))
    }

    /** Under this window height (dp) the screen is a phone held sideways: Material's compact height class. */
    const val SHORT_WINDOW = 480f

    /** What a phone's first screen holds besides the hero's window: bars, Resume, the words, and the actions (dp). */
    const val HERO_RESERVE = 605f
    const val HERO_MIN = 120f

    /** A TV's hero picture, so the hero and a whole Resume row stand on the first screen (ANDROID-DESIGN §4.1). */
    const val TV_HERO_PICTURE = 208f

    /** A phone's hero window height, full width, so Resume stands above the tab bar (WEB-DESIGN §4.2r, Decision 105). */
    fun heroHeight(width: Float, screenHeight: Float): Float = minOf(width * 2f / 3f, maxOf(HERO_MIN, screenHeight - HERO_RESERVE))

    /**
     * Where a square that fills a phone's page head sits down an upright picture with a face, 0 (top) to 1 (bottom); null
     * when the picture is not cropped (WEB-DESIGN §6.4g rule 2; the web's `API.headCrop`).
     */
    fun headCrop(art: Artwork): Float? {
        val a = art.aspectRatio ?: return null
        val f = art.face ?: return null
        if (a >= 1f) return null
        return ((f.y + f.h / 2 - a / 2) / (1 - a)).coerceIn(0f, 1f)
    }

    /** The window's column beside the words, and the tallest an upright picture stands (dp). */
    const val COLUMN = 320f
    const val UPRIGHT_HEIGHT = 400f

    /** The picture that leads a series page: its landscape hero when it is wide, else its picture; null is the label. */
    fun seriesLead(hero: Artwork?, picture: Artwork?): Artwork? = if (hero != null && hero.isWide) hero else picture

    /**
     * A series' further pictures, each with its own evidence and a size, without the lead and without repeats; a row draws
     * only from two.
     */
    fun gallery(pictures: List<Artwork>, lead: Artwork?): List<Artwork> {
        val seen = mutableSetOf<String>().apply { lead?.let { add(it.url) } }
        val out = mutableListOf<Artwork>()
        for (a in pictures) {
            if (a.evidence == null || (a.width ?: 0) <= 0 || (a.height ?: 0) <= 0 || a.url in seen) continue
            seen += a.url
            out += a
        }
        return if (out.size >= 2) out else emptyList()
    }

    /** The picture that leads a play's page: its title page, else a photograph of its production, else its author's portrait; null is its page as the label. */
    fun playLead(titlePage: Artwork?, authorArt: Artwork?, production: Artwork? = null): Artwork? = titlePage ?: production ?: authorArt

    /** The picture a head window can show: its size is known and its short side holds the floor. */
    fun shown(art: Artwork?): Artwork? {
        val w = art?.width ?: return null
        val h = art.height ?: return null
        return art.takeIf { w > 0 && h > 0 && minOf(w, h) >= FLOOR }
    }

    /** A head window's frame in dp; [plate] is a wide picture lying across the board over the words. */
    data class Window(val width: Float, val height: Float, val plate: Boolean)

    /**
     * The window's frame inside a board [width] dp wide: a label is a square (the column's width on a phone, 320 beside the
     * words); a picture keeps its own shape. A wide one is a plate over the words at the board's full width, at most 360
     * tall (440 beside); an upright or square one stands in the window's place, at most 400 tall and 320 wide beside the
     * words. A cap that leaves a strip of board under 15% of its width is lifted ([over]). The picture is never cropped. [labelMax] caps a label's square on a phone (a share of the window's height), so the page's Play is on the first screen (December audit F16). [plateMax] caps a plate further: a TV passes 30% of its screen's height, so the
     * name and the button row stay on the first screen under a wide picture (V8, Google TV 2026-11-20).
     */
    fun window(art: Artwork?, width: Float, plateMax: Float? = null, labelMax: Float? = null): Window {
        val beside = width >= BESIDE_FROM
        val shown = shown(art)
        val a = shown?.aspectRatio
        if (shown == null || a == null) {
            val side = if (beside) COLUMN else minOf(width, labelMax ?: width)
            return Window(side, side, false)
        }
        if (shown.isWide) {
            val cap = minOf(if (beside) 440f else 360f, plateMax ?: Float.MAX_VALUE)
            return over(a, cap, width, liftable = plateMax == null).let { Window(it.first, it.second, true) }
        }
        if (!beside && headCrop(shown) != null) return Window(width, width, false)
        if (!beside) return over(a, UPRIGHT_HEIGHT, width).let { Window(it.first, it.second, false) }
        val h = minOf(UPRIGHT_HEIGHT, minOf(COLUMN, width) / a)
        return Window(h * a, h, false)
    }

    /** A picture's share of the board's width at or above which it spans the board (WEB-DESIGN §6.4g rule 2, B15b). */
    const val NEAR_FILL = 0.85f

    /** A picture over the words, at most [cap] tall, unless the cap would leave a thin strip of board beside it (never on a TV's own cap). */
    private fun over(aspect: Float, cap: Float, width: Float, liftable: Boolean = true): Pair<Float, Float> {
        val w = minOf(width, cap * aspect)
        return if (liftable && w >= NEAR_FILL * width) width to width / aspect else w to minOf(cap, w / aspect)
    }

    /**
     * An episode's heading: its own title, or, when the title still carries an upload's tag, the broadcast's date, else its
     * number, else its show (raw upload text never shows). [date] formats an ISO day.
     */
    fun episodeTitle(row: EpisodeRow, titleOf: (EpisodeRow) -> String, date: (String) -> String?): String {
        val title = row.title
        if (title != null && uploadTagged(title)) {
            return row.airDate?.let(date) ?: row.num?.let { "No. $it" } ?: row.seriesName
        }
        return titleOf(row)
    }

    /** True for a bar that is not the marked year's: [from] is the bar's start on the fixed 1930 to 1962 axis. */
    fun dimmed(from: Double, markYear: Int?): Boolean {
        if (markYear == null) return false
        val n = (RUN_AXIS.second - RUN_AXIS.first + 1).toDouble()
        return RUN_AXIS.first + Math.round(from * n).toInt() != markYear
    }
}
