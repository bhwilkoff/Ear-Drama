package com.example.appname.ui.screens

import android.accessibilityservice.AccessibilityServiceInfo
import android.os.SystemClock
import android.view.ViewGroup
import android.view.WindowManager
import android.view.accessibility.AccessibilityManager
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.clickable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.example.appname.data.RadioChrome
import com.example.appname.data.RadioSpec
import com.example.appname.data.labelItem
import com.example.appname.playback.NowPlaying
import com.example.appname.together.RoomStatus
import com.example.appname.ui.EventLine
import com.example.appname.ui.LocalAppContainer
import com.example.appname.ui.LocalIsTelevision
import com.example.appname.ui.NowPlayingArt
import com.example.appname.ui.NowPlayingRadio
import com.example.appname.ui.RadioAssets
import com.example.appname.ui.RadioMenu
import com.example.appname.ui.RadioModePanel
import com.example.appname.ui.RadioModeStage
import com.example.appname.ui.rememberReduceMotion
import com.example.appname.ui.TvSafeHorizontal
import com.example.appname.ui.TvSafeVertical
import com.example.appname.ui.episodeTitle
import com.example.appname.ui.formatAirDate
import com.example.appname.ui.onAnyPress
import com.example.appname.ui.theme.AppTheme
import com.example.appname.ui.theme.RadioInk
import com.example.appname.ui.theme.RadioInkMuted
import com.example.appname.ui.theme.RadioRaised
import com.example.appname.ui.theme.RadioSurround
import com.example.appname.ui.tvFocusMark
import kotlin.math.max

// Radio mode (RADIOS-DESIGN §4.2, §10.1, §10.3; ANDROID-DESIGN §5.5; R7e). The owner, 2026-11-29: "The modern buttons and
// features should fade away when you have turned on the Radio mode ... as if you were gathered around the radio to listen
// like in the 1930s. It should be full screen for whatever screen you are using." A full-screen dialog in the player
// sheet's place: the set whole on the dark room, the system bars hidden with the chrome (immersive, transient bars by
// swipe), the chrome back on a tap off the set's controls, a key or a remote press, and the screen kept on only while it
// shows and plays. On a TV the whole screen is the radio: Back hides the chrome, a second Back leaves.

/** The phase the chrome's holds read (§4.2 rule 3), from the player's state. */
internal fun radioPhase(now: NowPlaying): RadioSpec.Phase = when {
    now.episode == null -> RadioSpec.Phase.Idle
    now.failed -> RadioSpec.Phase.Error
    !now.playWhenReady -> RadioSpec.Phase.Paused
    now.buffering -> RadioSpec.Phase.Buffering
    else -> RadioSpec.Phase.Playing
}

/** TalkBack (touch exploration) and Switch Access, live (rule 3). */
@Composable
private fun rememberAssistive(): Pair<Boolean, Boolean> {
    val context = LocalContext.current
    val am = remember { context.getSystemService(AccessibilityManager::class.java) }
    fun switchAccess(): Boolean = am?.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK)
        ?.any { it.id.contains("switchaccess", ignoreCase = true) } == true
    var talkBack by remember { mutableStateOf(am?.isTouchExplorationEnabled == true) }
    var switches by remember { mutableStateOf(switchAccess()) }
    DisposableEffect(am) {
        if (am == null) return@DisposableEffect onDispose { }
        val touch = AccessibilityManager.TouchExplorationStateChangeListener { talkBack = it }
        val state = AccessibilityManager.AccessibilityStateChangeListener { talkBack = am.isTouchExplorationEnabled; switches = switchAccess() }
        am.addTouchExplorationStateChangeListener(touch)
        am.addAccessibilityStateChangeListener(state)
        onDispose {
            am.removeTouchExplorationStateChangeListener(touch)
            am.removeAccessibilityStateChangeListener(state)
        }
    }
    return talkBack to switches
}

