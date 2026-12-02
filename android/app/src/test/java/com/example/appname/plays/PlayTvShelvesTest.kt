package com.example.appname.plays

import java.io.File
import java.io.IOException
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The TV's Browse > Plays shelves from `tv.json` (contract §4.1, B36; mirrors apple/Tests/PlayTvShelvesTests.swift): the slim file
 * draws the shelves the index and `collections.json` draw, the index is not asked for to draw them, the copy kept on the device
 * answers with no network, a library with no `tv.json` is [PlayLibraryFeed.Tv.None] (the screen then reads the index), and an empty or
 * broken file is never taken for shelves. Seen to fail 2026-11-27, then restored: `loadTv` asking for `index.json`.
 */
class PlayTvShelvesTest {
    private fun tvRow(id: String, extra: String = "") =
        """{"id":"$id","title":"Play $id","kind":"stage","voices":3,"cast":[9,5,2],"minutes":12,"authors":["A. Author"]$extra}"""

    private val tvText = """{"format":1,"count":40,
        "editor":[{"id":"ed","title":"Editor's pick","by":"Me","count":3,"plays":["p3","p4","p5"]}],
        "data":[{"id":"ten-minutes","title":"Ten minutes or less","count":30,"plays":["p1","p2"]},
                {"id":"two-voices","title":"Plays for two voices","count":12,"plays":["p6"]}],
        "plays":[${tvRow("p1", ""","picture":{"url":"https://example.org/w.jpg","width":800,"height":600,"kind":"work"}""")},${tvRow("p2")},${tvRow("p3")},${tvRow("p4")},${tvRow("p5")},${tvRow("p6")}]}"""

    private class Stub(val files: Map<String, String?>, val fail: Boolean = false) : LibraryTransport {
        val asked = mutableListOf<String>()
        override suspend fun get(path: String): String? {
            asked += path
            if (fail) throw IOException("offline")
            return files[path]
        }
    }

    private fun feed(t: LibraryTransport, cache: File? = null) = PlayLibraryFeed(t, cache) { emptyList() }

    private fun rails(t: PlayLibraryFeed.Tv.Ready) = FindCore.rails(t.rows, t.collections, per = 16, withScenes = false, ids = FindCore.tvIds(t.collections))

    @Test fun `the slim file draws the shelves, with each shelf's whole count, and never asks for the index`() = runBlocking {
        val stub = Stub(mapOf("tv.json" to tvText))
        val f = feed(stub)
        f.loadTv()
        val ready = f.tv.value as PlayLibraryFeed.Tv.Ready
        val rails = rails(ready)
        assertEquals(listOf("ed", "ten-minutes", "two-voices"), rails.map { it.id })
        assertEquals(listOf(3, 30, 12), rails.map { it.count })
        assertEquals(listOf("p1", "p2"), rails[1].plays.map { it.id })
        val tile = rails[1].plays[0]
        assertEquals(3, tile.voices)
        assertEquals(12, tile.minutes)
        assertEquals("A. Author", tile.firstAuthor)
        assertEquals("https://example.org/w.jpg", tile.windowPicture?.url)
        assertEquals(listOf("tv.json"), stub.asked)
        assertEquals(PlayLibraryFeed.Rows.Loading, f.rows.value)
    }

    @Test fun `the copy kept on this device answers with no network and the published file refreshes it`() = runBlocking {
        val dir = temporaryRoot()
        feed(Stub(mapOf("tv.json" to tvText)), dir).loadTv()
        val newer = tvText.replace("Editor's pick", "Editor's pick, again")
        val stub = Stub(mapOf("tv.json" to newer))
        val f = feed(stub, dir)
        f.loadTv()
        assertEquals("Editor's pick", (f.tv.value as PlayLibraryFeed.Tv.Ready).collections.editor[0].title)
        f.tvRefreshed()
        assertEquals("Editor's pick, again", (f.tv.value as PlayLibraryFeed.Tv.Ready).collections.editor[0].title)
        val offline = feed(Stub(emptyMap(), fail = true), dir)
        offline.loadTv()
        assertEquals("Editor's pick, again", (offline.tv.value as PlayLibraryFeed.Tv.Ready).collections.editor[0].title)
    }

    @Test fun `a library with no tv file, or none reachable and none kept, is none`() = runBlocking {
        val absent = feed(Stub(emptyMap()), temporaryRoot())
        absent.loadTv()
        assertEquals(PlayLibraryFeed.Tv.None, absent.tv.value)
        val offline = feed(Stub(emptyMap(), fail = true), temporaryRoot())
        offline.loadTv()
        assertEquals(PlayLibraryFeed.Tv.None, offline.tv.value)
        offline.retry()
        assertEquals(PlayLibraryFeed.Tv.Loading, offline.tv.value)
    }

    @Test fun `an empty or broken file is never taken for shelves, kept or published`() = runBlocking {
        val empty = """{"format":1,"count":0,"editor":[],"data":[],"plays":[]}"""
        for (text in listOf(empty, "not json")) {
            val f = feed(Stub(mapOf("tv.json" to text)), temporaryRoot())
            f.loadTv()
            assertEquals(PlayLibraryFeed.Tv.None, f.tv.value)
        }
        val dir = temporaryRoot()
        File(dir, "tv.json").writeText("not json")
        val f = feed(Stub(mapOf("tv.json" to tvText)), dir)
        f.loadTv()
        assertTrue("a damaged kept copy falls through to the network", f.tv.value is PlayLibraryFeed.Tv.Ready)
    }

    @Test fun `the shelves are the same over the slim file as over the whole index and collections`() = runBlocking {
        val whole = (1..6).map { PlayRow(id = "p$it", title = "Play p$it", voices = 3, minutes = 12, cast = listOf(9, 5, 2), authors = listOf("A. Author"), path = "scripts/p$it.json") }
        val collections = PlayCollections.decode(
            """{"editor":[{"id":"ed","title":"Editor's pick","by":"Me","count":3,"plays":["p3","p4","p5"]}],
               "data":[{"id":"ten-minutes","title":"Ten minutes or less","count":30,"plays":["p1","p2","p3"]},
                       {"id":"two-voices","title":"Plays for two voices","count":12,"plays":["p4","p6"]}]}""",
        )
        val full = FindCore.rails(whole, collections, per = 16, withScenes = false, ids = FindCore.tvIds(collections))
        val f = feed(Stub(mapOf("tv.json" to tvText)))
        f.loadTv()
        val slim = rails(f.tv.value as PlayLibraryFeed.Tv.Ready)
        assertEquals(full.map { Triple(it.id, it.count, it.plays.map { p -> p.id }) }, slim.map { Triple(it.id, it.count, it.plays.map { p -> p.id }) })
        assertFalse(full.isEmpty())
    }

    @Test fun `a play's page loads the index then, not before`() = runBlocking {
        val index = PlayIndex.json.encodeToString(PlayIndex.serializer(), PlayIndex(1, 1, listOf(PlayRow(id = "p1", title = "Play p1", path = "scripts/p1.json"))))
        val stub = Stub(mapOf("tv.json" to tvText, "index.json" to index))
        val f = feed(stub)
        f.loadTv()
        assertFalse("index.json" in stub.asked)
        f.loadRows()
        assertTrue("index.json" in stub.asked)
    }
}
