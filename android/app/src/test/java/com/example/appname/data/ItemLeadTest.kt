package com.example.appname.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** WEB-DESIGN §6.4g: the same golden cases as js/api.test.js "item pages: the series lead, the pictures row, the play lead". */
class ItemLeadTest {
    private fun pic(name: String, w: Int? = 600, h: Int? = 800, evidence: Boolean = true) =
        Artwork("https://upload.example/$name.jpg", w, h, evidence = if (evidence) "https://commons.wikimedia.org/wiki/File:$name" else null)

    private fun urls(list: List<Artwork>) = list.map { it.url.substringAfterLast('/') }

    @Test fun aWideHeroLeadsAnUprightOneDoesNot() {
        assertEquals("h.jpg", ItemLead.seriesLead(pic("h", 1200, 600), pic("p"))?.url?.substringAfterLast('/'))
        assertEquals("p.jpg", ItemLead.seriesLead(pic("h", 600, 800), pic("p"))?.url?.substringAfterLast('/'))
        assertNull(ItemLead.seriesLead(null, null))
    }

    @Test fun theGalleryDrawsOnlyFromTwoEvidencedPictures() {
        val lead = pic("a")
        assertEquals(listOf("b.jpg", "c.jpg"), urls(ItemLead.gallery(listOf(pic("a"), pic("b"), pic("c")), lead)))
        assertTrue("one picture after the lead draws no row", ItemLead.gallery(listOf(pic("a"), pic("b")), lead).isEmpty())
        assertTrue("a repeat and a picture with no size do not count", ItemLead.gallery(listOf(pic("b"), pic("b"), pic("c", 0, 0)), null).isEmpty())
        assertTrue("a picture with no evidence does not count", ItemLead.gallery(listOf(pic("b", evidence = false), pic("c")), null).isEmpty())
    }

    @Test fun aPlayLeadsWithItsTitlePageThenItsAuthor() {
        assertEquals("t.jpg", ItemLead.playLead(pic("t"), pic("a"))?.url?.substringAfterLast('/'))
        assertEquals("a.jpg", ItemLead.playLead(null, pic("a", 1, 1))?.url?.substringAfterLast('/'))
        assertEquals("p.jpg", ItemLead.playLead(null, pic("a"), pic("p"))?.url?.substringAfterLast('/'))
        assertEquals("t.jpg", ItemLead.playLead(pic("t"), null, pic("p"))?.url?.substringAfterLast('/'))
        assertNull(ItemLead.playLead(null, null))
    }

    @Test fun aHeadPictureKeepsItsOwnShape() {
        val plate = ItemLead.window(pic("w", 1600, 800), 390f)
        assertTrue(plate.plate && plate.width <= 390f && Math.abs(plate.width / plate.height - 2f) < 0.01f)
        val tall = ItemLead.window(pic("u", 600, 900), 390f)
        assertTrue(!tall.plate && tall.height <= 400f && Math.abs(tall.width / tall.height - 600f / 900f) < 0.01f)
        assertTrue("beside the words an upright picture is at most 320 wide", ItemLead.window(pic("u", 600, 900), 900f).width <= 320f)
        assertEquals(ItemLead.Window(390f, 390f, false), ItemLead.window(null, 390f))
        assertEquals(ItemLead.Window(320f, 320f, false), ItemLead.window(null, 900f))
        assertEquals("a phone caps the label's square so Play is on the first screen (F16)", ItemLead.Window(267f, 267f, false), ItemLead.window(null, 343f, labelMax = 267f))
        assertEquals("the cap never makes the label wider than the board", ItemLead.Window(300f, 300f, false), ItemLead.window(null, 300f, labelMax = 400f))
        assertEquals("beside the words the column is the same", ItemLead.Window(320f, 320f, false), ItemLead.window(null, 900f, labelMax = 267f))
        assertEquals("a short side under 160 px is not shown", ItemLead.Window(390f, 390f, false), ItemLead.window(pic("s", 150, 150), 390f))
        assertNull("a picture with no published size is not shown", ItemLead.shown(pic("n", null, null)))
    }

