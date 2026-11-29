package com.example.appname.ui

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.test.core.app.ApplicationProvider
import com.example.appname.data.RadioData
import com.example.appname.data.RadioSpec
import java.io.File
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * The period radios (Decision 093) painted to PNG by the same painter Now Playing uses, so a person can set them beside
 * the web's and Apple's frames (build/qa/radios-r3b, build/qa/radios-r4). Each radio playing, light and dark, at a
 * phone's window size, and in the plain look of high-contrast text. Runs only when GRAMMAR_RENDER_DIR names a directory:
 * `GRAMMAR_RENDER_DIR=/tmp/out ./gradlew testDebugUnitTest --tests '*RadioRenderTest'`.
 * Robolectric's offline jars are API 35 only here, so the API 29 render RADIOS-DESIGN §11 asks for is not made; the
 * painter uses only calls API 29 has (plain gradients, blur masks, BlendMode), never AGSL.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35])
class RadioRenderTest {
    private val data = RadioData.parse(File("../../design-radios.json").readText())!!
    private val tiles = RadioTiles { name -> File("../../art/radios/$name.png").takeIf { it.isFile }?.let { BitmapFactory.decodeFile(it.path) } }

    private fun state(radio: String) = RadioSpec.State(
        phase = RadioSpec.Phase.Playing, position = 751.0, duration = 1740.0, ahead = 30.0,
        band = if (radio == "console") "stations" else "episode", live = radio == "console", station = 1,
        stations = listOf("Tonight in 1941", "Mystery", "Comedy", "Drama", "Western", "Science fiction", "Adventure", "Music"),
        volume = 0.6, caps = RadioSpec.Caps(volumeSettable = true, levelAvailable = true), level = true,
        clockH = 21, clockM = 7, year = 1938,
    )

    @Test fun everyRadioLightAndDark() {
        val dir = System.getenv("GRAMMAR_RENDER_DIR")
        assumeTrue("GRAMMAR_RENDER_DIR not set", !dir.isNullOrBlank())
        val out = File(dir!!).apply { mkdirs() }
        val type = RadioAssets.type(ApplicationProvider.getApplicationContext())
        for (id in data.set) {
            val radio = data.radios.getValue(id)
            val spec = RadioSpec.radioSpec(data, id, state(id))!!
            // Light, dark, and the plain look of high-contrast text (§7.2), which once painted the cabinet black.
            for ((name, look) in listOf("light" to RadioLook(), "dark" to RadioLook(dark = true), "contrast" to RadioLook(plain = true))) {
                val h = 1056
                val w = (h * radio.aspect).toInt()
                val started = System.nanoTime()
                val bmp = RadioPainter.whole(data, radio, look, tiles, type, spec, w, h)
                val ms = (System.nanoTime() - started) / 1_000_000
                val f = File(out, "radio-$id-$name.png")
                f.outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
                println("[RadioRenderTest] ${f.name} ${w}x$h in $ms ms")
                assertTrue(f.length() > 10_000)
            }
        }
    }
}
