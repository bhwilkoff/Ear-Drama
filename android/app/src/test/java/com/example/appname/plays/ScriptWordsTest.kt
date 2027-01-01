package com.example.appname.plays

import java.io.File
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Words (bible B8), over the golden every stack runs. */
class ScriptWordsTest {
    private val lenient = Json { ignoreUnknownKeys = true }

    @Serializable
    private data class Golden(val words: List<Word>, val cases: List<Case>, val selections: List<Selection>, val selections_use: List<String>) {
        @Serializable data class Word(val id: String, val forms: List<String>, val kinds: List<String>? = null, val opens: Boolean = false)
        @Serializable data class Line(val kind: ScriptLine.Kind, val role: String? = null, val parts: List<LinePart>? = null, val source: String? = null)
        @Serializable data class Case(val name: String, val kind: String, val lines: List<Line>, val expect: List<String>)
        @Serializable data class Selection(val selected: String, val expect: String?)
    }

    // EXPECTS: docs/PLAYS-DESIGN.md "Contents ends with a Words"
    // MEASURES (function): a script lists only the craft words it prints outside what characters say, and a selection is only one of those
    // IF RED (2): hold the merge; a word would be listed for the wrong script, or "exit" in dialogue would be taught as a stage direction
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/CraftWords.kt: `if (piece !is LinePart.Say) cues` -> `cues`
    @Test fun theGoldenCases() {
        val g = lenient.decodeFromString(Golden.serializer(), File("../../catalog/tests/golden/script_words.json").readText())
        val all = CraftWords(
            listOf(CraftWords.Book("b", "", "", 0)), emptyList(),
            g.words.map { CraftWords.Word(it.id, it.id, it.forms, "b", "", "", "", it.kinds, it.opens) },
        )
        assertTrue(g.cases.size > 8)
        for (c in g.cases) {
            val lines = c.lines.mapIndexed { i, l -> ScriptLine("l$i", l.kind, l.role, l.parts, l.source) }
            assertEquals(c.name, c.expect, all.wordsIn(c.kind, lines).map { it.id })
        }
        val used = all.words.filter { it.id in g.selections_use }
        for (s in g.selections) assertEquals(s.selected, s.expect, CraftWords.wordFor(used, s.selected)?.id)
    }

    // EXPECTS: docs/CATALOG-CONTRACT.md "`words` (bible B8"
    // MEASURES (function): the words that ship decode, join their books, and cite a page
    // IF RED (2): hold the merge; the Words section would be silently empty on Android
    // SEEN RED: android/app/src/main/java/com/example/appname/plays/CraftWords.kt: `${it.year}, p. ` -> `${it.year}, pp. `
    @Test fun theShippedWords() {
        val w = CraftWords.decode(File("../../catalog/plays/craft-words.json").readText())
        val found = w.wordsIn("stage", listOf(ScriptLine("a", ScriptLine.Kind.Direction, source = "Exeunt.")))
        assertEquals(listOf("exeunt"), found.map { it.id })
        assertTrue(w.citation(found.first()).endsWith("1898, p. 524"))
    }
}
