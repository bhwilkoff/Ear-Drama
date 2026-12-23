package com.example.appname.ui

import android.text.format.Formatter
import androidx.compose.foundation.clickable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.Switch
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.stateDescription
import com.example.appname.data.DownloadRunState
import com.example.appname.data.StorageShares
import com.example.appname.data.runHeadline
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Scaffold
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import com.example.appname.data.DownloadPlan
import com.example.appname.data.DownloadRequest
import com.example.appname.data.isDownloadable
import kotlinx.coroutines.launch
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.WarningAmber
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.appname.data.DownloadRecord
import com.example.appname.data.EpisodeDetail
import com.example.appname.radio.RadioDownload
import com.example.appname.radio.RadioSlot
import androidx.compose.runtime.produceState
import com.example.appname.ui.theme.AppSemantics
import com.example.appname.ui.theme.Spacing
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.ProgressIndicatorDefaults
import androidx.compose.ui.graphics.takeOrElse

// Downloads on phone and tablet. A downloaded file is played, never exported:
// there is no share or open-with action anywhere (research 04 §11).

@Composable
fun byteText(bytes: Long): String = Formatter.formatShortFileSize(LocalContext.current, bytes)

/**
 * Episode Detail's download button, one of the action row's: Download, progress with Cancel,
 * Downloaded with Remove, or failed with Try Again. Only the idle state keeps a label, and it folds
 * to its icon with the row.
 */
@Composable
fun DownloadButton(detail: EpisodeDetail, folded: Boolean, modifier: Modifier = Modifier) {
    val downloads = LocalAppContainer.current.downloads
    val records by downloads.records.collectAsState()
    val id = detail.episode.id
    val record = records[id]
    val start = { downloads.download(detail, episodeTitle(detail.episode)) }
    // On a board, every state of this button takes the board's ink.
    val ink = LocalBoardInk.current
    val ring = ink.takeOrElse { ProgressIndicatorDefaults.circularColor }
    val content = ink.takeOrElse { LocalContentColor.current }
    CompositionLocalProvider(LocalContentColor provides content) { when (record?.state) {
        null -> if (detail.isDownloadable) {
            FoldButton(
                Icons.Outlined.Download, "Download", folded, start,
                modifier, enabled = detail.recordings.isNotEmpty(),
            )
        }
        DownloadRecord.State.Queued, DownloadRecord.State.Downloading -> {
            val fraction = record.fraction
            IconButton(onClick = { downloads.cancel(id) }, modifier = modifier.size(48.dp).tvFocusMark(CircleShape)) {
                if (fraction != null) {
                    CircularProgressIndicator(progress = { fraction }, modifier = Modifier.size(24.dp), color = ring, strokeWidth = 2.dp)
                } else {
                    CircularProgressIndicator(modifier = Modifier.size(24.dp), color = ring, strokeWidth = 2.dp)
                }
                Icon(
                    Icons.Outlined.Close,
                    contentDescription = "Cancel download",
                    modifier = Modifier.size(12.dp),
                )
            }
        }
        DownloadRecord.State.Downloaded -> {
            var menu by remember { mutableStateOf(false) }
            Box(modifier.size(48.dp)) {
                IconButton(onClick = { menu = true }, modifier = Modifier.size(48.dp).tvFocusMark(CircleShape)) {
                    Icon(Icons.Filled.CheckCircle, contentDescription = "Downloaded, ${byteText(record.receivedBytes)}. Options")
                }
                DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                    DropdownMenuItem(
                        text = { Text("Remove download · ${byteText(record.receivedBytes)}") },
                        onClick = { menu = false; downloads.remove(id) },
                    )
                }
            }
        }
        DownloadRecord.State.Failed -> IconButton(onClick = start, modifier = modifier.size(48.dp).tvFocusMark(CircleShape)) {
            Icon(Icons.Outlined.Refresh, contentDescription = "Download failed. Try again", tint = ink.takeOrElse { AppSemantics.colors.error })
        }
    } }
}

