package com.example.appname.data

/** What an episode row says of the listener's own place in it: heard, or how much is left (ANDROID-DESIGN R11b). */
object RowStatus {
    fun played(p: Progress?): Boolean = p != null && p.finished

    /** "12 min left" for a started episode of known length; nothing when it is unstarted, finished or of unknown length. */
    fun left(p: Progress?): String? {
        if (p == null || p.finished || p.positionMs <= 0 || p.durationMs <= 0) return null
        val minutes = ((p.durationMs - p.positionMs + 59_999L) / 60_000L).coerceAtLeast(1L)
        return "$minutes min left"
    }
}
