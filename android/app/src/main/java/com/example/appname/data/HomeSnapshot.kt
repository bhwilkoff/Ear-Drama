package com.example.appname.data

import android.content.Context
import androidx.core.content.edit
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/**
 * The last Home's published shelves and the height its top block took, kept on disk so a cold start draws Home at once and
 * reserves the hero's place; the fresh read replaces it (December 2026 audit, F13).
 */
@Serializable
data class HomeSnapshot(
    val start: List<Shelf> = emptyList(),
    val length: List<Shelf> = emptyList(),
    val heroDp: Int = 0,
    val savedAtMs: Long = 0,
) {
    @Serializable
    data class Shelf(val key: String, val label: String, val ids: List<String>)

    val shelves: HomeShelves get() = HomeShelves(start.map { HomeShelf(it.key, it.label, it.ids) }, length.map { HomeShelf(it.key, it.label, it.ids) })

    fun encode(): String = Json.encodeToString(HomeSnapshot.serializer(), this)

    companion object {
        fun of(shelves: HomeShelves, heroDp: Int, nowMs: Long = System.currentTimeMillis()): HomeSnapshot = HomeSnapshot(
            shelves.start.map { Shelf(it.key, it.label, it.ids) },
            shelves.length.map { Shelf(it.key, it.label, it.ids) },
            heroDp,
            nowMs,
        )

        fun decode(text: String?): HomeSnapshot? =
            text?.let { runCatching { lenient.decodeFromString(HomeSnapshot.serializer(), it) }.getOrNull() }

        private val lenient = Json { ignoreUnknownKeys = true }
        private const val PREFS = "ed.home"
        private const val KEY = "snapshot"

        fun read(context: Context, nowMs: Long = System.currentTimeMillis()): HomeSnapshot? =
            decode(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null))?.takeIf { HomeFreshness.usable(it.savedAtMs, nowMs) }

        fun write(context: Context, snapshot: HomeSnapshot) {
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit { putString(KEY, snapshot.encode()) }
        }
    }
}

/** A kept Home older than three days is not drawn (H10): the clock has moved on too far for it to be the evening's. */
object HomeFreshness {
    const val MAX_AGE_MS = 3L * 24 * 3600 * 1000
    private const val CLOCK_SLACK_MS = 3600L * 1000

    fun usable(savedAtMs: Long, nowMs: Long): Boolean =
        savedAtMs > 0 && nowMs - savedAtMs <= MAX_AGE_MS && nowMs >= savedAtMs - CLOCK_SLACK_MS
}
