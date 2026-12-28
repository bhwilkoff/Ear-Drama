package com.example.appname.ui.screens

import com.example.appname.ui.wayColors
import android.content.Context
import androidx.compose.foundation.clickable
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.selectable
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.outlined.Circle
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import com.example.appname.plays.ConsentBlock
import com.example.appname.plays.ConsentText
import androidx.compose.ui.unit.dp
import com.example.appname.plays.OwnShare
import com.example.appname.plays.CastPart
import com.example.appname.plays.ClassRow
import com.example.appname.plays.InviteView
import com.example.appname.plays.PartID
import com.example.appname.plays.PartState
import com.example.appname.plays.PartWords
import com.example.appname.plays.Production
import com.example.appname.plays.Relay
import com.example.appname.plays.PlayScript
import com.example.appname.plays.PlaysLibrary
import com.example.appname.plays.PlayLead
import com.example.appname.plays.PlaysShare
import com.example.appname.plays.SharedPart
import com.example.appname.plays.SharedPlays
import com.example.appname.plays.ScriptReading
import com.example.appname.plays.SharedRecord
import com.example.appname.ui.AccountRow
import com.example.appname.ui.Holder
import com.example.appname.ui.PartCard
import com.example.appname.ui.PartGrid
import com.example.appname.ui.LocalAppContainer
import com.example.appname.ui.SectionHeader
import com.example.appname.ui.PrimaryButton
import com.example.appname.ui.playButtonColors
import com.example.appname.ui.shareLink
import com.example.appname.ui.theme.AppSemantics
import com.example.appname.ui.theme.Spacing
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch

// Shared ear dramas, phase 2 (PLAYS-DESIGN §11.7, ANDROID-DESIGN §4.16): the
// cast sheet's shared verbs, the invitation, the people, and the classes, in
// Material's own components. None of it is drawn on a TV (it plays back only).

/** The reasons a report can give (docs/WORKER.md, Reports): the Worker's code, then the words on screen. */
private val REASONS = listOf(
    "offensive" to "Offensive",
    "harassment" to "Harassment",
    "personal_information" to "Personal information",
    "not_a_performance" to "Not a performance",
    "other" to "Other",
)

/**
 * One shared production's cast sheet in the open: what is busy, the one line
 * a refusal gives, and every verb. A verb asks the Worker and shows its
 * answer; nothing here decides a claim (C7).
 */
@Stable
class SharedSheet(
    val id: String,
    val script: PlayScript,
    private val sharing: SharedPlays,
    private val scope: CoroutineScope,
    private val context: Context,
    private val onRecord: (PartID) -> Unit,
) {
    var busy by mutableStateOf(false)
        private set
    var error by mutableStateOf<String?>(null)
    var caption by mutableStateOf<String?>(null)
        private set

    /** The script was reported from here: the Worker has hidden the production, so only this device's copy is left to delete. */
    var reported by mutableStateOf(false)
        private set

    private fun run(block: suspend () -> Unit) {
        if (busy) return
        busy = true
        error = null
        scope.launch {
            try {
                block()
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                error = PlaysShare.line(e)
            } finally {
                busy = false
            }
        }
    }

    fun take(part: String) = run {
        sharing.claim(id, part)
        onRecord(PartID(part))
    }

    fun leaveSilent(part: String) = run { sharing.action(id, part, "silent") }
    fun putDown(part: String) = run { sharing.action(id, part, "release") }

    fun invite() = run {
        val (link, works) = sharing.makeInvite(id)
        caption = works
        context.shareLink(script.title, link)
    }

    suspend fun consent(): com.example.appname.plays.Consent? = sharing.consent()

    fun publish(consent: com.example.appname.plays.Consent) = run {
        sharing.publish(id, script, consent)
        send()
    }

    /** The director's device sends the item's files while the job waits for them (§11.5a). */
    fun send() {
        scope.launch {
            try {
                sharing.sendFiles(id, script)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                error = PlaysShare.line(e)
            }
        }
    }

    fun agree(consent: com.example.appname.plays.Consent) = run { sharing.agree(id, consent) }

    fun block(userId: String) = run { sharing.block(id, userId) }

    fun publishAgain() = run {
        sharing.publishAgain(id, script)
        send()
    }

    fun removeLine(lineId: String, reason: String) = run { sharing.removeLine(id, lineId, reason) }

    /** [onDone] runs after the Worker took the report; a failure leaves it unrun so the dialog stays open with the line. */
    fun reportScript(reason: String, note: String, onDone: () -> Unit) = run {
        sharing.reportScript(id, reason, note)
        reported = true
        onDone()
    }

    /** Try again for a text that is owed. */
    fun sendAgain() = run {
        sharing.sendAgain(id, script)?.let { throw it }
    }

    val removed get() = sharing.removed

    fun report(userId: String?, takeId: String?, reason: String, note: String) = run {
        if (takeId != null) sharing.reportTake(id, takeId, reason, note) else sharing.reportMember(id, userId.orEmpty(), reason, note)
    }

    /** Fetches the other members' chosen takes before the phase 1 listen-through. */
    suspend fun prepareListen() {
        try {
            sharing.bringHome(id, script)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            error = PlaysShare.line(e)
        }
    }
}

