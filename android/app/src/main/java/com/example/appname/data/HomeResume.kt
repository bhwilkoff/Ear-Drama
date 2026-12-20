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
}