    /** B15b: This Is Your FBI's picture left 13 pt of board beside it on an iPhone 12; the twin of ItemLeadTests.aPictureThatNearlyFillsTheBoardFillsIt. */
    @Test fun aPictureThatNearlyFillsTheBoardFillsIt() {
        val near = ItemLead.window(pic("n", 850, 1000), 358f)
        assertEquals(358f, near.width, 0.01f)
        assertEquals(358f / 0.85f, near.height, 0.01f)
        val plate = ItemLead.window(pic("w", 1200, 1000), 440f)
        assertTrue(plate.plate && plate.width == 440f)
        val narrow = ItemLead.window(pic("t", 700, 1000), 358f)
        assertEquals("an upright print keeps its cap, the board plainly beside it", 280f, narrow.width, 0.01f)
        assertEquals(400f, narrow.height, 0.01f)
        val wide = ItemLead.window(pic("w", 1500, 1000), 900f)
        assertEquals(440f, wide.height, 0.01f)
        assertEquals("a capped plate sits at the start", 660f, wide.width, 0.01f)
        assertEquals("beside the words the column is the slot", 320f, ItemLead.window(pic("n", 850, 1000), 900f).width, 0.01f)
        assertEquals("a TV's cap is never lifted", 216f, ItemLead.window(pic("w", 1200, 1000), 260f, plateMax = 216f).height, 0.01f)
    }

    /** V8: on a TV a wide plate is capped so the name and the buttons stay on the first screen; the shape holds. */
    @Test fun aTvCapsTheWidePlateAndKeepsItsShape() {
        val tv = ItemLead.window(pic("w", 1600, 800), 960f, plateMax = 216f)
        assertEquals(216f, tv.height, 0.01f)
        assertEquals(432f, tv.width, 0.01f)
        assertEquals("a plate the cap leaves at 92% of the board spans it (the 85% rule), 440 lifted by at most 1/0.85", 480f, ItemLead.window(pic("w", 1600, 800), 960f).height, 0.01f)
    }

    /** V8 follow-up: a TV's capped plate stands beside the words; a full-width plate, and any phone's, stays over them. */
    @Test fun aCappedPlateStandsBesideTheWordsAndAFullOneDoesNot() {
        val capped = ItemLead.window(pic("w", 1600, 800), 960f, plateMax = 216f)
        assertTrue(ItemLead.cappedPlate(capped, 960f))
        assertTrue("an uncapped plate spans the board", !ItemLead.cappedPlate(ItemLead.window(pic("w", 1600, 800), 960f), 960f))
        assertTrue("a phone's plate spans the column", !ItemLead.cappedPlate(ItemLead.window(pic("w", 1600, 800), 390f), 390f))
        assertTrue("an upright picture is no plate", !ItemLead.cappedPlate(ItemLead.window(pic("u", 600, 900), 960f), 960f))
    }

    /** A09 (Google TV, 2026-12-19): Home's hero plate filled the 540 dp screen, so Listen live took focus off screen. */
    @Test fun aTvHeroPlateLeavesRoomForItsWordsAndAPhonesDoesNot() {
        val (tv, tvBeside) = ItemLead.hero(pic("w", 1600, 800), 960f, 540f, tv = true)
        assertTrue("the hero's window leaves the Resume row on the screen", tv.height <= 208f + 0.01f)
        assertTrue("a capped plate stands beside the words", tvBeside)
        // The label and an upright portrait obey the same cap: a 320 dp disc pushed the Resume row off a TV's first screen.
        assertTrue("a label is capped on a TV", ItemLead.hero(null, 960f, 540f, tv = true).first.height <= 208f + 0.01f)
        assertTrue("a portrait is capped on a TV", ItemLead.hero(pic("p", 810, 1000), 960f, 540f, tv = true).first.height <= 208f + 0.01f)
        val (phone, phoneBeside) = ItemLead.hero(pic("w", 1600, 800), 390f, 800f, tv = false)
        assertEquals("a phone takes a full width window that leaves room for Resume, not the TV's cap", ItemLead.Window(390f, 195f, false), phone)
        assertTrue("a phone's window stays over the words", !phoneBeside)
    }

