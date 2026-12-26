package com.example.appname.ui

import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.background
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.SwipeToDismissBox
import androidx.compose.material3.SwipeToDismissBoxValue
import androidx.compose.material3.Text
import androidx.compose.material3.rememberSwipeToDismissBoxState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.example.appname.data.EpisodeRow
import com.example.appname.data.Progress
import com.example.appname.data.UserStore
import com.example.appname.ui.theme.Spacing
import kotlinx.coroutines.launch

/**
 * The queue verbs (the web's Detail button and Library rows): add to the end,
 * remove, reorder. They never change what plays next (Decision 067).
 */

/** A long-press menu on an episode row: add or remove, and in the queue's own list, one step up or down. */
@Composable
fun QueueMenu(episodeId: String, open: Boolean, onDismiss: () -> Unit, inQueueList: Boolean = false, inHistory: Boolean = false, onOpenPage: (() -> Unit)? = null) {
    val container = LocalAppContainer.current
    val scope = rememberCoroutineScope()
    val undoBar = LocalUndoBar.current
    val queued by produceState(emptyList<String>(), open) { if (open) value = container.user.queue() }
    val index = queued.indexOf(episodeId)
    val started by produceState<Progress?>(null, open) {
        if (open) value = container.user.progress(episodeId)?.takeIf { !it.finished && it.positionMs > 0 }
    }
    DropdownMenu(expanded = open, onDismissRequest = onDismiss) {
        onOpenPage?.let { openPage ->
            DropdownMenuItem(text = { Text("Open episode") }, onClick = { onDismiss(); openPage() })
        }
        started?.let { p ->
            if (p.durationMs > 0) {
                DropdownMenuItem(
                    text = { Text("Mark as played") },
                    onClick = {
                        onDismiss()
                        scope.launch { container.user.save(episodeId, p.durationMs, p.durationMs) }
                        undoBar?.offer("Marked as played") { container.user.save(episodeId, p.positionMs, p.durationMs) }
                    },
                )
            }
            if (!inHistory) {
                DropdownMenuItem(
                    text = { Text("Remove from Continue") },
                    onClick = {
                        onDismiss()
                        scope.launch { container.user.forget(episodeId) }
                        undoBar?.offer("Removed from Continue") { container.user.save(episodeId, p.positionMs, p.durationMs) }
                    },
                )
            }
        }
        if (inHistory) {
            DropdownMenuItem(
                text = { Text("Remove from History") },
                onClick = { onDismiss(); scope.launch { removeFromHistory(container.user, undoBar, episodeId) } },
            )
        }
        if (index < 0) {
            DropdownMenuItem(
                text = { Text("Add to queue") },
                onClick = { onDismiss(); scope.launch { container.queue.add(episodeId) } },
            )
        } else {
            if (inQueueList) {
                DropdownMenuItem(
                    text = { Text("Move up") },
                    enabled = index > 0,
                    onClick = { onDismiss(); scope.launch { container.queue.move(episodeId, -1) } },
                )
                DropdownMenuItem(
                    text = { Text("Move down") },
                    enabled = index < queued.size - 1,
                    onClick = { onDismiss(); scope.launch { container.queue.move(episodeId, 1) } },
                )
            }
            DropdownMenuItem(
                text = { Text("Remove from queue") },
                onClick = { onDismiss(); scope.launch { container.queue.remove(episodeId) } },
            )
        }
    }
}

/** History's Remove, with Undo (the menu's item and the row's swipe). */
internal suspend fun removeFromHistory(user: UserStore, undoBar: UndoBar?, episodeId: String) {
    val was = user.progress(episodeId) ?: return
    user.forget(episodeId)
    undoBar?.offer("Removed from history") { user.restore(was) }
}

/** Detail's toggle, the web's "Add to queue" / "In queue" (`aria-pressed`). */
@Composable
fun QueueToggle(episodeId: String, folded: Boolean, modifier: Modifier = Modifier) {
    val container = LocalAppContainer.current
    val scope = rememberCoroutineScope()
    val changes by container.user.changes.collectAsState()
    val queued by produceState(false, changes) { value = episodeId in container.user.queue() }
    FoldButton(
        if (queued) Icons.Filled.Check else Icons.Filled.Add,
        if (queued) "In queue" else "Add to queue",
        folded,
        { scope.launch { if (queued) container.queue.remove(episodeId) else container.queue.add(episodeId) } },
        modifier,
    )
}

/** Library's Queue section: swipe a row away to remove it; long-press for Move up, Move down, Remove. */
@OptIn(ExperimentalMaterial3Api::class)
fun LazyListScope.queueSection(rows: List<EpisodeRow>, onOpen: (String) -> Unit, onPlay: (EpisodeRow) -> Unit) {
    item(key = "queue-h") { SectionHeader("Up next") }
    if (rows.isEmpty()) {
        item(key = "queue-empty") { SectionCaption("Episodes you add play in this order, after the one that is playing.") }
    }
    items(rows.size, key = { "q:" + rows[it].id }) { i -> QueueRow(rows[i], onOpen, onPlay) }
}

/** One queued episode: swipe away to remove, long-press for Move up, Move down, Remove. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun QueueRow(row: EpisodeRow, onOpen: (String) -> Unit, onPlay: (EpisodeRow) -> Unit) {
    run {
        val container = LocalAppContainer.current
        val state = rememberSwipeToDismissBoxState()
        LaunchedEffect(state.currentValue) {
            if (state.currentValue == SwipeToDismissBoxValue.EndToStart) container.queue.remove(row.id)
        }
        SwipeToDismissBox(
            state = state,
            enableDismissFromStartToEnd = false,
            backgroundContent = {
                Box(
                    Modifier.fillMaxSize().background(MaterialTheme.colorScheme.errorContainer)
                        .padding(horizontal = Spacing.S4.dp),
                    contentAlignment = Alignment.CenterEnd,
                ) {
                    Icon(Icons.Filled.Delete, contentDescription = "Remove from queue")
                }
            },
        ) {
            EpisodeListItem(
                row,
                showSeries = true,
                onOpen = { onOpen(row.id) },
                onPlay = { onPlay(row) },
                inQueueList = true,
                modifier = Modifier.background(MaterialTheme.colorScheme.surface),
            )
        }

    }
}
