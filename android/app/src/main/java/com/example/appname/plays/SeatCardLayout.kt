package com.example.appname.plays

/**
 * The printed seat cards' geometry (PLAYS-DESIGN §12.4): eight to a page, two across and four down, each 62 mm tall on 12 mm
 * margins, so A4 and Letter both hold eight. Pure, in PDF points (1/72 inch), so a JVM test holds it.
 */
object SeatCardLayout {
    const val PER_PAGE = 8
    const val COLUMNS = 2
    const val ROWS = 4
    private const val POINTS_PER_MM = 72.0 / 25.4
    val MARGIN: Float = (12 * POINTS_PER_MM).toFloat()
    val CARD_HEIGHT: Float = (62 * POINTS_PER_MM).toFloat()

    data class Paper(val width: Float, val height: Float)
    data class Box(val left: Float, val top: Float, val width: Float, val height: Float) {
        val right get() = left + width
        val bottom get() = top + height
    }

    val A4 = Paper((210 * POINTS_PER_MM).toFloat(), (297 * POINTS_PER_MM).toFloat())
    val LETTER = Paper(612f, 792f)

    /** Letter where it is the country's paper, else A4. */
    fun paper(country: String): Paper = if (country.uppercase() in setOf("US", "CA", "MX")) LETTER else A4

    /** Paper from a print job's media size in thousandths of an inch, the shorter side across. */
    fun paper(widthMils: Int, heightMils: Int): Paper {
        val a = minOf(widthMils, heightMils) * 72f / 1000f
        val b = maxOf(widthMils, heightMils) * 72f / 1000f
        return Paper(a, b)
    }

    fun <T> pages(cards: List<T>): List<List<T>> = cards.chunked(PER_PAGE)

    /** Card [index] of a page (0 to 7), filling across then down. */
    fun box(index: Int, paper: Paper): Box {
        val w = (paper.width - 2 * MARGIN) / COLUMNS
        val column = index % COLUMNS
        val row = index / COLUMNS
        return Box(MARGIN + column * w, MARGIN + row * CARD_HEIGHT, w, CARD_HEIGHT)
    }

    fun fits(paper: Paper): Boolean = box(PER_PAGE - 1, paper).let { it.right <= paper.width - MARGIN + 0.01f && it.bottom <= paper.height - MARGIN + 0.01f }
}
