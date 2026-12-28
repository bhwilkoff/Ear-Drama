package com.example.appname.plays

import java.io.File
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

/**
 * The Join field's rule, case for case with js/join.test.js: a reading's code, a class's code or a pasted link each
 * open the right page, forgiving case, spaces and dashes, and nothing else opens anything. A mechanical parity guard
 * could feed both tests from one file of `[typed, expected]` rows (the `eq(...)` lines of js/join.test.js).
 */
class JoinCoreTest {
    private fun room(code: String, classCode: String? = null): JoinCore.Target = JoinCore.Target.Room(code, classCode)
    private fun klass(code: String): JoinCore.Target = JoinCore.Target.Class(code)
    private fun link(href: String): JoinCore.Target = JoinCore.Target.Link(href)
    private fun eq(typed: String, want: JoinCore.Target?, why: String = typed) = assertEquals(why, want, JoinCore.target(typed))

    @Before fun clear() = JoinHold.forget()

    @Test fun `codes are forgiven case, spaces and dashes`() {
        eq("7K3M9Q", room("7K3M9Q"))
        eq("7k3m9q", room("7K3M9Q"), "lower case")
        eq(" 7k3 m9q ", room("7K3M9Q"), "a space in the middle, as it is shown")
        eq("7K3-M9Q", room("7K3M9Q"), "a dash")
        eq("oil 2ab", room("0112AB"), "O is 0, I and L are 1")
        eq("ABCD2345", klass("ABCD2345"))
        eq("abcd 2345", klass("ABCD2345"), "a class code as it is shown")
        eq("abcd-2345", klass("ABCD2345"))
        for (bad in listOf("", "   ", "7K3M9", "7K3M9QA", "ABCD23456", "7K3M9U", "hello there", "!!!!!!")) eq(bad, null, "refused: \"$bad\"")
    }

    @Test fun `links open what they name`() {
        eq("https://eardrama.org/read/7K3M9Q", room("7K3M9Q"))
        eq("eardrama.org/read/7k3m9q", room("7K3M9Q"), "typed without https")
        eq("www.eardrama.org/read/7K3M9Q", room("7K3M9Q"))
        eq("https://eardrama.org/read/7K3M9Q#class=abcd2345", room("7K3M9Q", "ABCD2345"), "a class room link carries the class")
        eq("https://eardrama.org/?read-room=7K3M9Q", room("7K3M9Q"), "the query form")
        eq("https://eardrama.org/parts#class=ABCD2345", klass("ABCD2345"))
        eq("https://eardrama.org/parts", link("/parts"))
        eq("https://eardrama.org/read/7K3M9Q?screen", link("/read/7K3M9Q?screen"), "a screen link stays a screen")
        eq("https://eardrama.org/invite#" + "A".repeat(43), link("/invite#" + "A".repeat(43)))
        eq("https://eardrama.org/?room=ABC123", link("/?room=ABC123"), "Listen Together")
        eq("https://example.com/read/7K3M9Q", null, "another site opens nothing")
        eq("javascript://eardrama.org/%0aalert(1)", null, "only http and https")
        assertEquals("the page's own host", room("7K3M9Q"), JoinCore.target("http://localhost:8300/read/7K3M9Q", "localhost:8300"))
        assertNull("a local link on the site is refused", JoinCore.target("http://localhost:8300/read/7K3M9Q"))
        eq("https://eardrama.org@example.com/read/7K3M9Q", null, "the host is what follows the @")
    }

