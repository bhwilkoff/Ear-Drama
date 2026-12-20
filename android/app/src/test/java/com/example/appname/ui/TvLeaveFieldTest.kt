package com.example.appname.ui

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TvLeaveFieldTest {
    /** A09 (Google TV Search, 2026-12-19): Back put the keyboard away and nothing took focus off the field. */
    @Test fun aKeyboardPutAwayMovesFocusOn() {
        assertTrue(tvImeClosed(was = true, now = false))
    }

    @Test fun aKeyboardThatOpensOrStaysDoesNot() {
        assertFalse(tvImeClosed(was = false, now = true))
        assertFalse(tvImeClosed(was = true, now = true))
        assertFalse(tvImeClosed(was = false, now = false))
    }
}
