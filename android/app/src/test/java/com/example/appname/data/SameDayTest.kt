package com.example.appname.data

import androidx.sqlite.driver.bundled.BundledSQLiteDriver
import androidx.sqlite.execSQL
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

/**
 * That night on the air (bible B20, contract §3.3b), held to `catalog/tests/golden/that_night.json`
 * with the web (js/api.test.js) and Apple (ThatNightTests).
 */
class SameDayTest {
    @get:Rule val tmp = TemporaryFolder()

    private fun golden(): JsonObject {
        var dir: File? = File("").absoluteFile
        while (dir != null) {
            val f = File(dir, "catalog/tests/golden/that_night.json")
            if (f.exists()) return Json.parseToJsonElement(f.readText()).jsonObject
            dir = dir.parentFile
        }
        error("catalog/tests/golden/that_night.json not found")
    }

    private fun JsonElement.text(key: String): String? = jsonObject[key]?.jsonPrimitive?.contentOrNull
    private fun JsonElement.number(key: String): Int = jsonObject[key]!!.jsonPrimitive.int

    private fun open(g: JsonObject): CatalogDatabase {
        val date = g.text("date")!!
        val alone = g["alone"]!!
        val episodes = g["episodes"]!!.jsonArray
        val rows = episodes.map {
            CatalogFixture.Ep(it.text("id")!!, it.text("series")!!, date, null, it.text("title")!!, network = it.text("network"))
        } + CatalogFixture.Ep(alone.text("id")!!, alone.text("series")!!, alone.text("date"), null, "Alone")
        val file = CatalogFixture.build(tmp.root, episodes = rows)
        val c = BundledSQLiteDriver().open(file.path)
        try {
            c.execSQL("ALTER TABLE episodes ADD COLUMN air_time TEXT")
            c.execSQL("ALTER TABLE episodes ADD COLUMN sustaining INTEGER")
            c.execSQL("ALTER TABLE episodes ADD COLUMN recording_kind TEXT")
            episodes.forEach { e ->
                c.execSQL("INSERT INTO series (key, name, episodes) VALUES ('${e.text("series")}', '${e.text("name")}', 1)")
                e.text("airTime")?.let { c.execSQL("UPDATE episodes SET air_time = '$it' WHERE id = '${e.text("id")}'") }
            }
        } finally {
            c.close()
        }
        return CatalogDatabase.open(file.path) ?: error("fixture did not open")
    }

    // MEASURES (feature): an episode's night reads in the order it aired, with this episode in its place
    // IF RED (2): fix before merging; the schedule would be out of order or name the wrong night
    // SEEN RED: android/app/src/main/java/com/example/appname/data/CatalogDatabase.kt: `$hour IS NULL, $hour, ` -> ``
    @Test fun `the night reads by hour, then network, then name`() = runBlocking {
        val g = golden()
        val db = open(g)
        try {
            val date = g.text("date")!!
            val self = g.text("self")!!
            val night = db.sameDay(date, self)
            assertEquals(g["order"]!!.jsonArray.map { it.jsonPrimitive.content }, night.map { it.id })
            assertEquals("an hour only where the data has one", g["hours"]!!.jsonArray.map { it.jsonPrimitive.contentOrNull }, night.map { hourET(it.airTime) })
            assertEquals(1, night.count { it.id == self })
            assertTrue("control: a night of one is drawn nowhere", db.sameDay(g["alone"]!!.text("date"), g["alone"]!!.text("id")!!).isEmpty())
            assertTrue("control: not on the date", db.sameDay(date, "x").isEmpty())
            assertTrue("control: undated has no day", db.sameDay(null, self).isEmpty())
            assertTrue("control: a month is not a day", db.sameDay("1948-11", self).isEmpty())
            assertNull("an episode row carries no network it lacks", db.episodes(listOf("e-anth")).single().network)
        } finally {
            db.close()
        }
    }

    // MEASURES (feature): on a long night the first view still holds this episode
    // IF RED (2): fix before merging; the marked row would be hidden behind All of that night
    // SEEN RED: android/app/src/main/java/com/example/appname/data/GrammarRules.kt: `at - cap + 1` -> `0`
    @Test fun `the first view holds this episode`() {
        golden()["windows"]!!.jsonArray.forEach { w ->
            val got = nightWindow(w.number("count"), w.number("self"))
            assertEquals(w.number("from"), got.first)
            assertTrue(w.number("self") in got)
        }
    }
}
