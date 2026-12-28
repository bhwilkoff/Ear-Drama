import Foundation
import Testing

/// DEEP_LINKS.md's shapes: each `eardrama://` link and its Universal Link twin
/// route alike, and the inbox opens the screen the link names.
/// Broken controls, 2026-10-24, each seen to fail before the fix was kept:
///   parse naming every link by its last path component (the old rule): the
///   search, library and person tests fail.
///   drainInbox leaving pendingSearch unset: the search drain test fails.
struct DeepLinkTests {
    private func parse(_ s: String) -> AppStore.InboxRequest? { DeepLink.parse(URL(string: s)!) }

    @Test func aSeriesLinkAndItsTwinOpenTheSeries() {
        #expect(parse("eardrama://series/suspense") == .series("suspense"))
        #expect(parse("https://eardrama.org/series/suspense") == .series("suspense"))
        #expect(parse("https://www.eardrama.org/series/suspense/") == .series("suspense"))
    }

    @Test func anEpisodeIdIsPercentDecoded() {
        #expect(parse("eardrama://episode/sus%7C1943-05-25") == .episode("sus|1943-05-25"))
        #expect(parse("https://eardrama.org/episode/sus%7C1943-05-25") == .episode("sus|1943-05-25"))
        #expect(parse("eardrama://episode/a%20b%7C%C3%A9") == .episode("a b|é"))
        #expect(parse("eardrama://play/sus%7C1943-05-25") == .play("sus|1943-05-25"))
        #expect(parse("https://eardrama.org/episode/sus%7C1943-05-25?play=1") == .play("sus|1943-05-25"))
        #expect(parse("eardrama://play/") == nil)
        #expect(parse("https://eardrama.org/episode/a%2Fb%7C1") == .episode("a/b|1"))
    }

    @Test func aDramaLinkAndItsTwinOpenTheFinishedDrama() {
        #expect(parse("eardrama://drama/P1abc") == .drama("P1abc"))
        #expect(SiteLinks.drama("P1abc").absoluteString == "https://eardrama.org/drama/P1abc")
        #expect(DeepLink.parse(SiteLinks.drama("P 1/abc")) == .drama("P 1/abc"), "a share carries the twin, and the twin opens it")
        #expect(parse("eardrama://read/abc-123") == .readRoom("ABC123", screen: false))
        #expect(parse("https://eardrama.org/read/ABC123?screen") == .readRoom("ABC123", screen: true))
        #expect(parse("eardrama://read/pair?screen") == .readPair)
        #expect(parse("https://eardrama.org/read/pair") == .readPair)
        #expect(parse("eardrama://read/ABCDEU") == nil)
        #expect(parse("https://eardrama.org/read") == .join)
        #expect(parse("https://eardrama.org/read/") == .join)
        #expect(parse("eardrama://read") == .join)
        #expect(parse("https://eardrama.org/read/ABC123#class=abcd-2345") == .seat(classCode: "ABCD2345", room: "ABC123"))
        #expect(parse("https://eardrama.org/read/ABC123?screen#class=ABCD2345") == .readRoom("ABC123", screen: true))
        #expect(parse("https://eardrama.org/read/ABC123#class=short") == .readRoom("ABC123", screen: false))
        #expect(parse("https://eardrama.org/drama/P1abc") == .drama("P1abc"))
        #expect(parse("https://eardrama.org/drama/") == nil)
        #expect(parse("https://example.com/drama/P1abc") == nil)
        let app = AppStore()
        app.post(.drama("P1abc"))
        #expect(app.drainInbox().isEmpty)
        #expect(app.paths[app.selectedTab]?.count == 1)
    }

    @Test func aPersonLinkOpensThePerson() {
        #expect(parse("https://eardrama.org/person/agnes-moorehead") == .person("agnes-moorehead"))
        #expect(parse("eardrama://person/orson%20welles") == .person("orson welles"))
    }

