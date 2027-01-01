package com.example.appname.ui

import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.offset
import androidx.compose.ui.layout.layout
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.foundation.layout.RowScope
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonColors
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import com.example.appname.data.Artwork
import com.example.appname.data.DownloadRecord
import com.example.appname.data.RowStatus
import com.example.appname.data.Progress
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.appname.app.AppContainer
import com.example.appname.data.undatedBare
import com.example.appname.data.CatalogDatabase
import com.example.appname.data.EpisodeDetail
import com.example.appname.data.EpisodeRow
import com.example.appname.data.PersonRow
import com.example.appname.data.SeriesRow
import com.example.appname.data.labelItem
import com.example.appname.ui.theme.OnAir
import com.example.appname.ui.theme.Spacing
import java.util.Locale
import kotlinx.coroutines.launch

val LocalAppContainer = compositionLocalOf<AppContainer> { error("AppContainer not provided") }

/** A query's state on screen: the four states of `universal-feature-states`. */
sealed interface Loadable<out T> {
    data object Loading : Loadable<Nothing>
    data class Ready<T>(val value: T) : Loadable<T>
    /** No catalog could be opened on this device. */
    data object NoCatalog : Loadable<Nothing>
    data object Failed : Loadable<Nothing>
}

/**
 * Runs [query] against the open catalog, re-running whenever the catalog
 * swaps (dbVersion), a [keys] value changes, or (with [watchUser]) the
 * listener's own records change.
 * The previous value stays on screen while a re-run is in flight. With
 * [memo], a screen that leaves and re-enters composition (Home after Back or
 * a tab switch) draws its last value at once and re-runs behind it.
 */
@Composable
fun <T> rememberCatalogQuery(
    vararg keys: Any?,
    watchUser: Boolean = false,
    memo: String? = null,
    query: suspend (CatalogDatabase) -> T,
): State<Loadable<T>> {
    val container = LocalAppContainer.current
    val dbVersion by container.catalog.dbVersion.collectAsState()
    val userChanges by container.user.changes.collectAsState()
    val userKey = if (watchUser) userChanges else 0
    val initial: Loadable<T> = memo?.let { ScreenMemo.get<Loadable.Ready<T>>(it) } ?: Loadable.Loading
    return produceState(initial, dbVersion, userKey, *keys) {
        val db = container.catalog.awaitDb()
        value = if (db == null) Loadable.NoCatalog else try {
            Loadable.Ready(query(db)).also { ready -> memo?.let { ScreenMemo.put(it, ready) } }
        } catch (e: kotlin.coroutines.cancellation.CancellationException) {
            // A restarted query (new keys, new catalog) is not a failed one: caught, it drew the error over the next.
            throw e
        } catch (e: Throwable) {
            // The screen only says the catalog could not be read; the cause is in logcat.
            android.util.Log.w("EarDrama", "catalog query failed (version $dbVersion, $memo)", e)
            Loadable.Failed
        }
    }
}

/**
 * The last value each named screen query produced, for the life of the
 * process. Navigation drops a screen's composition, and with it every
 * produceState; this is what lets the screen come back drawn (2026-11-14:
 * Home blanked to a spinner on every return).
 */
/** stations.json as Home and Stations last read it. */
const val STATIONS_MEMO = "stations"

object ScreenMemo {
    private val values = java.util.concurrent.ConcurrentHashMap<String, Any>()

    @Suppress("UNCHECKED_CAST")
    fun <T> get(name: String): T? = values[name] as? T

    fun put(name: String, value: Any) {
        values[name] = value
    }
}

/** Renders loading, no-catalog and failed; calls [content] with a ready value. */
@Composable
fun <T> LoadableContent(state: Loadable<T>, modifier: Modifier = Modifier, content: @Composable (T) -> Unit) {
    when (state) {
        Loadable.Loading -> CenteredBox(modifier) {
            CircularProgressIndicator(Modifier.semantics { contentDescription = "Loading" })
        }
        Loadable.NoCatalog, Loadable.Failed -> RetryMessage(catalogProblem(state, LocalOnline.current)!!, modifier)
        is Loadable.Ready -> content(state.value)
    }
}

/**
 * The words a catalog screen shows instead of its rows. With no catalog and no
 * network the cause is the network: a neutral offline sentence (web §7.3).
 */
fun catalogProblem(state: Loadable<*>, online: Boolean): String? = when (state) {
    Loadable.NoCatalog -> if (online) "No catalog on this device yet." else OFFLINE_LINE
    Loadable.Failed -> "The catalog could not be read."
    else -> null
}

