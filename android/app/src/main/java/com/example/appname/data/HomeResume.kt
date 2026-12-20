package com.example.appname.data

/**
 * Home's Resume card (December 2026 audit, H4; walk WK-10): the half-heard episode, offered first. It is the most recently
 * heard episode that is started, not finished, and still in the catalog; with none, there is no card.
 */
object HomeResume {
    data class Card(val episode: EpisodeRow, val left: String?)

    /** [progress] is most recent first, as the store returns it. */
    fun pick(progress: List<Progress>, episodes: Map<String, EpisodeRow>): Card? {
        for (p in progress) {
            if (p.finished || p.positionMs <= 0) continue
            if (p.durationMs > 0 && p.durationMs - p.positionMs <= 0) continue
            val episode = episodes[p.episodeId] ?: continue
            return Card(episode, RowStatus.left(p))
        }
        return null
    }

    /**
     * The card loads after the on-air block, and a lazy list keeps the item it was showing when one appears above it: the card
     * ended up off the top (Pixel 8a, 2026-12-20). True when the list still rests where the card's arrival pushed it, so the
     * list goes to the top; a list the person has scrolled is left alone.
     */
    fun revealAfterArrival(firstVisibleIndex: Int, firstVisibleOffset: Int): Boolean = firstVisibleIndex == 1 && firstVisibleOffset == 0
}
