import SwiftUI

/// The top-level verbs (Decision 092; iOS-DESIGN §3.1): Home what is on and where to start, Search
/// finding by word and by facet (Browse's filters under the field), Record making an ear drama, Library.
/// Stations and Surprise are pushes from Home (`Route.stations`, `Route.surprise`), never sections. The
/// TV lists three: it records nothing (tvOS-DESIGN §2.1), so `.record` is never selected there. The
/// order is the sidebar's and the Mac's Command-1 to Command-4.
enum AppTab: String, CaseIterable, Identifiable, Hashable {
    case home, search, record, library
    var id: String { rawValue }
    var title: String {
        switch self {
        case .home: "Home"
        case .record: "Record"
        case .search: "Search"
        case .library: "Library"
        }
    }
    var symbol: String {
        switch self {
        case .home: "house"
        case .record: "mic"
        case .search: "magnifyingglass"
        case .library: "books.vertical"
        }
    }

    /// A door's or link's name for a section, the older names included: listen is Home, browse and
    /// series Search (Decision 092), plays Record (Decision 075), and radio, stations and surprise open
    /// Home and then push that screen (`push(forDoor:)`).
    init?(door raw: String) {
        var renamed = ["listen": "home", "browse": "search", "series": "search", "plays": "record",
                       "radio": "home", "stations": "home", "surprise": "home"]
        #if DEBUG
        // A test door only (the App Review recording: drags do not scroll on an open iPhone Duo).
        renamed["account"] = "library"
        #endif
        guard let tab = AppTab(rawValue: renamed[raw.lowercased()] ?? raw.lowercased()) else { return nil }
        self = tab
    }

    /// The screen a door pushes on its section once it is open: the sections that became pushes.
    static func push(forDoor raw: String) -> Route? {
        switch raw.lowercased() {
        case "radio", "stations": .stations
        case "surprise": .surprise
        #if DEBUG
        case "account": .account
        #endif
        default: nil
        }
    }
}

/// Every pushable screen. ONE destination registry resolves these on every
/// platform, so any surface can push any screen from any tab.
enum Route: Hashable {
    case series(String)
    case episode(String)
    /// A person's page (`withPerson`), pushed from Detail's credits or Search
    /// (iOS-DESIGN §4.13).
    case person(String)
    /// Library's account row (iOS-DESIGN §4.10). Never a deep link.
    case account
    /// Surprise pushed from Home's toolbar (iOS-DESIGN §4.11).
    case surprise
    /// Stations pushed from Home's On the air and the Listen door (iOS-DESIGN §3.1, Decision 075).
    case stations
    /// A finished ear drama's page (DEEP_LINKS.md `drama/{pid}`).
    case drama(String)
    /// An invite link's page (DEEP_LINKS.md): readable signed out. Never on a TV.
    case invitation(String)
    /// A read room (DEEP_LINKS.md `read/{CODE}`): a reader on iPhone, iPad and Mac; the shared screen on a TV.
    case readRoom(String)
    /// The room's shared screen: a projector window or the Apple TV (PLAYS-DESIGN §12.5).
    case readScreen(String)
    /// A screen with no room yet, showing its pairing code (PLAYS-DESIGN §12.10 item 9; DEEP_LINKS.md `read/pair`).
    case readPair
    /// The teacher's class page and its casting board (PLAYS-DESIGN §12.4).
    case classPage(String)
    case classCasting(String, String)
    /// A seat's parts at home and each take's state (PLAYS-DESIGN §12.11). DEEP_LINKS.md `parts`; not on a TV.
    case parts

    /// Episode ids carry the series key and a `|`; series keys never do.
    init(id: String) {
        self = id.contains("|") ? .episode(id) : .series(id)
    }
}

/// What a pushed page's loading task is keyed on: the page's own id and the catalog generation, so a
/// view reused for another show reloads instead of keeping the first show's state.
enum PageIdentity {
    static func taskID(_ id: String, load: Int) -> String { "\(id)#\(load)" }
}

