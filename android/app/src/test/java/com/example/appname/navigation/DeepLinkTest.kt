package com.example.appname.navigation

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** DEEP_LINKS.md's shapes: each `eardrama://` link and its `https://eardrama.org` twin route alike. */
class DeepLinkTest {
    @Test fun `a read room opens its code and says when it is the screen`() {
        assertEquals(InboxRequest.ReadRoom("ABC123", false), DeepLink.parse("eardrama://read/abc-123"))
        assertEquals(InboxRequest.ReadRoom("ABC123", true), DeepLink.parse("https://eardrama.org/read/ABC123?screen"))
        assertEquals(InboxRequest.ReadRoom("ABC123", true), DeepLink.parse("https://eardrama.org/read/ABC123?screen=1"))
        assertEquals(null, DeepLink.parse("eardrama://read/ABCDEU"))
        assertEquals("the address a share card names is Join with a code", InboxRequest.Join, DeepLink.parse("https://eardrama.org/read"))
        assertEquals(InboxRequest.Join, DeepLink.parse("https://eardrama.org/read/"))
        assertEquals(InboxRequest.Join, DeepLink.parse("eardrama://read"))
        assertEquals("Join with a code is on Record, never Home", Tab.Record, InboxRequest.Join.tab)
        assertEquals(InboxRequest.ReadPair, DeepLink.parse("eardrama://read/pair"))
        assertEquals(InboxRequest.ReadPair, DeepLink.parse("https://eardrama.org/read/pair"))
        assertEquals(InboxRequest.Parts, DeepLink.parse("eardrama://parts"))
        assertEquals(InboxRequest.Parts, DeepLink.parse("https://eardrama.org/parts"))
    }

    @Test fun `a class's link carries its code in the fragment`() {
        assertEquals(InboxRequest.ReadRoom("7K3M9Q", false, classCode = "ABCD2345"), DeepLink.parse("https://eardrama.org/read/7K3M9Q#class=abcd2345"))
        assertEquals(InboxRequest.ReadRoom("7K3M9Q", false, classCode = "ABCD2345"), DeepLink.parse("eardrama://read/7K3M9Q#class=ABCD-2345"))
        assertEquals("a fragment that is no class code is ignored", InboxRequest.ReadRoom("7K3M9Q", false), DeepLink.parse("https://eardrama.org/read/7K3M9Q#class=ABC"))
        assertEquals(InboxRequest.ClassParts("ABCD2345"), DeepLink.parse("https://eardrama.org/parts#class=ABCD2345"))
        assertEquals(InboxRequest.ClassParts("ABCD2345"), DeepLink.parse("eardrama://parts#class=abcd2345"))
        assertEquals(InboxRequest.Parts, DeepLink.parse("https://eardrama.org/parts#class=nope"))
    }

    /** Every link a share card carries is one the router opens, and every one the Join field hands on is routed the same. */
    @Test fun `the share card's links and the Join field's hand-ons route`() {
        val origin = com.example.appname.plays.JoinCore.ORIGIN
        assertEquals(InboxRequest.ReadRoom("7K3M9Q", false), DeepLink.parse(com.example.appname.plays.JoinCore.roomLink(origin, "7K3M9Q")))
        assertEquals(InboxRequest.ReadRoom("7K3M9Q", false, classCode = "ABCD2345"), DeepLink.parse(com.example.appname.plays.JoinCore.roomLink(origin, "7K3M9Q", "ABCD2345")))
        assertEquals(InboxRequest.ClassParts("ABCD2345"), DeepLink.parse(com.example.appname.plays.JoinCore.partsLink(origin, "ABCD2345")))
        fun handed(typed: String) = (com.example.appname.plays.JoinCore.target(typed) as com.example.appname.plays.JoinCore.Target.Link).href.let { DeepLink.parse(origin + it) }
        assertEquals(InboxRequest.Parts, handed("eardrama.org/parts"))
        assertEquals(InboxRequest.ReadRoom("7K3M9Q", true), handed("https://eardrama.org/read/7K3M9Q?screen"))
        assertEquals(InboxRequest.Join, handed("eardrama.org/read"))
        assertEquals(InboxRequest.Room("ABC123"), handed("https://eardrama.org/?room=ABC123"))
        assertNull("a page the app has no screen for goes to the browser", handed("eardrama.org/credits/"))
    }

    @Test fun `a series link and its twin open the series`() {
        assertEquals(InboxRequest.Series("suspense"), DeepLink.parse("eardrama://series/suspense"))
        assertEquals(InboxRequest.Series("suspense"), DeepLink.parse("https://eardrama.org/series/suspense"))
        assertEquals(InboxRequest.Series("suspense"), DeepLink.parse("https://www.eardrama.org/series/suspense/"))
    }

    @Test fun `play resumes the episode and its https twin is the episode with play=1`() {
        assertEquals(InboxRequest.Item("sus|1943-05-25", autoplay = true), DeepLink.parse("eardrama://play/sus%7C1943-05-25"))
        assertEquals(InboxRequest.Item("sus|1943-05-25", autoplay = true), DeepLink.parse("https://eardrama.org/episode/sus%7C1943-05-25?play=1"))
        assertEquals(InboxRequest.Item("sus|1943-05-25"), DeepLink.parse("https://eardrama.org/episode/sus%7C1943-05-25"))
        assertNull(DeepLink.parse("eardrama://play/"))
    }

