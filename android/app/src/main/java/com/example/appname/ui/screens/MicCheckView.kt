package com.example.appname.ui.screens

import android.provider.Settings
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.dp
import com.example.appname.plays.AudioRoute
import com.example.appname.plays.LiveAudio
import com.example.appname.plays.MicCheckState
import com.example.appname.ui.recordButtonColors
import com.example.appname.ui.theme.Spacing
import kotlinx.coroutines.delay

// The microphone check as it takes the dock (PLAYS-DESIGN section 4.3 rule 3, Decision 097): the input's name, a moving
// level in ink (red is a take being kept, and nothing here is kept), the route's fact where the app can read it, and one
// way on that waits until the meter has moved. The studio, the Sound part and a reading room's Record share it.

/** The output route, read again while the check is on screen: a headset plugged in or pulled out changes the fact. */
@Composable
fun rememberRoute(audio: LiveAudio, watching: Boolean): State<AudioRoute> {
    val route = remember(audio) { mutableStateOf(audio.outputRoute()) }
    LaunchedEffect(audio, watching) {
        while (watching) {
            route.value = audio.outputRoute()
            delay(500)
        }
    }
    return route
}

/** [route] is null where nobody is asked (a reading room records with no cue played). */
@Composable
fun MicCheckPanel(check: MicCheckState, route: AudioRoute?, onStart: () -> Unit, modifier: Modifier = Modifier) {
    Column(modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
        if (check.name.isNotEmpty()) Text(check.name, style = MaterialTheme.typography.labelMedium, maxLines = 1)
        CheckMeter(check.levels, MaterialTheme.colorScheme.onSurface, Modifier.fillMaxWidth())
        if (route != null) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.S1.dp)) {
                Icon(Icons.Filled.Headphones, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(18.dp))
                Text(
                    if (route == AudioRoute.Headphones) "Headphones on" else "No headphones",
                    style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            if (route == AudioRoute.Speaker) {
                Text("Cues are shown, not played.", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        if (check.silent) MicrophoneRefusal("No sound from this microphone.", centered = true)
        else if (!check.ready) Text("Say a few words.", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Button(onClick = onStart, enabled = check.ready, colors = recordButtonColors()) {
            Icon(Icons.Filled.Mic, contentDescription = null)
            Text("Start recording", Modifier.padding(start = Spacing.S2.dp))
        }
    }
}

@Composable
private fun CheckMeter(levels: List<Float>, ink: androidx.compose.ui.graphics.Color, modifier: Modifier = Modifier) {
    Canvas(modifier.height(28.dp).clearAndSetSemantics {}) {
        val n = 40
        val gap = 2.dp.toPx()
        val w = (size.width - gap * (n - 1)) / n
        val shown = levels.takeLast(n)
        val off = n - shown.size
        for (i in 0 until n) {
            val v = if (i >= off) shown[i - off] else 0f
            val h = maxOf(3.dp.toPx(), size.height * v)
            drawRect(ink, Offset(i * (w + gap), (size.height - h) / 2), Size(w, h))
        }
    }
}

/**
 * A line still open at twice its expected length (PLAYS-DESIGN section 4.7 rule 6): the Stop control wears a ring that pulses,
 * a still, wider one when the person has turned animation off, and says "Press Stop when you finish." to assistive technology.
 */
@Composable
fun Modifier.overrunRing(on: Boolean): Modifier {
    if (!on) return this
    val context = LocalContext.current
    val still = remember { Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f }
    val ink = MaterialTheme.colorScheme.onSurface
    val swell = if (still) 1f else rememberInfiniteTransition(label = "overrun").animateFloat(
        initialValue = 0f, targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(900), RepeatMode.Reverse), label = "overrun-ring",
    ).value
    return this
        .semantics { stateDescription = "Press Stop when you finish."; liveRegion = LiveRegionMode.Polite }
        .drawBehind {
            val grow = (5 + 5 * swell).dp.toPx()
            drawRoundRect(
                ink.copy(alpha = if (still) 0.8f else 0.35f + 0.5f * swell), Offset(-grow, -grow),
                Size(size.width + 2 * grow, size.height + 2 * grow), CornerRadius(minOf(size.width, size.height) / 2 + grow),
                style = Stroke(3.dp.toPx()),
            )
        }
}
