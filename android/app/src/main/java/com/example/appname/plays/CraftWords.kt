package com.example.appname.plays

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** The quoted craft passages the board shows (`catalog/plays/craft-words.json`, bundled as an asset; bible B7). */
@Serializable
data class CraftWords(val books: List<Book>, val passages: List<Passage>, val words: List<Word> = emptyList()) {
    @Serializable
    data class Book(val key: String, val author: String, val title: String, val year: Int)

    @Serializable
    data class Passage(val id: String, val book: String, val page: String, val image: String, val text: String, val matches: List<String>)

    /** A craft word a script may print (bible B8; `words`, contract §4.2). [kinds] limits it to those script
     *  kinds; [opens], for a word that is also ordinary English, to a direction it opens or follows punctuation in. */
    @Serializable
    data class Word(
        val id: String, val term: String, val forms: List<String>, val book: String, val page: String, val image: String,
        val text: String, val kinds: List<String>? = null, val opens: Boolean = false,
    )

    fun book(key: String): Book? = books.firstOrNull { it.key == key }

    /** The listed words this script prints in a direction, a sound or mic piece, or a speaker's name, never in what a
     *  character says; in the list's order (PLAYS-DESIGN §2.7 rule 11). */
    fun wordsIn(kind: String, lines: List<ScriptLine>): List<Word> {
        val cues = ArrayList<String>()
        val names = LinkedHashSet<String>()
        for (line in lines) {
            if (line.kind != ScriptLine.Kind.Speech) {
                cues += plain(line.source.orEmpty())
                continue
            }
            line.role?.let { names += plain(it) }
            for (piece in line.parts.orEmpty()) if (piece !is LinePart.Say) cues += plain(piece.text)
        }
        return words.filter { w ->
            if (book(w.book) == null || (w.kinds != null && kind !in w.kinds)) return@filter false
            val re = pattern(w)
            cues.any { re.containsMatchIn(it) } || (!w.opens && names.any { re.containsMatchIn(it) })
        }
    }

    /** "Noah Porter (ed.), Webster’s International Dictionary, 1898, p. 524". */
    fun citation(word: Word): String =
        book(word.book)?.let { "${it.author}, ${it.title}, ${it.year}, p. ${word.page}" }.orEmpty()

    companion object {
        const val ASSET = "craft-words.json"
        private val json = Json { ignoreUnknownKeys = true }
        fun decode(text: String): CraftWords = json.decodeFromString(serializer(), text)

        /** The used word a selection is (its end punctuation ignored), or null. */
        fun wordFor(used: List<Word>, selection: String): Word? {
            val s = plain(selection).trim { !it.isLetterOrDigit() }.lowercase()
            return used.firstOrNull { s in it.forms }
        }

        private val SPACES = Regex("\\s+")
        private fun plain(s: String): String = s.replace("_", "").replace(SPACES, " ").trim()

        /** A form standing alone; with `opens`, only at the start of a direction or after punctuation. */
        private fun pattern(w: Word): Regex {
            val forms = w.forms.joinToString("|") { Regex.escape(it) }
            val lead = if (w.opens) {
                """(?:^|[(\[\{,;:.?!—–]|(?<![\p{L}\p{N}])-)\s*"""
            } else {
                """(?<![\p{L}\p{N}]|[\p{L}\p{N}]-)"""
            }
            return Regex("$lead(?:$forms)(?![\\p{L}\\p{N}]|-[\\p{L}\\p{N}])", RegexOption.IGNORE_CASE)
        }
    }
}
