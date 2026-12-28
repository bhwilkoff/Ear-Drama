package com.example.appname.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bookmarks
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.adaptive.currentWindowAdaptiveInfo
import androidx.compose.material3.adaptive.navigationsuite.NavigationSuiteScaffold
import androidx.compose.material3.adaptive.navigationsuite.NavigationSuiteScaffoldDefaults
import androidx.compose.material3.adaptive.navigationsuite.NavigationSuiteType
import kotlinx.coroutines.launch
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.SnapshotStateList
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.navigation3.runtime.NavBackStack
import androidx.navigation3.runtime.NavKey
import androidx.navigation3.runtime.entryProvider
import androidx.navigation3.runtime.rememberNavBackStack
import androidx.navigation3.ui.NavDisplay
import com.example.appname.app.AppContainer
import com.example.appname.data.SearchFilters
import com.example.appname.navigation.InboxRequest
import com.example.appname.navigation.LocalPlayerMuted
import com.example.appname.navigation.Route
import com.example.appname.navigation.Tab
import com.example.appname.navigation.navigateTo
import com.example.appname.plays.PartID
import com.example.appname.ui.screens.EpisodeScreen
import com.example.appname.ui.screens.CastingBoardScreen
import com.example.appname.ui.screens.ClassPageScreen
import com.example.appname.ui.screens.DramaScreen
import com.example.appname.ui.screens.ReadPairScreen
import com.example.appname.ui.screens.ReadRoomScreen
import com.example.appname.ui.screens.ReadScreenScreen
import com.example.appname.ui.screens.InvitationScreen
import com.example.appname.ui.screens.LibraryScreen
import com.example.appname.ui.screens.ListenScreen
import com.example.appname.ui.screens.MiniPlayer
import com.example.appname.ui.screens.PersonScreen
import com.example.appname.ui.screens.ProductionScreen
import com.example.appname.ui.screens.RadioScreen
import com.example.appname.ui.screens.ReaderScreen
import com.example.appname.ui.screens.RecordScreen
import com.example.appname.ui.screens.ScriptScreen
import com.example.appname.ui.screens.PlayerSheet
import com.example.appname.ui.screens.SearchScreen
import com.example.appname.ui.screens.SeriesScreen
import com.example.appname.ui.screens.SurpriseScreen
import com.example.appname.ui.screens.TranscriptScreen

private val PARTS_ADDRESS = com.example.appname.plays.JoinCore.address(com.example.appname.plays.JoinCore.SITE, "parts")
private val READ_ADDRESS = com.example.appname.plays.JoinCore.address(com.example.appname.plays.JoinCore.SITE, "read")

private fun Tab.icon(): ImageVector = when (this) {
    Tab.Home -> Icons.Filled.Home
    Tab.Record -> Icons.Filled.Mic
    Tab.Search -> Icons.Filled.Search
    Tab.Library -> Icons.Filled.Bookmarks
}

/**
 * Root: the size-class-adaptive tab surface (bar, rail, or drawer) over one
 * Navigation 3 back stack per tab, so system back and predictive back pop
 * within a tab and a tab tap returns to its root. The mini player sits above
 * the tabs whenever an episode is loaded.
 */
