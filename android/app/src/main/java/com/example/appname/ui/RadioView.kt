package com.example.appname.ui

import android.animation.ValueAnimator
import android.content.Context
import android.database.ContentObserver
import android.graphics.Bitmap
import android.graphics.BlendMode
import android.graphics.Paint
import android.graphics.Typeface
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.view.KeyEvent as AndroidKeyEvent
import android.view.accessibility.AccessibilityManager
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Radio
import androidx.compose.material.icons.outlined.Radio
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.focusTarget
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.setProgress
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.semantics.toggleableState
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.core.content.res.ResourcesCompat
import androidx.core.graphics.withScale
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import com.example.appname.R
import com.example.appname.app.AppContainer
import com.example.appname.data.RadioData
import com.example.appname.data.RadioPrefs
import com.example.appname.data.RadioSpec
import com.example.appname.playback.SleepMode
import com.example.appname.playback.SleepState
import com.example.appname.radio.RadioClock
import com.example.appname.radio.RadioEvening
import com.example.appname.radio.RadioLoad
import com.example.appname.radio.Station
import com.example.appname.radio.StationClock
import com.example.appname.together.RoomStatus
import com.example.appname.ui.screens.DisclosureRow
import java.time.Instant
import java.time.LocalTime
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import kotlin.coroutines.cancellation.CancellationException
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

// The period radio on Now Playing (Decision 093, RADIOS-DESIGN §1, §4, §5, §8): the switch, the host that turns the
// player's state into `RadioSpec.State`, and the panel whose every control does one verb the player already has.
// Nothing here starts audio of its own, delays it or mixes into it: the power knob is the player's own play and pause.
// The notification, the lock screen and Android Auto never show it (§4.1 item 7).

/** One verb the player already has (§4.3). */
sealed interface RadioAction {
    data object Toggle : RadioAction
    data class Volume(val v: Double) : RadioAction
    data class Seek(val s: Double) : RadioAction
    data class Station(val i: Int) : RadioAction
    data class Band(val b: String) : RadioAction
    data class Level(val on: Boolean) : RadioAction
    data class Sleep(val v: String) : RadioAction
    data class Preset(val i: Int) : RadioAction
}

/** design-radios.json and the tiles, read from the bundled assets once (§2.8). */
/** Reduce Motion (§5.5): with animations off (animator duration scale 0) the lamp and the swap cut. */
object RadioMotion {
    fun reduce(): Boolean = !ValueAnimator.areAnimatorsEnabled()
}

/** Reduce Motion read live: turning animations off or on while a radio is up changes it at once (§5.5). */
@Composable
internal fun rememberReduceMotion(): Boolean {
    val context = LocalContext.current.applicationContext
    var reduce by remember { mutableStateOf(RadioMotion.reduce()) }
    DisposableEffect(Unit) {
        val observer = object : ContentObserver(Handler(Looper.getMainLooper())) {
            override fun onChange(selfChange: Boolean) { reduce = RadioMotion.reduce() }
        }
        runCatching { context.contentResolver.registerContentObserver(Settings.Global.getUriFor(Settings.Global.ANIMATOR_DURATION_SCALE), false, observer) }
        onDispose { context.contentResolver.unregisterContentObserver(observer) }
    }
    return reduce
}

object RadioAssets {
    @Volatile private var data: RadioData? = null
    @Volatile private var read = false
    @Volatile private var tileSource: RadioTiles? = null
    @Volatile private var faces: RadioType? = null

    fun data(context: Context): RadioData? {
        if (!read) synchronized(this) {
            if (!read) {
                data = runCatching { context.applicationContext.assets.open("design-radios.json").use { it.readBytes().decodeToString() } }
                    .getOrNull()?.let { RadioData.parse(it) }
                read = true
            }
        }
        return data
    }

    fun tiles(context: Context): RadioTiles = tileSource ?: RadioTiles.assets(context).also { tileSource = it }

    fun type(context: Context): RadioType = faces ?: RadioType(
        Typeface.create(Typeface.SANS_SERIF, 600, false),
        runCatching { ResourcesCompat.getFont(context, R.font.big_shoulders_bold) }.getOrNull() ?: Typeface.DEFAULT_BOLD,
        runCatching { ResourcesCompat.getFont(context, R.font.league_gothic_dial) }.getOrNull() ?: Typeface.create(Typeface.SANS_SERIF, 600, false),
        runCatching { ResourcesCompat.getFont(context, R.font.jost_dial) }.getOrNull() ?: Typeface.create(Typeface.SANS_SERIF, 500, false),
    ).also { faces = it }
}

// The stations the Stations band names

/** Tonight and the genre stations, in `stations.json` order with Tonight first (§2.6), read once when a radio needs them. */
object RadioStations {
    data class Loaded(val evening: RadioEvening?, val stations: List<Station>)

    private val _state = MutableStateFlow<Loaded?>(null)
    val state: StateFlow<Loaded?> = _state
    @Volatile private var loading = false

    fun names(l: Loaded?): List<String> =
        if (l == null) emptyList() else (l.evening?.let { listOf("Tonight in ${it.day.year}") } ?: emptyList()) + l.stations.map { it.name }

    fun index(l: Loaded?, liveDay: Boolean, genre: String?): Int? {
        if (l == null) return null
        if (liveDay) return if (l.evening != null) 0 else null
        val i = l.stations.indexOfFirst { it.genre == genre }.takeIf { genre != null && it >= 0 } ?: return null
        return i + if (l.evening != null) 1 else 0
    }

    suspend fun load(container: AppContainer) {
        if (loading || _state.value != null) return
        loading = true
        try {
            val stations = try { container.api.stations() } catch (e: CancellationException) { throw e } catch (e: Exception) { emptyList() }
            val evening = (RadioLoad.load({ container.api.tonight() }, { container.catalog.awaitDb() }, RadioClock.localDate()) as? RadioLoad.Evening)?.evening
            _state.value = Loaded(evening, stations)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            println("[Radio] stations unreachable: ${e.message}")
        } finally {
            loading = false
        }
    }

