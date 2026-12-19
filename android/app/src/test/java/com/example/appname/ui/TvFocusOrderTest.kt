package com.example.appname.ui

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Test

/** The ring observes the focus target beneath it, so `tvFocusMark()` after `clickable` on one chain never draws (December 2026 audit, F7). */
class TvFocusOrderTest {
    private fun markedAfterClickable(source: String): List<String> =
        source.lines().filter { Regex("""[cC]lickable\(.*\.tvFocusMark\(\)""").containsMatchIn(it) }

    @Test fun `no chain puts the focus ring after the click`() {
        val sources = File("src/main/java").walkTopDown().filter { it.extension == "kt" }.toList()
        val found = sources.associate { it.name to markedAfterClickable(it.readText()) }.filterValues { it.isNotEmpty() }
        assertEquals(emptyMap<String, List<String>>(), found)
        // The control: the old order is caught.
        assertEquals(1, markedAfterClickable("modifier.clickable(onClick = go).padding(8.dp).tvFocusMark(),").size)
    }
}
