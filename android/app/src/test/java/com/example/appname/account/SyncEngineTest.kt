package com.example.appname.account

import com.example.appname.data.UserStore
import io.mockk.every
import io.mockk.mockk
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/** DECISIONS 063: the anonymous merge goes once; a pull applies last write wins, removals as markers. */
class SyncEngineTest {
    @get:Rule val tmp = TemporaryFolder()

    private var clock = 1_000_000L
    private val fake = FakeWorker { clock }
    private val user by lazy { UserStore.open(tmp.newFile("user.sqlite").path) { clock } }

    private fun engine(account: StoredAccount?): Pair<WorkerApi, SyncEngine> {
        val api = WorkerApi(fake.client, fake.config, MemorySessionStore(account)) { clock }
        return api to SyncEngine(api, user, "android") { clock }
    }

    @Test fun `the signed-out history is merged once, then only changes go up`() = runBlocking {
        user.save("sus|1943-01-07", 600_000, 1_800_000)
        user.save("cp|1944-01-07", 1_790_000, 1_800_000)
        fake.answer = SyncAnswer(serverTime = 7_000)
        val (api, sync) = engine(null)
        api.signIn("google", "id-token", "nonce", "android")

        assertTrue(sync.sync())
        assertEquals(1, fake.count("POST", "/v1/sync/merge"))
        val merged = WorkerJson.decodeFromString<SyncUpload>(fake.last("POST", "/v1/sync/merge").body!!)
        assertEquals(setOf("sus|1943-01-07", "cp|1944-01-07"), merged.history!!.map { it.episodeId }.toSet())
        assertEquals(600.0, merged.history.first { it.episodeId == "sus|1943-01-07" }.position, 0.0)
        assertEquals("the first read after the merge is everything", "/v1/sync?since=0", fake.last("GET", "/v1/sync").path)
        assertFalse(api.account.value!!.mergePending)

        assertTrue(sync.sync())
        assertEquals("the merge is sent once", 1, fake.count("POST", "/v1/sync/merge"))
        assertEquals("nothing changed, nothing sent", 0, fake.count("PUT", "/v1/sync"))
        assertEquals("/v1/sync?since=7000", fake.last("GET", "/v1/sync").path)

        clock += 1_000
        user.save("sus|1943-01-07", 700_000, 1_800_000)
        assertTrue(sync.sync())
        val put = WorkerJson.decodeFromString<SyncUpload>(fake.last("PUT", "/v1/sync").body!!)
        assertEquals(listOf("sus|1943-01-07"), put.history!!.map { it.episodeId })
        assertNotNull(api.account.value!!.lastSyncAt)
    }

    @Test fun `a pulled row for an id the catalog moved lands on the id it now is`() = runBlocking {
        val api = WorkerApi(fake.client, fake.config, MemorySessionStore(fake.account())) { clock }
        val forwarding = com.example.appname.data.IdForwarding(mapOf("jb|1921-03-11" to "jb|1943-11-21"))
        val sync = SyncEngine(api, user, "android", forwarding = { forwarding }) { clock }
        fake.answer = SyncAnswer(
            serverTime = 9_000,
            history = listOf(HistoryRow("jb|1921-03-11", position = 900.0, duration = 1800.0, updatedAt = 8_000, device = "web")),
            queue = QueueState(listOf("jb|1921-03-11"), 8_000, "web"),
        )
        assertTrue(sync.sync())
        assertEquals(900_000L, user.progress("jb|1943-11-21")?.positionMs)
        assertNull(user.progress("jb|1921-03-11"))
        assertEquals(listOf("jb|1943-11-21"), user.queue())
    }

    private fun memory(): SignOutMemory {
        val kept = mutableMapOf<String, Any>()
        val editor = mockk<android.content.SharedPreferences.Editor>(relaxed = true)
        every { editor.putString(any(), any()) } answers { kept[firstArg()] = secondArg<String>(); editor }
        every { editor.putLong(any(), any()) } answers { kept[firstArg()] = secondArg<Long>(); editor }
        every { editor.remove(any()) } answers { kept.remove(firstArg<String>()); editor }
        return SignOutMemory(
            mockk {
                every { edit() } returns editor
                every { getString("account", null) } answers { kept["account"] as String? }
                every { getLong("at", 0L) } answers { kept["at"] as Long? ?: 0L }
            },
        )
    }

