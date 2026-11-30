package com.example.appname.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.background
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bedtime
import androidx.compose.material.icons.filled.Cast
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.Radio
import androidx.compose.material.icons.filled.Replay10
import androidx.compose.material.icons.filled.Forward30
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import androidx.test.core.app.ApplicationProvider
import com.example.appname.data.RadioData
import com.example.appname.data.RadioRender
import com.example.appname.data.RadioSpec
import com.example.appname.ui.theme.AppTheme
import com.example.appname.ui.theme.RadioInk
import com.example.appname.ui.theme.RadioSurround
import com.github.takahirom.roborazzi.captureRoboImage
import java.io.File
import kotlinx.coroutines.Dispatchers
import org.junit.After
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Radio mode's stage (RADIOS-DESIGN §4.2, R7e) drawn to PNG: the set stacked from the bundled sprites on the dark room,
 * the chrome shown (the set moved clear of it, stacked or side by RadioChrome.place) and faded (the set whole and
 * centered), at phone portrait, phone landscape, tablet and TV sizes, and every radio faded at phone portrait. The chrome
 * is the screen's own layout (RadioModeStage, RadioModePanel, RadioOptionSlots) with stand-in controls of the same size,
 * since the real ones need a player. Runs only when GRAMMAR_RENDER_DIR names a directory:
 * `GRAMMAR_RENDER_DIR=/tmp/out ./gradlew testDebugUnitTest --tests '*RadioModeRenderTest'` (in the cloud:
 * `.github/workflows/android-radio-check.yml`, which uploads the frames).
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35])
class RadioModeRenderTest {
    @get:Rule val compose = createComposeRule()

    private val data = RadioData.parse(File("../../design-radios.json").readText())!!
    private val keepOpen = RadioSprites.open
    private val keepDispatcher = RadioSprites.dispatcher

    @Before fun sprites() {
        RadioSprites.reset()
        RadioSprites.open = { _, path ->
            // Robolectric's native BitmapFactory has no WebP decoder; the cloud job hands it PNG copies of the same sprites.
            val png = System.getenv("RADIO_SPRITE_PNG_DIR")?.takeIf { it.isNotBlank() }
            val f = if (path == "radios/render/index.json") File("../../art/radios/render/index.json")
            else if (png != null) File(png, path.removePrefix("radios/render/").removeSuffix(".webp") + ".png")
            else File("../../apple/Resources/RadioArt/" + path.removePrefix("radios/render/"))
            f.takeIf { it.isFile }?.inputStream()
        }
        RadioSprites.dispatcher = Dispatchers.Unconfined
    }

    @After fun restore() {
        RadioSprites.open = keepOpen
        RadioSprites.dispatcher = keepDispatcher
        RadioSprites.reset()
    }

    private fun state(radio: String) = RadioSpec.State(
        phase = RadioSpec.Phase.Playing, position = 751.0, duration = 1740.0, ahead = 30.0,
        band = if (radio == "console") "stations" else "episode", live = radio == "console", station = 1,
        stations = listOf("Tonight in 1941", "Mystery", "Comedy", "Drama", "Western", "Science fiction", "Adventure", "Music"),
        volume = 0.6, caps = RadioSpec.Caps(volumeSettable = true, levelAvailable = true), level = true,
        clockH = 21, clockM = 7, year = 1938,
    )

    private fun out(): File? = System.getenv("GRAMMAR_RENDER_DIR")?.takeIf { it.isNotBlank() }?.let { File(it, "radio-mode").apply { mkdirs() } }