/**
 * Library's Downloads row: the count and the storage held, opening the
 * Downloads place. A bulk download is hundreds of rows, which would bury the
 * rest of Library (§4.6).
 */
fun LazyListScope.downloadsSection(records: Map<String, DownloadRecord>, totalBytes: Long, onOpen: () -> Unit) {
    if (records.isEmpty()) return
    item(key = "downloads") {
        val count = if (records.size == 1) "1 episode" else "${records.size} episodes"
        ListItem(
            modifier = Modifier.tvFocusMark().clickable(onClickLabel = "Open downloads", onClick = onOpen),
            leadingContent = { Icon(Icons.Outlined.Download, contentDescription = null) },
            headlineContent = { Text("Downloads") },
            trailingContent = { Text("$count · ${byteText(totalBytes)}", style = MaterialTheme.typography.labelMedium) },
        )
    }
}

/** Free and total bytes on the device's data volume. */
private fun deviceStorage(context: android.content.Context): Pair<Long, Long> = runCatching {
    val stat = android.os.StatFs(context.filesDir.path)
    stat.availableBytes to stat.totalBytes
}.getOrDefault(0L to 0L)

private fun waitingForWifi(context: android.content.Context): Boolean = runCatching {
    context.getSystemService(android.net.ConnectivityManager::class.java).isActiveNetworkMetered
}.getOrDefault(false)

