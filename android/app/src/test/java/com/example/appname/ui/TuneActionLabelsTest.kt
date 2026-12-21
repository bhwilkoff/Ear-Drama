package com.example.appname.ui

import org.junit.Assert.assertEquals
import org.junit.Test

/** G25: the tuning knob offers TalkBack's actions menu a step a person can name. */
class TuneActionLabelsTest {
    @Test fun `a dial of stations steps by station and a recording by the minute`() {
        assertEquals("Next station" to "Previous station", tuneActionLabels("stations"))
        assertEquals("Forward a minute" to "Back a minute", tuneActionLabels("episode"))
    }
}
