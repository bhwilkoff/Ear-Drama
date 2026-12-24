package com.example.appname.plays

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.io.IOException

/**
 * The teacher's pickup (PLAYS-DESIGN §12.5: "the teacher's device keeps every take it receives"). A take handed to a pickup is
 * marked Sent on the device that made it and nothing serves it again (Decision 082), so these hold the pickup to asking for a
 * take only when this device has the production to keep it in.
 */
@OptIn(ExperimentalCoroutinesApi::class)
class ClassInboxTest {
    private fun unused(): PlaysTransport = java.lang.reflect.Proxy.newProxyInstance(
        PlaysTransport::class.java.classLoader, arrayOf(PlaysTransport::class.java),
    ) { _, _, _ -> error("unused") } as PlaysTransport

    /** A Worker with one seat's take waiting to pass through; once it has gone, the production is `not_found`, which ends a pickup. */
    private class OneTake(unused: PlaysTransport) : PlaysTransport by unused {
        val waiting = ArrayDeque(listOf(PickedTake(PickedFields("T-9", "L0003", PartID.role("MOLLY").raw, 4_800, 48_000.0, "direct"), ByteArray(4_844) { 1 })))
        var asked = 0
        override suspend fun nextTake(pid: String): PickedTake? {
            asked++
            return waiting.removeFirstOrNull() ?: throw PlaysException("not_found")
        }
    }

    // MEASURES (feature): a student's take stays on the student's device, still to send, when the teacher's device has no script to keep it under
    // IF RED (3): stop the release; a class's takes would read Sent on every seat and be on no teacher's device
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/RelayAcrossTime.kt: `if (store.findShared(pid) == null) PlaysShare.localFor(store, pid, script(pid, scriptId, revision))` -> `if (store.findShared(pid) == null) PlaysShare.localFor(store, pid, transport.nextTake(pid).let { script(pid, scriptId, revision) })`
    @Test fun aTakeIsNotAskedForWhileThisDeviceHasNoScriptToKeepItUnder() = runTest {
        val wire = OneTake(unused())
        val inbox = ClassInbox(ProductionStore(temporaryRoot()), wire, backgroundScope, { _, _, _ -> null }, pause = {})
        inbox.hold("pid-1", "gut-0", "r1")
        runCurrent()
        assertEquals("pickups asked by a device that cannot keep a take", 0, wire.asked)
        assertEquals("the take is still the sender's to send", 1, wire.waiting.size)
    }

    // MEASURES (feature): a take that passes through while the script is slow to load is on the teacher's device afterwards, in that play's production
    // IF RED (3): stop the release; a network blip on the teacher's device would lose the take a seat had just sent
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/RelayAcrossTime.kt: `if (store.findShared(pid) == null) PlaysShare.localFor(store, pid, script(pid, scriptId, revision))` -> `if (store.findShared(pid) == null) PlaysShare.localFor(store, pid, transport.nextTake(pid).let { script(pid, scriptId, revision) })`
    @Test fun aTakeIsKeptWhenTheScriptLoadsOnTheSecondTry() = runTest {
        val wire = OneTake(unused())
        val store = ProductionStore(temporaryRoot())
        var loads = 0
        val inbox = ClassInbox(store, wire, backgroundScope, { _, _, _ -> if (++loads == 1) throw IOException("no network") else fixtureScript() }, pause = {})
        inbox.hold("pid-1", "gut-0", "r1")
        runCurrent()
        val home = store.findShared("pid-1")
        assertNotNull("the class play has a production on this device", home)
        assertNotNull("the take is in it", home!!.take("T-9"))
        assertTrue("its audio is on this device", File(store.takesFolder(home.id), "m-T-9.wav").length() == 4_844L)
        assertEquals(1, inbox.arrived.value)
    }
}