// MARK: Share, on a production that is not shared yet

/** "Invite" (§2.15): one button that asks the name once, shares and makes the link; signed out, "Inviting needs an account." and the sign-in row. */
@Composable
fun ShareEntry(signedIn: Boolean, onShare: (String) -> Unit, error: String?, readers: String? = null) {
    var asking by remember { mutableStateOf(false) }
    val age = rememberAgeAsk()
    AgeAskDialogs(age)
    Column(Modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp), verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
        if (!signedIn) {
            Text("Inviting needs an account.", style = MaterialTheme.typography.bodyMedium)
            AccountRow()
        } else {
            OutlinedButton(onClick = { age.ask { asking = true } }) {
                Icon(Icons.Filled.Email, contentDescription = null)
                Text("Invite", Modifier.padding(start = Spacing.S2.dp))
            }
        }
        readers?.let { Text(it, style = MaterialTheme.typography.labelMedium) }
        error?.let { ErrorLine(it) }
    }
    if (asking) {
        var name by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { asking = false },
            title = { Text("Invite") },
            text = { OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Your name") }, singleLine = true) },
            confirmButton = { TextButton(onClick = { asking = false; onShare(name) }) { Text("Invite") } },
            dismissButton = { TextButton(onClick = { asking = false }) { Text("Not now") } },
        )
    }
}

// MARK: The shared cast sheet

