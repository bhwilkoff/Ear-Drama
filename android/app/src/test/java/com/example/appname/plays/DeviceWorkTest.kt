package com.example.appname.plays

import com.example.appname.data.ListeningCounts
import com.example.appname.data.UserStore
import java.io.File
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * "On this device" (Decision 099): the inventory names who made each ear drama, deleting one
 * leaves every other seat's work, and Clear this device takes the lot.
 *
 * Broken control, 2026-12-19: an eraseOne that deleted every production fails the leaves-the-rest test.
 */
class DeviceWorkTest {
    private fun made(store: ProductionStore, line: String, seat: String? = null, room: String? = null): Production {
        val capture = MicrophoneCapture(tone(listOf(200.0), 0.2), 48_000.0)
        var p = store.create(fixtureScript())
        val file = store.writeTake(capture, p, line)
        p = p.add(take("t-" + p.id, line, PartID.role("MOLLY"), 9_600).copy(file = file)).copy(room = room)
        store.save(p)
        if (seat != null) store.setShare(p.id, ShareLink(pid = "pid-" + p.id, seat = SeatLink("class-1", seat)))
        return p
    }

    private fun inventory(store: ProductionStore, account: String? = null) = DeviceWork.inventory(
        store.all(), { store.share(it)?.seat?.label }, account, "No account", { DeviceWork.bytesIn(store, it) },
    )

    @Test fun `each item names who made it, a seat before the account`() {
        val store = ProductionStore(temporaryRoot())
        val ann = made(store, "L0003", seat = "Ann")
        val own = made(store, "L0006")
        val reading = made(store, "L0007", room = "ABC123")
        store.create(fixtureScript())
        val items = inventory(store, account = "Your account").associateBy { it.id }
        assertEquals("an empty shell is not work", 3, items.size)
        assertEquals("Ann", items.getValue(ann.id).maker)
        assertEquals("Your account", items.getValue(own.id).maker)
        assertEquals(DeviceWork.Kind.Reading, items.getValue(reading.id).kind)
        assertEquals(DeviceWork.Kind.EarDrama, items.getValue(own.id).kind)
        assertEquals("No account", inventory(store).first { it.id == own.id }.maker)
        assertTrue(items.values.all { it.bytes > 0 && it.takes == 1 })
    }

    @Test fun `deleting one leaves every other seat's work`() {
        val store = ProductionStore(temporaryRoot())
        val ann = made(store, "L0003", seat = "Ann")
        val ben = made(store, "L0006", seat = "Ben")
        DeviceWork.eraseOne(store, ann.id)
        assertEquals(listOf(ben.id), store.all().map { it.id })
        assertFalse(store.folder(ann.id).exists())
        assertTrue(File(store.folder(ben.id), "production.json").isFile)
        assertEquals("Ben", inventory(store).single().maker)
    }

    @Test fun `clearing the device takes every ear drama, reading and stray folder`() {
        val store = ProductionStore(temporaryRoot())
        made(store, "L0003", seat = "Ann")
        made(store, "L0006", room = "ABC123")
        File(store.root, "from-a-newer-app").mkdirs()
        DeviceWork.eraseAll(store)
        assertEquals(emptyList<Production>(), store.all())
        assertEquals(0, store.root.listFiles()?.size ?: 0)
    }

    @Test fun `the confirmation names what goes, by count`() {
        val store = ProductionStore(temporaryRoot())
        made(store, "L0003")
        made(store, "L0006")
        made(store, "L0007", room = "ABC123")
        val c = DeviceWork.counts(inventory(store), scripts = 2, sounds = 1, marked = 0)
        assertEquals(DeviceWork.Counts(2, 1, 3, 2, 1, 0), c)
        assertEquals("2 ear dramas, 1 reading, 3 takes, 2 scripts and 1 sound", DeviceWork.named(c))
        assertEquals("1 ear drama", DeviceWork.named(DeviceWork.Counts(1, 0, 0, 0, 0, 0)))
        assertEquals("2 takes and 1 marked script", DeviceWork.named(DeviceWork.Counts(0, 0, 2, 0, 0, 1)))
        assertEquals("Nothing is kept on this device.", DeviceWork.confirmation(DeviceWork.Counts(0, 0, 0, 0, 0, 0)))
        assertTrue(DeviceWork.confirmation(c).endsWith("will be deleted from this device."))
    }

    // MEASURES (feature): after Clear this device the next person finds no listening history, and the question counts it
    // IF RED (3): stop the release; one person's listening would stay on a shared device
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/DeviceWork.kt: `listening.clearListening()` -> `listening.listeningCounts()`
    @Test fun `clearing the device takes the history too, even when that is all there is`() = runBlocking {
        val store = ProductionStore(temporaryRoot())
        val user = UserStore.open(File(temporaryRoot().also { it.mkdirs() }, "user.sqlite").path)
        user.save("gunsmoke|1952-01-01", positionMs = 100_000, durationMs = 1_800_000)
        val before = DeviceWork.counts(emptyList(), 0, 0, 0, user.listeningCounts())
        assertFalse(before.isEmpty)
        assertEquals("1 episode of history will be deleted from this device.", DeviceWork.confirmation(before))
        made(store, "L0003")
        DeviceWork.eraseAll(store, user)
        assertEquals(ListeningCounts(), user.listeningCounts())
        assertEquals(emptyList<Production>(), store.all())
    }

    @Test fun `sizes read in kilobytes then megabytes`() {
        assertEquals("1 KB", DeviceWork.size(10))
        assertEquals("500 KB", DeviceWork.size(512_000))
        assertEquals("1.5 MB", DeviceWork.size(1_572_864))
        assertEquals("Ann · 1 take · 2.0 MB", DeviceWork.line(DeviceWork.Item("x", "Play", DeviceWork.Kind.EarDrama, "Ann", 1, 2_097_152)))
        val made = 788_918_400.0 // 2026-01-01T00:00:00Z as seconds since 2001-01-01
        assertEquals("Jan 1", DeviceWork.day(made, java.time.ZoneOffset.UTC))
        assertEquals("Dec 31", DeviceWork.day(made, java.time.ZoneOffset.ofHours(-5)))
        assertEquals("control: no date known", null, DeviceWork.day(0.0))
    }
}
