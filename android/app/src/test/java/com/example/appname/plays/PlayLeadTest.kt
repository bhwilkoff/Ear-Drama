package com.example.appname.plays

import org.junit.Assert.assertEquals
import org.junit.Test

class PlayLeadTest {
    private val a = PartID.role("A")
    private val b = PartID.role("B")

    @Test fun `casting leads with Take part on the suggested part`() = assertEquals(PlayLead.Take(a), PlayLead.of(false, emptyList(), a))

    @Test fun `a part held with a line missing leads with Record on the first such part`() =
        assertEquals(PlayLead.Record(a), PlayLead.of(false, listOf(a, b), b))

    @Test fun `a held part that is complete while others are open leads with Take part`() = assertEquals(PlayLead.Take(b), PlayLead.of(false, emptyList(), b))

    @Test fun `nothing open leads with Listen through`() = assertEquals(PlayLead.Listen, PlayLead.of(false, emptyList(), null))

    @Test fun `a recorded play leads with Play whatever else is true`() = assertEquals(PlayLead.Play, PlayLead.of(true, listOf(a), b))
}
