package com.example.appname.ui

import androidx.compose.ui.unit.dp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** F33: a year bar a few dp wide is chosen by the strip, and a decade cell is never under the touch floor. */
class YearStripTest {
    private val have = listOf(1932, 1938, 1945)

    @Test fun `a touch picks the year under it, or the nearest that has broadcasts`() {
        // 1930 to 1949 is 20 slots over 200 px: 10 px each.
        assertEquals(1938, yearAt(85f, 200f, 1930, 1949, have))
        assertEquals(1932, yearAt(25f, 200f, 1930, 1949, have))
        assertEquals(1945, yearAt(199f, 200f, 1930, 1949, have))
        assertEquals(1932, yearAt(-20f, 200f, 1930, 1949, have))
    }

    @Test fun `a strip with no years or no width picks nothing`() {
        assertNull(yearAt(10f, 200f, 1930, 1949, emptyList()))
        assertNull(yearAt(10f, 0f, 1930, 1949, have))
    }

    @Test fun `decade cells fill the width but never go under 48 dp`() {
        assertEquals(60.dp, fieldCellWidth(240.dp, 4))
        assertEquals(48.dp, fieldCellWidth(215.dp, 7))
    }
}
