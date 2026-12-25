package com.example.appname.ui

import com.example.appname.data.EpisodeRow
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ComponentsTest {
    // MEASURES (function): what a person shares names the episode and says when it aired, or that no date is known
    // IF RED (2): hold the merge; a shared link would arrive with empty brackets or lose the episode's name
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/Components.kt: `?: "undated"` -> `?: ""`
    @Test fun `the share title names the episode and its date`() {
        val row = EpisodeRow("sus|1", "suspense", "Suspense", "1943-05-25", "1942-43", null, "Sorry, Wrong Number", 1800.0)
        for (shared in listOf(episodeShareTitle(row), episodeShareTitle(row.copy(airDate = null)))) {
            assertTrue(shared, shared.startsWith(row.title!!))
            assertFalse(shared, "()" in shared)
        }
        assertTrue("1943" in episodeShareTitle(row))
    }

    @Test fun `with no catalog and no network the line is the neutral offline one`() {
        assertEquals("You are offline.", catalogProblem(Loadable.NoCatalog, online = false))
        assertEquals("No catalog on this device yet.", catalogProblem(Loadable.NoCatalog, online = true))
        assertEquals("The catalog could not be read.", catalogProblem(Loadable.Failed, online = false))
        assertNull(catalogProblem(Loadable.Ready(1), online = false))
    }
}
