package com.example.appname.plays

import java.io.File
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * A role's display name on the cast sheet (catalog DECISIONS 051, BACKLOG B37): the golden every stack runs
 * (catalog/tests/golden/role_display.json, also js/plays.test.js and apple RoleDisplayTests). The part id stays the
 * label; only the title a person reads changes.
 */
class RoleDisplayTest {
    private fun root(): File {
        var dir: File? = File("").absoluteFile
        while (dir != null) {
            if (File(dir, "catalog/tests/golden/role_display.json").exists()) return dir
            dir = dir.parentFile
        }
        error("repository root not found")
    }

    private val golden by lazy { Json.parseToJsonElement(File(root(), "catalog/tests/golden/role_display.json").readText()).jsonObject }
    private val json = Json { ignoreUnknownKeys = true }

    private fun script(c: JsonObject): PlayScript {
        val lines = buildJsonArray {
            for (l in c["lines"]!!.jsonArray) {
                val a = l.jsonArray.map { it.jsonPrimitive.content }
                add(buildJsonObject {
                    put("id", a[0]); put("kind", a[1])
                    if (a[1] == "speech") { put("role", a[2]); put("parts", buildJsonArray { add(buildJsonObject { put("say", "x") }) }) }
                    else put("source", "x")
                })
            }
        }
        val doc = buildJsonObject {
            put("id", "gut-1"); put("revision", "r"); put("kind", "stage"); put("title", "T")
            put("authors", JsonArray(emptyList()))
            put("source", buildJsonObject { put("name", "s"); put("url", "u") })
            put("rights", buildJsonObject { put("bucket", "b"); put("evidence", JsonArray(emptyList())) })
            put("lines", lines); put("roles", c["roles"]!!)
        }
        return json.decodeFromString(PlayScript.serializer(), doc.toString())
    }

    /** What is wrong with one case; empty when the cast sheet's titles are the case's. */
    private fun run(c: JsonObject): List<String> {
        val got = script(c).castParts.map { listOf(it.id.raw, it.title) }
        val want = c["titles"]!!.jsonArray.map { t -> t.jsonArray.map { it.jsonPrimitive.content } }
        return if (got == want) emptyList() else listOf("want $want, got $got")
    }

    @Test fun `golden role_display every stack, and its control is found wrong`() {
        val cases = golden["cases"]!!.jsonArray
        assertTrue("the golden file is found", cases.size >= 4)
        for (c in cases) assertEquals(c.jsonObject["name"]!!.jsonPrimitive.content, emptyList<String>(), run(c.jsonObject))
        assertTrue("the control is wrong on purpose and is found wrong", run(golden["control"]!!.jsonObject).isNotEmpty())
    }

    @Test fun `the id is the label, and a scene's cast sheet names the part in full too`() {
        val s = script(golden["cases"]!!.jsonArray[0].jsonObject)
        assertEquals(PartID.role("DEM"), s.castParts.first().id)
        assertEquals("DEMEA", s.titleOf(PartID.role("DEM")))
        assertEquals("MIC", s.titleOf(PartID.role("MIC")))
        assertEquals("Sound", s.titleOf(PartID.SOUND))
        assertEquals("an id alone reads as before", "DEM", PartID.role("DEM").title)
        val cut = s.scoped(ProductionRange("L1", "L2"))
        assertEquals("DEMEA", cut.castParts.first().title)
    }
}
