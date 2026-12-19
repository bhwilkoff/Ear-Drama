package com.example.appname.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** F18: an episode row says heard, or how much is left. */
class RowStatusTest {
    private fun p(position: Long, duration: Long, finished: Boolean = false) = Progress("a|1", position, duration, finished)

    @Test fun `a finished episode is played and has nothing left`() {
        assertTrue(RowStatus.played(p(0, 1_800_000, finished = true)))
        assertNull(RowStatus.left(p(0, 1_800_000, finished = true)))
    }

    @Test fun `a started episode says the minutes left, rounded up`() {
        assertEquals("12 min left", RowStatus.left(p(1_080_000, 1_800_000)))
        assertEquals("1 min left", RowStatus.left(p(1_790_000, 1_800_000)))
        assertFalse(RowStatus.played(p(1_080_000, 1_800_000)))
    }

    @Test fun `an unstarted episode or an unknown length says nothing`() {
        assertNull(RowStatus.left(null))
        assertNull(RowStatus.left(p(0, 1_800_000)))
        assertNull(RowStatus.left(p(60_000, 0)))
        assertFalse(RowStatus.played(null))
    }
}
