package com.example.appname.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.BottomSheetDefaults
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.appname.plays.JoinCore
import com.example.appname.plays.JoinDoor
import com.example.appname.plays.ReadClassWire
import com.example.appname.plays.ReadCore
import com.example.appname.plays.ReadFailure
import com.example.appname.plays.ReadSnapshot
import com.example.appname.ui.ClaimTvFocus
import com.example.appname.ui.LocalAppContainer
import com.example.appname.ui.LocalOnline
import com.example.appname.ui.ShareCard
import com.example.appname.ui.ShareCardStyle
import com.example.appname.ui.theme.Spacing
import com.example.appname.ui.tvFocusMark
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

// Join (PLAYS-DESIGN §12.1 rules 2 and 2a, ANDROID-DESIGN §4.19): the sheet Record's Join with a code opens, for a reading's
// code, a class's code or a pasted link, and the places a share card stands. The rules are JoinCore's; these draw them.

/**
 * Join with a code: what a reading and a class are, then one field for either code, signed in or not. A pasted eardrama.org
 * link works too. The sheet goes down before the place it names opens.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun JoinSheet(onDismiss: () -> Unit) {
    val container = LocalAppContainer.current
    val nav = LocalReadNav.current
    val online = LocalOnline.current
    val scope = rememberCoroutineScope()
    val sheet = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var typed by rememberSaveable { mutableStateOf("") }
    var refusal by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    val join: () -> Unit = join@{
        if (typed.isBlank() || busy) return@join
        refusal = null
        busy = true
        scope.launch {
            try {
                val out = JoinDoor.open(
                    typed, online,
                    roomAnswer = { code -> try { container.readWire.poll(code, "-"); null } catch (e: ReadFailure) { e.code } },
                    seatList = { code -> com.example.appname.plays.ReadClass.classWay(container.readClass, code) },
                )
                if (out is JoinDoor.Outcome.Refused) {
                    refusal = out.words
                } else {
                    sheet.hide()
                    when (out) {
                        is JoinDoor.Outcome.Room -> nav.openRoom(out.code)
                        JoinDoor.Outcome.Parts -> nav.openParts()
                        is JoinDoor.Outcome.Link -> nav.openLink(out.href)
                        is JoinDoor.Outcome.Refused -> Unit
                    }
                    onDismiss()
                }
            } finally {
                busy = false
            }
        }
    }
    val short = shortWindow()
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = sheet, dragHandle = if (short) null else ({ BottomSheetDefaults.DragHandle() })) {
        JoinContent(typed, busy, refusal, onTyped = { typed = it.take(300); refusal = null }, onJoin = join, Modifier.verticalScroll(rememberScrollState()).imePadding())
    }
}

/** A phone on its side: the keyboard leaves about 140 dp. */
@Composable
private fun shortWindow(): Boolean = with(LocalDensity.current) { LocalWindowInfo.current.containerSize.height.toDp() } < 480.dp

/**
 * The sheet's content, stateless so a render can draw it. The field has the keyboard as it opens. In a short window the
 * field and Join stand side by side ahead of the words, so Join is above the keyboard.
 */
@Composable
internal fun JoinContent(typed: String, busy: Boolean, refusal: String?, onTyped: (String) -> Unit, onJoin: () -> Unit, modifier: Modifier = Modifier) {
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { focus.requestFocus() }
    val short = shortWindow()
    val field: @Composable (Modifier) -> Unit = { m ->
        OutlinedTextField(
            typed, onTyped, singleLine = true,
            label = if (short) ({ Text("Code") }) else null,
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters, autoCorrectEnabled = false, imeAction = ImeAction.Go),
            keyboardActions = KeyboardActions(onGo = { onJoin() }),
            modifier = m.focusRequester(focus).semantics { contentDescription = "Code" },
        )
    }
    val button: @Composable (Modifier) -> Unit = { m ->
        Button(
            onClick = onJoin, enabled = !busy && typed.isNotBlank(),
            modifier = m.testTag("join-go").semantics { if (busy) contentDescription = "Join" },
        ) {
            if (busy) CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp) else Text("Join")
        }
    }
    val refused: @Composable () -> Unit = { refusal?.let { Box(Modifier.semantics { liveRegion = LiveRegionMode.Polite }) { ErrorLine(it) } } }
    val entry: @Composable () -> Unit = {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
            if (short) {
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.S3.dp), verticalAlignment = Alignment.CenterVertically) {
                    field(Modifier.weight(1f))
                    button(Modifier)
                }
                refused()
            } else {
                Text("Code", style = MaterialTheme.typography.titleMedium)
                field(Modifier.fillMaxWidth())
                refused()
                button(Modifier.fillMaxWidth())
            }
        }
    }
    Column(
        modifier.testTag("join-sheet").fillMaxWidth().padding(horizontal = Spacing.S4.dp).padding(bottom = Spacing.S6.dp),
        verticalArrangement = Arrangement.spacedBy(Spacing.S4.dp),
    ) {
        if (short) entry()
        Text("Join", style = MaterialTheme.typography.headlineSmall, modifier = Modifier.semantics { heading() })
        JoinKind("A reading", "Read a play aloud with others. The code is six letters and numbers, from whoever started it.")
        JoinKind("A class", "Open the parts you were given. The code is eight letters and numbers, from your teacher.")
        if (!short) entry()
    }
}

