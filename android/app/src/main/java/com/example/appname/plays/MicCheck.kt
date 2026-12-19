package com.example.appname.plays

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlin.math.sqrt

/** What the check shows while it holds the dock: the input's name, a moving level, and whether the way on is open. */
data class MicCheckState(
    val name: String = "",
    val levels: List<Float> = emptyList(),
    val ready: Boolean = false,
    val silent: Boolean = false,
)

/**
 * The microphone check (PLAYS-DESIGN section 4.3, Decision 097): once a session (the process), at the first press that
 * opens the microphone, for every production, the studio, a reading room's Record and the sound board. It shows the
 * input's name and a moving level, and takes the room's floor from what it hears. Nothing is stored: the floor is a
 * number in memory until the process ends, and the samples are never held. Whether the performer has headphones is the
 * route's to say ([LiveAudio.outputRoute]), read again at every cue. The check comes back when the input changed or
 * when [reset] is called (the studio's Microphone row). js/mic-check.js is the web's.
 */
class MicCheck {
    var checked = false
        private set
    var floor = 0f
        private set
    private var key: String? = null
    private var checkingKey = ""
    private val frames = ArrayList<Double>()
    private var sum = 0.0
    private var inFrame = 0
    private var count = 0
    private var moved = false
    private var name = ""
    private val levels = ArrayList<Float>()
    private val _state = MutableStateFlow<MicCheckState?>(null)

    /** Null unless the check holds the dock. */
    val state: StateFlow<MicCheckState?> = _state

    /** True until a check has been answered for this input. */
    fun needed(inputKey: String): Boolean = !checked || inputKey != key

    fun reset() {
        checked = false
        floor = 0f
        key = null
    }

    /** Opens [audio] and starts listening; the dock is the check's until [answer] or [cancel]. */
    fun open(audio: LiveAudio) {
        audio.start()
        begin(audio.inputName(), audio.inputKey())
        audio.beginCapture(::hear)
    }

    internal fun begin(inputName: String, inputKey: String) {
        frames.clear()
        levels.clear()
        sum = 0.0
        inFrame = 0
        count = 0
        moved = false
        name = inputName
        checkingKey = inputKey
        publish()
    }

    /** Microphone chunks on the main thread at the take rate. */
    fun hear(chunk: FloatArray) {
        if (_state.value == null) return
        val size = FRAME
        var changed = false
        for (x in chunk) {
            sum += x.toDouble() * x
            if (++inFrame < size) continue
            val rms = sqrt(sum / size)
            sum = 0.0
            inFrame = 0
            count += 1
            changed = true
            frames += rms
            if (frames.size > RoomFloor.FRAMES) frames.removeAt(0)
            if (rms > LineEndDetector.MINIMUM_THRESHOLD) moved = true
            levels += (rms * 12).toFloat().coerceAtMost(1f)
            if (levels.size > LEVELS) levels.removeAt(0)
        }
        if (changed) publish()
    }

    private fun publish() {
        _state.value = MicCheckState(name, levels.toList(), ready = moved && count >= READY_FRAMES, silent = !moved && count >= SILENT_FRAMES)
    }

    /** The way on: refused until the meter has moved. Takes the floor and closes the check's capture; the audio stays open. */
    fun answer(audio: LiveAudio): Boolean {
        if (_state.value?.ready != true) return false
        floor = RoomFloor.of(frames).toFloat()
        key = checkingKey
        checked = true
        _state.value = null
        audio.endCapture()
        return true
    }

    /** Leaves without answering: the microphone closes. */
    fun cancel(audio: LiveAudio) {
        if (_state.value == null) return
        _state.value = null
        audio.endCapture()
        audio.stop()
    }

    companion object {
        /** One check a process. */
        val session = MicCheck()

        private const val FRAME = 960
        private const val LEVELS = 48
        private const val READY_FRAMES = 50
        private const val SILENT_FRAMES = 150
    }
}
