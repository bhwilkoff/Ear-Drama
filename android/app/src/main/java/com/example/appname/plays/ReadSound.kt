package com.example.appname.plays

// The Sound seat in a read room (PLAYS-DESIGN §12.2, bible B22), the port of js/read-sound.js: which pads a scene has, and
// what a shared screen does with a snapshot. The rules are ReadCore's. Nothing is recorded or stored; only pack ids travel.
object ReadSound {
    const val FADE_MS = 500L

    /** The scene at the cursor, as line indexes. */
    fun scene(script: PlayScript, cursor: String): IntRange {
        val starts = listOf(0) + ScriptReading.sectionsOf(script).map { it.index }
        val at = script.lines.indexOfFirst { it.id == cursor }.coerceAtLeast(0)
        val from = starts.filter { it <= at }.maxOrNull() ?: 0
        return from until (starts.filter { it > at }.minOrNull() ?: script.lines.size)
    }

    /** The pack cues the production places in a scene, in script order (own sounds and takes are left out). */
    fun placed(script: PlayScript, production: Production?, scene: IntRange): List<String> {
        if (production == null) return emptyList()
        val at = script.lines.mapIndexed { i, l -> l.id to i }.toMap()
        return SoundCore.slotsOf(script, production)
            .filter { s -> at[s.line]?.let { it in scene } == true }
            .flatMap { it.sounds }
            .mapNotNull { if (it.src.pack != null) it.src.cue else null }
    }

    /** [presses] to play in order (null is Stop), [silence] when nothing may sound, and where the screen has heard up to. */
    data class Step(val presses: List<String?>, val silence: Boolean, val seen: Int)

    /** A screen that joins late plays nothing already pressed, and nothing sounds while the room records. */
    fun step(snap: ReadSnapshot, seen: Int?): Step {
        val top = snap.heard.maxOfOrNull { it.n } ?: 0
        val from = seen ?: top
        if (snap.mode == "record" || snap.ended) return Step(emptyList(), true, maxOf(from, top))
        val new = ReadCore.soundsAfter(snap.heard, from)
        return Step(new.map { it.cue }, false, new.maxOfOrNull { it.n } ?: from)
    }
}
