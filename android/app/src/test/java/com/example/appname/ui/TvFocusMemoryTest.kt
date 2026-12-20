package com.example.appname.ui

import com.example.appname.data.SeriesRow
import com.example.appname.ui.screens.seriesHeadItems
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** Back lands on the item the viewer left (ANDROID-DESIGN §9.2c; December 2026 audit, F6). */
class TvFocusMemoryTest {
    @Test fun `a row left is claimed again, a row no longer listed falls to the first`() {
        val ids = listOf("a", "b", "c")
        assertEquals("c", TvFocusMemory.claim("c", ids))
        assertEquals("control: a first visit starts at the first row", "a", TvFocusMemory.claim(null, ids))
        assertEquals("a row that is gone falls to the first", "a", TvFocusMemory.claim("z", ids))
        assertNull(TvFocusMemory.claim(null, emptyList()))
    }

    @Test fun `a screen that left every back stack is forgotten`() {
        TvFocusMemory.note("Series(key=lux)", "e3")
        TvFocusMemory.note("Series(key=gone)", "e9")
        TvFocusMemory.keepOnly(setOf("Series(key=lux)"))
        assertEquals("e3", TvFocusMemory.item("Series(key=lux)"))
        assertNull(TvFocusMemory.item("Series(key=gone)"))
        TvFocusMemory.keepOnly(emptySet())
    }

    @Test fun `the items above a series' episodes are counted`() {
        val bare = SeriesRow("k", "K", null, null, null, 9)
        assertEquals(1, seriesHeadItems(bare, seasons = false))
        assertEquals("the season chips are one more", 2, seriesHeadItems(bare, seasons = true))
        assertEquals("About is one more", 2, seriesHeadItems(bare.copy(aboutText = "A show."), seasons = false))
    }
}
