package com.example.appname.data

/**
 * Home's Resume card (December 2026 audit, H4; walk WK-10): the half-heard episode, offered first. It is the most recently
 * heard episode that is started, not finished, and still in the catalog; with none, there is no card.
 */
object HomeResume {
    data class Card(val episode: EpisodeRow, val left: String?, val progress: Float? = null)

    /** One under 700 dp wide, two from 700 and on a TV (ANDROID-DESIGN §4.1, Decision 105). */
    fun count(widthDp: Int, tv: Boolean): Int = if (tv || widthDp >= 700) 2 else 1

    /**
     * Home's Resume row, the cases in catalog/tests/golden/home_started.json: the most recently heard episodes still half
     * heard (30 s in, more than 45 s from the end, not finished), from different shows. [progress] is most recent first.
     */
    fun row(progress: List<Progress>, episodes: Map<String, EpisodeRow>, widthDp: Int, tv: Boolean): List<Card> {
        val out = mutableListOf<Card>()
        val shows = mutableSetOf<String>()
        for (p in progress) {
            if (out.size >= count(widthDp, tv)) break
            val episode = episodes[p.episodeId] ?: continue
            val card = card(episode, p) ?: continue
            if (shows.add(episode.seriesKey)) out += card
        }
        return out
    }

    /** [progress] is most recent first, as the store returns it. */
    fun pick(progress: List<Progress>, episodes: Map<String, EpisodeRow>): Card? = row(progress, episodes, 0, false).firstOrNull()

    private fun card(episode: EpisodeRow, p: Progress): Card? {
        if (p.finished || p.positionMs < STARTED_MS) return null
        val length = if (p.durationMs > 0) p.durationMs else ((episode.lengthSeconds ?: 0.0) * 1000).toLong()
        if (length > 0 && p.positionMs >= length - SLACK_MS) return null
        return Card(episode, RowStatus.left(p.copy(durationMs = length)), if (length > 0) p.positionMs / length.toFloat() else null)
    }

    private const val STARTED_MS = 30_000L
    private const val SLACK_MS = 45_000L
}
