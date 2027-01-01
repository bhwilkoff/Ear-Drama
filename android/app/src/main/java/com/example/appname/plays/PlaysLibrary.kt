package com.example.appname.plays

import com.example.appname.data.UserStore
import android.content.Context
import android.media.AudioAttributes
import android.media.MediaDataSource
import android.media.MediaPlayer
import java.io.File
import java.util.concurrent.ConcurrentHashMap
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.withContext

/**
 * The Plays tab's state: the bundled castable scripts and the productions on
 * this device. It opens no audio and asks for nothing; the microphone is asked
 * for only when a performer starts recording (§2.3).
 */
class PlaysLibrary(private val context: Context, transport: LibraryTransport? = null, private val soundFetch: SoundFetch? = null) {
    sealed interface State {
        data object Loading : State
        data class Ready(val scripts: List<PlayScript>) : State
        data object Unavailable : State
    }

    private val _state = MutableStateFlow<State>(State.Loading)
    val state: StateFlow<State> = _state

    /** `filesDir/Plays/`, the folder name Apple uses. */
    val store: ProductionStore by lazy { ProductionStore(File(context.filesDir, "Plays")) }

    suspend fun load() {
        if (_state.value is State.Ready) return
        _state.value = withContext(Dispatchers.IO) {
            store.load()
            runCatching {
                val text = context.assets.open(CastableLibrary.ASSET).bufferedReader().use { it.readText() }
                State.Ready(CastableLibrary.decode(text).scripts)
            }.getOrDefault(State.Unavailable)
        }
    }

    /** The published library (contract §4.1) as the lists read it, the bundle its floor; `Caches/PlayLibrary/` keeps the last good copy. */
    val feed: PlayLibraryFeed = PlayLibraryFeed(
        transport ?: LibraryTransport { null },
        File(context.cacheDir, "PlayLibrary"),
    ) { load(); (_state.value as? State.Ready)?.scripts.orEmpty() }

    val rows: StateFlow<PlayLibraryFeed.Rows> get() = feed.rows

    suspend fun loadRows() = feed.loadRows()

    /** The person's own scripts (PLAYS-DESIGN §13), `filesDir/Scripts/`, beside the productions. */
    val own: OwnScripts by lazy {
        OwnScripts(File(context.filesDir, "Scripts"), { store }, onAdopted = { ids -> ids.forEach(cast::remove) })
    }

    /**
     * One play's whole script: the library's file, else the bundle's; null when neither has it, an error when it could not be
     * fetched. An own script is this device's and never asked of the network: the one seam every reader of a script goes through.
     */
    suspend fun script(id: String, revision: String? = null): PlayScript? =
        if (OwnScript.isOwnId(id)) withContext(Dispatchers.IO) { own.script(id) }?.takeIf { revision == null || it.revision == revision }
        else feed.script(id, revision)

    /** The same, as a screen's state: ready, or the words for why not. */
    suspend fun resolve(id: String, revision: String?): ScriptLoad = LibraryScripts.resolve(feed, id, revision)

    /** An own script's marks and voice choices go with it unless a production is left to read them in (§13 item 7). */
    suspend fun deleteOwn(id: String) {
        val made = own.productions(id)
        own.remove(id)
        if (made.isEmpty()) {
            VoiceCasting.forget(VoiceCasting.scriptKey(id), PrefsCastStore(context))
            MarksRepository(MarksDatabase.get(context).marks()).save(id, null, emptyList())
        }
    }

    /** Clear this device (Decision 099): every ear drama, reading and take, the scripts, sounds, marks and notes the last person left, and what they listened to. */
    suspend fun clearDevice(listening: UserStore) = withContext(Dispatchers.IO) {
        own.list().forEach { deleteOwn(it.id) }
        store.all().forEach { VoiceCasting.forget(VoiceCasting.productionKey(it.id), PrefsCastStore(context)) }
        DeviceWork.eraseAll(store, listening)
        cast.clear()
        ownSounds.list().forEach { ownSounds.remove(it.id) }
        val marks = MarksDatabase.get(context).marks()
        marks.all().map { it.scriptId }.distinct().forEach { marks.deleteFor(it) }
        ReadSeatKeys.forget()
        AgeGate.forgetSession()
    }