    // MEASURES (feature): a student's listening never reaches the next student's account
    // IF RED (3): stop the release
    // SEEN RED: android/app/src/main/java/com/example/appname/account/SyncEngine.kt: `if (after > 0) user.leaveBehind(after)` -> `Unit`
    @Test fun `what another account left behind is not sent by any later push either`() = runBlocking {
        val memory = memory()
        user.save("sus|1943-01-07", 600_000, 1_800_000)
        user.setFollowing("suspense", true)
        user.setQueue(listOf("sus|1943-01-07"))
        clock += 1_000
        memory.remember("student-a", clock)
        clock += 1_000
        val api = WorkerApi(fake.client, fake.config, MemorySessionStore(fake.account(mergePending = true))) { clock }
        val sync = SyncEngine(api, user, "android", memory = memory) { clock }
        assertTrue(sync.sync())
        assertTrue(sync.sync())
        assertEquals("nothing of the first student's goes up", 0, fake.count("PUT", "/v1/sync"))
    }

    // MEASURES (feature): leaving before the first merge went through does not hand the last person's listening on
    // IF RED (3): stop the release
    // SEEN RED: android/app/src/main/java/com/example/appname/account/SyncEngine.kt: `if (last == null || last == userId) userId else ""` -> `userId`
    @Test fun `signing out while the merge is owed sends nothing older later`() = runBlocking {
        val memory = memory()
        user.save("sus|1943-01-07", 600_000, 1_800_000)
        clock += 1_000
        memory.remember("student-a", clock)
        clock += 1_000
        fun signedIn() = SyncEngine(
            WorkerApi(fake.client, fake.config, MemorySessionStore(fake.account(mergePending = true))) { clock },
            user, "android", memory = memory,
        ) { clock }
        val first = signedIn()
        fake.failNext["/v1/sync/merge"] = 503
        assertFalse(first.sync())
        clock += 1_000
        first.signedOut("user-1", keep = true)
        assertTrue(signedIn().sync())
        val sent = WorkerJson.decodeFromString<SyncUpload>(fake.last("POST", "/v1/sync/merge").body!!)
        assertTrue("nothing of the first student's goes up", sent.history.isNullOrEmpty())
    }

    // MEASURES (feature): a person who signed in, synced, and signed out gets their own offline listening back up
    // IF RED (2): fix before merging
    // SEEN RED: android/app/src/main/java/com/example/appname/account/SyncEngine.kt: `memory?.forget()` -> `Unit`
    @Test fun `a merge that went through forgets the account before it`() = runBlocking {
        val memory = memory()
        memory.remember("student-a", clock)
        val api = WorkerApi(fake.client, fake.config, MemorySessionStore(fake.account(mergePending = true))) { clock }
        val sync = SyncEngine(api, user, "android", memory = memory) { clock }
        assertTrue(sync.sync())
        sync.signedOut("user-1", keep = true)
        assertEquals("the same account gets everything", 0L, memory.mergeAfter("user-1"))
    }

    // MEASURES (feature): an expired sign-in does not hand its history to the next account
    // IF RED (3): stop the release
    // SEEN RED: android/app/src/main/java/com/example/appname/account/WorkerApi.kt: `onSessionEnded?.invoke(latest.userId)` -> `Unit`
    @Test fun `a session the server ends is remembered as that account's`() = runBlocking {
        val memory = memory()
        val account = fake.account(expiresInMs = 0).copy(refreshToken = "never-issued")
        val api = WorkerApi(fake.client, fake.config, MemorySessionStore(account)) { clock }
        val sync = SyncEngine(api, user, "android", memory = memory) { clock }
        assertFalse(sync.sync())
        assertNull("control: the sign-in is over", api.account.value)
        assertEquals("another account gets only what comes after", clock, memory.mergeAfter("someone-else"))
        assertEquals(0L, memory.mergeAfter(account.userId))
    }

    // MEASURES (feature): History lists episodes, not the lines of a drama, and a mix stays on the device
    // IF RED (2): fix before merging
    // SEEN RED: android/app/src/main/java/com/example/appname/data/UserStore.kt: `"episode_id NOT LIKE 'drama:%' AND episode_id NOT LIKE 'mix:%'"` -> `"1 = 1"`
    @Test fun `a finished drama's lines and a mix are neither history nor sent`() = runBlocking {
        user.save("drama:p1:0", 9_000, 10_000)
        user.save("mix:p2", 60_000, 600_000)
        user.save("sus|1943-01-07", 600_000, 1_800_000)
        assertEquals(listOf("sus|1943-01-07"), user.inProgress().map { it.episodeId })
        assertEquals(emptyList<String>(), user.finished().map { it.episodeId })
        assertEquals(listOf("sus|1943-01-07"), user.localChanges(all = true).history.map { it.episodeId })
        assertEquals(listOf("sus|1943-01-07"), user.localChanges(all = false).history.map { it.episodeId })
        assertEquals("the mix still resumes", 60_000L, user.progress("mix:p2")?.positionMs)
    }