    /** Turning to a name joins it live (§4.3): a new join, so the radio resolves again (§3.3). */
    suspend fun join(index: Int, container: AppContainer) {
        val l = _state.value ?: return
        val offset = if (l.evening != null) 1 else 0
        if (l.evening != null && index == 0) {
            container.live.tuneIn(l.evening)
        } else {
            val station = l.stations.getOrNull(index - offset) ?: return
            val slots = StationClock.ahead(station.slots, Instant.now())
            container.live.tuneIn(station, slots, StationClock.details(slots, container.catalog.awaitDb()))
        }
    }
}

// The switch (§8)

/** Now Playing's Radio control: Off, Match the air date, the radios. Choosing anything but Off turns the radio on. */
@Composable
fun RadioMenu(modifier: Modifier = Modifier, onOpenChange: (Boolean) -> Unit = {}) {
    val context = LocalContext.current
    val data = remember { RadioAssets.data(context).also { RadioPrefs.init(context) } } ?: return
    val prefs by RadioPrefs.state.collectAsState()
    val choice = RadioSpec.choice(prefs, data)
    val menu = RadioSpec.menu(data)
    var open by remember { mutableStateOf(false) }
    val currentOnOpen by rememberUpdatedState(onOpenChange)
    LaunchedEffect(open) { currentOnOpen(open) }
    Box {
        IconButton(
            onClick = { open = true },
            modifier = modifier.tvFocusMark().semantics {
                contentDescription = "Radio"
                stateDescription = menu.firstOrNull { it.first == choice }?.second ?: "Off"
            },
        ) {
            Icon(if (choice == "off") Icons.Outlined.Radio else Icons.Filled.Radio, contentDescription = null)
        }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            menu.forEach { (value, text) ->
                DropdownMenuItem(
                    text = { Text(text) },
                    onClick = { RadioPrefs.choose(value); open = false },
                    trailingIcon = if (value == choice) ({ Icon(Icons.Filled.Check, contentDescription = null) }) else null,
                    modifier = Modifier.semantics { selected = value == choice },
                )
            }
        }
    }
}

/** Library's foot row (§8.2): "Radio", its state, the same choices disclosed in place. */
@Composable
fun RadioFootRow() {
    val context = LocalContext.current
    val data = remember { RadioAssets.data(context).also { RadioPrefs.init(context) } } ?: return
    val prefs by RadioPrefs.state.collectAsState()
    val choice = RadioSpec.choice(prefs, data)
    val menu = RadioSpec.menu(data)
    var open by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxWidth()) {
        DisclosureRow("Radio", menu.firstOrNull { it.first == choice }?.second ?: "Off", open, Icons.Filled.Radio) { open = !open }
        if (open) menu.forEach { (value, text) ->
            ListItem(
                modifier = Modifier.fillMaxWidth().tvFocusMark()
                    .selectable(selected = value == choice, role = Role.RadioButton) { RadioPrefs.choose(value) },
                leadingContent = { RadioButton(selected = value == choice, onClick = null) },
                headlineContent = { Text(text) },
            )
        }
    }
}

// The host: the player's state as `RadioSpec.State` (§6.1)

/** The device's media volume (`STREAM_MUSIC`), read and followed while the radio shows; null where the TV owns it. */
@Composable
private fun rememberMusicVolume(active: Boolean): State<Double?> {
    val context = LocalContext.current
    val audio = remember { context.getSystemService(AudioManager::class.java) }
    fun read(): Double? {
        val max = audio?.getStreamMaxVolume(AudioManager.STREAM_MUSIC) ?: return null
        if (max <= 0) return null
        return audio.getStreamVolume(AudioManager.STREAM_MUSIC).toDouble() / max
    }
    val volume = remember { mutableStateOf(if (active) read() else null) }
    DisposableEffect(active) {
        if (!active) { volume.value = null; return@DisposableEffect onDispose { } }
        volume.value = read()
        val observer = object : ContentObserver(Handler(Looper.getMainLooper())) {
            override fun onChange(selfChange: Boolean) { volume.value = read() }
        }
        context.contentResolver.registerContentObserver(Settings.System.CONTENT_URI, true, observer)
        onDispose { context.contentResolver.unregisterContentObserver(observer) }
    }
    return volume
}

/** Below this height the radio gives way to the picture (§4.2 item 3). */
val RADIO_MIN_HEIGHT = 240.dp

/**
 * The radio in Now Playing's picture window for what is playing, inside [width] x [height] (it narrows to its own
 * aspect), or [picture] where Radio is off, there is no room, or the data cannot be read.
 */
