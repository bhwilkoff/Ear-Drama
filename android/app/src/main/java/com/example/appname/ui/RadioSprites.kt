package com.example.appname.ui

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BlendMode
import android.graphics.LightingColorFilter
import android.graphics.Paint
import android.graphics.RectF
import android.util.LruCache
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.unit.IntSize
import androidx.core.graphics.createBitmap
import androidx.core.graphics.withRotation
import androidx.core.graphics.withScale
import com.example.appname.data.RadioData
import com.example.appname.data.RadioRender
import com.example.appname.data.RadioSpec
import java.io.InputStream
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

// The rendered radios stacked (RADIOS-DESIGN §2.9, Decision 094; R7e), as RadioSprites.swift stacks them on Apple: the
// release's WebP sprites, bundled at 2160 px and decoded at the size the set is drawn (a power-of-two sample, so a
// phone never holds a 2160 px bitmap), laid in the index's order in the radio's own units. Knob sprites turn about
// their controls, the lit dial and the glow follow the lamp, the scale and needle print after the dial's lit ground and
// under the glass, and only what moves is drawn over the body: the clock's hands, the eye's green, a pressed button's
// shade (§2.9 "What does not move is in body").

/** The bundled sprites and their index, read once; each sprite decoded once per power-of-two width. */
object RadioSprites {
    /** Where the bytes come from: the app's assets, or a test's files. */
    @Volatile var open: ((Context, String) -> InputStream?) = { c, path -> runCatching { c.applicationContext.assets.open(path) }.getOrNull() }
    /** Decoding runs here; a render test makes it immediate. */
    @Volatile var dispatcher: CoroutineDispatcher = Dispatchers.IO

    @Volatile private var render: RadioRender? = null
    @Volatile private var read = false
    private val cache = object : LruCache<String, Bitmap>(64 * 1024 * 1024) {
        override fun sizeOf(key: String, value: Bitmap) = value.allocationByteCount
    }

    fun reset() = synchronized(this) { render = null; read = false; cache.evictAll() }

    private fun path(radio: String, file: String) = "radios/render/$radio/${RadioRender.WIDTH}/$file.webp"

    fun render(context: Context): RadioRender? {
        if (!read) synchronized(this) {
            if (!read) {
                render = open(context, "radios/render/index.json")?.use { it.readBytes().decodeToString() }?.let { RadioRender.parse(it) }
                read = true
            }
        }
        return render
    }

    /** A layout whose every file is bundled; null sends the radio down the drawn path. */
    fun layout(context: Context, radio: String): RadioRender.Layout? {
        val lay = render(context)?.radios?.get(radio) ?: return null
        for (l in lay.layers) {
            val s = open(context, path(radio, l.file)) ?: return null
            s.close()
        }
        return lay
    }


    /** The sprite decoded at least [step] wide (or whole when it is smaller), cached. */
    fun image(context: Context, radio: String, file: String, step: Int, screen: Boolean = false): Bitmap? {
        val lit = screen && unscreen
        val key = "$radio/$file@$step${if (lit) "+a" else ""}"
        cache.get(key)?.let { return it }
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        // A bounds-only decode returns null by design; the sizes land in `bounds`.
        val opened = open(context, path(radio, file))?.use { BitmapFactory.decodeStream(it, null, bounds); true } ?: false
        if (!opened || bounds.outWidth <= 0) return null
        var sample = 1
        while (bounds.outWidth / (sample * 2) >= step) sample *= 2
        val opts = BitmapFactory.Options().apply { inSampleSize = sample; inPreferredConfig = Bitmap.Config.ARGB_8888 }
        val decoded = open(context, path(radio, file))?.use { BitmapFactory.decodeStream(it, null, opts) } ?: return null
        val bmp = if (lit) unscreened(decoded) else decoded
        cache.put(key, bmp)
        return bmp
    }

    /** Screen sprites carry their light as alpha (see [unscreened]). Off only in the frame test's negative control. */
    @Volatile var unscreen = true

    /**
     * A screen sprite (§2.9: the glass and the glow) is rendered opaque on black, black meaning "no light". Drawn into an
     * offscreen layer (a crossfade's alpha, a graphics layer), a screen blend over a transparent backdrop paints the
     * source as it is, and the sprite's black box covers the surround past the body (seen on Apple 1.2.6). Carrying the
     * light as alpha (alpha = the brightest channel, the premultiplied color unchanged) is exactly screen over an
     * opaque backdrop and adds only light over a transparent one.
     */
    fun unscreened(src: Bitmap): Bitmap {
        val w = src.width
        val h = src.height
        val px = IntArray(w * h)
        src.getPixels(px, 0, w, 0, 0, w, h)
        for (i in px.indices) {
            val c = px[i]
            // getPixels is unpremultiplied; first the premultiplied color (the sprite over black), then its new alpha.
            val a0 = c ushr 24
            val r = ((c shr 16) and 0xff) * a0 / 255
            val g = ((c shr 8) and 0xff) * a0 / 255
            val b = (c and 0xff) * a0 / 255
            val a = max(r, max(g, b))
            px[i] = if (a == 0) 0 else (a shl 24) or ((r * 255 / a) shl 16) or ((g * 255 / a) shl 8) or (b * 255 / a)
        }
        return createBitmap(w, h).apply { setPixels(px, 0, w, 0, 0, w, h) }
    }
}

private fun channelSum(hex: String): Int {
    val s = hex.removePrefix("#")
    return (0 until 3).sumOf { i -> s.substring(min(s.length, i * 2), min(s.length, i * 2 + 2)).toIntOrNull(16) ?: 0 }
}