/// Global app state, injected via @Environment(AppStore.self).
@Observable
final class AppStore {
    var selectedTab: AppTab = .home {
        didSet { if NavDiag.enabled, oldValue != selectedTab { NavDiag.mark("tab \(oldValue) -> \(selectedTab)") } }
    }
    /// Moves each time something asks Library to show its Voices section (Better Voices).
    var libraryVoicesRequest = 0
    /// One NavigationPath per tab.
    var paths: [AppTab: NavigationPath] = [:] {
        didSet {
            guard NavDiag.enabled else { return }
            for tab in Set(oldValue.keys).union(paths.keys) where oldValue[tab]?.count != paths[tab]?.count {
                NavDiag.mark("path \(tab) \(oldValue[tab]?.count ?? 0) -> \(paths[tab]?.count ?? 0) by \(NavDiag.stack())")
            }
        }
    }
    /// The full player is showing (iPhone sheet, TV full screen).
    var isPlayerPresented = false
    /// Why a Play did nothing (PlayRefusal), shown by the mini player until something plays.
    var playNotice: String?
    /// The sleep timer's choices are showing (a door can open them).
    var isSleepMenuPresented = false
    /// The script reader is open on this play (iPhone and iPad, a full-screen cover; the Mac opens a window).
    var reading: ReaderTarget?
    /// The Mac: a part to record, handed to its production's window, which holds the reader and the studio.
    var studioRequest: StudioRequest?
    /// A launch door's settings for the reader, taken once when the reader opens.
    var readerDoor: ReaderDoor?
    /// A launch door's play: its cast sheet opens (DEBUG doors only).
    var productionDoor: String?
    /// APP_START_PLAY: the play whose own page opens on Record (DEBUG doors only).
    var playDoor: String?

    /// APP_START_ALONG: the finished drama whose page presses Listen once it has loaded; the page clears it.
    var alongDoor: String?

    /// A text file from Open In, the share sheet, a drop or the Mac's File menu, for Add a Script (PLAYS-DESIGN §13).
    var incomingScript: OwnIncoming?
    /// The Mac's File > Open Script…: Add a Script opens its file panel.
    var wantsScriptFile = false
    /// Add a Script is asked for, and whether it is already in front.
    var wantsAddScript = false
    /// Record's Join With a Code sheet is up: its button, the Mac's Go menu, or a `read` link with no code.
    var wantsJoin = false
    var isAddingScript = false
    /// Casting by ear is in front: its own transport stands where the mini player would (iOS-DESIGN §4.22).
    var isCasting = false
    /// APP_START_OWN, APP_START_CAST: the own-script screen a door opens (DEBUG doors only; its scripts are scratch).
    var ownDoor: String?
    var castDoor: String?

    /// Player-level mute. A door launch sets it (APP_MUTE); the player reads
    /// it, so a harness run is silent unless it opts in.
    var isMuted = LaunchDiag.enabled

    /// The intent inbox: deep links and test doors are POSTED here and
    /// consumed by RootView once foregrounded.
    private(set) var inbox: [InboxRequest] = []

    /// False on the TV until its shell is on screen (tvOS-DESIGN §2.1a): a NavigationStack in the launch-focus host
    /// that got a path before its window drew the pushed page over Home and never removed Home.
    #if os(tvOS)
    var shellReady = false
    #else
    var shellReady = true
    #endif

