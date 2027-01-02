package com.example.appname.ui.screens

import androidx.compose.material.icons.automirrored.outlined.MenuBook
import com.example.appname.plays.PlayListing
import com.example.appname.ui.FoldButton
import com.example.appname.ui.EmptyAction
import com.example.appname.ui.wayColors
import android.content.Context
import kotlinx.coroutines.withContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.CancellationException
import com.example.appname.plays.Credits
import com.example.appname.plays.Mp4Tags
import com.example.appname.plays.mixFileName
import com.example.appname.data.EpisodeRow
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.compose.rememberLauncherForActivityResult
import android.content.Intent
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.lifecycle.repeatOnLifecycle
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import com.example.appname.plays.CastPart
import com.example.appname.plays.LiveListen
import com.example.appname.plays.MixPlayback
import com.example.appname.plays.MixTimeline
import com.example.appname.plays.SoundCore
import com.example.appname.plays.OwnScript
import com.example.appname.plays.OwnWords
import com.example.appname.plays.PartID
import com.example.appname.plays.PartState
import com.example.appname.plays.PartWords
import com.example.appname.plays.StudioOpen
import com.example.appname.plays.PlayScript
import com.example.appname.plays.PlayLibraryFeed
import com.example.appname.plays.PlayRow
import com.example.appname.plays.PlaysShare
import com.example.appname.plays.Production
import com.example.appname.plays.ReadAlong
import com.example.appname.plays.PlayLead
import com.example.appname.plays.Relay
import com.example.appname.plays.ScriptReading
import com.example.appname.ui.AccountRow
import com.example.appname.ui.CastHandle
import com.example.appname.ui.VoiceChip
import com.example.appname.ui.VoicePickerSheet
import com.example.appname.ui.rememberCast
import com.example.appname.ui.rememberDeviceVoices
import androidx.compose.foundation.layout.Box
import com.example.appname.ui.ActionRow
import com.example.appname.ui.RowFit
import com.example.appname.ui.lineCountText
import com.example.appname.ui.GrammarRow
import com.example.appname.ui.Holder
import com.example.appname.ui.PLAY_BOARD
import com.example.appname.ui.PartCard
import com.example.appname.ui.PartGrid
import com.example.appname.ui.PictureWindow
import com.example.appname.ui.PlayHeadBoard
import com.example.appname.ui.holderOf
import com.example.appname.ui.EmptyMessage
import com.example.appname.ui.Haptic
import com.example.appname.ui.LocalAppContainer
import com.example.appname.ui.ScriptPrintMenu
import androidx.compose.material.icons.outlined.Print
import com.example.appname.ui.LocalIsTelevision
import com.example.appname.ui.tvFocusMark
import com.example.appname.ui.SectionCaption
import com.example.appname.ui.SectionHeader
import com.example.appname.ui.formatClock
import com.example.appname.ui.rememberHaptics
import com.example.appname.ui.shareLink
import com.example.appname.ui.theme.AppSemantics
import com.example.appname.ui.theme.OnAir
import com.example.appname.ui.theme.genreColor
import com.example.appname.ui.PrimaryButton
import com.example.appname.ui.playButtonColors
import com.example.appname.ui.theme.Spacing
import java.io.File
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import com.example.appname.ui.PlayPageHead

// Ear dramas, phase 1, pass the phone (docs/PLAYS-DESIGN.md, binding; ANDROID-DESIGN
// §4.9). The same seven verbs as iPhone, iPad, and the Mac (§2): pick a play,
// read the cast sheet, take a part, record line by line, pass the phone, listen
// through, finish and keep it, in Material's own components.

// MARK: Where an ear drama starts (Decision 068)

// There is no Plays tab: a play is a row in Browse and Search and a pick on
// Surprise, and the person's productions are Library's Ear dramas. A TV records
// nothing (PLAYS-DESIGN §2), so there none of these is offered.

/** The library's play rows (the whole published library, else the bundle's), or none on a TV. */
@Composable
fun rememberCastableRows(): List<PlayRow> {
    val television = LocalIsTelevision.current
    val plays = LocalAppContainer.current.plays
    val rows by plays.rows.collectAsState()
    LaunchedEffect(television) { if (!television) plays.loadRows() }
    if (television) return emptyList()
    return (rows as? PlayLibraryFeed.Rows.Ready)?.rows.orEmpty()
}

/** Word-prefix, as every search here (§3.4): each typed word begins a word of the title or author. */
fun <T : PlayListing> playsMatching(scripts: List<T>, query: String): List<T> {
    fun words(text: String) = text.lowercase().split(Regex("[^\\p{L}\\p{N}]+")).filter { it.isNotEmpty() }
    val typed = words(query)
    if (typed.isEmpty()) return emptyList()
    return scripts.filter { script ->
        val have = words("${script.title} ${script.authorLine}")
        typed.all { w -> have.any { it.startsWith(w) } }
    }
}

/** A play as a list row: its title, then author and part count; it opens the play's page. */
@Composable
fun PlayListItem(script: PlayListing, onOpen: () -> Unit, sub: List<Any?>? = null, quote: String? = null, openLabel: String = "Open play") {
    val speaking = script.voices
    val row = script as? PlayRow
    GrammarRow(
        title = script.title,
        // A library play's window holds a picture of the play, else its label (B31 §1.4, 2.1).
        visual = { m -> if (row != null) PictureWindow(row.windowPicture, row.title, row.hue, m, label = row.labelItem) else PictureWindow(null, script.title, PLAY_BOARD, m) },
        onOpen = onOpen,
        sub = sub ?: listOf(script.authorLine.ifEmpty { null }, "$speaking ${if (speaking == 1) "voice" else "voices"}", "About ${script.minutes} min"),
        quote = quote,
        openLabel = openLabel,
    )
}

/**
 * "Start an ear drama" (PLAYS-DESIGN §2.1): opens the play's empty production while it lasts, else makes one, and opens its
 * cast sheet; signed out with a take already here, the root asks for an account instead (Decision 079).
 */