/** One radio's sprites for one spec, filling the composable's box (which has the radio's aspect). */
@Composable
internal fun RadioSpriteStack(
    data: RadioData,
    radio: RadioData.Radio,
    layout: RadioRender.Layout,
    spec: RadioSpec.Out,
    look: RadioLook,
    lamp: Float,
    overrides: Map<String, Double>,
    needle: Double?,
    lifted: String?,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    var px by remember { mutableStateOf(IntSize.Zero) }
    val k = if (px.width > 0) px.width / layout.view[0].toFloat() else 0f
    val steps = layout.layers.associate { it.file to RadioRender.step((it.box[2] * k).toFloat()) }
    // Decoded off the main thread; the last set is kept while a new size decodes, so a resize never blanks the set.
    val bitmaps by produceState<Map<String, Bitmap>?>(null, radio.id, steps) {
        if (k <= 0f) return@produceState
        value = withContext(RadioSprites.dispatcher) {
            layout.layers.mapNotNull { l -> RadioSprites.image(context, radio.id, l.file, steps.getValue(l.file), screen = l.blend == "screen" || l.id == "glow")?.let { l.file to it } }.toMap()
        }
    }
    val painter = remember(radio.id, look, k) { RadioPainter(data, radio, look, null, RadioAssets.type(context), max(k, 0.01f)) }
    val sprited = remember(layout) { layout.layers.mapNotNull { if (it.role == "knob") it.control else null }.toSet() }
    val controls = remember(radio) { radio.controls.associateBy { it.id } }
    Canvas(
        modifier.fillMaxSize()
            .onSizeChanged { px = it }
            .clearAndSetSemantics { contentDescription = spec.label; role = Role.Image },
    ) {
        val b = bitmaps ?: return@Canvas
        val kk = size.width / layout.view[0].toFloat()
        // §7.3: in the dark every layer but the lamp's light is dimmed as the room is.
        val dim = if (look.dark && !look.plain) 0.82f else 1f
        val g = (dim * 255).roundToInt()
        val dimFilter = if (dim < 1f) LightingColorFilter(android.graphics.Color.rgb(g, g, g), 0) else null
        drawIntoCanvas { c ->
            val cv = c.nativeCanvas
            fun rect(l: RadioRender.Layer) = RectF(
                (l.box[0] * kk).toFloat(), (l.box[1] * kk).toFloat(), ((l.box[0] + l.box[2]) * kk).toFloat(), ((l.box[1] + l.box[3]) * kk).toFloat(),
            )
            fun paint(alpha: Float = 1f, screen: Boolean = false, dimmed: Boolean = true) = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG).apply {
                this.alpha = (alpha.coerceIn(0f, 1f) * 255).roundToInt()
                if (screen) blendMode = BlendMode.SCREEN
                if (dimmed && !screen) colorFilter = dimFilter
            }
            for (l in layout.layers) {
                val bmp = b[l.file]
                when {
                    l.id == "dial-lit" -> {
                        if (!layout.lampless && lamp > 0.001f && bmp != null) cv.drawBitmap(bmp, null, rect(l), paint(lamp))
                        // §2.6 rule 5: ground, scale, needle, then the glass and the escutcheon over them.
                        radio.scale?.let { sl ->
                            val ink = data.materials[sl.ink]?.base ?: "#000000"
                            val face = data.materials[sl.face]?.base ?: "#ffffff"
                            // Dark ink is multiplied into the rendered ground like aged print; light ink on a dark face (the
                            // battery set, the transistor) is laid on as it is; never multiplied in the plain look.
                            val multiply = !look.plain && channelSum(ink) < channelSum(face)
                            if (multiply) cv.saveLayer(null, Paint().apply { blendMode = BlendMode.MULTIPLY }) else cv.save()
                            cv.withScale(kk, kk) { painter.scale(this, sl, spec.scale.marks, needle ?: spec.needle) }
                            cv.restore()
                        }
                    }
                    bmp == null -> Unit
                    l.id == "glow" -> {
                        val gain = if (look.dark) data.numbers.darkGlow.toFloat() else 1f
                        if (lamp > 0.001f) cv.drawBitmap(bmp, null, rect(l), paint(min(1f, lamp * gain), screen = true))
                    }
                    l.role == "knob" && l.control != null && controls[l.control] != null -> {
                        val ctl = controls.getValue(l.control)
                        val deg = overrides[ctl.id] ?: spec.controls[ctl.id]?.deg ?: 0.0
                        val cx = (ctl.at[0] * kk).toFloat()
                        val cy = (ctl.at[1] * kk).toFloat()
                        cv.withRotation(deg.toFloat(), cx, cy) { drawBitmap(bmp, null, rect(l), paint()) }
                        if (lifted == ctl.id) {
                            // Ten-foot and keyboard focus: the knob lifts a shade (§10.3).
                            val lift = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = android.graphics.Color.argb(56, 255, 255, 255); blendMode = BlendMode.SCREEN }
                            cv.drawCircle(cx, cy, (l.box[2] * kk / 2).toFloat(), lift)
                        }
                    }
                    else -> cv.drawBitmap(bmp, null, rect(l), paint(screen = l.blend == "screen"))
                }
            }
            // Only what moves is drawn over the body: the eye's green, the clock's hands, a pressed button.
            cv.withScale(kk, kk) {
                for (ctl in radio.controls) {
                    if (ctl.id in sprited) continue
                    painter.control(
                        this, ctl, overrides[ctl.id] ?: spec.controls[ctl.id]?.deg ?: 0.0, spec.buttons[ctl.id]?.down == true,
                        if (ctl.kind == "eye") spec.eye else null, if (ctl.kind == "clock") spec.clockHands else null, lifted == ctl.id,
                        onBody = true,
                    )
                }
            }
        }
    }
}
