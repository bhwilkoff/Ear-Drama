package com.example.appname.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * H4 (walk WK-10): Home offers the half-heard episode first. The card is the most recently heard episode that is started,
 * not finished, not at its end and in the catalog; with none, no card. The snapshot keeps Home's shelves on disk.
 * Mutations this must catch (run in the cloud only; none was run locally, 2026-12-19):
 *   pick taking a finished episode: `a finished episode is not offered` fails.
 *   pick taking the oldest instead of the newest: `the most recent comes first` fails.
 *   pick taking an unstarted row: `an unstarted episode is not offered` fails.
 */
class HomeResumeTest {
    private fun ep(id: String) = EpisodeRow(id, "s", "Suspense", "1943-06-17", null, null, id, null)
    private fun p(id: String, pos: Long, dur: Long = 1_800_000, done: Boolean = false) = Progress(id, pos, dur, done)
    private val all = listOf("a", "b", "c").associateWith(::ep)

    @Test fun `nothing in progress is no card`() = assertNull(HomeResume.pick(emptyList(), all))

    @Test fun `the most recent comes first`() {
        assertEquals("a", HomeResume.pick(listOf(p("a", 60_000), p("b", 60_000)), all)!!.episode.id)
    }

    @Test fun `a finished episode is not offered`() {
        assertEquals("b", HomeResume.pick(listOf(p("a", 60_000, done = true), p("b", 60_000)), all)!!.episode.id)
    }

    @Test fun `an unstarted episode is not offered`() {
        assertNull(HomeResume.pick(listOf(p("a", 0)), all))
    }

    @Test fun `one at its end is not offered, and one missing from the catalog is skipped`() {
        assertEquals("c", HomeResume.pick(listOf(p("a", 1_800_000), p("gone", 60_000), p("c", 60_000)), all)!!.episode.id)
    }

    @Test fun `the card says the time left`() {
        assertEquals("29 min left", HomeResume.pick(listOf(p("a", 60_000)), all)!!.left)
        assertNull(HomeResume.pick(listOf(p("a", 60_000, dur = 0)), all)!!.left)
    }

    @Test fun `the snapshot round-trips shelves and the hero height, and a bad one reads as none`() {
        val shelves = HomeShelves(
            listOf(HomeShelf("popular", "Most downloaded", listOf("e1", "e2"))),
            listOf(HomeShelf("under15", "Under 15 min", listOf("e3"))),
        )
        val back = HomeSnapshot.decode(HomeSnapshot.of(shelves, 312).encode())
        assertNotNull(back)
        assertEquals(shelves, back!!.shelves)
        assertEquals(312, back.heroDp)
        assertNull(HomeSnapshot.decode("not json"))
        assertNull(HomeSnapshot.decode(null))
    }

    @Test fun `a list the card pushed down is taken back to the top, one the person scrolled is left alone`() {
        org.junit.Assert.assertTrue(HomeResume.revealAfterArrival(1, 0))
        org.junit.Assert.assertFalse(HomeResume.revealAfterArrival(0, 0))
        org.junit.Assert.assertFalse(HomeResume.revealAfterArrival(1, 240))
        org.junit.Assert.assertFalse(HomeResume.revealAfterArrival(3, 0))
    }
}