@Composable
fun StartEarDramaButton(script: PlayListing, onOpenProduction: (String) -> Unit, tight: Boolean = false) {
    val plays = LocalAppContainer.current.plays
    val scope = rememberCoroutineScope()
    var error by remember { mutableStateOf<String?>(null) }
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
        fun start() {
            scope.launch {
                runCatching {
                    val whole = script as? PlayScript ?: plays.script(script.id) ?: error("This play is not on this device.")
                    StudioOpen.recordThis(plays, whole)
                }
                    .onSuccess { id -> if (id != null) onOpenProduction(id) else plays.accountAskThen = ::start }
                    .onFailure { error = it.message.takeUnless { _ -> it is java.io.IOException } ?: "The ear drama could not be saved." }
            }
        }
        Button(colors = playButtonColors(), onClick = { start() }) {
            Icon(Icons.Filled.Mic, contentDescription = null)
            Text(if (tight) "Record" else "Record this", Modifier.padding(start = Spacing.S2.dp), maxLines = 1)
        }
        error?.let { ErrorLine(it) }
    }
}

/**
 * Library's Ear dramas (§4.6, §4.16): this device's
 * productions, the shared ones this person is in that the device has not
 * opened, then Classes. None on a TV.
 */
fun LazyListScope.earDramasSection(
    rows: List<PlaysShare.LibraryRow>,
    classes: Boolean,
    onOpenProduction: (String) -> Unit,
    recordsHere: Boolean = true,
) {
    if (rows.isEmpty() && !classes && !recordsHere) return
    item(key = "dramas-h") { SectionHeader("Ear dramas") }
    if (rows.isEmpty()) {
        item(key = "dramas-empty") { SectionCaption("Ear dramas you record or join appear here.") }
    }
    items(rows, key = { "d:" + (it.local?.id ?: it.pid) }) { row ->
        val production = row.local
        val remote = row.remote
        if (production != null) {
            ProductionRow(production, onOpen = { onOpenProduction(production.id) })
        } else if (remote != null) {
            RemoteProductionRow(remote, onOpenProduction)
        }
    }
    if (classes) item(key = "classes") { Column { ClassesBlock() } }
}

@Composable
internal fun ProductionRow(production: Production, onOpen: () -> Unit) {
    val script = rememberCastScript(production.id)
    var confirming by remember { mutableStateOf(false) }
    var menu by remember { mutableStateOf(false) }
    val all by LocalAppContainer.current.plays.store.productions.collectAsState()
    val made = com.example.appname.plays.DeviceWork.made(production.created, all.filter { it.scriptID == production.scriptID }.map { it.created })
    ListItem(
        headlineContent = { Text(production.title, style = MaterialTheme.typography.titleMedium) },
        supportingContent = {
            Text(listOfNotNull(script?.let { com.example.appname.plays.YoursRows.line(production, it) }, made).joinToString(" · "), style = MaterialTheme.typography.labelMedium)
        },
        trailingContent = {
            // Delete lives in the row's menu, never a button on every row (design review S10).
            Box {
                IconButton(onClick = { menu = true }) {
                    Icon(Icons.Filled.MoreVert, contentDescription = "More for ${production.title}")
                }
                DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                    DropdownMenuItem(text = { Text("Delete ear drama") }, onClick = { menu = false; confirming = true })
                }
            }
        },
        modifier = Modifier.clickable(onClickLabel = "Open ear drama", onClick = onOpen),
    )
    if (confirming) DeleteProductionDialog(production, onDismiss = { confirming = false }, onDeleted = {})
}

@Composable
fun rememberCastScript(productionId: String): PlayScript? {
    val plays = LocalAppContainer.current.plays
    val script by produceState(plays.cachedCastScript(productionId), productionId) {
        value = plays.castScript(productionId)
    }
    return script
}

/** The record's own evidence, verbatim and linked so a reader can check it (§2.1), then the source. */
@Composable
private fun RightsLine(script: PlayScript) {
    val link = TextLinkStyles(SpanStyle(color = OnAir.colors.link, textDecoration = TextDecoration.Underline))
    val text = buildAnnotatedString {
        val claims = script.rights.evidence.filter { it.claim != null }
        claims.forEachIndexed { i, evidence ->
            if (i > 0) append(" · ")
            val src = evidence.src
            if (src != null) withLink(LinkAnnotation.Url(src, link)) { append(evidence.claim!!) } else append(evidence.claim!!)
        }
        if (claims.isNotEmpty()) append(" · ")
        withLink(LinkAnnotation.Url(script.source.url, link)) { append(script.source.name) }
    }
    Text(text, style = MaterialTheme.typography.labelMedium)
}

