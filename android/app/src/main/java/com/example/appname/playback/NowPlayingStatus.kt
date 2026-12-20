package com.example.appname.playback

/**
 * The one line under Now Playing's title (December 2026 audit, H4), by precedence: Loading, the failure with Try again,
 * "On the air · {station}", "Listening with N", then the sleep timer. A live broadcast offers no seek, and the line agrees.
 */
object NowPlayingStatus {
    data class Line(val text: String, val retry: Boolean = false)

    /** [others] is how many other people are in the room; [sleep] is the timer's own words, or null. */
    fun line(
        loading: Boolean,
        problem: String?,
        onAir: Boolean,
        station: String?,
        others: Int,
        sleep: String?,
    ): Line? = when {
        loading -> Line("Loading")
        problem != null -> Line(problem, retry = true)
        onAir -> Line(listOfNotNull("On the air", station).joinToString(" · "))
        others > 0 -> Line("Listening with $others")
        sleep != null -> Line(sleep)
        else -> null
    }

    /** The sleep timer as a status: minutes still to run, or the end of this episode; null when it is off. */
    fun sleepText(armed: Boolean, endOfEpisode: Boolean, remaining: String?): String? = when {
        !armed -> null
        endOfEpisode -> "Sleep at the end of this episode"
        remaining != null -> "Sleep in $remaining"
        else -> null
    }

    /** Seeking is offered only to someone who drives playback, and never on a live broadcast. */
    fun seekable(guest: Boolean, onAir: Boolean): Boolean = !guest && !onAir
}