@Composable
fun NowPlayingRadio(
    width: Dp,
    height: Dp,
    tenFoot: Boolean,
    onExitDown: () -> Unit,
    focus: FocusRequester? = null,
    onFocused: () -> Unit = {},
    /** False in radio mode, where the stage keeps the set above the floor (RADIOS-DESIGN §4.2 rule 7). */
    floor: Boolean = true,
    /** A tap on the set off its controls and its scale: radio mode's chrome wakes (§4.2 rule 2). */
    onWake: () -> Unit = {},
    /** The paired set's width over its height, for the stage that places it. */
    onAspect: (Float) -> Unit = {},
    picture: @Composable () -> Unit,
) {
    val context = LocalContext.current
    val base = remember { RadioAssets.data(context).also { RadioPrefs.init(context) } }
    val prefs by RadioPrefs.state.collectAsState()
    if (base == null || !prefs.on) { picture(); return }
    val data = remember(base, tenFoot, height) { if (tenFoot) base.tenFoot(height.value.toDouble(), TEN_FOOT_FLOOR_DP) else base }
    val container = LocalAppContainer.current
    val engine = container.playback
    val now by engine.state.collectAsState()
    val liveDay by container.live.day.collectAsState()
    val liveGenre by container.live.station.collectAsState()
    val leveling by engine.leveling.collectAsState()
    val room by container.together.status.collectAsState()
    val loaded by RadioStations.state.collectAsState()
    val audio = remember { context.getSystemService(AudioManager::class.java) }
    val settable = !tenFoot && audio != null && !audio.isVolumeFixed
    val volume by rememberMusicVolume(active = settable)
    val powerSave = remember { context.getSystemService(PowerManager::class.java)?.isPowerSaveMode == true }
    val haptics = rememberHaptics()
    val scope = rememberCoroutineScope()
    var band by remember { mutableStateOf("episode") }
    var started by remember { mutableStateOf<String?>(null) }
    var clock by remember { mutableStateOf(LocalTime.now()) }

    val session = liveDay?.let { "tonight:${it.evening}" } ?: liveGenre?.let { "station:$it" }
    val episode = now.episode
    fun item(): RadioSpec.Item {
        var it = RadioSpec.Item(date = episode?.airDate)
        if (session != null) {
            val held = RadioPrefs.held
            it = if (held != null && held.first == session) it.copy(held = RadioSpec.Item.Held(held.second, held.third))
            else liveDay?.let { d -> it.copy(year = d.year.toIntOrNull()) } ?: it
        }
        return it
    }
    // A live session resolves once, when the person joins (§3.3).
    if (session == null) RadioPrefs.held = null
    else if (RadioPrefs.held?.first != session) {
        val p = RadioSpec.pairRadio(data, RadioSpec.Item(date = episode?.airDate, year = liveDay?.year?.toIntOrNull()), prefs)
        RadioPrefs.held = Triple(session, p.radio, p.year)
    }
    val pairing = RadioSpec.pairRadio(data, item(), prefs)
    val radio = data.radios[pairing.radio]
    if (radio == null) { picture(); return }
    val h = min(height.value, width.value / radio.aspect.toFloat())
    if (floor && h < RADIO_MIN_HEIGHT.value && !tenFoot) { picture(); return }
    val currentOnAspect by rememberUpdatedState(onAspect)
    LaunchedEffect(radio.id) { currentOnAspect(radio.aspect.toFloat()) }

    LaunchedEffect(Unit) { RadioStations.load(container) }
    LaunchedEffect(pairing.radio) { RadioPrefs.shown(pairing.radio) }
    val firstRadio = remember { arrayOf<String?>(null) }
    LaunchedEffect(pairing.radio) {
        if (firstRadio[0] != null && firstRadio[0] != pairing.radio) haptics(Haptic.Selection)
        firstRadio[0] = pairing.radio
    }
    val sounding = now.isPlaying
    LaunchedEffect(sounding, episode?.id) { if (sounding) started = episode?.id }
    // The clock radio's hands move on the minute, and nothing else ticks (§7.4); never while the app is in the background.
    val hasClock = radio.controls.any { it.kind == "clock" }
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    LaunchedEffect(hasClock) {
        if (!hasClock) return@LaunchedEffect
        lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while (true) {
                clock = LocalTime.now()
                delay((60 - clock.second) * 1000L)
            }
        }
    }

    val phase = when {
        episode == null -> RadioSpec.Phase.Idle
        now.failed -> RadioSpec.Phase.Error
        !now.playWhenReady -> RadioSpec.Phase.Paused
        now.buffering -> if (started == episode.id) RadioSpec.Phase.Buffering else RadioSpec.Phase.Loading
        else -> RadioSpec.Phase.Playing
    }
    // The lamp warms with the real load: the buffer is read again while it fills, and only then (§6.2, §7.4).
    LaunchedEffect(phase) {
        if (phase != RadioSpec.Phase.Loading && phase != RadioSpec.Phase.Buffering) return@LaunchedEffect
        while (true) { delay(500); engine.refresh() }
    }
    val step = if (powerSave) 5.0 else 1.0
    val names = RadioStations.names(loaded)
    val sleep = when (val s = now.sleep) {
        is SleepState.Armed -> when (val m = s.mode) {
            SleepMode.EndOfEpisode -> RadioSpec.Sleep("end", null, now.fade.toDouble())
            is SleepMode.Minutes -> RadioSpec.Sleep(m.minutes.toString(), now.sleepRemainingMs?.let { kotlin.math.ceil(it / 1000.0) }, now.fade.toDouble())
        }
        else -> RadioSpec.Sleep("off", null, now.fade.toDouble())
    }
    val state = RadioSpec.State(
        phase = phase,
        online = !now.offline,
        position = floor(now.positionMs / 1000.0 / step) * step,
        duration = (now.durationMs / 1000.0).takeIf { it > 0 } ?: episode?.lengthSeconds,
        ahead = floor(now.aheadMs / 1000.0),
        band = if (radio.controls.any { it.verb == "band" }) band else "episode",
        live = session != null,
        stations = names.ifEmpty { null },
        station = RadioStations.index(loaded, liveDay != null, liveGenre),
        volume = if (settable) volume else null,
        caps = RadioSpec.Caps(volumeSettable = settable, levelAvailable = true, remote = now.remote, guest = (room as? RoomStatus.In)?.isHost == false),
        level = leveling,
        sleep = sleep,
        clockH = clock.hour,
        clockM = clock.minute,
        year = pairing.year,
    )
    val act: (RadioAction) -> Unit = { a ->
        when (a) {
            RadioAction.Toggle -> engine.togglePlay()
            is RadioAction.Volume -> audio?.let { am ->
                val max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
                am.setStreamVolume(AudioManager.STREAM_MUSIC, (a.v.coerceIn(0.0, 1.0) * max).roundToInt(), 0)
            }
            is RadioAction.Seek -> engine.seekTo((a.s * 1000).toLong())
            is RadioAction.Station -> scope.launch { RadioStations.join(a.i, container) }
            is RadioAction.Band -> band = a.b
            is RadioAction.Level -> engine.setLeveling(a.on)
            is RadioAction.Sleep -> when (a.v) {
                "off" -> engine.setSleep(null)
                "end" -> engine.setSleep(SleepMode.EndOfEpisode)
                else -> a.v.toIntOrNull()?.let { engine.setSleep(SleepMode.Minutes(it)) }
            }
            is RadioAction.Preset -> if (a.i == 0) band = "episode" else scope.launch { RadioStations.join(a.i - 1, container) }
        }
    }
    val reduce = rememberReduceMotion()
    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
        Crossfade(targetState = pairing.radio, animationSpec = if (reduce || powerSave) snap() else tween(data.numbers.swapMs.toInt()), label = "radio") { id ->
            val r = data.radios[id] ?: return@Crossfade
            val hh = min(height.value, width.value / r.aspect.toFloat())
            val spec = RadioSpec.radioSpec(data, id, state.copy(band = if (r.controls.any { it.verb == "band" }) band else "episode")) ?: return@Crossfade
            RadioPanel(
                data, r, spec, state, tenFoot, onExitDown, focus, onFocused, act, haptics, cut = reduce || powerSave, onWake = onWake,
                modifier = Modifier.size((hh * r.aspect.toFloat()).dp, hh.dp),
            )
        }
    }
}

