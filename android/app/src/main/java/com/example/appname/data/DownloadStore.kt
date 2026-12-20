package com.example.appname.data

import java.io.File
import java.security.MessageDigest
import java.util.UUID
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** One downloaded (or downloading) episode, persisted in the downloads directory's index. */
@Serializable
data class DownloadRecord(
    val episodeId: String,
    val title: String,
    val seriesName: String,
    /**
     * The series' key, stored when the download is made from the episode's own series field and
     * forwarded like a follow (contract 3.5); never read back out of [episodeId]. Empty only in a
     * record written before it was stored: [seriesKey] then falls back to [legacySeriesKeyOf].
     */
    val storedSeriesKey: String = "",
    /** The recording the file came from (the catalog's rank 0 when it began). */
    val remoteUrl: String,
    val fileName: String,
    val state: State,
    val receivedBytes: Long = 0,
    val expectedBytes: Long = 0,
    val addedAtMs: Long,
    /**
     * Names the transfer. A late callback from a transfer cancelled before this
     * record was re-created carries a different token and is ignored.
     */
    val token: String,
    val failure: Failure? = null,
    /**
     * Set when the file was saved for a radio evening: the instant it may be removed (the evening's end and
     * a grace). Zero for a download the person made on their own, which the radio never removes (H10).
     */
    val radioUntilMs: Long = 0,
) {
    @Serializable
    enum class State { Queued, Downloading, Downloaded, Failed }

    /** Why a [State.Failed] download failed, so its row can say so. */
    @Serializable
    enum class Failure { Network, Space, Unavailable }

    val isActive: Boolean get() = state == State.Queued || state == State.Downloading

    val seriesKey: String get() = storedSeriesKey.ifEmpty { legacySeriesKeyOf(episodeId) }

    companion object {
        /** Only for a record with no stored key. */
        fun legacySeriesKeyOf(episodeId: String): String = episodeId.substringBefore('|')
    }
    val fraction: Float?
        get() = if (expectedBytes > 0) (receivedBytes.toFloat() / expectedBytes).coerceAtMost(1f) else null
}

/**
 * Android downloads only an episode with documented rights (Decision 071, amended 2026-12-01
 * after a Guideline 5.2.3 rejection), as Apple does: "clean" saves, "unclaimed" streams only.
 * Downloads made earlier stay listed.
 */
object DownloadRights {
    fun allows(rights: String): Boolean = rights == "clean"
}

val EpisodeDetail.isDownloadable: Boolean get() = DownloadRights.allows(rights)

/** One episode's default recording, ready to download. */
data class DownloadRequest(
    val episodeId: String,
    val title: String,
    val seriesName: String,
    val seriesKey: String,
    val url: String,
    /** Bitrate times length, when the catalog knows both. */
    val estimatedBytes: Long? = null,
) {
    companion object {
        fun from(detail: EpisodeDetail, title: String): DownloadRequest? {
            if (!detail.isDownloadable) return null
            val recording = detail.recordings.firstOrNull() ?: return null
            val seconds = recording.lengthSeconds ?: detail.episode.lengthSeconds
            val kbps = recording.kbps
            val estimate = if (kbps != null && kbps > 0 && seconds != null && seconds > 0) {
                Math.round(kbps * 125.0 * seconds)
            } else {
                null
            }
            return DownloadRequest(detail.episode.id, title, detail.episode.seriesName, detail.episode.seriesKey, recording.url, estimate)
        }
    }
}

/**
 * What a bulk download would start: everything asked for that is not already
 * downloaded or on its way (a failed one starts over), and about how much space
 * it takes (Decision 071).
 */
class DownloadPlan(candidates: List<DownloadRequest>, records: Map<String, DownloadRecord>) {
    val requests: List<DownloadRequest> = candidates.distinctBy { it.episodeId }.filter { request ->
        val r = records[request.episodeId]
        r == null || r.state == DownloadRecord.State.Failed
    }
    /** The sum of the estimates the catalog could make; null when it could make none. */
    val estimatedBytes: Long? = requests.mapNotNull { it.estimatedBytes }.takeIf { it.isNotEmpty() }?.sum()
    val count: Int get() = requests.size

    /** False only when the catalog could size the run and the room left is smaller. */
    fun fits(freeBytes: Long): Boolean = estimatedBytes?.let { it <= freeBytes } ?: true
}

