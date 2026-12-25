package com.example.appname.plays

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** The quoted craft passages the board shows (`catalog/plays/craft-words.json`, bundled as an asset; bible B7). */
@Serializable
data class CraftWords(val books: List<Book>, val passages: List<Passage>) {
    @Serializable
    data class Book(val key: String, val author: String, val title: String, val year: Int)

    @Serializable
    data class Passage(val id: String, val book: String, val page: String, val image: String, val text: String, val matches: List<String>)

    fun book(key: String): Book? = books.firstOrNull { it.key == key }

    companion object {
        const val ASSET = "craft-words.json"
        private val json = Json { ignoreUnknownKeys = true }
        fun decode(text: String): CraftWords = json.decodeFromString(serializer(), text)
    }
}
