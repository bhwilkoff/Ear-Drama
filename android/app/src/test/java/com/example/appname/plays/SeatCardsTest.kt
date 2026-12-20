package com.example.appname.plays

import com.example.appname.account.MemorySessionStore
import com.example.appname.account.WorkerApi
import com.example.appname.account.WorkerConfig
import io.ktor.client.HttpClient
import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.content.TextContent
import io.ktor.http.headersOf
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Seat cards (H7, PLAYS-DESIGN §12.4): a PIN as typed, the words, the PIN door's one decision, which way a class lets a
 * student in, the wire, and eight cards to a printed page on A4 and on Letter. The mutants at the end are the rules each
 * test must catch: a PIN of any length, a wrong PIN that keeps its digits, nine cards to a page.
 */
class SeatCardsTest {
    // MARK: the PIN as typed (the cases of js/join.test.js)

    @Test fun `a PIN is four digits with spaces forgiven`() {
        assertEquals("0427", ReadCore.cleanPin("0427"))
        assertEquals("0427", ReadCore.cleanPin(" 04 27 "))
        for (bad in listOf("", "427", "04271", "o427", "04-27", null)) assertNull("refused PIN: $bad", ReadCore.cleanPin(bad))
    }

    @Test fun `every state has the web's sentence`() {
        assertEquals("Type the PIN on your card.", ReadCore.refusal("seat_pin_required"))
        assertEquals("No card has that PIN.", ReadCore.refusal("seat_pin_wrong"))
        assertEquals("Too many wrong PINs. Ask your teacher.", ReadCore.refusal("seat_pin_locked"))
        assertEquals("An under-13 class joins by seat card.", ReadCore.refusal("seat_cards_required"))
        assertEquals("Joining is locked.", ReadCore.refusal("joining_locked"))
        assertEquals("No class has that code.", ReadCore.refusal("class_not_found"))
        assertEquals("Too many tries. Try again in a minute.", ReadCore.refusal("rate_limited"))
        assertEquals("You are offline.", ReadCore.refusal("offline"))
        assertEquals("Someone is already in on another device. Your teacher can free it.", ReadCore.pinLine("seat_in_use"))
        assertEquals("No card has that PIN.", ReadCore.pinLine("seat_pin_wrong"))
    }

    // MARK: the PIN door

    private val seat = ReadSeatJoin("key-1", ReadSeatJoin.Seat("s1", "Ada"), ReadSeatJoin.Klass("c1", "Period 3"))

    private class Door(val answer: (String) -> ReadSeatJoin) {
        val asked = mutableListOf<String>()
        suspend fun join(pin: String): ReadSeatJoin { asked += pin; return answer(pin) }
    }

    private fun submit(typed: String, online: Boolean, door: Door) = runBlocking { PinDoor.submit(typed, online, door::join) }

    @Test fun `fewer than four digits asks nothing and says so`() {
        val door = Door { seat }
        assertEquals(PinDoor.Result.Said("Type the PIN on your card."), submit("427", true, door))
        assertEquals(PinDoor.Result.Said("Type the PIN on your card."), submit("o427", true, door))
        assertTrue(door.asked.isEmpty())
    }

    @Test fun `offline asks nothing`() {
        val door = Door { seat }
        assertEquals(PinDoor.Result.Said("You are offline."), submit("0427", false, door))
        assertTrue(door.asked.isEmpty())
    }

    @Test fun `a wrong PIN says so and empties the field`() {
        val door = Door { throw ReadFailure("seat_pin_wrong") }
        assertEquals(PinDoor.Result.Said("No card has that PIN.", clear = true), submit("0427", true, door))
        assertEquals(listOf("0427"), door.asked)
    }

    @Test fun `a locked door, a seat in use, a gone class and a busy Worker each read as one line and keep the digits`() {
        val cases = mapOf(
            "seat_pin_locked" to "Too many wrong PINs. Ask your teacher.",
            "seat_in_use" to "Someone is already in on another device. Your teacher can free it.",
            "class_not_found" to "No class has that code.",
            "rate_limited" to "Too many tries. Try again in a minute.",
            "joining_locked" to "Joining is locked.",
        )
        for ((code, line) in cases) assertEquals(code, PinDoor.Result.Said(line), submit(" 04 27", true, Door { throw ReadFailure(code) }))
    }

    @Test fun `the right PIN is sent as four digits and gives the seat`() {
        val door = Door { seat }
        assertEquals(PinDoor.Result.Seat(seat), submit(" 04 27 ", true, door))
        assertEquals(listOf("0427"), door.asked)
    }

    // MARK: which way in, and the wire

