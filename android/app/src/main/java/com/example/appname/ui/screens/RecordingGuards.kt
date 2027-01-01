package com.example.appname.ui.screens

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import com.example.appname.plays.TakeCheck
import com.example.appname.ui.theme.AppSemantics
import com.example.appname.ui.wayColors

// What every recorder does around the microphone (research 11 E1, E3, E30, E32): the studio, a reading room's Record and
// the Sound part call these, so the three cannot drift apart.

/** The screen stays awake while [active] (the microphone is open, a room is joined, the page follows a reading); released on leaving. */
@Composable
fun KeepScreenOn(active: Boolean) {
    val view = LocalView.current
    DisposableEffect(view, active) {
        view.keepScreenOn = active
        onDispose { view.keepScreenOn = false }
    }
}

internal fun microphoneAllowed(context: Context): Boolean =
    ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

/**
 * The press of a control that records: the system prompt appears then and never before; a no moves [gate] to denied (may be
 * asked again) or blocked (Android will not ask again); coming back from Settings with the microphone allowed returns it to
 * ready. [skip] is the DEBUG stub microphone, which needs no permission.
 */
@Composable
fun rememberMicrophoneAsk(gate: StudioGate, skip: Boolean, onGate: (StudioGate) -> Unit, onGranted: () -> Unit): () -> Unit {
    val context = LocalContext.current
    val activity = LocalActivity.current
    val granted by rememberUpdatedState(onGranted)
    val move by rememberUpdatedState(onGate)
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        if (ok) granted()
        else move(StudioGate.denied(activity?.shouldShowRequestPermissionRationale(Manifest.permission.RECORD_AUDIO) == true))
    }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
        val next = gate.resumed(microphoneAllowed(context))
        if (next != gate) move(next)
    }
    return { if (skip || microphoneAllowed(context)) granted() else launcher.launch(Manifest.permission.RECORD_AUDIO) }
}

/** The refusal a denied microphone shows, one sentence, announced to a screen reader. */
@Composable
fun MicrophoneRefusal(words: String, modifier: Modifier = Modifier, centered: Boolean = false) {
    Text(
        words, modifier.semantics { liveRegion = LiveRegionMode.Polite },
        textAlign = if (centered) TextAlign.Center else null, style = MaterialTheme.typography.bodySmall,
        color = if (TakeCheck.isFault(words)) MaterialTheme.colorScheme.onSurface else AppSemantics.colors.error,
    )
}

/** The way out of a denied microphone: this app's page in Settings. */
@Composable
fun OpenSettingsButton(modifier: Modifier = Modifier) {
    val context = LocalContext.current
    OutlinedButton(
        onClick = { context.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null))) },
        modifier = modifier, colors = wayColors(),
    ) { Text("Open settings") }
}
