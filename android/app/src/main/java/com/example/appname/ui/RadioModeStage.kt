package com.example.appname.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.AnimationSpec
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.PointerType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import com.example.appname.data.RadioChrome
import com.example.appname.data.RadioRender
import com.example.appname.ui.theme.RadioPool
import com.example.appname.ui.theme.RadioSurround
import kotlin.math.max
import kotlin.math.roundToInt

// Radio mode's stage (RADIOS-DESIGN §4.2, Decision 094; R7e), the twin of RadioModeStage.swift: the set whole on the dark
// room, the chrome (a top strip and a panel) fading after the idle, and the set moving and shrinking into the room the
// chrome leaves so nothing of it lies over the set (rule 4), placed by RadioChrome.place. The screen supplies its own
// chrome and wake inputs; this composable only places things and fades them.

/** Any press inside [this] (a button's too, which consumes it) re-arms the fade: it is input, just not the room's. */
internal fun Modifier.onAnyPress(f: () -> Unit): Modifier = pointerInput(Unit) {
    awaitPointerEventScope {
        while (true) {
            val e = awaitPointerEvent(PointerEventPass.Initial)
            if (e.type == PointerEventType.Press) f()
        }
    }
}

@Composable
internal fun RadioModeStage(
    /** Whether the chrome shows (the screen's `RadioChrome.Fader`). */
    chromeShown: Boolean,
    /** Animator duration scale 0: the dissolve and the move cut (§4.2 rule 3). */
    reduce: Boolean,
    /** The paired set's width over its height. */
    aspect: Float,
    modifier: Modifier = Modifier,
    /** False where the panel cannot stand in a band (a TV's one-row transport): always stacked. */
    bandAllowed: Boolean = true,
    /** The room's inset beyond the system's safe area (a TV's overscan margin). */
    margin: DpSize = DpSize(0.dp, 0.dp),
    /** The smallest the set is drawn with the chrome shown (§4.2 rule 7); a TV's is RadioChrome.TV_FLOOR. */
    floor: Float = RadioChrome.FLOOR,
    /** A tap on the room, off the set's controls and the chrome. */
    onRoomTap: () -> Unit = {},
    /** A mouse moving over the screen (a real move: a layout change under a resting pointer is not one). */
    onPointerMove: () -> Unit = {},
    set: @Composable (DpSize) -> Unit,
    top: @Composable () -> Unit,
    panel: @Composable () -> Unit,
) {
    val density = LocalDensity.current
    var topH by remember { mutableFloatStateOf(56f) }
    var stackH by remember { mutableFloatStateOf(300f) }
    var bandH by remember { mutableFloatStateOf(0f) }
    val spec: AnimationSpec<Float> = if (reduce) snap() else tween(300)
    Box(
        modifier.fillMaxSize()
            .background(RadioSurround)
            .pointerInput(Unit) { detectTapGestures { onRoomTap() } }
            .pointerInput(Unit) {
                awaitPointerEventScope {
                    var at: Offset? = null
                    while (true) {
                        val e = awaitPointerEvent(PointerEventPass.Initial)
                        val c = e.changes.firstOrNull() ?: continue
                        if (e.type == PointerEventType.Move && c.type == PointerType.Mouse && !c.pressed && c.position != at) {
                            at = c.position
                            onPointerMove()
                        }
                    }
                }
            },
    ) {
        BoxWithConstraints(
            Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing).padding(horizontal = margin.width, vertical = margin.height),
        ) {
            val w = maxWidth.value
            val h = maxHeight.value
            val a = if (aspect > 0f) aspect else 1f
            // Never upscaled past the largest sprite (rule 1).
            val maxH = RadioRender.WIDTH / max(density.density, 1f) / a
            val p = RadioChrome.place(w, h, a, maxH, topH, stackH, bandFits = bandAllowed && bandH <= h - topH, floor = floor)
            val target = if (chromeShown) p.shown ?: p.faded else p.faded
            val x by animateFloatAsState(target.x, spec, label = "set-x")
            val y by animateFloatAsState(target.y, spec, label = "set-y")
            val sw by animateFloatAsState(target.w, spec, label = "set-w")
            val sh by animateFloatAsState(target.h, spec, label = "set-h")
            // The room: a soft pool of light under the set.
            Canvas(Modifier.fillMaxSize()) {
                val k = density.density
                val cx = (x + sw / 2) * k
                val cy = (y + sh) * k
                val r = max(sw * 0.8f * k, 1f)
                drawOval(
                    Brush.radialGradient(listOf(RadioPool, RadioPool.copy(alpha = 0f)), Offset(cx, cy), r),
                    topLeft = Offset(cx - r, cy - sw * 0.25f * k),
                    size = androidx.compose.ui.geometry.Size(2 * r, sw * 0.5f * k),
                )
            }
            Box(
                Modifier.offset { androidx.compose.ui.unit.IntOffset((x * density.density).roundToInt(), (y * density.density).roundToInt()) }.size(sw.dp, sh.dp)
                    // Under the floor with the chrome shown, the set steps out until it fades (rule 4).
                    .alpha(if (chromeShown && p.shown == null) 0f else 1f),
            ) { set(DpSize(sw.dp, sh.dp)) }
            Box(Modifier.fillMaxWidth().onSizeChanged { if (it.height > 0) topH = it.height / density.density }) {
                Fade(chromeShown, reduce) { top() }
            }
            val panelModifier = if (p.side) {
                Modifier.offset {
                    androidx.compose.ui.unit.IntOffset((p.panel.x * density.density).roundToInt(), (max(topH, (h - bandH) / 2) * density.density).roundToInt())
                }.width(p.panel.w.dp)
                    .onSizeChanged { if (it.height > 0) bandH = it.height / density.density }
            } else {
                Modifier.align(Alignment.BottomStart).fillMaxWidth()
                    // A first pass can lay the panel out at almost no width, which measures it absurdly tall (R7d).
                    .onSizeChanged { if (it.height > 0 && w >= 200f) stackH = it.height / density.density }
            }
            Box(panelModifier) { Fade(chromeShown, reduce) { panel() } }
        }
    }
}