    // MEASURES (design): on a phone held sideways Home's hero picture is short enough that the words stand beside it
    // IF RED (2): fix before merging; the picture fills the screen and hides the show's name and Listen live
    // SEEN RED: android/app/src/main/java/com/example/appname/data/ItemLead.kt: `val capped = tv || screenHeight < SHORT_WINDOW` -> `val capped = tv`
    // EXPECTS: docs/WEB-DESIGN.md "Both of the hero's actions stand above the tab bar without scrolling"
    @Test fun aSidewaysPhonesHeroLeavesRoomForItsWords() {
        for (art in listOf(pic("w", 1600, 800), pic("p", 810, 1000), null)) {
            val (frame, beside) = ItemLead.hero(art, 883f, 412f, tv = false)
            assertTrue("the window fits between the bars", frame.height <= 208f + 0.01f)
            assertTrue("the words stand beside it", beside)
        }
    }

    @Test fun anUploadTaggedTitleGivesWayToTheBroadcastDate() {
        fun ep(title: String?, date: String?, num: Int? = null) = EpisodeRow("s|${date ?: ""}", "s", "Suspense", date, null, num, title, null)
        val own = { r: EpisodeRow -> r.title ?: "" }
        val day = { d: String -> "on $d" }
        assertEquals("The Lodger", ItemLead.episodeTitle(ep("The Lodger", "1943-06-17"), own, day))
        assertEquals("on 1943-06-17", ItemLead.episodeTitle(ep("AbyM #026 The Telltale Bottle", "1943-06-17"), own, day))
        assertEquals("No. 7", ItemLead.episodeTitle(ep("AbyM #026 X", null, 7), own, day))
        assertEquals("Suspense", ItemLead.episodeTitle(ep("AbyM #026 X", null), own, day))
    }

    @Test fun theMarkedYearIsTheOnlyBarAtFullInk() {
        val n = (RUN_AXIS.second - RUN_AXIS.first + 1).toDouble()
        val from1942 = (1942 - RUN_AXIS.first) / n
        val from1943 = (1943 - RUN_AXIS.first) / n
        assertFalse(ItemLead.dimmed(from1942, 1942))
        assertTrue("the show's other years sit at 45 %", ItemLead.dimmed(from1943, 1942))
        assertFalse("no marked year dims nothing", ItemLead.dimmed(from1943, null))
    }

    // MEASURES (design): on a phone Home's hero window is small enough that Listen live stays above the tab bar
    // IF RED (2): fix before merging; a tall portrait pushes both actions off the first screen
    // SEEN RED: android/app/src/main/java/com/example/appname/data/ItemLead.kt: `if (!tv && width < BESIDE_FROM) return` -> `if (false) return`
    // EXPECTS: docs/WEB-DESIGN.md "Both of the hero's actions stand above the tab bar without scrolling"
    @Test fun aPhonesHeroWindowLeavesRoomForItsActions() {
        val (frame, beside) = ItemLead.hero(pic("p", 810, 1000), 379f, 914f, tv = false)
        assertEquals("two thirds of the width", 379f * 2f / 3f, frame.height, 0.01f)
        assertEquals(379f, frame.width, 0.01f)
        assertFalse(beside)
        assertEquals("a short phone keeps a readable window", 120f, ItemLead.hero(null, 343f, 640f, tv = false).first.height, 0.01f)
    }

    // MEASURES (design): a series' portrait fills its card on a phone, cropped toward the face, leaving no strip of board
    // IF RED (2): fix before merging; a blank strip stands beside the picture
    // SEEN RED: android/app/src/main/java/com/example/appname/data/ItemLead.kt: `return Window(width, width, false)` -> `Unit`
    // EXPECTS: docs/WEB-DESIGN.md "a square at the board's width, cropped toward the face"
    @Test fun aPhonesPortraitFillsTheCardTowardTheFace() {
        val face = FaceBox(0.3f, 0.1f, 0.4f, 0.2f)
        val art = pic("p", 800, 1000).copy(face = face)
        assertEquals(ItemLead.Window(378f, 378f, false), ItemLead.window(art, 378f))
        assertEquals("the face at 20% of the height puts the crop at the top", 0f, ItemLead.headCrop(art)!!, 0.001f)
        assertEquals("a face low in the picture moves the crop down", 1f, ItemLead.headCrop(art.copy(face = FaceBox(0.3f, 0.8f, 0.4f, 0.2f)))!!, 0.001f)
        assertNull("control: no face, no crop", ItemLead.headCrop(pic("p", 800, 1000)))
    }
}