/** The smallest printed scale word at ten feet, in dp: tvOS's 29 pt on a 1080 pt screen, on Android TV's 540 dp. */
private const val TEN_FOOT_FLOOR_DP = 15.0

// The panel: the drawing and its real controls (§5)

/** The turning rules of §5.1, for one radio: drags, detents, taps and steps, each ending in one [RadioAction]. */
private class RadioTurner(
    val data: RadioData,
    val radio: RadioData.Radio,
    private val spec: () -> RadioSpec.Out,
    private val state: () -> RadioSpec.State,
    private val act: (RadioAction) -> Unit,
    private val haptic: (Haptic) -> Unit,
) {
    val overrides = mutableStateMapOf<String, Double>()
    var needle by mutableStateOf<Double?>(null)
    private var dragging = false
    private var dragOn: Boolean? = null
    private var dragMark: Double? = null

    fun role(c: RadioData.Control): RadioSpec.Role =
        if (c.kind == "button") spec().buttons[c.id]?.role ?: RadioSpec.Role.Trim else spec().controls[c.id]?.role ?: RadioSpec.Role.Trim

    val interactive: List<RadioData.Control> get() = radio.controls.filter { role(it) == RadioSpec.Role.Control }

    fun begin(c: RadioData.Control) {
        dragging = true
        dragOn = spec().controls[c.id]?.detent == "on"
        dragMark = null
    }

    fun end(c: RadioData.Control) {
        dragging = false
        overrides.remove(c.id)
        needle = null
    }

    private fun isPower(c: RadioData.Control) = c.verb == "power-volume" || c.verb == "power"

    private fun detentNear(c: RadioData.Control, deg: Double) = c.detents.minByOrNull { abs(it.deg - deg) }

    fun setDeg(c: RadioData.Control, deg: Double, commit: Boolean, slow: Boolean): Double {
        val o = spec().controls[c.id] ?: return deg
        if (c.verb == "tune") {
            val turns = 360 * (c.turns ?: 1.0)
            val d = deg.coerceIn(0.0, turns)
            tune(d / turns, commit, slow)
            overrides[c.id] = d
            return d
        }
        if (isPower(c)) {
            val off = c.detentDeg("off") ?: -150.0
            val on = c.detentDeg("on") ?: -120.0
            val d = deg.coerceIn(off, c.range?.second ?: on)
            val wasOn = o.detent == "on"
            val nowOn = d > (off + on) / 2
            if (o.label != "Power and volume") {
                overrides[c.id] = if (nowOn) on else off
                if (commit && nowOn != wasOn) { haptic(Haptic.Light); act(RadioAction.Toggle) }
                return d
            }
            overrides[c.id] = d
            if (nowOn != (dragOn ?: wasOn)) { dragOn = nowOn; haptic(Haptic.Light); act(RadioAction.Toggle) }
            val range = c.range
            if (nowOn && range != null && d >= range.first) act(RadioAction.Volume((d - range.first) / (range.second - range.first)))
            return d
        }
        if (c.detents.isEmpty()) return deg
        val d = deg.coerceIn(c.detents.minOf { it.deg }, c.detents.maxOf { it.deg })
        val near = detentNear(c, d)
        if (near != null && dragMark != near.deg) { dragMark = near.deg; if (dragging) haptic(Haptic.Selection) }
        if (commit) near?.deg?.let { overrides[c.id] = it } else overrides[c.id] = d
        if (commit && near != null && near.value != o.detent) commitDetent(c, near.value)
        return d
    }

    /** The needle to a point of the scale: a seek (by the minute, by the second when slow) or a station (§5.1). */
    fun tune(t: Double, commit: Boolean, slow: Boolean) {
        val sp = spec()
        if (sp.scale.band == "stations") {
            val marks = sp.scale.marks
            if (marks.isEmpty()) return
            val i = marks.indices.minBy { abs(marks[it].at - t) }
            if (needle != marks[i].at && dragging) haptic(Haptic.Selection)
            needle = marks[i].at
            if (commit) act(RadioAction.Station(i))
            return
        }
        val dur = state().duration ?: 0.0
        if (dur <= 0) return
        var s = t * dur
        if (!slow) s = (s / 60).roundToInt() * 60.0
        s = s.coerceIn(0.0, dur)
        val minute = floor(s / 60)
        if (dragMark != minute && dragging) { dragMark = minute; haptic(Haptic.Selection) }
        needle = s / dur
        if (commit) act(RadioAction.Seek(s))
    }

    private fun commitDetent(c: RadioData.Control, v: String) {
        haptic(Haptic.Selection)
        when (c.verb) {
            "band" -> act(RadioAction.Band(v))
            "tone" -> act(RadioAction.Level(v == "on"))
            "sleep" -> act(RadioAction.Sleep(v))
        }
    }

    /** One step (§5.1): a detent, 30 s (a minute when big) on seek, 5% on volume, one station. */
    fun step(c: RadioData.Control, dir: Int, big: Boolean) {
        val o = spec().controls[c.id] ?: return
        if (o.role != RadioSpec.Role.Control) return
        val st = state()
        if (isPower(c)) {
            if (o.label != "Power and volume") { if ((dir > 0) != (o.detent == "on")) { haptic(Haptic.Light); act(RadioAction.Toggle) }; return }
            if (o.detent == "off") { if (dir > 0) { haptic(Haptic.Light); act(RadioAction.Toggle) }; return }
            val cur = o.number ?: 1.0
            val v = cur + dir * data.numbers.volumeStep
            if (v < 0.001 && dir < 0 && cur <= data.numbers.volumeStep + 1e-9) { haptic(Haptic.Light); act(RadioAction.Toggle); return }
            act(RadioAction.Volume(v.coerceIn(0.0, 1.0)))
        } else if (c.verb == "tune") {
            if (spec().scale.band == "stations") {
                val n = st.stations?.size ?: 0
                haptic(Haptic.Selection)
                act(RadioAction.Station(((o.number ?: -1.0).toInt() + dir).coerceIn(0, max(0, n - 1))))
            } else {
                val dur = st.duration ?: 0.0
                act(RadioAction.Seek((st.position + dir * (if (big) 60.0 else 30.0)).coerceIn(0.0, dur)))
            }
        } else if (c.detents.isNotEmpty()) {
            val i = c.detents.indexOfFirst { it.value == o.detent }.coerceAtLeast(0)
            val j = (i + dir).coerceIn(0, c.detents.size - 1)
            if (j != i) commitDetent(c, c.detents[j].value)
        }
    }

    /** The single-pointer alternative (WCAG 2.2 §2.5.7): power toggles, a band or tone flips, sleep steps, a button presses. */
    fun tap(c: RadioData.Control) {
        if (c.kind == "button") {
            if (spec().buttons[c.id]?.role != RadioSpec.Role.Control) return
            haptic(Haptic.Selection)
            act(RadioAction.Preset(c.index))
            return
        }
        val o = spec().controls[c.id] ?: return
        if (o.role != RadioSpec.Role.Control) return
        when (c.verb) {
            "power-volume", "power" -> { haptic(Haptic.Light); act(RadioAction.Toggle) }
            "band", "tone" -> c.detents.firstOrNull { it.value != o.detent }?.let { commitDetent(c, it.value) }
            "sleep" -> step(c, 1, big = false)
        }
    }

    /** A tap on the dial's scale moves the needle there (§5.1); [x], [y] in the radio's units. False when it missed. */
    fun tapScale(x: Double, y: Double): Boolean {
        val sc = radio.scale ?: return false
        val tc = radio.controls.firstOrNull { it.verb == "tune" } ?: return false
        if (spec().controls[tc.id]?.role != RadioSpec.Role.Control) return false
        var t: Double? = null
        if (sc.shape == "line") {
            if (abs(y - sc.from[1]) <= 70 && x >= sc.from[0] - 30 && x <= sc.to[0] + 30) t = (x - sc.from[0]) / (sc.to[0] - sc.from[0])
        } else if (abs(hypot(x - sc.c[0], y - sc.c[1]) - sc.r) <= 80) {
            val a = Math.toDegrees(atan2(x - sc.c[0], -(y - sc.c[1])))
            if (a >= sc.fromDeg - 8 && a <= sc.toDeg + 8) t = (a - sc.fromDeg) / (sc.toDeg - sc.fromDeg)
        }
        tune((t ?: return false).coerceIn(0.0, 1.0), commit = true, slow = true)
        needle = null
        return true
    }

    /** The control under a touch: inside its hit area (floored at a 44 dp target), the nearest center winning (§2.5). */
    fun hit(p: Offset, k: Float, floorPx: Float): RadioData.Control? = interactive.mapNotNull { c ->
        val cx = (c.at[0] * k).toFloat()
        val cy = (c.at[1] * k).toFloat()
        val inside = if (c.kind == "button") {
            abs(p.x - cx) <= max((c.w * k).toFloat(), 2 * floorPx) / 2 && abs(p.y - cy) <= max((c.h * k).toFloat(), 2 * floorPx) / 2
        } else {
            hypot(p.x - cx, p.y - cy) <= max(((c.hitR ?: c.r) * k).toFloat(), floorPx)
        }
        if (inside) c to hypot(p.x - cx, p.y - cy) else null
    }.minByOrNull { it.second }?.first

    /** A knob's place as a range, for TalkBack's slider (§5.2). */
    fun range(c: RadioData.Control): ClosedFloatingPointRange<Float> = when {
        c.verb == "tune" -> 0f..(360 * (c.turns ?: 1.0)).toFloat()
        isPower(c) -> (c.detentDeg("off") ?: -150.0).toFloat()..(c.range?.second ?: c.detentDeg("on") ?: 0.0).toFloat()
        c.detents.isNotEmpty() -> c.detents.minOf { it.deg }.toFloat()..c.detents.maxOf { it.deg }.toFloat()
        else -> 0f..1f
    }
}

