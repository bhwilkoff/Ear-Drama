package com.example.appname.plays

import android.media.AudioManager
import com.example.appname.ui.screens.StudioGate
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * What a recorder does around the microphone (research 11 E3, E5, E29, E32; audit 2026-12 A05, A08), over the SHIPPED
 * RecordingSession with an audio fake that plays and records nothing: a take with no speech keeps nothing and says so; the
 * system taking the microphone ends the take, keeps it only if it holds speech, closes the microphone and never reopens
 * it; and the permission gate across a first no, a no for good, and coming back from Settings.
 */
@OptIn(ExperimentalCoroutinesApi::class)
class MicrophoneGuardTest {
    private val molly = PartID.role("MOLLY")

    /** Hands out one prepared capture per [beginCapture] and counts opens and closes. */
    private class GuardAudio(vararg captures: FloatArray) : LiveAudio {
        private val next = ArrayDeque(captures.toList())
        private var captured = FloatArray(0)
        var listener: ((AudioInterruption) -> Unit)? = null
        var starts = 0
        var stops = 0

        override fun outputRoute() = AudioRoute.Headphones
        override fun start() { starts += 1 }
        override fun stop() { stops += 1 }
        override suspend fun play(cue: CueAudio) {}
        override fun onInterruption(listener: ((AudioInterruption) -> Unit)?) { this.listener = listener }
        override fun beginCapture(onChunk: (FloatArray) -> Unit) {
            captured = next.removeFirstOrNull() ?: FloatArray(0)
            for (start in captured.indices step 960) onChunk(captured.copyOfRange(start, minOf(start + 960, captured.size)))
        }
        override fun endCapture(): MicrophoneCapture = MicrophoneCapture(captured, 48_000.0).also { captured = FloatArray(0) }
    }

    private class Rig(val session: RecordingSession, val store: ProductionStore, val audio: GuardAudio) {
        val id: String get() = session.production.value.id
        fun files(): List<String> = store.takesFolder(id).list()?.toList().orEmpty()
    }

    private val silence = FloatArray(48_000)

    /** Speech the detector hears begin but not end: the line is still open when the test interrupts it. */
    private val speaking = FloatArray(9_600) + tone(listOf(150.0, 175.0), 0.6) + FloatArray(9_600)

    private suspend fun rig(vararg lines: FloatArray): Rig {
        val script = fixtureScript()
        val store = ProductionStore(temporaryRoot())
        var p = store.create(script)
        p = Relay.take(molly, null, p, script)
        store.save(p)
        val audio = GuardAudio(*lines)
        val session = RecordingSession(p, script, molly, store, audio, SilentVoice(), wait = {}, announce = {})
        session.begin()
        session.setMode(RecordingSession.Mode.Lines)
        return Rig(session, store, audio)
    }

    private class SilentVoice : StandInVoice {
        override suspend fun render(text: String, part: PartID, rate: Float): StandInAudio? = null
    }

    private fun tidy(r: Rig) {
        r.session.end()
        r.store.root.deleteRecursively()
    }

    private fun TestScope.listen(r: Rig, line: String = "L0003") {
        launch { r.session.record(line) }
        runCurrent()
        assertTrue("the microphone is open on the line", r.session.phase.value is RecordingSession.Phase.Listening)
    }

    // ---- a silent take (E5) ----

    /** A quiet reader: sound, but under the detector's lowest threshold, so no onset is ever found. */
    private val hush = FloatArray(48_000) { i -> 0.004f * kotlin.math.sin(i / 20.0).toFloat() }

    @Test fun `only a dead input is dead - quiet sound is not`() {
        assertTrue("digital silence", LineEndDetector.isDead(silence))
        assertTrue("nothing at all", LineEndDetector.isDead(FloatArray(0)))
        assertFalse("a quiet reader", LineEndDetector.isDead(hush))
        assertNull("whom the detector never hears begin", LineEndDetector(48_000.0, 0f).also { it.feed(hush) }.onset)
        assertFalse("a voice", LineEndDetector.isDead(speaking))
    }

    @Test fun `a quiet reader under the threshold is kept whole, not called silent`() = runTest {
        val r = rig(hush)
        listen(r)
        r.session.stopListening()
        runCurrent()
        val take = r.session.production.value.chosenTake("L0003")
        assertNotNull("sound with no onset is still a take", take)
        assertEquals("kept whole", hush.size, take!!.frames)
        assertEquals("nothing is refused; the take is kept and called quiet", "Too quiet. Move closer.", r.session.notice.value)
        tidy(r)
    }

