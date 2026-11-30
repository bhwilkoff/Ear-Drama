package com.example.appname.data

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Radio mode's chrome rules (RADIOS-DESIGN §4.2 rules 2 to 5; R7e): the 4 s fade, the inputs that wake it and the one
 * that does not, every hold of rule 3, the stacked-or-side placement that keeps the set clear of the chrome, and the
 * sprite record the set is stacked from. The same cases apple/Tests/RadioChromeTests.swift and js/radio-mode.test.js run.
 * `.github/workflows/android-radio-check.yml` plants mutants in RadioChrome.kt and needs this class to fail on each.
 */
class RadioChromeTest {
    private val t0 = 1_000_000L
    private val s = 1000L

    @Test fun fadesAfterTheIdleWithoutInput() {
        var f = RadioChrome.Fader(4 * s).start(t0)
        assertFalse(f.hidden)
        f = f.tick(t0 + 3900, held = false)
        assertFalse(f.hidden)
        f = f.tick(t0 + 4 * s, held = false)
        assertTrue(f.hidden)
    }

    @Test fun aTapPointerKeyOrRemoteRevealsAndRearms() {
        for (input in listOf(RadioChrome.Input.Tap, RadioChrome.Input.Pointer, RadioChrome.Input.Key, RadioChrome.Input.Remote)) {
            var f = RadioChrome.Fader(4 * s).start(t0)
            f = f.tick(t0 + 4 * s, held = false)
            assertTrue(f.hidden)
            f = f.wake(input, t0 + 10 * s)
            assertFalse("$input reveals", f.hidden)
            f = f.tick(t0 + 13 * s, held = false)
            assertFalse("re-armed from the wake, not the start", f.hidden)
            f = f.tick(t0 + 14 * s, held = false)
            assertTrue(f.hidden)
        }
    }

    @Test fun aKnobTurnDoesNotWake() {
        var f = RadioChrome.Fader(4 * s).start(t0)
        f = f.tick(t0 + 4 * s, held = false)
        f = f.wake(RadioChrome.Input.RadioControl, t0 + 5 * s)
        assertTrue("a knob turn never reveals the chrome", f.hidden)
        // Nor does it postpone a fade that is due.
        var g = RadioChrome.Fader(4 * s).start(t0)
        g = g.wake(RadioChrome.Input.RadioControl, t0 + 3 * s)
        g = g.tick(t0 + 4 * s, held = false)
        assertTrue(g.hidden)
    }

    @Test fun heldNeverFadesAndAHoldRevealsAtOnce() {
        var f = RadioChrome.Fader(4 * s).start(t0)
        for (k in 1..10) f = f.tick(t0 + 4 * s * k, held = true)
        assertFalse(f.hidden)
        f = f.tick(t0 + 44 * s, held = false)
        assertTrue(f.hidden)
        f = f.tick(t0 + 45 * s, held = true)
        assertFalse(f.hidden)
    }

    @Test fun stoppedNeverHides() {
        var f = RadioChrome.Fader(4 * s).start(t0).stop()
        f = f.tick(t0 + 10 * s, held = false)
        assertFalse(f.hidden)
        assertNull(f.deadline)
    }

    @Test fun aTvBackHidesAtOnce() {
        var f = RadioChrome.Fader(4 * s).start(t0)
        f = f.forceHide()
        assertTrue(f.hidden)
        assertFalse(RadioChrome.Fader(4 * s).forceHide().hidden)
    }

    @Test fun everyRule3HoldHolds() {
        val base = RadioChrome.Facts()
        assertFalse(RadioChrome.holds(base))
        val cases = listOf(
            "TalkBack" to base.copy(talkBack = true),
            "Switch Access" to base.copy(switchAccess = true),
            "guest" to base.copy(guest = true),
            "loading" to base.copy(phase = RadioSpec.Phase.Loading),
            "buffering" to base.copy(phase = RadioSpec.Phase.Buffering),
            "error" to base.copy(phase = RadioSpec.Phase.Error),
            "offline" to base.copy(online = false),
            "focus in the chrome" to base.copy(focusInChrome = true),
            "menu open" to base.copy(menuOpen = true),
            "sheet open" to base.copy(sheetOpen = true),
        )
        for ((name, f) in cases) assertTrue("$name must hold the chrome", RadioChrome.holds(f))
        // For the whole session only the assistive technologies and a guest hold.
        assertTrue(RadioChrome.holds(cases[0].second, forGood = true))
        assertTrue(RadioChrome.holds(cases[1].second, forGood = true))
        assertFalse(RadioChrome.holds(cases[3].second, forGood = true))
        assertFalse(RadioChrome.holds(base.copy(phase = RadioSpec.Phase.Paused)))
    }

