package com.example.appname.plays

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.AudioRecordingConfiguration
import android.media.AudioTrack
import android.media.MediaRecorder
import android.media.audiofx.AcousticEchoCanceler
import android.os.Handler
import android.os.Looper
import java.io.File
import kotlin.concurrent.thread
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

/** Where the device's sound goes (PLAYS-DESIGN §4.1 route check). */
enum class AudioRoute {
    /** Wired, Bluetooth A2DP or LE, or USB headphones. */
    Headphones,
    Speaker,
    ;

    companion object {
        // A device type newer than the OS is simply never listed by it; the constant is an inlined int.
        @SuppressLint("InlinedApi")
        private val HEADPHONES = setOf(
            AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
            AudioDeviceInfo.TYPE_WIRED_HEADSET,
            AudioDeviceInfo.TYPE_BLUETOOTH_A2DP,
            AudioDeviceInfo.TYPE_USB_HEADSET,
            AudioDeviceInfo.TYPE_BLE_HEADSET,
        )

        /** The route for the output device types `AudioManager.getDevices(GET_DEVICES_OUTPUTS)` lists. */
        fun of(outputTypes: Collection<Int>): AudioRoute = if (outputTypes.any { it in HEADPHONES }) Headphones else Speaker
    }
}

/** What plays to the performer before their line. */
sealed interface CueAudio {
    class StandIn(val audio: StandInAudio) : CueAudio
    class TakeFile(val file: File) : CueAudio
}

/** Why the microphone closed without the performer asking (research 11 E29, E32). The words go on the status line. */
enum class AudioInterruption(val message: String?) {
    /** Audio focus went to another app (a call, an alarm, the assistant), or the system silenced this app's capture. */
    OtherApp("Another app is using the microphone."),

    /** The input itself went away: the recorder's read failed. */
    InputLost("The microphone stopped."),

    /** The app left the foreground. The session says so only when it cut something short. */
    LeftApp(null),
    ;

    companion object {
        /** What an `OnAudioFocusChangeListener` value means to a recorder: every loss ends the session, a gain never restarts it. */
        fun ofFocusChange(change: Int): AudioInterruption? = when (change) {
            AudioManager.AUDIOFOCUS_LOSS, AudioManager.AUDIOFOCUS_LOSS_TRANSIENT, AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> OtherApp
            else -> null
        }
    }
}

/** The recording device seam: the app's is AudioRecord and AudioTrack; the tests' plays nothing aloud and records nothing. */
interface LiveAudio {
    fun outputRoute(): AudioRoute
    fun start(echoCancelled: Boolean)
    suspend fun play(cue: CueAudio)
    /** Microphone chunks, mono at the take rate, delivered on the main thread. */
    fun beginCapture(onChunk: (FloatArray) -> Unit)
    fun endCapture(): MicrophoneCapture
    fun stop()

    /** Ends the cue now playing (Run through's Pause). */
    fun stopPlayback() {}

    /** Who to tell, on the main thread, when the system takes the microphone away. The device never reopens it by itself. */
    fun onInterruption(listener: ((AudioInterruption) -> Unit)?) {}
}

/**
 * The microphone and the performer's ears (research 08a §4.3). Headphones on:
 * `VOICE_PERFORMANCE`, the source Android 10 made for capture with live
 * monitoring. Without headphones: `VOICE_COMMUNICATION` with the platform's
 * `AcousticEchoCanceler`, and the cue played as voice-call audio so the
 * canceller hears it as its reference. Only the microphone is ever written,
 * and only as a take. The built-in or wired microphone is preferred over a
 * Bluetooth one, whose hands-free link is narrowband (§4.3).
 *
 * While it is open it holds exclusive transient audio focus, so other apps'
 * sound stays out of the take; losing focus, being silenced by the system
 * (`AudioRecordingCallback`), or a failed read is reported once through
 * [onInterruption] (research 11 E29). No foreground service: the microphone
 * closes when the app leaves the foreground, so nothing records off screen.
 */
class DeviceLiveAudio(context: Context) : LiveAudio {
    private val audioManager = context.getSystemService(AudioManager::class.java)
    private val mainExecutor = context.mainExecutor
    private var interruption: ((AudioInterruption) -> Unit)? = null
    private var focus: AudioFocusRequest? = null
    private var silenced: AudioManager.AudioRecordingCallback? = null
    private var told = false
    private val main = Handler(Looper.getMainLooper())
    private var record: AudioRecord? = null
    private var echo: AcousticEchoCanceler? = null
    private var echoCancelled = false
    private var previousMode = AudioManager.MODE_NORMAL
    @Volatile private var running = false
    private var reader: Thread? = null
    @Volatile private var onChunk: ((FloatArray) -> Unit)? = null
    @Volatile private var playbackStopped = false

    /** The test door's mute (appname_mute): a cue or a take passes in time but nothing is heard. */
    @Volatile var muted: Boolean = false
    private val lock = Any()
    private val captured = ArrayList<FloatArray>()

    override fun outputRoute(): AudioRoute =
        AudioRoute.of(audioManager.getDevices(AudioManager.GET_DEVICES_OUTPUTS).map { it.type })

    override fun onInterruption(listener: ((AudioInterruption) -> Unit)?) {
        interruption = listener
    }

    /** Main thread. Once per start: the listener closes the session, and a second report would find nothing open. */
    private fun interrupted(why: AudioInterruption) {
        if (!running || told) return
        told = true
        interruption?.invoke(why)
    }

    private fun abandonFocus() {
        focus?.let { audioManager.abandonAudioFocusRequest(it) }
        focus = null
    }

