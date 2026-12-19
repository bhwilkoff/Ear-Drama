package com.example.appname.ui

import com.example.appname.ui.screens.ClassRooms
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** A class production's row says Rejoin reading only while its room is still held (PLAYS-DESIGN §12.4). */
class ClassRoomsTest {
    @Test fun `a room is held for its production until it is left`() {
        ClassRooms.keep("p-one", "ABC123")
        ClassRooms.keep("p-two", "XYZ789")
        assertEquals("ABC123", ClassRooms.codeFor("p-one"))
        ClassRooms.forget("ABC123")
        assertNull(ClassRooms.codeFor("p-one"))
        assertEquals("XYZ789", ClassRooms.codeFor("p-two"))
        ClassRooms.forget("XYZ789")
        ClassRooms.forget(null)
    }
}
