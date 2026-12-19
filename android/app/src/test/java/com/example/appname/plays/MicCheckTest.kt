package com.example.appname.plays

import java.io.File
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.double
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Decision 097 (PLAYS-DESIGN section 4.3): catalog/tests/golden/room_floor.json through [RoomFloor], then the check's own rules.
 *
 * Broken control, applied by .github/workflows/android-build.yml to a checkout and never committed: [RoomFloor.of] taking the
 * mean of every frame must fail `the room floor golden`.
 */
class MicCheckTest {
    private val root: File = generateSequence(File("").absoluteFile) { it.parentFile }.first { File(it, "catalog/tests/golden/room_floor.json").exists() }
    private val golden: JsonObject = CastableLibrary.json.parseToJsonElement(File(root, "catalog/tests/golden/room_floor.json").readText()).jsonObject

    @Test fun `the room floor golden`() {
        val tolerance = golden.getValue("tolerance").jsonPrimitive.double
        val cases: JsonArray = golden.getValue("cases").jsonArray
        assertTrue("the file was read", cases.size >= 6)
        for (c in cases) {
            val case = c.jsonObject
            val frames = case.getValue("frames").jsonArray.flatMap { run ->
                val pair = run.jsonArray
                List(pair[1].jsonPrimitive.int) { pair[0].jsonPrimitive.double }
            }
            val want = case.getValue("want").jsonPrimitive.double
            assertEquals(case.getValue("name").jsonPrimitive.content, want, RoomFloor.of(frames), tolerance)
        }
    }

    private class FakeInput(var key: String = "builtin") : LiveAudio {
        var capture: ((FloatArray) -> Unit)? = null
        var opens = 0
        override fun outputRoute() = AudioRoute.Speaker
        override fun start() { opens += 1 }
        override suspend fun play(cue: CueAudio) {}
        override fun beginCapture(onChunk: (FloatArray) -> Unit) { capture = onChunk }
        override fun endCapture() = MicrophoneCapture(FloatArray(0), 48_000.0)
        override fun stop() {}
        override fun inputName() = "Built-in Audio"
        override fun inputKey() = key
    }

    private val quiet = FloatArray(960)
    private val speech = FloatArray(960) { i -> 0.2f * kotlin.math.sin(i / 7.0).toFloat() }

    private fun hear(input: FakeInput, mic: MicCheck, frames: Int, chunk: FloatArray) = repeat(frames) { mic.hear(chunk) }

    @Test fun `the way on waits until the meter has moved for a second`() {
        val mic = MicCheck()
        val input = FakeInput()
        mic.open(input)
        assertEquals("Built-in Audio", mic.state.value!!.name)
        hear(input, mic, 49, speech)
        assertFalse("49 frames is not a second", mic.state.value!!.ready)
        assertFalse(mic.answer(input))
        hear(input, mic, 1, speech)
        assertTrue(mic.state.value!!.ready)
        assertTrue(mic.answer(input))
        assertNull("the check gives the dock back", mic.state.value)
    }

    @Test fun `a silent input shows no sound at three seconds and the way on stays off`() {
        val mic = MicCheck()
        val input = FakeInput()
        mic.open(input)
        hear(input, mic, 149, quiet)
        assertFalse(mic.state.value!!.silent)
        hear(input, mic, 1, quiet)
        assertTrue("No sound from this microphone.", mic.state.value!!.silent)
        assertFalse("enabled on permission alone is the break", mic.state.value!!.ready)
        assertFalse(mic.answer(input))
        assertFalse(mic.checked)
    }

    @Test fun `the check is asked once and a different input brings it back`() {
        val mic = MicCheck()
        val input = FakeInput()
        assertTrue(mic.needed(input.inputKey()))
        mic.open(input)
        hear(input, mic, 60, speech)
        assertTrue(mic.answer(input))
        assertFalse("a second production, part or visit asks nothing", mic.needed(input.inputKey()))
        assertTrue("another input", mic.needed("usb:7"))
        mic.reset()
        assertTrue("the Microphone row asks again", mic.needed(input.inputKey()))
    }

    @Test fun `speaking to see the meter move does not raise the floor`() {
        val mic = MicCheck()
        val input = FakeInput()
        mic.open(input)
        hear(input, mic, 40, FloatArray(960) { 0.004f })
        hear(input, mic, 160, speech)
        assertTrue(mic.answer(input))
        assertEquals(0.004f, mic.floor, 1e-6f)
    }
}