    override fun start(echoCancelled: Boolean) {
        if (running) return
        this.echoCancelled = echoCancelled
        told = false
        val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE)
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(if (echoCancelled) AudioAttributes.USAGE_VOICE_COMMUNICATION else AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build(),
            )
            .setOnAudioFocusChangeListener({ change -> AudioInterruption.ofFocusChange(change)?.let(::interrupted) }, main)
            .build()
        check(audioManager.requestAudioFocus(request) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED) { AudioInterruption.OtherApp.message!! }
        focus = request
        try {
            open(echoCancelled)
        } catch (e: Exception) {
            abandonFocus()
            throw e
        }
    }

    private fun open(echoCancelled: Boolean) {
        val rate = TakeAudio.SAMPLE_RATE
        val minimum = AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_FLOAT)
        val source = if (echoCancelled) MediaRecorder.AudioSource.VOICE_COMMUNICATION else MediaRecorder.AudioSource.VOICE_PERFORMANCE
        val recorder = try {
            AudioRecord(source, rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_FLOAT, maxOf(minimum, rate / 5 * 4))
        } catch (e: SecurityException) {
            throw IllegalStateException("The microphone is not allowed.", e)
        }
        if (recorder.state != AudioRecord.STATE_INITIALIZED) {
            recorder.release()
            error("The microphone could not be opened.")
        }
        audioManager.getDevices(AudioManager.GET_DEVICES_INPUTS)
            .firstOrNull { it.type == AudioDeviceInfo.TYPE_WIRED_HEADSET || it.type == AudioDeviceInfo.TYPE_USB_HEADSET }
            ?.let { recorder.setPreferredDevice(it) }
            ?: audioManager.getDevices(AudioManager.GET_DEVICES_INPUTS)
                .firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_MIC }?.let { recorder.setPreferredDevice(it) }
        if (echoCancelled) {
            previousMode = audioManager.mode
            audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
            if (AcousticEchoCanceler.isAvailable()) {
                echo = AcousticEchoCanceler.create(recorder.audioSessionId)?.also { it.enabled = true }
            }
        }
        val session = recorder.audioSessionId
        val callback = object : AudioManager.AudioRecordingCallback() {
            override fun onRecordingConfigChanged(configs: List<AudioRecordingConfiguration>) {
                if (configs.any { it.clientAudioSessionId == session && it.isClientSilenced }) interrupted(AudioInterruption.OtherApp)
            }
        }
        recorder.registerAudioRecordingCallback(mainExecutor, callback)
        silenced = callback
        recorder.startRecording()
        record = recorder
        running = true
        reader = thread(name = "plays-microphone", priority = Thread.MAX_PRIORITY) {
            val chunk = FloatArray(960)
            while (running) {
                val n = recorder.read(chunk, 0, chunk.size, AudioRecord.READ_BLOCKING)
                if (n < 0) {
                    if (running) main.post { interrupted(AudioInterruption.InputLost) }
                    break
                }
                if (n == 0) continue
                val listener = onChunk ?: continue
                val copy = chunk.copyOf(n)
                synchronized(lock) { captured += copy }
                main.post { listener(copy) }
            }
        }
    }

    override suspend fun play(cue: CueAudio) {
        if (!running) return
        val samples = when (cue) {
            is CueAudio.StandIn -> cue.audio.samples
            is CueAudio.TakeFile -> withContext(Dispatchers.IO) { runCatching { TakeAudio.read(cue.file).first }.getOrNull() }
        } ?: return
        if (samples.isEmpty()) return
        playbackStopped = false
        if (muted) {
            val until = System.currentTimeMillis() + MUTED_CUE_MS
            while (!playbackStopped && System.currentTimeMillis() < until) delay(20)
            return
        }
        val usage = if (echoCancelled) AudioAttributes.USAGE_VOICE_COMMUNICATION else AudioAttributes.USAGE_MEDIA
        val track = AudioTrack.Builder()
            .setAudioAttributes(AudioAttributes.Builder().setUsage(usage).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
            .setAudioFormat(
                AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_FLOAT).setSampleRate(TakeAudio.SAMPLE_RATE)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build(),
            )
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()
        try {
            track.play()
            withContext(Dispatchers.IO) { track.write(samples, 0, samples.size, AudioTrack.WRITE_BLOCKING) }
            // The written audio is still in the track's buffer; wait for it to be heard.
            val deadline = System.currentTimeMillis() + 2_000 + samples.size * 1000L / TakeAudio.SAMPLE_RATE
            while (!playbackStopped && track.playbackHeadPosition < samples.size && System.currentTimeMillis() < deadline) delay(20)
        } finally {
            track.stop()
            track.release()
        }
    }

    override fun stopPlayback() {
        playbackStopped = true
    }

    private companion object {
        const val MUTED_CUE_MS = 300L
    }

    override fun beginCapture(onChunk: (FloatArray) -> Unit) {
        synchronized(lock) { captured.clear() }
        this.onChunk = onChunk
    }

    override fun endCapture(): MicrophoneCapture {
        onChunk = null
        val all = synchronized(lock) {
            val total = captured.sumOf { it.size }
            val out = FloatArray(total)
            var at = 0
            for (c in captured) { c.copyInto(out, at); at += c.size }
            captured.clear()
            out
        }
        return MicrophoneCapture(all, TakeAudio.SAMPLE_RATE.toDouble())
    }

    override fun stop() {
        if (!running) return
        running = false
        onChunk = null
        record?.let { runCatching { it.stop() } }
        reader?.join(1_000)
        reader = null
        silenced?.let { callback -> record?.unregisterAudioRecordingCallback(callback) }
        silenced = null
        record?.release()
        record = null
        echo?.release()
        echo = null
        if (echoCancelled) audioManager.mode = previousMode
        abandonFocus()
    }
}