    @Test fun `a merge that fails stays pending and is retried`() = runBlocking {
        user.save("sus|1943-01-07", 600_000, 1_800_000)
        val (api, sync) = engine(fake.account(mergePending = true))
        fake.failNext["/v1/sync/merge"] = 503
        assertFalse(sync.sync())
        assertEquals("Sync failed: the server answered 503.", api.account.value!!.lastError)
        assertTrue(api.account.value!!.mergePending)
        assertTrue(sync.sync())
        assertFalse(api.account.value!!.mergePending)
        assertNull(api.account.value!!.lastError)
    }

    @Test fun `a pull applies last write wins, with markers`() = runBlocking {
        clock = 1_000
        user.save("clean|1", 100_000, 1_800_000)
        user.setFollowing("dropped", true)
        user.markUploaded(user.localChanges(all = true))
        clock = 5_000
        user.save("mine|1", 300_000, 1_800_000) // changed here, not yet sent
        user.save("tie|1", 400_000, 1_800_000)

        user.applyRemote(
            SyncAnswer(
                serverTime = 9_000,
                history = listOf(
                    HistoryRow("mine|1", position = 50.0, duration = 1800.0, updatedAt = 4_000, device = "iphone"),
                    HistoryRow("clean|1", deleted = true, updatedAt = 2_000, device = "web"),
                    HistoryRow("new|1", position = 120.0, duration = 1800.0, updatedAt = 3_000, device = "web"),
                    // Equal stamps: the Worker keeps the later device name; "web" sorts after "android".
                    HistoryRow("tie|1", position = 60.0, duration = 1800.0, updatedAt = 5_000, device = "web"),
                ),
                follows = listOf(
                    FollowRow("dropped", following = false, updatedAt = 3_000, device = "web"),
                    FollowRow("added", following = true, updatedAt = 3_000, device = "web"),
                ),
                queue = QueueState(listOf("new|1", "mine|1"), updatedAt = 3_000, device = "web"),
            ),
            device = "android",
        )

        assertEquals("the newer local row stays", 300_000L, user.progress("mine|1")!!.positionMs)
        assertNull("a removal marker removes the row", user.progress("clean|1"))
        assertEquals(120_000L, user.progress("new|1")!!.positionMs)
        assertEquals("an equal stamp goes to the later device name", 60_000L, user.progress("tie|1")!!.positionMs)
        assertEquals(setOf("mine|1", "new|1", "tie|1"), user.inProgress().map { it.episodeId }.toSet())
        assertEquals(listOf("added"), user.followed())
        assertEquals(listOf("new|1", "mine|1"), user.queue())

        val pending = user.localChanges(all = false)
        assertEquals("only the kept local row goes up", listOf("mine|1"), pending.history.map { it.episodeId })
        assertTrue("applied rows are clean", pending.follows.isEmpty() && pending.queue == null)
    }

    @Test fun `local removals go up as markers`() = runBlocking {
        val (_, sync) = engine(fake.account())
        user.save("gone|1", 300_000, 1_800_000)
        user.setFollowing("series", true)
        assertTrue(sync.sync())
        clock += 1_000
        user.forget("gone|1")
        user.setFollowing("series", false)
        assertTrue(sync.sync())
        val put = WorkerJson.decodeFromString<SyncUpload>(fake.last("PUT", "/v1/sync").body!!)
        assertEquals(listOf(true), put.history!!.map { it.deleted })
        assertEquals(listOf(false), put.follows!!.map { it.following })
        assertNull(user.progress("gone|1"))
    }

    @Test fun `signed out, sync sends nothing`() = runBlocking {
        val (_, sync) = engine(null)
        user.save("sus|1943-01-07", 600_000, 1_800_000)
        assertFalse(sync.sync())
        assertTrue(fake.calls.isEmpty())
    }

    @Test fun `after deletion nothing syncs`() = runBlocking {
        val (api, sync) = engine(fake.account())
        api.deleteAccount()
        val before = fake.calls.size
        assertFalse(sync.sync())
        assertEquals(before, fake.calls.size)
    }
}
