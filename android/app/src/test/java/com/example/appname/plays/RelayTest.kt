package com.example.appname.plays

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

/**
 * The relay (PLAYS-DESIGN §2.13, Decision 098): any part in any order whatever else is held, put down without loss,
 * done by itself when its last line has a take. The golden file is PartStatesTest; these are the shapes around it.
 */
class RelayTest {
    private fun refused(expected: Relay.Refusal, block: () -> Unit) {
        try {
            block()
            fail("expected $expected")
        } catch (e: Relay.Refusal) {
            assertEquals(expected, e)
        }
    }

    @Test fun `any open part is taken whatever else is held`() {
        val script = fixtureScript()
        val molly = PartID.role("MOLLY")
        val fibber = PartID.role("FIBBER")
        val doc = PartID.role("DOC")
        assertEquals(listOf(molly, fibber, doc, PartID.SOUND, PartID.DIRECTIONS), Relay.order(script))
        var p = Production.create(script)
        assertEquals("the suggestion is the largest open part", molly, Relay.next(p, script))

        p = Relay.take(doc, "  Ada ", p, script)
        assertEquals(PartState(PartState.Status.Recording, "Ada"), p.state(doc))
        assertEquals("the suggestion stays while a part is held", molly, Relay.next(p, script))
        p = Relay.take(fibber, "Bo", p, script)
        assertEquals("two parts are held at once", PartState.Status.Recording, p.state(doc).status)
        assertEquals(PartState.Status.Recording, p.state(fibber).status)
        refused(Relay.Refusal.NotOpen(doc)) { Relay.take(doc, null, p, script) }
        refused(Relay.Refusal.SpeakingPartCannotBeSilent) { Relay.leaveSilent(fibber, p, script) }
    }

    @Test fun `put down loses nothing and the last take makes a part done`() {
        val script = fixtureScript()
        val doc = PartID.role("MOLLY")
        val lines = script.lines(doc).map { it.id }
        var p = Relay.take(doc, "Ada", Production.create(script), script)
        p = p.add(take("t-a", lines.first(), doc, 100))
        val down = Relay.putDown(doc, p)
        assertEquals(PartState(), down.state(doc))
        assertEquals("every take stays", p.takes, down.takes)
        assertEquals("the chosen map stays", p.chosen, down.chosen)
        refused(Relay.Refusal.NotOpen(doc)) { Relay.putDown(doc, down) }

        var whole = Relay.take(doc, "Bo", down, script)
        assertEquals(PartState(PartState.Status.Recording, "Bo"), whole.state(doc))
        for (id in lines) whole = whole.add(take("t-$id", id, doc, 100))
        assertEquals(PartState.Status.Done, Relay.settle(whole, script).state(doc).status)
        val full = lines.fold(Production.create(script)) { acc, id -> acc.add(take("u-$id", id, doc, 100)) }
        assertEquals("a part whose lines are all in is done when taken", PartState.Status.Done, Relay.take(doc, "Cy", full, script).state(doc).status)
    }

    @Test fun `a play is complete when every speaking part is through`() {
        val script = fixtureScript()
        var p = Production.create(script)
        for (part in Relay.order(script).filter { it.isSpeaking }) {
            p = Relay.take(part, null, p, script)
            for (l in script.lines(part)) p = p.add(take("t-${l.id}", l.id, part, 100))
            p = Relay.settle(p, script)
            assertEquals(PartState.Status.Done, p.state(part).status)
        }
        assertTrue("every speaking line has a human take", Relay.isComplete(p, script))
        assertEquals(PartID.SOUND, Relay.next(p, script))
        p = Relay.leaveSilent(PartID.DIRECTIONS, p, script)
        assertEquals(PartID.SOUND, Relay.next(p, script))
        refused(Relay.Refusal.NotOpen(PartID.DIRECTIONS)) { Relay.leaveSilent(PartID.DIRECTIONS, p, script) }
        assertEquals("a silent part is taken", PartState.Status.Recording, Relay.take(PartID.DIRECTIONS, null, p, script).state(PartID.DIRECTIONS).status)
    }

    @Test fun `the listen plan is takes and device-voice text, in script order`() {
        val script = fixtureScript()
        val molly = PartID.role("MOLLY")
        var p = Production.create(script)
        p = p.add(take("t-L0003", "L0003", molly, 100))
        p = p.add(take("t-L0006", "L0006", molly, 100, bleed = true))
        val plan = Relay.listenPlan(p, script)
        assertEquals("direction and sound lines without a take are not in the plan", listOf("L0002", "L0003") + (5..11).map { "L%04d".format(it) }, plan.map { it.lineID })
        assertTrue(plan[1] is Relay.ListenEntry.TakeEntry)
        assertEquals("a flagged take reads as a voice line", Relay.ListenEntry.Voice("L0006", molly, "Come in."), plan.first { it.lineID == "L0006" })
        assertEquals(Relay.ListenEntry.Voice("L0002", PartID.role("FIBBER"), "Well, Molly."), plan[0])
        assertTrue("a voice entry holds text, never audio", plan.filterIsInstance<Relay.ListenEntry.Voice>().all { v ->
            Relay.ListenEntry.Voice::class.java.declaredFields.none { it.type.isArray || it.type == StandInAudio::class.java } && v.text.isNotEmpty()
        })
        val whole = Relay.listenPlan(completeProduction(script), script)
        assertTrue(whole.all { it is Relay.ListenEntry.TakeEntry })
        assertEquals(9, whole.size)
    }

    @Test fun `the cue is the speech before when someone else speaks it`() {
        val script = fixtureScript()
        fun cues(id: String, runUp: Boolean = false) = Relay.cueLines(id, script, runUp).map { it.id }
        assertEquals(listOf("L0002"), cues("L0003"))
        assertEquals("my own line before: no cue", emptyList<String>(), cues("L0007"))
        assertEquals("the sound cue between is not voiced", listOf("L0005"), cues("L0006"))
        assertEquals(listOf("L0005", "L0006"), cues("L0007", runUp = true))
        assertEquals("the first speech has no cue", emptyList<String>(), cues("L0002", runUp = true))
    }

    @Test fun `refusals read as one sentence`() {
        assertEquals("MOLLY is still recording.", Relay.stillRecording(PartID.role("MOLLY")))
        assertEquals("This part is taken.", Relay.Refusal.NotOpen(PartID.DIRECTIONS).text)
    }
}