/**
 * The Downloads place (ANDROID-DESIGN §4.6): what the device holds and what is free, the Wi-Fi rule,
 * the queue as one run (count, bytes, pause, cancel), the run's rows, then the finished downloads newest first.
 * A single Remove is undoable; Remove all asks first. A TV shows it read-only as a rail.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DownloadsScreen(onBack: () -> Unit, onOpenEpisode: (String) -> Unit, onFind: () -> Unit) {
    val container = LocalAppContainer.current
    val downloads = container.downloads
    val television = container.isTelevision
    val context = LocalContext.current
    val records by downloads.records.collectAsState()
    val wifiOnly by downloads.wifiOnly.collectAsState()
    val paused by downloads.paused.collectAsState()
    val runStart by downloads.runStartMs.collectAsState()
    var confirmingAll by rememberSaveable { mutableStateOf(false) }
    var confirmingCancel by rememberSaveable { mutableStateOf(false) }
    val snackbar = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    val hidden = remember { mutableStateListOf<String>() }
    DisposableEffect(Unit) { onDispose { hidden.toList().forEach(downloads::remove) } }
    val removeWithUndo: (String) -> Unit = { id ->
        hidden += id
        scope.launch {
            val result = snackbar.showSnackbar("Removed", actionLabel = "Undo", duration = SnackbarDuration.Short)
            if (result != SnackbarResult.ActionPerformed) downloads.remove(id)
            hidden -= id
        }
    }
    val visible = records.values.filter { it.episodeId !in hidden }
    val running = visible.filter { it.state != DownloadRecord.State.Downloaded }.sortedBy { it.addedAtMs }
    val finished = visible.filter { it.state == DownloadRecord.State.Downloaded }.sortedByDescending { it.addedAtMs }
    val run = DownloadRunState.of(visible, runStart, paused)
    val (free, total) = remember(records) { deviceStorage(context) }
    val used = finished.sumOf { it.receivedBytes }
    val storageText = "${byteText(used)} used by Ear Drama · ${byteText(free)} free"
    val waiting = if (wifiOnly && waitingForWifi(context)) "Waiting for Wi-Fi" else "Waiting"
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Downloads") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                },
            )
        },
        snackbarHost = { SnackbarHost(snackbar) },
    ) { padding ->
        if (television) {
            DownloadsRail(running, finished, run, storageText, waiting, onOpenEpisode, onFind, Modifier.padding(padding))
            return@Scaffold
        }
        LazyColumn(Modifier.fillMaxSize(), contentPadding = padding) {
            item(key = "storage") {
                Column(Modifier.fillMaxWidth().padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp)) {
                    StorageBar(StorageShares.of(used, free, total), "$storageText of ${byteText(total)}")
                    Meta(storageText, Modifier.padding(top = Spacing.S1.dp))
                }
            }
            item(key = "wifi") {
                ListItem(
                    modifier = Modifier.tvFocusMark().toggleable(value = wifiOnly, role = Role.Switch, onValueChange = downloads::setWifiOnly),
                    headlineContent = { Text("Wi-Fi only") },
                    trailingContent = { Switch(checked = wifiOnly, onCheckedChange = null) },
                )
            }
            if (records.isEmpty()) {
                item(key = "empty") { EmptyMessage("No downloads.", action = EmptyAction("Find episodes", onFind)) }
                return@LazyColumn
            }
            if (run != null) {
                item(key = "run") {
                    Column(Modifier.fillMaxWidth().padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp)) {
                        Text(runHeadline(run), style = MaterialTheme.typography.titleMedium)
                        run.totalBytes?.let { Meta("${byteText(run.receivedBytes)} of ${byteText(it)}") }
                        LinearProgressIndicator(
                            progress = { run.fraction },
                            modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.S2.dp)
                                .semantics { contentDescription = "${runHeadline(run)}, ${(run.fraction * 100).toInt()} percent" },
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
                            if (run.active > 0) {
                                TextButton(
                                    onClick = { if (run.paused) downloads.resume() else downloads.pause() },
                                    modifier = Modifier.tvFocusMark(),
                                ) { Text(if (run.paused) "Resume" else "Pause") }
                            }
                            if (run.failed > 0) {
                                TextButton(onClick = { downloads.retryAll() }, modifier = Modifier.tvFocusMark()) { Text("Try again") }
                            }
                            if (run.active > 0) {
                                TextButton(onClick = { confirmingCancel = true }, modifier = Modifier.tvFocusMark()) { Text("Cancel") }
                            }
                        }
                    }
                }
            }
            items(running, key = { "r:" + it.episodeId }) { record ->
                DownloadRow(
                    record, paused, waiting,
                    onOpen = { onOpenEpisode(record.episodeId) },
                    onRemove = { downloads.remove(record.episodeId) },
                    onRetry = { downloads.retry(record.episodeId) },
                )
            }
            if (finished.isNotEmpty()) {
                item(key = "h:done") { SectionHeader("Downloaded") }
                items(finished, key = { "d:" + it.episodeId }) { record ->
                    DownloadRow(
                        record, paused, waiting,
                        onOpen = { onOpenEpisode(record.episodeId) },
                        onRemove = { removeWithUndo(record.episodeId) },
                        onRetry = {},
                    )
                }
            }
            item(key = "foot") {
                TextButton(
                    onClick = { confirmingAll = true },
                    modifier = Modifier.padding(horizontal = Spacing.S2.dp).tvFocusMark(),
                ) {
                    Text("Remove all (${records.size})", color = MaterialTheme.colorScheme.error)
                }
            }
        }
    }
    if (confirmingAll) {
        val n = records.size
        ConfirmRemove(if (n == 1) "Remove 1 download?" else "Remove $n downloads?", "Remove all", onDismiss = { confirmingAll = false }) {
            downloads.removeAll()
        }
    }
    if (confirmingCancel) {
        ConfirmRemove("Cancel the remaining downloads?", "Cancel downloads", onDismiss = { confirmingCancel = false }) {
            downloads.cancelRun()
        }
    }
}

/** Used by Ear Drama over what else is used, on a track of the whole device. */
@Composable
private fun StorageBar(shares: StorageShares, description: String) {
    val ours = MaterialTheme.colorScheme.primary
    val other = MaterialTheme.colorScheme.outline
    val rest = MaterialTheme.colorScheme.surfaceVariant
    val oursWeight = if (shares.ours > 0f) maxOf(shares.ours, 0.01f) else 0f
    val restWeight = (1f - oursWeight - shares.other).coerceAtLeast(0.001f)
    Row(
        Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(4.dp)).background(rest)
            .semantics { contentDescription = description },
    ) {
        if (oursWeight > 0f) Box(Modifier.weight(oursWeight).fillMaxHeight().background(ours))
        if (shares.other > 0f) Box(Modifier.weight(shares.other).fillMaxHeight().background(other))
        Box(Modifier.weight(restWeight).fillMaxHeight())
    }
}