@Composable
fun AppRoot(
    container: AppContainer,
    inbox: SnapshotStateList<InboxRequest> = remember { mutableStateListOf() },
    muted: Boolean = false,
    forceOffline: Boolean = false,
) {
    var selected by rememberSaveable { mutableStateOf(Tab.Home) }
    var voicesRequest by remember { mutableStateOf(0) }
    var playerOpen by rememberSaveable { mutableStateOf(false) }
    var incomingSearch by remember { mutableStateOf<InboxRequest.Search?>(null) }
    var joinAsked by rememberSaveable { mutableStateOf(false) }
    var browseDramas by remember { mutableStateOf(false) }
    var browseVoices by remember { mutableStateOf(false) }
    var studioDoor by remember { mutableStateOf<InboxRequest.Read?>(null) }
    var autoplayDoor by remember { mutableStateOf<String?>(null) }
    var roomSheet by rememberSaveable { mutableStateOf(false) }
    var roomCode by rememberSaveable { mutableStateOf("") }
    val haptics = rememberHaptics()
    val network by rememberOnline()
    val online = network && !forceOffline
    val stacks: Map<Tab, NavBackStack<NavKey>> = Tab.entries.associateWith { tab ->
        rememberNavBackStack(tab.root)
    }
    val stack = stacks.getValue(selected)

    LaunchedEffect(muted) { container.playback.muted = muted }
    val nowPlaying by container.playback.state.collectAsState()
    NotificationAsk(nowPlaying.isPlaying, container.isTelevision)
    // A killed app that comes back with the sheet open and nothing loaded does not show an empty sheet (F27).
    LaunchedEffect(nowPlaying.episode == null) { if (nowPlaying.episode == null) playerOpen = false }
    BackHandler(enabled = selected != Tab.Home && stack.size == 1) { selected = Tab.Home }
    // Before any screen's focus claim runs: a key pressed from here on belongs to the new screen.
    val top = stack.lastOrNull()
    LaunchedEffect(selected, top) { TvFocusClock.screenOpened() }
    // A screen that left every back stack is forgotten, so opening it afresh starts at its default (§9.2c).
    val stacked = stacks.values.sumOf { it.size }
    LaunchedEffect(stacked) { TvFocusMemory.keepOnly(stacks.values.flatMap { s -> s.map { it.toString() } }.toSet()) }

    LaunchedEffect(studioDoor) {
        val door = studioDoor ?: return@LaunchedEffect
        val part = door.studioPart ?: return@LaunchedEffect
        val resolved = runCatching {
            container.plays.script(door.id)?.let { script ->
                com.example.appname.plays.StudioOpen.resolve(container.plays, script, PartID(part))
            }
        }.getOrNull()
        // This branch only: the Sound part's own page, for its frames.
        if (part == com.example.appname.plays.PartID.SOUND.raw && resolved != null) stacks.getValue(Tab.Record).navigateTo(Route.Sound(resolved))
        else stacks.getValue(Tab.Record).navigateTo(Route.Reader(door.id, door.line, resolved, resolved?.let { part }))
        studioDoor = null
    }

    // DEBUG `appname_autoplay`: the episode the item door opened starts and Now Playing opens (frames of the player).
    LaunchedEffect(autoplayDoor) {
        val id = autoplayDoor ?: return@LaunchedEffect
        container.catalog.awaitDb()?.episodeDetail(id)?.let { container.playback.play(it.episode) }
        playerOpen = true
        autoplayDoor = null
    }

    // The ONE place the inbox is drained: deep links and test doors alike.
    LaunchedEffect(inbox.size) {
        while (inbox.isNotEmpty()) {
            // Resolved while it is still first in the inbox: taking it out first changes inbox.size, which restarts this
            // effect and cancels the resolve's database read, so Resume and Play a Show were dropped (Pixel 8a, 2026-12-20).
            val request = com.example.appname.navigation.ListenEntry.resolve(inbox.first(), container.user) { container.catalog.awaitDb() }
            inbox.removeAt(0)
            // A link is seen, so the player and the room sheet that cover the pages give way first.
            if (request !is InboxRequest.EndDoor) {
                playerOpen = false
                roomSheet = false
            }
            when (request) {
                is InboxRequest.Tab -> when {
                    // Stations and Surprise are Home's pushes, never tabs (ANDROID-DESIGN §3.1).
                    Tab.pushedFromHome(request.tab) != null -> {
                        selected = Tab.Home
                        stacks.getValue(Tab.Home).navigateTo(Tab.pushedFromHome(request.tab)!!)
                    }
                    // A TV records nothing: its Record door opens nothing.
                    else -> Tab.named(request.tab)?.takeUnless { it == Tab.Record && container.isTelevision }?.let { selected = it }
                }
                is InboxRequest.Item -> {
                    selected = Tab.Home
                    stacks.getValue(Tab.Home).navigateTo(if ('|' in request.id) Route.Episode(request.id) else Route.Series(request.id))
                    if (request.autoplay) autoplayDoor = request.id
                }
                is InboxRequest.ReadRoom -> {
                    val screen = request.screen || container.isTelevision
                    if (!screen) request.classCode?.let { com.example.appname.plays.JoinHold.hold(it, request.code) }
                    stacks.getValue(selected).navigateTo(Route.ReadRoom(request.code, screen, request.seat))
                }
                is InboxRequest.ReadPair -> stacks.getValue(selected).navigateTo(Route.ReadPair)
                // A TV holds no seat and records nothing: it says where to open the link, never nothing.
                is InboxRequest.Parts -> stacks.getValue(selected).navigateTo(if (container.isTelevision) Route.PhoneOnly(PARTS_ADDRESS) else Route.Parts)
                is InboxRequest.ClassParts -> if (container.isTelevision) {
                    stacks.getValue(selected).navigateTo(Route.PhoneOnly(PARTS_ADDRESS))
                } else {
                    com.example.appname.plays.JoinHold.hold(request.code)
                    stacks.getValue(selected).navigateTo(Route.Parts)
                }
                is InboxRequest.Join -> if (container.isTelevision) {
                    stacks.getValue(selected).navigateTo(Route.PhoneOnly(READ_ADDRESS))
                } else {
                    val record = stacks.getValue(InboxRequest.Join.tab)
                    while (record.size > 1) record.removeAt(record.lastIndex)
                    selected = InboxRequest.Join.tab
                    joinAsked = true
                }
                is InboxRequest.Series -> {
                    selected = Tab.Home
                    stacks.getValue(Tab.Home).navigateTo(Route.Series(request.key))
                }
                is InboxRequest.Person -> {
                    selected = Tab.Home
                    stacks.getValue(Tab.Home).navigateTo(Route.Person(request.id))
                }
                is InboxRequest.Search -> {
                    selected = Tab.Search
                    incomingSearch = request
                }
                is InboxRequest.Room -> {
                    roomCode = request.code
                    roomSheet = true
                }
                is InboxRequest.Invite -> {
                    // A TV plays back only (PLAYS-DESIGN §11.7): it holds nothing, and says so.
                    if (!container.isTelevision) {
                        container.sharing.hold(request.token)
                        stacks.getValue(selected).navigateTo(Route.Invitation)
                    } else {
                        stacks.getValue(selected).navigateTo(Route.PhoneOnly())
                    }
                }
                // A TV lists no ear dramas yet (PARITY): it says where to open the link, never nothing.
                is InboxRequest.Drama -> stacks.getValue(selected).navigateTo(if (container.isTelevision) Route.PhoneOnly() else Route.Drama(request.pid))
                is InboxRequest.Along -> {
                    com.example.appname.navigation.AlongDoor.autoplay = request.pid
                    stacks.getValue(selected).navigateTo(Route.Drama(request.pid))
                }
                is InboxRequest.ReadAlong -> if (container.isTelevision) {
                    stacks.getValue(selected).navigateTo(Route.PhoneOnly())
                } else {
                    container.plays.store.production(request.pid)?.let { stacks.getValue(Tab.Record).navigateTo(Route.Reader(it.scriptID, null, request.pid, null, along = true)) }
                    selected = Tab.Record
                }
                is InboxRequest.Read -> if (container.isTelevision) {
                    stacks.getValue(selected).navigateTo(Route.PhoneOnly())
                } else {
                    // The studio door presses the reader's Record for the part (PLAYS-DESIGN §2.9 rule 1), off this loop:
                    // a suspension here would be cancelled by the next inbox change.
                    if (request.studioPart != null) {
                        studioDoor = request
                    } else {
                        stacks.getValue(Tab.Record).navigateTo(Route.Reader(request.id, request.line))
                    }
                    selected = Tab.Record
                }
                is InboxRequest.AddScript -> if (container.isTelevision) {
                    stacks.getValue(selected).navigateTo(Route.PhoneOnly())
                } else {
                    container.ownIncoming.value = request.incoming
                    selected = Tab.Record
                    stacks.getValue(Tab.Record).navigateTo(Route.AddScript)
                }
                InboxRequest.Resume, is InboxRequest.PlayShow -> Unit
                InboxRequest.OpenPlayer -> if (container.playback.state.value.episode != null) playerOpen = true
                InboxRequest.EndDoor -> {
                    container.playback.stop()
                    playerOpen = false
                }
            }
        }
    }

    val openEpisode: (String) -> Unit = { id -> stack.navigateTo(Route.Episode(id)) }
    val openSeries: (String) -> Unit = { key -> stack.navigateTo(Route.Series(key)) }
    // A series page's genre link: Search at its root, with that genre set.
    val openGenre: (String) -> Unit = { genre ->
        val search = stacks.getValue(Tab.Search)
        while (search.size > 1) search.removeAt(search.lastIndex)
        incomingSearch = InboxRequest.Search("", SearchFilters(genre = genre))
        selected = Tab.Search
    }
    val openPerson: (String) -> Unit = { id -> stack.navigateTo(Route.Person(id)) }
    val openTranscript: (String) -> Unit = { id -> stack.navigateTo(Route.Transcript(id)) }
    val roomExit = remember { com.example.appname.ui.screens.RoomExit() }
    val back: () -> Unit = {
        if (stack.lastOrNull().let { it is Route.ReadRoom || it is Route.ReadPair }) roomExit.leave()
        if (stack.size > 1) stack.removeAt(stack.lastIndex)
    }
    val openScript: (String) -> Unit = { id -> stack.navigateTo(Route.Script(id)) }
    val openDrama: (String) -> Unit = { id -> stack.navigateTo(Route.Drama(id)) }
    val openProduction: (String) -> Unit = { id -> stack.navigateTo(Route.Production(id)) }
    val openReader: (String) -> Unit = { id -> stack.navigateTo(Route.Reader(id)) }
    // A scene or a found line opens the reader at that line (B31 §3.3, §3.4).
    val openReaderAt: (String, String?) -> Unit = { id, line -> stack.navigateTo(Route.Reader(id, line)) }
    val openCollection: (String) -> Unit = { id -> stack.navigateTo(Route.PlayCollection(id)) }
    val openStudio: com.example.appname.ui.screens.OpenStudio = { id, line, production, part ->
        stack.navigateTo(Route.Reader(id, line, production, part))
    }
    val accountAsk by container.plays.accountAsk.collectAsState()
    val uriHandler = androidx.compose.ui.platform.LocalUriHandler.current
    // Reading is full screen (§4.17): the tab bar, the mini player and the offline line step aside.
    val last = stack.lastOrNull()
    val reading = last is Route.Reader || last is Route.Sound || last is Route.ReadRoom || last is Route.ReadPair ||
        last is Route.AddScript || last is Route.OwnParts || last is Route.Ear
    // A page that has done its work gives way to the next one: depth stays the same (§1.4).
    val swap: (Route) -> Unit = { to ->
        if (stack.size > 1) stack.removeAt(stack.lastIndex)
        stack.navigateTo(to)
    }
    val openOwn: (com.example.appname.plays.OwnRow) -> Unit = { row ->
        stack.navigateTo(if (row.done) Route.Script(row.id) else row.episode?.let { Route.Ear(it) } ?: Route.OwnParts(row.id))
    }

    val undoHost = androidx.compose.runtime.remember { androidx.compose.material3.SnackbarHostState() }
    val undoScope = androidx.compose.runtime.rememberCoroutineScope()
    val undoBar = androidx.compose.runtime.remember { UndoBar(undoHost, undoScope) }
    CompositionLocalProvider(
        LocalPlayerMuted provides muted,
        LocalAppContainer provides container,
        LocalUndoBar provides undoBar,
        com.example.appname.ui.screens.LocalOpenProduction provides (if (container.isTelevision) null else openProduction),
        LocalOnline provides online,
        com.example.appname.ui.screens.LocalReadNav provides com.example.appname.ui.screens.ReadNav(
            openClass = { id -> stack.navigateTo(Route.ClassPage(id)) },
            openRoom = { code -> stack.navigateTo(Route.ReadRoom(code)) },
            showReading = { stack.navigateTo(Route.ReadPair) },
            openParts = { stack.navigateTo(Route.Parts) },
            openCasting = { c, p -> stack.add(Route.ClassCasting(c, p)) },
            // A pasted link to another page of the site: the app's own route when it has one, else the browser.
            openLink = { href ->
                val url = com.example.appname.plays.JoinCore.ORIGIN + href
                com.example.appname.navigation.DeepLink.parse(url)?.let { inbox.add(it) } ?: runCatching { uriHandler.openUri(url) }
            },
            openVoiceSettings = { voicesRequest += 1; selected = Tab.Library },
            exit = roomExit,
        ),
    ) {
        HapticEvents()
        // The Better voices step (§4.6b): at launch once, and once more at the first reader, cast or recorder.
        VoicesStepHost(firstUse = last is Route.Reader || last is Route.Production)
        // §9.2a: on a TV the whole app sits inside the safe area; the background still fills the screen.
        val safeArea = if (container.isTelevision) {
            Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)
                .padding(horizontal = TvSafeHorizontal, vertical = TvSafeVertical)
        } else Modifier
        val suite = if (reading) NavigationSuiteType.None else NavigationSuiteScaffoldDefaults.calculateFromAdaptiveInfo(currentWindowAdaptiveInfo())
        val tabs = Tab.entries.filter { !(container.isTelevision && it == Tab.Record) }
        // At large text the widest label no longer fits its tab as a whole word: the bar shows its icons alone, each named for TalkBack.
        val measurer = androidx.compose.ui.text.rememberTextMeasurer()
        val labelStyle = MaterialTheme.typography.labelMedium
        val density = androidx.compose.ui.platform.LocalDensity.current
        val widthPx = androidx.compose.ui.platform.LocalWindowInfo.current.containerSize.width
        val labelsShown = suite != NavigationSuiteType.NavigationBar ||
            com.example.appname.ui.TabLabels.fit(tabs.maxOf { measurer.measure(it.label, labelStyle).size.width }, widthPx.toFloat(), tabs.size, density.density)
        NavigationSuiteScaffold(
            modifier = safeArea,
            layoutType = suite,
            navigationSuiteItems = {
                tabs.forEach { tab ->
                    item(
                        selected = tab == selected,
                        onClick = {
                            if (tab == selected) {
                                val s = stacks.getValue(tab)
                                while (s.size > 1) s.removeAt(s.lastIndex)
                            } else {
                                haptics(Haptic.Selection)
                            }
                            selected = tab
                        },
                        icon = { Icon(tab.icon(), contentDescription = if (labelsShown) null else tab.label) },
                        label = if (labelsShown) ({ Text(tab.label) }) else null,
                    )
                }
                // A TV's D-pad reaches speed and sleep only through the player, so it gets a door beside the tabs.
                if (container.isTelevision && nowPlaying.episode != null) {
                    item(
                        selected = false,
                        onClick = { playerOpen = true },
                        icon = { Icon(Icons.Filled.PlayArrow, contentDescription = null) },
                        label = { Text("Now Playing") },
                    )
                }
            },
        ) {
            Column(Modifier.fillMaxSize()) {
                Box(Modifier.weight(1f)) {
                    NavDisplay(
                        backStack = stack,
                        onBack = back,
                        entryProvider = entryProvider {
                            entry<Route.Listen> {
                                ListenScreen(
                                    onOpenEpisode = openEpisode, onOpenSeries = openSeries,
                                    onSurprise = { stack.navigateTo(Route.Surprise) },
                                    onBrowse = { haptics(Haptic.Selection); selected = Tab.Search },
                                    onOpenDrama = openDrama,
                                    onDramas = { haptics(Haptic.Selection); browseDramas = true; selected = Tab.Search },
                                    onOpenPerson = openPerson,
                                    onVoices = { haptics(Haptic.Selection); browseVoices = true; selected = Tab.Search },
                                    onOpenStations = { stack.navigateTo(Route.Radio) },
                                    onOpenScript = openScript,
                                    onOpenProduction = openProduction,
                                    onRead = openReader,
                                    onOpenStudio = openStudio,
                                    onHistory = { stack.navigateTo(Route.LibraryList(com.example.appname.ui.screens.LIST_HISTORY)) },
                                )
                            }
                            entry<Route.Surprise> {
                                SurpriseScreen(
                                    onBack = back,
                                    onOpenEpisode = openEpisode,
                                    onOpenScript = openScript,
                                    onOpenProduction = openProduction,
                                )
                            }
                            entry<Route.Radio> { RadioScreen(onOpenEpisode = openEpisode, onBack = back) }
                            entry<Route.Record> {
                                RecordScreen(
                                    onOpenScript = openScript, onOpenProduction = openProduction, onOpenDrama = openDrama,
                                    onDramas = { haptics(Haptic.Selection); browseDramas = true; selected = Tab.Search },
                                    onRead = openReader,
                                    onOpenStudio = openStudio,
                                    onAddScript = { stack.navigateTo(Route.AddScript) },
                                    onOpenOwn = openOwn,
                                    onReadAt = openReaderAt,
                                    onOpenCollection = openCollection,
                                    onOpenScenes = { stack.navigateTo(Route.PlayScenes(it)) },
                                    askJoin = joinAsked,
                                    onJoinAsked = { joinAsked = false },
                                    onAllYours = { stack.navigateTo(Route.Yours) },
                                )
                            }
                            entry<Route.Yours> {
                                com.example.appname.ui.screens.YoursScreen(onBack = back, onOpenProduction = openProduction)
                            }
                            entry<Route.PlayCollection> { route ->
                                com.example.appname.ui.screens.PlayCollectionScreen(
                                    route.id, onBack = back, onOpenScript = openScript,
                                    onRead = if (container.isTelevision) null else openReader,
                                )
                            }
                            entry<Route.PlayScenes> { route -> com.example.appname.ui.screens.PlayScenesScreen(route.voices, onBack = back, onReadAt = openReaderAt) }
                            entry<Route.Search> {
                                SearchScreen(
                                    onOpenSeries = openSeries,
                                    onOpenEpisode = openEpisode,
                                    onOpenScript = openScript,
                                    onOpenPerson = openPerson,
                                    incoming = incomingSearch,
                                    onIncomingTaken = { incomingSearch = null },
                                    onAddScript = { stack.navigateTo(Route.AddScript) },
                                    onOpenOwn = openOwn,
                                    onReadAt = openReaderAt,
                                    onOpenDrama = openDrama,
                                    dramasRequest = browseDramas, onDramasRequestHandled = { browseDramas = false },
                                    voicesRequest = browseVoices, onVoicesRequestHandled = { browseVoices = false },
                                )
                            }
                            entry<Route.Library> {
                                LibraryScreen(
                                    onOpenEpisode = openEpisode,
                                    onOpenSeries = openSeries,
                                    onOpenProduction = openProduction,
                                    onListenTogether = { roomSheet = true },
                                    onOpenDownloads = { stack.navigateTo(Route.Downloads) },
                                    voicesRequest = voicesRequest,
                                    onBrowse = { haptics(Haptic.Selection); selected = Tab.Search },
                                    onRecord = { haptics(Haptic.Selection); selected = Tab.Record },
                                    onOpenList = { stack.navigateTo(Route.LibraryList(it)) },
                                    onOpenPlay = { stack.navigateTo(Route.PlayProductions(it)) },
                                    onOpenClass = { stack.navigateTo(Route.ClassPage(it)) },
                                )
                            }
                            entry<Route.LibraryList> { route ->
                                com.example.appname.ui.screens.LibraryListScreen(route.kind, onBack = back, onOpenEpisode = openEpisode)
                            }
                            entry<Route.PlayProductions> { route ->
                                com.example.appname.ui.screens.PlayProductionsScreen(route.scriptId, onBack = back, onOpenProduction = openProduction)
                            }
                            entry<Route.Downloads> {
                                DownloadsScreen(
                                    onBack = back,
                                    onOpenEpisode = openEpisode,
                                    onFind = { haptics(Haptic.Selection); selected = Tab.Search },
                                )
                            }
                            entry<Route.Series> { route ->
                                SeriesScreen(route.key, onBack = back, onOpenEpisode = openEpisode, onOpenGenre = openGenre)
                            }
                            entry<Route.Episode> { route ->
                                EpisodeScreen(
                                    route.id,
                                    onBack = back,
                                    onOpenSeries = openSeries,
                                    onOpenTranscript = openTranscript,
                                    onOpenProduction = openProduction,
                                    onOpenPerson = openPerson,
                                    onCastByEar = { stack.navigateTo(Route.Ear(it)) },
                                    onOpenEpisode = openEpisode,
                                )
                            }
                            entry<Route.AddScript> {
                                com.example.appname.ui.screens.OwnAddScreen(onClose = back, onNext = { swap(Route.OwnParts(it)) })
                            }
                            entry<Route.OwnParts> { route ->
                                com.example.appname.ui.screens.OwnPartsScreen(route.id, onBack = back, onDone = { swap(Route.Script(it)) })
                            }
                            entry<Route.Ear> { route ->
                                com.example.appname.ui.screens.EarScreen(route.episode, onBack = back, onOpenScript = { swap(Route.Script(it)) })
                            }
                            entry<Route.Person> { route ->
                                PersonScreen(route.id, onBack = back, onOpenEpisode = openEpisode, onOpenSeries = openSeries)
                            }
                            entry<Route.Invitation> {
                                InvitationScreen(onBack = back, onOpenProduction = { id ->
                                    // Joining replaces the invitation with the cast sheet: depth stays two.
                                    if (stack.lastOrNull() == Route.Invitation) stack.removeAt(stack.lastIndex)
                                    stack.add(Route.Production(id))
                                })
                            }
                            entry<Route.Drama> { route ->
                                DramaScreen(route.id, onBack = back, onReadAlong = { play, _ -> stack.add(Route.Reader(play.scriptId, null, null, null, along = true, drama = play.id)) })
                            }
                            entry<Route.ReadRoom> { route ->
                if (route.screen) ReadScreenScreen(route.code, onBack = back)
                else ReadRoomScreen(route.code, onBack = back, onOpenScreen = { stack.add(Route.ReadRoom(it, screen = true)) }, seatDoor = route.seat)
            }
            entry<Route.ReadPair> { ReadPairScreen(onBack = back) }
            entry<Route.ClassPage> { route ->
                ClassPageScreen(route.id, onBack = back, onCasting = { c, p -> stack.add(Route.ClassCasting(c, p)) }, onOpenRoom = { stack.add(Route.ReadRoom(it)) }, onNewProduction = { stack.add(Route.ClassPick(route.id)) })
            }
            entry<Route.ClassPick> { route ->
                com.example.appname.ui.screens.ClassPickScreen(route.classId, onBack = back, onMade = { pid ->
                    if (stack.size > 1) stack.removeAt(stack.lastIndex)
                    stack.add(Route.ClassCasting(route.classId, pid))
                })
            }
            entry<Route.ClassCasting> { route -> CastingBoardScreen(route.classId, route.productionId, onBack = back) }
            entry<Route.Parts> { com.example.appname.ui.screens.PartsScreen(onBack = back, onRecord = openStudio) }
            entry<Route.PhoneOnly> { route -> com.example.appname.ui.screens.PhoneOnlyScreen(route.address, onBack = back) }
            entry<Route.Transcript> { route -> TranscriptScreen(route.id, onBack = back) }
                            entry<Route.Script> { route ->
                                ScriptScreen(route.id, onBack = back, onRead = openReader, onOpenScript = openScript, onReadAt = openReaderAt, onCollection = openCollection, onOpenEpisode = openEpisode, onEditOwn = { stack.navigateTo(Route.OwnParts(it)) }, onCastByEar = { stack.navigateTo(Route.Ear(it)) }, onOpenProduction = { id ->
                                    // Starting one replaces the play's page with its cast sheet: depth stays two (§1.4).
                                    if (stack.lastOrNull() == route) stack.removeAt(stack.lastIndex)
                                    stack.add(Route.Production(id))
                                })
                            }
                            entry<Route.Reader> { route ->
                                ReaderScreen(
                                    route.scriptId, route.lineId, route.productionId, route.part, route.along, route.drama, onBack = back,
                                    onOpenStudio = { production, part, line ->
                                        // Record in the reader replaces it with the reader holding the studio: depth stays the same.
                                        if (stack.lastOrNull() == route) stack.removeAt(stack.lastIndex)
                                        stack.add(Route.Reader(route.scriptId, line, production, part))
                                    },
                                )
                            }
                            entry<Route.Production> { route ->
                                // Take Part, Record and Open Part open the reader with the studio (PLAYS-DESIGN §2.9 rule 1).
                                val openStudio = { part: PartID, line: String? ->
                                    // The Sound part is a list of cue slots with a board, not a role's lines on the reader's page.
                                    if (part == PartID.SOUND) stack.add(Route.Sound(route.id))
                                    else container.plays.store.production(route.id)?.let { stack.add(Route.Reader(it.scriptID, line, route.id, part.raw)) }
                                    Unit
                                }
                                val readAlong = {
                                    container.plays.store.production(route.id)?.let { stack.add(Route.Reader(it.scriptID, null, route.id, null, along = true)) }
                                    Unit
                                }
                                ProductionScreen(route.id, onBack = back, onRecord = { part -> openStudio(part, null) }, onReplace = { part, line -> openStudio(part, line) }, onReadAlong = readAlong, onEditOwn = { stack.navigateTo(Route.OwnParts(it)) }, onCastByEar = { stack.navigateTo(Route.Ear(it)) })
                            }
                            entry<Route.Sound> { route ->
                                com.example.appname.ui.screens.SoundScreen(route.productionId, onBack = back)
                            }
                        },
                    )
                    androidx.compose.material3.SnackbarHost(undoHost, Modifier.align(androidx.compose.ui.Alignment.BottomCenter))
                }
                // Below the screens, so it never sits under the status bar (edge to edge).
                if (!reading) {
                    offlineLine(online)?.let { OfflineLine(it) }
                    MiniPlayer(onExpand = { playerOpen = true })
                }
            }
        }
        if (playerOpen && nowPlaying.episode != null) {
            PlayerSheet(
                onDismiss = { playerOpen = false },
                onOpenEpisode = { id -> playerOpen = false; openEpisode(id) },
                onOpenSeries = { key -> playerOpen = false; openSeries(key) },
                onOpenTranscript = { id -> playerOpen = false; openTranscript(id) },
                onListenTogether = { playerOpen = false; roomSheet = true },
                onOpenPerson = { id -> playerOpen = false; openPerson(id) },
            )
        }
        if (roomSheet) {
            ListenTogetherSheet(initialCode = roomCode, onDismiss = { roomSheet = false; roomCode = "" })
        }
        // A production that could not begin without an account (Decision 079): the reason and the sign-in, in place of the studio.
        val askRemove by container.plays.accountAskRemove.collectAsState()
        val askScope = rememberCoroutineScope()
        val askAccount by container.accounts.account.collectAsState()
        val clear = { container.plays.accountAsk.value = null; container.plays.accountAskRemove.value = null; container.plays.accountAskThen = null }
        LaunchedEffect(askAccount, accountAsk) {
            val then = container.plays.accountAskThen
            if (askAccount != null && accountAsk == com.example.appname.plays.StudioOpen.SECOND_PRODUCTION && then != null) {
                clear()
                then()
            }
        }
        accountAsk?.let { why ->
            SignInSheet(why, askRemove?.let { (id, title) -> title to { askScope.launch { container.plays.delete(id) }; clear() } }, clear)
        }
    }
}
