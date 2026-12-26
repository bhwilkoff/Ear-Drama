package com.example.appname.plays

import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.UUID
import kotlin.math.roundToInt
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject

/**
 * What the microphone captured: the only thing a take or room-tone file is
 * ever written from. A stand-in is a different type ([StandInAudio]) with no
 * path to a file (PLAYS-DESIGN §5 rule 1).
 */
class MicrophoneCapture(val samples: FloatArray, val sampleRate: Double) {
    fun slice(range: IntRange): MicrophoneCapture {
        val lower = range.first.coerceIn(0, samples.size)
        val upper = (range.last + 1).coerceIn(lower, samples.size)
        return MicrophoneCapture(samples.copyOfRange(lower, upper), sampleRate)
    }
}

/**
 * Marks the PCM a device voice produced. Every writer calls [refuse] on what
 * it is handed, so a synthetic buffer can never reach a take, a mix, an export
 * or an upload (PLAYS-DESIGN section 5 rule 1, section 8 rule 3). Identity, not content.
 */
object SyntheticPCM {
    private val marked: MutableSet<FloatArray> =
        java.util.Collections.newSetFromMap(java.util.Collections.synchronizedMap(java.util.WeakHashMap()))

    fun mark(samples: FloatArray) { marked += samples }

    fun refuse(samples: FloatArray) {
        check(samples !in marked) { "a device voice is never stored" }
    }
}

/** Where a rendered mix goes, a chunk at a time. The app's encodes AAC into `.m4a` (MixEncoder.kt). */
interface MixSink {
    fun write(samples: FloatArray, count: Int)
    fun finish()
    fun abandon()
}

/**
 * Takes on disk: mono, 48 kHz, 24-bit PCM WAV (§4.2, §6). WAV, not FLAC, on
 * Android: MediaMuxer has no FLAC container, so a FLAC take would mean writing
 * the stream header by hand around MediaCodec's frames, on a path no JVM test
 * can run or read back. WAV is lossless, exact at 24 bits, and readable
 * everywhere; it costs about twice FLAC's space.
 */
object TakeAudio {
    const val SAMPLE_RATE = 48_000
    const val FILE_EXTENSION = "wav"

    fun write(capture: MicrophoneCapture, file: File) {
        SyntheticPCM.refuse(capture.samples)
        val sink = WavSink(file, capture.sampleRate.roundToInt())
        sink.write(capture.samples, capture.samples.size)
        sink.finish()
    }

    /** A take times [gain], as a 16-bit mono WAV in memory, for a player whose volume stops at 1. */
    fun scaled(file: File, gain: Float): ByteArray {
        val (samples, rate) = read(file)
        val buf = ByteBuffer.allocate(44 + samples.size * 2).order(ByteOrder.LITTLE_ENDIAN)
        buf.put("RIFF".toByteArray()).putInt(36 + samples.size * 2).put("WAVE".toByteArray())
        buf.put("fmt ".toByteArray()).putInt(16).putShort(1).putShort(1).putInt(rate.roundToInt())
            .putInt(rate.roundToInt() * 2).putShort(2).putShort(16)
        buf.put("data".toByteArray()).putInt(samples.size * 2)
        for (s in samples) buf.putShort(((s * gain).coerceIn(-1f, 1f) * 32_767f).toInt().toShort())
        return buf.array()
    }

