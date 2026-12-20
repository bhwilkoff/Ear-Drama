package com.example.appname.plays

import com.example.appname.account.MemorySessionStore
import com.example.appname.account.WorkerApi
import com.example.appname.account.WorkerConfig
import io.ktor.client.HttpClient
import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.headersOf
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The end-to-end walk of the make flow (docs/audit/2026-12/WALK-TOGETHER-NOTES.md), the rules WT-01 and WT-04 that
 * a JVM test can hold. Each fails on the code before the walk's fixes: an invitation read with no `no-store`, a claim lost
 * to someone else that never redraws, and Record that opens a part at a line already kept.
 */
class MakeFlowWalkTest {
    private val script = fixtureScript()
    private val molly = PartID.role("MOLLY")

    @Test fun `the invitation is never answered from a cache`() = runBlocking {
        var cacheControl: String? = null
        val client = HttpClient(MockEngine { request ->
            cacheControl = request.headers[HttpHeaders.CacheControl]
            respond(
                """{"id":"P1","scriptID":"s1","scriptRevision":"r1","title":"A Play","parts":[],"members":[],"takes":[],"chosen":{},"expires_at":1}""",
                HttpStatusCode.OK, headersOf(HttpHeaders.ContentType, "application/json"),
            )
        })
        val api = OpenPlaysApi(WorkerApi(client, WorkerConfig("https://worker.test", "web-client", "services.id", "https://eardrama.org/auth/apple/"), MemorySessionStore(null)))
        api.openInvite("TOKEN-0123456789012345")
        assertEquals("no-store", cacheControl)
    }

    @Test fun `a lost claim redraws the invitation and only open parts are offered`() {
        assertTrue(OpenPlaysView.redrawsOn(PlaysException("not_open")))
        assertFalse(OpenPlaysView.redrawsOn(PlaysException("offline")))
        assertFalse(OpenPlaysView.redrawsOn(IllegalStateException("not_open")))
        assertTrue(OpenPlaysView.takeable("open"))
        assertTrue(OpenPlaysView.takeable("silent"))
        assertFalse(OpenPlaysView.takeable("recording"))
        assertEquals("This part is taken.", PlaysShare.line(PlaysException("not_open")))
    }

    @Test fun `Record opens a taken-over part at its first line with no take`() {
        val lines = script.lines(molly).map { it.id }
        var p = Production.create(script)
        assertEquals("a new part opens at its first line", lines[0], Relay.firstOpenLine(molly, p, script))
        p = p.add(take("t0", lines[0], molly, 4_800))
        assertEquals("a line kept here is passed", lines[1], Relay.firstOpenLine(molly, p, script))
        assertEquals(
            "a line another person's take holds on the Worker is passed too",
            lines[2], Relay.firstOpenLine(molly, p, script, mapOf(lines[1] to "theirs")),
        )
        val done = lines.fold(Production.create(script)) { acc, id -> acc.add(take("t-$id", id, molly, 4_800)) }
        assertNull(Relay.firstOpenLine(molly, done, script))
    }
}