    private fun render(size: String, tv: Boolean, radios: List<String> = listOf("cathedral"), shownToo: Boolean = true) {
        val dir = out()
        assumeTrue("GRAMMAR_RENDER_DIR not set", dir != null)
        System.setProperty("roborazzi.test.record", "true")
        val context = ApplicationProvider.getApplicationContext<android.content.Context>()
        var radio by mutableStateOf(radios.first())
        var shown by mutableStateOf(false)
        compose.setContent {
            val r = data.radios.getValue(radio)
            val layout = RadioSprites.layout(context, radio)!!
            val spec = RadioSpec.radioSpec(data, radio, state(radio))!!
            AppTheme(darkTheme = true) {
                CompositionLocalProvider(LocalContentColor provides RadioInk, LocalIsTelevision provides tv) {
                    RadioModeStage(
                        chromeShown = shown,
                        reduce = true,
                        aspect = r.aspect.toFloat(),
                        bandAllowed = !tv,
                        floor = if (tv) com.example.appname.data.RadioChrome.TV_FLOOR else com.example.appname.data.RadioChrome.FLOOR,
                        margin = if (tv) DpSize(TvSafeHorizontal, TvSafeVertical) else DpSize(0.dp, 0.dp),
                        set = { RadioSpriteStack(data, r, layout, spec, RadioLook(dark = true), spec.lamp.level.toFloat(), emptyMap(), null, null) },
                        top = {
                            if (!tv) Row(Modifier.fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                Box(Modifier.size(48.dp), contentAlignment = Alignment.Center) { Icon(Icons.Filled.KeyboardArrowDown, "Close player") }
                                Spacer(Modifier.weight(1f))
                                Box(Modifier.size(48.dp), contentAlignment = Alignment.Center) { Icon(Icons.Filled.Radio, "Radio") }
                            }
                        },
                        panel = {
                            RadioModePanel(
                                heading = {
                                    Text("The Hitch-Hiker", style = MaterialTheme.typography.titleMedium, maxLines = if (tv) 1 else 2)
                                    EventLine(listOf("Suspense", "Sep 2, 1942", "CBS"), maxLines = if (tv) 1 else 2)
                                },
                                compact = tv,
                                scrubber = {
                                    Slider(value = 751f, onValueChange = {}, valueRange = 0f..1740f, colors = androidx.compose.material3.SliderDefaults.colors(thumbColor = RadioInk, activeTrackColor = RadioInk))
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text("12:31", style = MaterialTheme.typography.bodySmall)
                                        Text("-16:29", style = MaterialTheme.typography.bodySmall)
                                    }
                                },
                                transport = {
                                    Row(horizontalArrangement = Arrangement.spacedBy(24.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Box(Modifier.size(56.dp), contentAlignment = Alignment.Center) { Icon(Icons.Filled.Replay10, "Back 15 seconds", Modifier.size(32.dp)) }
                                        Box(Modifier.size(72.dp).background(RadioInk, CircleShape), contentAlignment = Alignment.Center) {
                                            Icon(Icons.Filled.Pause, "Pause", Modifier.size(40.dp), tint = RadioSurround)
                                        }
                                        Box(Modifier.size(56.dp), contentAlignment = Alignment.Center) { Icon(Icons.Filled.Forward30, "Forward 30 seconds", Modifier.size(32.dp)) }
                                    }
                                },
                                options = {
                                    RadioOptionSlots(
                                        listOf(
                                            { Text("1×") },
                                            { Icon(Icons.Filled.Bedtime, "Sleep timer") },
                                            { Icon(Icons.Filled.GraphicEq, "Level volume") },
                                            { Icon(Icons.Filled.Groups, "Listen together") },
                                            { if (tv) Icon(Icons.Filled.Radio, "Radio") else Icon(Icons.Filled.Cast, "Cast") },
                                        ),
                                    )
                                },
                            )
                        },
                    )
                }
            }
        }
        for (id in radios) {
            radio = id
            for (s in if (shownToo) listOf(true, false) else listOf(false)) {
                shown = s
                compose.waitForIdle()
                val f = File(dir, "radio-mode-$size-$id-${if (s) "shown" else "faded"}.png")
                compose.onRoot().captureRoboImage(f.path)
                println("[RadioModeRenderTest] ${f.name}")
            }
            assertNotNull("$id body decoded", RadioSprites.image(context, id, "body", RadioRender.step(512f)))
        }
    }

    @Config(qualifiers = "w411dp-h891dp-xxhdpi")
    @Test fun phonePortrait() = render("phone-portrait", tv = false)

    @Config(qualifiers = "w891dp-h411dp-xxhdpi")
    @Test fun phoneLandscape() = render("phone-landscape", tv = false)

    @Config(qualifiers = "w1280dp-h800dp-xhdpi")
    @Test fun tablet() = render("tablet", tv = false)

    @Config(qualifiers = "w960dp-h540dp-xhdpi")
    @Test fun tv() = render("tv", tv = true, radios = listOf("cathedral", "console"))

    @Config(qualifiers = "w411dp-h891dp-xxhdpi")
    @Test fun everyRadioFadedOnAPhone() = render("phone-portrait", tv = false, radios = data.set, shownToo = false)

