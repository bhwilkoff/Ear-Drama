package com.example.appname.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.background
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.appname.data.EpisodeRow
import com.example.appname.data.HomeResume
import com.example.appname.data.labelItem
import com.example.appname.ui.LocalAppContainer
import com.example.appname.ui.LocalIsTelevision
import com.example.appname.ui.LocalUndoBar
import com.example.appname.ui.PictureWindow
import com.example.appname.ui.SectionHeading
import com.example.appname.ui.TextLink
import com.example.appname.ui.episodeTitle
import com.example.appname.ui.removeFromHistory
import com.example.appname.ui.theme.OnAir
import com.example.appname.ui.theme.Spacing
import com.example.appname.ui.tvFocusMark
import com.example.appname.ui.tvRemember
import kotlinx.coroutines.launch

/**
 * Home's Resume (ANDROID-DESIGN §4.1, Decision 105): one card on a phone, two side by side from 700 dp and on a TV,
 * History at the heading's right. It never wraps, scrolls or grows.
 */
@Composable
fun HomeResumeRow(
    cards: List<HomeResume.Card>,
    onHistory: () -> Unit,
    onPlay: (EpisodeRow) -> Unit,
    onOpenEpisode: (String) -> Unit,
    first: FocusRequester,
    screen: String,
    returnTo: String?,
    returnFocus: FocusRequester,
) {
    val television = LocalIsTelevision.current
    SectionHeading("Resume") { TextLink("History", onClick = onHistory) }
    Row(
        Modifier.fillMaxWidth().padding(start = Spacing.S4.dp, end = Spacing.S4.dp, bottom = Spacing.S4.dp),
        horizontalArrangement = Arrangement.spacedBy(Spacing.S4.dp),
    ) {
        cards.forEachIndexed { index, card ->
            val id = "resume|${card.episode.id}"
            val focus = (if (index == 0) Modifier.focusRequester(first) else Modifier)
                .then(if (id == returnTo) Modifier.focusRequester(returnFocus) else Modifier)
                .tvRemember(screen, id)
            val size = if (television) Modifier.width(376.dp).height(142.dp) else Modifier.weight(1f)
            ResumeTile(card, onPlay, onOpenEpisode, size, focus, titleLines = if (cards.size > 1) 2 else 1)
        }
        // One card on a wide screen keeps one column's width.
        if (!television && cards.size == 1 && isWide()) Box(Modifier.weight(1f))
    }
}

@Composable
private fun isWide(): Boolean {
    val width = with(androidx.compose.ui.platform.LocalDensity.current) {
        androidx.compose.ui.platform.LocalWindowInfo.current.containerSize.width.toDp()
    }
    return width >= 700.dp
}

@Composable
private fun ResumeTile(
    card: HomeResume.Card,
    onPlay: (EpisodeRow) -> Unit,
    onOpenEpisode: (String) -> Unit,
    modifier: Modifier,
    focus: Modifier,
    /** Two cards side by side hold two title lines each, so they stand the same height. */
    titleLines: Int,
) {
    val episode = card.episode
    val television = LocalIsTelevision.current
    val container = LocalAppContainer.current
    val undoBar = LocalUndoBar.current
    val scope = rememberCoroutineScope()
    var menu by remember { mutableStateOf(false) }
    val title = episodeTitle(episode)
    val say = "Resume: $title, ${episode.seriesName}" + (card.left?.let { ", $it" } ?: "")
    Box(modifier) {
        // The focus ring goes around the whole card, Play included (F10).
        Surface(
            color = MaterialTheme.colorScheme.surfaceContainerHigh,
            shape = MaterialTheme.shapes.medium,
            modifier = (if (television) Modifier.fillMaxSize() else Modifier.fillMaxWidth()).then(focus).tvFocusMark()
                .combinedClickable(onClickLabel = "Resume", onClick = { onPlay(episode) }, onLongClick = { menu = true })
                .semantics { contentDescription = say },
        ) {
            Row(Modifier.padding(Spacing.S3.dp), verticalAlignment = Alignment.CenterVertically) {
                PictureWindow(episode.seriesWindowArt, episode.seriesName, episode.seriesGenre, Modifier.size(76.dp), label = episode.labelItem())
                Spacer()
                Column(Modifier.weight(1f)) {
                    Text(
                        episode.seriesName, style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis,
                    )
                    // On a phone the title opens the episode; the rest of the card plays. A TV opens it from the menu.
                    Text(
                        title, style = MaterialTheme.typography.titleMedium, minLines = titleLines, maxLines = 2, overflow = TextOverflow.Ellipsis,
                        modifier = if (television) Modifier else Modifier.clickable(onClickLabel = "Open episode") { onOpenEpisode(episode.id) },
                    )
                    card.progress?.let {
                        LinearProgressIndicator(progress = { it }, modifier = Modifier.padding(top = Spacing.S1.dp).fillMaxWidth(), gapSize = 0.dp, drawStopIndicator = {})
                    }
                    card.left?.let { Text(it, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                }
                if (!television) {
                    IconButton(onClick = { onPlay(episode) }, modifier = Modifier.size(48.dp)) {
                        Box(Modifier.size(36.dp).clip(CircleShape).background(OnAir.colors.play), contentAlignment = Alignment.Center) {
                            Icon(Icons.Filled.PlayArrow, contentDescription = "Resume", tint = OnAir.colors.onPlay)
                        }
                    }
                }
            }
        }
        DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
            DropdownMenuItem(text = { Text("Open episode") }, onClick = { menu = false; onOpenEpisode(episode.id) })
            DropdownMenuItem(
                text = { Text("Remove from History") },
                onClick = { menu = false; scope.launch { removeFromHistory(container.user, undoBar, episode.id) } },
            )
        }
    }
}

@Composable
private fun Spacer() = androidx.compose.foundation.layout.Spacer(Modifier.width(Spacing.S3.dp))