/** Invite, the parts with the Worker's state (§2.13 rule 6), then people and publish. */
@OptIn(ExperimentalLayoutApi::class)
fun LazyListScope.sharedCastRows(
    sheet: SharedSheet,
    rec: SharedRecord?,
    me: String?,
    pendingByPart: Map<String, Int>,
    onRecord: (PartID) -> Unit,
    onReplace: (PartID, String) -> Unit,
    voiceChip: (@Composable (PartID) -> Unit)? = null,
    notSent: Throwable? = null,
    invited: String? = null,
    local: Production? = null,
    onReadTogether: (@Composable () -> Unit)? = null,
    onEditCopy: (() -> Unit)? = null,
) {
    if (rec == null) return
    val director = PlaysShare.isDirector(rec, me)
    val own = OwnShare.ownState(rec, me)
    val held = own?.held == true
    if (sheet.reported) {
        item(key = "reported") { Text(OwnShare.REPORTED, Modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp), style = MaterialTheme.typography.bodyMedium) }
        return
    }
    if (director && (own == null || own.state == "kept")) {
        item(key = "invite") {
            val age = rememberAgeAsk()
            AgeAskDialogs(age)
            Column(Modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp), verticalArrangement = Arrangement.spacedBy(Spacing.S1.dp)) {
                OutlinedButton(onClick = { age.ask(sheet::invite) }, enabled = !sheet.busy) { Text("Invite") }
                (sheet.caption ?: invited)?.let { Text(it, style = MaterialTheme.typography.labelMedium) }
            }
        }
    }
    val lead = sharedLead(sheet, rec, me, local)
    item(key = "shared-parts-h") { SectionHeader("Parts") }
    item(key = "shared-parts") {
        // The Worker's cast lists Sound only where its record holds the part; the board's Sound part stays local (B32).
        // Parts of mine that share a scene (BIBLE C2).
        val doubled = ScriptReading.doubledFacts(sheet.script, sheet.script.castParts
            .filter { PlaysShare.isMine(rec, it.id.raw, me) }.map { ScriptReading.Holding(it.id, me.orEmpty()) })
        PartGrid(sheet.script.castParts.filter { it.id != com.example.appname.plays.PartID.SOUND || rec.parts.containsKey(it.id.raw) }) { part, modifier ->
        val state = rec.parts[part.id.raw] ?: SharedPart()
        SharedCastRow(
            modifier = modifier,
            script = sheet.script,
            part = part,
            state = state,
            mine = PlaysShare.isMine(rec, part.id.raw, me),
            localDone = local?.state(part.id)?.status == PartState.Status.Done,
            have = if (PlaysShare.isMine(rec, part.id.raw, me) && local != null) {
                part.lineCount - Relay.missingLines(part.id, local, sheet.script).size
            } else {
                sheet.script.lines(part.id).count { rec.chosen[it.id] != null }
            },
            director = director,
            canClaim = PlaysShare.canClaim(rec, part.id.raw),
            lead = lead,
            warns = !rec.uploads,
            fact = when {
                !PlaysShare.isMine(rec, part.id.raw, me) -> null
                !rec.uploads -> PlaysShare.line(com.example.appname.plays.PlaysException("uploads_off"))
                else -> (pendingByPart[part.id.raw] ?: 0).takeIf { it > 0 }?.let(PlaysShare::onThisDeviceLine)
            },
            busy = sheet.busy,
            sheet = sheet,
            onRecord = { onRecord(part.id) },
            voiceChip = voiceChip?.let { chip -> { chip(part.id) } },
            held = held,
            both = doubled.firstOrNull { it.part == part.id }?.line,
        )
        }
    }
    if (own != null) item(key = "own-script") { OwnScriptBox(rec, own, director, me, sheet, notSent, onReadTogether, onEditCopy) }
    sheet.error?.let { item(key = "shared-error") { Column(Modifier.padding(horizontal = Spacing.S4.dp)) { ErrorLine(it) } } }
    item(key = "people-h") { SectionHeader("People") }
    items(rec.members, key = { "member:" + it.userId }) { member ->
        PersonRow(member.displayName, member.userId == me, member.director, sheet, member.userId)
    }
    if (PlaysShare.needsMyConsent(rec, sheet.script, me)) {
        item(key = "agree") {
            val consent by produceState<com.example.appname.plays.Consent?>(null) { value = sheet.consent() }
            var notNow by remember { mutableStateOf(false) }
            val words = consent
            val age = rememberAgeAsk()
            AgeAskDialogs(age)
            if (words != null && words.publishes && !notNow) {
                Column(Modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp), verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
                    ConsentWords(words.text)
                    PrimaryButton(onClick = { age.ask { sheet.agree(words) } }, enabled = !sheet.busy) {
                        Text("I agree to publish my recording under CC0.")
                    }
                    TextButton(onClick = { notNow = true }) { Text("Not now") }
                }
            }
        }
    }
    if (PlaysShare.canPublish(rec, sheet.script, me)) {
        item(key = "publish") {
            val consent by produceState<com.example.appname.plays.Consent?>(null) { value = sheet.consent() }
            var asking by remember { mutableStateOf(false) }
            val words = consent
            val age = rememberAgeAsk()
            AgeAskDialogs(age)
            if (words != null && words.publishes) {
                PlaysShare.performers(rec).forEach { m ->
                    ListItem(
                        headlineContent = { Text(m.displayName ?: "Someone") },
                        trailingContent = {
                            Icon(
                                if (m.consented) Icons.Filled.CheckCircle else Icons.Outlined.Circle,
                                contentDescription = if (m.consented) "Agreed" else "Not yet",
                            )
                        },
                    )
                }
                PrimaryButton(onClick = { age.ask { asking = true } }, enabled = !sheet.busy && PlaysShare.waitingOn(rec).isEmpty(), modifier = Modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp)) {
                    Text("Publish")
                }
                if (asking) {
                    AlertDialog(
                        onDismissRequest = { asking = false },
                        title = { Text("Publish") },
                        text = {
                            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(Spacing.S3.dp)) {
                                // Own sounds never leave the device (B32 §3.4 item 3): said before the consent, as a warning.
                                val own = LocalAppContainer.current.plays.store.production(sheet.id)?.let { com.example.appname.plays.SoundCore.sources(it).own.isNotEmpty() } == true
                                if (own) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Icon(Icons.Filled.Warning, contentDescription = null, tint = AppSemantics.colors.warning)
                                        Text(com.example.appname.plays.SoundCore.OWN_STAY_HOME, style = MaterialTheme.typography.bodyMedium)
                                    }
                                }
                                ConsentWords(words.text)
                            }
                        },
                        confirmButton = { TextButton(onClick = { asking = false; sheet.publish(words) }) { Text("I agree to publish my recording under CC0.") } },
                        dismissButton = { TextButton(onClick = { asking = false }) { Text("Not now") } },
                    )
                }
            } else if (words != null) {
                Text(PlaysShare.PUBLISH_WAITS, Modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp), style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
    // An own script's reason stands with its other facts (OwnScriptBox); any other that cannot be published says so here.
    if (own == null && director && rec.archive == null) OwnShare.neverPublishes(rec)?.let { why ->
        item(key = "never-publishes") { Text(why, Modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp), style = MaterialTheme.typography.labelMedium) }
    }
    PlaysShare.archiveLine(rec)?.let { line ->
        item(key = "archive") {
            // The files go from the director's device: again on each visit until the item is published (§11.5a).
            LaunchedEffect(rec.archive?.status) { sheet.send() }
            ArchiveRow(line, PlaysShare.canPublishAgain(rec, me), sheet)
        }
    }
    val changes = PlaysShare.changeableLines(rec, sheet.script, me)
    if (changes.isNotEmpty()) {
        item(key = "change-h") { SectionHeader(if (director) "Lines" else "Your lines") }
        items(changes, key = { "change:" + it.line.id }) { change -> ChangeRow(rec.id, change, sheet, onReplace) }
    }
}