@Composable
internal fun RadioModeScreen(
    onClose: () -> Unit,
    onOpenEpisode: (String) -> Unit,
    onListenTogether: () -> Unit,
) {
    Dialog(
        onDismissRequest = onClose,
        properties = DialogProperties(
            usePlatformDefaultWidth = false,
            decorFitsSystemWindows = false,
            dismissOnBackPress = false,
            dismissOnClickOutside = false,
        ),
    ) {
        val view = LocalView.current
        val window = (view.parent as? DialogWindowProvider)?.window
        DisposableEffect(window) {
            window?.let { w ->
                w.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                w.setDimAmount(0f)
                w.attributes = w.attributes.apply { layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES }
            }
            onDispose { }
        }
        // Radio mode is always the dark room (design-tokens `color.radio`): the chrome's ink on the surround.
        AppTheme(darkTheme = true) {
            val scheme = MaterialTheme.colorScheme.copy(
                primary = RadioInk, onPrimary = RadioSurround, secondary = RadioInk, onSecondary = RadioSurround,
                background = RadioSurround, onBackground = RadioInk, surface = RadioSurround, onSurface = RadioInk,
                onSurfaceVariant = RadioInkMuted, surfaceContainer = RadioRaised, surfaceContainerHigh = RadioRaised,
            )
            MaterialTheme(colorScheme = scheme, typography = MaterialTheme.typography) {
                CompositionLocalProvider(LocalContentColor provides RadioInk) {
                    RadioModeContent(window, onClose, onOpenEpisode, onListenTogether)
                }
            }
        }
    }
}

