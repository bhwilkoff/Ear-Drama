package com.example.appname.plays

import java.io.File
import kotlin.math.pow
import android.content.Context
import androidx.core.content.edit
import java.util.UUID
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/** The voices summed from their starts, scaled down only where the sum's peak passes the -1 dBFS ceiling. */
fun sumVoices(voices: List<FloatArray>): FloatArray {
    val out = FloatArray(voices.maxOfOrNull { it.size } ?: 0)
    for (v in voices) for (i in v.indices) out[i] += v[i]
    val peak = BS1770.samplePeak(out)
    val ceiling = 10.0.pow(MixTimeline.PEAK_CEILING / 20).toFloat()
    if (peak > ceiling) for (i in out.indices) out[i] *= ceiling / peak
    return out
}

/**
 * One performer recording one part (PLAYS-DESIGN §2.3-2.4) in one of the three modes of owner
 * ruling 4 (Run through, Line by line, Step): for each line the cue before it (a human take where
 * one exists, the device voice live where not; with no headphones nothing is played, §4.3 rule 7),
 * then the device listens until the line ends or the performer stops. The room's floor is the
 * microphone check's ([MicCheck]). Only the microphone window is kept. The
 * same machine as apple/Core/Plays/RecordingSession.swift and js/plays-session.js; every call is
 * on the main thread.
 */
