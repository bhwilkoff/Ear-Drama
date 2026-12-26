package com.example.appname.plays

import com.example.appname.data.ListeningCounts
import com.example.appname.data.UserStore

import java.util.Locale

/**
 * "On this device" (Decision 099): the ear dramas, readings and takes kept here, who made
 * each, and the two erasures: one item, and the lot. Deleting one item touches only that item's folder.
 */
object DeviceWork {
    enum class Kind { EarDrama, Reading }

    data class Item(val id: String, val title: String, val kind: Kind, val maker: String, val takes: Int, val bytes: Long, val created: Double = 0.0)

    data class Counts(
        val earDramas: Int, val readings: Int, val takes: Int, val scripts: Int, val sounds: Int, val marked: Int,
        /** What was listened to here (design audit, 2026-12-24): episodes of history, episodes in Up next, followed shows. */
        val history: Int = 0, val queued: Int = 0, val followed: Int = 0,
    ) {
        /** Made here; what was listened to is not work, and has no rows under "On this device". */
        val hasWork: Boolean get() = earDramas + readings + takes + scripts + sounds + marked > 0
        val isEmpty: Boolean get() = !hasWork && history + queued + followed == 0
    }

    /** A production that holds work: a take or a placed sound, or a reading's room (even before its first take). */
    fun holdsWork(p: Production): Boolean = !p.isEmpty || p.room != null

    /** Newest first. [maker] names who made it: a class seat's name, else the account's words, else [anonymous]. */
    fun inventory(
        productions: List<Production>,
        seatOf: (String) -> String?,
        account: String?,
        anonymous: String,
        bytesOf: (String) -> Long,
    ): List<Item> = productions.filter(::holdsWork).sortedByDescending { it.created }.map { p ->
        Item(
            id = p.id,
            title = p.title,
            kind = if (p.room != null) Kind.Reading else Kind.EarDrama,
            maker = seatOf(p.id)?.takeIf { it.isNotBlank() } ?: account ?: anonymous,
            takes = p.takes.size,
            bytes = bytesOf(p.id),
            created = p.created,
        )
    }

    fun counts(items: List<Item>, scripts: Int, sounds: Int, marked: Int, listening: ListeningCounts = ListeningCounts()): Counts = Counts(
        earDramas = items.count { it.kind == Kind.EarDrama },
        readings = items.count { it.kind == Kind.Reading },
        takes = items.sumOf { it.takes },
        scripts = scripts,
        sounds = sounds,
        marked = marked,
        history = listening.history,
        queued = listening.queued,
        followed = listening.followed,
    )

    private fun noun(n: Int, one: String, many: String) = "$n ${if (n == 1) one else many}"

    /** The confirmation's list, naming only what is there: "3 ear dramas, 1 reading, 14 takes and 2 scripts". */
    fun named(c: Counts): String {
        val parts = listOfNotNull(
            noun(c.history, "episode of history", "episodes of history").takeIf { c.history > 0 },
            noun(c.queued, "episode in Up next", "episodes in Up next").takeIf { c.queued > 0 },
            noun(c.followed, "followed show", "followed shows").takeIf { c.followed > 0 },
            noun(c.earDramas, "ear drama", "ear dramas").takeIf { c.earDramas > 0 },
            noun(c.readings, "reading", "readings").takeIf { c.readings > 0 },
            noun(c.takes, "take", "takes").takeIf { c.takes > 0 },
            noun(c.scripts, "script", "scripts").takeIf { c.scripts > 0 },
            noun(c.sounds, "sound", "sounds").takeIf { c.sounds > 0 },
            noun(c.marked, "marked script", "marked scripts").takeIf { c.marked > 0 },
        )
        return when (parts.size) {
            0 -> ""
            1 -> parts[0]
            else -> parts.dropLast(1).joinToString(", ") + " and " + parts.last()
        }
    }

    fun confirmation(c: Counts): String = if (c.isEmpty) "Nothing is kept on this device." else "${named(c)} will be deleted from this device."

    fun size(bytes: Long): String = when {
        bytes < 1_048_576L -> "${maxOf(1L, (bytes + 1023) / 1024)} KB"
        else -> String.format(Locale.US, "%.1f MB", bytes / 1_048_576.0)
    }

    /** The day an ear drama was made, "Dec 19", so rows with one title can be told apart; [created] is Apple's reference-date seconds. */
    fun day(created: Double, zone: java.time.ZoneId = java.time.ZoneId.systemDefault()): String? {
        if (created <= 0.0) return null
        val at = java.time.Instant.ofEpochMilli(((created + 978_307_200.0) * 1000).toLong()).atZone(zone)
        return at.format(java.time.format.DateTimeFormatter.ofPattern("MMM d", Locale.US))
    }

    /**
     * When an ear drama's row says it was made (PLAYS-DESIGN §2.14 rule 2): the [day], and the time too when another of
     * [sameScript] (the made times of this script's productions here, this one among them or not) fell on that day.
     */
    fun made(created: Double, sameScript: List<Double>, zone: java.time.ZoneId = java.time.ZoneId.systemDefault()): String? {
        val day = day(created, zone) ?: return null
        if (sameScript.none { it != created && day(it, zone) == day }) return day
        val at = java.time.Instant.ofEpochMilli(((created + 978_307_200.0) * 1000).toLong()).atZone(zone)
        return day + ", " + at.format(java.time.format.DateTimeFormatter.ofPattern("h:mm a", Locale.US))
    }

    /** One item's line under its title: "Ann · 3 takes · 1.2 MB · Dec 19". */
    fun line(item: Item): String = listOfNotNull(item.maker, noun(item.takes, "take", "takes"), size(item.bytes), day(item.created)).joinToString(" · ")

    fun bytesIn(store: ProductionStore, id: String): Long =
        store.folder(id).walkTopDown().filter { it.isFile }.sumOf { it.length() }

    /** Only this production goes; every other folder is left as it was. */
    fun eraseOne(store: ProductionStore, id: String) = store.delete(id)

    /** Clear this device: what was listened to leaves this device with the ear dramas; the account keeps its copy. */
    suspend fun eraseAll(store: ProductionStore, listening: UserStore) {
        listening.clearListening()
        eraseAll(store)
    }

    /** Every production on the device, readings included, and any folder a newer app's record left. */
    fun eraseAll(store: ProductionStore) {
        store.all().map { it.id }.forEach(store::delete)
        store.root.listFiles()?.forEach { it.deleteRecursively() }
    }
}
