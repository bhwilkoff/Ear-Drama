package com.example.appname.data

import androidx.work.NetworkType
import com.example.appname.data.DownloadRecord.State
import java.io.File
import java.nio.file.Files
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The Downloads place's rules: the queue read as one run, the Wi-Fi rule and pause on the store,
 * and the network type the worker asks for. Each check is a function so a control can hand it a
 * deliberately wrong implementation and see it fail.
 */
class DownloadPlaceTest {
    private class Transport : DownloadTransport {
        val begun = mutableListOf<Pair<String, Boolean>>()
        val cancelled = mutableListOf<String>()
        var live = emptySet<String>()
        override fun begin(token: String, url: String, wifiOnly: Boolean) { begun += token to wifiOnly }
        override fun cancel(token: String) { cancelled += token }
        override fun cancelAll() {}
        override suspend fun liveTokens() = live
    }

    private val dir: File = Files.createTempDirectory("downloads").toFile()
    private var now = 1_000L
    private val transport = Transport()
    private val settings = MemoryDownloadSettings()

    @After fun cleanUp() { dir.deleteRecursively() }

    private fun store() = DownloadStore(dir, transport, settings) { now }

    private fun DownloadStore.ask(id: String) {
        download(id, id, "Series", "series", "https://archive.org/download/x/$id.mp3")
        now += 10
    }

    private fun record(id: String, state: State, at: Long, received: Long = 0, expected: Long = 0) = DownloadRecord(
        id, id, "Series", "series", "https://x/$id.mp3", "$id.mp3", state, received, expected, at, "t-$id",
    )

    // --- The run

    private fun runCounts(of: (Collection<DownloadRecord>, Long, Boolean) -> DownloadRunState?): Boolean {
        val rows = listOf(
            record("old", State.Downloaded, at = 10, received = 500, expected = 500),
            record("a", State.Downloaded, at = 100, received = 100, expected = 100),
            record("b", State.Downloading, at = 101, received = 40, expected = 100),
            record("c", State.Queued, at = 102, expected = 100),
            record("d", State.Failed, at = 103),
        )
        val run = of(rows, 100, false) ?: return false
        return run.total == 4 && run.done == 1 && run.active == 2 && run.failed == 1 && run.totalBytes == null
    }

    @Test fun `the run counts what was asked for since it began, plus anything unfinished`() {
        assertTrue(runCounts(DownloadRunState::of))
        assertFalse("a run that counts the old download too", runCounts { r, _, p -> DownloadRunState.of(r, 0, p) })
    }

    @Test fun `a finished run is no run, and a failed one stays until it is tried again`() {
        val done = listOf(record("a", State.Downloaded, 100, 10, 10))
        assertNull(DownloadRunState.of(done, 100, false))
        val failed = done + record("b", State.Failed, 101)
        assertEquals(1, DownloadRunState.of(failed, 100, false)!!.failed)
    }

    @Test fun `bytes and fraction follow the sizes when every one is known`() {
        val rows = listOf(
            record("a", State.Downloaded, 100, 100, 100),
            record("b", State.Downloading, 101, 50, 100),
        )
        val run = DownloadRunState.of(rows, 100, false)!!
        assertEquals(200L, run.totalBytes)
        assertEquals(150L, run.receivedBytes)
        assertEquals(0.75f, run.fraction, 0.001f)
        val unsized = DownloadRunState.of(rows + record("c", State.Queued, 102), 100, false)!!
        assertNull(unsized.totalBytes)
        assertEquals(1f / 3f, unsized.fraction, 0.001f)
    }

    @Test fun `the headline says finished of asked for, then what holds it up`() {
        val rows = listOf(record("a", State.Downloaded, 100, 1, 1), record("b", State.Downloading, 101, 0, 0), record("c", State.Failed, 102))
        assertEquals("1 of 3 · 1 failed", runHeadline(DownloadRunState.of(rows, 100, false)!!))
        assertEquals("Paused · 1 of 3", runHeadline(DownloadRunState.of(rows, 100, true)!!))
        assertEquals("1 of 2", runHeadline(DownloadRunState.of(rows.take(2), 100, false)!!))
    }

