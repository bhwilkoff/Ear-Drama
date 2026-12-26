package com.example.appname.data

import androidx.sqlite.driver.bundled.BundledSQLiteDriver
import androidx.sqlite.execSQL
import java.io.File
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/**
 * The night a broadcast aired (bible B12), held to `catalog/tests/golden/broadcast_facts.json` with the web
 * (js/api.test.js) and Apple (BroadcastFactsTests), and read from a catalog with and without the columns.
 */
class BroadcastFactsTest {
    @get:Rule val tmp = TemporaryFolder()

    private fun golden(): JsonObject {
        var dir: File? = File("").absoluteFile
        while (dir != null) {
            val f = File(dir, "catalog/tests/golden/broadcast_facts.json")
            if (f.exists()) return Json.parseToJsonElement(f.readText()).jsonObject
            dir = dir.parentFile
        }
        error("catalog/tests/golden/broadcast_facts.json not found")
    }

    private fun JsonObject.text(key: String): String? = this[key]?.jsonPrimitive?.contentOrNull

    // MEASURES (feature): a listener sees the date, the hour in ET, the network, and who paid, the same on every platform
    // IF RED (2): fix before merging; an episode page would state the night wrongly
    // SEEN RED: android/app/src/main/java/com/example/appname/data/GrammarRules.kt: `"AM" else "PM"} ET"` -> `"AM" else "PM"}"`
    @Test fun `facts line, history rows and kinds match the golden`() {
        val g = golden()
        g["facts"]!!.jsonArray.map { it.jsonObject }.forEach { c ->
            val got = episodeFacts(
                c.text("network"), c.text("sponsor"), c.text("season"), c.text("title"), c["num"]!!.jsonPrimitive.intOrNull,
                c.text("date"), c.text("length"), c.text("airTime"), c["sustaining"]!!.jsonPrimitive.booleanOrNull == true,
            )
            assertEquals(c.text("name"), c["want"]!!.jsonArray.map { it.jsonPrimitive.content }, got)
        }
        g["history"]!!.jsonArray.map { it.jsonObject }.forEach { c ->
            assertEquals(c.text("name"), c.text("want"), runLine(Json.decodeFromString(BroadcastRun.serializer(), c["run"].toString())))
        }
        g["kinds"]!!.jsonArray.map { it.jsonObject }.forEach { c -> assertEquals(c.text("want"), kindLine(c.text("kind"))) }
    }

    // MEASURES (feature): pressing a run in a show's history opens that run's broadcasts and no others
    // IF RED (2): fix before merging; the count beside a row would not be the list it opens
    // SEEN RED: android/app/src/main/java/com/example/appname/data/GrammarRules.kt: `if (run.unaired?.contains(id) == true) return false` -> ``
    // SEEN RED: android/app/src/main/java/com/example/appname/data/GrammarRules.kt: `RUN_DAYS[day.dayOfWeek.value - 1] in run.days` -> `day.year > 0`
    @Test fun `a history run holds the episodes of its own days`() {
        golden()["runEpisodes"]!!.jsonArray.map { it.jsonObject }.forEach { c ->
            val dated = c["episodes"]!!.jsonArray.map { it.jsonObject }
            val got = c["runs"]!!.jsonArray.map { r ->
                val run = Json.decodeFromString(BroadcastRun.serializer(), r.toString())
                dated.filter { inRun(run, it.text("id")!!, it.text("date")) }.map { it.text("id") }
            }
            val want = c["want"]!!.jsonArray.map { w -> w.jsonArray.map { it.jsonPrimitive.content } }
            assertEquals(c.text("name"), want, got)
        }
    }

    private fun open(columns: Boolean): CatalogDatabase {
        val file = CatalogFixture.build(tmp.root)
        if (columns) {
            val c = BundledSQLiteDriver().open(file.path)
            try {
                for (col in listOf("air_time TEXT", "sustaining INTEGER", "recording_kind TEXT")) c.execSQL("ALTER TABLE episodes ADD COLUMN $col")
                c.execSQL("ALTER TABLE series ADD COLUMN runs TEXT")
                c.execSQL("UPDATE episodes SET air_time = '21:30', sustaining = 1, recording_kind = 'audition' WHERE id = 'sus|1942-06-17'")
                c.execSQL(
                    "UPDATE series SET runs = '[{\"start\":\"1942-06-17\",\"end\":\"1942-09-30\",\"days\":[\"W\"]," +
                        "\"time\":\"21:30\",\"network\":\"CBS\",\"sustaining\":true}]' WHERE key = 'suspense'",
                )
            } finally {
                c.close()
            }
        }
        return CatalogDatabase.open(file.path) ?: error("fixture did not open")
    }

    // MEASURES (feature): an episode from a current catalog shows its hour, and its series shows its broadcast history
    // IF RED (2): fix before merging; the hour and history would be missing or wrong
    // SEEN RED: android/app/src/main/java/com/example/appname/data/GrammarRules.kt: `"AM" else "PM"} ET"` -> `"AM" else "PM"}"`
    @Test fun `a catalog with the columns says the hour and the runs`() = runBlocking {
        val db = open(columns = true)
        val detail = db.episodeDetail("sus|1942-06-17")!!
        assertEquals("21:30", detail.airTime)
        assertEquals(true, detail.sustaining)
        assertEquals("audition", detail.recordingKind)
        assertEquals(
            listOf("1942 \u00B7 CBS \u00B7 Wednesdays, 9:30 PM ET \u00B7 Sustaining"),
            db.seriesPage("suspense")!!.runs.map(::runLine),
        )
    }

    // MEASURES (feature): an app with an older catalog still opens an episode and a series
    // IF RED (3): stop the release; episode pages would not open
    // SEEN RED: android/app/src/main/java/com/example/appname/data/CatalogDatabase.kt: `if (hasBroadcast) "e.air_time` -> `if (true) "e.air_time`
    @Test fun `an older catalog without the columns still opens`() = runBlocking {
        val db = open(columns = false)
        val detail = db.episodeDetail("sus|1942-06-17")!!
        assertNull(detail.airTime)
        assertNull(detail.recordingKind)
        assertEquals(false, detail.sustaining)
        assertEquals(emptyList<BroadcastRun>(), db.seriesPage("suspense")!!.runs)
    }
}
