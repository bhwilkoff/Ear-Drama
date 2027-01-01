package com.example.appname.plays

import java.io.File
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** catalog/tests/golden/mic_acts.json, the file js/reader.test.js and ScriptReadingTests.swift run. */
class MicActTest {
    // EXPECTS: docs/PLAYS-DESIGN.md "A distance or radio cue"
    // MEASURES (design): a distance or radio cue is marked as one, only those, with the act the studio says
    // IF RED (2): hold the merge; a stray word would read as a performance cue, or the studio would ask for the wrong act
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/ScriptReading.kt: `if (piece !is LinePart.Mic && piece !is LinePart.Direction) return null` -> `if (piece !is LinePart.Mic) return null`
    @Test fun `distance and radio cues match the golden cases every stack runs`() {
        val cases = Json.parseToJsonElement(File("../../catalog/tests/golden/mic_acts.json").readText()).jsonObject.getValue("cases").jsonArray
        assertTrue(cases.size > 30)
        for (c in cases) {
            val o = c.jsonObject
            val (key, value) = o.getValue("piece").jsonObject.entries.first()
            val text = value.jsonPrimitive.content
            val piece = when (key) {
                "mic" -> LinePart.Mic(text)
                "say" -> LinePart.Say(text)
                "sound" -> LinePart.Sound(text)
                else -> LinePart.Direction(text)
            }
            val expect = o.getValue("expect")
            val got = ScriptReading.micAct(piece)
            if (expect is JsonNull) assertNull("$piece", got)
            else assertEquals("$piece", ScriptReading.MicAct((expect as JsonObject).getValue("act").let { if (it is JsonNull) null else it.jsonPrimitive.content }), got)
        }
        val line = ScriptLine("L0001", ScriptLine.Kind.Speech, "A",
            listOf(LinePart.Direction("laughing"), LinePart.Mic("FILTER"), LinePart.Direction("off"), LinePart.Mic("fading")))
        assertEquals("the first act in the line", "Step back.", ScriptReading.lineAct(line))
        assertEquals(setOf(1, 2, 3), ScriptReading.micPieces(line))
        assertNull("a stage direction of its own is not one", ScriptReading.lineAct(ScriptLine("L0002", ScriptLine.Kind.Direction, source = "off")))
    }
}