    /** A WAV file (16- or 24-bit PCM, or 32-bit float, mono) as float samples at its own rate. */
    fun read(file: File): Pair<FloatArray, Double> {
        val bytes = file.readBytes()
        val buf = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
        require(bytes.size >= 12 && String(bytes, 0, 4) == "RIFF" && String(bytes, 8, 4) == "WAVE") { "not a WAV file" }
        var pos = 12
        var format = 1
        var channels = 1
        var rate = SAMPLE_RATE
        var bits = 24
        while (pos + 8 <= bytes.size) {
            val id = String(bytes, pos, 4)
            val size = buf.getInt(pos + 4)
            val body = pos + 8
            if (id == "fmt ") {
                format = buf.getShort(body).toInt()
                channels = buf.getShort(body + 2).toInt()
                rate = buf.getInt(body + 4)
                bits = buf.getShort(body + 14).toInt()
            } else if (id == "data") {
                val length = minOf(size, bytes.size - body)
                val width = bits / 8
                val frames = length / (width * channels)
                val out = FloatArray(frames) { i ->
                    val at = body + i * width * channels
                    when {
                        format == 3 -> buf.getFloat(at)
                        bits == 16 -> buf.getShort(at) / 32_768f
                        else -> {
                            val v = (bytes[at].toInt() and 0xFF) or ((bytes[at + 1].toInt() and 0xFF) shl 8) or
                                (bytes[at + 2].toInt() shl 16)
                            v / 8_388_608f
                        }
                    }
                }
                return out to rate.toDouble()
            }
            pos = body + size + (size and 1)
        }
        return FloatArray(0) to rate.toDouble()
    }
}

/** A 24-bit mono WAV written a chunk at a time; the header's sizes are filled in on [finish]. */
class WavSink(private val file: File, private val sampleRate: Int) : MixSink {
    private val out = BufferedOutputStream(FileOutputStream(file))
    private var dataBytes = 0L

    init {
        out.write(ByteArray(HEADER))
    }

    override fun write(samples: FloatArray, count: Int) {
        SyntheticPCM.refuse(samples)
        val bytes = ByteArray(count * 3)
        for (i in 0 until count) {
            val v = (samples[i].coerceIn(-1f, 1f) * 8_388_607f).roundToInt()
            bytes[3 * i] = v.toByte()
            bytes[3 * i + 1] = (v shr 8).toByte()
            bytes[3 * i + 2] = (v shr 16).toByte()
        }
        out.write(bytes)
        dataBytes += bytes.size
    }

    override fun finish() {
        out.close()
        val header = ByteBuffer.allocate(HEADER).order(ByteOrder.LITTLE_ENDIAN)
        header.put("RIFF".toByteArray()).putInt((36 + dataBytes).toInt()).put("WAVE".toByteArray())
        header.put("fmt ".toByteArray()).putInt(16).putShort(1).putShort(1).putInt(sampleRate)
            .putInt(sampleRate * 3).putShort(3).putShort(24)
        header.put("data".toByteArray()).putInt(dataBytes.toInt())
        RandomAccessFile(file, "rw").use { it.seek(0); it.write(header.array()) }
    }

    override fun abandon() {
        runCatching { out.close() }
        file.delete()
    }

    private companion object {
        const val HEADER = 44
    }
}

/**
 * Productions on the device (§6): `filesDir/Plays/<production>/` holds
 * `script.json` (the script as cast), `production.json`, `takes/`,
 * `roomtone/`, and `mix.m4a`, the names Apple uses. Nothing is uploaded and
 * no account is needed (§8 rule 4).
 */
class ProductionStore(val root: File) : ShareStore {
    private val _productions = MutableStateFlow<List<Production>>(emptyList())
    val productions: StateFlow<List<Production>> = _productions

    fun folder(id: String) = File(root, id)
    fun takesFolder(id: String) = File(folder(id), "takes")
    fun roomToneFolder(id: String) = File(folder(id), "roomtone")
    fun mixFile(id: String) = File(folder(id), "mix.m4a")
    fun takeFile(production: Production, take: Take) = File(takesFolder(production.id), take.file)

    fun removeTakeFiles(id: String, files: Set<String>) = files.forEach { File(takesFolder(id), it).delete() }

    override fun production(id: String): Production? = _productions.value.firstOrNull { it.id == id }

    override fun all(): List<Production> = _productions.value

    private val links = java.util.concurrent.ConcurrentHashMap<String, ShareLink>()

    /** `share.json` (phase 2): the Worker's id for this production, and the consent version agreed to. */
    override fun share(id: String): ShareLink? {
        links[id]?.let { return it }
        val file = File(folder(id), "share.json")
        if (!file.isFile) return null
        val link = runCatching { json.decodeFromString(ShareLink.serializer(), file.readText()) }.getOrNull() ?: return null
        links[id] = link
        return link
    }

