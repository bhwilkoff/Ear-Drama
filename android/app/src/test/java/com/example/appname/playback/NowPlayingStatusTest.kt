package com.example.appname.playback

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * H4: Now Playing's one status line, by precedence: Loading, the failure with Try again, On the air, Listening with N, the
 * sleep timer. A live broadcast offers no seek and the line agrees.
 * Mutations this must catch (run in the cloud only; none was run locally, 2026-12-19):
 *   the failure ahead of Loading: `loading outranks a failure` fails.
 *   Listening with N ahead of On the air: `on the air outranks the room` fails.
 *   seekable ignoring onAir: `a live broadcast is not seekable` fails.
 */
class NowPlayingStatusTest {
    private fun line(
        loading: Boolean = false,
        problem: String? = null,
        onAir: Boolean = false,
        station: String? = null,
        others: Int = 0,
        sleep: String? = null,
    ) = NowPlayingStatus.line(loading, problem, onAir, station, others, sleep)

    @Test fun `nothing to say is no line`() = assertNull(line())

    @Test fun `loading outranks a failure`() {
        assertEquals("Loading", line(loading = true, problem = "No connection.", onAir = true, others = 2, sleep = "Sleep in 5:00")!!.text)
    }

    @Test fun `a failure carries Try again and outranks the rest`() {
        val l = line(problem = "No connection.", onAir = true, others = 2, sleep = "Sleep in 5:00")!!
        assertEquals("No connection.", l.text)
        assertTrue(l.retry)
        assertFalse(line(loading = true)!!.retry)
    }

    @Test fun `on the air outranks the room`() {
        assertEquals("On the air · Mystery", line(onAir = true, station = "Mystery", others = 3, sleep = "Sleep in 5:00")!!.text)
        assertEquals("On the air", line(onAir = true)!!.text)
    }

    @Test fun `the room outranks the sleep timer`() {
        assertEquals("Listening with 2", line(others = 2, sleep = "Sleep in 5:00")!!.text)
    }

    @Test fun `the sleep timer is the last word`() {
        assertEquals("Sleep in 12:30", line(sleep = "Sleep in 12:30")!!.text)
    }

    @Test fun `sleep text names minutes or the end of the episode, and is absent when off`() {
        assertNull(NowPlayingStatus.sleepText(false, false, "1:00"))
        assertEquals("Sleep at the end of this episode", NowPlayingStatus.sleepText(true, true, null))
        assertEquals("Sleep in 4:00", NowPlayingStatus.sleepText(true, false, "4:00"))
        assertNull(NowPlayingStatus.sleepText(true, false, null))
    }

    @Test fun `a live broadcast is not seekable, nor is a guest`() {
        assertTrue(NowPlayingStatus.seekable(guest = false, onAir = false))
        assertFalse(NowPlayingStatus.seekable(guest = false, onAir = true))
        assertFalse(NowPlayingStatus.seekable(guest = true, onAir = false))
    }
}