// MARK: The script

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ScriptScreen(
    id: String,
    onBack: () -> Unit,
    onOpenProduction: (String) -> Unit,
    onRead: (String) -> Unit = {},
    onOpenEpisode: (String) -> Unit = {},
    onEditOwn: (String) -> Unit = {},
    onCastByEar: (String) -> Unit = {},
    onOpenScript: (String) -> Unit = {},
    onReadAt: (String, String?) -> Unit = { id, _ -> onRead(id) },
    onCollection: (String) -> Unit = {},
) {
    val plays = LocalAppContainer.current.plays
    val indexRows by plays.rows.collectAsState()
    var attempt by remember { mutableIntStateOf(0) }
    val loaded by produceState<PlayLoad>(PlayLoad.Loading, id, attempt) {
        value = PlayLoad.Loading
        value = try {
            plays.script(id)?.let { PlayLoad.Ready(it) } ?: PlayLoad.Missing
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (e: Exception) {
            PlayLoad.Failed
        }
    }
    Scaffold(topBar = { BackBar(onBack) }) { padding ->
        when (val l = loaded) {
            PlayLoad.Loading -> Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(Modifier.semantics { contentDescription = "Loading" })
            }
            PlayLoad.Missing -> EmptyMessage(
                if (com.example.appname.plays.OwnScript.isOwnId(id)) "This script is not on this device." else "This play is not on this device.", Modifier.padding(padding),
            )
            PlayLoad.Failed -> EmptyMessage(
                "This play could not be loaded. Check the connection.", Modifier.padding(padding),
                action = EmptyAction("Try again") { attempt++ },
            )
            is PlayLoad.Ready -> {
                val television = LocalIsTelevision.current
                LazyColumn(Modifier.fillMaxSize(), contentPadding = padding) {
                    // The index row carries what the script file does not: the form, era, life, scenes and pictures (contract §4.1).
                    val row = if (l.script.isOwn) null else (indexRows as? PlayLibraryFeed.Rows.Ready)?.rows?.firstOrNull { it.id == l.script.id }
                    playPage(
                        l.script, television, onOpenProduction, onRead = { onRead(l.script.id) },
                        ownFoot = { OwnFoot(l.script, onDeleted = onBack, onOpenEpisode = onOpenEpisode, onEdit = onEditOwn, onCastByEar = onCastByEar) },
                        row = row,
                        neighbors = if (row != null) ({ PlayNeighbors(row, television, onOpenScript, onReadAt, onCollection) }) else null,
                    )
                }
            }
        }
    }
}

private sealed interface PlayLoad {
    data object Loading : PlayLoad
    data object Missing : PlayLoad
    data object Failed : PlayLoad
    data class Ready(val script: PlayScript) : PlayLoad
}

/**
 * A play's page in direction D (ANDROID-DESIGN \u00a74.9a): the head board on the drama board with the
 * cast fingerprint in its mark slot, the one action, the parts as cards with their presence
 * strips, then the rights line. A TV records nothing, so it offers no start.
 */
fun LazyListScope.playPage(
    script: PlayScript,
    television: Boolean,
    onOpenProduction: (String) -> Unit,
    start: @Composable (RowFit) -> Unit = { fit ->
        StartEarDramaButton(script, onOpenProduction, fit.tight)
        ReadTogetherButton(script, fit.folded)
    },
    onRead: (() -> Unit)? = null,
    ownFoot: @Composable () -> Unit = {},
    /** The library's index row (B31 §3.5): the head's board, kicker and picture; with [neighbors], the scenes and the plays like it under the parts. */
    row: PlayRow? = null,
    neighbors: (@Composable () -> Unit)? = null,
) {
    item(key = "head") { PlayPageHead(script, kicker = playKicker(script), row = row) }
    if (!television) {
        item(key = "actions") {
            ActionRow(Modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S3.dp)) { fit ->
                start(fit)
                if (onRead != null) FoldButton(Icons.AutoMirrored.Outlined.MenuBook, "Read", fit.folded, onRead, description = "Read ${script.title}")
                Box {
                    var printing by remember { mutableStateOf(false) }
                    FoldButton(Icons.Outlined.Print, "Print", fit.folded, { printing = true }, description = "Print ${script.title}")
                    ScriptPrintMenu(script, null, printing) { printing = false }
                }
            }
        }
    }
    item(key = "parts-h") { SectionHeader("Parts") }
    item(key = "parts") {
        PartGrid(script.castParts) { part, modifier -> PartCard(script, part, Holder.DeviceVoice, recorded = false, modifier = modifier) }
    }
    if (neighbors != null) item(key = "neighbors") { neighbors() }
    item(key = "rights") { Box(Modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S4.dp)) { if (script.isOwn) ownFoot() else RightsLine(script) } }
}

/** What a play is, over its title; a person's own script is never called a radio or a stage play (PLAYS-DESIGN §13 item 9). */
internal fun playKicker(script: PlayListing): String = when (script.kind) {
    "own" -> "Your script"
    "stage" -> "Stage play"
    else -> "Radio play"
}

private fun lineCount(n: Int) = lineCountText(n)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun BackBar(onBack: () -> Unit, title: String = "") {
    TopAppBar(
        title = { if (title.isNotEmpty()) Text(title) },
        navigationIcon = {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back") }
        },
    )
}

@Composable
internal fun ErrorLine(text: String) {
    val haptics = rememberHaptics()
    LaunchedEffect(text) { haptics(Haptic.Error) }
    Text(text, style = MaterialTheme.typography.bodyMedium, color = AppSemantics.colors.error)
}

// MARK: The cast sheet