    override fun setShare(id: String, link: ShareLink) {
        folder(id).mkdirs()
        writeAtomically(File(folder(id), "share.json"), json.encodeToString(ShareLink.serializer(), link))
        links[id] = link
    }

    override fun unshare(id: String) {
        File(folder(id), "share.json").delete()
        links.remove(id)
    }

    override fun findShared(pid: String): Production? = _productions.value.firstOrNull { share(it.id)?.pid == pid }

    override fun readTake(id: String, file: String): ByteArray = File(takesFolder(id), file).readBytes()

    override fun importTake(id: String, file: String, bytes: ByteArray) {
        val target = File(takesFolder(id), file)
        if (target.exists()) return
        takesFolder(id).mkdirs()
        val partial = File(takesFolder(id), ".$file.partial")
        partial.writeBytes(bytes)
        if (!partial.renameTo(target)) {
            partial.delete()
            check(target.exists()) { "could not save $file" }
        }
    }

    /** Productions this store made: the studio may still be open on one, so only leaving it removes them. */
    private val madeHere = java.util.concurrent.ConcurrentHashMap.newKeySet<String>()
    private val holds = java.util.concurrent.ConcurrentHashMap<String, Int>()
    private val pendingTakes = java.util.concurrent.ConcurrentHashMap<String, Int>()

    init {
        load()
    }

    /** Reads every production, removing the empty, unshared ones an earlier visit left (PLAYS-DESIGN §2.3 rule 3a). */
    fun load() {
        val read = (root.listFiles() ?: emptyArray()).sortedBy { it.name }.mapNotNull { dir ->
            val record = File(dir, "production.json")
            if (!record.isFile) null else runCatching { json.decodeFromString(Production.serializer(), record.readText()) }.getOrNull()
        }.filter { !it.tooNew }.map { it.migrated() }
        val gone = Production.abandoned(read) { it in madeHere || holds.containsKey(it) || pendingTakes.containsKey(it) || share(it) != null }.toSet()
        gone.forEach { folder(it).deleteRecursively() }
        _productions.value = read.filter { it.id !in gone }.sortedByDescending { it.created }
        // No migration (§2.13 rule 1): a record an older app left with a part held and every line in is done once read.
        for (production in _productions.value) if (settled(production) != production) runCatching { save(production) }
    }

    /**
     * §2.13 rule 2: a production is settled whenever it is written or read. A shared one only moves forward here (my held
     * part whose lines are all on this device reads recorded); the Worker's record governs the rest.
     */
    override fun settled(production: Production): Production {
        if (production.parts.values.none { it.status == PartState.Status.Recording || it.status == PartState.Status.Done }) return production
        val script = wholeScript(production) ?: return production
        return Relay.settle(production, script, forwardOnly = share(production.id) != null)
    }

    /** A recording session saved or chose a take in a shared production: the sender starts on it (§2.13 rule 6). */
    @Volatile var onSharedTakes: ((String) -> Unit)? = null

    fun takesChanged(id: String) { if (share(id) != null) onSharedTakes?.invoke(id) }

    override fun create(script: PlayScript): Production = create(script, null, null)

    override fun create(script: PlayScript, range: ProductionRange?, heading: String?): Production {
        val production = Production.create(script, range = range, heading = heading)
        madeHere += production.id
        takesFolder(production.id).mkdirs()
        roomToneFolder(production.id).mkdirs()
        writeAtomically(File(folder(production.id), "script.json"), json.encodeToString(PlayScript.serializer(), script.wholeScript))
        save(production)
        return production
    }

    /** The whole script as cast, read back from the production's own folder, so a later catalog revision never changes a play halfway through. */
    fun wholeScript(production: Production): PlayScript? {
        val file = File(folder(production.id), "script.json")
        if (!file.isFile) return null
        return runCatching { json.decodeFromString(PlayScript.serializer(), file.readText()) }.getOrNull()
    }