    enum InboxRequest: Hashable, Sendable {
        case tab(String)
        case item(String)
        case play(String)
        /// An ear drama invite's token (PLAYS-DESIGN §11.7 rule 3).
        case invite(String)
        /// Deep links (DEEP_LINKS.md): a series key, an episode id, a person id.
        case series(String)
        case episode(String)
        case person(String)
        /// Search with its query and filters filled in (`browse` links too, Decision 092).
        case search(String, filters: SearchFilters = SearchFilters())
        /// A finished ear drama, by its production id.
        case drama(String)
        /// A read room by code; `screen` opens it as the shared screen.
        case readRoom(String, screen: Bool)
        /// `read/pair`: this device shows a pairing code a leader types under Add a Screen.
        case readPair
        /// "Your parts" (DEEP_LINKS.md `parts`): never on a TV.
        case parts
        /// `read` with no code: Record, with Join With a Code open. Never on a TV.
        case join
        /// A class's share link (`#class={CODE}`): the class's names, in the reading it came with or at Your Parts.
        case seat(classCode: String, room: String?)
        /// A text file handed to the app: Add a Script opens with it. Never on a TV.
        case script(URL)
        /// The show on the air now, tuned in (Siri's "play the radio"); the root does it.
        case onAir
        /// An ear drama made on this device, by its production id (a Spotlight tap). Never on a TV.
        case production(String)
    }

    /// Set by the inbox for the root, which tunes in; taken once.
    private(set) var wantsOnAir = false

    /// The ear drama a Spotlight tap opens: Record's page on iPhone and iPad, its window on the Mac; taken once.
    var openProduction: String?

    func takeOnAir() -> Bool {
        defer { wantsOnAir = false }
        return wantsOnAir
    }

    /// A deep link's search query, taken once by the Search screen.
    var pendingSearch: String?

    /// The filters a link or a series page asked Search to set, taken once by Search with `pendingSearch`.
    var pendingFilters: SearchFilters?

    /// Search's Ear dramas scope, asked for by Home's All; taken once by Search.
    var pendingBrowseDramas = false

    /// Search's Voices scope, asked for by Home's All; taken once by Search.
    var pendingBrowseVoices = false

    func openBrowseVoices() {
        paths[.search] = NavigationPath()
        pendingSearch = ""
        pendingBrowseVoices = true
        selectedTab = .search
    }

    func openBrowseDramas() {
        paths[.search] = NavigationPath()
        pendingSearch = ""
        pendingBrowseDramas = true
        selectedTab = .search
    }

    /// Opens Search at its root with the field empty and only this genre set (a series page's genre, Decision 092).
    func openSearch(genre: String) {
        paths[.search] = NavigationPath()
        pendingSearch = ""
        pendingFilters = SearchFilters(genre: genre)
        selectedTab = .search
    }

    func post(_ request: InboxRequest) { inbox.append(request) }

    /// Better Voices: Library, at its Voices section (the reader and the player step aside).
    func openLibraryVoices() {
        reading = nil
        isPlayerPresented = false
        paths[.library] = NavigationPath()
        selectedTab = .library
        libraryVoicesRequest += 1
    }

    func path(for tab: AppTab) -> Binding<NavigationPath> {
        Binding(get: { self.paths[tab] ?? NavigationPath() }, set: {
            if NavDiag.enabled { NavDiag.mark("binding set \(tab) \(self.paths[tab]?.count ?? 0) -> \($0.count)") }
            self.paths[tab] = $0
        })
    }

    func push(_ route: some Hashable) {
        var path = paths[selectedTab] ?? NavigationPath()
        path.append(route)
        paths[selectedTab] = path
    }

    /// The page on top gives way to another, so Back passes over it.
    func replaceTop(with route: some Hashable) {
        var path = paths[selectedTab] ?? NavigationPath()
        if !path.isEmpty { path.removeLast() }
        path.append(route)
        paths[selectedTab] = path
    }

    /// The Mac's Back (⌘[): pops the active section's stack; nothing at its root.
    var canGoBack: Bool { !(paths[selectedTab]?.isEmpty ?? true) }

    func goBack() {
        guard canGoBack else { return }
        paths[selectedTab]?.removeLast()
    }

    /// The Mac's Search (⌘F): opens Search and asks its field for focus; the
    /// Search screen clears the request once it has taken focus.
    var wantsSearchFocus = false

    func openSearch() {
        selectedTab = .search
        wantsSearchFocus = true
    }

