package com.example.appname.data

import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/**
 * PARITY "History list and Clear history": what Library's Remove, its Undo, and Clear history do to the listener's
 * rows. A removal is a marker that syncs, or the other devices bring the episode back.
 */
class HistoryStoreTest {
    @get:Rule val tmp = TemporaryFolder()
    private var clock = 1_000L
    private val user by lazy { UserStore.open(tmp.newFile("user.sqlite").path) { clock } }

    // MEASURES (feature): after Clear history a person sees no played episode or saved place here or on their other devices, and keeps their queue and follows
    // IF RED (3): stop the release; cleared listening would stay or come back, or the queue would be lost
    // SEEN RED: android/app/src/main/java/com/example/appname/data/UserStore.kt: `deleted = 1, dirty = 1, updated_at = ?` -> `deleted = 0, dirty = 1, updated_at = ?`
    @Test fun `Clear history removes finished and started episodes as markers, and leaves the queue and follows`() = runBlocking {
        user.save("done", 600_000, 600_000)
        user.save("half", 100_000, 600_000)
        user.setQueue(listOf("half"))
        user.setFollowing("suspense", true)
        user.markUploaded(user.localChanges(all = false))

        clock = 9_000
        user.clearHistory()

        assertTrue(user.finished().isEmpty())
        assertTrue(user.inProgress().isEmpty())
        val sent = user.localChanges(all = false).history
        assertEquals(setOf("done", "half"), sent.map { it.episodeId }.toSet())
        assertTrue("sent as removals, newer than the plays", sent.all { it.deleted && it.updatedAt == 9_000L })
        assertEquals(listOf("half"), user.queue())
        assertEquals(listOf("suspense"), user.followed())
    }

    // MEASURES (feature): Undo after Remove from History puts the played episode back
    // IF RED (2): hold the merge; Undo would do nothing and the person would lose the row
    // SEEN RED: android/app/src/main/java/com/example/appname/data/UserStore.kt: `p.finished, deleted = false` -> `p.finished, deleted = true`
    @Test fun `Undo brings a removed episode back as played, newer than its removal`() = runBlocking {
        user.save("done", 600_000, 600_000)
        val was = user.progress("done")!!
        clock = 2_000
        user.forget("done")
        assertTrue(user.finished().isEmpty())

        clock = 3_000
        user.restore(was)

        assertEquals(listOf("done"), user.finished().map { it.episodeId })
        val row = user.localChanges(all = false).history.single()
        assertEquals(false to 3_000L, row.deleted to row.updatedAt)
    }

    // MEASURES (feature): a person finds in History the episode they left half heard and the one they finished, newest first, however many came after
    // IF RED (3): stop the release; listening could not be found again
    // SEEN RED: android/app/src/main/java/com/example/appname/data/UserStore.kt: `WHERE deleted = 0 AND $EPISODE ORDER BY updated_at DESC, episode_id` -> `WHERE finished = 1 AND deleted = 0 AND $EPISODE ORDER BY updated_at DESC, episode_id`
    @Test fun `History lists half heard and finished episodes, all of them, newest first`() = runBlocking {
        clock = 1
        user.save("half", 100_000, 600_000)
        clock = 2
        user.save("done", 600_000, 600_000)
        repeat(101) { clock = 10L + it; user.save("more-$it", 600_000, 600_000) }

        val ids = generateSequence(0) { it + 50 }.map { user.let { u -> runBlocking { u.history(50, it) } } }
            .takeWhile { it.isNotEmpty() }.flatten().map { it.episodeId }.toList()

        assertEquals(103, user.historyCount())
        assertEquals(103, ids.size)
        assertEquals("more-100", ids.first())
        assertEquals(listOf("done", "half"), ids.takeLast(2))
    }
}