/** Who takes which part (§2.2-2.5). Parts are listed largest first; any open part can be taken, one recording at a time (Decision 067, C7). */
@Composable
fun ProductionScreen(
    id: String,
    onBack: () -> Unit,
    onRecord: (PartID) -> Unit,
    onReplace: (PartID, String) -> Unit = { _, _ -> },
    onReadAlong: () -> Unit = {},
    onEditOwn: (String) -> Unit = {},
    onCastByEar: (String) -> Unit = {},
) {
    val plays = LocalAppContainer.current.plays
    val productions by plays.store.productions.collectAsState()
    val production = productions.firstOrNull { it.id == id }
    val script = rememberCastScript(id)
    // The cast sheet holds its production: an empty one is never removed out from under it (PLAYS-DESIGN §2.3 rule 3a).
    DisposableEffect(id) {
        plays.store.hold(id)
        onDispose { plays.store.release(id); plays.acknowledgeDrift(id) }
    }
    val drifted by plays.drifted.collectAsState()
    var refusal by remember { mutableStateOf<String?>(null) }
    var taking by remember { mutableStateOf<PartID?>(null) }
    var confirmingDelete by remember { mutableStateOf(false) }
    var confirmingDeleteAll by remember { mutableStateOf(false) }
    var confirmingUnused by remember { mutableStateOf(false) }
    val haptics = rememberHaptics()
    val container = LocalAppContainer.current
    val sharing = container.sharing
    val television = LocalIsTelevision.current
    val account by container.accounts.account.collectAsState()
    val me = account?.userId
    val links by sharing.links.collectAsState()
    val records by sharing.records.collectAsState()
    val notSent by sharing.notSent.collectAsState()
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    // A TV plays back only (PLAYS-DESIGN §11.7): a shared production there is just a local one.
    val link = remember(id, links, television) { if (television) null else links[id] ?: sharing.linkOf(id) }
    val rec = records[id]
    // Record opens at the part's first line with no take, here or on the Worker, so going on never records a kept line again (walk WT-04).
    val record: (PartID) -> Unit = { part ->
        val at = script?.let { s -> plays.store.production(id)?.let { Relay.firstOpenLine(part, it, s, sharing.records.value[id]?.chosen.orEmpty()) } }
        if (at != null) onReplace(part, at) else onRecord(part)
    }
    val sheet = if (link != null && script != null) {
        remember(id, script) { SharedSheet(id, script, sharing, scope, context) { part -> record(part) } }
    } else {
        null
    }
    val voices = rememberDeviceVoices()
    val castHandle = rememberCast(voices, script, id)
    var pickingVoice by remember { mutableStateOf<PartID?>(null) }
    var syncError by remember { mutableStateOf<String?>(null) }
    var shareError by remember { mutableStateOf<String?>(null) }
    var invited by remember { mutableStateOf<String?>(null) }
    val lifecycle = androidx.lifecycle.compose.LocalLifecycleOwner.current.lifecycle
    LaunchedEffect(link?.pid, me, lifecycle) {
        if (link == null || me == null) return@LaunchedEffect
        // Takes kept while the director was away go when the sheet is opened again (§2.13 rule 6).
        launch { container.relay.kick(id) }
        // Re-read on every return to the screen and while it shows, never in the background (§11.7 rule 7).
        lifecycle.repeatOnLifecycle(androidx.lifecycle.Lifecycle.State.STARTED) {
            while (true) {
                try {
                    sharing.refresh(id)
                    syncError = null
                } catch (e: kotlinx.coroutines.CancellationException) {
                    throw e
                } catch (e: Exception) {
                    syncError = PlaysShare.line(e)
                }
                delay(20_000)
            }
        }
    }

    fun apply(change: (Production) -> Production): Boolean {
        val latest = plays.store.production(id) ?: return false
        return try {
            plays.store.save(change(latest))
            refusal = null
            true
        } catch (e: Relay.Refusal) {
            refusal = e.text
            false
        } catch (e: Exception) {
            refusal = e.message
            false
        }
    }

    Scaffold(topBar = { BackBar(onBack, production?.title.orEmpty()) }) { padding ->
        if (production == null || script == null) {
            if (production == null) EmptyMessage("This ear drama is not on this device.", Modifier.padding(padding))
            else {
                var late by remember { mutableStateOf(false) }
                LaunchedEffect(Unit) { delay(5000); late = true }
                androidx.compose.foundation.layout.Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                    if (late) Text("This script could not be read.", color = MaterialTheme.colorScheme.error)
                    else CircularProgressIndicator(Modifier.semantics { contentDescription = "Loading" })
                }
            }
            return@Scaffold
        }
        val lead = PlayLead.of(
            recorded = Relay.isComplete(production, script),
            held = Relay.order(script, production).filter { production.state(it).status == PartState.Status.Recording && Relay.missingLines(it, production, script).isNotEmpty() },
            take = Relay.next(production, script),
        )
        // My takes the director does not have yet (§2.13 rule 6), read again as the sender moves.
        val sending by container.relay.revision.collectAsState()
        val pendingByPart = remember(production, rec, me, sending) {
            if (rec == null) {
                emptyMap()
            } else {
                val gone = plays.store.share(id)?.sent.orEmpty().toSet()
                PlaysShare.pending(production, script, rec, me).filter { it.id !in gone }.groupingBy { it.part.raw }.eachCount()
            }
        }
        // Parts held on this device, one holder to a name typed at Take part (BIBLE C2).
        val doubled = remember(production, script) {
            ScriptReading.doubledFacts(script, script.castParts.mapNotNull { part ->
                val state = production.state(part.id)
                if (state.status != PartState.Status.Recording && state.status != PartState.Status.Done) null
                else ScriptReading.Holding(part.id, state.performer.orEmpty())
            })
        }
        LazyColumn(Modifier.fillMaxSize(), contentPadding = padding) {
            item(key = "head") { PlayHeadBoard(script, kicker = "Ear drama", title = production.title) }
            if (id in drifted) {
                item(key = "drift") { SectionCaption("The scene's lines changed. This ear drama is the whole play now.") }
            }
            item(key = "listen") {
                Box(Modifier.padding(top = Spacing.S3.dp)) { ListenThrough(production, script, sheet, castHandle, onReadAlong, lead = lead == PlayLead.Listen) }
            }
            val elsewhere = rec?.let { PlaysShare.recordingElsewhere(production, script, it, me) }
            if (elsewhere != null) item(key = "elsewhere") { SectionCaption(elsewhere) }
            // An own script's production is shared from nowhere yet (PLAYS-DESIGN §13): the button is absent, never dead.
            if (!television && link == null) {
                item(key = "share") {
                    ShareEntry(
                        signedIn = account != null,
                        readers = com.example.appname.plays.OwnShare.readersLine(script.isOwn),
                        error = shareError ?: notSent[id]?.let(PlaysShare::line),
                        onShare = { name ->
                            shareError = null
                            scope.launch {
                                try {
                                    val shared = sharing.share(id, script, name)
                                    // One act (§2.15): the link is made with the share, unless an own script's text is still owed.
                                    if (com.example.appname.plays.OwnShare.ownState(shared, me)?.let { it.state == "kept" } != false) {
                                        val (url, works) = sharing.makeInvite(id)
                                        invited = works
                                        context.shareLink(script.title, url)
                                    }
                                } catch (e: kotlinx.coroutines.CancellationException) {
                                    throw e
                                } catch (e: Exception) {
                                    shareError = PlaysShare.line(e)
                                }
                            }
                        },
                    )
                }
            }
            if (link != null && me == null) {
                item(key = "shared-signed-out") {
                    Column(Modifier.padding(horizontal = Spacing.S4.dp), verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
                        Text("Sharing needs an account.", style = MaterialTheme.typography.bodyMedium)
                        AccountRow()
                    }
                }
            }
            if (link != null && sheet != null) {
                if (!sheet.reported) syncError?.let { item(key = "sync-error") { Column(Modifier.padding(horizontal = Spacing.S4.dp)) { ErrorLine(it) } } }
                sharedCastRows(
                    sheet, rec, me, pendingByPart, record, onReplace, voiceChip = castHandle?.takeIf { !television }?.let { h -> { p: PartID -> VoiceChip(h, p, onClick = { pickingVoice = p }) } },
                    notSent = notSent[id], invited = invited, local = production, onReadTogether = { ReadTogetherButton(script) },
                    onEditCopy = {
                        scope.launch {
                            try {
                                val made = plays.own.copy(script)
                                val casting = made.ear != null && OwnScript.castCount(made.doc).let { (n, of) -> n < of }
                                if (casting && made.episode != null) onCastByEar(made.episode.id) else onEditOwn(made.id)
                            } catch (e: kotlinx.coroutines.CancellationException) {
                                throw e
                            } catch (e: Exception) {
                                refusal = OwnWords.notKept(e)
                            }
                        }
                    },
                )
            }
            if (link == null) {
                item(key = "parts-h") { SectionHeader("Parts") }
                item(key = "parts") {
                    PartGrid(script.castParts) { part, modifier ->
                        CastRow(
                            script = script,
                            part = part,
                            production = production,
                            both = doubled.firstOrNull { it.part == part.id }?.line,
                            modifier = modifier,
                            lead = lead,
                            // A TV plays back only (PLAYS-DESIGN §11.7): it draws each part's state and no verb.
                            verbs = !television,
                            voiceChip = castHandle?.takeIf { !television }?.let { h -> { VoiceChip(h, part.id, onClick = { pickingVoice = part.id }) } },
                            onRecord = { record(part.id) },
                            onTake = { taking = part.id },
                            onLeaveSilent = { apply { Relay.leaveSilent(part.id, it, script) } },
                            onPutDown = { if (apply { Relay.putDown(part.id, it) }) haptics(Haptic.Selection) },
                        )
                    }
                }
            }
            refusal?.let { item(key = "refusal") { Column(Modifier.padding(horizontal = Spacing.S4.dp)) { ErrorLine(it) } } }
            if (rec != null && rec.hiddenTakes > 0) {
                item(key = "hidden") {
                    Text(
                        if (rec.hiddenTakes == 1) "1 take is hidden from you." else "${rec.hiddenTakes} takes are hidden from you.",
                        Modifier.padding(horizontal = Spacing.S4.dp),
                        style = MaterialTheme.typography.labelMedium,
                    )
                }
            }
            item(key = "manage") {
                Column(Modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S4.dp)) {
                    if (castHandle != null && !television) {
                        TextButton(onClick = { castHandle.cast.recast(); castHandle.changed(); haptics(Haptic.Selection) }) { Text("Recast all") }
                    }
                    if (production.unusedTakes.isNotEmpty()) {
                        TextButton(onClick = { confirmingUnused = true }) { Text("Delete unused takes") }
                    }
                    TextButton(onClick = { confirmingDelete = true }) {
                        Text("Delete ear drama", color = AppSemantics.colors.error)
                    }
                    if (link != null && rec != null && rec.archive == null && PlaysShare.isDirector(rec, me)) {
                        TextButton(onClick = { confirmingDeleteAll = true }) {
                            Text("Delete for everyone", color = AppSemantics.colors.error)
                        }
                    }
                }
            }
        }
        taking?.let { part ->
            TakePartDialog(
                part = part,
                onDismiss = { taking = null },
                onTake = { name ->
                    taking = null
                    if (apply { Relay.take(part, name, it, script) }) record(part)
                },
            )
        }
        if (castHandle != null) pickingVoice?.let { VoicePickerSheet(castHandle, script, it) { pickingVoice = null } }
        if (confirmingUnused) {
            val n = production.unusedTakes.size
            DestructiveConfirm(
                message = if (n == 1) "Delete 1 unused take?" else "Delete $n unused takes?",
                action = "Delete",
                onConfirm = {
                    confirmingUnused = false
                    runCatching { plays.store.discardUnusedTakes(id) }.onFailure { refusal = it.message }
                },
                onDismiss = { confirmingUnused = false },
            )
        }
        if (confirmingDelete) DeleteProductionDialog(production, onDismiss = { confirmingDelete = false }, onDeleted = onBack)
        if (confirmingDeleteAll) {
            DestructiveConfirm(
                message = "Delete ${production.title} for everyone in it? Its takes leave the server.",
                action = "Delete for everyone",
                onConfirm = {
                    confirmingDeleteAll = false
                    scope.launch {
                        try {
                            sharing.deleteForEveryone(id)
                            plays.delete(production.id)
                            onBack()
                        } catch (e: kotlinx.coroutines.CancellationException) {
                            throw e
                        } catch (e: Exception) {
                            refusal = PlaysShare.line(e)
                        }
                    }
                },
                onDismiss = { confirmingDeleteAll = false },
            )
        }
    }
}