@Composable
private fun RadioPanel(
    data: RadioData,
    radio: RadioData.Radio,
    spec: RadioSpec.Out,
    state: RadioSpec.State,
    tenFoot: Boolean,
    onExitDown: () -> Unit,
    focus: FocusRequester?,
    onFocused: () -> Unit,
    act: (RadioAction) -> Unit,
    haptics: (Haptic) -> Unit,
    cut: Boolean,
    modifier: Modifier = Modifier,
    onWake: () -> Unit = {},
) {
    val context = LocalContext.current
    val currentWake by rememberUpdatedState(onWake)
    val density = LocalDensity.current
    val dark = MaterialTheme.colorScheme.surface.luminance() < 0.5f
    val look = RadioLook(dark = dark, plain = rememberHighContrastText(context))
    val currentSpec by rememberUpdatedState(spec)
    val currentState by rememberUpdatedState(state)
    val currentAct by rememberUpdatedState(act)
    val currentHaptics by rememberUpdatedState(haptics)
    val turner = remember(radio.id) {
        RadioTurner(data, radio, { currentSpec }, { currentState }, { currentAct(it) }, { currentHaptics(it) })
    }
    val lamp by animateFloatAsState(spec.lamp.level.toFloat(), if (cut) snap() else tween(spec.lamp.fadeMs.toInt()), label = "lamp")
    var lifted by remember { mutableStateOf<String?>(null) }
    var tvIndex by remember { mutableIntStateOf(0) }
    var tvFocused by remember { mutableStateOf(false) }
    var lastRepeat by remember { mutableDoubleStateOf(0.0) }

    Box(modifier) {
        val liftedId = if (tenFoot) (if (tvFocused) turner.interactive.getOrNull(tvIndex)?.id else null) else lifted
        // §2.9: a radio the render index names, with its sprites bundled, is stacked from them; any other is drawn.
        val sprites = remember(radio.id) { RadioSprites.layout(context, radio.id) }
        if (sprites != null) RadioSpriteStack(data, radio, sprites, spec, look, lamp, turner.overrides, turner.needle, liftedId)
        else RadioDrawing(data, radio, spec, look, lamp, turner, liftedId, context)
        val sizeState = remember { mutableStateOf(androidx.compose.ui.unit.IntSize.Zero) }
        Box(
            Modifier.fillMaxSize()
                .onSizeChanged { sizeState.value = it }
                .pointerInput(radio.id, tenFoot) {
                    if (tenFoot) return@pointerInput
                    val floorPx = 22.dp.toPx()
                    val slop = 5.dp.toPx()
                    awaitEachGesture {
                        val k = size.width / radio.viewBox[0].toFloat()
                        val down = awaitFirstDown(requireUnconsumed = false)
                        val c = turner.hit(down.position, k, floorPx)
                        if (c == null) {
                            val up = waitForUpOrCancellation()
                            if (up != null && (up.position - down.position).getDistance() < slop) {
                                if (!turner.tapScale((up.position.x / k).toDouble(), (up.position.y / k).toDouble())) currentWake()
                            }
                            return@awaitEachGesture
                        }
                        down.consume()
                        turner.begin(c)
                        val startDeg = currentSpec.controls[c.id]?.deg ?: 0.0
                        var moved = false
                        var rotary = false
                        var angle = 0.0
                        var base = startDeg
                        var cur: Double? = null
                        var slow = false
                        var lastT = down.uptimeMillis
                        var lastP = down.position
                        val cx = (c.at[0] * k).toFloat()
                        val cy = (c.at[1] * k).toFloat()
                        while (true) {
                            val ev = awaitPointerEvent()
                            val ch = ev.changes.firstOrNull { it.id == down.id } ?: break
                            if (!ch.pressed) { ch.consume(); break }
                            ch.consume()
                            if (c.kind == "button") continue
                            val dx = ch.position.x - down.position.x
                            val dy = ch.position.y - down.position.y
                            if (!moved && hypot(dx, dy) < slop) continue
                            val ang = Math.toDegrees(atan2((ch.position.x - cx).toDouble(), -(ch.position.y - cy).toDouble()))
                            if (!moved) {
                                moved = true
                                val far = hypot(ch.position.x - cx, ch.position.y - cy) > c.r * k * 0.3
                                // A thumbwheel or a toggle moves by vertical drag only (§5).
                                rotary = c.kind == "knob" && far && abs(dx) > abs(dy) * 0.6
                                angle = ang
                                base = startDeg
                            }
                            val deg = if (rotary) {
                                var delta = ang - angle
                                if (delta > 180) delta -= 360 else if (delta < -180) delta += 360
                                base += delta
                                angle = ang
                                base
                            } else {
                                startDeg - (dy / density.density) * (360.0 / 200.0)
                            }
                            val dt = max(1L, ch.uptimeMillis - lastT) / 1000.0
                            slow = hypot(ch.position.x - lastP.x, ch.position.y - lastP.y) / density.density / dt < data.numbers.slowDragPtS
                            lastT = ch.uptimeMillis
                            lastP = ch.position
                            cur = turner.setDeg(c, deg, commit = false, slow = slow)
                        }
                        if (!moved) turner.tap(c) else turner.setDeg(c, cur ?: startDeg, commit = true, slow = slow)
                        turner.end(c)
                    }
                },
        ) {
            val k = sizeState.value.width / radio.viewBox[0].toFloat()
            if (tenFoot) {
                // Ten feet (§10.3): the radio is one focus stop above the transport; Up and Down walk its controls (Down past
                // the last returns to Pause), Left and Right turn the lit one a step, Select presses it.
                val list = turner.interactive
                val current = list.getOrNull(tvIndex)
                Box(
                    Modifier.fillMaxSize()
                        .onFocusChanged { tvFocused = it.isFocused; if (it.isFocused) onFocused() }
                        .onKeyEvent { e ->
                            if (e.type != KeyEventType.KeyDown) return@onKeyEvent false
                            val repeat = e.nativeKeyEvent.repeatCount > 0
                            when (e.key) {
                                Key.DirectionLeft, Key.DirectionRight -> {
                                    val t = e.nativeKeyEvent.eventTime.toDouble()
                                    if (!repeat || t - lastRepeat >= 300) {
                                        lastRepeat = t
                                        current?.let { turner.step(it, if (e.key == Key.DirectionRight) 1 else -1, big = false) }
                                    }
                                    true
                                }
                                Key.DirectionUp -> { tvIndex = max(0, tvIndex - 1); true }
                                Key.DirectionDown -> { if (tvIndex >= list.size - 1) onExitDown() else tvIndex++; true }
                                Key.DirectionCenter, Key.Enter, Key.NumPadEnter -> { current?.let { turner.tap(it) }; true }
                                else -> false
                            }
                        }
                        .then(if (focus != null) Modifier.focusRequester(focus) else Modifier)
                        // A focus target, not focusable(): focusable() brings itself into view, and on a radio scrolled
                        // half off the top that request collapsed M3's ModalBottomSheet on the Google TV (2026-11-29);
                        // the host scrolls it into view instead (onFocused).
                        .focusTarget()
                        .controlSemantics(current, turner, currentSpec, currentState, fallback = spec.label),
                )
            } else if (k > 0) {
                for (c in radio.controls) {
                    if (turner.role(c) == RadioSpec.Role.Trim) continue
                    val isButton = c.kind == "button"
                    val floor = 22.dp
                    val w = if (isButton) max((c.w * k / density.density).toFloat(), 44f).dp else (max(((c.hitR ?: c.r) * k / density.density).toFloat(), floor.value) * 2).dp
                    val hgt = if (isButton) max((c.h * k / density.density).toFloat(), 44f).dp else w
                    val wPx = with(density) { w.toPx() }
                    val hPx = with(density) { hgt.toPx() }
                    Box(
                        Modifier
                            .offset { IntOffset((c.at[0] * k - wPx / 2).roundToInt(), (c.at[1] * k - hPx / 2).roundToInt()) }
                            .size(w, hgt)
                            .onFocusChanged { if (it.isFocused) lifted = c.id else if (lifted == c.id) lifted = null }
                            .onKeyEvent { e -> e.type == KeyEventType.KeyDown && key(turner, c, e.nativeKeyEvent.keyCode) }
                            .focusable(turner.role(c) == RadioSpec.Role.Control)
                            .controlSemantics(c, turner, currentSpec, currentState, fallback = spec.label),
                    )
                }
            }
        }
    }
}

