package com.example.appname.account

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** G14: the pending Apple sign-in survives the app being ended while Apple's page is up, for ten minutes, once. */
class PendingAppleTest {
    private class Memory : PendingStore {
        var kept: StoredPending? = null
        override fun load() = kept
        override fun save(pending: StoredPending?) { kept = pending }
    }

    private val pending = AppleWebSignIn.Pending(state = "s", nonce = "n", forDeletion = true)

    @Test fun `a new process reads what the old one began`() {
        val store = Memory()
        var clock = 1_000L
        PendingApple(store) { clock }.begin(pending)
        clock += 9 * 60 * 1000L
        assertEquals(pending, PendingApple(store) { clock }.take())
    }

    @Test fun `it is taken once`() {
        val store = Memory()
        val apple = PendingApple(store) { 0L }
        apple.begin(pending)
        apple.take()
        assertNull(apple.take())
    }

    @Test fun `after ten minutes it matches nothing`() {
        val store = Memory()
        var clock = 0L
        val apple = PendingApple(store) { clock }
        apple.begin(pending)
        clock = PendingApple.WINDOW_MS + 1
        assertNull(apple.take())
        assertNull(store.kept)
    }

    @Test fun `nothing begun is nothing taken`() {
        assertNull(PendingApple(Memory()) { 0L }.take())
    }
}