@Composable
private fun RadioModeContent(
    window: android.view.Window?,
    onClose: () -> Unit,
    onOpenEpisode: (String) -> Unit,
    onListenTogether: () -> Unit,
) {
    val context = LocalContext.current
    val view = LocalView.current
    val container = LocalAppContainer.current
    val engine = container.playback
    val now by engine.state.collectAsState()
    val room by container.together.status.collectAsState()
    val guest = rememberIsRoomGuest()
    val tv = LocalIsTelevision.current
    val data = remember { RadioAssets.data(context) }
    val am = remember { context.getSystemService(AccessibilityManager::class.java) }
    // Rule 2: 4 s, stretched to the person's own accessibility timeout where they set one.
    val idleMs = remember {
        val base = ((data?.numbers?.chromeIdleS ?: 4.0) * 1000).toInt()
        (am?.getRecommendedTimeoutMillis(base, AccessibilityManager.FLAG_CONTENT_CONTROLS or AccessibilityManager.FLAG_CONTENT_ICONS) ?: base).toLong()
    }
    var fader by remember { mutableStateOf(RadioChrome.Fader(idleMs).start(SystemClock.uptimeMillis())) }
    val menus = remember { mutableStateMapOf<String, Boolean>() }
    var focusTop by remember { mutableStateOf(false) }
    var focusPanel by remember { mutableStateOf(false) }
    val (talkBack, switchAccess) = rememberAssistive()
    val reduce = rememberReduceMotion()
    var aspect by remember { mutableFloatStateOf(0.9f) }
    val radioFocus = remember { FocusRequester() }
    val playPause = remember { FocusRequester() }

    val facts = RadioChrome.Facts(
        talkBack = talkBack,
        switchAccess = switchAccess,
        guest = guest,
        phase = radioPhase(now),
        online = !now.offline,
        // On a TV focus is always somewhere and opens on Pause, so it does not hold the chrome there (§4.2 rule 3).
        focusInChrome = (focusTop || focusPanel) && !tv,
        menuOpen = menus.values.any { it },
    )
    val held = RadioChrome.holds(facts)
    val currentHeld by rememberUpdatedState(held)
    fun wake(input: RadioChrome.Input) { fader = fader.wake(input, SystemClock.uptimeMillis()) }

    LaunchedEffect(fader.deadline) {
        val due = fader.deadline ?: return@LaunchedEffect
        kotlinx.coroutines.delay(max(0L, due - SystemClock.uptimeMillis()))
        fader = fader.tick(SystemClock.uptimeMillis(), currentHeld)
    }
    LaunchedEffect(held) { if (held) fader = fader.tick(SystemClock.uptimeMillis(), true) }
    // Hidden chrome takes no focus; on a TV focus stays on the radio, and comes back to Pause with the chrome.
    LaunchedEffect(fader.hidden) {
        if (!tv) return@LaunchedEffect
        withFrameNanos { }
        runCatching { if (fader.hidden) radioFocus.requestFocus() else playPause.requestFocus() }
    }
    // Rule 5: the bars go with the chrome; immersive, the bars back for a moment by a swipe from the edge.
    DisposableEffect(window, fader.hidden) {
        val controller = window?.let { WindowCompat.getInsetsController(it, view) }
        controller?.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        if (fader.hidden) controller?.hide(WindowInsetsCompat.Type.systemBars()) else controller?.show(WindowInsetsCompat.Type.systemBars())
        onDispose { }
    }
    // Kept on only while the radio shows and audio plays.
    val awake = RadioChrome.keepAwake(showing = true, playing = now.isPlaying)
    DisposableEffect(awake) {
        view.keepScreenOn = awake
        onDispose { view.keepScreenOn = false }
    }
    // Back: on a TV it hides the chrome first and a second leaves; on a phone or tablet it leaves (rule 6).
    BackHandler {
        if (tv && !fader.hidden) fader = fader.forceHide() else onClose()
    }

    val episode = now.episode
    LaunchedEffect(episode == null) { if (episode == null) onClose() }
    if (episode == null) return
    RadioModeStage(
        chromeShown = !fader.hidden,
        reduce = reduce,
        aspect = aspect,
        bandAllowed = !tv,
        floor = if (tv) RadioChrome.TV_FLOOR else RadioChrome.FLOOR,
        margin = if (tv) DpSize(TvSafeHorizontal, TvSafeVertical) else DpSize(0.dp, 0.dp),
        onRoomTap = { wake(RadioChrome.Input.Tap) },
        onPointerMove = { wake(RadioChrome.Input.Pointer) },
        modifier = Modifier
            .onPreviewKeyEvent { e ->
                // The remote's Play/Pause brings the chrome back as it plays or pauses (§10.3); never consumed here.
                if (e.type == KeyEventType.KeyDown && (e.key == Key.MediaPlayPause || e.key == Key.MediaPlay || e.key == Key.MediaPause)) {
                    wake(RadioChrome.Input.Remote)
                }
                false
            }
            .onKeyEvent { e ->
                // A key no radio control took (they consume their own) wakes the chrome; Back is the handler's.
                if (e.type == KeyEventType.KeyDown && e.key != Key.Back && e.key != Key.Escape) {
                    wake(if (tv) RadioChrome.Input.Remote else RadioChrome.Input.Key)
                }
                false
            },
        set = { size ->
            NowPlayingRadio(
                width = size.width,
                height = size.height,
                tenFoot = tv,
                onExitDown = { wake(RadioChrome.Input.Remote) },
                focus = radioFocus,
                floor = false,
                onWake = { wake(RadioChrome.Input.Tap) },
                onAspect = { aspect = it },
            ) {
                val art = episode.seriesWindowArt ?: episode.seriesFace?.art
                NowPlayingArt(art, episode.seriesName, episode.seriesGenre, label = episode.labelItem(), maxSide = minOf(size.width, size.height))
            }
        },
        top = {
            if (!tv) {
                Row(
                    Modifier.fillMaxWidth().padding(horizontal = 8.dp).onAnyPress { wake(RadioChrome.Input.Tap) }
                        .onFocusChanged { focusTop = it.hasFocus },
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    IconButton(onClick = onClose) { Icon(Icons.Filled.KeyboardArrowDown, contentDescription = "Close player") }
                    Spacer(Modifier.weight(1f))
                    // §8.1: Radio is a top-bar control; its Off brings the player back.
                    RadioMenu { menus["radio"] = it }
                }
            }
        },
        panel = {
            Column(Modifier.onAnyPress { wake(RadioChrome.Input.Tap) }.onFocusChanged { focusPanel = it.hasFocus }) {
                RadioModePanel(
                    heading = {
                        Text(
                            episodeTitle(episode),
                            style = MaterialTheme.typography.titleMedium,
                            maxLines = if (tv) 1 else 2,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.tvFocusMark().clickable(onClickLabel = "Open episode") { onOpenEpisode(episode.id) },
                        )
                        EventLine(listOf(episode.seriesName, formatAirDate(episode.airDate), episode.network), maxLines = if (tv) 1 else 2)
                    },
                    compact = tv,
                    scrubber = { PositionSlider(now, engine, enabled = !guest, tint = RadioInk) },
                    transport = {
                        Row(horizontalArrangement = Arrangement.spacedBy(24.dp), verticalAlignment = Alignment.CenterVertically) {
                            IconButton(onClick = engine::skipBack, enabled = !guest, modifier = Modifier.size(56.dp).tvFocusMark(CircleShape)) {
                                Icon(painterResource(androidx.media3.session.R.drawable.media3_icon_skip_back_15), contentDescription = "Back 15 seconds", modifier = Modifier.size(32.dp))
                            }
                            PlayPauseButton(now, engine, filled = true, enabled = true, modifier = Modifier.focusRequester(playPause).tvFocusMark())
                            IconButton(onClick = engine::skipForward, enabled = !guest, modifier = Modifier.size(56.dp).tvFocusMark(CircleShape)) {
                                Icon(painterResource(androidx.media3.session.R.drawable.media3_icon_skip_forward_30), contentDescription = "Forward 30 seconds", modifier = Modifier.size(32.dp))
                            }
                        }
                    },
                    options = {
                        PlayerOptionsRow(now, engine, guest, room is RoomStatus.In, onListenTogether, onMenu = { k, open -> menus[k] = open })
                    },
                    notice = {
                        now.problem?.let { Text(it, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.error) }
                    },
                )
            }
        },
    )
}