/** Arrow keys turn the focused knob a step, Page keys a minute, Home and End to the ends, Space or Enter presses (§5.1). */
private fun key(t: RadioTurner, c: RadioData.Control, code: Int): Boolean {
    if (c.kind == "button") {
        if (code == AndroidKeyEvent.KEYCODE_SPACE || code == AndroidKeyEvent.KEYCODE_ENTER) { t.tap(c); return true }
        return false
    }
    when (code) {
        AndroidKeyEvent.KEYCODE_DPAD_RIGHT, AndroidKeyEvent.KEYCODE_DPAD_UP -> t.step(c, 1, big = false)
        AndroidKeyEvent.KEYCODE_DPAD_LEFT, AndroidKeyEvent.KEYCODE_DPAD_DOWN -> t.step(c, -1, big = false)
        AndroidKeyEvent.KEYCODE_PAGE_UP -> t.step(c, 1, big = true)
        AndroidKeyEvent.KEYCODE_PAGE_DOWN -> t.step(c, -1, big = true)
        AndroidKeyEvent.KEYCODE_MOVE_HOME -> t.step(c, -1_000_000, big = false)
        AndroidKeyEvent.KEYCODE_MOVE_END -> t.step(c, 1_000_000, big = false)
        AndroidKeyEvent.KEYCODE_SPACE, AndroidKeyEvent.KEYCODE_ENTER -> if (c.verb == "power-volume" || c.verb == "power") t.tap(c)
        else -> return false
    }
    return true
}