    @Test fun phonePortraitIsStackedAndClearOfTheChrome() {
        val p = RadioChrome.place(411f, 891f, 1000f / 1120f, top = 56f, stackHeight = 330f)
        assertFalse(p.side)
        assertEquals(8f, RadioChrome.gutter(411f, 891f))
        val shown = assertNotNullAnd(p.shown)
        assertTrue(shown.bottom <= p.panel.y)
        assertTrue(shown.y >= 56f)
        assertTrue(p.faded.h >= shown.h)
        assertTrue(p.faded.x >= 8f && p.faded.right <= 411f - 8f + 0.5f)
    }

    @Test fun landscapeIsSideAndClearOfTheBand() {
        val p = RadioChrome.place(1280f, 800f, 1000f / 1120f, top = 56f, stackHeight = 330f)
        assertTrue(p.side)
        assertEquals(400f, p.panel.w)
        val shown = assertNotNullAnd(p.shown)
        assertTrue(shown.right <= p.panel.x)
        assertTrue(shown.y >= 56f)
    }

    @Test fun aPhoneInPortraitIsNeverSideEvenWithATallPanel() {
        // Apple's device case: a panel tall enough that the stacked set is smaller than a 156 dp band's would be.
        val p = RadioChrome.place(390f, 763f, 1000f / 1120f, top = 60f, stackHeight = 500f)
        assertFalse(p.side)
    }

    @Test fun aBandThatDoesNotFitIsStacked() {
        val p = RadioChrome.place(960f, 540f, 1000f / 1120f, top = 0f, stackHeight = 220f, bandFits = false)
        assertFalse(p.side)
    }

    @Test fun underTheFloorTheSetStepsOutWhileShown() {
        val p = RadioChrome.place(891f, 411f, 1000f / 760f, top = 56f, stackHeight = 330f, bandFits = false)
        assertNull(p.shown)
        assertTrue(p.faded.h >= RadioChrome.FLOOR)
    }

    @Test fun aTvKeepsTheSetAboveTheStackedChromeAtItsOwnFloor() {
        // 960 x 540 dp less the 48 x 27 dp safe area, the transport and five slots stacked under it.
        val p = RadioChrome.place(864f, 486f, 1000f / 1120f, top = 0f, stackHeight = 300f, bandFits = false, floor = RadioChrome.TV_FLOOR)
        val shown = assertNotNullAnd(p.shown)
        assertTrue(shown.bottom <= p.panel.y)
        assertNull(RadioChrome.place(864f, 486f, 1000f / 1120f, top = 0f, stackHeight = 300f, bandFits = false).shown)
    }

    @Test fun neverUpscaledPastTheSprites() {
        val p = RadioChrome.place(3000f, 3000f, 1f, maxHeight = 1000f, top = 0f, stackHeight = 0f)
        assertEquals(1000f, p.faded.h)
    }

    @Test fun awakeOnlyWhileShowingAndPlaying() {
        assertTrue(RadioChrome.keepAwake(showing = true, playing = true))
        assertFalse(RadioChrome.keepAwake(showing = true, playing = false))
        assertFalse(RadioChrome.keepAwake(showing = false, playing = true))
    }

    @Test fun theIdleComesFromTheDataOrFourSeconds() {
        val data = RadioData.parse(File("../../design-radios.json").readText())!!
        assertEquals(4.0, data.numbers.chromeIdleS, 0.0)
    }

    @Test fun theSpriteRecordNamesEveryRadioAndItsBundledFiles() {
        val render = RadioRender.parse(File("../../art/radios/render/index.json").readText())!!
        val radios = RadioData.parse(File("../../design-radios.json").readText())!!
        for (id in radios.set) {
            val lay = render.radios[id] ?: error("$id is not rendered")
            assertEquals("body", lay.layers.first().role)
            for (l in lay.layers) {
                val f = File("../../apple/Resources/RadioArt/$id/${RadioRender.WIDTH}/${l.file}.webp")
                assertTrue("$id/${l.file} is not in the bundle", f.isFile)
                if (l.role == "knob") assertNotNull("$id ${l.id} names no control", radios.radios[id]?.controls?.firstOrNull { it.id == l.control })
            }
        }
        assertTrue(render.radios.getValue("boxset").lampless)
        assertTrue(render.radios.getValue("transistor").lampless)
        assertFalse(render.radios.getValue("cathedral").lampless)
    }

    @Test fun spritesDecodeAtAPowerOfTwoStep() {
        assertEquals(64, RadioRender.step(10f))
        assertEquals(64, RadioRender.step(64f))
        assertEquals(128, RadioRender.step(65f))
        assertEquals(1024, RadioRender.step(1000f))
        assertEquals(2048, RadioRender.step(1025f))
    }

    private fun <T> assertNotNullAnd(v: T?): T { assertNotNull(v); return v!! }
}