    @Test fun `a take with no speech keeps nothing and says the microphone heard nothing`() = runTest {
        val r = rig(silence)
        listen(r)
        r.session.stopListening()
        runCurrent()
        assertNull("a silent capture is not the line's take", r.session.production.value.chosen["L0003"])
        assertEquals("no file was written", emptyList<String>(), r.files())
        assertEquals("The microphone heard nothing.", r.session.notice.value)
        assertEquals("ready for the line again", RecordingSession.Phase.Idle, r.session.phase.value)
        assertTrue("the microphone stays open: the person only stopped a take", r.session.started)
        tidy(r)
    }

    private fun hz(amplitude: Float) = FloatArray(48_000) { i -> amplitude * kotlin.math.sin(2.0 * Math.PI * 1000 * i / 48_000).toFloat() }

    // MEASURES (feature): a clipped take is told "Too loud. Move back." and a faint one "Too quiet. Move closer."; an ordinary one is told nothing
    // IF RED (2): hold the merge; a person would be told the wrong thing, or nothing, about a take
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/PlayAudioMath.kt: `clippedRuns >= 2 -> TOO_LOUD` -> `clippedRuns >= 9999 -> TOO_LOUD`
    @Test fun `the three kinds of take`() {
        val square = hz(2f).map { it.coerceIn(-1f, 1f) }.toFloatArray()
        fun judge(x: FloatArray) = TakeCheck.takeFault(BS1770.integratedLoudness(x, 48_000.0), TakeCheck.clippedRuns(x))
        assertEquals(listOf("Too loud. Move back.", "Too quiet. Move closer.", null), listOf(judge(square), judge(hz(0.008f)), judge(hz(0.3f))))
        assertEquals("three or more in a row, counted once", 1, TakeCheck.clippedRuns(floatArrayOf(1f, 1f, 0f, 1f, 1f, 0f, 1f, 1f, 1f, 1f, 1f, 0f)))
        assertEquals("loud wins", "Too loud. Move back.", TakeCheck.takeFault(-50.0, 2))
        assertNull(TakeCheck.takeFault(null, 9))
        assertNull(TakeCheck.takeFault(-40.0, 1))
    }

    // MEASURES (feature): a soft sound cue performed on purpose is not called too quiet
    // IF RED (2): hold the merge; a performer would be told to redo a cue that is right
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/RecordingSession.kt: `take.part != PartID.SOUND && salvaged == null` -> `salvaged == null`
    @Test fun `a soft performed cue is kept and not judged`() = runTest {
        val r = rig(hz(0.008f))
        launch { r.session.recordCue("S1", "L0003") }
        runCurrent()
        r.session.stopListening()
        runCurrent()
        assertEquals(1, r.session.production.value.takes.size)
        assertNull(r.session.notice.value)
        tidy(r)
    }

    @Test fun `the next take clears the sentence`() = runTest {
        val r = rig(silence, speaking)
        listen(r)
        r.session.stopListening()
        runCurrent()
        assertNotNull(r.session.notice.value)
        listen(r)
        assertNull("gone once the microphone opens again", r.session.notice.value)
        r.session.stopListening()
        runCurrent()
        assertNotNull("this one had speech", r.session.production.value.chosen["L0003"])
        assertNull(r.session.notice.value)
        tidy(r)
    }

    // ---- the system takes the microphone (E29) ----

    @Test fun `every focus loss ends the session and a gain never restarts it`() {
        assertEquals(AudioInterruption.OtherApp, AudioInterruption.ofFocusChange(AudioManager.AUDIOFOCUS_LOSS))
        assertEquals(AudioInterruption.OtherApp, AudioInterruption.ofFocusChange(AudioManager.AUDIOFOCUS_LOSS_TRANSIENT))
        assertEquals(AudioInterruption.OtherApp, AudioInterruption.ofFocusChange(AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK))
        assertNull("focus coming back is not an instruction to record", AudioInterruption.ofFocusChange(AudioManager.AUDIOFOCUS_GAIN))
    }

    @Test fun `focus lost mid-take keeps what was said, closes the microphone, says why, and never reopens it`() = runTest {
        val r = rig(speaking)
        listen(r)
        assertNotNull("the session listens for interruptions", r.audio.listener)
        r.audio.listener!!.invoke(AudioInterruption.OtherApp)
        assertFalse("closed at once, before anything else runs", r.session.started)
        assertEquals("the device microphone was released", 1, r.audio.stops)
        runCurrent()
        assertNotNull("the words already spoken are the line's take", r.session.production.value.chosen["L0003"])
        assertEquals("Another app is using the microphone.", r.session.notice.value)
        assertEquals(RecordingSession.Phase.Idle, r.session.phase.value)
        assertFalse(r.session.open.value)
        advanceUntilIdle()
        assertEquals("nothing opened it again", 1, r.audio.starts)
        assertFalse(r.session.started)
        r.session.begin()
        assertEquals("the person's own press opens it", 2, r.audio.starts)
        assertNull("and the sentence goes", r.session.notice.value)
        tidy(r)
    }

