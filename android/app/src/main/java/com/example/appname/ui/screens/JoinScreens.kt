package com.example.appname.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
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
import java.io.File
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

// Join (PLAYS-DESIGN §12.1 rules 2 and 2a, ANDROID-DESIGN §4.19): Record's one field for a reading's code, a class's
// code or a pasted link, and the places a share card stands. The rules are JoinCore's; these draw them.

/**
 * Record's Join field: a reading's six characters, a class's eight, or an eardrama.org link, signed in or not. What is
 * none of these, a reading nobody opened and a class nobody has are each one sentence under the field. "Your parts"
 * stands with it once this device holds a seat.
 */
@Composable
fun JoinField(modifier: Modifier = Modifier) {
    val container = LocalAppContainer.current
    val context = LocalContext.current
    val nav = LocalReadNav.current
    val online = LocalOnline.current
    val scope = rememberCoroutineScope()
    var typed by rememberSaveable { mutableStateOf("") }
    var refusal by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    val focus = remember { FocusRequester() }
    val seated = remember { HomeSeats(File(context.filesDir, "home-seats.json")).load().isNotEmpty() }
    val join: () -> Unit = join@{
        refusal = null
        if (typed.isBlank()) { focus.requestFocus(); return@join }
        if (busy) return@join
        busy = true
        scope.launch {
            try {
                val out = JoinDoor.open(
                    typed, online,
                    roomAnswer = { code -> try { container.readWire.poll(code, "-"); null } catch (e: ReadFailure) { e.code } },
                    seatList = { code -> com.example.appname.plays.ReadClass.classWay(container.readClass, code) },
                )
                when (out) {
                    is JoinDoor.Outcome.Refused -> refusal = out.words
                    is JoinDoor.Outcome.Room -> { typed = ""; nav.openRoom(out.code) }
                    JoinDoor.Outcome.Parts -> { typed = ""; nav.openParts() }
                    is JoinDoor.Outcome.Link -> { typed = ""; nav.openLink(out.href) }
                }
            } finally {
                busy = false
            }
        }
    }
    Column(modifier.fillMaxWidth().padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp), verticalArrangement = Arrangement.spacedBy(Spacing.S1.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                typed, { typed = it.take(300); refusal = null },
                label = { Text("Code or link") }, singleLine = true,
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters, autoCorrectEnabled = false, imeAction = ImeAction.Go),
                keyboardActions = KeyboardActions(onGo = { join() }),
                modifier = Modifier.weight(1f).focusRequester(focus),
            )
            Button(onClick = join, enabled = !busy) { Text("Join") }
        }
        refusal?.let { ErrorLine(it) }
        if (seated) TextButton(onClick = nav.openParts) { Text("Your parts") }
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
internal fun RoomShareCard(code: String, klass: String?, modifier: Modifier = Modifier, style: ShareCardStyle = ShareCardStyle.Sheet, qr: androidx.compose.ui.unit.Dp = 208.dp) {
    ShareCard(JoinCore.address(JoinCore.SITE, "read"), code, JoinCore.roomLink(JoinCore.ORIGIN, code, klass), "Read together", modifier, style, qr)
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
    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = Spacing.S4.dp).padding(bottom = Spacing.S6.dp), verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
            Text("Here", style = MaterialTheme.typography.headlineSmall, modifier = Modifier.semantics { heading() })
            RoomShareCard(snap.code, klass, Modifier.fillMaxWidth())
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
        Text("Open this on a phone, tablet or computer.", style = MaterialTheme.typography.headlineSmall)
        address?.let { Text(it, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        OutlinedButton(onClick = onBack, Modifier.focusRequester(back).tvFocusMark()) { Text("Back") }
    }
}
