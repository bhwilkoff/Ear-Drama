package com.example.appname.plays

/**
 * The relay (PLAYS-DESIGN §2.3-2.5, §2.13): pure functions of the script and the
 * production, the same as apple/Core/Plays/Relay.swift, so every platform
 * proves the same order.
 *
 * C7 and Decision 098 (owner 2026-12-18): any open part, in any order, whatever
 * else is held; a part is put down unfinished and picked up again, and is done
 * by itself when its last line has a take. [next] only suggests the largest open
 * part. Sound effects and stage directions may be left silent; a speaking
 * part may not (C6).
 */
object Relay {
    sealed class Refusal : Exception() {
        data class NotOpen(val part: PartID?) : Refusal()
        data object SpeakingPartCannotBeSilent : Refusal() {
            private fun readResolve(): Any = SpeakingPartCannotBeSilent
        }

        /** The sentence the cast sheet shows. */
        val text: String
            get() = when (this) {
                is NotOpen -> TAKEN
                SpeakingPartCannotBeSilent -> "A speaking part needs a voice."
            }
    }

    const val TAKEN = "This part is taken."

    /** One microphone a device (§2.13 rule 3): what a second door into a studio says where it was pressed. */
    fun stillRecording(part: PartID): String = "${part.title} is still recording."

    fun order(script: PlayScript, production: Production? = null): List<PartID> = (production?.scoped(script) ?: script).castParts.map { it.id }

    /** The part the relay suggests: the largest open part, whatever else is held. */
    fun next(production: Production, script: PlayScript): PartID? =
        order(script, production).firstOrNull { production.state(it).status == PartState.Status.Open }

    /** `open` or `silent` to held. A part taken with every line already in is done at once. */
    fun take(part: PartID, performer: String?, production: Production, script: PlayScript): Production {
        val status = production.state(part).status
        if (part !in order(script, production) || (status != PartState.Status.Open && status != PartState.Status.Silent)) throw Refusal.NotOpen(part)
        val name = performer?.trim()?.takeIf { it.isNotEmpty() }
        return settle(production.withPart(part, PartState(PartState.Status.Recording, name)), script)
    }

    /** Held to open: every take and the chosen map stay, the name leaves. */
    fun putDown(part: PartID, production: Production): Production {
        if (production.state(part).status != PartState.Status.Recording) throw Refusal.NotOpen(part)
        return production.withPart(part, PartState())
    }

    /**
     * The only thing that writes `done`: a held part with no line missing is done, a done part with a line missing is
     * held again by the same person. Open and silent parts are never touched. [forwardOnly] is a shared production's
     * rule: the Worker never moves `done` back by itself.
     */
    fun settle(production: Production, script: PlayScript, forwardOnly: Boolean = false): Production {
        var p = production
        for (part in order(script, production)) {
            val state = production.state(part)
            if (state.status != PartState.Status.Recording && state.status != PartState.Status.Done) continue
            val whole = missingLines(part, production, script).isEmpty()
            if (state.status == PartState.Status.Recording && whole) p = p.withPart(part, state.copy(status = PartState.Status.Done))
            if (state.status == PartState.Status.Done && !whole && !forwardOnly) p = p.withPart(part, state.copy(status = PartState.Status.Recording))
        }
        return p
    }

    /**
     * Where Record opens for a part: its first line with no take on this device and none chosen on the Worker (`chosen`, the
     * record's line to take), so a person who takes a part over goes on from where it stands, never from line 1 (walk WT-04).
     */
    fun firstOpenLine(part: PartID, production: Production, script: PlayScript, chosen: Map<String, String> = emptyMap()): String? =
        missingLines(part, production, script).firstOrNull { it !in chosen }

    /** Lines of the part with no chosen take, or whose chosen take the bleed check flagged. */
    fun missingLines(part: PartID, production: Production, script: PlayScript): List<String> =
        production.scoped(script).lines(part).map { it.id }.filter { production.usableTake(it) == null }

    /**
     * C6: only sound effects and stage directions may be left silent; a speaking part nobody takes leaves the play
     * unfinished, and it never gets a stored synthetic voice.
     */
    fun leaveSilent(part: PartID, production: Production, script: PlayScript): Production {
        if (part.isSpeaking) throw Refusal.SpeakingPartCannotBeSilent
        val status = production.state(part).status
        if (status != PartState.Status.Recording && status != PartState.Status.Open) throw Refusal.NotOpen(part)
        if (status == PartState.Status.Open && part !in order(script, production)) throw Refusal.NotOpen(part)
        return production.withPart(part, PartState(PartState.Status.Silent))
    }

