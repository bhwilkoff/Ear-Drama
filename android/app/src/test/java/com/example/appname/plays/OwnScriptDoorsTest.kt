package com.example.appname.plays

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

// MEASURES (feature): A person's own script says who can read it, is not opened for reading together until they sign in
// and answer the age question, and is offered no downloadable voice.
// IF RED (3): stop the release; a private script could reach a room without its owner sharing it.
// SEEN RED: android/app/src/main/java/com/example/appname/plays/OwnShare.kt: `if (!own) ReadDoor.Open` -> `if (own) ReadDoor.Open`
class OwnScriptDoorsTest {
    @Test fun `only an own script carries the line saying who can read it`() {
        assertEquals("Only people you invite can read this script.", OwnShare.readersLine(own = true))
        assertNull(OwnShare.readersLine(own = false))
    }

    @Test fun `reading an own script together shares it first`() {
        assertEquals(OwnShare.ReadDoor.NeedsAccount, OwnShare.readDoor(own = true, signedIn = false))
        assertEquals(OwnShare.ReadDoor.AskAgeThenShare, OwnShare.readDoor(own = true, signedIn = true))
        assertEquals(OwnShare.ReadDoor.Open, OwnShare.readDoor(own = false, signedIn = false))
    }

    @Test fun `an own script is offered no downloadable voice`() {
        assertFalse(OwnShare.kokoroOffered(own = true))
        assertTrue(OwnShare.kokoroOffered(own = false))
    }
}