/** What a row says its state is, for TalkBack and for the rail. */
private fun stateWords(record: DownloadRecord, paused: Boolean, waiting: String, size: String): String = when (record.state) {
    DownloadRecord.State.Downloaded -> "Downloaded, $size"
    DownloadRecord.State.Queued -> if (paused) "Paused" else waiting
    DownloadRecord.State.Downloading ->
        if (paused) "Paused" else record.fraction?.let { "Downloading, ${(it * 100).toInt()} percent" } ?: "Downloading"
    DownloadRecord.State.Failed -> "Failed, ${failureText(record.failure)}"
}

/** The TV's Downloads: read-only, a rail of what is on the device and what is on its way, focus on the first. */
@Composable
private fun DownloadsRail(
    running: List<DownloadRecord>,
    finished: List<DownloadRecord>,
    run: DownloadRunState?,
    storageText: String,
    waiting: String,
    onOpenEpisode: (String) -> Unit,
    onFind: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(Spacing.S3.dp)) {
        Meta(storageText, Modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp))
        if (running.isEmpty() && finished.isEmpty()) {
            EmptyMessage("No downloads.", action = EmptyAction("Find episodes", onFind))
            return@Column
        }
        run?.let { Meta(runHeadline(it), Modifier.padding(horizontal = Spacing.S4.dp)) }
        LazyRow(
            contentPadding = PaddingValues(horizontal = Spacing.S4.dp),
            horizontalArrangement = Arrangement.spacedBy(Spacing.S3.dp),
        ) {
            items(running + finished, key = { it.episodeId }) { record ->
                val size = byteText(record.receivedBytes)
                val state = stateWords(record, false, waiting, size)
                Column(
                    Modifier.width(260.dp).tvFocusMark()
                        .clickable(onClickLabel = "Open episode") { onOpenEpisode(record.episodeId) }
                        .padding(Spacing.S3.dp)
                        .semantics { stateDescription = state },
                    verticalArrangement = Arrangement.spacedBy(Spacing.S1.dp),
                ) {
                    Text(record.title, style = MaterialTheme.typography.titleMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    Meta(record.seriesName)
                    Meta(state)
                }
            }
        }
    }
}

