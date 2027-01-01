package com.example.appname.plays

/** Record's Yours (ANDROID-DESIGN §4.9a, PLAYS-DESIGN §2.14 rule 2): two rows then "All N", and how far a row got. */
object YoursRows {
    private const val SHOWN = 2

    /** Rows come newest first. */
    fun <T> shown(rows: List<T>): List<T> = rows.take(SHOWN)

    fun allLabel(count: Int): String? = if (count > SHOWN) "All $count" else null

    /** "Mr. Roberts, 12 of 40 lines" for the speaking part of the newest take, so two of one play stay apart. */
    fun line(production: Production, script: PlayScript): String {
        if (Relay.isComplete(production, script)) return "Recorded"
        val scoped = production.scoped(script)
        val part = scoped.lines.filter { it.kind == ScriptLine.Kind.Speech }
            .mapNotNull { production.usableTake(it.id) }
            .maxByOrNull { it.created }?.part
            ?: return whole(production, script)
        val total = scoped.lines(part).size
        val have = total - Relay.missingLines(part, production, script).size
        return "${part.title}, $have of $total ${if (total == 1) "line" else "lines"}"
    }

    private fun whole(production: Production, script: PlayScript): String {
        val total = script.speechLineIDs.size
        return "${total - Relay.missingSpeech(production, script).size} of $total lines recorded"
    }
}