    @Test fun `an episode id is percent-decoded`() {
        assertEquals(InboxRequest.Item("sus|1943-05-25"), DeepLink.parse("eardrama://episode/sus%7C1943-05-25"))
        assertEquals(InboxRequest.Item("sus|1943-05-25"), DeepLink.parse("https://eardrama.org/episode/sus%7C1943-05-25"))
        assertEquals(InboxRequest.Item("a b|é"), DeepLink.parse("eardrama://episode/a%20b%7C%C3%A9"))
    }

    @Test fun `a person link and its twin open the person`() {
        assertEquals(InboxRequest.Person("agnes-moorehead"), DeepLink.parse("https://eardrama.org/person/agnes-moorehead"))
        assertEquals(InboxRequest.Person("orson welles"), DeepLink.parse("eardrama://person/orson%20welles"))
        assertNull(DeepLink.parse("https://eardrama.org/person/"))
    }

    @Test fun `search carries its query and library opens the tab`() {
        assertEquals(InboxRequest.Search("sorry wrong"), DeepLink.parse("https://eardrama.org/search?q=sorry+wrong"))
        assertEquals(InboxRequest.Search("Agnes M"), DeepLink.parse("eardrama://search?q=Agnes%20M#x"))
        assertEquals(InboxRequest.Search(""), DeepLink.parse("eardrama://search"))
        val western = com.example.appname.data.SearchFilters(genre = "western", decade = 1950, network = "CBS", hasScript = true, sort = com.example.appname.data.SeriesSort.Name)
        assertEquals(
            InboxRequest.Search("gun", western),
            DeepLink.parse("https://eardrama.org/search?q=gun&genre=western&decade=1950&network=CBS&script=1&sort=name"),
        )
        assertEquals(InboxRequest.Search("", western), DeepLink.parse("eardrama://browse?genre=western&decade=1957&network=CBS&script=1&sort=az"))
        assertEquals(InboxRequest.Search("", com.example.appname.data.SearchFilters(genre = "comedy")), DeepLink.parse("eardrama://series?genre=comedy"))
        assertEquals(InboxRequest.Series("suspense"), DeepLink.parse("eardrama://series/suspense"))
        assertEquals(InboxRequest.Tab("Library"), DeepLink.parse("https://eardrama.org/library"))
        assertEquals(InboxRequest.Tab("Library"), DeepLink.parse("https://eardrama.org/library/"))
    }

    @Test fun `a room link fills in its code and the bare root opens nothing`() {
        assertEquals(InboxRequest.Room("7KQ2MX"), DeepLink.parse("https://eardrama.org/?room=7KQ2MX"))
        assertEquals(InboxRequest.Room("7kq-2mx"), DeepLink.parse("https://www.eardrama.org/?room=7kq-2mx"))
        assertEquals(InboxRequest.Room("7KQ2MX"), DeepLink.parse("eardrama://?room=7KQ2MX"))
        assertNull(DeepLink.parse("https://eardrama.org/"))
        assertNull(DeepLink.parse("https://eardrama.org/?room="))
    }

    @Test fun `the template's scheme, other hosts, and unknown paths open nothing`() {
        assertNull(DeepLink.parse("appname://episode/x"))
        assertNull(DeepLink.parse("https://example.com/episode/x"))
        assertNull(DeepLink.parse("https://eardrama.org/credits/"))
        assertNull(DeepLink.parse("eardrama://oauth/callback?code=1"))
        assertNull(DeepLink.parse("eardrama://episode/"))
        assertNull(DeepLink.parse("not a url"))
    }

    @Test fun `an invite link and its twin hold the token`() {
        val token = "A".repeat(43)
        assertEquals(InboxRequest.Invite(token), DeepLink.parse("eardrama://invite#$token"))
        assertEquals(InboxRequest.Invite(token), DeepLink.parse("https://eardrama.org/invite#$token"))
        assertEquals(InboxRequest.Invite(token), DeepLink.parse("https://www.eardrama.org/invite/#$token"))
        assertEquals("the web's forwarder shape", InboxRequest.Invite(token), DeepLink.parse("https://eardrama.org/?view=library&tab=dramas#invite=$token"))
        assertNull("a short token opens nothing", DeepLink.parse("eardrama://invite#short"))
        assertNull("no token opens nothing", DeepLink.parse("eardrama://invite"))
        assertNull("another host is not ours", DeepLink.parse("https://example.org/invite#$token"))
    }

    @Test fun `a finished drama link and its twin open the drama`() {
        assertEquals(InboxRequest.Drama("P1"), DeepLink.parse("eardrama://drama/P1"))
        assertEquals(InboxRequest.Drama("P1"), DeepLink.parse("https://eardrama.org/drama/P1"))
        assertEquals(InboxRequest.Drama("a b"), DeepLink.parse("https://www.eardrama.org/drama/a%20b/"))
        assertNull("no id opens nothing", DeepLink.parse("https://eardrama.org/drama/"))
        assertNull("another host is not ours", DeepLink.parse("https://example.org/drama/P1"))
    }
}
