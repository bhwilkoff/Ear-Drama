package com.example.appname.data

import java.io.File
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** Home's Resume row over the cases every stack runs (catalog/tests/golden/home_started.json, Decision 105). */
@RunWith(RobolectricTestRunner::class) // for the real org.json
@Config(sdk = [35])
class HomeStartedTest {
    private fun golden(): JSONObject {
        var dir = File(System.getProperty("user.dir")!!).absoluteFile
        while (!File(dir, "catalog/tests/golden/home_started.json").exists()) dir = dir.parentFile
        return JSONObject(File(dir, "catalog/tests/golden/home_started.json").readText())
    }

    // EXPECTS: docs/WEB-DESIGN.md "It never wraps, scrolls, or grows."
    // MEASURES (design): a person sees one Resume card on a phone and two on a wide screen or TV, from two shows
    // IF RED (2): hold the merge; old listening comes back above the shelves
    // SEEN RED: android/app/src/main/java/com/example/appname/data/HomeResume.kt: `>= 700) 2 else 1` -> `>= 700) 3 else 1`
    @Test fun `the golden cases`() {
        val cases = golden().getJSONArray("cases")
        assertTrue(cases.length() > 8)
        for (i in 0 until cases.length()) {
            val c = cases.getJSONObject(i)
            val started = c.getJSONArray("started").let { a -> (0 until a.length()).map { a.getJSONObject(it) } }
            val episodes = started.associate { s ->
                s.getString("id") to EpisodeRow(s.getString("id"), s.getString("show"), s.getString("show"), null, null, null, null, s.getDouble("length"))
            }
            val progress = started.map { Progress(it.getString("id"), it.getLong("position") * 1000, it.getLong("length") * 1000, it.getBoolean("finished")) }
            val got = HomeResume.row(progress, episodes, c.getInt("width"), c.getBoolean("tv")).map { it.episode.id }
            val want = c.getJSONArray("cards").let { a -> (0 until a.length()).map { a.getString(it) } }
            assertEquals(c.getString("name"), want, got)
        }
    }
}