    /// Leaving a tab from the TV sidebar resets the stack it leaves behind
    /// (tvOS rule: stale push-state must not greet the next visit).
    func selectResettingPrevious(_ tab: AppTab) {
        if tab != selectedTab { paths[selectedTab] = NavigationPath() }
        selectedTab = tab
    }

    /// Called by the root view only. Returns the episode ids to play.
    func drainInbox() -> [String] {
        let pending = inbox
        inbox.removeAll()
        var toPlay: [String] = []
        // A batch that carries a Play (the autoplay door posts an item and its Play together) keeps the player the
        // Play opened; stepping aside for the item request dismissed it about ten seconds after it drew on the TV.
        let playsInBatch = pending.contains { if case .play = $0 { return true } else { return false } }
        for request in pending {
            if case .play = request {} else {
                if !playsInBatch { isPlayerPresented = false }
                reading = nil
            }
            switch request {
            case .tab(let raw):
                if let found = AppTab(door: raw) {
                    #if os(tvOS)
                    let tab: AppTab = found == .record ? .home : found
                    #else
                    let tab = found
                    #endif
                    selectedTab = tab
                    paths[tab] = NavigationPath()
                    if let route = AppTab.push(forDoor: raw) { push(route) }
                }
            case .item(let id):
                push(Route(id: id))
            case .play(let id):
                toPlay.append(id)
            case .invite(let token):
                #if !os(tvOS)
                // The Invitation is its own page on Home, readable signed out; the token rides the route.
                selectedTab = .home
                var path = NavigationPath()
                path.append(Route.invitation(token))
                paths[.home] = path
                #endif
            case .drama(let pid):
                push(Route.drama(pid))
            case .readRoom(let code, let screen):
                push(screen ? Route.readScreen(code) : Route.readRoom(code))
            case .readPair:
                push(Route.readPair)
            case .parts:
                #if !os(tvOS)
                push(Route.parts)
                #endif
            case .join:
                #if !os(tvOS)
                selectedTab = .record
                paths[.record] = NavigationPath()
                wantsJoin = true
                #endif
            case .seat(let classCode, let room):
                #if os(tvOS)
                if let room { push(Route.readRoom(room)) }
                #else
                JoinHold.hold(classCode, room: room)
                push(room.map { Route.readRoom($0) } ?? Route.parts)
                #endif
            case .script(let url):
                #if !os(tvOS)
                incomingScript = OwnIncoming(url)
                wantsAddScript = true
                #endif
            case .onAir:
                wantsOnAir = true
            case .production(let id):
                #if !os(tvOS)
                openProduction = id
                #endif
            case .series(let key):
                push(Route.series(key))
            case .episode(let id):
                push(Route.episode(id))
            case .person(let id):
                push(Route.person(id))
            case .search(let q, let filters):
                selectedTab = .search
                paths[.search] = NavigationPath()
                pendingSearch = q
                pendingFilters = filters
            }
        }
        return toPlay
    }

    @ObservationIgnored private var doorsOpened = false

    /// Posts the launch doors once per process. Returns false when they were
    /// already opened.
    func openDoorsOnce(_ doors: LaunchDoors) -> Bool {
        guard !doorsOpened else { return false }
        doorsOpened = true
        if doors.mute { isMuted = true }
        if let tab = doors.startTab { post(.tab(tab)) }
        if let item = doors.startItem {
            if !doors.miniPlayer { post(.item(item)) }
            if doors.autoplay { post(.play(item)) }
        }
        if doors.autoplay && !doors.miniPlayer { isPlayerPresented = true }
        if doors.sleepMenu { isSleepMenuPresented = true }
        playDoor = doors.play
        ownDoor = doors.own
        castDoor = doors.cast
        productionDoor = doors.production
        if let room = doors.readRoom, let code = ReadCore.normalizeCode(room) {
            post(.readRoom(code, screen: doors.readScreen))
        }
        if let along = doors.along {
            let pid = along.hasPrefix("rehearsal") ? "door-along:" + (along.split(separator: ":", maxSplits: 1).dropFirst().first.map(String.init) ?? "auto") : along
            alongDoor = pid
            post(.drama(pid))
        }
        if let script = doors.reader {
            readerDoor = doors.readerDoor
            reading = ReaderTarget(scriptID: script, line: doors.readerDoor.line)
        }
        return true
    }