@Composable
internal fun ConfirmRemove(title: String, action: String, onDismiss: () -> Unit, onConfirm: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        confirmButton = {
            TextButton(onClick = { onDismiss(); onConfirm() }) {
                Text(action, color = MaterialTheme.colorScheme.error)
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

/** The words of a bulk download's question: the count, then about how much space (Decision 071). */
fun downloadPlanTitle(plan: DownloadPlan): String =
    if (plan.count == 1) "Download 1 episode?" else "Download ${plan.count} episodes?"

/** The room the system would give app files, counting what it can clear; unknown reads as plenty. */
private fun freeBytes(context: android.content.Context): Long = runCatching {
    val manager = context.getSystemService(android.os.storage.StorageManager::class.java)
    manager.getAllocatableBytes(manager.getUuidForPath(context.filesDir))
}.getOrDefault(Long.MAX_VALUE)

/** The warning when a run would not fit; Apple's own words for the same fact (VoicesOffer). */
fun notEnoughSpace(freeText: String): String = "Not enough space: $freeText free."

/**
 * A series page's Download action (§4.3): the whole run, the selected season,
 * or Remove downloads; a download asks first with the count and the space.
 */
@Composable
fun SeriesDownloadAction(seriesKey: String, allIds: List<String>, season: String?, seasonIds: List<String>?) {
    val container = LocalAppContainer.current
    val downloads = container.downloads
    val records by downloads.records.collectAsState()
    val scope = rememberCoroutineScope()
    var open by remember { mutableStateOf(false) }
    var plan by remember { mutableStateOf<DownloadPlan?>(null) }
    var confirmingRemove by remember { mutableStateOf(false) }
    val prepare: (List<String>) -> Unit = { ids ->
        open = false
        scope.launch {
            val db = container.catalog.awaitDb() ?: return@launch
            val requests = downloads.missing(ids).mapNotNull { id ->
                db.episodeDetail(id)?.let { DownloadRequest.from(it, episodeTitle(it.episode)) }
            }
            plan = DownloadPlan(requests, downloads.records.value).takeIf { it.count > 0 }
        }
    }
    Box {
        IconButton(onClick = { open = true }, modifier = Modifier.tvFocusMark(CircleShape)) {
            Icon(Icons.Outlined.Download, contentDescription = "Download")
        }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            DropdownMenuItem(
                text = { Text("Download all episodes") },
                enabled = remember(records, allIds) { downloads.missing(allIds).isNotEmpty() },
                onClick = { prepare(allIds) },
            )
            if (seasonIds != null) {
                DropdownMenuItem(
                    text = { Text("Download ${seasonLabel(season)}") },
                    enabled = remember(records, seasonIds) { downloads.missing(seasonIds).isNotEmpty() },
                    onClick = { prepare(seasonIds) },
                )
            }
            if (records.values.any { it.seriesKey == seriesKey }) {
                DropdownMenuItem(
                    text = { Text("Remove downloads", color = MaterialTheme.colorScheme.error) },
                    onClick = { open = false; confirmingRemove = true },
                )
            }
        }
    }
    val context = LocalContext.current
    plan?.let { p ->
        val free = freeBytes(context)
        val fits = p.fits(free)
        AlertDialog(
            onDismissRequest = { plan = null },
            title = { Text(downloadPlanTitle(p)) },
            text = if (!fits) {
                { Text(notEnoughSpace(byteText(free))) }
            } else {
                p.estimatedBytes?.let { bytes -> { Text("About ${byteText(bytes)}.") } }
            },
            confirmButton = {
                if (fits) TextButton(onClick = { plan = null; downloads.download(p) }) { Text("Download") }
            },
            dismissButton = { TextButton(onClick = { plan = null }) { Text("Cancel") } },
        )
    }
    if (confirmingRemove) {
        ConfirmRemove("Remove this series' downloads?", "Remove downloads", onDismiss = { confirmingRemove = false }) {
            downloads.removeSeries(seriesKey)
        }
    }
}

/** A download row: the record's own title and series, so it stays readable with no network and across catalog swaps. */
@Composable
private fun DownloadRow(
    record: DownloadRecord,
    paused: Boolean,
    waiting: String,
    onOpen: () -> Unit,
    onRemove: () -> Unit,
    onRetry: () -> Unit,
) {
    val size = byteText(record.receivedBytes)
    val failed = record.state == DownloadRecord.State.Failed
    ListItem(
        modifier = Modifier.tvFocusMark()
            .clickable(onClickLabel = "Open episode", onClick = onOpen)
            .semantics { stateDescription = stateWords(record, paused, waiting, size) },
        leadingContent = {
            when (record.state) {
                DownloadRecord.State.Downloaded -> Icon(Icons.Filled.CheckCircle, contentDescription = null)
                DownloadRecord.State.Queued -> Icon(Icons.Outlined.Schedule, contentDescription = null)
                DownloadRecord.State.Downloading -> {
                    val fraction = record.fraction
                    if (fraction != null && !paused) {
                        CircularProgressIndicator(progress = { fraction }, modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
                    } else if (paused) {
                        Icon(Icons.Outlined.Schedule, contentDescription = null)
                    } else {
                        CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
                    }
                }
                DownloadRecord.State.Failed -> Icon(Icons.Outlined.WarningAmber, contentDescription = null, tint = AppSemantics.colors.error)
            }
        },
        headlineContent = { Text(record.title, maxLines = 2, overflow = TextOverflow.Ellipsis) },
        supportingContent = {
            val detail = when (record.state) {
                DownloadRecord.State.Downloaded -> size
                DownloadRecord.State.Failed -> failureText(record.failure)
                DownloadRecord.State.Queued -> if (paused) "Paused" else waiting
                DownloadRecord.State.Downloading ->
                    if (paused) "Paused" else if (record.expectedBytes > 0) "$size of ${byteText(record.expectedBytes)}" else null
            }
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
                Text(record.seriesName, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
                if (detail != null) Text(detail, color = if (failed) AppSemantics.colors.error else Color.Unspecified)
            }
        },
        trailingContent = {
            Row {
                if (failed) {
                    IconButton(onClick = onRetry, modifier = Modifier.tvFocusMark(CircleShape)) {
                        Icon(Icons.Outlined.Refresh, contentDescription = "Try again")
                    }
                }
                IconButton(onClick = onRemove, modifier = Modifier.tvFocusMark(CircleShape)) {
                    Icon(
                        if (record.isActive) Icons.Outlined.Close else Icons.Outlined.Delete,
                        contentDescription = if (record.isActive) "Cancel download" else "Remove download",
                    )
                }
            }
        },
    )
}

/** What a failed download says about itself; a cause nobody can tell is "Download failed". */
fun failureText(failure: DownloadRecord.Failure?): String = when (failure) {
    DownloadRecord.Failure.Space -> "Not enough space"
    DownloadRecord.Failure.Unavailable -> "Not available"
    DownloadRecord.Failure.Network -> "Connection lost"
    null -> "Download failed"
}

/**
 * Saves an evening's or a station's real episodes for the radio to play with no network (H10): only the slots that have not ended
 * and whose rights are documented, as ordinary rows in the Downloads place, after the ask "N episodes, about X. Wi-Fi only." Absent
 * on a TV, and absent when nothing is left to save. [details] resolves the slots' episodes.
 */
@Composable
fun RadioDownloadButton(slots: List<RadioSlot>, details: suspend () -> Map<String, EpisodeDetail>, modifier: Modifier = Modifier) {
    if (LocalIsTelevision.current) return
    val container = LocalAppContainer.current
    val downloads = container.downloads
    val records by downloads.records.collectAsState()
    val wifiOnly by downloads.wifiOnly.collectAsState()
    val resolved by produceState<Map<String, EpisodeDetail>?>(null, slots) { value = details() }
    val plan = remember(resolved, records) {
        resolved?.let { d ->
            DownloadPlan(RadioDownload.requests(slots, java.time.Instant.now(), d) { episodeTitle(it.episode) }, records).takeIf { it.count > 0 }
        }
    } ?: return
    var asking by remember { mutableStateOf(false) }
    IconButton(onClick = { asking = true }, modifier = modifier.tvFocusMark(CircleShape)) {
        Icon(Icons.Outlined.Download, contentDescription = "Download for offline")
    }
    if (asking) {
        val context = LocalContext.current
        val free = freeBytes(context)
        val fits = plan.fits(free)
        AlertDialog(
            onDismissRequest = { asking = false },
            text = { Text(if (fits) RadioDownload.ask(plan.count, plan.estimatedBytes?.let { byteText(it) }, wifiOnly) else notEnoughSpace(byteText(free))) },
            confirmButton = {
                if (fits) TextButton(onClick = { asking = false; downloads.downloadRadio(plan, RadioDownload.holdUntilMs(slots)) }) { Text("Download") }
            },
            dismissButton = { TextButton(onClick = { asking = false }) { Text("Cancel") } },
        )
    }
}
