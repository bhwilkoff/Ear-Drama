package com.example.appname.navigation

import com.example.appname.data.CatalogDatabase
import com.example.appname.data.CatalogFixture
import com.example.appname.data.EpisodeRow
import com.example.appname.data.Progress
import com.example.appname.data.SeriesRow
import com.example.appname.data.UserStore
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/**
 * H6 on Android: a spoken show name against a fake catalog, and the entry links the launcher and Assistant open.
 * Mutations this must catch (run in the cloud only):
 *   rank scoring a held name above the whole name: `the whole name beats a name that holds it` fails.
 *   normalize keeping a leading "the": `case, accents, punctuation and a leading the never decide` fails.
 *   resume taking a finished episode: `resume plays the half-heard episode` fails.
 *   DeepLink dropping the resume case: `the entry links reach the one inbox` fails.
 */
class ListenEntryTest {
    @get:Rule val tmp = TemporaryFolder()
    private lateinit var db: CatalogDatabase
    private lateinit var user: UserStore

    @Before fun open() {
        db = CatalogDatabase.open(CatalogFixture.build(tmp.root).path) ?: error("fixture did not open")
        user = UserStore.open(tmp.newFile("user.sqlite").path)
    }

    @After fun close() = db.close()

    private fun series(key: String, name: String, episodes: Int) = SeriesRow(key, name, null, null, null, episodes)
    private fun ep(id: String) = EpisodeRow(id, "s", "Suspense", "1943-06-17", null, null, id, null)
    private fun p(id: String, pos: Long, done: Boolean = false) = Progress(id, pos, 1_800_000, done)

    private val catalog = listOf(
        series("sus-radio", "Suspense Radio Theater", 400),
        series("sus", "Suspense", 900),
        series("light", "Lights Out", 200),
        series("shadow", "The Shadow", 300),
        series("shadow2", "Shadow of the Cloak", 5),
    )

    @Test fun `the whole name beats a name that holds it`() {
        assertEquals("sus", SpokenShow.pick("suspense", catalog)?.key)
        assertEquals(listOf("sus", "sus-radio"), SpokenShow.rank("Suspense", catalog).map { it.key })
        assertEquals("a name that begins with the words beats one that holds them", listOf("shadow", "shadow2"), SpokenShow.rank("shadow", catalog).map { it.key })
    }

    @Test fun `case, accents, punctuation and a leading the never decide`() {
        assertEquals("shadow", SpokenShow.pick("the shadow", catalog)?.key)
        assertEquals("shadow", SpokenShow.pick("The  SHADOW!", catalog)?.key)
        assertEquals("light", SpokenShow.pick("lights out", catalog)?.key)
        assertEquals("sus", SpokenShow.pick("Suspénse", catalog)?.key)
    }

    @Test fun `a name nothing holds, and no words, find nothing`() {
        assertNull(SpokenShow.pick("zzzzqx", catalog))
        assertNull(SpokenShow.pick("", catalog))
    }

    @Test fun `resume plays the half-heard episode`() {
        val run = listOf(ep("a"), ep("b"), ep("c"))
        assertEquals(InboxRequest.Item("b", autoplay = true), ListenEntry.resume(listOf(p("c", 0), p("b", 60_000), p("a", 60_000, done = true)), run))
        assertNull(ListenEntry.resume(emptyList(), run))
        assertNull("a finished episode is not resumed", ListenEntry.resume(listOf(p("a", 60_000, done = true)), run))
    }

    @Test fun `a show plays its half-heard episode, else the first not yet heard, else the first`() {
        val run = listOf(ep("a"), ep("b"), ep("c"))
        assertEquals(InboxRequest.Item("c", autoplay = true), ListenEntry.show(run, listOf(p("c", 60_000)), emptySet()))
        assertEquals(InboxRequest.Item("b", autoplay = true), ListenEntry.show(run, emptyList(), setOf("a")))
        assertEquals(InboxRequest.Item("a", autoplay = true), ListenEntry.show(run, emptyList(), setOf("a", "b", "c")))
        assertEquals("progress on another show is not this show's", InboxRequest.Item("a", autoplay = true), ListenEntry.show(run, listOf(p("zzz", 60_000)), emptySet()))
        assertNull(ListenEntry.show(emptyList(), emptyList(), emptySet()))
    }

    @Test fun `the entry links reach the one inbox`() {
        assertEquals(InboxRequest.Resume, DeepLink.parse(ListenEntry.RESUME))
        assertEquals(InboxRequest.Tab("radio"), DeepLink.parse(ListenEntry.RADIO))
        assertEquals(InboxRequest.Tab("Record"), DeepLink.parse(ListenEntry.RECORD))
        assertEquals(InboxRequest.PlayShow("Lights Out"), DeepLink.parse(ListenEntry.showLink("Lights Out")))
        assertEquals("the web twins are not claimed", null, DeepLink.parse("https://eardrama.org/resume"))
        assertNull(DeepLink.parse("eardrama://listen"))
    }

    @Test fun `resolve answers Resume and Play a Show from this device`() = runBlocking {
        val none = ListenEntry.resolve(InboxRequest.Resume, user) { db }
        assertEquals("nothing half heard opens Home", InboxRequest.Tab("home"), none)
        user.save("sus|1943-05-25", 300_000, 1_800_000)
        assertEquals(InboxRequest.Item("sus|1943-05-25", autoplay = true), ListenEntry.resolve(InboxRequest.Resume, user) { db })
        assertEquals(InboxRequest.Item("sus|1943-05-25", autoplay = true), ListenEntry.resolve(InboxRequest.PlayShow("the suspense"), user) { db })
        assertEquals(InboxRequest.Search("zzzzqx"), ListenEntry.resolve(InboxRequest.PlayShow("zzzzqx"), user) { db })
        assertEquals(InboxRequest.Tab("home"), ListenEntry.resolve(InboxRequest.PlayShow("suspense"), user) { null })
        assertEquals(InboxRequest.Tab("library"), ListenEntry.resolve(InboxRequest.Tab("library"), user) { db })
    }
}