/** The archive.org job in essential words (rule 9): quiet while it waits, the item's link (the system opens it), or the Worker's reason with Publish again. */
@Composable
private fun ArchiveRow(line: PlaysShare.ArchiveLine, again: Boolean, sheet: SharedSheet) {
    val pad = Modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp)
    when (line) {
        is PlaysShare.ArchiveLine.Waiting -> Text(line.text, pad, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        is PlaysShare.ArchiveLine.Published -> {
            val uri = LocalUriHandler.current
            val url = line.url
            if (url != null) {
                TextButton(onClick = { runCatching { uri.openUri(url) } }, modifier = pad) { Text("On archive.org") }
            } else {
                Text("On archive.org", pad, style = MaterialTheme.typography.bodyMedium)
            }
        }
        is PlaysShare.ArchiveLine.Failed -> Column(pad, verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
            ErrorLine(line.reason)
            if (again) OutlinedButton(onClick = sheet::publishAgain, enabled = !sheet.busy) { Text("Publish again") }
        }
    }
}

/**
 * One line of a published play (P12, rule 13): Replace opens the recorder on it; Remove asks
 * first, in the error color and never red, and the director picks the reason.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ChangeRow(pid: String, change: PlaysShare.Change, sheet: SharedSheet, onReplace: (PartID, String) -> Unit) {
    val removedSet by sheet.removed.collectAsState()
    val line = change.line
    var reasons by remember { mutableStateOf(false) }
    var confirming by remember { mutableStateOf<String?>(null) }
    val gone = removedSet.any { it.endsWith(" " + line.id) }
    ListItem(
        overlineContent = if (line.role != null) ({ Text(line.role.orEmpty(), style = MaterialTheme.typography.labelMedium) }) else null,
        headlineContent = { Text(line.spokenText, style = MaterialTheme.typography.bodyMedium) },
        supportingContent = {
            if (gone) {
                Text("Removed", style = MaterialTheme.typography.labelMedium)
            } else {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
                    if (change.replace) OutlinedButton(onClick = { onReplace(line.part, line.id) }, enabled = !sheet.busy) { Text("Replace") }
                    TextButton(
                        onClick = { if (change.needsReason) reasons = true else confirming = "withdrawn" },
                        enabled = !sheet.busy,
                    ) { Text("Remove", color = AppSemantics.colors.error) }
                    DropdownMenu(expanded = reasons, onDismissRequest = { reasons = false }) {
                        REASONS.forEach { (code, label) ->
                            DropdownMenuItem(text = { Text(label) }, onClick = { reasons = false; confirming = code })
                        }
                    }
                }
            }
        },
    )
    confirming?.let { reason ->
        AlertDialog(
            onDismissRequest = { confirming = null },
            title = { Text("Remove this line from archive.org?") },
            confirmButton = {
                TextButton(onClick = { confirming = null; sheet.removeLine(line.id, reason) }) {
                    Text("Remove", color = AppSemantics.colors.error)
                }
            },
            dismissButton = { TextButton(onClick = { confirming = null }) { Text("Cancel") } },
        )
    }
}

/** The served consent words as a lead and a bulleted list, none changed. */
@Composable
private fun ConsentWords(text: String, modifier: Modifier = Modifier) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
        ConsentText.blocks(text).forEach { block ->
            when (block.kind) {
                ConsentBlock.Kind.Lead -> Text(block.text, style = MaterialTheme.typography.titleMedium)
                ConsentBlock.Kind.Paragraph -> Text(block.text, style = MaterialTheme.typography.bodyMedium)
                ConsentBlock.Kind.Item -> Row(horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
                    Text("•", Modifier.clearAndSetSemantics { }, style = MaterialTheme.typography.bodyMedium)
                    Text(block.text, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
                }
            }
        }
    }
}

