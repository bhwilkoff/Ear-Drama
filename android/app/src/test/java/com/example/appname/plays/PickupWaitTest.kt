package com.example.appname.plays

import com.example.appname.account.MemorySessionStore
import com.example.appname.account.StoredAccount
import com.example.appname.account.WorkerApi
import com.example.appname.account.WorkerConfig
import io.ktor.client.HttpClient
import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.client.plugins.HttpTimeoutCapability
import io.ktor.http.HttpStatusCode
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * A take pickup is a long poll: the Worker holds it for 25 s before it answers "none" (worker/src/take-relay.js
 * PICKUP_WAIT_MS). OkHttp gives up on a silent connection after 10 s unless the request asks for longer, so these hold
 * both pickups (a director's or teacher's, and a read room's) to asking for more than the Worker's hold.
 */
class PickupWaitTest {
    /** What the Worker's take relay waits before it answers a pickup with no take. */
    private val held = 25_000L
    private val waits = mutableListOf<Long?>()
    private val client = HttpClient(
        MockEngine { request ->
            waits += request.getCapabilityOrNull(HttpTimeoutCapability)?.socketTimeoutMillis
            respond("", HttpStatusCode.NoContent)
        },
    )
    private val signedIn = StoredAccount("access", Long.MAX_VALUE / 2, "refresh", Long.MAX_VALUE / 2, "me", "google", mergePending = false)
    private val worker = WorkerApi(client, WorkerConfig("https://worker.test", "web-client", "services.id", "https://eardrama.org/auth/apple/"), MemorySessionStore(signedIn))

    // MEASURES (feature): a teacher's or director's Android device stays there for takes through the Worker's whole 25 s wait, and a quiet wait ends as "none", not as a failure
    // IF RED (2): hold the merge; every quiet pickup would fail at 10 s, the device would be away for most of each minute, and Listen through would say Ear Drama could not be reached
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/PlaysApi.kt: `worker.callInbox("${at(pid)}/takes/inbox", idleMs = WorkerApi.PICKUP_IDLE_MS)` -> `worker.callInbox("${at(pid)}/takes/inbox")`
    @Test fun `a director pickup waits longer than the Worker holds it`() = runBlocking {
        assertNull("no take came", PlaysApi(worker).nextTake("pid-1"))
        val wait = waits.single()
        assertTrue("the pickup asks for $wait ms of silence; the Worker answers after $held", wait != null && wait > held)
    }

    // MEASURES (feature): the device that keeps a room's recording stays there for takes through the Worker's whole 25 s wait
    // IF RED (2): hold the merge; a room's leader on Android would miss takes sent in the gaps between failed pickups
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/ReadSession.kt: `mapOf(KEY_HEADER to key), idleMs = WorkerApi.PICKUP_IDLE_MS)` -> `mapOf(KEY_HEADER to key))`
    @Test fun `a read room pickup waits longer than the Worker holds it`() = runBlocking {
        assertNull("no take came", WorkerReadWire(worker).inbox("ABC123", "key"))
        val wait = waits.single()
        assertTrue("the pickup asks for $wait ms of silence; the Worker answers after $held", wait != null && wait > held)
    }
}
