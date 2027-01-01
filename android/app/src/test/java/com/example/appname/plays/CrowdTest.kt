package com.example.appname.plays

import java.io.File
import kotlin.math.pow
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** A crowd is several voices (PLAYS-DESIGN §2.9 rule 11a), mirrors of js/plays.test.js. */
class CrowdTest {
    private val golden by lazy {
        val dir = generateSequence(File("").absoluteFile) { it.parentFile }.first { File(it, "catalog/tests/golden/group_parts.json").exists() }
        Json.parseToJsonElement(File(dir, "catalog/tests/golden/group_parts.json").readText()).jsonObject
    }

    private fun list(key: String) = golden.getValue(key).jsonArray.map { it.jsonPrimitive.content }

    // MEASURES (feature): Add a voice is offered on a part that is several people and on no single person's
    // IF RED (2): hold the merge; a crowd could not be layered, or one person's part could
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/PlayScript.kt: `if (head in FIRST) return true` -> `if (head.startsWith("all")) return true`
    @Test fun theGroupPartGolden() {
        assertEquals(list("first"), Crowd.FIRST)
        assertEquals(list("whole"), Crowd.WHOLE)
        assertEquals(list("last"), Crowd.LAST)
        for (c in golden.getValue("cases").jsonArray.map { it.jsonObject }) {
            val name = c.getValue("name").jsonPrimitive.content
            assertEquals(name, c.getValue("group").jsonPrimitive.boolean, Crowd.groupPart(name))
        }
    }

    // MEASURES (feature): voices summed for a crowd never pass the peak ceiling
    // IF RED (3): stop the release; a recording would be clipped
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/RecordingSession.kt: `out[i] *= ceiling / peak` -> `out[i] *= 1f`
    @Test fun summedVoicesStayUnderTheCeiling() {
        val loud = FloatArray(100) { 0.8f }
        val peak = sumVoices(listOf(loud, loud, loud)).maxOf { kotlin.math.abs(it) }
        assertTrue(peak <= 10.0.pow(MixTimeline.PEAK_CEILING / 20).toFloat() + 1e-6f)
        assertTrue(peak > 0.85f)
    }
}