    @Test fun `the card's words and links, and each link opens again`() {
        assertEquals("7K3 M9Q", JoinCore.grouped("7K3M9Q"))
        assertEquals("ABCD 2345", JoinCore.grouped("ABCD2345"))
        assertEquals("Code 7 K 3", JoinCore.spoken("7K3"))
        assertEquals("https://eardrama.org/read/7K3M9Q", JoinCore.roomLink("https://eardrama.org", "7K3M9Q"))
        assertEquals("https://eardrama.org/read/7K3M9Q#class=ABCD2345", JoinCore.roomLink("https://eardrama.org", "7K3M9Q", "ABCD2345"))
        assertEquals("https://eardrama.org/parts#class=ABCD2345", JoinCore.partsLink("https://eardrama.org", "ABCD2345"))
        assertEquals("eardrama.org/read", JoinCore.address("eardrama.org", "read"))
        eq(JoinCore.roomLink(JoinCore.ORIGIN, "7K3M9Q", "ABCD2345"), room("7K3M9Q", "ABCD2345"), "round trip, a class room")
        eq(JoinCore.partsLink(JoinCore.ORIGIN, "ABCD2345"), klass("ABCD2345"), "round trip, a class")
    }

    @Test fun `the same codes as the read room's normalizer and the Worker's`() {
        for (typed in listOf("7K3M9Q", "7k3 m9q", "oil2ab", "7K3M9U", "7K3M9", "ab_c1-23")) assertEquals("room code: $typed", ReadCore.normalizeCode(typed), JoinCore.roomCode(typed))
        val worker = File("../../worker/src/plays.js").readText()
        assertEquals("the Worker's class code length", JoinCore.CLASS_LENGTH, Regex("CLASS_CODE_LENGTH = (\\d+)").find(worker)!!.groupValues[1].toInt())
        assertEquals("the web's refusal, word for word", JoinCore.NOT_A_CODE, Regex("NOT_A_CODE = '([^']+)'").find(File("../../js/read-ui.js").readText())!!.groupValues[1])
    }

    // ---- What the field does (js/read-ui.js joinForm) ----

    private suspend fun open(typed: String, online: Boolean = true, room: String? = null, seats: suspend (String) -> Unit = {}) =
        JoinDoor.open(typed, online, roomAnswer = { room }, seatList = seats)

    @Test fun `a reading's code opens its room, and a room that is not there is one sentence`() = runTest {
        assertEquals(JoinDoor.Outcome.Room("7K3M9Q"), open("7k3 m9q"))
        assertEquals(JoinDoor.Outcome.Refused("No reading with that code."), open("7K3M9Q", room = "no_such_room"))
        assertEquals(JoinDoor.Outcome.Refused("This reading has ended."), open("7K3M9Q", room = "room_ended"))
        assertEquals("a membership refusal means the room is there", JoinDoor.Outcome.Room("7K3M9Q"), open("7K3M9Q", room = "not_a_member"))
        assertEquals(JoinDoor.Outcome.Refused("You are offline."), open("7K3M9Q", online = false))
        assertEquals(JoinDoor.Outcome.Refused("That is not a code. Check it and try again."), open("hello there"))
    }

    @Test fun `a class code goes to its names and is held, and no class is one sentence`() = runTest {
        var asked: String? = null
        assertEquals(JoinDoor.Outcome.Parts, open("abcd 2345", seats = { asked = it }))
        assertEquals("ABCD2345", asked)
        assertEquals(JoinHold.Held("ABCD2345", null), JoinHold.held())
        JoinHold.forget()
        assertEquals(JoinDoor.Outcome.Refused("No class has that code."), open("ABCD2345", seats = { throw ReadFailure("class_not_found") }))
        assertNull("a refused code is not held", JoinHold.held())
    }

    @Test fun `a class reading's link holds its class for that room only`() = runTest {
        assertEquals(JoinDoor.Outcome.Room("7K3M9Q"), open("https://eardrama.org/read/7K3M9Q#class=abcd2345"))
        assertEquals(JoinHold.Held("ABCD2345", "7K3M9Q"), JoinHold.held())
        assertEquals("another page of the site is handed on", JoinDoor.Outcome.Link("/invite#x"), open("eardrama.org/invite#x"))
    }

    @Test fun `a room shows its card by itself once`() {
        assertEquals(true, JoinHold.firstSight("7K3M9Q"))
        assertEquals(false, JoinHold.firstSight("7K3M9Q"))
        assertEquals(true, JoinHold.firstSight("ABC123"))
    }
}
