package com.example.appname.plays

import java.io.File
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** The fact beside a second part that shares a scene (BIBLE C2): catalog/tests/golden/shared_scenes.json, every stack. */
class SharedScenesTest {
    private val golden by lazy {
        var dir: File? = File("").absoluteFile
        while (dir != null && !File(dir, "catalog/tests/golden/shared_scenes.json").exists()) dir = dir.parentFile
        Json.parseToJsonElement(File(requireNotNull(dir), "catalog/tests/golden/shared_scenes.json").readText()).jsonObject
    }

    // MEASURES (feature): a person holding two parts is told the scene both speak in, and nothing where they never meet or the play is one scene
    // IF RED (2): fix before merging; the cast sheet would name a wrong scene or warn where no scene is shared
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/ScriptReading.kt: `if (sceneUse(script).all.size < 2) return emptyList()` -> `if (sceneUse(script).all.size < 1) return emptyList()`
    @Test fun `golden shared_scenes every stack`() {
        val json = Json { ignoreUnknownKeys = true }
        val scripts = golden["scripts"]!!.jsonObject.mapValues { json.decodeFromJsonElement(PlayScript.serializer(), it.value) }
        val cases = golden["cases"]!!.jsonArray
        assertTrue("the golden file is found", cases.size >= 10)
        for (c in cases) {
            val o = c.jsonObject
            val holds = o["holds"]!!.jsonArray.map { h ->
                val x = h.jsonObject
                ScriptReading.Holding(PartID(x["part"]!!.jsonPrimitive.content), x["holder"]!!.jsonPrimitive.content,
                                      x["lines"]?.jsonArray?.map { it.jsonPrimitive.content })
            }
            val got = ScriptReading.doubledFacts(scripts.getValue(o["script"]!!.jsonPrimitive.content), holds).associate { it.part.raw to it.line }
            val want = o["facts"]!!.jsonObject.mapValues { it.value.jsonPrimitive.content }
            assertEquals(o["name"]!!.jsonPrimitive.content, want, got)
        }
    }
}
