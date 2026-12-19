package com.example.appname.account

import android.content.SharedPreferences
import io.mockk.every
import io.mockk.mockk
import org.junit.Assert.assertEquals
import org.junit.Test

/** Decision 099: a kept listening merges whole into the account it was last synced to, and only its newer rows into any other. */
class SignOutMemoryTest {
    private fun prefs(account: String?, at: Long): SharedPreferences = mockk {
        every { getString("account", null) } returns account
        every { getLong("at", 0L) } returns at
    }

    @Test fun `the same account gets everything, another only what changed after the sign-out`() {
        val memory = SignOutMemory(prefs("student-a", 5_000L))
        assertEquals(0L, memory.mergeAfter("student-a"))
        assertEquals(5_000L, memory.mergeAfter("student-b"))
    }

    @Test fun `a device that never signed out merges everything`() {
        assertEquals(0L, SignOutMemory(prefs(null, 0L)).mergeAfter("student-b"))
    }
}
