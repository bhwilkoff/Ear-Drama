package com.example.appname.plays

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

/** A script on paper (PLAYS-DESIGN §2.17, B24): the same pages as the web (js/print.test.js) from the same golden. */
class PrintPagesTest {
    private val json = Json { ignoreUnknownKeys = true }

    private fun golden() = generateSequence(File("").absoluteFile) { it.parentFile }
        .map { File(it, "catalog/tests/golden/print_pages.json") }
        .first { it.exists() }
        .let { Json.parseToJsonElement(it.readText()).jsonObject }

    // MEASURES (feature): a script printed from an Android phone breaks and reads as the web's does
    // IF RED (2): hold the merge; two people at one table would hold different pages
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/PrintPages.kt: `if (lines.size <= height) { flush();` -> `if (false) { flush();`
    @Test fun thePagesAreTheWebs() {
        val golden = golden()
        val scripts = golden.getValue("scripts").jsonObject
        for (case in golden.getValue("cases").jsonArray.map { it.jsonObject }) {
            val raw = scripts.getValue(case.getValue("script").jsonPrimitive.content).jsonObject.toMutableMap()
            val name = case.getValue("script").jsonPrimitive.content
            val filled = kotlinx.serialization.json.JsonObject(
                raw + mapOf(
                    "id" to kotlinx.serialization.json.JsonPrimitive(name),
                    "revision" to kotlinx.serialization.json.JsonPrimitive("1"),
                    "kind" to kotlinx.serialization.json.JsonPrimitive("play"),
                    "source" to Json.parseToJsonElement("""{"name":"x","url":"https://x"}"""),
                    "rights" to Json.parseToJsonElement("""{"bucket":"x","evidence":[]}"""),
                    "roles" to kotlinx.serialization.json.JsonArray(
                        raw.getValue("roles").jsonArray.map {
                            kotlinx.serialization.json.JsonObject(
                                it.jsonObject + mapOf("lines" to kotlinx.serialization.json.JsonPrimitive(1), "words" to kotlinx.serialization.json.JsonPrimitive(1)),
                            )
                        },
                    ),
                ),
            )
            val script = json.decodeFromJsonElement<PlayScript>(filled)
            val part = case["part"]?.jsonPrimitive?.takeIf { it.isString }?.content?.let(::PartID)
            val cast = case.getValue("cast").jsonObject.entries.associate { PartID(it.key) to it.value.jsonPrimitive.content }
            val want = case.getValue("pages").jsonArray.map { p ->
                PrintPage(p.jsonObject.getValue("lines").jsonArray.map { it.jsonPrimitive.content }, p.jsonObject.getValue("foot").jsonPrimitive.content)
            }
            val got = PrintPages.pages(script, part, cast, case.getValue("width").jsonPrimitive.int, case.getValue("height").jsonPrimitive.int)
            assertEquals(case.getValue("name").jsonPrimitive.content, want, got)
        }
    }
}
