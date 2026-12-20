package com.example.appname.navigation

import com.example.appname.data.CatalogDatabase
import com.example.appname.data.EpisodeRow
import com.example.appname.data.HomeResume
import com.example.appname.data.Progress
import com.example.appname.data.SeriesRow
import com.example.appname.data.UserStore
import java.net.URLEncoder
import java.text.Normalizer
import java.util.Locale

/**
 * A spoken show name against the series the catalog holds (H6, the Apple `SpokenShow`): "lights out" finds Lights Out,
 * "the shadow" finds The Shadow. Case, accents, punctuation and a leading "the" never decide the match.
 */
object SpokenShow {
    fun normalize(raw: String): String {
        val folded = Normalizer.normalize(raw, Normalizer.Form.NFD).filter { Character.getType(it) != Character.NON_SPACING_MARK.toInt() }
            .lowercase(Locale.US)
        val words = folded.split(Regex("[^\\p{L}\\p{N}]+")).filter { it.isNotEmpty() }
        val trimmed = if (words.size > 1 && words.first() == "the") words.drop(1) else words
        return trimmed.joinToString(" ")
    }

    /** Every series the words could mean, best first: the whole name, then a name that begins with them, then one that holds them; more episodes wins a tie. */
    fun rank(spoken: String, among: List<SeriesRow>): List<SeriesRow> {
        val want = normalize(spoken)
        if (want.isEmpty()) return emptyList()
        return among.mapNotNull { row ->
            val name = normalize(row.name)
            val score = when {
                name == want -> 3
                name.startsWith("$want ") -> 2
                " $name ".contains(" $want ") -> 1
                else -> return@mapNotNull null
            }
            row to score
        }.sortedWith(compareByDescending<Pair<SeriesRow, Int>> { it.second }.thenByDescending { it.first.episodes }).map { it.first }
    }

    fun pick(spoken: String, among: List<SeriesRow>): SeriesRow? = rank(spoken, among).firstOrNull()
}

/**
 * The ways in that are not a screen the listener tapped: the launcher's long-press shortcuts and Google Assistant's App
 * Actions (ANDROID-DESIGN 4.24). Each is a link into the one inbox (DEEP_LINKS.md) and ends as the resuming `play` link
 * ([InboxRequest.Item] with autoplay), never a second playback path.
 */
object ListenEntry {
    const val RESUME = "eardrama://resume"
    const val RADIO = "eardrama://radio"
    const val RECORD = "eardrama://record"

    /** `eardrama://listen?show=NAME`: the link an Assistant "play {show}" carries. */
    fun showLink(name: String) = "eardrama://listen?show=" + URLEncoder.encode(name, "UTF-8")

    /** "Play Ear Drama": the half-heard episode Home's Resume card shows. [progress] is most recent first. */
    fun resume(progress: List<Progress>, episodes: List<EpisodeRow>): InboxRequest? =
        HomeResume.pick(progress, episodes.associateBy { it.id })?.let { InboxRequest.Item(it.episode.id, autoplay = true) }

    /**
     * "Play Lights Out": the show's half-heard episode if there is one, else the first of its run not yet heard to the
     * end, else the first. [run] is the show's episodes, oldest first.
     */
    fun show(run: List<EpisodeRow>, progress: List<Progress>, finished: Set<String>): InboxRequest? {
        val ids = run.map { it.id }.toSet()
        resume(progress.filter { it.episodeId in ids }, run)?.let { return it }
        return (run.firstOrNull { it.id !in finished } ?: run.firstOrNull())?.let { InboxRequest.Item(it.id, autoplay = true) }
    }

    /** Resume and Play a Show are answered from this device's catalog and history; anything else is returned as it came. */
    suspend fun resolve(request: InboxRequest, user: UserStore, db: suspend () -> CatalogDatabase?): InboxRequest {
        val nothing = InboxRequest.Tab("home")
        if (request != InboxRequest.Resume && request !is InboxRequest.PlayShow) return request
        return try {
            answer(request, user, db) ?: nothing
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (e: Exception) {
            nothing
        }
    }

    private suspend fun answer(request: InboxRequest, user: UserStore, db: suspend () -> CatalogDatabase?): InboxRequest? {
        return when (request) {
            InboxRequest.Resume -> {
                val progress = user.inProgress()
                val rows = db()?.episodes(progress.map { it.episodeId }).orEmpty()
                resume(progress, rows)
            }
            is InboxRequest.PlayShow -> {
                val database = db() ?: return null
                val found = database.search(request.name).series
                val all = found.ifEmpty { database.seriesBrowse(com.example.appname.data.BrowseFilter(), 5_000) }
                val series = SpokenShow.pick(request.name, all) ?: return InboxRequest.Search(request.name)
                val page = database.seriesPage(series.key) ?: return InboxRequest.Series(series.key)
                val run = page.seasons.flatMap { database.seasonEpisodes(series.key, it.season) }
                show(run, user.inProgress(100), user.finished(1_000).map { it.episodeId }.toSet()) ?: InboxRequest.Series(series.key)
            }
            else -> request
        }
    }
}