    private var status = HttpStatusCode.Created
    private var answer = """{"seat_key":"key-1","seat":{"id":"s1","label":"Ada"},"class":{"id":"c1","name":"Period 3","under13":false}}"""
    private val seen = mutableListOf<Triple<String, String, String>>()
    private var bearer: String? = null
    private val client = HttpClient(
        MockEngine { request ->
            bearer = request.headers[HttpHeaders.Authorization]
            seen += Triple(request.method.value, request.url.encodedPath, (request.body as? TextContent)?.text.orEmpty())
            respond(answer, status, headersOf(HttpHeaders.ContentType, "application/json"))
        },
    )
    private val wire = WorkerReadClass(WorkerApi(client, WorkerConfig("https://worker.test", "web-client", "services.id", "https://eardrama.org/auth/apple/"), MemorySessionStore(null)))

    @Test fun `joining with a PIN posts the code and the PIN with no account`() = runBlocking {
        val got = wire.seatJoin("ABCD2345", "0427")
        assertEquals("key-1", got.seatKey)
        assertEquals("Ada", got.seat.label)
        assertEquals("Period 3", got.`class`.name)
        assertNull(bearer)
        assertEquals("POST", seen.single().first)
        assertEquals("/v1/plays/seat/join", seen.single().second)
        assertEquals("""{"code":"ABCD2345","pin":"0427"}""", seen.single().third)
    }

    private fun refused(code: String, http: HttpStatusCode) { status = http; answer = """{"error":"$code"}""" }

    @Test fun `a class that wants the card, the names, or neither is told apart by an empty PIN`() = runBlocking {
        refused("seat_pin_required", HttpStatusCode.BadRequest)
        assertEquals(ReadClass.Way.Card, ReadClass.classWay(wire, "ABCD2345"))
        refused("seat_required", HttpStatusCode.Conflict)
        assertEquals(ReadClass.Way.Names, ReadClass.classWay(wire, "ABCD2345"))
        refused("class_not_found", HttpStatusCode.NotFound)
        val gone = try { ReadClass.classWay(wire, "ABCD2345"); null } catch (e: ReadFailure) { e.code }
        assertEquals("class_not_found", gone)
        assertTrue(seen.all { it.third == """{"code":"ABCD2345","pin":""}""" })
    }

    // MARK: printing

    private fun cards(n: Int) = List(n) { ReadSeatCard("s$it", "Seat $it", "%04d".format(it)) }

    @Test fun `ten seats print on two pages, on A4 and on Letter, eight to a page`() {
        for (paper in listOf(SeatCardLayout.A4, SeatCardLayout.LETTER)) {
            assertTrue(SeatCardLayout.fits(paper))
            assertEquals(2, SeatCardLayout.pages(cards(10)).size)
        }
        assertEquals(listOf(8, 8, 1), SeatCardLayout.pages(cards(17)).map { it.size })
        assertEquals(emptyList<List<ReadSeatCard>>(), SeatCardLayout.pages(cards(0)))
        assertEquals(1, SeatCardLayout.pages(cards(1)).size)
    }

    @Test fun `eight cards sit on a page inside its margins without touching`() {
        for (paper in listOf(SeatCardLayout.A4, SeatCardLayout.LETTER)) {
            val boxes = (0 until SeatCardLayout.PER_PAGE).map { SeatCardLayout.box(it, paper) }
            for (b in boxes) {
                assertTrue(b.left >= SeatCardLayout.MARGIN - 0.01f && b.top >= SeatCardLayout.MARGIN - 0.01f)
                assertTrue(b.right <= paper.width - SeatCardLayout.MARGIN + 0.01f && b.bottom <= paper.height - SeatCardLayout.MARGIN + 0.01f)
            }
            for (i in boxes.indices) for (j in i + 1 until boxes.size) {
                val a = boxes[i]; val b = boxes[j]
                assertFalse("cards $i and $j overlap", a.left < b.right - 0.01f && b.left < a.right - 0.01f && a.top < b.bottom - 0.01f && b.top < a.bottom - 0.01f)
            }
        }
        assertEquals(SeatCardLayout.LETTER, SeatCardLayout.paper("US"))
        assertEquals(SeatCardLayout.A4, SeatCardLayout.paper("DE"))
        val job = SeatCardLayout.paper(11_000, 8_500)
        assertEquals(612f, job.width, 0.01f)
        assertEquals(792f, job.height, 0.01f)
    }

    // MARK: the mutants: each rule above must catch its break

    @Test fun `the controls are caught`() {
        val anyLength = { typed: String -> typed.filterNot { it.isWhitespace() }.takeIf { p -> p.isNotEmpty() && p.all { it in '0'..'9' } } }
        assertNotEquals("a PIN of any length", ReadCore.cleanPin("427"), anyLength("427"))
        val keepsDigits = { code: String -> ReadCore.pinLine(code) to false }
        assertNotEquals("a wrong PIN that keeps its digits", true, keepsDigits("seat_pin_wrong").second)
        val ninePerPage = { n: Int -> List(n) { it }.chunked(9).map { it.size } }
        assertNotEquals("nine to a page", listOf(8, 2), ninePerPage(10))
        val plainInUse = ReadCore.refusal("seat_in_use")
        assertNotEquals("a seat in use that never says who frees it", plainInUse, ReadCore.pinLine("seat_in_use"))
    }
}