class RecordingSession(
    production: Production,
    val script: PlayScript,
    val part: PartID,
    private val store: ProductionStore,
    private val audio: LiveAudio,
    private val voice: StandInVoice,
    private val wait: suspend (Long) -> Unit = { delay(it) },
    /** Says "Your line" to a screen reader before listening starts, and returns once it has been said (§7). */
    private val announce: suspend () -> Unit = {},
    private val mic: MicCheck = MicCheck.session,
) {
    /** Run through, Line by line, or Step (owner ruling 4); only what follows a take differs. */
    enum class Mode {
        Run, Lines, Step;

        companion object {
            private const val PREFS = "recorder"
            private const val KEY = "mode"

            /** The person's last mode on this device; Step the first time (PLAYS-DESIGN §2.16 rule 5). */
            fun remembered(context: Context): Mode =
                context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null)
                    ?.let { name -> entries.firstOrNull { it.name == name } } ?: Step
        }

        fun remember(context: Context) {
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit { putString(KEY, name) }
        }
    }

    /** The run on screen (Run through): its first line, and per line the take it had and the takes the run made. */
    data class RunState(val from: String, val takes: List<RunNote>)

    sealed interface Phase {
        data object Idle : Phase
        /** A cue line is playing; [deviceVoice] labels a stand-in on screen (§5 rule 3); [run] is Run through's pass. */
        data class Cue(val lineID: String, val deviceVoice: Boolean, val run: Boolean = false) : Phase
        data class Listening(val lineID: String, val run: Boolean = false) : Phase
        data class Review(val lineID: String) : Phase
        /** The run's takes, each to be heard, taken Again, then kept or discarded. */
        data object RunReview : Phase
        data class Failed(val message: String) : Phase
    }

    private val _phase = MutableStateFlow<Phase>(Phase.Idle)
    val phase: StateFlow<Phase> = _phase

    /** Called on every phase change, after it is set: the studio follows the line being heard or recorded with it. */
    var onPhase: ((Phase) -> Unit)? = null

    private var phaseNow: Phase
        get() = _phase.value
        set(value) {
            if (value is Phase.Cue || value is Phase.Listening) _notice.value = null
            _phase.value = value
            onPhase?.invoke(value)
        }
    private val _notice = MutableStateFlow<String?>(null)

    /** Why the last take kept nothing, or why the microphone closed, for the status line; cleared when the next cue or take begins. */
    val notice: StateFlow<String?> = _notice
    private val _open = MutableStateFlow(false)

    /** [started] as state: the screen goes back to Start recording when the microphone closes under it. */
    val open: StateFlow<Boolean> = _open

    /** Called after the microphone closed without the performer asking ([interrupt]). */
    var onClose: (() -> Unit)? = null
    private val _production = MutableStateFlow(production)
    val production: StateFlow<Production> = _production
    private val _mode = MutableStateFlow(Mode.Step)
    val mode: StateFlow<Mode> = _mode
    private val _run = MutableStateFlow<RunState?>(null)
    val run: StateFlow<RunState?> = _run
    private var runToken = 0
    private var cueToken = 0
    private val _level = MutableStateFlow(0f)

    /** The microphone's level while a line is being taken, 0 to 1, for the live meter. */
    val level: StateFlow<Float> = _level

    /** The stand-in's speed, adjustable (§7). */
    var standInRate = 1f
    var started = false
        private set(value) {
            field = value
            _open.value = value
        }

    /** Why the microphone was taken away under an open take, which may still be kept (PLAYS-DESIGN §4.7 rules 3 and 4). */
    private var salvage: AudioInterruption? = null
    var lastTakeBleed = false
        private set

    private var detector: LineEndDetector? = null
    private val _lit = MutableStateFlow<List<String>>(emptyList())

    /** The cue lines of the line being taken that were shown and not played, because there are no headphones (§4.3 rule 7). */
    val lit: StateFlow<List<String>> = _lit
    private val _overrun = MutableStateFlow(false)

    /** The line being taken has run twice its expected length: the Stop control pulses (§4.7 rule 6). */
    val overrun: StateFlow<Boolean> = _overrun
    private var overrunAt = Double.POSITIVE_INFINITY
    private var listening: CompletableDeferred<Unit>? = null

    /** The stand-ins played for the line being taken, held only until the bleed check has read them (§5 rules 1-2). */
    private var heldStandIns = ArrayList<StandInAudio>()

    val lines: List<ScriptLine> get() = script.lines(part)

    val isBusy: Boolean
        get() = when (_phase.value) {
            is Phase.Cue, is Phase.Listening -> true
            else -> false
        }

    init {
        audio.onInterruption { interrupt(it) }
        synchronized(sessions) { sessions += this }
    }

    /** A cue plays, the microphone is open, or a run or its review is on screen (PLAYS-DESIGN §2.13 rule 3). */
    val holdsMicrophone: Boolean get() = started && (isBusy || _run.value != null || _phase.value is Phase.RunReview)

    private fun heldElsewhere(): Boolean {
        val other = holder(store, besides = this) ?: return false
        _notice.value = Relay.stillRecording(other)
        return true
    }

    suspend fun begin() {
        if (started || heldElsewhere()) return
        _notice.value = null
        try {
            audio.start()
        } catch (e: Exception) {
            phaseNow = Phase.Failed(e.message ?: "The microphone could not be opened.")
            return
        }
        started = true
        phaseNow = Phase.Idle
    }

    /** Without headphones the cue is shown and nothing sounds while a microphone is open or about to open (§4.3 rule 7). */
    private val aloud: Boolean get() = audio.outputRoute() == AudioRoute.Headphones

    /** Plays the cue lines (a usable human take where one exists, the device voice live where not); [heard] says what each was. */
    private suspend fun playCues(cues: List<ScriptLine>, heard: MutableMap<String, String>, always: Boolean = false, live: () -> Boolean = { started }) {
        _lit.value = emptyList()
        for (cue in cues) {
            if (!live()) return
            if (!always && !aloud) {
                _lit.value = _lit.value + cue.id
                continue
            }
            val take = _production.value.usableTake(cue.id)
            if (take != null) {
                phaseNow = Phase.Cue(cue.id, deviceVoice = false, run = _run.value != null)
                audio.play(CueAudio.TakeFile(store.takeFile(_production.value, take)))
                heard[cue.id] = take.id
            } else {
                val line = voice.render(cue.spokenText, cue.part, standInRate) ?: continue
                if (!live()) return
                phaseNow = Phase.Cue(cue.id, deviceVoice = true, run = _run.value != null)
                heldStandIns += line
                audio.play(CueAudio.StandIn(line))
                heard[cue.id] = Take.STAND_IN
            }
        }
    }

    /** Opens the microphone on a line until it ends (or Stop), and keeps the line window as a new take; null when nothing was kept. */
    private suspend fun listenAndKeep(lineID: String, heard: Map<String, String>, credit: PartID = part, kind: Take.Capture? = null, cue: String? = null, onto: Take? = null): Take? {
        announce()
        if (!started) return null
        val cueHeard = aloud
        salvage = null
        phaseNow = Phase.Listening(lineID, run = _run.value != null)
        detector = LineEndDetector(TakeAudio.SAMPLE_RATE.toDouble(), mic.floor)
        _overrun.value = false
        overrunAt = if (credit == PartID.SOUND) Double.POSITIVE_INFINITY else LineLength.overrunSeconds(script.lines.firstOrNull { it.id == lineID })
        val done = CompletableDeferred<Unit>()
        listening = done
        audio.beginCapture { chunk -> hear(chunk) }
        done.await()
        val capture = audio.endCapture()
        _overrun.value = false
        _lit.value = emptyList()
        val onset = detector?.onset
        val window = LineEndDetector.window(onset, detector?.end, capture.samples.size, capture.sampleRate)
        detector = null
        val salvaged = salvage
        salvage = null
        val kept = capture.slice(window)
        val bleed = cueHeard && heldStandIns.any {
            BleedCheck.score(kept.samples, it.samples, kept.sampleRate) >= BleedCheck.THRESHOLD
        }
        heldStandIns = ArrayList()
        if (!started && salvaged == null) return null
        // A dead input is never a take; sound with no onset is kept whole (PLAYS-DESIGN §4.7 rule 2).
        if (kept.samples.isEmpty() || (onset == null && LineEndDetector.isDead(capture.samples))) {
            if (salvaged == null) _notice.value = HEARD_NOTHING
            return null
        }
        // An input the system took keeps what it heard only when speech had begun (rule 3); leaving the app keeps the take (rule 4).
        if (onset == null && salvaged != null && salvaged != AudioInterruption.LeftApp) return null
        return try {
            store.takeWrite(_production.value.id) {
                val file = store.writeTake(kept, _production.value, lineID)
                var take = Take(
                    id = UUID.randomUUID().toString().uppercase(),
                    lineID = lineID,
                    part = credit,
                    file = file,
                    created = ReferenceDate.now(),
                    frames = kept.samples.size,
                    sampleRate = kept.sampleRate,
                    capture = kind ?: if (cueHeard) Take.Capture.Direct else Take.Capture.Room,
                    heard = if (kind == null && !cueHeard) emptyMap() else heard,
                    loudness = BS1770.integratedLoudness(kept.samples, kept.sampleRate),
                    peak = BS1770.samplePeak(kept.samples),
                    bleed = bleed,
                    cue = cue,
                )
                if (onto != null) {
                    // Another voice laid on the line's take (§2.9 rule 11a): the sum is the take, each voice's file stays.
                    take = summed(
                        onto.voices + TakeLayer(file, bleed),
                        take.copy(part = onto.part, heard = onto.heard + take.heard, cue = onto.cue,
                            capture = if (onto.capture == Take.Capture.Room) Take.Capture.Room else take.capture),
                        kept.samples,
                    )
                }
                val made = take
                // A performed cue is the slot's take: kept, never a line's chosen take (B32 §3.1 item 6).
                if (cue != null) mutate { it.copy(takes = it.takes + made, listenedThrough = false) }
                else if (onto != null) mutate { it.replace(onto.id, made) }
                else mutate { it.add(made) }
                if (onto?.layers != null) store.removeTakeFiles(_production.value.id, setOf(onto.file))
                lastTakeBleed = bleed
                // A performed cue may be soft on purpose (§4.7 rule 8).
                if (take.part != PartID.SOUND && salvaged == null) {
                    TakeCheck.takeFault(take.loudness, TakeCheck.clippedRuns(kept.samples))?.let { _notice.value = it }
                }
                take
            }
        } catch (e: Exception) {
            phaseNow = Phase.Failed(e.message ?: "The take could not be saved.")
            null
        }
    }

    /**
     * Record in the room (PLAYS-DESIGN §12.10 item 1): the microphone opens on the line at once, no cue played, and the take
     * is kept as `room` capture credited to [credit] (the line's own part, which may not be this session's). Null when nothing was kept.
     */
    suspend fun recordInRoom(lineID: String, credit: PartID): Take? {
        if (!started || isBusy || heldElsewhere()) return null
        heldStandIns = ArrayList()
        val take = listenAndKeep(lineID, LinkedHashMap(), credit, Take.Capture.Room)
        if (started && _phase.value !is Phase.Failed) phaseNow = Phase.Idle
        return take
    }

    /**
     * A performed cue (B32 §3.1 item 6, the radio tradition: knock on the table): the microphone opens at once, no cue played,
     * and the take is kept on the slot's line as a Sound part take naming the slot (`cue`). It is never a line's chosen take and
     * never in the actor's take list; [SoundCore.addPerformed] places it. Null when nothing was kept.
     */
    suspend fun recordCue(slotID: String, lineID: String): Take? {
        if (!started || isBusy || heldElsewhere()) return null
        heldStandIns = ArrayList()
        val take = listenAndKeep(lineID, LinkedHashMap(), PartID.SOUND, null, slotID)
        if (started && _phase.value !is Phase.Failed) phaseNow = Phase.Idle
        return take
    }

    // ---- A crowd is several voices (PLAYS-DESIGN §2.9 rule 11a) ----

    /** [voices] as one take on [base]: written as a new file, or the one voice left, under [base]'s fields. */
    private fun summed(voices: List<TakeLayer>, base: Take, last: FloatArray? = null): Take {
        val id = _production.value.id
        val arrays = voices.mapIndexed { i, v ->
            if (last != null && i == voices.lastIndex) last else TakeAudio.read(File(store.takesFolder(id), v.file)).first
        }
        val mix = if (voices.size > 1) sumVoices(arrays) else arrays[0]
        val file = if (voices.size > 1) store.writeTake(MicrophoneCapture(mix, base.sampleRate), _production.value, base.lineID) else voices[0].file
        return base.copy(
            file = file, frames = mix.size, peak = BS1770.samplePeak(mix), bleed = voices.any { it.bleed },
            loudness = BS1770.integratedLoudness(mix, base.sampleRate), layers = voices.takeIf { it.size > 1 },
        )
    }

    /** The line's chosen take when a voice may be laid on it or taken off: a group part's, with the studio at rest. */
    private fun crowdTake(lineID: String): Take? {
        if (!started || isBusy || _run.value != null) return null
        return _production.value.chosen[lineID]?.let { _production.value.take(it) }?.takeIf { it.part.isGroup }
    }

    /**
     * Add a voice: the line recorded again, as [record] does it, and laid on the chosen take. A cancelled cue or a silent
     * microphone changes nothing.
     */
    suspend fun addVoice(lineID: String) {
        val onto = crowdTake(lineID) ?: return
        if (onto.voices.size >= Crowd.MAX_VOICES || heldElsewhere()) return
        val heard = LinkedHashMap<String, String>()
        heldStandIns = ArrayList()
        val token = ++cueToken
        playCues(Relay.cueLines(lineID, script, false), heard) { started && token == cueToken }
        if (!started) return
        if (token != cueToken) {
            heldStandIns = ArrayList()
            phaseNow = Phase.Idle
            return
        }
        listenAndKeep(lineID, heard, onto = onto)
        if (started && _phase.value !is Phase.Failed) phaseNow = Phase.Idle
    }

    /** Remove last voice: the take as it was before that voice, and the voice's file gone. */
    fun removeVoice(lineID: String) {
        val onto = crowdTake(lineID) ?: return
        val layers = onto.layers ?: return
        try {
            store.takeWrite(_production.value.id) {
                val take = summed(layers.dropLast(1), onto.copy(id = UUID.randomUUID().toString().uppercase(), created = ReferenceDate.now()))
                mutate { it.replace(onto.id, take) }
                store.removeTakeFiles(_production.value.id, setOf(onto.file, layers.last().file))
            }
        } catch (e: Exception) {
            phaseNow = Phase.Failed(e.message ?: "The take could not be saved.")
        }
    }

    /** Remembers a take the run made, with the take its line had before, for Discard the run. */
    private fun noteRun(lineID: String, take: Take, prior: String?) {
        val run = _run.value ?: return
        val at = run.takes.indexOfFirst { it.lineID == lineID }
        val notes = if (at >= 0) {
            run.takes.toMutableList().also { it[at] = it[at].copy(takes = it[at].takes + take.id) }
        } else {
            run.takes + RunNote(lineID, prior, listOf(take.id))
        }
        _run.value = run.copy(takes = notes)
    }

    /**
     * Step and Line by line: plays the cue, then listens for the performer's line and keeps it as a
     * new take (the line's chosen one; older takes stay). Step ends on the take's review, Line by
     * line on the line, ready; Again in a run's review returns to the review.
     */
    suspend fun record(lineID: String, runUp: Boolean = false) {
        if (!started || isBusy || heldElsewhere()) return
        val prior = _production.value.chosen[lineID]
        val heard = LinkedHashMap<String, String>()
        heldStandIns = ArrayList()
        val token = ++cueToken
        playCues(Relay.cueLines(lineID, script, runUp), heard) { started && token == cueToken }
        if (!started) return
        if (token != cueToken) {
            heldStandIns = ArrayList()
            phaseNow = Phase.Idle
            return
        }
        val take = listenAndKeep(lineID, heard)
        if (!started || _phase.value is Phase.Failed) return
        if (_run.value != null) {
            if (take != null) noteRun(lineID, take, prior)
            phaseNow = Phase.RunReview
        } else if (take == null) {
            phaseNow = Phase.Idle
        } else {
            phaseNow = if (_mode.value == Mode.Step) Phase.Review(lineID) else Phase.Idle
        }
    }

    /**
     * Run through (owner ruling 4): the play runs straight through from the line's cue, other parts
     * in their human takes or the device voice live, and the microphone opens on each of this part's
     * lines as it comes; the line-end detector closes it and the play goes on. The run ends after
     * the part's last line or at [pause], and opens its review. No new write path: a take is
     * written by the same [listenAndKeep] as [record].
     */
    suspend fun runThrough(fromLineID: String) {
        if (!started || isBusy || _run.value != null || heldElsewhere()) return
        val token = ++runToken
        _run.value = RunState(fromLineID, emptyList())
        val live = { started && token == runToken }
        var heard = LinkedHashMap<String, String>()
        heldStandIns = ArrayList()
        for (entry in Relay.runPlan(_production.value, script, part, fromLineID)) {
            if (!live()) break
            val line = script.lines.firstOrNull { it.id == entry.lineID } ?: continue
            if (entry is Relay.RunEntry.Mine) {
                val prior = _production.value.chosen[line.id]
                val take = listenAndKeep(line.id, heard)
                if (!started || _phase.value is Phase.Failed) return
                if (take != null) noteRun(line.id, take, prior)
                heard = LinkedHashMap()
            } else {
                playCues(listOf(line), heard, live = live)
            }
        }
        if (!started) return
        if (_run.value?.takes.orEmpty().isNotEmpty()) {
            phaseNow = Phase.RunReview
        } else {
            _run.value = null
            phaseNow = Phase.Idle
        }
    }

    /** Cancel while a cue plays before a line (Step, Line by line): the cue stops and nothing is recorded. */
    fun cancel() {
        if (_phase.value !is Phase.Cue || _run.value != null) return
        cueToken += 1
        audio.stopPlayback()
    }

    /** Pause ends a run; a line being recorded is kept as far as it went. */
    fun pause() {
        if (_run.value == null || _phase.value is Phase.RunReview) return
        runToken += 1
        if (_phase.value is Phase.Listening) finishListening() else audio.stopPlayback()
    }

    private val runEnded: Boolean get() = _phase.value is Phase.RunReview || _phase.value is Phase.Failed

    /** Keep N takes: the run's takes stay their lines' chosen ones. */
    fun keepRun() {
        if (_run.value == null || !runEnded) return
        _run.value = null
        phaseNow = Phase.Idle
    }

    /** Discard the run: its takes are deleted and each line goes back to the take it had. */
    fun discardRun() {
        val run = _run.value ?: return
        if (!runEnded) return
        _run.value = null
        store.discardRun(_production.value.id, run.takes)
        _production.value = store.production(_production.value.id) ?: _production.value
        phaseNow = Phase.Idle
    }

    /** The takes the run on screen made, in script order, each its line's latest. */
    fun runTakes(): List<Take> = _run.value?.takes.orEmpty().mapNotNull { _production.value.take(it.takes.last()) }

    /** After a playback, back to where it started from (a cue or listening phase is never the place to return to). */
    private fun settle(back: Phase) {
        if (started) phaseNow = if (back is Phase.Cue || back is Phase.Listening) Phase.Idle else back
    }

    /** The cue alone, heard before recording a line (Line by line's Cue); nothing is kept. */
    suspend fun playCue(lineID: String) {
        if (!started || isBusy) return
        val back = _phase.value
        heldStandIns = ArrayList()
        playCues(Relay.cueLines(lineID, script, runUp = false), LinkedHashMap(), always = true)
        heldStandIns = ArrayList()
        settle(back)
    }

    /** A take heard after its cue, as it will sit in the play (Step's With cue, the run's review); nothing is kept. */
    suspend fun playWithCue(take: Take) {
        if (!started || isBusy) return
        val back = _phase.value
        heldStandIns = ArrayList()
        playCues(Relay.cueLines(take.lineID, script, runUp = false), LinkedHashMap(), always = true)
        heldStandIns = ArrayList()
        if (!started) return
        phaseNow = Phase.Cue(take.lineID, deviceVoice = false, run = _run.value != null)
        audio.play(CueAudio.TakeFile(store.takeFile(_production.value, take)))
        settle(back)
    }

    /** The mode control: refused while the microphone is armed or open, and during a run. */
    fun setMode(mode: Mode): Boolean {
        if (isBusy || _run.value != null) return false
        _mode.value = mode
        if (_phase.value is Phase.Review) phaseNow = Phase.Idle
        return true
    }

    /** Step's review dismissed (Keep): back to ready. */
    fun dismissReview() {
        if (phaseNow is Phase.Review) phaseNow = Phase.Idle
    }

    /** The one control's second press: stop listening now. */
    fun stopListening() {
        if (_phase.value is Phase.Listening) finishListening()
    }

    /** "Hear it read": the device voice reads the performer's own line once, on request, as a rehearsal aid. Never kept. */
    suspend fun hearItRead(lineID: String) {
        if (!started || isBusy) return
        val back = _phase.value
        val line = script.lines.firstOrNull { it.id == lineID } ?: return
        val audioLine = voice.render(line.spokenText, line.part, standInRate) ?: return
        phaseNow = Phase.Cue(lineID, deviceVoice = true)
        audio.play(CueAudio.StandIn(audioLine))
        settle(back)
    }

    suspend fun playTake(take: Take) {
        if (!started || isBusy) return
        val back = _phase.value
        phaseNow = Phase.Cue(take.lineID, deviceVoice = false, run = _run.value != null)
        audio.play(CueAudio.TakeFile(store.takeFile(_production.value, take)))
        settle(back)
    }

    fun choose(take: Take) = mutate { it.choose(take.id) }

    /** Reads the store's record again, after a take was deleted from outside the session. */
    fun reload() {
        _production.value = store.production(_production.value.id) ?: _production.value
    }

    /** Changes the store's current record, never a stale copy: the cast sheet may have moved the relay on. */
    private fun mutate(change: (Production) -> Production) {
        val latest = change(store.production(_production.value.id) ?: _production.value)
        store.save(latest)
        // The store settles what it writes (§2.13 rule 2): the part is done with its last take.
        _production.value = store.production(latest.id) ?: latest
        store.takesChanged(latest.id)
    }

    /**
     * The system took the microphone, or the app left the foreground (PLAYS-DESIGN §4.7 rules 3 and 4): the cue stops, a take
     * that was open is kept (when the system took the input, only if speech had begun), the microphone closes, and [notice] says why. A run ends with its takes kept.
     * Nothing here starts again: the performer presses Start recording.
     */
    fun interrupt(why: AudioInterruption) {
        if (!started) return
        val busy = isBusy
        runToken += 1
        cueToken += 1
        salvage = why.takeIf { _phase.value is Phase.Listening }
        started = false
        finishListening()
        audio.stopPlayback()
        audio.stop()
        _run.value = null
        if (salvage == null) heldStandIns = ArrayList()
        phaseNow = Phase.Idle
        _notice.value = why.message ?: if (busy) LEFT_APP else null
        onClose?.invoke()
    }

    fun end() {
        runToken += 1
        started = false
        finishListening()
        audio.stopPlayback()
        audio.stop()
        phaseNow = Phase.Idle
    }

    private fun hear(chunk: FloatArray) {
        val d = detector ?: return
        if (listening == null) return
        _level.value = (LineEndDetector.rms(chunk) * LEVEL_GAIN).coerceIn(0f, 1f)
        if (d.feed(chunk) is LineEndDetector.Event.End || d.position >= LineLength.TAKE_MAX_SECONDS * d.sampleRate) { finishListening(); return }
        val onset = d.onset
        if (!_overrun.value && onset != null && d.position - onset >= overrunAt * d.sampleRate) _overrun.value = true
    }

    private fun finishListening() {
        val done = listening
        listening = null
        done?.complete(Unit)
    }

    companion object {
        const val HEARD_NOTHING = "The microphone heard nothing."
        const val LEFT_APP = "The take stopped when you left the app."
        private const val LEVEL_GAIN = 6f

        /** One microphone a device (§2.13 rule 3): every live session of this process, held weakly. */
        private val sessions: MutableSet<RecordingSession> = java.util.Collections.newSetFromMap(java.util.WeakHashMap())

        /**
         * The part whose session holds the microphone, other than [besides]: a session of the same store, which is the
         * device's one store in the app (a test's sessions on their own stores never meet).
         */
        fun holder(store: ProductionStore, besides: RecordingSession? = null): PartID? =
            synchronized(sessions) { sessions.firstOrNull { it !== besides && it.store === store && it.holdsMicrophone }?.part }
    }
}