/** Each knob one adjustable element, each button a radio button, each readout a value (§5.2). */
/** What TalkBack's actions menu calls a tuning knob's two big steps: a station on the dial, a minute on a recording. */
internal fun tuneActionLabels(band: String): Pair<String, String> =
    if (band == "stations") "Next station" to "Previous station" else "Forward a minute" to "Back a minute"

private fun Modifier.controlSemantics(
    c: RadioData.Control?,
    t: RadioTurner,
    spec: RadioSpec.Out,
    state: RadioSpec.State,
    fallback: String,
): Modifier = semantics {
    if (c == null) { contentDescription = fallback; return@semantics }
    val o = spec.controls[c.id]
    val b = spec.buttons[c.id]
    when {
        c.kind == "button" && b != null -> {
            contentDescription = b.text ?: ""
            role = Role.RadioButton
            selected = b.down
            if (b.role == RadioSpec.Role.Control) onClick { t.tap(c); true }
        }
        o == null -> contentDescription = fallback
        o.role == RadioSpec.Role.Readout || c.kind == "eye" || c.kind == "clock" -> {
            contentDescription = o.label ?: ""
            stateDescription = if (c.kind == "clock") clockText(state) else o.valueText ?: ""
        }
        (c.verb == "power-volume" || c.verb == "power") && o.label != "Power and volume" -> {
            contentDescription = o.label ?: "Power"
            stateDescription = o.valueText ?: ""
            role = Role.Switch
            toggleableState = ToggleableState(o.detent == "on")
            onClick { t.tap(c); true }
        }
        else -> {
            contentDescription = o.label ?: ""
            stateDescription = o.valueText ?: ""
            val r = t.range(c)
            val cur = (o.deg ?: 0.0).toFloat().coerceIn(r.start, r.endInclusive)
            progressBarRangeInfo = ProgressBarRangeInfo(cur, r)
            // TalkBack's swipe asks for a value a little up or down; the knob answers with its own step (§5.2).
            setProgress { target -> t.step(c, if (target >= cur) 1 else -1, big = false); true }
            if (c.verb != "tune") onClick { t.tap(c); true }
            else {
                val (next, previous) = tuneActionLabels(spec.scale.band)
                customActions = listOf(
                    CustomAccessibilityAction(next) { t.step(c, 1, big = true); true },
                    CustomAccessibilityAction(previous) { t.step(c, -1, big = true); true },
                )
            }
        }
    }
}

