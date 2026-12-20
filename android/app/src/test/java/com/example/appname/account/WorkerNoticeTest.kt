package com.example.appname.account

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

/** A notice says what the person can do, never a status number (December 2026 audit, G15). */
class WorkerNoticeTest {
    @Test fun `a refused session asks for a new sign-in and a failing server asks for patience`() {
        assertEquals("Sign in again.", workerNotice(401))
        assertEquals("The server is not answering. Try again in a moment.", workerNotice(503))
        assertEquals("That did not finish.", workerNotice(404))
    }

    @Test fun `no notice carries a status number`() {
        for (status in listOf(401, 404, 429, 500, 503)) assertFalse(status.toString(), workerNotice(status).any { it.isDigit() })
    }
}