@Composable
private fun RetryMessage(text: String, modifier: Modifier) {
    val container = LocalAppContainer.current
    val scope = rememberCoroutineScope()
    CenteredBox(modifier) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(text, style = MaterialTheme.typography.bodyMedium, textAlign = TextAlign.Center)
            Spacer(Modifier.height(Spacing.S4.dp))
            Button(onClick = { scope.launch { container.catalog.refresh() } }) { Text("Try again") }
        }
    }
}

/** A filled button for the primary action (Play, Listen through, Listen live): On Air's ink (§6.1a). */
@Composable
fun playButtonColors(): ButtonColors =
    ButtonDefaults.buttonColors(containerColor = OnAir.colors.play, contentColor = OnAir.colors.onPlay)

/** The one Play button (ANDROID-DESIGN R10): the ink fill, the triangle, the standard icon gap, one line of words. */
@Composable
fun PlayButton(label: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true) {
    Button(
        onClick = onClick,
        modifier = modifier.tvFocusMark(),
        enabled = enabled,
        colors = playButtonColors(),
        contentPadding = ButtonDefaults.ButtonWithIconContentPadding,
    ) {
        Icon(Icons.Filled.PlayArrow, contentDescription = null)
        Spacer(Modifier.size(ButtonDefaults.IconSpacing))
        Text(label, maxLines = 1)
    }
}

/** The filled Start recording button: red, which means recording and nothing else (§6.1a). */
@Composable
fun recordButtonColors(): ButtonColors =
    ButtonDefaults.buttonColors(containerColor = OnAir.colors.record, contentColor = OnAir.colors.onRecord)

/** The one ink button of a making screen (PLAYS-DESIGN §2.16): a screen draws at most one; every other act is outlined or a link. */
@Composable
fun PrimaryButton(onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, content: @Composable RowScope.() -> Unit) {
    Button(onClick = onClick, modifier = modifier, enabled = enabled, colors = playButtonColors(), content = content)
}

/** The red button that opens the microphone: Start recording, nothing else (§6.1a). */
@Composable
fun RecordButton(onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, content: @Composable RowScope.() -> Unit) {
    Button(onClick = onClick, modifier = modifier, enabled = enabled, colors = recordButtonColors(), content = content)
}

/** The one way on from an empty state: a verb and what it does. */
data class EmptyAction(val label: String, val onClick: () -> Unit)

/**
 * The one empty state (§7.1a): the fact and, when one exists, one productive
 * action. It sits beside the navigation the screen carries, never in its place.
 * On a TV the action takes the focus, unless the screen keeps it where the
 * listener just pressed ([claimTvFocus] false).
 */
