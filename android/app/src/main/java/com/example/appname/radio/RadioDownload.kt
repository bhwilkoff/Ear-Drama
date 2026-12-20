package com.example.appname.radio

import com.example.appname.data.DownloadRequest
import com.example.appname.data.EpisodeDetail
import com.example.appname.data.RadioHold
import java.time.Instant

/**
 * The radio as an optional download (H10, docs/audit/2026-12/H10-NOTES.md part a): the real episodes of an evening
 * or a station that are on or ahead of the clock, only the ones with documented rights, as ordinary Downloads rows.
 */
object RadioDownload {
    /** The evening's clean slots that have not ended, each once, in broadcast order. */
    fun requests(
        slots: List<RadioSlot>,
        now: Instant,
        details: Map<String, EpisodeDetail>,
        title: (EpisodeDetail) -> String,
    ): List<DownloadRequest> = slots
        .filter { it.utcEnd > now }
        .mapNotNull { slot -> slot.playableEpisode?.let { details[it.id] } }
        .mapNotNull { DownloadRequest.from(it, title(it)) }
        .distinctBy { it.episodeId }

    /** The instant the saved files may go: the evening's last end, then the grace. */
    fun holdUntilMs(slots: List<RadioSlot>): Long =
        slots.maxOfOrNull { it.utcEnd }?.let { RadioHold.until(it.toEpochMilli()) } ?: 0L

    /** "N episodes, about X. Wi-Fi only." The size is a fact only when the catalog could size the run. */
    fun ask(count: Int, bytesText: String?, wifiOnly: Boolean): String {
        val episodes = if (count == 1) "1 episode" else "$count episodes"
        val size = bytesText?.let { ", about $it" }.orEmpty()
        return "$episodes$size." + if (wifiOnly) " Wi-Fi only." else ""
    }
}