    /** A play's published phonemes for the downloaded voices; null for a held play or with no published index. */
    suspend fun phonemes(id: String): String? = feed.phonemes(id)

    private val cast = ConcurrentHashMap<String, PlayScript>()

    /** The script a production was cast from, as stored with it, read once off the main thread. */
    suspend fun castScript(productionId: String): PlayScript? = cast[productionId]
        ?: withContext(Dispatchers.IO) { store.production(productionId)?.let(::scopedScript) }?.also { cast[productionId] = it }

    private val _drifted = MutableStateFlow<Set<String>>(emptySet())

    /** Productions whose range a revision moved, dropped to the whole play: the cast sheet says so once (PLAYS-DESIGN §2.12 rule 4). */
    val drifted: StateFlow<Set<String>> = _drifted

    fun acknowledgeDrift(productionId: String) { _drifted.update { it - productionId } }

    /** The script of [production]: cut to its range; a range that no longer resolves is dropped and saved first. */
    private fun scopedScript(production: Production): PlayScript? {
        val whole = store.wholeScript(production) ?: return null
        if (!production.rangeDrifted(whole)) return production.scoped(whole)
        store.save(production.dropRange(whole))
        _drifted.update { it + production.id }
        return whole
    }

    fun cachedCastScript(productionId: String): PlayScript? = cast[productionId]

    /** Whether someone is signed in (the container sets it): a second production asks for an account (Decision 079). */
    var signedIn: () -> Boolean = { true }

    /** Why the sign-in sheet is up, set where a production could not begin without an account; the root shows it. */
    val accountAsk = MutableStateFlow<String?>(null)

    /** With [accountAsk]: the one production here (id, title) whose deletion would lift the limit. */
    val accountAskRemove = MutableStateFlow<Pair<String, String>?>(null)

    /** With [accountAsk]: what was pressed, run once signing in lifts the limit. */
    var accountAskThen: (() -> Unit)? = null

    private val leaving = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    /**
     * Leaving the studio: once every take write for it has settled, a production with no take is removed, unless a
     * screen (its cast sheet) holds it again by then (PLAYS-DESIGN §2.3 rule 3a).
     */
    fun leftStudio(productionId: String) {
        leaving.launch {
            withContext(Dispatchers.IO) { store.dropWhenSettled(productionId) }
            if (store.production(productionId) == null) cast.remove(productionId)
        }
    }

    suspend fun create(script: PlayScript, range: ProductionRange? = null, heading: String? = null): Production = withContext(Dispatchers.IO) {
        store.create(script, range, heading).also { cast[it.id] = it.scoped(script.wholeScript) }
    }

    suspend fun delete(productionId: String) = withContext(Dispatchers.IO) {
        store.delete(productionId)
        cast.remove(productionId)
        VoiceCasting.forget(VoiceCasting.productionKey(productionId), PrefsCastStore(context))
    }

    /** The person's own sounds: `filesDir/Sounds/mine/`, this device only (B32 §3.4). */
    val ownSounds: OwnSounds by lazy { OwnSounds(File(context.filesDir, "Sounds/mine")) }

    /** The cue pack, a source that may be absent; re-downloadable, so it lives where a backup does not take it. */
    val soundPack: SoundPack by lazy { SoundPack(File(context.noBackupFilesDir, "sounds"), soundFetch) }

    /**
     * Renders `mix.m4a`. A production with sound resolves every cue it names first: one this device lacks refuses the mix
     * ([MixTimeline.MissingSounds], named by [missingNames]) unless [withoutMissing] (Export without them).
     */
    suspend fun renderMix(id: String, withoutMissing: Boolean = false, onProgress: (Float) -> Unit = {}): File = withContext(Dispatchers.Default) {
        val production = store.production(id)
        val total = production?.let { p -> p.takes.filter { it.id in p.chosen.values }.sumOf { it.frames.toLong() } } ?: 0L
        val sink: (File) -> MixSink = { ProgressSink(AacMixSink(it), total, onProgress) }
        val file = if (production == null || !MixSound.hasSound(production)) store.renderMix(id, sink = sink) else {
            val resolver = soundResolver()
            store.renderMix(id, resolver::info, resolver::samples, withoutMissing, sink)
        }
        onProgress(1f)
        file
    }