    /** The script this production records: the one as cast, cut to the production's range. */
    fun script(production: Production): PlayScript? = wholeScript(production)?.let(production::scoped)

    /** The lines of [scriptID] with a take in any of its productions (PLAYS-DESIGN §13 item 4): chosen or not, they may not move. */
    fun takenLines(scriptID: String): Set<String> = productionsOf(scriptID).flatMap { p -> p.takes.map { it.lineID } }.toSet()

    fun productionsOf(scriptID: String): List<Production> = _productions.value.filter { it.scriptID == scriptID }

    /**
     * A changed own script reaches its productions here (PLAYS-DESIGN §13 item 5): each takes its lines and revision, keeps
     * its takes, and gains or loses parts with them. A shared one keeps its own text. Answers the productions changed.
     */
    fun adopt(script: PlayScript): List<String> = productionsOf(script.id).filter { share(it.id) == null }.map { found ->
        val p = production(found.id) ?: found
        val was = wholeScript(p)?.lines?.map { it.id }.orEmpty()
        val moved = was != script.lines.map { it.id }
        writeAtomically(File(folder(p.id), "script.json"), json.encodeToString(PlayScript.serializer(), script))
        save(
            p.copy(
                parts = script.castParts.associate { it.id to p.state(it.id) }, title = script.title, scriptRevision = script.revision,
                listenedThrough = p.listenedThrough && !moved, mixedFrom = if (moved) null else p.mixedFrom,
            ),
        )
        p.id
    }

    override fun save(production: Production) {
        @Suppress("NAME_SHADOWING") val production = settled(production)
        folder(production.id).mkdirs()
        writeAtomically(File(folder(production.id), "production.json"), encodeRecord(production))
        val list = _productions.value
        _productions.value = if (list.any { it.id == production.id }) {
            list.map { if (it.id == production.id) production else it }
        } else {
            listOf(production) + list
        }
    }

    /** Deleting a production deletes its folder: takes, room tone, mix, record. */
    fun delete(id: String) {
        folder(id).deleteRecursively()
        links.remove(id)
        _productions.value = _productions.value.filter { it.id != id }
    }

    /** A screen showing the production (its cast sheet, the studio) holds it, so it is never removed out from under that screen. */
    fun hold(id: String) { holds.merge(id, 1, Int::plus) }

    fun release(id: String) { holds.computeIfPresent(id) { _, n -> (n - 1).takeIf { it > 0 } } }

    /** A take being written for [id]: the production is never removed until [block] has finished (Decision 079). */
    fun <T> takeWrite(id: String, block: () -> T): T {
        pendingTakes.merge(id, 1, Int::plus)
        try {
            return block()
        } finally {
            pendingTakes.computeIfPresent(id) { _, n -> (n - 1).takeIf { it > 0 } }
        }
    }

    fun hasPendingTake(id: String): Boolean = pendingTakes.containsKey(id)

    /** Leaving the studio: waits for this production's take writes to settle, then drops it if it is still empty. */
    suspend fun dropWhenSettled(id: String) {
        while (hasPendingTake(id)) kotlinx.coroutines.delay(10)
        dropIfEmpty(id)
    }

    /** Leaving the studio with no take removes a local, unshared production no screen holds (PLAYS-DESIGN §2.3 rule 3a). */
    fun dropIfEmpty(id: String) {
        if (holds.containsKey(id) || pendingTakes.containsKey(id)) return
        val production = production(id) ?: return
        if (Production.abandoned(listOf(production), { share(it) != null }).isNotEmpty()) delete(id)
    }

    /** Delete unused takes: every unchosen take (or, with [lines], those lines') and its file goes; returns how many. */
    fun discardUnusedTakes(id: String, lines: Set<String>? = null): Int {
        val production = production(id) ?: return 0
        val (kept, gone) = production.discardUnused(lines)
        gone.forEach { removeTakeFiles(id, it.files) }
        save(kept)
        return gone.size
    }

