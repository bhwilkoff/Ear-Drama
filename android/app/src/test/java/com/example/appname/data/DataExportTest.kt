package com.example.appname.data

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.double
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Export (Human-Shaped principle 11): the JSON holds history, follows, queue and takes under the web's keys; the CSV quotes what needs it. */
class DataExportTest {
    private val sample = DataExport(
        exportedAtMs = 1_793_361_600_000,
        history = listOf(
            DataExport.History("a|1", "One, with a comma", "The \"Quoted\" Show", "1949-02-03", 1_793_300_000_000, 600.0, 1800.0),
            DataExport.History("a|2", null, null, null, null, null, null),
        ),
        following = listOf(DataExport.Follow("a", "A Show")),
        queue = listOf(DataExport.Queued("a|3", "Three", "A Show", null)),
        takes = listOf(DataExport.Production("p1", "Play", 1_793_000_000_000, listOf(
            DataExport.Take("t1", "l1", "role:A", 1_793_000_100_000, 2.5, true),
        ))),
    )

    @Test fun `the json carries everything under the web's keys`() {
        val root = Json.parseToJsonElement(sample.json()).jsonObject
        assertEquals("Ear Drama", root["app"]!!.jsonPrimitive.content)
        val first = root["history"]!!.jsonArray[0].jsonObject
        assertEquals("a|1", first["episode"]!!.jsonPrimitive.content)
        assertEquals(600.0, first["positionSeconds"]!!.jsonPrimitive.double, 0.0)
        assertEquals("a", root["following"]!!.jsonArray[0].jsonObject["series"]!!.jsonPrimitive.content)
        assertEquals("1", root["queue"]!!.jsonArray[0].jsonObject["position"]!!.jsonPrimitive.content)
        val production = root["takes"]!!.jsonArray[0].jsonObject
        assertEquals("p1", production["production"]!!.jsonPrimitive.content)
        assertTrue(production["takes"]!!.jsonArray[0].jsonObject["chosen"]!!.jsonPrimitive.boolean)
    }

    @Test fun `the json carries the marks, one row a mark, an absent field null`() {
        val rows = listOf(
            com.example.appname.plays.MarksCore.ExportRow("gut-1", "Play", "r1", "L0001", 9, 20, "highlight", "first thing", "blue", null, null, "2026-11-15T12:00:00Z", "2026-11-15T12:00:00Z"),
            com.example.appname.plays.MarksCore.ExportRow("gut-1", "Play", null, "L0003", 38, 38, "breath", "", null, null, null, null, null),
        )
        val root = Json.parseToJsonElement(sample.copy(marks = rows).json()).jsonObject
        val marks = root["marks"]!!.jsonArray
        assertEquals(2, marks.size)
        assertEquals("highlight", marks[0].jsonObject["kind"]!!.jsonPrimitive.content)
        assertEquals("blue", marks[0].jsonObject["hue"]!!.jsonPrimitive.content)
        assertEquals("kotlinx.serialization.json.JsonNull", marks[0].jsonObject["note"]!!.javaClass.name)
        assertEquals(38, marks[1].jsonObject["start"]!!.jsonPrimitive.content.toInt())
        assertEquals(0, Json.parseToJsonElement(sample.json()).jsonObject["marks"]!!.jsonArray.size)
    }

    @Test fun `the json carries the person's own scripts as they are kept`() {
        val script = kotlinx.serialization.json.buildJsonObject { put("id", kotlinx.serialization.json.JsonPrimitive("own-x")) }
        val root = Json.parseToJsonElement(sample.copy(scripts = listOf(script)).json()).jsonObject
        assertEquals(listOf(script), root["scripts"]!!.jsonArray.toList())
        assertEquals(0, Json.parseToJsonElement(sample.json()).jsonObject["scripts"]!!.jsonArray.size)
    }

    @Test fun `the json carries the three radio keys`() {
        val radio = Json.parseToJsonElement(sample.copy(radio = RadioSpec.Prefs(on = true, pin = "console", last = "cathedral")).json()).jsonObject["radio"]!!.jsonObject
        assertTrue(radio["on"]!!.jsonPrimitive.boolean)
        assertEquals("console", radio["pin"]!!.jsonPrimitive.content)
        assertEquals("cathedral", radio["last"]!!.jsonPrimitive.content)
        val off = Json.parseToJsonElement(sample.json()).jsonObject["radio"]!!.jsonObject
        assertEquals(false, off["on"]!!.jsonPrimitive.boolean)
    }

    @Test fun `the csv quotes commas and quotes and leaves gaps empty`() {
        val lines = sample.historyCsv().split("\r\n")
        assertEquals(DataExport.HISTORY_COLUMNS.joinToString(","), lines[0])
        assertTrue(lines[1], lines[1].startsWith("a|1,\"One, with a comma\",\"The \"\"Quoted\"\" Show\",1949-02-03,"))
        assertTrue(lines[1].endsWith(",600,1800"))
        assertEquals("a|2,,,,,,", lines[2])
        assertEquals(4, lines.size)
    }

    @Test fun `nothing held exports an empty file, not an error`() {
        val empty = DataExport(0, emptyList(), emptyList(), emptyList(), emptyList())
        assertEquals(0, Json.parseToJsonElement(empty.json()).jsonObject["history"]!!.jsonArray.size)
        assertEquals(DataExport.HISTORY_COLUMNS.joinToString(",") + "\r\n", empty.historyCsv())
    }

    @Test fun `a reference date converts to the unix instant`() {
        assertEquals(978_307_200_000, DataExport.fromReferenceDate(0.0))
    }
}