    class DramaMix(val file: File, val starts: List<Pair<Long, String>>, val missing: List<String>)

    /** The pack's rows, for the sounds a publish carries; throws when the pack cannot be reached. */
    suspend fun packRows(): Map<String, SoundCore.PackCue> = withContext(Dispatchers.IO) {
        val pack = (soundPack.manifest() as? SoundPack.State.Ready)?.pack ?: throw PlaysException("sounds_unreachable")
        pack.cues.associateBy { it.id }
    }

    /**
     * A finished ear drama with sound (PLAYS-DESIGN §11.5a): its files and cues mixed on this device as the maker's were.
     * [starts] is where each line begins, in milliseconds. Kept in the cache, which the system may clear.
     */
    suspend fun dramaMix(drama: FinishedPlay, script: PlayScript): DramaMix = withContext(Dispatchers.IO) {
        val (cut, production) = PublishedSound.production(script, drama) ?: error("no sound to mix")
        val item = ArchivePick.itemId(drama.archiveUrl) ?: error("no item")
        val folder = File(context.cacheDir, "drama/${drama.id}").apply { mkdirs() }
        for (take in production.takes) {
            val dest = File(folder, take.file)
            if (dest.isFile) continue
            val bytes = soundFetch?.get(ArchivePick.url(item, take.file)) ?: throw java.io.IOException("take")
            val partial = File(folder, "${take.file}.partial")
            partial.writeBytes(bytes)
            check(partial.renameTo(dest))
        }
        val pack = (soundPack.manifest() as? SoundPack.State.Ready)?.pack
        if (pack != null) {
            val used = drama.sound?.slots.orEmpty().flatMap { it.sounds }.mapNotNull { it.src.cue }.toSet()
            for (category in pack.cues.filter { it.id in used }.map { it.category }.toSet()) {
                try { soundPack.download(pack, category) } catch (e: java.io.IOException) { /* named as not heard */ }
            }
        }
        val resolver = soundResolver()
        val timeline = MixTimeline.build(cut, production, resolveSound = resolver::info, withoutMissing = true)
        val out = File(folder, "mix.m4a")
        val partial = File(folder, ".mix.m4a")
        val sink = AacMixSink(partial)
        try {
            MixRenderer.render(timeline, folder, sink, resolver::samples)
            sink.finish()
        } catch (e: Throwable) {
            sink.abandon()
            throw e
        }
        out.delete()
        check(partial.renameTo(out))
        val starts = timeline.placements.map { it.start * 1000L / TakeAudio.SAMPLE_RATE to it.lineID }
        DramaMix(out, starts, PublishedSound.missingNames(timeline.left, drama))
    }

    /** The live cues for a listen plan (B32 4.4), or null when the production has no sound. A sound this device lacks plays nothing. */
    suspend fun listenCues(production: Production, script: PlayScript, plan: List<Relay.ListenEntry>, muted: Boolean = false): ListenCues? {
        if (!MixSound.hasSound(production)) return null
        val pack = withContext(Dispatchers.IO) { (soundPack.manifest() as? SoundPack.State.Ready)?.pack }
        // Music to the mix is a pack cue of kind music, as [SoundResolver] tells it.
        val isMusic = { src: SoundSource -> src.pack != null && pack?.cues?.firstOrNull { it.id == src.cue }?.kind == "music" }
        return ListenCues(SoundCore.listenCues(script, production, plan, isMusic), { src ->
            when {
                src.take != null -> production.take(src.take)?.let { store.takeFile(production, it) }
                src.own != null -> ownSounds.file(src.own).takeIf { it.isFile }
                src.pack != null && pack != null -> pack.cues.firstOrNull { it.id == src.cue }?.takeIf { soundPack.has(pack, it) }?.let { soundPack.file(pack, it) }
                else -> null
            }
        }, SystemCuePlayer(muted))
    }