    /** One unchosen take and its file (the person's act); false when the take is the line's chosen one or unknown. */
    fun deleteTake(id: String, takeID: String): Boolean {
        val production = production(id) ?: return false
        val (kept, gone) = production.deleteTake(takeID)
        if (gone.isEmpty()) return false
        gone.forEach { removeTakeFiles(id, it.files) }
        save(kept)
        return true
    }

    /** Discard the run (Run through's review): its takes and their files go, each line back to its prior take. */
    fun discardRun(id: String, run: List<RunNote>) {
        val production = production(id) ?: return
        val (kept, gone) = production.discardRun(run)
        gone.forEach { removeTakeFiles(id, it.files) }
        save(kept)
    }

    /** Writes a take file that never existed before (takes are never overwritten). */
    fun writeTake(capture: MicrophoneCapture, production: Production, lineID: String): String {
        val name = "$lineID-${shortId()}.${TakeAudio.FILE_EXTENSION}"
        val file = File(takesFolder(production.id), name)
        check(!file.exists()) { "a take is never overwritten" }
        takesFolder(production.id).mkdirs()
        TakeAudio.write(capture, file)
        return name
    }

    fun writeRoomTone(capture: MicrophoneCapture, production: Production): String {
        val name = "roomtone-${shortId()}.${TakeAudio.FILE_EXTENSION}"
        roomToneFolder(production.id).mkdirs()
        TakeAudio.write(capture, File(roomToneFolder(production.id), name))
        return name
    }

    /**
     * Renders `mix.m4a` from the chosen takes when every speaking line has one
     * (PLAYS-DESIGN §2.7), and records which takes it was made from. A partial
     * play throws [MixTimeline.Incomplete] and writes nothing. [sink] is handed
     * a partial file beside the mix; it replaces the mix only once finished.
     */
    fun renderMix(
        id: String,
        resolveSound: ((SoundSource, SoundCue) -> MixTimeline.SoundInfo?)? = null,
        loadSound: ((MixTimeline.SoundPlacement) -> FloatArray?)? = null,
        withoutMissing: Boolean = false,
        sink: (File) -> MixSink,
    ): File {
        val production = production(id) ?: error("no production $id")
        val script = script(production) ?: error("no script for $id")
        val mix = mixFile(id)
        if (production.mixedFrom == production.chosenFingerprint && mix.isFile) return mix
        val timeline = MixTimeline.build(script, production, resolveSound = resolveSound, withoutMissing = withoutMissing)
        val partial = File(folder(id), ".mix-${shortId()}.m4a")
        val out = sink(partial)
        try {
            MixRenderer.render(timeline, takesFolder(id), out, loadSound)
            out.finish()
        } catch (e: Throwable) {
            out.abandon()
            throw e
        }
        mix.delete()
        check(partial.renameTo(mix)) { "the mix could not be saved" }
        if (timeline.left.isEmpty()) production(id)?.let { save(it.copy(mixedFrom = production.chosenFingerprint)) }
        return mix
    }

    /** Someone listened from the top to the end: the play is finished (§2.7). */
    fun markListenedThrough(id: String, fingerprint: String) {
        val p = production(id) ?: return
        if (p.chosenFingerprint != fingerprint) return
        save(p.copy(listenedThrough = true))
    }

    private fun shortId() = UUID.randomUUID().toString().take(8).uppercase()

    private fun writeAtomically(file: File, text: String) {
        val partial = File(file.parentFile, ".${file.name}.partial")
        partial.writeText(text)
        if (!partial.renameTo(file)) {
            file.delete()
            check(partial.renameTo(file)) { "could not save ${file.name}" }
        }
    }

    companion object {
        val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }
        private val OPTIONAL = setOf("sound", "range", "format")

        /** `production.json` as written: a record with no sound block has no `sound` key, as before the block existed. */
        fun encodeRecord(production: Production): String {
            val element = json.encodeToJsonElement(Production.serializer(), production).jsonObject
            return JsonObject(element.filterNot { it.key in OPTIONAL && it.value is JsonNull }).toString()
        }
    }
}