    /// APP_DOOR_SECONDS elapsed: end the door's activity on the app's own clock.
    func endDoor() {
        paths = [:]
        isPlayerPresented = false
        isSleepMenuPresented = false
        reading = nil
    }
}

/// A play the reader is open on, and the line to open at when asked.
nonisolated struct ReaderTarget: Identifiable, Hashable, Sendable {
    let scriptID: String
    var line: String?
    /// The studio attached (PLAYS-DESIGN §2.9): the reader opens on the production's own script with the part.
    var studio: StudioTarget?
    var id: String { scriptID + (studio.map { "|" + $0.production + "|" + $0.part } ?? "") }
}

/// A production and one of its parts: the studio's one seam (`open(scriptID, at:, studio:)`).
nonisolated struct StudioTarget: Codable, Hashable, Sendable {
    let production: String
    /// The part's raw id ("role:MOLLY").
    let part: String
    /// A finished drama's read-along (PLAYS-DESIGN 2.11 rule 11): `production` is the finished production's id and this
    /// the script it follows; nothing local backs it.
    var dramaScriptID: String? = nil
    var partID: PartID { PartID(rawValue: part) }
    /// A read-along (PLAYS-DESIGN §2.11): the production's script followed by its listen-through; no part, no recording.
    static func along(_ production: String) -> StudioTarget { StudioTarget(production: production, part: "") }
    static func drama(_ production: String, scriptID: String) -> StudioTarget {
        StudioTarget(production: production, part: "", dramaScriptID: scriptID)
    }
    var isDrama: Bool { dramaScriptID != nil }
    var isAlong: Bool { part.isEmpty }
}

nonisolated struct StudioRequest: Equatable, Sendable {
    let target: StudioTarget
    var line: String?
}

/// What a launch door sets in the reader (DEBUG only; `LaunchDoors`).
nonisolated struct ReaderDoor: Equatable, Sendable {
    var line: String?
    var part: String?
    var hide = false
    var sheet: String?
    var page: Int?
    var prefs: String?
    var hear = false
    /// APP_READER_STUDIO=1: with APP_READER_PART, press the reader's Record (the studio opens).
    var studio = false
    /// APP_READER_RESET_MARKS=1: the play's marks on this device are erased before the reader opens.
    var resetMarks = false
    /// APP_READER_INK=1: Ink mode is on when the reader opens (iPad); APP_READER_INK_FINGER=1 also lets a finger draw,
    /// since a Pencil cannot be driven by a test.
    var ink = false
    var inkFinger = false
    /// APP_READER_INK_DEMO=1: three synthetic strokes are stored on the lines from the first one shown (a device whose
    /// UI automation is not enabled cannot draw them); they are the same stored ink a Pencil makes.
    var inkDemo = false
}

/// A text file read once, at the door: its title from its name, its words, or why it was refused. The bytes are
/// counted before anything reads them, and a copy the system made for this app is removed.
nonisolated struct OwnIncoming: Equatable, Sendable, Identifiable {
    let id = UUID()
    private let found: Result<File, OwnFile.Refusal>

    struct File: Equatable, Sendable {
        let title: String
        let text: String
    }

    init(_ url: URL) {
        do {
            let file = try OwnFile.read(url)
            found = .success(File(title: file.title, text: file.text))
        } catch {
            found = .failure(error as? OwnFile.Refusal ?? .not_text)
        }
        if url.deletingLastPathComponent().lastPathComponent == "Inbox" { try? FileManager.default.removeItem(at: url) }
    }

    func read() -> Result<File, OwnFile.Refusal> { found }
}