/** The radio's hold on a downloaded slot (H10): ends 12 hours after the evening does; a download of the person's own has none. */
object RadioHold {
    const val GRACE_MS = 12L * 3600 * 1000

    fun until(eveningEndMs: Long): Long = eveningEndMs + GRACE_MS

    /** Zero (the person's own) wins over any hold; two holds keep the later. */
    fun merge(current: Long, asked: Long): Long = if (current == 0L || asked == 0L) 0L else maxOf(current, asked)

    fun expired(records: Collection<DownloadRecord>, nowMs: Long): List<String> =
        records.filter { it.radioUntilMs in 1..nowMs }.map { it.episodeId }
}

/** What the player opens: the finished file when there is one, else the network copy. */
data class PlaybackSource(val location: String, val isLocal: Boolean)

/** What moves the bytes. Production is WorkManager; the tests drive the store's callbacks themselves. */
interface DownloadTransport {
    fun begin(token: String, url: String, wifiOnly: Boolean)
    fun cancel(token: String)
    fun cancelAll()
    /** The transfers the system is still carrying, by token. */
    suspend fun liveTokens(): Set<String>
}

/**
 * Downloads an episode's default recording so it plays with no network: the
 * Android port of the Apple apps' DownloadStore, same states and same verbs.
 * The files live in filesDir/downloads, app-private (no media scanner, no
 * FileProvider, no share intent: the app must never export an MP3, research 04
 * §11) and excluded from backup and device transfer by the backup rules.
 *
 * Every create path has its inverse: [download] / [cancel], a finished file /
 * [remove], everything / [removeAll], and [reconnect] sweeps what a dead
 * process left behind. Calls arrive from the UI and from the worker's thread,
 * so every mutation holds one lock.
 */