/** The who line of a part card (PLAYS-DESIGN §2.13 rule 1): who holds it and how far it is, or that it was left silent. */
internal fun partWho(part: CastPart, production: Production, script: PlayScript): String? {
    val state = production.state(part.id)
    // Sound counts cues and beds, Stage directions what is recorded, the rest silent (B32 §2 item 3, §3.1 item 1).
    val sound = part.id == PartID.SOUND
    val directions = part.id == PartID.DIRECTIONS
    val by = state.performer?.let { "$it · " }.orEmpty()
    return when {
        state.status == PartState.Status.Silent -> PartWords.line(state.status, null, 0, part.lineCount)
        sound && state.status == PartState.Status.Recording -> by + com.example.appname.plays.SoundCore.partLine(script, production, taken = true)
        sound && state.status == PartState.Status.Open ->
            com.example.appname.plays.SoundCore.partLine(script, production, taken = false).takeIf { com.example.appname.plays.SoundCore.summary(script, production).sounds > 0 }
        directions && state.status == PartState.Status.Recording -> by + com.example.appname.plays.SoundCore.directionsLine(script, production)
        else -> PartWords.line(state.status, state.performer, part.lineCount - Relay.missingLines(part.id, production, script).size, part.lineCount)
    }
}

/** A part's card on the cast sheet, with the verbs this part has now (§2.13 rule 1): Take part, Record and Put down, Record again, Leave silent. */
@Composable
internal fun CastRow(
    script: PlayScript,
    part: CastPart,
    production: Production,
    lead: PlayLead?,
    onRecord: () -> Unit,
    onTake: () -> Unit,
    onLeaveSilent: () -> Unit,
    onPutDown: () -> Unit,
    modifier: Modifier = Modifier,
    verbs: Boolean = true,
    voiceChip: (@Composable () -> Unit)? = null,
    both: String? = null,
) {
    val state = production.state(part.id)
    val full = Modifier.fillMaxWidth()
    PartCard(
        script = script,
        part = part,
        holder = holderOf(production, part.id),
        recorded = state.status == PartState.Status.Done,
        modifier = modifier,
        who = partWho(part, production, script),
        note = both,
        highlight = state.status == PartState.Status.Recording,
        whoSlot = if (state.status == PartState.Status.Open) voiceChip else null,
        actions = if (!verbs) null else ({
        when (state.status) {
            PartState.Status.Recording -> {
                if (lead == PlayLead.Record(part.id)) {
                    PrimaryButton(onClick = onRecord, modifier = full) { Text("Record") }
                } else {
                    OutlinedButton(onClick = onRecord, modifier = full, colors = wayColors()) { Text("Record") }
                }
                OutlinedButton(onClick = onPutDown, modifier = full, colors = wayColors()) { Text("Put down") }
                if (!part.id.isSpeaking) OutlinedButton(onClick = onLeaveSilent, modifier = full, colors = wayColors()) { Text("Leave silent") }
            }
            PartState.Status.Open, PartState.Status.Silent -> {
                if (lead == PlayLead.Take(part.id)) {
                    PrimaryButton(onClick = onTake, modifier = full) { Text("Take part") }
                } else {
                    OutlinedButton(onClick = onTake, modifier = full, colors = wayColors()) { Text("Take part") }
                }
                if (!part.id.isSpeaking && state.status == PartState.Status.Open) {
                    OutlinedButton(onClick = onLeaveSilent, modifier = full, colors = wayColors()) { Text("Leave silent") }
                }
            }
            PartState.Status.Done -> OutlinedButton(onClick = onRecord, modifier = full, colors = wayColors()) { Text("Record again") }
        }
        }),
    )
}


