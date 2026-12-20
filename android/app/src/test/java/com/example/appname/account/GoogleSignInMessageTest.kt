package com.example.appname.account

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** A device with no Google Play services is told so, not that sign-in "did not finish". */
class GoogleSignInMessageTest {
    @Test fun `a missing Google provider says why`() {
        assertEquals(GoogleSignIn.NO_PLAY_SERVICES, GoogleSignIn.stoppedMessage(noProvider = true))
        assertTrue(GoogleSignIn.stoppedMessage(noProvider = true).contains("Google Play services"))
    }

    @Test fun `any other failure keeps the plain sentence`() {
        assertEquals("Google sign-in did not finish.", GoogleSignIn.stoppedMessage(noProvider = false))
    }
}
