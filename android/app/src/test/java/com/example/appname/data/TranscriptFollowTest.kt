package com.example.appname.data

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.int
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.long
import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

/** The words follow the voice (WEB-DESIGN §4.5a), held to the golden the web and Apple run. */
class TranscriptFollowTest {
    private val golden = Json.parseToJsonElement(File("../../catalog/tests/golden/transcript_follow.json").readText()).jsonObject
    private fun cases(name: String): List<JsonObject> = golden.getValue(name).jsonArray.map { it.jsonObject }
    private fun JsonObject.text(key: String) = getValue(key).jsonPrimitive.content
    private fun JsonObject.number(key: String) = getValue(key).jsonPrimitive.int

    // MEASURES (feature): the line lit while an episode plays is the line being said; a gap keeps it and a seek back moves it
    // IF RED (2): hold the merge; the transcript would light the wrong words
    // SEEN RED: android/app/src/main/java/com/example/appname/data/TranscriptFollow.kt: `if (starts[i] > ms) break` -> `if (starts[i] >= ms) break`
    @Test fun theLineLitIsTheLineBeingSaid() {
        val starts = golden.getValue("starts_ms").jsonArray.map { it.jsonPrimitive.long }
        for (c in cases("line")) {
            assertEquals(c.text("why"), c.getValue("line").jsonPrimitive.intOrNull, TranscriptFollow.line(starts, c.getValue("ms").jsonPrimitive.long))
        }
    }

    // MEASURES (feature): on another copy of the broadcast the text stays still
    // IF RED (2): hold the merge; words would be lit against a recording they were never read from
    // SEEN RED: android/app/src/main/java/com/example/appname/data/TranscriptFollow.kt: `return read == stem(playing, null)` -> `return read.isNotEmpty()`
    @Test fun onlyTheCopyTheWordsWereReadFromIsFollowed() {
        for (c in cases("copy")) {
            assertEquals(c.text("why"), c.getValue("follow").jsonPrimitive.boolean, TranscriptFollow.sameCopy(c.text("transcript"), c.text("playing")))
        }
    }

    // MEASURES (feature): a TV shows the line said and the one after it, and its reader lights the paragraph holding it
    // IF RED (2): hold the merge; captions would show the wrong two lines
    // SEEN RED: android/app/src/main/java/com/example/appname/data/TranscriptFollow.kt: `listOf(line, line + 1)` -> `listOf(line - 1, line)`
    @Test fun aTvShowsTwoLinesAndFollowsByParagraph() {
        for (c in cases("caption")) {
            assertEquals(
                c.getValue("show").jsonArray.map { it.jsonPrimitive.int },
                TranscriptFollow.caption(c.getValue("line").jsonPrimitive.intOrNull, c.number("count")),
            )
        }
        for (c in cases("paragraph")) assertEquals(c.number("paragraph"), TranscriptFollow.paragraphOf(c.number("line")))
    }
}