/** The chrome fades with opacity (a dissolve, the endorsed Reduce Motion substitute) and leaves composition once hidden,
 *  so a hidden control takes no tap, no focus and no TalkBack node. */
@Composable
private fun Fade(shown: Boolean, reduce: Boolean, content: @Composable () -> Unit) {
    AnimatedVisibility(
        visible = shown,
        enter = fadeIn(if (reduce) snap() else tween(300)),
        exit = fadeOut(if (reduce) snap() else tween(300)),
    ) { content() }
}

/** The options row's frame (§8.1): equal slots, each the row's width over their count and at least 48 dp tall. */
@Composable
internal fun RadioOptionSlots(slots: List<@Composable () -> Unit>, modifier: Modifier = Modifier) {
    Row(modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        for (s in slots) Box(Modifier.weight(1f).heightIn(min = 48.dp), contentAlignment = Alignment.Center) { s() }
    }
}

/**
 * The panel's order (§4.2 rule 4): title and event line, the scrubber with times, the transport, the options row. On a TV
 * ([compact], amended 2026-11-29) the title line, then one row of the transport and the options, so the set keeps the
 * screen: the needle on the dial is the position there, and the tuning knob seeks.
 */
@Composable
internal fun RadioModePanel(
    heading: @Composable () -> Unit,
    scrubber: @Composable () -> Unit,
    transport: @Composable () -> Unit,
    options: @Composable () -> Unit,
    notice: @Composable () -> Unit = {},
    gutter: Dp = 16.dp,
    compact: Boolean = false,
) {
    if (compact) {
        Column(Modifier.fillMaxWidth().padding(horizontal = gutter, vertical = 4.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(16.dp)) { heading() }
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                transport()
                Box(Modifier.weight(1f).padding(start = 24.dp)) { options() }
            }
            notice()
        }
        return
    }
    Column(Modifier.fillMaxWidth().padding(horizontal = gutter, vertical = 8.dp)) {
        heading()
        scrubber()
        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { transport() }
        options()
        notice()
    }
}