@Composable
private fun JoinKind(name: String, words: String) {
    Column {
        Text(name, style = MaterialTheme.typography.titleMedium, modifier = Modifier.semantics { heading() })
        Text(words, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/**
 * The class code of a class room, for its teacher's device only (the Worker gives it to no one else); null otherwise.
 * With it the room's link takes a device with no seat straight to the class's names.
 */
@Composable
internal fun rememberRoomClassCode(snap: ReadSnapshot?, classes: ReadClassWire): String? {
    val id = snap?.takeIf { it.kind == "class" && (it.you?.owner == true || it.you?.role == "screen") }?.classId
    // Signed out, the Worker refuses and the link stays the plain one.
    val code by produceState<String?>(null, id) {
        value = if (id == null) null else try { classes.detail(id).code } catch (e: CancellationException) { throw e } catch (_: Exception) { null }
    }
    return code
}

/** A reading's share card: `eardrama.org/read`, the code, the link's QR code. */
@Composable
internal fun RoomShareCard(code: String, klass: String?, modifier: Modifier = Modifier, style: ShareCardStyle = ShareCardStyle.Sheet, qr: androidx.compose.ui.unit.Dp = 208.dp, wide: Boolean = false) {
    ShareCard(JoinCore.address(JoinCore.SITE, "read"), code, JoinCore.roomLink(JoinCore.ORIGIN, code, klass), "Read together", modifier, style, qr, wide)
}

/**
 * Here, for everyone (ANDROID-DESIGN §4.19): the room's share card, then who is here for whoever may remove a member
 * (§4.19a), each with Remove, whose confirmation says that joining locks.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun HereSheet(snap: ReadSnapshot, klass: String?, refused: String?, onRemove: (String) -> Unit, onDismiss: () -> Unit) {
    val members = remember(snap) { ReadCore.removable(snap) }
    var removing by remember { mutableStateOf<ReadCore.Removable?>(null) }
    // A phone held sideways has no half height to spare: the sheet opens whole, and the code stands beside a smaller QR.
    val short = with(LocalDensity.current) { LocalWindowInfo.current.containerSize.height.toDp() } < 480.dp
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = Spacing.S4.dp).padding(bottom = Spacing.S6.dp), verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
            Text("Here", style = MaterialTheme.typography.headlineSmall, modifier = Modifier.semantics { heading() })
            RoomShareCard(snap.code, klass, Modifier.fillMaxWidth(), qr = if (short) 160.dp else 208.dp, wide = short)
            members.forEach { m ->
                ListItem(
                    headlineContent = { Text(m.label) },
                    supportingContent = if (m.live) null else ({ Text("Away") }),
                    trailingContent = {
                        TextButton(onClick = { removing = m }, modifier = Modifier.semantics { contentDescription = "Remove ${m.label}" }) { Text("Remove") }
                    },
                )
            }
            refused?.let { Text(it, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.error) }
        }
    }
    removing?.let { target ->
        AlertDialog(
            onDismissRequest = { removing = null },
            title = { Text("Remove ${target.label} and lock joining?") },
            confirmButton = { TextButton(onClick = { removing = null; onRemove(target.id) }) { Text("Remove", color = MaterialTheme.colorScheme.error) } },
            dismissButton = { TextButton(onClick = { removing = null }) { Text("Cancel") } },
        )
    }
}

/** Show code (PLAYS-DESIGN §12.4): the class's share card over the whole window, set for a room to read from the back. */
@Composable
internal fun ClassCodeDialog(name: String, code: String, onDismiss: () -> Unit) {
    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) { ClassCodeContent(name, code, onDismiss) }
}

/** The dialog's content, stateless so a render can draw it: the card beside its words from 840 dp, stacked below that. */
@Composable
internal fun ClassCodeContent(name: String, code: String, onDismiss: () -> Unit) {
    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        BoxWithConstraints(Modifier.fillMaxSize().safeDrawingPadding().padding(Spacing.S6.dp)) {
            val wide = maxWidth >= 840.dp
            val qr = minOf(maxWidth * (if (wide) 0.4f else 0.64f), maxHeight * (if (wide) 0.7f else 0.42f), 420.dp)
            Column(Modifier.fillMaxSize(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(Spacing.S6.dp, Alignment.CenterVertically)) {
                ShareCard(
                    JoinCore.address(JoinCore.SITE, "parts"), code, JoinCore.partsLink(JoinCore.ORIGIN, code), name,
                    style = ShareCardStyle.Room, qr = qr, wide = wide,
                )
                Button(onClick = onDismiss) { Text("Done") }
            }
        }
    }
}

/**
 * A link a TV cannot serve (recording, casting, a seat's parts, an invitation): one sentence and the address to open
 * elsewhere, in place of nothing at all. One Back button holds focus.
 */
@Composable
fun PhoneOnlyScreen(address: String?, onBack: () -> Unit) {
    val back = remember { FocusRequester() }
    ClaimTvFocus(back, Unit)
    Column(
        Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).padding(Spacing.S6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(Spacing.S4.dp, Alignment.CenterVertically),
    ) {
        Text("Open this on a phone, tablet, or computer.", style = MaterialTheme.typography.headlineSmall)
        address?.let { Text(it, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        OutlinedButton(onClick = onBack, Modifier.focusRequester(back).tvFocusMark()) { Text("Back") }
    }
}