/**
 * Android's high-contrast text setting, live, as the radio's plain look (§7.2): the platform's listener on API 36, the
 * secure setting read and observed below it.
 */
@Composable
private fun rememberHighContrastText(context: Context): Boolean {
    val app = context.applicationContext
    val am = remember { app.getSystemService(AccessibilityManager::class.java) }
    fun read(): Boolean =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.BAKLAVA) am?.isHighContrastTextEnabled == true
        else runCatching { Settings.Secure.getInt(app.contentResolver, "high_text_contrast_enabled", 0) == 1 }.getOrDefault(false)
    var on by remember { mutableStateOf(read()) }
    DisposableEffect(Unit) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.BAKLAVA && am != null) {
            val listener = AccessibilityManager.HighContrastTextStateChangeListener { on = it }
            am.addHighContrastTextStateChangeListener(app.mainExecutor, listener)
            onDispose { am.removeHighContrastTextStateChangeListener(listener) }
        } else {
            val observer = object : ContentObserver(Handler(Looper.getMainLooper())) {
                override fun onChange(selfChange: Boolean) { on = read() }
            }
            runCatching { app.contentResolver.registerContentObserver(Settings.Secure.getUriFor("high_text_contrast_enabled"), false, observer) }
            onDispose { app.contentResolver.unregisterContentObserver(observer) }
        }
    }
    return on
}

private fun clockText(state: RadioSpec.State): String =
    DateTimeFormatter.ofLocalizedTime(FormatStyle.SHORT).format(LocalTime.of(state.clockH, state.clockM))

/** The drawing: the body painted once per size and look off the main thread, the live parts over it on change only. */
@Composable
private fun RadioDrawing(
    data: RadioData,
    radio: RadioData.Radio,
    spec: RadioSpec.Out,
    look: RadioLook,
    lamp: Float,
    turner: RadioTurner,
    lifted: String?,
    context: Context,
) {
    val layers = radio.layers
    val lampAt = layers.indexOfFirst { it.kind == "lamp" }.let { if (it < 0) layers.size else it }
    val scaleAt = layers.indexOfFirst { it.kind == "scale" }.let { if (it < 0) layers.size else it }
    val first = min(lampAt, scaleAt)
    val second = max(lampAt, scaleAt)
    var px by remember { mutableStateOf(androidx.compose.ui.unit.IntSize.Zero) }
    val tiles = remember { RadioAssets.tiles(context) }
    val type = remember { RadioAssets.type(context) }
    val bodies by produceState<List<Bitmap>?>(null, radio.id, look, px) {
        value = null
        if (px.width <= 0 || px.height <= 0) return@produceState
        value = withContext(Dispatchers.Default) {
            listOf(0 until first, (first + 1) until second, (second + 1) until layers.size).map {
                RadioPainter.body(data, radio, look, tiles, type, it, px.width, px.height)
            }
        }
    }
    val painter = remember(radio.id, look, px) { RadioPainter(data, radio, look, tiles, type, if (px.width > 0) px.width / radio.viewBox[0].toFloat() else 1f) }
    val overrides = turner.overrides
    val needleOverride = turner.needle
    Canvas(
        Modifier.fillMaxSize()
            .onSizeChanged { px = it }
            .clearAndSetSemantics { contentDescription = spec.label; role = Role.Image },
    ) {
        val b = bodies ?: return@Canvas
        drawIntoCanvas { c ->
            val cv = c.nativeCanvas
            val kx = size.width / radio.viewBox[0].toFloat()
            val ky = size.height / radio.viewBox[1].toFloat()
            fun live(block: (android.graphics.Canvas) -> Unit) {
                cv.withScale(kx, ky) { block(this) }
            }
            fun at(i: Int) {
                val l = layers.getOrNull(i) ?: return
                if (l.kind == "lamp" && lamp > 0.001f) {
                    live {
                        it.saveLayerAlpha(null, (lamp * 255).roundToInt())
                        painter.lampSpill(it, l)
                        it.restore()
                        it.saveLayer(null, Paint().apply { alpha = (lamp * 255).roundToInt(); blendMode = BlendMode.SCREEN })
                        painter.lampHalo(it, l)
                        it.restore()
                    }
                } else if (l.kind == "scale") {
                    live { painter.scale(it, l, spec.scale.marks, needleOverride ?: spec.needle) }
                }
            }
            cv.drawBitmap(b[0], 0f, 0f, null)
            at(first)
            cv.drawBitmap(b[1], 0f, 0f, null)
            at(second)
            cv.drawBitmap(b[2], 0f, 0f, null)
            live {
                for (ctl in radio.controls) {
                    val out = spec.controls[ctl.id]
                    painter.control(
                        it, ctl, overrides[ctl.id] ?: out?.deg ?: 0.0, spec.buttons[ctl.id]?.down == true,
                        if (ctl.kind == "eye") spec.eye else null, if (ctl.kind == "clock") spec.clockHands else null, lifted == ctl.id,
                    )
                }
            }
        }
    }
}
