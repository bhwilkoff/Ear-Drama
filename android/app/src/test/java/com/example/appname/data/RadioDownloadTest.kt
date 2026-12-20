package com.example.appname.data

import com.example.appname.radio.RadioDownload
import com.example.appname.radio.RadioSlot
import java.io.File
import java.nio.file.Files
import java.time.Instant
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** H10: the radio's optional download (clean slots, as ordinary rows, held until the evening's end plus 12 hours) and the kept Home's age. */
class RadioDownloadTest {
    private class FakeTransport : DownloadTransport {
        override fun begin(token: String, url: String, wifiOnly: Boolean) {}
        override fun cancel(token: String) {}
        override fun cancelAll() {}
        override suspend fun liveTokens() = emptySet<String>()
    }

    private val dir: File = Files.createTempDirectory("radio-downloads").toFile()
    private var now = 1_000L

    @After fun cleanUp() { dir.deleteRecursively() }

    private fun store() = DownloadStore(dir, FakeTransport()) { now }

    private val t0 = Instant.parse("2026-12-20T20:00:00Z")

    private fun slot(id: String?, startMin: Long, gap: Boolean = false, withheld: Boolean = false) = RadioSlot(
        etStart = "", etEnd = "", lengthMin = 30,
        utcStart = t0.plusSeconds(startMin * 60), utcEnd = t0.plusSeconds((startMin + 30) * 60),
        episode = id?.let { RadioSlot.Episode(it, "Show", "T", 1800.0) }, gap = gap, withheld = withheld,
    )

    private fun detail(id: String, rights: String = "clean") = EpisodeDetail(
        episode = EpisodeRow(id, id.substringBefore('|'), "Show", "1943-05-25", "1942-43", null, "T", 1800.0),
        rights = rights, rightsBasis = null, network = null, noRecommend = null, credits = emptyList(),
        recordings = listOf(Recording(0, "x", "https://archive.org/download/x/$id.mp3", "VBR MP3", 128, 1800.0, null, false)),
        detailJson = null,
    )

    @Test fun `only clean slots that have not ended are asked for, each once, in order`() {
        val slots = listOf(
            slot("a|1", 0), slot("b|1", 30), slot("c|1", 60), slot("d|1", 90, withheld = true), slot(null, 120, gap = true), slot("a|1", 150),
        )
        val details = mapOf("a|1" to detail("a|1"), "b|1" to detail("b|1", rights = "unclaimed"), "c|1" to detail("c|1"), "d|1" to detail("d|1"))
        val now = t0.plusSeconds(45 * 60)
        val ids = RadioDownload.requests(slots, now, details) { it.episode.id }.map { it.episodeId }
        // a|1 (slot 0) ended and its later airing counts; b is unclaimed; d is withheld; the gap has no episode.
        assertEquals(listOf("c|1", "a|1"), ids)
    }

    @Test fun `the hold ends twelve hours after the evening, and nothing without slots`() {
        val slots = listOf(slot("a|1", 0), slot("b|1", 30))
        assertEquals(t0.plusSeconds(60 * 60).toEpochMilli() + 12 * 3_600_000L, RadioDownload.holdUntilMs(slots))
        assertEquals(0L, RadioDownload.holdUntilMs(emptyList()))
    }

    @Test fun `the ask counts episodes, says about for a size, and Wi-Fi only when it is on`() {
        assertEquals("2 episodes, about 40 MB. Wi-Fi only.", RadioDownload.ask(2, "40 MB", true))
        assertEquals("1 episode.", RadioDownload.ask(1, null, false))
    }

    @Test fun `a radio file goes when its hold is over, a person's own never does`() {
        val s = store()
        s.downloadRadio(DownloadPlan(listOf(req("r1"), req("r2")), emptyMap()), untilMs = 5_000)
        s.download("own", "own", "Own", "own", "https://archive.org/download/x/own.mp3")
        // The person also downloads r2 on its own: the hold is lifted.
        s.download("r2", "r2", "R2", "r2", "https://archive.org/download/x/r2.mp3")
        assertEquals(5_000L, s.record("r1")!!.radioUntilMs)
        assertEquals(0L, s.record("r2")!!.radioUntilMs)
        s.expireRadio(4_999)
        assertNotNull(s.record("r1"))
        s.expireRadio(5_000)
        assertNull(s.record("r1"))
        assertNotNull(s.record("r2"))
        assertNotNull(s.record("own"))
        assertTrue(s.records.value.values.none { it.radioUntilMs > 0 })
    }

    @Test fun `a person's own download is not given a hold by the radio, and two holds keep the later`() {
        val s = store()
        s.download("own", "own", "Own", "own", "https://archive.org/download/x/own.mp3")
        s.downloadRadio(DownloadPlan(listOf(req("own")), emptyMap()), untilMs = 9_000)
        assertEquals(0L, s.record("own")!!.radioUntilMs)
        assertEquals(9_000L, RadioHold.merge(3_000, 9_000))
        assertEquals(0L, RadioHold.merge(0, 9_000))
        assertEquals(0L, RadioHold.merge(9_000, 0))
        assertFalse(RadioHold.expired(listOf(), 1).isNotEmpty())
    }

    @Test fun `a kept Home is used for three days, never from nothing, never from the future`() {
        val day = 24 * 3_600_000L
        assertTrue(HomeFreshness.usable(10 * day, 12 * day))
        assertTrue(HomeFreshness.usable(10 * day, 13 * day))
        assertFalse(HomeFreshness.usable(10 * day, 13 * day + 1))
        assertFalse(HomeFreshness.usable(0, 12 * day))
        assertFalse(HomeFreshness.usable(10 * day, 8 * day))
        val snap = HomeSnapshot.of(HomeShelves(emptyList(), emptyList()), 200, nowMs = 10 * day)
        assertEquals(10 * day, HomeSnapshot.decode(snap.encode())!!.savedAtMs)
    }

    private fun req(id: String) = DownloadRequest(id, id, id.uppercase(), id, "https://archive.org/download/x/$id.mp3", 1_000)
}