    @Test fun `focus lost before a word was said keeps nothing and still says why`() = runTest {
        val r = rig(silence)
        listen(r)
        r.audio.listener!!.invoke(AudioInterruption.OtherApp)
        runCurrent()
        assertNull(r.session.production.value.chosen["L0003"])
        assertEquals(emptyList<String>(), r.files())
        assertEquals("the reason, not the silence", "Another app is using the microphone.", r.session.notice.value)
        tidy(r)

        val quiet = rig(hush)
        listen(quiet)
        quiet.audio.listener!!.invoke(AudioInterruption.OtherApp)
        runCurrent()
        assertNull("sound in which speech had not begun is not kept either", quiet.session.production.value.chosen["L0003"])
        tidy(quiet)
    }

    @Test fun `a lost input says the microphone stopped`() = runTest {
        val r = rig(speaking)
        listen(r)
        r.audio.listener!!.invoke(AudioInterruption.InputLost)
        runCurrent()
        assertEquals("The microphone stopped.", r.session.notice.value)
        assertFalse(r.session.started)
        tidy(r)
    }

    @Test fun `leaving the app closes the microphone, with a sentence only when it cut a take short`() = runTest {
        val idle = rig()
        idle.session.interrupt(AudioInterruption.LeftApp)
        assertFalse(idle.session.started)
        assertEquals(1, idle.audio.stops)
        assertNull("nothing was cut short", idle.session.notice.value)
        tidy(idle)

        val r = rig(speaking)
        listen(r)
        r.session.interrupt(AudioInterruption.LeftApp)
        runCurrent()
        assertNotNull("the partial take is kept", r.session.production.value.chosen["L0003"])
        assertEquals("The take stopped when you left the app.", r.session.notice.value)
        tidy(r)

        val quiet = rig(hush)
        listen(quiet)
        quiet.session.interrupt(AudioInterruption.LeftApp)
        runCurrent()
        assertNotNull("leaving keeps the take as a Stop would", quiet.session.production.value.chosen["L0003"])
        tidy(quiet)
    }

    @Test fun `an interruption ends a run and keeps the takes it made`() = runTest {
        val whole = FloatArray(9_600) + tone(listOf(150.0, 175.0), 0.6) + FloatArray(60_000)
        val r = rig(whole, speaking)
        r.session.setMode(RecordingSession.Mode.Run)
        launch { r.session.runThrough("L0003") }
        runCurrent()
        val phase = r.session.phase.value
        assertTrue("the run is on its second line of mine", phase is RecordingSession.Phase.Listening && phase.lineID == "L0006")
        r.audio.listener!!.invoke(AudioInterruption.OtherApp)
        runCurrent()
        assertNull("the run is over", r.session.run.value)
        assertEquals(RecordingSession.Phase.Idle, r.session.phase.value)
        assertNotNull("the finished line stays", r.session.production.value.chosen["L0003"])
        assertNotNull("and the line that was open", r.session.production.value.chosen["L0006"])
        tidy(r)
    }

    @Test fun `a room's engine closes the same way and tells the room`() = runTest {
        val r = rig(speaking)
        val engine = SessionRoomEngine(r.session)
        var closed = 0
        engine.onClose { closed += 1 }
        engine.interrupt(AudioInterruption.OtherApp)
        assertEquals(1, closed)
        assertFalse(engine.started)
        assertEquals("Another app is using the microphone.", engine.notice)
        tidy(r)
    }

    // ---- the permission gate (E3) ----

    @Test fun `a first no may be asked again, a no for good may not, and Settings brings the gate back`() {
        assertEquals("Android will show its prompt again", StudioGate.MicrophoneDenied, StudioGate.denied(mayAskAgain = true))
        assertEquals("don't ask again", StudioGate.MicrophoneBlocked, StudioGate.denied(mayAskAgain = false))
        assertTrue(StudioGate.MicrophoneDenied.microphoneOff && StudioGate.MicrophoneBlocked.microphoneOff)
        assertFalse(StudioGate.Ready.microphoneOff)

        assertEquals("allowed in Settings, then back", StudioGate.Ready, StudioGate.MicrophoneBlocked.resumed(granted = true))
        assertEquals(StudioGate.Ready, StudioGate.MicrophoneDenied.resumed(granted = true))
        assertEquals("back without allowing it", StudioGate.MicrophoneBlocked, StudioGate.MicrophoneBlocked.resumed(granted = false))
        assertEquals(StudioGate.MicrophoneDenied, StudioGate.MicrophoneDenied.resumed(granted = false))
        assertEquals("a resume never invents a refusal: the press asks", StudioGate.Ready, StudioGate.Ready.resumed(granted = false))
    }
}