@Composable
fun EmptyMessage(
    text: String,
    modifier: Modifier = Modifier,
    action: EmptyAction? = null,
    claimTvFocus: Boolean = true,
) {
    val fill = if (action == null) Modifier.fillMaxSize() else Modifier.fillMaxWidth()
    Column(
        modifier = modifier.then(fill).padding(Spacing.S6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(Spacing.S3.dp, Alignment.CenterVertically),
    ) {
        Text(
            text,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center,
        )
        if (action != null) {
            val focus = remember { FocusRequester() }
            if (claimTvFocus) ClaimTvFocus(focus, action.label)
            FilledTonalButton(onClick = action.onClick, modifier = Modifier.focusRequester(focus).tvFocusMark()) {
                Text(action.label)
            }
        }
    }
}

@Composable
fun CenteredBox(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    Column(
        modifier = modifier.fillMaxSize().padding(Spacing.S6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) { content() }
}

/** An empty Library section's one line: what it would hold, a fact and never an invitation (§4.6). */
@Composable
fun SectionCaption(text: String, modifier: Modifier = Modifier) {
    Text(
        text,
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = modifier.padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp),
    )
}

/** Draws past a column's 16 dp side margin, for a heading or list row that brings its own: the page then has one margin. */
fun Modifier.bleed(side: Dp = Spacing.S4.dp): Modifier = layout { measurable, constraints ->
    val past = side.roundToPx()
    val placed = measurable.measure(constraints.offset(horizontal = past * 2))
    layout((placed.width - past * 2).coerceAtLeast(0), placed.height) { placed.place(-past, 0) }
}

@Composable
fun SectionHeader(text: String, modifier: Modifier = Modifier) {
    Text(
        text,
        style = MaterialTheme.typography.headlineSmall,
        modifier = modifier
            .padding(horizontal = Spacing.S4.dp, vertical = Spacing.S2.dp)
            .semantics { heading() },
    )
}

private val AIR_DATE = Regex("""^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$""")

/**
 * R1: the date is the identity, kept at the precision the catalog has, and never an ISO string on
 * screen (owner, 2026-10-31): "Sep 17, 1949" (the device's medium date), "Sep 1949", "1949".
 */
fun formatAirDate(date: String?, locale: Locale = Locale.getDefault()): String? =
    airDateText(date, locale, java.time.format.FormatStyle.MEDIUM, "LLL y")

/**
 * The episode page's date: the device's full form with its weekday ("Tuesday, May 25, 1943"), a month
 * as "May 1943", a year as "1943", each as precise as the catalog is (R1).
 */
fun formatAirDateLong(date: String?, locale: Locale = Locale.getDefault()): String? =
    airDateText(date, locale, java.time.format.FormatStyle.FULL, "LLLL y")

private val TITLE_DATE = Regex("""\b\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])\b""")

/** A title the upload spelled with an ISO date ("Show (1947-04-14)") shows that date as a person reads it. */
fun spellingDates(title: String, locale: Locale = Locale.getDefault()): String =
    TITLE_DATE.replace(title) { formatAirDate(it.value, locale) ?: it.value }

private fun airDateText(date: String?, locale: Locale, style: java.time.format.FormatStyle, monthPattern: String): String? {
    val d = date?.takeIf { it.isNotBlank() } ?: return null
    val m = AIR_DATE.matchEntire(d) ?: return d
    val year = m.groupValues[1].toInt()
    val month = m.groupValues[2].takeIf { it.isNotEmpty() }?.toInt() ?: return m.groupValues[1]
    val day = m.groupValues[3].takeIf { it.isNotEmpty() }?.toInt()
    return try {
        if (day == null) {
            java.time.YearMonth.of(year, month).format(java.time.format.DateTimeFormatter.ofPattern(monthPattern, locale))
        } else {
            java.time.LocalDate.of(year, month, day).format(java.time.format.DateTimeFormatter.ofLocalizedDate(style).withLocale(locale))
        }
    } catch (_: java.time.DateTimeException) {
        d
    }
}

/** "30 min", or null when the length is unknown (LibriVox chapters are stored as 0). */
fun formatLength(seconds: Double?): String? =
    seconds?.takeIf { it >= 60 }?.let { "${(it / 60).toInt()} min" }

fun formatClock(ms: Long): String {
    val total = (ms / 1000).coerceAtLeast(0)
    val h = total / 3600
    val m = (total % 3600) / 60
    val s = total % 60
    return if (h > 0) String.format(Locale.US, "%d:%02d:%02d", h, m, s)
    else String.format(Locale.US, "%d:%02d", m, s)
}

/** "1949–50" for a broadcast season, "Undated" for the null season. */
fun seasonLabel(season: String?): String = season?.replace('-', '–') ?: "Undated"

fun episodeTitle(row: EpisodeRow): String =
    row.title?.takeIf { it.isNotBlank() }?.let(::spellingDates) ?: row.num?.let { "No. $it" } ?: formatAirDate(row.airDate) ?: row.seriesName

/** The share sheet's title for an episode, the web's: "Sorry, Wrong Number (1943-05-25)". */
fun episodeShareTitle(row: EpisodeRow): String = "${episodeTitle(row)} (${formatAirDate(row.airDate) ?: "undated"})"

fun seriesYears(row: SeriesRow): String? {
    val first = row.firstDate?.take(4) ?: return null
    val last = row.lastDate?.take(4)
    return if (last == null || last == first) first else "$first–$last"
}

/**
 * An episode row (R11b, the one grammar): the date block leads (R1) in a list of one series, the
 * series' window where the list mixes series; then the title, the sub line (the series and date
 * where series mix, then [supporting]), the length, and Play. Tapping opens Detail; long press
 * opens the queue menu.
 */
@Composable
fun EpisodeListItem(
    row: EpisodeRow,
    showSeries: Boolean,
    onOpen: () -> Unit,
    onPlay: () -> Unit,
    modifier: Modifier = Modifier,
    supporting: String? = null,
    inQueueList: Boolean = false,
    /** Library's History: the long press also removes the row. */
    inHistory: Boolean = false,
    /** History's row plays when pressed; its menu opens the page. */
    onOpenPage: (() -> Unit)? = null,
    /** Search's transcript match: the line as said, verbatim from the automatic transcript. */
    quote: String? = null,
    /** A schedule's row (§3.3b): the show's name leads, over its own sub line, behind [lead] (the hour). */
    headline: String? = null,
    subLine: List<Any?>? = null,
    lead: (@Composable (Modifier) -> Unit)? = null,
    spoken: String? = null,
) {
    var menuOpen by remember { mutableStateOf(false) }
    val title = episodeTitle(row)
    val container = LocalAppContainer.current
    val changes by container.user.changes.collectAsState()
    val progress by produceState<Progress?>(null, row.id, changes) { value = container.user.progress(row.id) }
    val records by container.downloads.records.collectAsState()
    val downloaded = records[row.id]?.state == DownloadRecord.State.Downloaded
    val played = RowStatus.played(progress)
    val left = RowStatus.left(progress)
    // History says Played in words and draws the half-heard line; other lists keep the check.
    val length = left ?: "Played".takeIf { inHistory && played } ?: formatLength(row.lengthSeconds)
    val heard = progress?.takeIf { inHistory && !it.finished && it.positionMs > 0 && it.durationMs > 0 }
    val date = formatAirDate(row.airDate)
    Box {
        GrammarRow(
            title = headline ?: title,
            visual = lead ?: { m ->
                if (showSeries || undatedBare(row.airDate, row.num)) PictureWindow(row.seriesWindowArt, row.seriesName, row.seriesGenre, m, label = row.labelItem())
                else DateBlock(row.airDate, row.num, row.seriesGenre, m)
            },
            onOpen = onOpen,
            modifier = modifier,
            sub = subLine ?: if (showSeries) listOf(row.seriesName, date ?: "Undated", supporting) else listOf(supporting),
            length = length,
            played = played && !inHistory,
            progress = heard?.let { it.positionMs.toFloat() / it.durationMs },
            downloaded = downloaded,
            onPlay = onPlay,
            openLabel = if (onOpenPage != null) "Play episode" else "Open episode",
            playDescription = "Play $title",
            description = spoken ?: listOfNotNull(
                title, row.seriesName.takeIf { showSeries }, date ?: "Undated", supporting, length,
                "Played".takeIf { played && !inHistory }, "Downloaded".takeIf { downloaded },
            ).joinToString(", "),
            onLongClick = { menuOpen = true },
            quote = quote,
        )
        QueueMenu(row.id, menuOpen, { menuOpen = false }, inQueueList, inHistory, onOpenPage)
    }
}

/** A person in Search: the portrait in a round window, else the monogram, the name, how many episodes credit them. */
@Composable
fun PersonListItem(row: PersonRow, onOpen: () -> Unit) {
    GrammarRow(
        title = row.person.name,
        visual = { m -> PersonWindow(row.person.art, row.person.name, m) },
        onOpen = onOpen,
        sub = listOf(episodeCount(row.episodes)),
        openLabel = "Open person",
    )
}

/** A person's window: the portrait cropped round, else the monogram on the neutral board. */
@Composable
fun PersonWindow(art: Artwork?, name: String, modifier: Modifier = Modifier) {
    Box(modifier.clip(CircleShape)) { PictureWindow(art, name, null, Modifier.fillMaxSize(), round = true) }
}

/** A window for a series known only by its key (a station's slot): the title block until the catalog answers. */
@Composable
fun SeriesKeyWindow(key: String, name: String, modifier: Modifier = Modifier) {
    val container = LocalAppContainer.current
    val dbVersion by container.catalog.dbVersion.collectAsState()
    val row by produceState<SeriesRow?>(null, key, dbVersion) {
        value = if (key.isEmpty()) null else container.catalog.awaitDb()?.series(key)
    }
    PictureWindow(row?.windowArt, name, row?.genre, modifier, label = row?.labelItem())
}

fun episodeCount(n: Int): String = "%,d %s".format(n, if (n == 1) "episode" else "episodes")

/** A series row (R11b): its window, the name, and the years and count as an event line. */
@Composable
fun SeriesListItem(row: SeriesRow, onOpen: () -> Unit) {
    GrammarRow(
        title = row.name,
        visual = { m -> PictureWindow(row.windowArt, row.name, row.genre, m, label = row.labelItem()) },
        onOpen = onOpen,
        sub = listOf(seriesYears(row), episodeCount(row.episodes)),
        openLabel = "Open series",
    )
}

@Composable
fun Meta(text: String, modifier: Modifier = Modifier) {
    Row(modifier) {
        Text(text, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