    @Test func searchCarriesItsQueryAndLibraryOpensTheTab() {
        #expect(parse("https://eardrama.org/search?q=sorry+wrong") == .search("sorry wrong"))
        #expect(parse("eardrama://search?q=Agnes%20M") == .search("Agnes M"))
        #expect(parse("eardrama://search") == .search(""))
        #expect(parse("https://eardrama.org/library") == .tab("library"))
        #expect(parse("https://eardrama.org/library/") == .tab("library"))
        #expect(parse("eardrama://parts") == .parts)
        #expect(parse("https://eardrama.org/parts") == .parts)
        #expect(parse("https://eardrama.org/parts#class=ABCD2345") == .seat(classCode: "ABCD2345", room: nil))
        #expect(parse("eardrama://parts#class=abcd%202345") == .seat(classCode: "ABCD2345", room: nil))
        #expect(parse("https://eardrama.org/parts#class=nope") == .parts)
    }

    /// `read` with no code opens Record at its root with Join With a Code asked for; a class's link holds its code for the names.
    @MainActor @Test func theEnterCodeLinkAndAClassLinkDrain() {
        let store = AppStore()
        store.selectedTab = .home
        store.post(.join)
        _ = store.drainInbox()
        #if !os(tvOS)
        #expect(store.selectedTab == .record)
        #expect(store.paths[.record]?.count == 0)
        #expect(store.wantsJoin)
        store.post(.seat(classCode: "ABCD2345", room: "ABC123"))
        _ = store.drainInbox()
        #expect(JoinHold.held?.code == "ABCD2345" && JoinHold.held?.room == "ABC123")
        #expect(store.paths[.record]?.count == 1)
        store.post(.seat(classCode: "ABCD2345", room: nil))
        _ = store.drainInbox()
        #expect(JoinHold.held?.room == nil)
        #expect(store.paths[.record]?.count == 2)
        JoinHold.hold(nil)
        #endif
    }

    /// Decision 092: Search's address carries its filters, and a `browse` link opens the same page with the same ones.
    @Test func searchAndBrowseLinksCarryTheFilters() {
        let both = SearchFilters(genre: "comedy", network: "NBC Blue", decade: 1940, hasScript: true, sort: .name)
        #expect(parse("eardrama://search?q=fibber&genre=comedy&network=NBC+Blue&decade=1940&script=1&sort=name")
                == .search("fibber", filters: both))
        #expect(parse("https://eardrama.org/browse?genre=comedy&network=NBC%20Blue&decade=1940s&script=1&sort=az")
                == .search("", filters: both))
        #expect(parse("eardrama://browse") == .search(""))
        #expect(parse("eardrama://browse?decade=1943&sort=first") == .search("", filters: SearchFilters(decade: 1940, sort: .firstAired)))
        #expect(parse("eardrama://search?q=x&sort=nonsense&decade=old&script=yes") == .search("x"))

        let store = AppStore()
        store.selectedTab = .home
        store.post(.search("", filters: both))
        _ = store.drainInbox()
        #expect(store.selectedTab == .search)
        #expect(store.pendingSearch == "")
        #expect(store.pendingFilters == both)
        store.post(.tab("browse"))
        _ = store.drainInbox()
        #expect(store.selectedTab == .search)
    }

    /// A series page's genre opens Search at its root with the field empty and only that genre set.
    @Test func aGenreLinkOpensSearchWithTheGenre() {
        let store = AppStore()
        store.selectedTab = .search
        store.push(Route.series("x"))
        store.selectedTab = .home
        store.openSearch(genre: "mystery")
        #expect(store.selectedTab == .search)
        #expect(store.paths[.search]?.count == 0)
        #expect(store.pendingSearch == "")
        #expect(store.pendingFilters == SearchFilters(genre: "mystery"))
    }

    @Test func otherHostsUnknownPathsAndCallbacksOpenNothing() {
        for s in ["appname://episode/x", "https://example.com/episode/x", "https://eardrama.org/credits/",
                  "eardrama://oauth/callback?code=1", "eardrama://episode/", "https://eardrama.org/series/",
                  "https://eardrama.org/", "http://eardrama.org/series/x", "https://noteardrama.org/series/x"] {
            #expect(parse(s) == nil, "\(s)")
        }
    }

    @Test func drainingTheInboxOpensEachScreen() {
        let store = AppStore()
        store.selectedTab = .home
        store.post(.series("suspense"))
        store.post(.episode("sus|1943-05-25"))
        store.post(.person("p1"))
        _ = store.drainInbox()
        #expect(store.paths[.home]?.count == 3)

        store.post(.search("Agnes M"))
        _ = store.drainInbox()
        #expect(store.selectedTab == .search)
        #expect(store.pendingSearch == "Agnes M")
    }
}