    private suspend fun soundResolver(): SoundResolver {
        val pack = (soundPack.manifest() as? SoundPack.State.Ready)?.pack
        return SoundResolver(ownSounds, pack) { cue -> pack?.let { p -> soundPack.file(p, cue).takeIf { soundPack.has(p, cue) } } }
    }

    /** The sounds a production names that this device lacks, by the name a person gave them or the pack's title. */
    suspend fun missingNames(id: String, ids: List<String>): List<String> = withContext(Dispatchers.Default) {
        val production = store.production(id) ?: return@withContext ids
        val resolver = soundResolver()
        ids.map { resolver.nameOf(production, it) }
    }
}

/** Counts what the encoder is given against the takes' length, so Mixing can show how far it is (never 1 before it is done). */
private class ProgressSink(private val inner: MixSink, private val total: Long, private val report: (Float) -> Unit) : MixSink {
    private var written = 0L
    override fun write(samples: FloatArray, count: Int) {
        inner.write(samples, count)
        written += count
        if (total > 0) report((written.toFloat() / total).coerceAtMost(0.99f))
    }
    override fun finish() = inner.finish()
    override fun abandon() = inner.abandon()
}

private class BytesSource(private val bytes: ByteArray) : MediaDataSource() {
    override fun readAt(position: Long, buffer: ByteArray, offset: Int, size: Int): Int {
        if (position >= bytes.size) return -1
        val n = minOf(size, bytes.size - position.toInt())
        bytes.copyInto(buffer, offset, position.toInt(), position.toInt() + n)
        return n
    }
    override fun getSize(): Long = bytes.size.toLong()
    override fun close() {}
}

/** Plays a rendered mix on this device; a seek forward means the listen was not all the way through. */
class MixPlayback {
    private var player: MediaPlayer? = null
    var skipped = false
        private set
    var onEnded: (() -> Unit)? = null

    /** The test door's mute (appname_mute): the file plays in time at zero volume. */
    var muted = false

    /** The read-along's speed (PLAYS-DESIGN 2.11 rule 7); the pitch is kept. Applied as playback starts. */
    var speed = 1f
        set(x) {
            field = x
            player?.let { p -> if (p.isPlaying) runCatching { p.playbackParams = p.playbackParams.setSpeed(x).setPitch(1f) } }
        }

    val isPlaying: Boolean get() = player?.isPlaying == true
    val durationMs: Int get() = player?.duration ?: 0
    val positionMs: Int get() = player?.currentPosition ?: 0
    val isLoaded: Boolean get() = player != null

    /** [gain] is linear. MediaPlayer's volume stops at 1 and a quiet take needs more, so it is applied to the samples in memory. */
    fun load(file: File, gain: Float = 1f) {
        stop()
        skipped = false
        player = MediaPlayer().apply {
            setAudioAttributes(
                AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build(),
            )
            val scaled = if (gain == 1f) null else runCatching { TakeAudio.scaled(file, gain) }.getOrNull()
            if (scaled == null) setDataSource(file.path) else setDataSource(BytesSource(scaled))
            if (muted) setVolume(0f, 0f)
            setOnCompletionListener { onEnded?.invoke() }
            prepare()
        }
    }

    fun toggle() {
        val p = player ?: return
        if (p.isPlaying) {
            p.pause()
        } else {
            p.start()
            if (speed != 1f) runCatching { p.playbackParams = p.playbackParams.setSpeed(speed).setPitch(1f) }
        }
    }

    fun seek(ms: Int) {
        val p = player ?: return
        if (ms > p.currentPosition + 1_000) skipped = true
        p.seekTo(ms.coerceIn(0, p.duration))
    }

    fun stop() {
        player?.release()
        player = null
    }
}