@Composable
private fun TakePartDialog(part: PartID, onDismiss: () -> Unit, onTake: (String) -> Unit) {
    var name by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(part.title) },
        text = {
            OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Your name") }, singleLine = true)
        },
        confirmButton = { TextButton(onClick = { onTake(name) }) { Text("Take part") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

/** Deleting a production deletes its folder: every take, the room tone, the mix (§6). */
@Composable
private fun DeleteProductionDialog(production: Production, onDismiss: () -> Unit, onDeleted: () -> Unit) {
    val plays = LocalAppContainer.current.plays
    val scope = rememberCoroutineScope()
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Delete ${production.title}?") },
        text = { Text("Every take is removed from this device.") },
        confirmButton = {
            TextButton(onClick = {
                onDismiss()
                scope.launch {
                    plays.delete(production.id)
                    onDeleted()
                }
            }) { Text("Delete", color = AppSemantics.colors.error) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

// MARK: Listen through, finish, keep

/**
 * Listening is open at any time (Decision 067). A complete play is Recorded (Decision 100): it plays its mix through the app's
 * one player, and is shared or saved as a file named by its title. Any other
 * play runs live: takes from their files, every other speech line read by the
 * device voice, labeled, writing nothing and never finishing the play.
 * Share and Save a copy are offered whenever the play is complete.
 */
@Composable
internal fun ListenThrough(production: Production, script: PlayScript, shared: SharedSheet?, voices: CastHandle?, onReadAlong: (() -> Unit)?, lead: Boolean = true) {
    val container = LocalAppContainer.current
    val plays = container.plays
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val haptics = rememberHaptics()
    val muted = com.example.appname.navigation.LocalPlayerMuted.current
    var mixing by remember { mutableStateOf(false) }
    var mixProgress by remember { mutableFloatStateOf(0f) }
    var error by remember { mutableStateOf<String?>(null) }
    var failedUse by remember { mutableStateOf<MixUse?>(null) }
    val now by container.playback.state.collectAsState()
    val mixId = "mix:${production.id}"
    val onMix = now.episode?.id == mixId
    var live by remember { mutableStateOf<LiveListen?>(null) }
    var liveJob by remember { mutableStateOf<Job?>(null) }
    var reportingTake by remember { mutableStateOf<String?>(null) }
    val complete = Relay.isComplete(production, script)
    // A sound this device lacks refuses the mix by name; Export without them leaves it out (B32 §7).
    var missing by remember { mutableStateOf<Pair<List<String>, MixUse>?>(null) }

    /** Renders the mix; null when a sound is not on this device (named in [missing]) or the render failed (in [error]). */
    suspend fun render(without: Boolean, use: MixUse): File? = try {
        missing = null
        plays.renderMix(production.id, without) { mixProgress = it }
    } catch (e: MixTimeline.MissingSounds) {
        missing = plays.missingNames(production.id, e.ids) to use
        null
    }

    /** The mix under the name it leaves with (Decision 100): a copy in the share folder, named by [mixFileName], carrying the credits (§2.14 rule 11). */
    suspend fun named(file: File): File = withContext(Dispatchers.IO) {
        val dir = File(context.cacheDir, "share").apply { mkdirs() }
        dir.listFiles()?.forEach { it.delete() }
        val copy = File(dir, mixFileName(production.title, "m4a")).also { file.copyTo(it, overwrite = true) }
        val classOnly = Credits.isClass(production, plays.store.share(production.id), container.sharing.records.value[production.id]?.classId)
        Mp4Tags.tag(copy, Credits.of(production, script, classOnly))
        copy
    }

    val saveCopy = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("audio/mp4")) { uri ->
        if (uri != null) scope.launch {
            mixing = true
            try {
                val file = render(false, MixUse.Save)?.let { named(it) }
                if (file != null) withContext(Dispatchers.IO) { (context.contentResolver.openOutputStream(uri) ?: throw java.io.IOException("no stream")).use { out -> file.inputStream().use { it.copyTo(out) } } }
                error = null
                failedUse = null
            } catch (e: CancellationException) { throw e } catch (e: Exception) { error = "The play could not be mixed."; failedUse = MixUse.Save } finally { mixing = false }
        }
    }

    fun use(what: MixUse, without: Boolean) {
        if (mixing) return
        if (what == MixUse.Save) { saveCopy.launch(mixFileName(production.title, "m4a")); return }
        scope.launch {
            mixing = true
            mixProgress = 0f
            try {
                shared?.prepareListen()
                val file = render(without, what) ?: return@launch
                error = null
                failedUse = null
                if (what == MixUse.Play) {
                    if (onMix) container.playback.togglePlay()
                    else container.playback.playFile(mixRow(production.id, production.title), android.net.Uri.fromFile(file).toString())
                } else shareMix(context, named(file))
            } catch (e: CancellationException) { throw e } catch (e: Exception) { error = "The play could not be mixed."; failedUse = what } finally { mixing = false }
        }
    }

    fun stopLive() {
        liveJob?.cancel()
        live?.close()
        liveJob = null
        live = null
    }

    DisposableEffect(production.chosenFingerprint) {
        onDispose { stopLive() }
    }

    Column(Modifier.fillMaxWidth().padding(horizontal = Spacing.S4.dp), verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
        val running = live
        when {
            running != null -> LiveListenPanel(running, script, onStop = { stopLive() }, onReport = shared?.let { { id: String -> reportingTake = id } })
            complete -> RecordedBlock(
                mixing = mixing, progress = mixProgress, playing = onMix && now.isPlaying, onMix = onMix, positionMs = now.positionMs, durationMs = now.durationMs,
                error = error, television = LocalIsTelevision.current,
                onPlay = { use(MixUse.Play, false) }, onShare = { use(MixUse.Share, false) }, onSave = { use(MixUse.Save, false) },
                onSeek = { container.playback.seekTo(it) }, onTryAgain = { failedUse?.let { u -> use(u, false) } },
            )
            else -> {
                val startListen: () -> Unit = start@{
                if (container.playback.state.value.isPlaying) container.playback.togglePlay()
                val cast = voices ?: return@start
                val listen = LiveListen(plays.store.takesFolder(production.id), cast.speaker).also {
                    it.muted = muted
                    it.speed = com.example.appname.plays.AlongModel.savedSpeed(context.getSharedPreferences("ed.reader", android.content.Context.MODE_PRIVATE))
                }
                live = listen
                liveJob = scope.launch {
                    try {
                        shared?.prepareListen()
                        val now = plays.store.production(production.id) ?: production
                        val plan = Relay.listenPlan(now, script) { !it.isSpeaking && cast.cast.resolve(it).read }
                        listen.run(plan, plays.listenCues(now, script, plan, muted))
                    } finally {
                        if (live === listen) {
                            listen.close()
                            live = null
                            liveJob = null
                        }
                    }
                }
                }
                val icon: @Composable androidx.compose.foundation.layout.RowScope.() -> Unit = {
                    Icon(Icons.Filled.PlayArrow, contentDescription = null)
                    Text("Listen through", Modifier.padding(start = Spacing.S2.dp))
                }
                if (lead) Button(onClick = startListen, enabled = voices != null, colors = playButtonColors(), content = icon)
                else OutlinedButton(onClick = startListen, enabled = voices != null, colors = wayColors(), content = icon)
            }
        }
        if (running == null && !mixing && !LocalIsTelevision.current && onReadAlong != null) {
            OutlinedButton(onClick = onReadAlong) {
                Icon(Icons.AutoMirrored.Outlined.MenuBook, contentDescription = null)
                Text("Read along", Modifier.padding(start = Spacing.S2.dp))
            }
        }
        missing?.let { (names, what) ->
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.Warning, contentDescription = null, tint = AppSemantics.colors.warning)
                Text(SoundCore.missingLine(names), style = MaterialTheme.typography.bodyMedium)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
                OutlinedButton(onClick = { use(what, true) }, colors = wayColors()) { Text(if (what == MixUse.Play) "Listen without them" else "Export without them") }
                TextButton(onClick = { missing = null }) { Text("Cancel") }
            }
        }
        shared?.error?.let { ErrorLine(it) }
    }
    reportingTake?.let { takeId ->
        ReportDialog(onDismiss = { reportingTake = null }, onReport = { reason, note ->
            reportingTake = null
            shared?.report(null, takeId, reason, note)
        })
    }
}

/** The line being heard, its speaker, and "Device voice" on a line the device reads, so a stand-in never passes as a person. */
@Composable
private fun LiveListenPanel(listen: LiveListen, script: PlayScript, onStop: () -> Unit, onReport: ((String) -> Unit)?) {
    val entry by listen.current.collectAsState()
    val line = entry?.let { e -> script.lines.firstOrNull { it.id == e.lineID } }
    if (LocalIsTelevision.current) {
        ReadAlongPanel(script, entry?.lineID, entry is Relay.ListenEntry.Voice)
        OutlinedButton(onClick = onStop) {
            Icon(Icons.Filled.Stop, contentDescription = null)
            Text("Stop", Modifier.padding(start = Spacing.S2.dp))
        }
        return
    }
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp), modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite }) {
        if (entry is Relay.ListenEntry.Voice) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.GraphicEq, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                Text("Device voice", Modifier.padding(start = Spacing.S1.dp), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
            }
        }
        line?.role?.let { Text(it, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        line?.let { Text(it.spokenText, style = MaterialTheme.typography.headlineSmall) }
    }
    OutlinedButton(onClick = onStop) {
        Icon(Icons.Filled.Stop, contentDescription = null)
        Text("Stop", Modifier.padding(start = Spacing.S2.dp))
    }
    // Another member's take arrived as m-{id}.wav (PlaysShare.bringHome): it can be reported from here.
    val heard = entry as? Relay.ListenEntry.TakeEntry
    if (onReport != null && heard != null && heard.take.file.startsWith("m-")) {
        TextButton(onClick = { onReport(heard.take.id) }) { Text("Report") }
    }
}