    sealed interface ListenEntry {
        val lineID: String
        val part: PartID

        data class TakeEntry(override val lineID: String, override val part: PartID, val take: Take) : ListenEntry

        /** Text only: the device voice reads it live and it is never rendered to audio. */
        data class Voice(override val lineID: String, override val part: PartID, val text: String) : ListenEntry
    }

    /**
     * The live listen-through: a usable take per line where there is one, else a speech line's words for the
     * device voice; silent sound and direction lines are left out, unless [reads] says their part has a
     * voice (Decision 076 S2: directions and sound are Not read until given one). Null keeps the old plan.
     */
    fun listenPlan(production: Production, script: PlayScript, reads: ((PartID) -> Boolean)? = null): List<ListenEntry> = production.scoped(script).lines.mapNotNull { line ->
        val usable = production.usableTake(line.id)
        when {
            usable != null -> ListenEntry.TakeEntry(line.id, line.part, usable)
            line.kind == ScriptLine.Kind.Speech -> ListenEntry.Voice(line.id, line.part, line.spokenText)
            reads != null && line.spokenText.isNotBlank() && reads(line.part) -> ListenEntry.Voice(line.id, line.part, line.spokenText)
            else -> null
        }
    }

    /** Speaking lines with no unflagged human take. */
    fun missingSpeech(production: Production, script: PlayScript): List<String> =
        production.scoped(script).speechLineIDs.filter { production.usableTake(it) == null }

    /** Lines of any kind whose chosen take the bleed check flagged. */
    fun needsRetake(production: Production, script: PlayScript): List<String> =
        production.scoped(script).lines.map { it.id }.filter { production.chosenTake(it)?.bleed == true }

    /** Every speaking line has an unflagged human take and no chosen take is flagged: only then can the play be mixed. */
    fun isComplete(production: Production, script: PlayScript): Boolean =
        missingSpeech(production, script).isEmpty() && needsRetake(production, script).isEmpty()

    /**
     * The lines that cue a performer's line (§2.4): the previous speech where
     * another part speaks it, or, for a run-up, the two speeches before it.
     */
    fun cueLines(before: String, script: PlayScript, runUp: Boolean): List<ScriptLine> {
        val index = script.lines.indexOfFirst { it.id == before }
        if (index < 0) return emptyList()
        val me = script.lines[index].part
        val earlier = script.lines.subList(0, index).filter { it.kind == ScriptLine.Kind.Speech }
        if (runUp) return earlier.takeLast(2)
        val last = earlier.lastOrNull() ?: return emptyList()
        return if (last.part == me) emptyList() else listOf(last)
    }

    sealed interface RunEntry {
        val lineID: String
        val part: PartID

        /** The performer's own line: the microphone opens on it. */
        data class Mine(override val lineID: String, override val part: PartID) : RunEntry

        /** A line with a usable human take: the take plays. */
        data class TakeEntry(override val lineID: String, override val part: PartID, val take: Take) : RunEntry

        /** Text only: the device voice reads it live and it is never rendered to audio (§5). */
        data class Voice(override val lineID: String, override val part: PartID, val text: String) : RunEntry
    }

    /**
     * Run through (owner ruling 4): the play from the chosen line's cue (the previous speech
     * where another part speaks it, as [cueLines]) to the part's last line, nothing after it.
     * Unrecorded directions and sound are skipped, as in the listen plan.
     */
    fun runPlan(production: Production, whole: PlayScript, part: PartID, fromLineID: String): List<RunEntry> {
        val script = production.scoped(whole)
        val at = script.lines.indexOfFirst { it.id == fromLineID }
        if (at < 0) return emptyList()
        val cue = cueLines(fromLineID, script, runUp = false).firstOrNull()
        val start = cue?.let { c -> script.lines.indexOfFirst { it.id == c.id } } ?: at
        val plan = ArrayList<RunEntry>()
        for (line in script.lines.subList(start, script.lines.size)) {
            val who = line.part
            val take = if (who == part) null else production.usableTake(line.id)
            when {
                who == part -> plan += RunEntry.Mine(line.id, who)
                take != null -> plan += RunEntry.TakeEntry(line.id, who, take)
                line.kind == ScriptLine.Kind.Speech -> plan += RunEntry.Voice(line.id, who, line.spokenText)
            }
        }
        val last = plan.indexOfLast { it is RunEntry.Mine }
        return plan.take(last + 1)
    }
}