/**
 * One part as the Worker has it (§2.13 rule 6): held by me, Record and Put down; open or silent, Take part whatever else is
 * held (the suggestion in ink) and, for sound and directions, Leave silent; done and mine, Record again; held by another,
 * the name and count, and for the director Put down.
 */
/** The shared sheet's lead (§2.16 rule 2): a part I hold with a line missing on this device, else the suggested part while I hold none. */
internal fun sharedLead(sheet: SharedSheet, rec: SharedRecord, me: String?, local: Production?): PlayLead {
    val mineHeld = sheet.script.castParts.filter { PlaysShare.isMine(rec, it.id.raw, me) && PartWords.status(rec.parts[it.id.raw]?.status ?: "open") == PartState.Status.Recording }
    val held = mineHeld.filter { p ->
        if (local != null) Relay.missingLines(p.id, local, sheet.script).isNotEmpty() else sheet.script.lines(p.id).any { rec.chosen[it.id] == null }
    }.map { it.id }
    val suggested = rec.next?.let { raw -> sheet.script.castParts.firstOrNull { it.id.raw == raw }?.id }
    return PlayLead.of(PlaysShare.unvoiced(rec, sheet.script).isEmpty(), held, suggested.takeIf { mineHeld.isEmpty() })
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SharedCastRow(
    modifier: Modifier,
    script: PlayScript,
    part: CastPart,
    state: SharedPart,
    mine: Boolean,
    localDone: Boolean,
    have: Int,
    director: Boolean,
    canClaim: Boolean,
    lead: PlayLead?,
    fact: String?,
    warns: Boolean,
    busy: Boolean,
    sheet: SharedSheet,
    onRecord: () -> Unit,
    voiceChip: (@Composable () -> Unit)? = null,
    held: Boolean = false,
    both: String? = null,
) {
    val raw = part.id.raw
    // My part reads recorded from this device's takes until the director has them.
    val status = if (mine && localDone) PartState.Status.Done else PartWords.status(state.status)
    val full = Modifier.fillMaxWidth()
    Column(modifier, verticalArrangement = Arrangement.spacedBy(Spacing.S1.dp)) {
        PartCard(
            script = script,
            part = part,
            holder = if (status == PartState.Status.Recording || status == PartState.Status.Done) Holder.Person(state.performer) else Holder.DeviceVoice,
            recorded = status == PartState.Status.Done,
            modifier = Modifier.weight(1f).fillMaxWidth(),
            who = PartWords.line(status, state.performer, have, part.lineCount),
            note = both,
            highlight = status == PartState.Status.Recording && mine,
            whoSlot = if (status == PartState.Status.Open) voiceChip else null,
        ) {
            when {
                mine && status == PartState.Status.Done ->
                    OutlinedButton(onClick = onRecord, enabled = !busy, modifier = full, colors = wayColors()) { Text("Record again") }
                mine -> {
                    if (lead == PlayLead.Record(part.id)) {
                        PrimaryButton(onClick = onRecord, enabled = !busy, modifier = full) { Text("Record") }
                    } else {
                        OutlinedButton(onClick = onRecord, enabled = !busy, modifier = full, colors = wayColors()) { Text("Record") }
                    }
                    OutlinedButton(onClick = { sheet.putDown(raw) }, enabled = !busy, modifier = full, colors = wayColors()) { Text("Put down") }
                    if (!part.id.isSpeaking) OutlinedButton(onClick = { sheet.leaveSilent(raw) }, enabled = !busy, modifier = full, colors = wayColors()) { Text("Leave silent") }
                }
                // The owner removed the script: no part is taken (PLAYS-DESIGN §13 item 11).
                canClaim && !held -> {
                    if (lead == PlayLead.Take(part.id)) {
                        PrimaryButton(onClick = { sheet.take(raw) }, enabled = !busy, modifier = full) { Text("Take part") }
                    } else {
                        OutlinedButton(onClick = { sheet.take(raw) }, enabled = !busy, modifier = full, colors = wayColors()) { Text("Take part") }
                    }
                    if (!part.id.isSpeaking && status == PartState.Status.Open) {
                        OutlinedButton(onClick = { sheet.leaveSilent(raw) }, enabled = !busy, modifier = full, colors = wayColors()) { Text("Leave silent") }
                    }
                }
                status == PartState.Status.Recording && director ->
                    OutlinedButton(onClick = { sheet.putDown(raw) }, enabled = !busy, modifier = full, colors = wayColors()) { Text("Put down") }
            }
        }
        fact?.let {
            Text(
                it, Modifier.padding(horizontal = Spacing.S1.dp), style = MaterialTheme.typography.labelMedium,
                color = if (warns) AppSemantics.colors.warning else MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
private fun PersonRow(displayName: String?, isMe: Boolean, isDirector: Boolean, sheet: SharedSheet, userId: String) {
    var menu by remember { mutableStateOf(false) }
    var reporting by remember { mutableStateOf(false) }
    var blocking by remember { mutableStateOf(false) }
    val shown = displayName?.takeIf { it.isNotBlank() } ?: "Someone"
    val tags = listOfNotNull("You".takeIf { isMe }, "Director".takeIf { isDirector }).joinToString(" · ")
    ListItem(
        headlineContent = { Text(shown) },
        supportingContent = if (tags.isNotEmpty()) ({ Text(tags, style = MaterialTheme.typography.labelMedium) }) else null,
        trailingContent = if (!isMe) ({
            IconButton(onClick = { menu = true }) { Icon(Icons.Filled.MoreVert, contentDescription = "More for $shown") }
            DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                DropdownMenuItem(text = { Text("Report") }, onClick = { menu = false; reporting = true })
                DropdownMenuItem(text = { Text("Block") }, onClick = { menu = false; blocking = true })
            }
        }) else null,
    )
    if (reporting) ReportDialog(onDismiss = { reporting = false }, onReport = { reason, note -> reporting = false; sheet.report(userId, null, reason, note) })
    if (blocking) {
        AlertDialog(
            onDismissRequest = { blocking = false },
            title = { Text("Block $shown?") },
            text = { Text("You will no longer hear their takes.") },
            confirmButton = {
                TextButton(onClick = { blocking = false; sheet.block(userId) }) { Text("Block", color = AppSemantics.colors.error) }
            },
            dismissButton = { TextButton(onClick = { blocking = false }) { Text("Cancel") } },
        )
    }
}

/** Report (guideline 1.2): a reason and an optional note. */
@Composable
fun ReportDialog(onDismiss: () -> Unit, reasons: List<Pair<String, String>> = REASONS, title: String = "Report", busy: Boolean = false, error: String? = null, onReport: (reason: String, note: String) -> Unit) {
    var reason by remember { mutableStateOf<String?>(null) }
    var note by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            Column {
                reasons.forEach { (code, label) ->
                    Row(
                        Modifier.fillMaxWidth().selectable(selected = reason == code, role = Role.RadioButton, onClick = { reason = code }),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        RadioButton(selected = reason == code, onClick = null)
                        Text(label, Modifier.padding(start = Spacing.S2.dp))
                    }
                }
                OutlinedTextField(
                    value = note,
                    onValueChange = { note = it.take(500) },
                    label = { Text("Note") },
                    modifier = Modifier.fillMaxWidth().padding(top = Spacing.S2.dp),
                )
                error?.let { ErrorLine(it) }
            }
        },
        confirmButton = { TextButton(onClick = { reason?.let { onReport(it, note) } }, enabled = reason != null && !busy) { Text("Report") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

// MARK: Library's Ear dramas: the shared productions, the classes

/** An invitation's part (§2.13 rule 6): its line count while open, else what the card says, the holder's name and count with it. */
internal fun inviteStatus(status: String, lineCount: Int, performer: String? = null, have: Int = 0): String =
    PartWords.line(PartWords.status(status), performer?.takeIf { it.isNotBlank() }, have, lineCount)
        ?: if (lineCount == 1) "1 line" else "$lineCount lines"

/** A shared production this person is in that this device has not opened (rule 11). */
@Composable
fun RemoteProductionRow(row: com.example.appname.plays.RemoteRow, onOpenProduction: (String) -> Unit, detail: String? = null) {
    val sharing = LocalAppContainer.current.sharing
    val scope = rememberCoroutineScope()
    var error by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    Column {
        ListItem(
            headlineContent = { Text(row.title, style = MaterialTheme.typography.titleMedium) },
            supportingContent = detail?.let { { Text(it, style = MaterialTheme.typography.labelMedium) } },
            modifier = Modifier.clickable(enabled = !busy, onClickLabel = "Open ear drama") {
                busy = true
                error = null
                scope.launch {
                    try {
                        onOpenProduction(sharing.openRemote(row.id).id)
                    } catch (e: CancellationException) {
                        throw e
                    } catch (e: Exception) {
                        error = PlaysShare.line(e)
                    } finally {
                        busy = false
                    }
                }
            },
        )
        error?.let { Column(Modifier.padding(horizontal = Spacing.S4.dp)) { ErrorLine(it) } }
    }
}

/** Classes (rule 10): each with its code for its teacher, and Make a class. A student joins by the class code under Record's Join with a code. */
@Composable
fun ClassesBlock() {
    val sharing = LocalAppContainer.current.sharing
    val classes by sharing.classes.collectAsState()
    val scope = rememberCoroutineScope()
    var making by remember { mutableStateOf(false) }
    SectionHeader("Classes")
    classes?.let { answer ->
        (answer.teaching + answer.memberOf).forEach { row -> ClassItem(row) }
    }
    Row(Modifier.padding(horizontal = Spacing.S4.dp), horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
        OutlinedButton(onClick = { making = true }) { Text("Make a class") }
    }
    ClassDialogs(making, { making = false }, scope)
}

/** The Make a class dialog, shown while its flag is set. */
@Composable
internal fun ClassDialogs(making: Boolean, onMakingDone: () -> Unit, scope: CoroutineScope) {
    val sharing = LocalAppContainer.current.sharing
    if (making) {
        ClassDialog(
            title = "Make a class",
            confirm = "Make",
            withUnder13 = true,
            onDismiss = onMakingDone,
            onConfirm = { text, under13 -> sharing.makeClass(text, under13) },
            scope = scope,
        )
    }
}

@Composable
internal fun ClassItem(row: ClassRow) {
    val lines = listOfNotNull(
        row.code?.let { PlaysShare.classCodeDisplay(it) },
        "Waits for the school's consent".takeIf { row.under13 && row.code != null && !row.schoolConsent },
    )
    val nav = LocalReadNav.current
    ClassItemContent(row, lines, if (row.code != null) Modifier.clickable { nav.openClass(row.id) } else Modifier)
}

/** A class's row: its name, its code and what it waits on, and the 12-month idle notice (§12.12 item 4). */
@Composable
internal fun ClassItemContent(row: ClassRow, lines: List<String>, modifier: Modifier = Modifier) {
    ListItem(
        headlineContent = { Text(row.name, style = MaterialTheme.typography.titleMedium) },
        supportingContent = if (lines.isNotEmpty() || row.deletesOn != null) ({
            Column {
                if (lines.isNotEmpty()) Text(lines.joinToString(" · "), style = MaterialTheme.typography.labelMedium)
                row.deletesOn?.let { Text("Deleted ${com.example.appname.plays.ClassDates.text(it)} unless opened", style = MaterialTheme.typography.labelMedium, color = AppSemantics.colors.warning) }
            }
        }) else null,
        modifier = modifier,
    )
}

@Composable
private fun ClassDialog(
    title: String,
    confirm: String,
    withUnder13: Boolean,
    onDismiss: () -> Unit,
    onConfirm: suspend (String, Boolean) -> Unit,
    scope: CoroutineScope,
) {
    var text by remember { mutableStateOf("") }
    var under13 by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
                OutlinedTextField(
                    value = text,
                    onValueChange = { text = it },
                    label = { Text(if (withUnder13) "Class name" else "Code") },
                    singleLine = true,
                )
                if (withUnder13) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.S3.dp)) {
                        Switch(checked = under13, onCheckedChange = { under13 = it })
                        Text("Under 13")
                    }
                }
                error?.let { ErrorLine(it) }
            }
        },
        confirmButton = {
            TextButton(
                enabled = text.isNotBlank() && !busy,
                onClick = {
                    busy = true
                    error = null
                    scope.launch {
                        try {
                            onConfirm(text, under13)
                            onDismiss()
                        } catch (e: CancellationException) {
                            throw e
                        } catch (e: Exception) {
                            error = PlaysShare.line(e)
                        } finally {
                            busy = false
                        }
                    }
                },
            ) { Text(confirm) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}