    /**
     * A screen sprite never darkens what is behind it (§2.9; the owner's tabletop frame on Apple 1.2.6 showed the glow's
     * black box past the body). The set is drawn lit into an offscreen layer (as a crossfade's alpha draws it) on the
     * surround, and every pixel inside the screen layers' boxes but outside every other sprite must be at least the
     * surround. Control: with screen sprites decoded as they are (opaque black), the same check must fail.
     */
    @Config(qualifiers = "w411dp-h891dp-xxhdpi")
    @Test fun screenSpritesNeverDarkenTheSurround() {
        val dir = out()
        assumeTrue("GRAMMAR_RENDER_DIR not set", dir != null)
        val context = ApplicationProvider.getApplicationContext<android.content.Context>()
        var cur by mutableStateOf("tabletop" to true)
        val wDp = 360f
        val pad = 24f
        compose.setContent {
            val (id, unscreen) = cur
            key(id, unscreen) {
                RadioSprites.unscreen = unscreen
                val r = data.radios.getValue(id)
                val layout = RadioSprites.layout(context, id)!!
                val spec = RadioSpec.radioSpec(data, id, state(id).copy(band = "episode", live = false))!!
                Box(Modifier.background(RadioSurround).padding(pad.dp)) {
                    Box(Modifier.size(wDp.dp, (wDp / r.aspect.toFloat()).dp).graphicsLayer(compositingStrategy = CompositingStrategy.Offscreen)) {
                        RadioSpriteStack(data, r, layout, spec, RadioLook(dark = true), 1f, emptyMap(), null, null)
                    }
                }
            }
        }
        try {
            for (id in listOf("tabletop", "cathedral")) {
                val counts = listOf(true, false).map { unscreen ->
                    RadioSprites.reset()
                    cur = id to unscreen
                    compose.waitForIdle()
                    val shot = compose.onRoot().captureToImage().asAndroidBitmap()
                    File(dir, "screen-check-$id-${if (unscreen) "fixed" else "control"}.png").outputStream().use {
                        shot.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, it)
                    }
                    darkened(context, id, shot, context.resources.displayMetrics.density, pad, wDp)
                }
                assertTrue("$id: ${counts[0].size} pixels outside the body darker than the surround, e.g. ${counts[0].take(3)}", counts[0].isEmpty())
                assertTrue("$id control: opaque screen sprites were not seen darkening the surround", counts[1].isNotEmpty())
                println("[RadioModeRenderTest] $id screen check: 0 darkened, control ${counts[1].size}")
            }
        } finally {
            RadioSprites.unscreen = true
        }
    }

    /** Points inside the screen sprites' boxes, off every other sprite, where the frame is darker than the surround. */
    private fun darkened(context: android.content.Context, id: String, shot: android.graphics.Bitmap, k: Float, pad: Float, wDp: Float): List<String> {
        val r = data.radios.getValue(id)
        val layout = RadioSprites.layout(context, id)!!
        val base = shot.getPixel(2, 2)
        val opaque = layout.layers.filter { it.blend != "screen" && it.id != "glow" }
            .mapNotNull { l -> RadioSprites.image(context, id, l.file, RadioRender.step(512f))?.let { l to it } }
        val screens = layout.layers.filter { it.blend == "screen" || it.id == "glow" }
        // covered where any other sprite has alpha within 3 of its pixels, so an antialiased edge counts as covered
        fun covered(u: Double, v: Double): Boolean = opaque.any { (l, bm) ->
            val fx = (u - l.box[0]) / l.box[2]
            val fy = (v - l.box[1]) / l.box[3]
            if (fx < -0.02 || fy < -0.02 || fx > 1.02 || fy > 1.02) return@any false
            (-3..3).any { dx ->
                (-3..3).any { dy ->
                    val x = (fx * bm.width).toInt() + dx
                    val y = (fy * bm.height).toInt() + dy
                    x in 0 until bm.width && y in 0 until bm.height && (bm.getPixel(x, y) ushr 24) > 0
                }
            }
        }
        val unit = wDp / r.viewBox[0]
        val bad = mutableListOf<String>()
        for (l in screens) {
            var v = l.box[1]
            while (v < l.box[1] + l.box[3]) {
                var u = l.box[0]
                while (u < l.box[0] + l.box[2]) {
                    val px = ((pad + u * unit) * k).toInt()
                    val py = ((pad + v * unit) * k).toInt()
                    if (px in 0 until shot.width && py in 0 until shot.height && !covered(u, v)) {
                        val c = shot.getPixel(px, py)
                        if (listOf(16, 8, 0).any { s -> ((c shr s) and 0xff) + 2 < ((base shr s) and 0xff) }) {
                            bad += "(${u.toInt()},${v.toInt()}) #${Integer.toHexString(c)} under #${Integer.toHexString(base)}"
                        }
                    }
                    u += 6.0
                }
                v += 6.0
            }
        }
        return bad
    }
}
