# Web audit: every web surface except make-a-play (December 2026)

Read-only audit of source. Nothing was built, run or opened in a browser, so every finding is from the code.
"certain" follows from the code as written; "suspect" needs a device, a browser or the live data to confirm.
Paths are relative to `/Users/bhwilkoff/Documents/GitHub/Ear-Drama/`.

## Flow map

Order a new person meets them. Names are exactly as drawn.

| # | Screen | On-screen title | Buttons and controls, as shown | Drawn by |
|---|---|---|---|---|
| 1 | Shell | sidebar title "Ear Drama" | Tabs: Home, Search, Record, Library. Skip link "Skip to content". Status lines "You are offline." and "A new version is ready." + Reload | `index.html` 33-53, 246-259; `js/app.js` route() 578 |
| 2 | Home | h1 "Ear Drama" | Surprise. Hero kicker "On the air · {Tonight in 19xx or station}", Listen live / Listening live, All stations. Dial: one button per station. Rows: "Continue", "Start a show" (chips: Most downloaded, genre names), "Record a play" (Today's scene: Try a line, Hear it / Stop, Read), "By length" (Under 15 min, About 30 min, An hour), "Most heard voices" + All voices, "This day in radio" (year bars; "All N shows that night") | `js/app.js` renderListen 654, paintLiveBlock 847, homeDial 897, dayAndNight 1360 |
| 3 | Stations | h1 "Stations" | Row per station with an unlabeled play circle (aria "Listen live to X") or "Listening live"; "Tonight in 19xx" heading, Year select, slot rows with Play, "Now" pill; "Schedule:" source link | `js/app.js` renderRadio 1532, paintRadio 1647 |
| 4 | Surprise | h1 "Surprise" | Shuffle. "An episode" Play, "An evening" Play, "A play" Record this | `js/app.js` renderSurprise 2653 |
| 5 | Search (field empty = Browse) | h1 "Search" | Field "Titles, people, spoken words". Scope: Shows, Voices, Ear dramas. Filters: Genre, Decade, Network, Sort (Popular, A to Z, Most episodes, Oldest first), Has a script (N). Count "N shows" + link "N single recordings". "By decade and genre" grid. Results heading "Most downloaded first" / "A to Z" etc, letter bar, Show more. Empty: "Nothing matches these filters." Clear filters | `index.html` 135-158; `js/app.js` drawSearch 1835, drawBrowse 1867 |
| 6 | Search (with words) | h1 "Search" | Sections: "Series" (N series, Show more), "People" (N people), "Plays", "Characters", "Lines" (More lines (N plays)), "Your scripts", "Aired {date}", "Episodes", "Automatic transcript"; Add a script. Empty: "No matches for "q"." | `js/app.js` runSearch 2386, pagedEpisodes 2477 |
| 7 | Show page | h1 = show name | Follow / Following, Share, Read more / Show less, "From Wikipedia", season chips (All, 1948-49, Undated), episode rows with Play | `js/app.js` renderShow 2033 |
| 8 | Episode page | h1 = episode title | Play / Resume at m:ss, Add to queue / In queue, Share, Record this, "Read the script", "Automatic transcript", "On the air", "Cast and credits N", "Recording(s) N" (radio per copy, "View on archive.org") | `js/app.js` renderEpisode 2128 |
| 9 | Person page | h1 = name | Show tiles, Oldest first / Newest first, episode rows | `js/app.js` renderPerson 2261 |
| 10 | Mini player | (none) | "Open player" (title + line), Back 15 seconds, Play / Pause, Forward 30 seconds, Sleep timer (768 px and up) | `index.html` 222-244; paintPlayer 2976 |
| 11 | Now Playing (dialog) | h2 = episode title | Close player, Automatic transcript, Radio (select: Off, Match the air date, Battery set, Cathedral, Tombstone, Console, Tabletop, Clock radio, Transistor), Position slider, Back 15, Play / Pause, Forward 30, Add to queue / In queue, Share, Speed (0.75× to 2×), Sleep timer (End of this episode, 15 minutes, 30 minutes, 45 minutes, 1 hour, Turn off), Level volume (On, Off, "Not in this browser"), Listen together, AirPlay / Cast, "Next part:" / "Next in queue:", Next story, "On the air", "That night on the radio" | `index.html` 261-348; `js/app.js` 2941-3481; `js/player.js` |
| 12 | Period radio (radio mode) | (the set) | The set's knobs and push buttons; chrome above fades after 4 s | `js/radio.js`, `js/radio-core.js`, `js/radio-mode.js`; `js/app.js` 3141-3418 |
| 13 | Library, Listening | h1 "Library" | Listening / Making. "Up next" (All N; Move up, Move down, Remove), "Shows you follow", "History N episodes". Empty: "Episodes you start, queue or follow wait here." Browse | `js/app.js` renderLibrary 2880, renderListening 2788 |
| 14 | Library lists | h2 "Up next" / "History" / "Marks" / "Productions" | "Library" back link; Clear history (asks) | `js/app.js` libPage 2754 |
| 15 | Library foot | h2 "Account and preferences" | Sign in / "{Apple or Google} account" + Sync now; Voices; Radio (Off, Match the air date, seven sets); Listen together; Export my data, History (CSV); About Ear Drama (Acknowledgments, Support, Privacy, For schools, Security, Take-down requests, Delete an account) | `index.html` 168-205; `js/account.js`, `js/together-ui.js`, `js/app.js` paintFoot 2860 |
| 16 | Account sheet | h2 "Sign in" / "Account" | Close, Sign in with Apple, Google's button; Sync now, Sign out, Delete account (asks) | `js/account.js` 195-231 |
| 17 | Listen Together sheet | h2 "Listen together" | Close, Start a room, Room code + Join; in a room: code, "N listening", "Following the host", Play, Share link, Leave, End room | `js/together-ui.js` 80-118 |
| 18 | Static pages | "Credits", "Support", "Privacy", "Ear Drama for schools", "Security", "Take-down requests", "Delete an account" | Header link "Ear Drama"; footer links | `credits/`, `support/`, `privacy/`, `schools/`, `security/`, `takedown/`, `delete-account/` |
| 19 | Unknown path | "Not found. Ear Drama" | link "Ear Drama" | `404.html` |
| 20 | Smart-TV layer | same views, no Record | D-pad focus, Back, media keys; "Exit {title}?" Exit / Stay | `tv.js`, `tv.css` |

## Findings

### WL-01 [major] Changing any filter, scope or side throws keyboard focus to the page heading and scrolls to the top
- **Surface:** Search (Genre, Decade, Network, Sort, Has a script, the Shows/Voices/Ear dramas scope), Library (Listening/Making), queue Move up/Move down/Remove, Clear history.
- **Where:** `js/app.js:1961` (`$('browse-filters')` change calls `navigate(..., true)`), `:1841` (scope), `:2934` (Library side), `:2776-2780` (queue tools call `route()`), and the cause at `:605-609` (`route()` always sets `main.scrollTop = 0` and focuses the view's `h1`).
- **What a new user experiences:** With a keyboard on Chrome or Firefox for Windows, pressing the down arrow on the closed Genre select fires `change` on the first press; focus jumps to "Search" and the list jumps to the top, so the next arrow does nothing. To set Decade they tab back from the heading through the field and three scope buttons. In Library, pressing "Move down" on the sixth queued episode scrolls to the top and puts focus on "Library"; the button they were using is gone.
- **Why it is wrong:** WEB-DESIGN §3.3 means focus to move "on every navigation"; a filter, a scope and a reorder are not navigations (§4.1: "a season or a Library section is a segmented scope, never a push"). The season chips at `:2063-2069` already do it right (replaceState + redraw, no `route()`).
- **Proposed fix:** Give the router two verbs: `navigate()` for a page change and `update()` for same-view state (replaceState, redraw the view's body, leave focus and scroll alone). Use `update()` for filters, scopes, Library sides, queue tools and Clear history. After a queue move, refocus the same tool on the moved row.
- **Confidence:** certain.

### WL-02 [major] Back never returns to where you were: the list restarts at the top with only its first page
- **Surface:** Search/Browse grid, Search results, show pages, History, every list.
- **Where:** `js/app.js:645` (`popstate` runs `route()`), `:606` (`scrollTop = 0` on every route), `:1922-1943` (Browse's `shown` restarts at 60), `:2429`, `:2482` (search sections restart).
- **What a new user experiences:** They press Show more three times, scroll to the 200th show, open it, press Back, and land at the top of Browse with 60 shows. Finding the next show means doing it all again.
- **Why it is wrong:** "a back that lands somewhere unexpected" (the brief's class). `<main>` is the scroll container, so the browser's own scroll restoration cannot help.
- **Proposed fix:** Keep `{ scrollTop, shown }` in `history.state` (write it on scroll end and before `pushState`); on `popstate`, render with the saved count and restore `scrollTop` after the first paint; never reset scroll on a pop.
- **Confidence:** certain.

### WL-03 [major] "Listening live" on Stations is an empty dark pill: its color is an undefined variable
- **Surface:** Stations, the row of the station that is playing.
- **Where:** `css/styles.css:859` `.station-go-on { background: var(--color-text); color: var(--color-bg); ... }`. `--color-bg` is defined nowhere (the token is `--color-background`; `grep color-bg` finds only this line).
- **What a new user experiences:** The pressed button's icon (and from 768 px its "Listening live" label) is drawn in the inherited text color on a text-colored fill: nothing visible inside it, in light and dark.
- **Why it is wrong:** Plain bug; the selected state reads as a blank blob.
- **Proposed fix:** `color: var(--color-background)`. Add a stylesheet check that every `var(--color-*)` used is declared.
- **Confidence:** certain.

### WL-04 [major] A recording that fails has another copy to try only when it was started from the episode page
- **Surface:** Play on every row and tile: Home (Continue, Start a show, By length), show pages, Search, Library (Up next, History), the queue's auto-advance, Surprise "An episode", "That night on the radio".
- **Where:** `js/player.js:82` takes fallbacks from `ep.alts`; only `cardOf()` (`js/app.js:1482`) and the Detail card (`:2146`) set `alts`. `Store.card()` (`js/store.js:35-39`) drops `alts`, `API.episodesByIds` (`js/api.js:635`) and series rows carry one `url`. Stored cards keep the URL they were saved with, forever.
- **What a new user experiences:** They queue five episodes; one copy's storage node is down. From the queue it fails with "This recording did not load." From its own page the same episode plays, because that Play knows the other copies. A card saved weeks ago plays a URL the catalog has since replaced.
- **Why it is wrong:** The sister audit's D4 ("the next working copy plays by itself, at the same place, and is remembered") exists here on one door out of about ten. Nothing is remembered either: `recover()` (`js/player.js:393-417`) changes `current.url` for this load only.
- **Proposed fix:** Resolve copies at play time: `Player.load` takes an id, reads `API.episodeDetail(id)` (already cached) for `recordings`, and builds `url` + `alts` itself; stored cards keep id and display fields only. Remember the copy that worked per episode id in `Store` and try it first next time.
- **Confidence:** certain.

### WL-05 [major] Outcomes and errors are spoken to screen readers only; a sighted person sees nothing happen
- **Surface:** Share (every page and Now Playing), Listen live (Home hero, dial, radio set), scene cards, the reader's Record.
- **Where:** `js/app.js:143-147` `announce()` writes to `#announcer`, which is `.sr-only` (`index.html:350`). Used as the only feedback at `:2374-2375` ("Link copied", "Could not share"), `:878`, `:913`, `:3407` ("This did not load."), `:1131`, `:2581`.
- **What a new user experiences:** On a desktop browser without the share sheet (Firefox, and Chrome on several systems) they press Share and nothing visible happens; the link was copied silently. When a station's episodes fail to load, Listen live re-enables with no message.
- **Why it is wrong:** `universal-feature-states`: an error is surfaced. A control that appears to do nothing is the "controls that lie" class.
- **Proposed fix:** One visible status line in the document flow (the pattern `#offline-note` already uses, never an overlay) that `announce()` also fills for outcomes and refusals, cleared after a few seconds; for Share, swap the button's label to "Link copied" for two seconds.
- **Confidence:** certain.

### WL-06 [major] With Now Playing open, a failed recording shows no error at all
- **Surface:** Now Playing dialog.
- **Where:** `js/app.js:3004-3010`: the error text goes to `#mini-meta`, which is in the mini bar behind the modal dialog; `#np-meta` never carries it.
- **What a new user experiences:** The scrubber stops, the button shows Play, and nothing says why. Pressing Play does retry (`js/player.js:110`), which they have no reason to guess. Offline is the same.
- **Why it is wrong:** WEB-DESIGN §7.1 (error and offline carry Try again); a failed stream with no visible state.
- **Proposed fix:** In the dialog, replace the event line with the refusal ("This recording did not load." / "You are offline.") and a Try again button calling `Player.play()`; when other copies exist, say "Trying another copy" while `recover()` runs.
- **Confidence:** certain.

### WL-07 [major] On a phone, Browse puts more than a full screen of controls above the first show
- **Surface:** Search with the field empty, under 1024 px.
- **Where:** `css/styles.css:867-869` (`.filters` is a two-column grid of labelled selects: three rows), `:534` (`.g-browse { display: block }`), `:541-544` (decade-by-genre grid, 44 px cells plus 8 px gaps, up to eight genre rows); `js/app.js:1957` appends the field section before the results.
- **What a new user experiences:** At 375 x 667: heading, field, scope bar, three rows of filters, the count line, then an eight-row chart. The first show tile is roughly 800 px down, below the fold, under the tab bar and the player bar. Search looks like a form with no catalog.
- **Why it is wrong:** WEB-DESIGN §1.4 ("Look at 375 px before 1440 px"), `mobile-first-density-design`. The sister audit fixed the same thing (W14: "Browse's five lists stacked and pushed the films to mid-screen; they are one row that scrolls sideways under 760 px").
- **Proposed fix:** Under 768 px make the filters one horizontally scrolling row of chip-shaped selects (the play finder's `.pl-facets` already is one), and move "By decade and genre" after the first page of results or behind one disclosure. See Redesign 2.
- **Confidence:** certain on the structure; the exact pixel count is an estimate.

### WL-08 [major] Smart TV: Back on a person's page (and any page without `view`, `item` or `series`) exits the app
- **Surface:** TV layer (Tizen, webOS, VIDAA).
- **Where:** `tv.js:303-307` `atRoot()` is true when there is no `item`, no `series`, and no `view`. A person page is `?person={id}` (`js/app.js:558`), a finished ear drama `?drama=`, the reader `?read=`: none has `view`.
- **What a new user experiences:** From an episode they open a cast member, press Back to return, and get "Exit Agnes Moorehead · Ear Drama?" on Samsung, or the app closes on LG.
- **Why it is wrong:** The file's own rule ("Back is layered"; a certification failure on every platform, `tv.js:36-37`).
- **Proposed fix:** Ask the router: export `parseRoute().view === 'listen'` (or compare against `history.state.i`) instead of re-deriving the root from three parameters.
- **Confidence:** certain.

### WL-09 [major] Smart TV: nothing inside a disclosure can be opened with the remote
- **Surface:** TV: episode page "Cast and credits", "Recording(s)", "Automatic transcript"; Stations' collapsed runs; Library's Radio and About rows.
- **Where:** `tv.js:62-68` `FOCUSABLE` lists `a[href]`, `button`, `input`, `select`, `[tabindex]`; a `<summary>` is none of them, so the D-pad never lands on one.
- **What a new user experiences:** They cannot see the credits, choose another copy, read the transcript, or turn the period radio on from Library.
- **Why it is wrong:** `tv.js` §1.7 "no dead ends"; a capability drawn and unreachable.
- **Proposed fix:** Add `summary` to `FOCUSABLE` (Enter already calls `.click()`, which toggles it).
- **Confidence:** certain.

### WL-10 [major] Smart TV: show names, chips and fields are set far below the layer's own 24 px floor
- **Surface:** TV: every show tile, head board, date block, scope and season chips, the search field.
- **Where:** `tv.css:17-23` declares "24px is the ten-foot body floor" and resizes only `.view-heading`, `.section-header`, `.body-strong`, `.body`, `.caption`, `.tabular`, `.btn`. Not resized: `.g-name` 20/16/13 px (`css/styles.css:499-504`), `.g-head-name` step 2 at 16 px (`:569`), `.home-live-name` (`:1462-1463`), `.g-date-small` 13 px (`:675`), `.segmented button` 14 px (`:409`), `.field-input` 16 px (`:397`), `.g-now` 13 px (`:849`), `.np-slot-value` 13 px (`:1243`).
- **What a new user experiences:** On a 340 px wide tile the caption facts are 24 px and the show's name above them is 20, 16 or 13 px: the least readable thing on the card is its title.
- **Why it is wrong:** tv.css's own §4.3 rule; AGENTS.md's ten-foot floor.
- **Proposed fix:** Add the grammar's classes to the TV type block (names at `--tv-title`, steps at `--tv-body-lg` and `--tv-body`, chips and fields at `--tv-body`); extend `tools/tv_audit_sizes.mjs` to fail on any computed size under 24 px.
- **Confidence:** certain from the CSS; not seen on a panel.

### WL-11 [major] Home and Stations rebuild themselves every 15 seconds, dropping focus and closing an open Year menu
- **Surface:** Home hero and dial; all of Stations.
- **Where:** `js/app.js:821-824` and `:921` (`paintLiveBlock` does `box.replaceChildren(...)`), `:1549-1552` and `:1722` (`paintRadio` replaces the whole body, including the Year `<select>` built at `:1718-1721`).
- **What a new user experiences:** A keyboard or screen-reader user on "Listen live" or a schedule row loses focus to the top of the document every 15 s (and on every player event). With the Year menu open when the timer fires, the menu closes. A screen reader re-reads the region.
- **Why it is wrong:** WCAG 2.4.3 / 3.2; `js/together-ui.js:144-157` already shows the right pattern (redraw only on a changed signature, then restore focus).
- **Proposed fix:** Compute a signature (slot on air, minutes, tuned station, phase) and skip the repaint when it is unchanged; update "N min in" and the Now pill in place; never replace a control that has focus.
- **Confidence:** certain.

### WL-12 [major] Opening a show, an episode or a person never moves focus to its heading
- **Surface:** Show, episode and person pages.
- **Where:** `js/app.js:605-609` focuses `view.querySelector('h1')` synchronously, but `renderShow`/`renderEpisode`/`renderPerson` have just replaced the body with the spinner (`load()`, `:182-183`); the `h1` (made with `tabindex="-1"` for this, `:440`) arrives after an `await`.
- **What a new user experiences:** With a screen reader, activating a show in a list announces nothing; focus is on a link that is now hidden, so it falls to the document.
- **Why it is wrong:** WEB-DESIGN §3.3: "focus moves to the view's `<h1>` on every navigation after the first."
- **Proposed fix:** Have `load()` take an `after` callback (or return its promise) and focus the heading when the content lands, if focus has not moved elsewhere meanwhile.
- **Confidence:** certain.

### WL-13 [major] A show's page has no Play
- **Surface:** Show page.
- **Where:** `js/app.js:2087`: the action row is Follow and Share only.
- **What a new user experiences:** They open "Suspense", see a board, a paragraph and 900 rows, and must pick a row's small play circle to hear anything. A returning listener has no "Resume" for the show.
- **Why it is wrong:** The sister audit's B38/W5 ("A show's page had no Play ... Play first (Resume, or the next, or the first)"). WEB-DESIGN §4.4 does not ask for one, so the doc needs the rule first.
- **Proposed fix:** Add to §4.4, then build: one ink Play that resumes the show's most recent started episode, else the one after the last finished, else the first dated episode; label "Play", "Resume {date}" or "Play next".
- **Confidence:** certain.

### WL-14 [major] Choosing a different recording does nothing you can see or hear
- **Surface:** Episode page, "Recording(s)".
- **Where:** `js/app.js:2237`: the radio's `change` only sets `chosen = i`; Play is at the top of the page (`:2152-2154`), outside the disclosure. "Resume at m:ss" is computed once for copy 0 (`:2151`).
- **What a new user experiences:** They open Recordings, pick "64 kbps · 29 min", and nothing happens; if the episode is already playing it keeps playing the first copy.
- **Why it is wrong:** A control that silently does nothing (class A).
- **Proposed fix:** Make each copy a row with its own Play (the row plays that copy at the current place), or have the change swap the playing copy and announce "Playing {label}"; show which copy is playing with the Now pill.
- **Confidence:** certain.

### WL-15 [major] The site has no icon anywhere: no favicon, no touch icon, an empty manifest
- **Surface:** Browser tab, bookmarks, Add to Home Screen, install prompt, link previews of the root.
- **Where:** `manifest.json` (`"icons": []`, no `scope`, `id` or dark colors); `index.html:1-30` and all seven static pages carry no `rel="icon"`, no `apple-touch-icon`, no `og:image`; the repo root has no `favicon.ico`; `tools/assemble_site.sh` adds none.
- **What a new user experiences:** A blank tab icon; on iPhone "Add to Home Screen" makes an icon from a screenshot; Chrome never offers Install (it needs 192 and 512 px icons); a teacher's bookmark bar shows a generic globe.
- **Why it is wrong:** Launch polish; `index.html:11-13` declares a standalone web app.
- **Proposed fix:** Generate 32/180/192/512 px and a maskable icon from `branding/icon-master.svg`, list them in the manifest, link them in every page head, and add `og:image` to the root.
- **Confidence:** certain.

### WL-16 [major] Signing out on a shared computer hands your listening to the next person who signs in
- **Surface:** Account sheet, Sign out; schools and families.
- **Where:** `js/sync.js:117-121` (`signOut` keeps everything and `Store.forgetSync()` marks every row unsent), `js/api.js:1703-1706` (`merge_pending: true` on every sign-in), `js/sync.js:37-41` (the merge uploads all of it).
- **What a new user experiences:** Student A signs out of the classroom Chromebook. Student B signs in. A's history, queue and follows are uploaded into B's account and follow B to their phone.
- **Why it is wrong:** WEB-DESIGN §4.11 says sign-out leaves the listening in place, which is right for one person's own browser and wrong for a shared one; the app is pitched to schools (`schools/index.html`).
- **Proposed fix:** Owner's call. Proposed: Sign out asks once, with two buttons, "Keep on this device" and "Remove from this device", and merges on the next sign-in only rows changed while signed out.
- **Confidence:** certain on the behavior.

### WL-17 [major] Space pauses the player when you open a disclosure or pick a year
- **Surface:** Any page while something is playing.
- **Where:** `js/app.js:3483-3490`: Space toggles unless the target is inside `button, a` or a form field; it does not check `e.defaultPrevented`. `<summary>` ("Cast and credits", "Recordings", "Automatic transcript", Voices, Radio, About, Stations' runs) and the year chart's `role="radio"` bars (`:1406`) are neither.
- **What a new user experiences:** Pressing Space on "Cast and credits" opens it and also pauses the episode.
- **Why it is wrong:** Plain bug; a key does two things.
- **Proposed fix:** Return early when `e.defaultPrevented` or the target is inside `summary, [role], label, [tabindex]`.
- **Confidence:** certain.

### WL-18 [major] Radio mode hides Close, Play and the scrubber from touch screen-reader users after 4 seconds
- **Surface:** Now Playing with a period radio on (iPhone VoiceOver, Android TalkBack).
- **Where:** `css/styles.css:812` (`.chrome-off .np-chrome { opacity: 0; visibility: hidden }` removes it from the accessibility tree); `js/app.js:3314-3316` holds the chrome only for `:focus-visible` inside it; `js/radio-mode.js:71-76`.
- **What a new user experiences:** With VoiceOver, exploring by touch sends no pointer move and no key, so the chrome fades and the only things left to find are the set's knobs. Close player is gone.
- **Why it is wrong:** RADIOS-DESIGN §4.2 rule 3: "Never hidden from people who need it." The doc admits "The web cannot see a screen reader"; the fix is not to need to.
- **Proposed fix:** Fade with `opacity: 0; pointer-events: none` and keep it in the accessibility tree (no `visibility: hidden`), and reveal on any `focusin` inside the chrome whether or not it is `:focus-visible`.
- **Confidence:** suspect (needs VoiceOver on a phone).

### WL-19 [major] A tab left open never sees a new catalog, and after about four days every station reads "nothing on"
- **Surface:** Home hero and dial, Stations, the installed web app.
- **Where:** `js/api.js:46-78`: `getJSON` keeps every file in a `Map` for the life of the page with no expiry (`manifest.json`, `index/series.json`, `stations.json`, `tonight.json`). `catalog/tools/build_stations.py:41` publishes four days of slots; `API.onNow` returns null past the last one.
- **What a new user experiences:** A pinned tab or home-screen app opened on Monday shows no hero and a disabled dial on Friday until it is reloaded; new shows never appear in it.
- **Why it is wrong:** The sister audit's D1 ("Back after hours or days: the app reopens working, with the current catalog").
- **Proposed fix:** On `visibilitychange` to visible after more than an hour, drop the cached `manifest.json`, `stations.json`, `tonight.json` and the series index and re-render the current view when the manifest's build stamp changed; treat "past the last slot" as a reason to refetch `stations.json` once.
- **Confidence:** certain on the cache; suspect on how often a tab lives that long.

### WL-20 [major] Search's whole result list is a live region
- **Surface:** Search with a screen reader.
- **Where:** `index.html:157` `<div id="search-body" aria-live="polite">`; `js/app.js:2391` and `:2412` replace its children on every debounced keystroke.
- **What a new user experiences:** Each pause in typing queues "Loading", then every result row's text, to be read aloud.
- **Why it is wrong:** WEB-DESIGN §7.5 asks for "live regions for counts and announcements", not for lists.
- **Proposed fix:** Remove `aria-live` from the body; announce one line through `announce()` ("12 series, 3 people, 240 episodes" or "No matches").
- **Confidence:** certain on the markup; verbosity varies by screen reader.

### WL-21 [major] One word names three things: "Voices", and "Radio" beside "Stations"
- **Surface:** Home, Search, Record, Library, Now Playing.
- **Where:** "Voices" = performers (`js/app.js:704` "Most heard voices", `:1840` scope "Voices"), = synthetic reading voices (`index.html:173` Library "Voices"), = parts in a play (`js/app.js:955` "2 voices"). Search calls the same performers "People" (`:2442`). "Radio" (`index.html:177`, `:272`) is the period-set skin; live radio is "Stations" and "On the air".
- **What a new user experiences:** A teacher looking for the reading-voice setting opens Search > Voices and finds actors. Someone who wants live radio opens Library > Radio and finds "Cathedral, Tombstone".
- **Why it is wrong:** The sister audit's C6, "One name per thing across entry, page and platform", which it enforces with `test_names.py`.
- **Proposed fix:** Owner's words, but one each: performers "People" (scope, Home row "Most heard people", results); Library's row "Reading voices"; a play's count "parts"; the skin "Radio set" (or "Period radio", which `support/index.html` already says). Add a names file and a test that reads the site.
- **Confidence:** certain.

### WL-22 [major] The queue is called three things, and shows are "series" in one place
- **Surface:** Episode page, Now Playing, Library, Home, Search.
- **Where:** "Add to queue" / "In queue" (`js/app.js:2156`, `:3058`), "Next in queue:" (`:3045`), but Library lists it under "Up next" (`:2794`) mixed with started episodes, which Home calls "Continue" (`:680`). Search results head "Series ... N series" (`:2426-2427`) while everything else says "Shows" (`:1840`, `:1892`, `:2797`). The Library empty state's button is "Browse" (`:2698`), a place that no longer exists by that name.
- **What a new user experiences:** They add to the queue, open Library and look for "Queue".
- **Why it is wrong:** Two names for one thing. WEB-DESIGN §4.7 itself writes "Up next" and "Browse", so the doc changes first.
- **Proposed fix:** Library section "Queue" (started episodes stay in their own "Continue" section, as on Home); results heading "Shows"; the empty state's button "Find a show" (or "Search").
- **Confidence:** certain.

### WL-23 [minor] Row and chip targets are 36 px
- **Surface:** Every episode row's Play, Stations' Listen live circle, scope/season/order chips, A to Z letters, Library's side switch (40), tile Play (40).
- **Where:** `css/styles.css:667` (`.g-row .g-play` 36 x 36), `:857` (`.station-go` 36), `:406-407` (`.segmented button` min-height 36), `:536` (`.g-az-link` 36), `:1390` (40), `:1501` (40). `--tap: 44px` exists (`:250`) and is not used here.
- **What a new user experiences:** The most-pressed control in the app, Play on a row, is the smallest, and sits 8 px from the row's link.
- **Why it is wrong:** The 44 pt floor in the brief; WCAG 2.5.8.
- **Proposed fix:** Keep the 36 px drawing and give each a 44 px hit box (`min-width/min-height: var(--tap)` with the circle on a pseudo-element or padding).
- **Confidence:** certain.

### WL-24 [minor] "This day in radio": year bars are about 10 px wide, and the focused bar looks the same as the chosen one
- **Surface:** Home, the day board.
- **Where:** `js/app.js:1365-1377` (each year is 10 of `W` viewBox units across the card's width: about 300 px / 33 years at 375 px); `css/styles.css:517` (`.g-yr { outline: none }`), `:525-527` (the same stroke for `aria-checked` and `:focus-visible`).
- **What a new user experiences:** On a phone they cannot hit 1947 rather than 1946; with a keyboard, tabbing into the chart shows no focus because the one tabbable bar is the selected one.
- **Why it is wrong:** Target size; WCAG 2.4.7.
- **Proposed fix:** Let a drag or a tap anywhere on the chart pick the nearest year (one pointer handler on the SVG), add previous/next year buttons beside the axis label, and draw focus as a second ring.
- **Confidence:** certain.

### WL-25 [minor] Search says "23 people" and shows eight, with no way to the rest
- **Surface:** Search results: People, and Plays.
- **Where:** `js/app.js:2395` (`API.searchPeople(q)` default limit 8, `js/api.js:931-947` returns `total` and eight rows), `:2440-2444` (count from `total`, no Show more); `:1165` Plays shows `titled.slice(0, 30)` under a count of all.
- **What a new user experiences:** Searching "john" finds the eight most-credited Johns; the one they want is not offered.
- **Why it is wrong:** "counts that disagree with the grid"; the Series section beside it has Show more.
- **Proposed fix:** Return every hit and page People and Plays with the same Show more the Series section uses.
- **Confidence:** certain.

### WL-26 [minor] The Voices scope filters only the 300 most heard, and says "No voices match" for anyone else
- **Surface:** Search > Voices with words in the field.
- **Where:** `js/api.js:952-960` (`voices(limit = 300)` slices), `js/app.js:1775-1780` (filters that list; count line shows the slice's length).
- **What a new user experiences:** A performer who is in the catalog (and found under Shows > People) "does not match" here.
- **Why it is wrong:** The sister audit's A10 (a filter that acts on the first N).
- **Proposed fix:** With words in the field, run `API.searchPeople` over the people index and draw those as faces; keep the published list for the empty field.
- **Confidence:** suspect (depends on how many rows `index/voices.json` publishes).

### WL-27 [minor] An episode with no recording opens as "This did not load." with a Try again that can never work
- **Surface:** Episode page.
- **Where:** `js/app.js:2151` reads `d.recordings[0].length` before any guard; `load()` turns the TypeError into the error box (`:188-190`). The rest of the code expects such rows (`:516` hides Play when `ep.url` is null; `js/sync.js:94` skips `!d.recordings.length`).
- **What a new user experiences:** A row with no Play button opens a page that claims a loading failure.
- **Why it is wrong:** A red state must mean something (the sister audit's C-class honesty).
- **Proposed fix:** Draw the page without Play and with one line, "No recording of this broadcast is in the catalog."; guard `cardOf` (`:1482`) and `Sync.start`'s card (`:3496`) the same way.
- **Confidence:** suspect (needs a served episode with zero recordings; the code path is certain).

### WL-28 [minor] Picking a Year on Stations gives no sign it is working, and a failure is silent
- **Surface:** Stations, the Year select.
- **Where:** `js/app.js:1569-1578`: `pickYear` awaits `eveningDetails(day)` (one fetch per slot) with no loading state and no `catch`; the select already shows the new year over the old evening.
- **What a new user experiences:** They choose 1944; the menu says 1944 and the schedule still says 1941 for a second or more; offline, it stays that way with nothing said.
- **Why it is wrong:** The sister audit's R4b ("the chip names the new choice over the old films, and nothing says it is working").
- **Proposed fix:** Replace the schedule with the spinner while it loads; on failure show the problem box with Try again and put the select back.
- **Confidence:** certain.

### WL-29 [minor] Surprise's "An evening" plays one episode and opens nothing
- **Surface:** Surprise.
- **Where:** `js/app.js:2672-2678`: the board has no `href`; Play loads `first` only.
- **What a new user experiences:** "An evening: Sunday, March 5, 1944, NBC" plays one show and stops; there is no way to see what else aired that night. Stations shows only today's date.
- **Why it is wrong:** The label promises an evening; WEB-DESIGN §4.13 defers "what plays next is the owner's call".
- **Proposed fix:** Owner's call on queueing. At least make the board a link to Stations at that evening (`?view=stations&evening=1944-03-05`) and name the button "Play the first show".
- **Confidence:** certain.

### WL-30 [minor] An unknown address is a bare, unstyled "Not found." and a missing item keeps the last page's title
- **Surface:** Any mistyped path; `?item=` or `?series=` for something not served; `?view=anything`.
- **Where:** `404.html:32-34` (no stylesheet, no dark mode, no navigation; white in a dark browser). `js/app.js:169-174`: "Not in the catalog." has no way on; `setTitle` is never called on a failed load, so the tab keeps the previous title. `:572`: an unknown `?view=` silently draws Home and leaves the bad address. `/stations`, `/record`, `/surprise`, `/home` are not forwarded (`404.html:16-26`).
- **Why it is wrong:** WEB-DESIGN §7.1a ("the fact and at most one way on"); §1.1.
- **Proposed fix:** Give `404.html` the site bar and stylesheet and a Search link; forward the four section paths; on "missing" set the title to "Not in the catalog" and add a Search link; rewrite an unknown `view` to `?view=home`.
- **Confidence:** certain.

### WL-31 [minor] A guest is never told the room ended
- **Surface:** Listen Together, guest.
- **Where:** `js/together.js:269-279` sets `notice`; `js/together-ui.js:117` draws it only inside the sheet, and `:62` clears it when the sheet closes. The mini line "Listening together · N" just disappears (`js/app.js:3006`).
- **What a new user experiences:** The host ends the room; the guest's audio keeps playing or stops, the transport re-enables, and nothing says why.
- **Proposed fix:** When a room stops with a reason while the sheet is closed, show the refusal in the visible status line of WL-05 ("This room has ended.").
- **Confidence:** certain.

### WL-32 [minor] The mini player's button hides what is playing from screen readers
- **Surface:** Mini player.
- **Where:** `index.html:226` `aria-label="Open player"` replaces the button's content (title and line) as its name.
- **Proposed fix:** Drop the `aria-label`; add an `sr-only` "Open player, " before the title.
- **Confidence:** certain.

### WL-33 [minor] Two filled button colors, and "Delete account" wears the affirmative one
- **Surface:** Home/episode (ink Play, Listen live) vs Listen Together "Start a room", "Share link", Account "Sync now" (blue); `/delete-account/` "Delete account" (blue, filled).
- **Where:** `css/styles.css:365-370`; `js/together-ui.js:99`, `:115`; `js/account.js:222`, `:284` (the in-app sheet draws the same action as error-colored ghost, `:228`).
- **Why it is wrong:** "more than one visual form for the primary button". WEB-DESIGN §6.1a allows it ("every filled button that is not Play" is blue), so this is the doc's to settle; the sister app settled on one.
- **Proposed fix:** One filled form (ink) for the one primary action of a screen; blue for links and selected states only; destructive actions outlined in the error color everywhere.
- **Confidence:** certain.

### WL-34 [minor] "Credits" is "Acknowledgments" everywhere it is linked; "Level volume" announces as "Volume leveling"
- **Where:** `credits/index.html:6`, `:20` (title and h1 "Credits") vs `index.html:195`, `:210` and every footer ("Acknowledgments"). `index.html:315`, `:343` "Level volume" vs `js/app.js:3416`, `:3461` "Volume leveling on". Support says "In Library, open Account" (`support/index.html`), but the row reads "Sign in".
- **Proposed fix:** One name each; fold into the names test of WL-21.
- **Confidence:** certain.

### WL-35 [minor] The decade-by-genre chart is announced as a broken grid
- **Where:** `js/app.js:1901-1913`: `role="grid"` with `columnheader` and `gridcell` children and no `role="row"`; the links are given `role="gridcell"`, which removes their link role.
- **Proposed fix:** Use a real `<table>` with `<th scope>` and links inside the cells, or drop the roles and keep the links' `aria-label`s.
- **Confidence:** certain.

### WL-36 [minor] Single-letter player keys cannot be turned off
- **Where:** `js/app.js:3483-3490` (`j`, `k`, `l` anywhere outside a field).
- **Why it is wrong:** WCAG 2.1.4 (character key shortcuts need an off switch or a remap); speech-input users trigger them by dictating.
- **Proposed fix:** Act only while focus is in the player bar or Now Playing, or add one Library preference row.
- **Confidence:** certain.

### WL-37 [minor] Harness doors work on the live site
- **Where:** `js/app.js:3514-3517` (`?mute=1`, `?door_seconds=n` jumps to Home after n seconds), `:3148` (`?radio=`), `:3308` (`?a11y=1`), `js/api.js:32-36` (`?offline=1` shows "You are offline."), `js/player.js:428` (`?diag=1`). Only `?now=` is limited to localhost (`js/app.js:1453-1458`).
- **Why it is wrong:** AGENTS.md debugging rule 7: doors are "No-ops in production". A shared link carrying `?mute=1` plays silently for whoever opens it.
- **Proposed fix:** Gate all of them behind the same localhost test `NOW_DOOR` uses (plus an explicit `localStorage` flag for device benches).
- **Confidence:** certain.

### WL-38 [minor] Small state lies at the edges
- **Where and what:**
  - `js/app.js:2151-2153`: "Resume at 12:40" is computed when the page draws and never updates while the episode plays on.
  - `js/app.js:1804` + `:1759`: Network offers the top 40 only; a chosen network outside them is drawn as "{name} (0)" while the grid shows its shows.
  - `js/sync.js:90-98` + `js/store.js:340-346`: a synced history row the catalog no longer serves stays a stub and draws as "Untitled · Undated" forever.
  - `js/app.js:2395-2397` (WEB-DESIGN §4.6): with any filter set, People, Plays and Your scripts leave the results with nothing said; a Genre chosen earlier quietly removes them from a name search.
- **Proposed fix:** Update the Play label on `Player.onChange`; include the chosen network with its real count; drop or mark stubs the catalog answers "missing" for; when sections are withheld by a filter, add one caption line, "People and plays are not filtered: Clear filters".
- **Confidence:** certain (the third is suspect on data).

### WL-39 [minor] Static pages' dark browser bar is a different color from the app's, and "End room" does not ask
- **Where:** All seven static pages set `theme-color` dark `#141619`; `index.html:16` and the token are `#0F0F11` (the pages' meta is hand-written, outside the generated block). `js/together-ui.js:101`: "End room" ends it for everyone with one press and no confirm, next to "Leave".
- **Proposed fix:** Generate the pages' meta from `design-tokens.json`; `confirm('End the room for everyone?')`.
- **Confidence:** certain.

### Sister-audit classes checked and NOT found here
- Filters that drop each other: `browseFilter` (`js/api.js:449-457`) applies all four together; each facet is counted against the others (`js/app.js:1795-1805`), so no offered choice yields zero; a URL-set choice with nothing shows "(0)" and "Clear filters".
- A show behind its own episodes: Search draws Series first (`js/app.js:2423`).
- A to Z under "The": `catalog/tools/sort_name.py` strips punctuation and one leading article; the client sorts and indexes by `sortName` (`js/api.js:468`, `:317`).
- "0m left": the sleep slot floors at 1m (`js/app.js:3036`); episode progress is a bar, no text.
- Hover-only affordances: none in scope (every `:hover` rule is decoration). The one `title`-only refusal (`js/together-ui.js:141`) cannot occur while `js/config.js` names a real Worker.
- Emoji as icons, red outside recording: none found in scope.

## Redesign proposals

1. **A router that knows a page change from a state change.** WL-01, WL-02, WL-11 and WL-12 are one fault: `route()` is the only way to redraw, and it always resets scroll and focus, and it does so before the content exists. Give it `navigate()` (push; focus the heading when the view's content lands; scroll top), `update()` (replace; redraw in place; touch neither) and pop handling that restores `{ scrollTop, pages shown }` from `history.state`. Timed repaints (hero, Stations) go through a signature check and patch text in place.

2. **Search on a phone: results first.** One row of chip-selects that scrolls sideways (Genre, Decade, Network, Sort, Has a script), each chip filled when set, plus "Clear" when any is; the count line; then the grid. "By decade and genre" becomes a view of the results (a "Chart" toggle beside Sort) rather than a block above them. Desktop keeps the side-by-side layout it has from 1024 px.

3. **One visible voice for outcomes and failures.** A single in-flow status line (the offline note's slot) that every `announce()` of an outcome or refusal also fills, and a real error state inside Now Playing with Try again. This closes WL-05, WL-06, WL-28 and WL-31 with one component and makes "nothing happened" impossible to ship again.

4. **Playback by id, not by saved URL.** Stored cards (queue, history, Continue, sync) keep the episode id and display facts; `Player.load` resolves the copies from the catalog at play time, tries them in rank order from every door, remembers the one that worked, and says so in Now Playing. Closes WL-04 and WL-14 (the Recordings list becomes the same ranked list with a Now pill), and removes stale URLs after a catalog change.

5. **A names file and a test, as the sister app has.** `docs/NAMES.md` with one name per thing (People, Reading voices, parts, Queue, Shows, Radio set, Stations, Acknowledgments, Level volume) and a `tools/test_names.py` that reads `index.html`, `js/*.js`, `tv.js` and the static pages. Closes WL-21, WL-22 and WL-34 and keeps the five platforms' words diffable.

## Not covered

- **Read in full:** `index.html`, `404.html`, `sw.js`, `manifest.json`, `js/app.js` (all 3,566 lines), `js/api.js`, `js/player.js`, `js/store.js`, `js/sync.js`, `js/account.js`, `js/together-ui.js`, `js/radio-mode.js`, `js/compat.js`, `js/config.js`, `js/site.js`, `tv.js`, `tv.css`, `css/styles.css` lines 1-1504.
- **Read in part:** `js/together.js` (lines 60-379; the first 60 not read); `js/radio.js` (searched for roles, keys and pointer handling only); `css/styles.css` lines 1505-2459 (section headings and a size search only: almost all of it styles the reader, recorder, class and sound board, which another auditor has); `docs/WEB-DESIGN.md` (§1-§4.9, §4.11-§4.13, §5, §6.1a, §7-§10; §4.10 and §4.15-§4.22 and most of §6 not read); `docs/RADIOS-DESIGN.md` (§4.2, §5.2, §7.2, §8 only); `DEEP_LINKS.md` (the link table only); the static pages (headings, footers and the whole of Support's text; the Privacy, Schools, Security, Take-down and Credits bodies were not read for accuracy).
- **Not read:** `js/radio-core.js`, `js/label.js`, `js/label-core.js`, `js/export.js`, `js/remote-playback.js`, `js/together-core.js`, `js/takedown.js`, `js/voice-settings.js` and `js/voices*.js` (Library's Voices row), `auth/apple/`, `tv/` (packaging scripts and manifests), `cast/`, `pulse/`, every `*.test.js`.
- **Not checked at all:** anything that needs a browser or a device: real layout at 375 px (WL-07's pixel count is arithmetic), color contrast as rendered, VoiceOver and TalkBack (WL-18, WL-20), a smart TV panel (WL-08 to WL-10 are from code), the live site's data (the local `catalog/out/web` is an older build without `sortName`, so data-dependent findings are marked suspect), and whether existing tools (`tools/web_fit_*.py`, `tools/tv_audit_sizes.mjs`) already flag any of this.
