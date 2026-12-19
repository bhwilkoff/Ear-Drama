package com.example.appname.data

import android.content.Context
import androidx.core.content.edit

/** What the run, the Wi-Fi rule and the pause remember between launches. */
interface DownloadSettings {
    var wifiOnly: Boolean
    var paused: Boolean
    var runStartMs: Long
}

class MemoryDownloadSettings : DownloadSettings {
    override var wifiOnly = true
    override var paused = false
    override var runStartMs = 0L
}

class PrefsDownloadSettings(context: Context) : DownloadSettings {
    private val prefs = context.getSharedPreferences("ed.downloads", Context.MODE_PRIVATE)
    override var wifiOnly: Boolean
        get() = prefs.getBoolean("wifiOnly", true)
        set(v) = prefs.edit { putBoolean("wifiOnly", v) }
    override var paused: Boolean
        get() = prefs.getBoolean("paused", false)
        set(v) = prefs.edit { putBoolean("paused", v) }
    override var runStartMs: Long
        get() = prefs.getLong("runStartMs", 0L)
        set(v) = prefs.edit { putLong("runStartMs", v) }
}

/**
 * The queue read as one run: every download asked for since the last time nothing was on its way,
 * plus anything still active or failed. A finished run (all downloaded) is no run.
 */
data class DownloadRunState(
    val total: Int,
    val done: Int,
    val failed: Int,
    val active: Int,
    val receivedBytes: Long,
    /** Null until every unfinished member has said how big it is. */
    val totalBytes: Long?,
    val paused: Boolean,
) {
    /** Bytes when every size is known, else finished episodes over all. */
    val fraction: Float
        get() = if (totalBytes != null && totalBytes > 0) (receivedBytes.toFloat() / totalBytes).coerceIn(0f, 1f)
        else if (total > 0) done.toFloat() / total else 0f

    companion object {
        fun of(records: Collection<DownloadRecord>, runStartMs: Long, paused: Boolean): DownloadRunState? {
            val members = records.filter { it.state != DownloadRecord.State.Downloaded || it.addedAtMs >= runStartMs }
            val active = members.count { it.isActive }
            val failed = members.count { it.state == DownloadRecord.State.Failed }
            if (active == 0 && failed == 0) return null
            val unfinished = members.filter { it.state != DownloadRecord.State.Downloaded }
            val sized = unfinished.all { it.expectedBytes > 0 }
            return DownloadRunState(
                total = members.size,
                done = members.count { it.state == DownloadRecord.State.Downloaded },
                failed = failed,
                active = active,
                receivedBytes = members.sumOf { it.receivedBytes },
                totalBytes = if (sized) members.sumOf { maxOf(it.expectedBytes, it.receivedBytes) } else null,
                paused = paused && active > 0,
            )
        }
    }
}

/** What the storage bar draws: Ear Drama's downloads, everything else used, the rest free; each a share of the device. */
data class StorageShares(val ours: Float, val other: Float) {
    companion object {
        fun of(oursBytes: Long, freeBytes: Long, totalBytes: Long): StorageShares {
            if (totalBytes <= 0) return StorageShares(0f, 0f)
            val ours = (oursBytes.toFloat() / totalBytes).coerceIn(0f, 1f)
            val used = ((totalBytes - freeBytes).toFloat() / totalBytes).coerceIn(0f, 1f)
            return StorageShares(ours, (used - ours).coerceAtLeast(0f))
        }
    }
}

/** The run's one line: finished over asked for, then what holds it up. */
fun runHeadline(run: DownloadRunState): String = when {
    run.paused -> "Paused · ${run.done} of ${run.total}"
    run.failed > 0 -> "${run.done} of ${run.total} · ${run.failed} failed"
    else -> "${run.done} of ${run.total}"
}