open class DownloadStore(
    val directory: File,
    private val transport: DownloadTransport,
    private val settings: DownloadSettings = MemoryDownloadSettings(),
    private val clock: () -> Long = System::currentTimeMillis,
) {
    companion object {
        const val INDEX_NAME = "index.json"
        const val PARTIAL_EXTENSION = "partial"
        private const val PUBLISH_EVERY_MS = 250L
        private val json = Json { ignoreUnknownKeys = true }

        /**
         * Episode ids carry `|` and come from an open upload system: never a path
         * component as they are. Same digest as the Apple store.
         */
        fun fileStem(episodeId: String): String =
            MessageDigest.getInstance("SHA-256").digest(episodeId.toByteArray())
                .take(16).joinToString("") { "%02x".format(it) }
    }

    private val lock = Any()
    private val lastPublish = mutableMapOf<String, Long>()
    private val _records = MutableStateFlow<Map<String, DownloadRecord>>(emptyMap())
    val records: StateFlow<Map<String, DownloadRecord>> = _records
    private val _wifiOnly = MutableStateFlow(settings.wifiOnly)
    private val _paused = MutableStateFlow(settings.paused)
    private val _runStart = MutableStateFlow(settings.runStartMs)

    /** Cellular is used only when the listener turns this off. */
    val wifiOnly: StateFlow<Boolean> = _wifiOnly
    val paused: StateFlow<Boolean> = _paused
    val runStartMs: StateFlow<Long> = _runStart

    init {
        directory.mkdirs()
        _records.value = loadIndex()
    }

    // --- Reads

    fun record(episodeId: String): DownloadRecord? = _records.value[episodeId]

    /** Newest first: what the Library lists. */
    val sortedRecords: List<DownloadRecord>
        get() = _records.value.values.sortedByDescending { it.addedAtMs }

    /** The Downloads place: by series name, each series in the order it was asked for. */
    val seriesGroups: List<Pair<String, List<DownloadRecord>>>
        get() = _records.value.values.groupBy { it.seriesKey }.values
            .map { rows -> rows.sortedWith(compareBy({ it.addedAtMs }, { it.episodeId })) }
            .sortedBy { it.first().seriesName.lowercase() }
            .map { it.first().seriesKey to it }

    /** True when any of this series is downloaded or on its way. */
    fun hasDownloads(seriesKey: String): Boolean = _records.value.values.any { it.seriesKey == seriesKey }

    /** The episodes among [ids] that still need a download (none, or a failed one). */
    fun missing(ids: List<String>): List<String> {
        val records = _records.value
        return ids.filter { records[it]?.state?.let { s -> s == DownloadRecord.State.Failed } ?: true }
    }

    /** Bytes the finished downloads hold on this device. */
    val totalBytes: Long
        get() = _records.value.values.filter { it.state == DownloadRecord.State.Downloaded }.sumOf { it.receivedBytes }

    /** The local file to play instead of [recording], when this episode's download of it is finished and on disk. */
    fun localFile(episodeId: String, recording: String): File? {
        val r = _records.value[episodeId] ?: return null
        if (r.state != DownloadRecord.State.Downloaded || r.remoteUrl != recording) return null
        return file(r.fileName).takeIf { it.isFile }
    }

    fun playbackSource(episodeId: String, url: String): PlaybackSource =
        localFile(episodeId, url)?.let { PlaybackSource(it.path, true) } ?: PlaybackSource(url, false)

    /** The file a running transfer writes; the worker deletes it however the transfer ends. */
    fun transferFile(token: String): File = file("$token.$PARTIAL_EXTENSION")

    fun isActive(token: String): Boolean = byToken(token)?.isActive == true

    // --- Commands

    /** Downloads the episode's default recording. A queued, running, or finished one is left alone; a failed one starts over. */
    fun download(detail: EpisodeDetail, title: String) {
        if (!detail.isDownloadable) return
        val recording = detail.recordings.firstOrNull() ?: return
        download(detail.episode.id, title, detail.episode.seriesName, detail.episode.seriesKey, recording.url)
    }

    fun download(
        episodeId: String,
        title: String,
        seriesName: String,
        seriesKey: String,
        url: String,
        addedAtMs: Long = clock(),
        radioUntilMs: Long = 0,
    ) = synchronized(lock) {
        val existing = _records.value[episodeId]
        if (existing != null && existing.state != DownloadRecord.State.Failed) {
            val held = RadioHold.merge(existing.radioUntilMs, radioUntilMs)
            if (held != existing.radioUntilMs) {
                put(existing.copy(radioUntilMs = held))
                saveIndex()
            }
            return@synchronized
        }
        existing?.let { deleteFiles(it) }
        if (_records.value.values.none { it.isActive }) {
            _runStart.value = addedAtMs
            settings.runStartMs = addedAtMs
        }
        if (_paused.value) resume()
        val ext = url.substringAfterLast('/').substringAfterLast('.', "").lowercase()
            .takeIf { it.isNotEmpty() && it.length <= 5 && it.all(Char::isLetterOrDigit) } ?: "mp3"
        val record = DownloadRecord(
            episodeId = episodeId, title = title, seriesName = seriesName, storedSeriesKey = seriesKey, remoteUrl = url,
            fileName = "${fileStem(episodeId)}.$ext", state = DownloadRecord.State.Queued,
            addedAtMs = addedAtMs, token = UUID.randomUUID().toString(), radioUntilMs = radioUntilMs,
        )
        put(record)
        saveIndex()
        transport.begin(record.token, url, _wifiOnly.value)
    }

    /** Starts a failed download over from its own record. */
    fun retry(episodeId: String) {
        val r = record(episodeId)?.takeIf { it.state == DownloadRecord.State.Failed } ?: return
        download(r.episodeId, r.title, r.seriesName, r.seriesKey, r.remoteUrl, radioUntilMs = r.radioUntilMs)
    }

    /** Starts every failed download over. */
    fun retryAll() {
        _records.value.values.filter { it.state == DownloadRecord.State.Failed }.sortedBy { it.addedAtMs }
            .forEach { retry(it.episodeId) }
    }

    /** Starts every request of a plan, in order; each is added a millisecond after the last so the place keeps that order. */
    fun download(plan: DownloadPlan) {
        val start = clock()
        plan.requests.forEachIndexed { i, r -> download(r.episodeId, r.title, r.seriesName, r.seriesKey, r.url, addedAtMs = start + i) }
    }

    /** A radio evening's clean slots (H10): ordinary rows, each held only until [untilMs] unless the person also downloads it. */
    fun downloadRadio(plan: DownloadPlan, untilMs: Long) {
        val start = clock()
        plan.requests.forEachIndexed { i, r ->
            download(r.episodeId, r.title, r.seriesName, r.seriesKey, r.url, addedAtMs = start + i, radioUntilMs = untilMs)
        }
    }

    /** Removes the files saved only for a radio evening that is over; a download the person made is never touched. */
    fun expireRadio(nowMs: Long = clock()) {
        RadioHold.expired(_records.value.values, nowMs).forEach(::remove)
    }

    /** Holds every queued or running transfer where it is; the partial files stay for [resume]. */
    fun pause() = synchronized(lock) {
        if (_paused.value) return@synchronized
        setPaused(true)
        _records.value.values.filter { it.isActive }.forEach { transport.cancel(it.token) }
    }

    /** Carries on from the partial files. */
    fun resume() = synchronized(lock) {
        if (!_paused.value) return@synchronized
        setPaused(false)
        _records.value.values.filter { it.isActive }.forEach { transport.begin(it.token, it.remoteUrl, _wifiOnly.value) }
    }

    /** Wi-Fi only on or off, for what is waiting now and for what comes next. */
    fun setWifiOnly(value: Boolean) = synchronized(lock) {
        if (_wifiOnly.value == value) return@synchronized
        _wifiOnly.value = value
        settings.wifiOnly = value
        if (!_paused.value) {
            _records.value.values.filter { it.isActive }.forEach { transport.begin(it.token, it.remoteUrl, value) }
        }
    }

    /** Stops everything queued or running and forgets it; finished downloads stay. */
    fun cancelRun() {
        _records.value.values.filter { it.isActive }.map { it.episodeId }.forEach(::remove)
    }

    private fun setPaused(value: Boolean) {
        _paused.value = value
        settings.paused = value
    }

    /** Every download of one series, gone: transfers, files, records. */
    fun removeSeries(seriesKey: String) {
        _records.value.values.filter { it.seriesKey == seriesKey }.map { it.episodeId }.forEach(::remove)
    }

    /** Stops a queued or running download and forgets it. */
    fun cancel(episodeId: String) {
        if (record(episodeId)?.isActive == true) remove(episodeId)
    }

    /** Removes a download in any state: the transfer, the file, the record. */
    fun remove(episodeId: String) = synchronized(lock) {
        val r = _records.value[episodeId] ?: return@synchronized
        _records.value = _records.value - episodeId
        if (r.isActive) transport.cancel(r.token)
        deleteFiles(r)
        lastPublish.remove(r.token)
        saveIndex()
    }

    /**
     * Contract §3.5: a download kept under an id the catalog moved is re-keyed to the id it
     * now is; its file keeps its name. When the new id already has its own download, the
     * moved one is a second copy and goes. A tombstoned id's download stays: the file plays.
     */
    fun forward(forwarding: IdForwarding) = synchronized(lock) {
        var changed = false
        for (old in _records.value.keys.sorted()) {
            val new = forwarding.resolve(old)
            val r = _records.value[old] ?: continue
            if (new == old) continue
            if (_records.value.containsKey(new)) {
                remove(old)
            } else {
                _records.value = _records.value - old + (new to r.copy(episodeId = new))
                changed = true
            }
        }
        for ((id, r) in _records.value.entries.sortedBy { it.key }) {
            val key = forwarding.resolveSeries(r.seriesKey)
            if (key == r.seriesKey) continue
            _records.value = _records.value + (id to r.copy(storedSeriesKey = key))
            changed = true
        }
        if (changed) saveIndex()
    }

    /** Every download, gone. The files go first and unconditionally: they are what the listener asked to reclaim. */
    fun removeAll() = synchronized(lock) {
        transport.cancelAll()
        directory.listFiles()?.forEach { it.deleteRecursively() }
        _records.value = emptyMap()
        lastPublish.clear()
        saveIndex()
    }

    // --- Relaunch

    /**
     * Rebuilds the truth after a process death: a record whose transfer the
     * system no longer carries failed (the listener can try again), a finished
     * record whose file is gone is dropped, and a file no record claims is
     * deleted, because it is the one kind of leak nobody can find and clear.
     * A record created while the system was being asked is left alone.
     */
    suspend fun reconnect(): Unit = withContext(Dispatchers.IO) {
        val asked = synchronized(lock) { _records.value.values.map { it.token }.toSet() }
        val live = transport.liveTokens()
        synchronized(lock) {
            val claimed = mutableSetOf(INDEX_NAME)
            val next = _records.value.toMutableMap()
            for ((id, r) in _records.value) {
                when (r.state) {
                    DownloadRecord.State.Downloaded ->
                        if (file(r.fileName).isFile) claimed += r.fileName else next.remove(id)
                    DownloadRecord.State.Queued, DownloadRecord.State.Downloading ->
                        if (r.token in asked && r.token !in live && !_paused.value) {
                            next[id] = r.copy(state = DownloadRecord.State.Failed)
                        } else {
                            claimed += transferFile(r.token).name
                        }
                    DownloadRecord.State.Failed -> Unit
                }
            }
            _records.value = next
            val tokens = next.values.filter { it.isActive }.map { it.token }.toSet()
            for (token in live) if (token !in tokens) transport.cancel(token)
            directory.listFiles()?.forEach { if (it.name !in claimed) it.deleteRecursively() }
            saveIndex()
        }
    }

    // --- Transport callbacks

    fun transferProgressed(token: String, received: Long, expected: Long) = synchronized(lock) {
        val r = byToken(token)?.takeIf { it.isActive } ?: return@synchronized
        val now = clock()
        // Callbacks arrive per chunk; the screens redraw at most 4 times a second.
        val last = lastPublish[token]
        if (r.state == DownloadRecord.State.Downloading && last != null && now - last < PUBLISH_EVERY_MS) return@synchronized
        lastPublish[token] = now
        val firstBytes = r.state == DownloadRecord.State.Queued
        put(
            r.copy(
                state = DownloadRecord.State.Downloading,
                receivedBytes = received,
                expectedBytes = if (expected > 0) expected else r.expectedBytes,
            ),
        )
        if (firstBytes) saveIndex()
    }

    /**
     * The transfer's file lands as a partial and takes its real name only once
     * it is known good; a failure deletes the partial, so a half file can never
     * reach the player or the disk total.
     */
    fun transferFinished(token: String, location: File, httpStatus: Int?) = synchronized(lock) {
        val r = byToken(token)?.takeIf { it.isActive } ?: return@synchronized
        lastPublish.remove(token)
        val final = file(r.fileName)
        val partial = File(directory, "${r.fileName}.$PARTIAL_EXTENSION")
        partial.delete()
        val saved = try {
            if (!location.renameTo(partial)) error("could not move the transfer")
            val size = partial.length()
            if ((httpStatus ?: 200) !in 200..299 || size <= 0) error("status $httpStatus, $size bytes")
            final.delete()
            if (!partial.renameTo(final)) error("could not name the file")
            r.copy(state = DownloadRecord.State.Downloaded, receivedBytes = size, expectedBytes = size)
        } catch (e: IllegalStateException) {
            println("[DownloadStore] ${r.episodeId} did not save: ${e.message}")
            deleteFiles(r)
            r.copy(
                state = DownloadRecord.State.Failed,
                failure = if (httpStatus in 400..499) DownloadRecord.Failure.Unavailable else DownloadRecord.Failure.Network,
            )
        }
        put(saved)
        saveIndex()
    }

    /** A transfer ended with an error. A deliberate cancel already removed its record, so this only marks a live download failed. */
    fun transferFailed(
        token: String,
        message: String?,
        failure: DownloadRecord.Failure = DownloadRecord.Failure.Network,
    ) = synchronized(lock) {
        val r = byToken(token)?.takeIf { it.isActive } ?: return@synchronized
        println("[DownloadStore] ${r.episodeId} failed: ${message ?: "unknown"}")
        lastPublish.remove(token)
        deleteFiles(r)
        put(r.copy(state = DownloadRecord.State.Failed, failure = failure))
        saveIndex()
    }

    // --- Files

    fun file(name: String): File = File(directory, name)

    /** Deletes everything a record can leave on disk: the file, its partial, and the transfer's own file. */
    protected open fun deleteFiles(record: DownloadRecord) {
        file(record.fileName).delete()
        file("${record.fileName}.$PARTIAL_EXTENSION").delete()
        transferFile(record.token).delete()
    }

    private fun byToken(token: String): DownloadRecord? = _records.value.values.firstOrNull { it.token == token }

    private fun put(record: DownloadRecord) {
        _records.value = _records.value + (record.episodeId to record)
    }

    private fun saveIndex() {
        try {
            val tmp = file("$INDEX_NAME.tmp")
            tmp.writeText(json.encodeToString(_records.value))
            if (!tmp.renameTo(file(INDEX_NAME))) tmp.delete()
        } catch (e: Exception) {
            println("[DownloadStore] index not saved: ${e.message}")
        }
    }

    private fun loadIndex(): Map<String, DownloadRecord> = try {
        file(INDEX_NAME).takeIf { it.isFile }?.readText()?.let { json.decodeFromString<Map<String, DownloadRecord>>(it) }
            ?: emptyMap()
    } catch (_: Exception) {
        emptyMap()
    }
}
