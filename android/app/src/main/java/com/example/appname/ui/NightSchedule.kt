package com.example.appname.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.appname.data.EpisodeRow
import com.example.appname.data.labelItem
import com.example.appname.data.hourET
import com.example.appname.data.nightWindow
import com.example.appname.ui.theme.Spacing

/**
 * "That night on the radio" (contract §3.3b, WEB-DESIGN §6.4f2): the evening of an air date as a
 * schedule, the hour first, [current] marked in its place. Twelve rows, then All of that night.
 * A column of rows on a phone, one row of cards on a TV.
 */
@Composable
fun NightSchedule(
    night: List<EpisodeRow>,
    current: String,
    onOpen: (String) -> Unit,
    onPlay: (EpisodeRow) -> Unit,
    modifier: Modifier = Modifier,
) {
    if (night.isEmpty()) return
    var all by rememberSaveable(current) { mutableStateOf(false) }
    val window = nightWindow(night.size, night.indexOfFirst { it.id == current }.coerceAtLeast(0))
    val shown = if (all) night else night.slice(window)
    val more = !all && window.count() < night.size
    Column(modifier) {
        SectionHeader("That night on the radio", Modifier.padding(top = Spacing.S4.dp).semantics { heading() })
        if (LocalIsTelevision.current) {
            // The All card goes when pressed: focus moves to the first card it added.
            var added by remember(current) { mutableStateOf<String?>(null) }
            val addedFocus = remember { FocusRequester() }
            LaunchedEffect(added) { if (added != null) runCatching { addedFocus.requestFocus() } }
            LazyRow(
                contentPadding = PaddingValues(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp),
                horizontalArrangement = Arrangement.spacedBy(Spacing.S3.dp),
            ) {
                items(shown, key = { it.id }) { row ->
                    NightCard(
                        row, here = row.id == current, onOpen = { onOpen(row.id) },
                        modifier = if (row.id == added) Modifier.focusRequester(addedFocus) else Modifier,
                    )
                }
                if (more) {
                    item(key = "all") {
                        Card(
                            onClick = {
                                added = night.indices.firstOrNull { it !in window }?.let { night[it].id }
                                all = true
                            },
                            modifier = Modifier.width(200.dp).height(NightCardHeight).tvFocusMark(),
                        ) {
                            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                Text("All of that night", style = MaterialTheme.typography.titleMedium)
                            }
                        }
                    }
                }
            }
        } else {
            shown.forEach { row -> NightRow(row, row.id == current, onOpen = { onOpen(row.id) }, onPlay = { onPlay(row) }) }
            if (more) {
                TextButton(onClick = { all = true }, modifier = Modifier.padding(horizontal = Spacing.S2.dp)) { Text("All of that night") }
            }
        }
    }
}

private val NightCardHeight = 148.dp

@Composable
private fun NightRow(row: EpisodeRow, here: Boolean, onOpen: () -> Unit, onPlay: () -> Unit) {
    val hour = hourET(row.airTime)
    val name = if (row.title == null) null else episodeTitle(row)
    val length = formatLength(row.lengthSeconds)
    val spoken = listOfNotNull(hour, row.seriesName, name, row.network, length).joinToString(", ")
    val lead: @Composable (Modifier) -> Unit = { m ->
        if (hour != null) HourBlock(hour, row.seriesGenre, m)
        else PictureWindow(row.seriesWindowArt, row.seriesName, row.seriesGenre, m, label = row.labelItem())
    }
    if (here) {
        val ink = MaterialTheme.colorScheme.onSurface
        GrammarRow(
            title = row.seriesName,
            visual = lead,
            onOpen = {},
            opens = false,
            sub = listOf(name, row.network),
            length = length,
            // Play's place stays empty, so the length stands in the column of the lengths around it.
            trailing = { Spacer(Modifier.width(32.dp)) },
            description = "This episode: $spoken",
            modifier = Modifier
                .background(MaterialTheme.colorScheme.surfaceVariant)
                .drawWithContent {
                    drawContent()
                    drawRect(ink, size = Size(4.dp.toPx(), size.height))
                },
        )
    } else {
        EpisodeListItem(
            row, showSeries = true, onOpen = onOpen, onPlay = onPlay,
            headline = row.seriesName, subLine = listOf(name, row.network), lead = lead, spoken = spoken,
        )
    }
}

@Composable
private fun NightCard(row: EpisodeRow, here: Boolean, onOpen: () -> Unit, modifier: Modifier = Modifier) {
    val top = listOfNotNull(hourET(row.airTime), row.network).joinToString(" \u00B7 ")
    val name = if (row.title == null) null else episodeTitle(row)
    Card(
        onClick = onOpen,
        modifier = modifier
            .width(320.dp)
            .height(NightCardHeight)
            .tvFocusMark()
            .semantics { if (here) stateDescription = "This episode" },
    ) {
        // This episode's card has the row's ink bar; a check on a card says played.
        val ink = MaterialTheme.colorScheme.onSurface
        val mark = if (here) Modifier.drawBehind { drawRect(ink, size = Size(6.dp.toPx(), size.height)) } else Modifier
        Column(Modifier.fillMaxSize().then(mark).padding(Spacing.S4.dp), verticalArrangement = Arrangement.spacedBy(Spacing.S1.dp)) {
            Text(top, style = MaterialTheme.typography.labelMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(row.seriesName, style = MaterialTheme.typography.titleMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
            if (name != null) Text(name, style = MaterialTheme.typography.bodySmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
    }
}
