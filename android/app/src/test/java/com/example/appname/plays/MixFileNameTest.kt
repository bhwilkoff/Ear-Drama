package com.example.appname.plays

import java.io.File
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Decision 100: the file a recorded ear drama leaves with is named by its title; the cases are the web's and Apple's too. */
class MixFileNameTest {
    private val golden: JsonObject = Json.parseToJsonElement(File("../../catalog/tests/golden/mix_file_name.json").readText()).jsonObject
    private val cases: JsonArray = golden.getValue("cases").jsonArray

    private fun check(name: (String, String) -> String): List<String> = cases.mapNotNull { c ->
        val o = c.jsonObject
        val title = o.getValue("title").jsonPrimitive.content
        val ext = o.getValue("ext").jsonPrimitive.content
        val want = o.getValue("want").jsonPrimitive.content
        if (name(title, ext) == want) null else o.getValue("name").jsonPrimitive.content
    }

    @Test fun `every golden case holds`() {
        assertTrue("cases found", cases.size >= 10)
        assertEquals(emptyList<String>(), check(::mixFileName))
    }

    @Test fun `the old replace-only rule fails the cases`() {
        val replaceOnly = { title: String, ext: String -> title.replace(Regex("[\\\\/:*?\"<>|]"), "-") + ".$ext" }
        assertTrue(check(replaceOnly).isNotEmpty())
    }
}