/**
 * The read-along panel on a TV (PLAYS-DESIGN §2.11 rule 10, ANDROID-DESIGN §4.17): the line heard with one before and
 * one after, the speaker in the part's hue, "Device voice" on a line the device reads. 28 sp body (the tvOS 29 pt
 * floor), no marks, no recording, never focusable: focus stays on Stop.
 */
@Composable
internal fun ReadAlongPanel(script: PlayScript, lineId: String?, deviceVoice: Boolean) {
    val dark = OnAir.colors.dark
    val (before, now, after) = ReadAlong.panel(script.lines, lineId ?: return)
    Column(
        Modifier.fillMaxWidth().semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
        verticalArrangement = Arrangement.spacedBy(Spacing.S3.dp),
    ) {
        listOf(before to false, now to true, after to false).forEach { (line, current) ->
            if (line == null) return@forEach
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.S1.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        line.part.title,
                        style = MaterialTheme.typography.bodyMedium.copy(fontSize = 28.sp, fontWeight = FontWeight.SemiBold),
                        color = genreColor(script.partHue(line.part), dark) ?: MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    if (current && deviceVoice) {
                        Text("Device voice", style = MaterialTheme.typography.bodyMedium.copy(fontSize = 28.sp), color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                Text(
                    line.spokenText,
                    style = MaterialTheme.typography.bodyMedium.copy(fontSize = 28.sp, fontWeight = if (current) FontWeight.SemiBold else FontWeight.Normal),
                    color = if (current) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }
}

enum class MixUse { Play, Share, Save }

/** The row the one Media3 player names a finished ear drama's mix by (lock screen, notification, seek). */
private fun mixRow(productionId: String, title: String) = EpisodeRow("mix:$productionId", "mix:$productionId", title, null, null, null, title, null, PLAY_BOARD)

/**
 * A recorded play's block (Decision 100, PLAYS-DESIGN §2.14): the state word, then Play, Share and Save a copy; Mixing shows its
 * progress, a failed mix says so with Try again. A TV shows the state alone.
 */
@Composable
private fun RecordedBlock(
    mixing: Boolean, progress: Float, playing: Boolean, onMix: Boolean, positionMs: Long, durationMs: Long, error: String?, television: Boolean,
    onPlay: () -> Unit, onShare: () -> Unit, onSave: () -> Unit, onSeek: (Long) -> Unit, onTryAgain: () -> Unit,
) {
    Text("Recorded", style = MaterialTheme.typography.titleMedium, modifier = Modifier.semantics { heading() })
    if (television) return
    when {
        mixing -> Column(verticalArrangement = Arrangement.spacedBy(Spacing.S1.dp)) {
            Text("Mixing", style = MaterialTheme.typography.labelMedium)
            LinearProgressIndicator(progress = { progress.coerceIn(0f, 1f) }, modifier = Modifier.fillMaxWidth().semantics { stateDescription = "${(progress * 100).toInt()} percent" })
        }
        error != null -> Column(verticalArrangement = Arrangement.spacedBy(Spacing.S1.dp)) {
            ErrorLine(error)
            OutlinedButton(onClick = onTryAgain) { Text("Try again") }
        }
        else -> {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
                Button(onClick = onPlay, colors = playButtonColors()) {
                    Icon(if (playing) Icons.Filled.Pause else Icons.Filled.PlayArrow, contentDescription = null)
                    Text(if (playing) "Pause" else "Play", Modifier.padding(start = Spacing.S2.dp))
                }
                OutlinedButton(onClick = onShare) {
                    Icon(Icons.Filled.Share, contentDescription = null)
                    Text("Share", Modifier.padding(start = Spacing.S2.dp))
                }
                OutlinedButton(onClick = onSave) { Text("Save a copy") }
            }
            if (onMix && durationMs > 0) {
                Slider(
                    value = positionMs.coerceIn(0, durationMs).toFloat(),
                    onValueChange = { onSeek(it.toLong()) },
                    valueRange = 0f..durationMs.toFloat(),
                    modifier = Modifier.semantics { contentDescription = "Position"; stateDescription = "${formatClock(positionMs)} of ${formatClock(durationMs)}" },
                    colors = SliderDefaults.colors(thumbColor = OnAir.colors.play, activeTrackColor = OnAir.colors.play),
                )
            }
        }
    }
}

/** The person's own act, through the share sheet (§2.7); only a recorded play is offered. */
private fun shareMix(context: Context, file: File) {
    val uri = FileProvider.getUriForFile(context, context.packageName + ".plays", file)
    val send = Intent(Intent.ACTION_SEND)
        .setType("audio/mp4")
        .putExtra(Intent.EXTRA_STREAM, uri)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    context.startActivity(Intent.createChooser(send, null))
}
