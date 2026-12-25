package com.example.appname.ui

import java.io.File
import org.junit.Assert.assertTrue
import org.junit.Test

class SoundBoardWordsTest {
    // MEASURES (copy): a search that finds no sound offers the same verb as web and Apple, Record it
    // EXPECTS: docs/ANDROID-DESIGN.md "**Record it**, as on every platform"
    // IF RED (3): put the verb back; a person would read two names for one action
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/screens/SoundBoard.kt: `Text("Record it")` -> `Text("Perform it")`
    @Test fun `a search with no sound offers Record it`() {
        val source = File("src/main/java/com/example/appname/ui/screens/SoundBoard.kt").readText()
        val noMatch = source.substringAfter("item(key = \"none\")").substringBefore("} else {")
        assertTrue(noMatch, "Text(\"Record it\")" in noMatch && "Perform it" !in noMatch)
    }
}
