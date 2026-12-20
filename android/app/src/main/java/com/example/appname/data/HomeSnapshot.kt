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
) {
    @Serializable
    data class Shelf(val key: String, val label: String, val ids: List<String>)

    val shelves: HomeShelves get() = HomeShelves(start.map { HomeShelf(it.key, it.label, it.ids) }, length.map { HomeShelf(it.key, it.label, it.ids) })

    fun encode(): String = Json.encodeToString(HomeSnapshot.serializer(), this)

    companion object {
        fun of(shelves: HomeShelves, heroDp: Int): HomeSnapshot = HomeSnapshot(
            shelves.start.map { Shelf(it.key, it.label, it.ids) },
            shelves.length.map { Shelf(it.key, it.label, it.ids) },
            heroDp,
        )

        fun decode(text: String?): HomeSnapshot? =
            text?.let { runCatching { Json { ignoreUnknownKeys = true }.decodeFromString(HomeSnapshot.serializer(), it) }.getOrNull() }

        private const val PREFS = "ed.home"
        private const val KEY = "snapshot"

        fun read(context: Context): HomeSnapshot? =
            decode(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null))

        fun write(context: Context, snapshot: HomeSnapshot) {
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit { putString(KEY, snapshot.encode()) }
        }
    }
}