    // --- Wi-Fi only

    private fun wifiRule(choose: (Boolean) -> NetworkType): Boolean =
        choose(true) == NetworkType.UNMETERED && choose(false) == NetworkType.CONNECTED

    @Test fun `Wi-Fi only waits for an unmetered network and off allows any`() {
        assertTrue(wifiRule(::networkTypeFor))
        assertFalse("a worker that always allows cellular", wifiRule { NetworkType.CONNECTED })
        assertFalse("a worker that never allows cellular", wifiRule { NetworkType.UNMETERED })
    }

    @Test fun `Wi-Fi only is on by default and a download begins under it`() {
        val store = store()
        assertTrue(store.wifiOnly.value)
        store.ask("a")
        assertEquals(true, transport.begun.single().second)
    }

    @Test fun `turning Wi-Fi only off restarts what is waiting under the new rule and next downloads follow it`() {
        val store = store()
        store.ask("a")
        store.setWifiOnly(false)
        assertEquals(listOf(false), transport.begun.drop(1).map { it.second })
        assertFalse(settings.wifiOnly)
        store.ask("b")
        assertEquals(false, transport.begun.last().second)
    }

    // --- Pause and resume

    @Test fun `pause holds every transfer and a download asked meanwhile waits`() {
        val store = store()
        store.ask("a")
        store.ask("b")
        store.pause()
        assertTrue(store.paused.value)
        assertEquals(2, transport.cancelled.size)
        assertEquals("the records stay, queued", setOf(State.Queued), store.records.value.values.map { it.state }.toSet())
    }

    @Test fun `resume starts the held transfers again and under the current Wi-Fi rule`() {
        val store = store()
        store.ask("a")
        store.pause()
        store.setWifiOnly(false)
        assertEquals("nothing starts while paused", 1, transport.begun.size)
        store.resume()
        assertFalse(store.paused.value)
        assertEquals(false to 2, transport.begun.last().second to transport.begun.size)
    }

    @Test fun `asking for a download while paused resumes the run`() {
        val store = store()
        store.ask("a")
        store.pause()
        store.ask("b")
        assertFalse(store.paused.value)
        assertEquals(3, transport.begun.size)
    }

    @Test fun `a paused run survives relaunch instead of reading as failed`() = runBlocking {
        val first = store()
        first.ask("a")
        first.pause()
        val again = store()
        assertTrue(again.paused.value)
        again.reconnect()
        assertEquals(State.Queued, again.record("a")!!.state)
    }

    @Test fun `a run that is not paused and lost its transfer still reads as failed`() = runBlocking {
        val first = store()
        first.ask("a")
        val again = store()
        again.reconnect()
        assertEquals(State.Failed, again.record("a")!!.state)
    }

    // --- The run's start and its cancel

    @Test fun `a run begins when nothing was on its way`() {
        val store = store()
        now = 5_000
        store.ask("a")
        assertEquals(5_000L, store.runStartMs.value)
        now = 9_000
        store.ask("b")
        assertEquals("a second ask joins the run", 5_000L, store.runStartMs.value)
    }

    @Test fun `cancel run removes what is on its way and keeps what finished`() {
        val store = store()
        store.ask("a")
        store.ask("b")
        val token = store.record("a")!!.token
        store.transferFinished(token, store.transferFile(token).apply { writeBytes(ByteArray(8) { 1 }) }, 200)
        store.cancelRun()
        assertNotNull(store.record("a"))
        assertNull(store.record("b"))
    }

    // --- The storage bar

    @Test fun `the storage bar is Ear Drama, then everything else used, of the whole device`() {
        val shares = StorageShares.of(oursBytes = 10, freeBytes = 60, totalBytes = 100)
        assertEquals(0.1f, shares.ours, 0.001f)
        assertEquals(0.3f, shares.other, 0.001f)
        assertEquals(StorageShares(0f, 0f), StorageShares.of(5, 5, 0))
    }
}
