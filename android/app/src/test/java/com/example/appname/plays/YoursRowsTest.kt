package com.example.appname.plays

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** Record's Yours (design review 1.3.30): two rows then "All N", and rows of one play told apart by how far a part got. */
class YoursRowsTest {
    private val script = fixtureScript()
    private val speech = script.lines.filter { it.kind == ScriptLine.Kind.Speech }

    // MEASURES (design): a person sees their two newest ear dramas on Record, then "All N", with Today's Scene still near
    // IF RED (2): fix before merging; old dramas bury the rest of Record again
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/YoursRows.kt: `rows.take(SHOWN)` -> `rows`
    // EXPECTS: docs/ANDROID-DESIGN.md "Yours is two rows, then All N"
    @Test fun `yours is the two newest, then All with every row counted`() {
        assertEquals(listOf("a", "b"), YoursRows.shown(listOf("a", "b", "c", "d")))
        assertEquals("All 4", YoursRows.allLabel(4))
        assertNull("two rows need no third", YoursRows.allLabel(2))
    }

    // MEASURES (feature): a row says which part was recorded last and how far it got, so two of one play can be told apart
    // IF RED (2): fix before merging; a person would open or delete the wrong one
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/YoursRows.kt: `maxByOrNull { it.created }` -> `minByOrNull { it.created }`
    @Test fun `a row names the part last recorded and how far it got`() {
        val first = speech.first()
        val other = speech.first { it.part != first.part }
        var p = Production.create(script, "p")
        p = p.add(take("t1", first.id, first.part, 4_800).copy(created = 1.0))
        p = p.add(take("t2", other.id, other.part, 4_800).copy(created = 2.0))
        val of = script.lines(other.part).size
        assertEquals("${other.part.title}, 1 of $of ${if (of == 1) "line" else "lines"}", YoursRows.line(p, script))
    }

    // MEASURES (copy): a person reads "Recorded" on a play with every line in
    // IF RED (2): fix before merging; a finished play would read as unfinished
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/YoursRows.kt: `return "Recorded"` -> `return "Done"`
    // EXPECTS: docs/ANDROID-DESIGN.md "Yours and Library's Making rows read"
    @Test fun `a whole play reads Recorded`() {
        var p = Production.create(script, "p")
        for (l in speech) p = p.add(take("t-${l.id}", l.id, l.part, 4_800))
        assertEquals("Recorded", YoursRows.line(p, script))
    }
}
