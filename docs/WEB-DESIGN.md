# Ear Drama web design (binding)

**Binding.** Quote the rule number before proposing any new view, dialog,
route, or data path. If no rule fits, propose a new rule first, then the
feature (`binding-design-doc-discipline`). Companion to `PARITY.md`,
`docs/CATALOG-CONTRACT.md`, and the sibling design docs as they are
written. The platforms share verbs, never idioms; where a rule here
inverts a sibling's, the inversion is deliberate and says so.

Seeded 2026-10-22 from `docs/templates/WEB-DESIGN-template.md` when the
web app passed five views (Listen, Series, a series page, Episode, Search,
Library). The R-numbers are the proposed binding rules of
`docs/research/05-design-research.md` §9; this doc quotes the ones the
web app follows today.

## §1 Principles

- **§1.1 The web feels like the web.** URL-driven state, shareable
  everything, zero install, phone first. Never port iOS or tvOS chrome.
- **§1.2 No framework, no build step.** Vanilla HTML, CSS, and JS served
  raw by GitHub Pages at eardrama.org.
- **§1.3 No backend for listening.** Static hosting and the catalog's
  published projection. A person's own listening stays in this browser
  unless they sign in (Decision 057: signing in is optional, never at
  first launch, and the first launch plays with zero taps); signed in, it
  also syncs through the Worker (§4.11).
- **§1.4 Mobile-first.** Every media query is `min-width`. Look at 375 px
  before 1440 px.
- **§1.5 Only essential words on screen** (AGENTS.md). A caption is a
  refusal, a warning, or a fact a person cannot discover by looking. No
  list or blurb is written by the app: shelves, genres, and names come
  from the catalog (R13).

## §2 Data plane

- **§2.1 One data client.** Every read goes through `js/api.js`; views
  never call `fetch`. The data base is `<meta name="ed-data">` in
  `index.html`, resolved against the page.
- **§2.1a The Worker is reached through the same client.** Sign-in,
  refresh, sync, and deletion are `API.account` in `js/api.js` (§4.11);
  `js/sync.js` and `js/account.js` never call `fetch` for the Worker.
- **§2.2 The projection decides; the client draws.** Rights, copy
  ranking, identity, and the public-web gate are settled by
  `catalog/tools/build_web_projection.py` (contract §4). The client adds
  no filter of its own (contract's one rule).
- **§2.3 Data files are versioned by the build, not the client.** A
  missing field is null; a removed episode is a 404, which the client
  shows as "Not in the catalog."

## §3 Routing and URL state

- **§3.1 Query routes, not hash routes.** `?view=home|search|record|library`
  (Decisions 075, 092), and the two pages Home opens, `?view=stations` and
  `?view=surprise`; `?view=search&q=&scope=voices|dramas&genre=&decade=&network=&script=1&sort=` (Decision 092: one page for the field and the filters),
  `?view=record&voices=&length=&form=&era=&sort=` with `balance=`, `subject=`, `locc=`, `oneact=1`, `collection=`, `scenes=`, `q=` (§4.15), `?view=record&add=1` and
  `?script={own script id}&edit=parts` (§4.21, on this browser only: no path twin, no app link),
  `?cast={episode id}` (§4.22, the same),
  `?series={key}&season=`, `?item={episode id}`, `?person={person id}&order=newest`
  (§4.14),
  `?view=library&side=listen|make&list=upnext|history|marks&productions={script id}&section=voices` (§4.7; the older `&tab=continue|queue|following|history|dramas` still opens, read as the side or list it became), the script reader (§4.16) `?read={script id}` with an
  optional `&line={line id}` to open at a line, and for an ear drama (§4.10) `?play={script id}`,
  `?production={id}`, `?production={id}&part={part id}`, `?room={CODE}`
  (§4.12), which opens the Listen Together sheet over the Home view, `?read-room={CODE}` (and
  `&screen=1`) for reading together (§4.17, §4.18; the path twin `/read/{CODE}`; `?read-room=` with
  no code, the twin of `/read`, is the Join page (§4.15 item 0); a `#class={CLASS CODE}` fragment on it or on
  `?read-room=parts` is held for the tab and cleared from the address), and
  `?class={id}` (`&cast={production id}`) for the class page (§4.19). Every
  older name still opens, rewritten in place (`history.replaceState`) so the
  address shows the new one: `?view=listen` is Home, `?view=series` and
  `?view=browse` (with every parameter it carried) Search,
  `?view=radio` Stations, and `?view=plays` and `?view=browse&kind=plays`
  are Record. `?view=stations` and `?view=surprise` stay as they are
  (Decision 075 moved them off the nav, not off the web). This inverts the
  template's hash routes on purpose: query routes are what the path twins
  forward into. A production lives only in the browser that made it
  (PLAYS-DESIGN §6), so its routes have no path twin and no app link; a
  shared one is reached by its invite, `/invite#{token}` (§4.10a).
  - *Replaced* (2026-11-28, Decision 092): "`?view=home|browse|record|search|library`
    (Decision 075) ... `?view=browse&genre=&decade=&network=&script=1&sort=` ...
    `?view=search&q=`", two routes for one question.
  - *Replaced* (2026-11-14): "`?view=home|browse|stations|surprise|search|library`
    (Decision 068) ... `?view=plays` Browse narrowed to plays (`kind=plays`)".
- **§3.2 Every `eardrama://` link has an `https://eardrama.org` path
  twin** (`/series/{key}`, `/episode/{id}`, `/person/{id}`, `/search?q=`, `/library`),
  forwarded by `404.html`. Never change these shapes; shipped apps share
  them (DEEP_LINKS.md).
- **§3.3 One router.** `route()` reads the location and shows one
  `<section hidden>`. Focus and scroll move only on a real navigation to
  another view or URL (December 2026 audit WL-01, WL-02, WL-11, WL-12;
  `js/route-core.js`): focus goes to the view's `<h1>` and scroll to the top
  on every navigation after the first, and the `<h1>` of a page that fills
  after a load (show, episode, person) gets focus when its content lands,
  unless the person has already moved focus. A redraw of the same view
  (`update()`: a filter, a scope, a Library side, a queue move, Clear
  history) replaces the address, holds scroll, and gives focus back to the
  control the person used, or its neighbor when that one is now disabled.
  Back and Forward restore the place: each entry carries its scroll and how
  many tiles a paged grid had drawn (`history.state.y`, `.shown`). A timer
  repaint (Home's hero, Stations) draws only when what it would show has
  changed, never while a menu in it is open, and returns focus to its
  control (`paintInto`).
- **§3.4 Site pages are real paths**: `/credits/`, `/privacy/`,
  `/takedown/`, `/delete-account/`, each its own static page sharing
  `css/styles.css`.

## §4 Surfaces

- **Controls, everywhere on the web** (design audit, 2026-12-24). A hover style is drawn only under
  `@media (hover: hover)`, so a tap leaves none behind; a ghost button on a colored card (On the air, Today's
  scene) tints the card's own ink, and its words keep 4.5:1. Every button, tab, chip and row link shows a
  pressed state, one tint of its own ink. There is one disclosure mark, the chevron (Filters, Library's rows,
  Recording, Cast and credits, Automatic transcript). Gate: `tools/web_fit_design.py`.
- **§4.1 Navigation: four sections, Record among them** (Decisions 075 and 092,
  owner 2026-11-14: *"It is entirely unclear what the app is or how to use
  it easily ... Right now, it just shows as a database of old content"* and
  *"The ability/functionality for recording new Ear Dramas is significantly
  buried"*). Four destinations, **Home, Search, Record, Library**: a
  bottom tab bar on a phone, four columns from 320 px, and a sidebar from
  768 px listing the same four, nothing more (a TV has no Record). Each owns one verb (the verb
  test, Archive Watch iOS-DESIGN §12.2): Home is what is on now and where
  to start, Search finds, by word or by facet (every show with the field empty), Record is making an ear drama
  (your productions, then the plays), Library is yours.
  **Stations** is a page Home opens (its live block's "All stations" and
  the dial), and **Surprise** is a button in Home's heading row;
  both keep their URLs (§3.1) and light the Home tab. The phone's four
  reach the car's four (Continue, Stations, Browse, Downloads), which keep their own names (R17). Depth is at most two from a section: section, series,
  episode; Record, play, cast sheet; Home, Stations; a season or a Library
  section is a segmented scope, never a push. A show, episode, or person page lights the tab it was opened
  from, and Search for a direct link (design audit, 2026-12-24).
  - *Replaced* (2026-11-28, Decision 092; owner: *"Can we combine the search and browse
    functionalities? ... I don't know that we need two different surfaces/pages at all."*):
    "Five destinations, **Home, Browse, Record, Search, Library** ... Home is what is on now
    and where to start, Browse is every show by facet, Record is making an ear drama (your
    productions, then the plays), Search finds, Library is yours."
  - *Replaced* (2026-11-14, Decision 075): "Six destinations, **Home,
    Browse, Stations, Surprise, Search, Library** (Decision 068) ... There
    is no section for a content type: a stage play sits in Browse and
    Search beside the radio series, and recording is an action on its page."
  - *Replaced* (2026-10-23): "Six destinations, Listen, Series, Radio,
    Plays, Search, Library (05-design-research §8, plus Plays on
    2026-10-23, as the Apple apps carry a Plays tab, Decision 059)."
- **Home, direction A (Decision 105, owner 2026-12-26).** Binding over every Home rule below that says otherwise. Top to bottom: On the air; **Resume**, drawn only when something is half heard (30 s in, more than 45 s from the end, not finished): the most recently heard, one card under 700 wide, two from different shows from 700 and on a TV, with **History** beside it; the station dial; Start a show (chips Most downloaded, Under 15 min, About 30 min, An hour, then the genres); Today's scene; This day in radio; Most heard voices; Made here. It never wraps, scrolls, or grows. No door buttons. The cases every stack runs are `catalog/tests/golden/home_started.json`. A phone's hero window is the board's width, `min(width*2/3, max(120, screen height - 605))` tall. In the Android app, on a screen under 480 tall (a phone sideways) the window stands beside the words and is at most 208 tall.
  *Replaced* (2026-12-26): a Continue list under the dial and a By length row of their own.
- **§4.2 Home** (Decision 075; research R2 Concept B) answers what this is
  by playing it, then names the three jobs, then offers rows each filled by
  one published data rule. No sentence explains the app; no blurb; every
  heading is a verb or the name of the rule that fills it. Top to bottom (as amended by §4.2r):
  1. **The heading row**: the app's name, **Ear Drama**, as the page
     title (the tab and the sidebar say Home; the page says what this is,
     2026-11-15 review, `docs/research/design/R2-design-review.md` F1), and a **Surprise** button (icon and
     label, ghost) at its right, which opens `?view=surprise`.
  2. **On the air**: one block on the board. Its kicker always opens with
     a steady ink dot and "On the air ·" (live is ink, never red: red is
     recording only, Decision 064), then the source. While tonight's evening
     (`tonight.json`, the person's own date) is on the air, it leads:
     kicker "On the air · Tonight in 19xx", the slot on now as a grammar row (its show's
     window, the series, an event line of the episode and "N min in");
     otherwise the first genre station in `stations.json` with a playable
     slot on now, kicker the station's name, and, before the evening, a
     caption "Tonight in 19xx · Starts at 5:00 PM". Then **Listen live**
     (ink; "Listening live" while on, and pressing it pauses, as on
     Stations) and **All stations** (a ghost link to `?view=stations`).
     When neither file has anything on, the block is absent and Continue
     or Start a show leads. The live machinery is Stations' own (§4.9): the same `tuneIn`,
     the same rules (R14).
  3. **Resume** (December 2026 audit WK-10; Apple's `ResumeCard`, Android's Home resume): the first row
     on Home when an episode is half heard, above On the air: heading "Resume", one row of the show's
     window and name, the episode and the time left ("15 min left", "1 hr 5 min left", "Under a minute
     left"), a progress line, and a Play button that continues from where it stopped. Half heard is
     `API.resumeCard`: the most recent history entry with a saved place 30 s or more in and more than
     45 s from the end; finished, unstarted and a place past the end do not count. Absent when nothing
     is in progress. The Resume episode's show is drawn once: it is seeded into rule 5's `seen`, and
     Continue skips that episode.
  3b. **Continue** (`Store.inProgress`): resume rows with Play, drawn only
     when this device has history, directly under On the air. Nothing else
     on Home is personal.
  4. **No doors** (Decision 089, owner 2026-11-25: *"The find a show and record a play buttons on the Home Screen now feel very out of place with the new and improved design. I think we can remove them entirely given the updated purpose of the home page."*). Browse and Record are tabs.
     - *Replaced*: "**Three doors** ..." (Decision 075), then two quiet ones (081).
  5. **Start a show**: chips over a rail of first episodes, each tile with
     Play on it. The chips are "Most downloaded" (the `mostDownloaded`
     shelf) then each published `genreFirsts` genre by its published name,
     in the manifest's order; the chosen chip rides in the URL as `start=`
     (replaced, not pushed). A single shelf draws its heading with no chips.
  6. **By length**: chips **Under 15 min**, **About 30 min**, **An hour**
     over a rail of episodes, from the `byLength` shelves (contract §5.1,
     one per band; `length=` in the URL). Absent while the manifest has none.
  7. **Record a play: Today's scene**, drawn between Start a show (item 5)
     and By length (item 6): the 2026-11-15 review (F4) moved it up from
     below both listening rails, out of a newcomer's first two screens, and
     it parts two rails that often open on the same shows. One card on the
     drama board. The title block (kicker "Today's scene", the title in the
     page-title type, an event line of author, "N voices", "About M min")
     links to the play page. Under it, **the opening** as a page on the
     print ground: the play's first four speeches, each its role's name
     (caption, strong) over its said words (at most three lines), a 3 px
     rule in the part's hue at its left (`PlaysCore.partHue`). The words are
     the play's own (`PlaysCore.openingOf`); no caption, no blurb. Wherever an
     opening is drawn (here, a play tile's window, a play page's head), **verse
     keeps its printed lines**, a turned-over part indented, and prose keeps
     none (B15b, 2026-11-24): the reader's own detection (`ReaderCore.verseRows`,
     `isVerse`; PLAYS-DESIGN §2.7 rule 10), never a second one; the voice is
     still given the words in one piece. A text whose breaks were lost before
     the app sees it is prose everywhere, the reader included. Then one
     button row: **Try a line** (ink, the microphone icon) begins a
     production for the voice that answers (the second speaker of the
     opening, else the second part, `Studio.begin`, which reuses this
     browser's production of the play when there is one) and opens the
     studio in the reader on that part's first line
     (`?read=&production=&part=&line=`), where the cast's device voice reads
     the line before it, signed in or out (Decision 079: the first take needs
     no account; signed out with another production already holding a take,
     the press opens the account sheet over "A second ear drama needs an
     account." with its two ways on instead, §4.10d item 9; a class's work never counts); **Hear it** (ghost) reads the opening aloud, live,
     in the cast's device voices (`StandInVoice` over the play's one cast,
     `CastUI.castFor`), lighting the speech being read, and becomes
     **Stop**; it pauses the player, keeps no sound, stops on any route
     change, and is absent when the device has no voice or the script did
     not load; **Read** (ghost, §4.16). The play is
     `PlaysCore.todaysScene(plays, date)`: `todaysPlay`'s hash over the
     scene pool (two voices and at most 20 minutes; else two or three voices
     and at most 30; else every play), so every device reading the same
     library on that date shows the same scene, and `todaysPlay`'s golden
     cases still hold. The script is fetched for the card; if it fails, the
     card draws from the index row's `opening` and Try a line fetches it on
     the press. Under the card, **Open parts**: shared productions someone
     else directs that this signed-in person belongs to, each with a
     speaking part still open, as rows ("N open parts": speaking parts only,
     never sound effects or stage directions,
     `PlaysCore.openSpeakingParts`), at most five, drawn only when there are
     some. A person's own unfinished production is never here: it belongs
     to Record's Yours (§4.15). Not on a TV.
     - *Replaced* (2026-11-15, design review): "**Today's play**, one play
       board ... with **Record this** (ink), **Read** and **Parts**", picked
       by `todaysPlay` over every play, drawn after By length. On the day of
       the review it offered a newcomer a 175-minute, 12-voice Jonson, as a
       board of bars with no word of the play on it.
     - *Replaced* (2026-11-14, owner): "**Open parts**: this browser's
       productions with a part still open" (it listed the person's own
       productions, and counted sound and directions as open parts).
  7a. **Made here, leading** (Decision 079, owner 2026-11-15, R2 review Q3):
     while there are finished ear dramas and fewer than six, item 10's row
     is drawn here, directly above Start a show,
     and not at the end: the first proof of what an ear drama sounds like
     sits where a newcomer looks first. At six or more it returns to item
     10. The row, its tiles and "All" are item 10's; nothing else changes.
  8. **This day in radio**: the day board and the night picked on it
     (§6.4c), unchanged, moved down.
  9. **Most heard voices**: the faces rail (`voices`), "All voices".
  10. **Made here**: finished ear dramas, newest first, each its tile, "All";
     absent when there are none; drawn at item 7a instead while there are
     one to five.

  The footer's site links leave Home (§4.8). **States** (§7.1): each row
  is its own box with its own loading, empty, error, and offline state, so
  one file failing never blanks Home. On the air shows its spinner, then
  the block, or nothing when nothing is on, or the problem line with Try
  again; a shelf row whose ids do not load says "This did not load." with
  Try again in its own place; offline, each row that needs the network says
  "You are offline."; a row whose rule yields nothing is absent (no empty
  shelf on Home). Following stays in Library (§4.7). `tools/web_fit_home.py`
  shoots Home at 320, 375, 390, 430 and 1440 px, light and dark, and fails
  on a door row or button row that wraps apart, a word broken inside
  itself, or a sideways scroll.
  - *Replaced* (2026-11-14, Decision 075): "Continue listening (this
    device), Following, then the manifest's `listenShelves` in its order
    ... `mostDownloaded` is "Most downloaded" ... each `genreFirsts` is an
    episode list headed by the published genre name"; Home opened on the
    day board, with no Play and no way to record.
- **§4.2r Home reads as one thing** (Decision 081, owner 2026-11-19: *"the home screen ... still
  reads like a long list of items that feel unrelated ... The goal is to have the home view feel
  more cohesive and inviting from the moment that you open the app."*; ruling: "Home: all of R3a
  §4.1"). Binding over the item list below wherever they differ; research
  `docs/research/design/R3a-visual-cohesion.md` §4.1-4.2. Built in Round 3 V5.
  1. **One lead object.** On the air (item 2) is the hero: the board of the show on the air, full
     column width, its window at tier L (the show's picture, else its label with the evening's
     year ticked on the dial, §6.4r), the kicker "● On the air · Tonight in 19xx", the show's name
     in page-title type, the event line (episode · N min in), **Listen live** (ink), **All
     stations**. Nothing else on the first screen is as large. When nothing is on, Continue or Start a show leads.
  2. **The dial under the hero.** The eight genre stations (`stations.json`) as one row of S-tier
     labels, each on its genre's board with the genre's name and what is on now as a caption;
     a press tunes in. It takes over the Listen door's job.
  3. **No doors** (Decision 089, 2026-11-25; was two quiet ghost buttons). Nothing on Home repeats
     a tab.
  4. **One art system in every rail.** Every window on Home is a graded picture or a label, the
     show tile's 200-unit window in every rail (Start a show, By length, Stories in parts, Made
     here): one size, one rhythm.
  5. **A show at most once per Home.** Rows are drawn in order and a series already shown higher
     up is skipped; no rail opens on the show of the rail above. Deterministic from the
     published shelves and their order, the same on every platform, and named in the catalog
     contract beside `byLength`.
  6. **Two inks per screen.** The day board's stacked chart (item 8) draws its bars in onBoard
     with the genre marks only in the legend keys (or moves whole to Browse); Today's scene
     (item 7) is a **wide card at the grammar's size**: the drama board as the window (the script
     page), and title, author, voices and minutes beside it on the page ground, not a full-width
     slab.
  7. **Rhythm L, S, M, L, M, S**: hero (L), dial (S), Start a show (M), Today's scene (L), By
     length (M), voices (S), This day in radio (L), Made here (M). Never two L objects adjacent;
     at most one L per screen height at 375 px.
  8. **Framing from data only.** Headings stay verbs or rule names; a rail's facts come from data;
     the hero's era is drawn (the dial tick), never written. No blurbs, no "Because you listened".
  `tools/web_fit_home.py` gains two checks: the hero is the largest window on the first screen,
  and no rail opens on the show of the rail above.
  **First screen on a phone (device pass, 2026-12-25; binding on every phone, over "full column" below and in the
  platform docs).** Both of the hero's actions stand above the tab bar without scrolling, Resume showing. The hero's
  window is a square no larger than the screen's height less what the screen holds besides it (web 560 px, Android
  600 dp, iOS 660 pt), never under 120, centered on the board; a picture in it is cropped toward its face (§6.4), and
  the label disc shrinks whole. Beside the words (tablet, desktop, TV) nothing changes.
  **As built (Round 3 V5, 2026-11-19).** The hero's window spans the column on a phone (the board's
  top, square, tier L from 320 px) and is 320 px beside the words from 600 px; its label is the
  series' with the evening's year (a station's: the broadcast's year) as its one tick. The event
  line's title is the episode's, unless it still carries an upload's catalog number or identifier
  (`API.uploadTagged`), when it is the broadcast's date, composed from the record (raw upload text
  never shows, AGENTS.md). The dial is a 56 px station label per genre (tick: the year of what it
  has on), the genre's name, and the show on now as one muted line; it scrolls on a phone and
  is eight equal columns from 768 px; a station with nothing on is shown dimmed and does not
  press. Order: hero, dial, Continue (personal, so outside rule 5), Made here when
  it leads, Start a show, Today's scene, By length, Most heard voices, This day in radio, Made
  here. Rule 5 is `API.homeShows(episodes, seen)` over the hero's show, then Start a show's and
  By length's first-drawn chip; a show has two keys, its series and the show part of its episode id
  (the catalog does not always keep them equal: `lightsout|1945-09-01` is series `lightsout1945`), and
  an episode is kept only when neither is seen, so the first shelf in the order below (hero, Start a show,
  By length, the night) keeps the show and every later one skips it; then the night's tiles (which only skip); a chip pressed later
  skips the rows above it and nothing else. Today's scene: on a phone the title block, the
  drama board holding the opening, then the buttons; from 600 px the board (320 px) at the left
  and the words and buttons beside it. The day chart's bars are muted ink, the chosen year's in
  text, and the genre key is gone (a key to one ink keys nothing). Checks (each seen to fail):
  no doors (Decision 089); nothing on the first screen (812 px on a phone, 900 wide) is as large as the
  hero's window; no rail opens on a show the row above shows; no show twice (hero, rails, night
  tiles); at 1024 px and wider the scene's board is at most 60% of the column; On the air never
  shows a `#NNN` upload tag, against a fixture that gives every slot a raw title (`fx.html`).
- **§4.3 Browse is Search with the field empty** (Decision 092; was a section, Decision 068). With no words in
  the field, Search (§4.6) lists the radio series. The
  plays moved to Record (§4.15, Decision 075); a play is still found by
  Search. Its filters are visible controls in one row under the field and the scope bar (Shows | Voices | Ear dramas), as Archive Watch's
  chips (its iOS-DESIGN §4.2a): Genre, Decade, Network, "Has a script",
  and Sort. The field stays on all three scopes; on Ear dramas it narrows the
  loaded ear dramas by title and author, "No matches for ..." answers a miss, and with none finished yet
  the one way on is Record a play. A series is in every decade it was on the air, first date through last (no last date: the first's
  decade alone), as Apple and Android count it; the decade by genre field counts the same way (`API.decadesOf`).
  *Replaced* (2026-11-28): the web counted a series only in the decade of its first date, so 284 runs that
  crossed a decade (Gunsmoke, 1949 to 1961) were missing from later decades here and present in the apps. Sort is Most downloaded (the default), A to Z, Most episodes, and
  Oldest first. Most downloaded is the published `downloads` (contract §3.3):
  counted series first, most downloaded first, then every row without a
  count by `sortName`; its heading "Most downloaded first" is true now that
  every row is a series; a catalog published before the field has no
  counts, so Popular is A to Z. The URL carries `sort=` only when it is not
  Popular. Each facet's counts are computed against the other facets'
  selection, so no offered choice yields zero rows (§10.5). The real count
  is shown. "Has a script" narrows to the series with an episode whose
  Detail row carries a `script` (contract §3.1).
  - *Replaced* (2026-11-28, Decision 092): "**§4.3 Browse** (was Series, Decision 068) lists the radio
    series", a section of its own at `?view=browse`, whose filters stood without a field.
  - *Replaced* (2026-11-14): "lists radio series and stage plays together
    ... Kind (Any kind, Series, Plays) ... A play has no count, so under
    Popular it sorts after every counted series", which headed a list of
    plays "Most downloaded first" though no play has a count.
- **§4.4 A series page** lists its episodes oldest first, every row
  leading with its air date in tabular figures (R1). Seasons are a
  segmented scope; undated episodes are their own scope. The action row
  leads with one ink **Play** (WL-13, `API.showPlayTarget`): **Resume** the
  show's most recently started episode, else **Play next** after the last
  one played, else **Play** the first dated recording; its accessible name
  carries the episode and date. Follow and Share follow it.
- **§4.5 Episode detail** shows the series, the title, the date, one
  caption line of facts (a full date on the episode page carries its weekday), Play, queue, Share, the cast and credits, the
  recordings, and the rights line. **Record this** (outline, beside Play;
  Decision 075, was "Start an ear drama") joins the actions when the
  Detail row's `script` names a script in this browser's castable file,
  never on a TV. With no such script and a `transcript`, **Cast this episode** (the screen is titled **Cast by ear**,
  one name with Apple's; December 2026 audit I027) opens `?cast={episode id}` (§4.22),
  once that page is sure to open. The door's words are **Cast by ear**, with the voices mark, so it cannot be
  read as sending to a TV. A missing episode, show, or person has the heading "Not found" and a Search link; a
  missing ear drama offers Record a play, and a broken invitation Enter a code. A single recording is drawn
  without a choice. Every part draws only from
  data, and a part with no data is absent, never a placeholder:
  - No title: the episode's number names it ("No. 90"), else "Untitled";
    an id never reaches the screen.
  - No date: "Undated" opens the facts line, and no date line is drawn.
  - No network, no credits: the facts line and the credits section
    simply omit them.
  - A recording with no archive.org identifier shows its format and no
    Source link.
  - Copies of one broadcast are versions under Recording(s), the first
    being the default (R5).
  - **The transcript (R16, DECISIONS 058)** is a closed `<details>`,
    "Automatic transcript" (the label on every platform), under the
    actions, drawn only when the Detail row's `transcript` is set (the
    gate passed, contract §4). Opening it fetches the text from that
    archive.org URL through `API.transcript`, never a copy of ours; its
    states are `stateBox`'s (§7.1). The text is plain, selectable, one
    sentence a line, at the body size in a 68ch measure. `#transcript` in
    the URL opens it: the player's "Automatic transcript" link, shown
    only for an episode whose Detail carries one, lands there (§3.1's
    route, plus a fragment, never a new route shape). Measured
    2026-10-22 in headless Chrome from `http://127.0.0.1`: the fetch
    followed archive.org's 302 to the storage node, which answered 200,
    `access-control-allow-origin: *`, `text/plain; charset=utf-8`.
- **§4.5a The words follow the voice** (B19; C8, speech leads; R3e: *"Timing comes from the source, never from a
  guess"*, and Apple Music *"stops following when the person scrolls"*). The rules every platform keeps; each platform's
  doc says only where they are drawn. Golden: `catalog/tests/golden/transcript_follow.json`.
  1. **Times** are archive.org's `.vtt` beside the shown `.txt` (`API.transcriptCues`). Its cues are the lines. A line is
     lit, never a word. A missing time is never guessed: with no times, or when they cannot be read, the transcript is
     the plain text above, and no note says why. It stays "Automatic transcript" and behind its gate.
  2. **Lit** is the last line whose start has come: a gap keeps it, a seek back moves it, before the first there is none.
  3. **Only the copy the words were read from** (the same archive.org item and file name) is followed. On another copy
     the text stays still and a line does nothing. Another episode, or nothing playing: nothing is lit.
  4. **The lit line is kept in view** inside the transcript, which scrolls; the page does not. It is tinted
     (`surface-alt`) with a `primary` bar, never color alone. The person's own scroll or swipe stops the following, and
     **Back to the line** returns.
  5. **A line pressed plays from its start**: a seek when this copy is on the player, else the episode's default copy.
     The lines are one tab stop (Up, Down, Home, End, Enter). Selecting text does not play. Nothing is announced.
  6. **On a TV** the reader is paragraphs of four lines, each a focus stop, lit and followed by paragraph; Up or Down is
     the person's scroll. Now Playing's options row carries **Captions**, off by default and remembered: the line said
     and the one after it, under the picture, only on the copy the words were read from. No times: no Captions. With
     captions on the picture gives up height, and on the web TV the two lines hold at the panel's top as the remote walks
     down.
- **§4.6 Search** (Decision 092; December 2026 audit P12) **pages every section it counts**: People and Plays show
  8 and 30 rows and then **Show more**, and the Voices scope searches the whole people index with words in the
  field (the published most-heard list only while it is empty). It is one page: the field, then the scope bar (Shows | Voices | Ear dramas;
  the scope bar is not drawn on a TV), then the filters
  (Genre, Decade, Network, Sort, Has a script, §4.3), then the body. With the field empty the body is the
  faceted list of every show (§4.3). With words in it the body is the results below, and the filters
  narrow them: **Shows** (the shows only, five episodes or more, H3 of the December 2026 audit) by the series' genre, network, decade and script and ordered by Sort,
  then **Single recordings** (a series of fewer than five episodes, `API.partitionShows`: three rows and Show more,
  or eight when no show matched), so a show always comes before a single with the same words in its name; the
  episode sections (Aired, Episodes, Automatic transcript) by their series' genre, network and script
  and by the episode's own air date's decade; **People, Plays, Characters, Lines and Your scripts leave
  while any filter is set** and return when it is cleared (a filter cannot describe them). Facet counts
  are computed against the query's series matches and the other facets (the `browseFilter` rule), so no
  offered choice yields nothing; "Has a script" and the decade of an episode that no show matches still
  count only shows. On Voices the field filters the list by name; on Ear dramas the field and the filters are
  not drawn (the list is paged from the Worker). The query and the filters are one address (§3.1).
  Series search is word-prefix over the projection's term files,
  debounced 180 ms, series first, then people (§4.14, from
  `search/people/`, most episodes first, eight shown with the total), then
  plays (B31 §3.3: **Plays**, word prefix on the title and author; **Characters**, a role's printed name from
  the library's `characters.json`, each row the play with "Role · N lines · author", most lines first; **Lines**,
  the plays with one speech line holding every word of three letters or more, from the library's `search/lines/`
  shards intersected at the line, rarest word first (a whole word where the shards hold it, else a prefix; a library
  without them falls back to the plays that say every word, `search/said/`), then those lines checked in the script:
  a line must hold every word of the query, and when any line holds the exact phrase (case and punctuation aside)
  only phrase lines are shown. Scripts are read once and not kept, a play whose title or author holds the words
  first, then the plays with the most such lines, within about 1.6 MB a press (about 2 MB with the shards;
  `tools/web_fit_plays.py` fails a search over 2.1 MB); **More lines (N plays)** reads the next batch. Each row is
  the play, "Role · author" and the matched line, italic, verbatim; it opens the reader at that line. The client never builds an index of its own;
  not on a TV; *replaced* 2026-11-26: "word-prefix on the title and author of `castable-scripts.json`"),
  then **Your scripts** (own scripts on this browser whose title matches, as Record's rows; a search
  that finds no play and no own script offers **Add a script**, not on a TV),
  then "Aired {date}" when the query names an air date (contract §3.4,
  `search/dates/`, oldest first, narrowed by the other words), then
  episodes paged 30 at a time, then **Automatic transcript** (`search/said/`,
  every word of three letters or more said in a shown transcript, less the
  episodes above), paged 10 at a time; each of its rows is the episode row
  plus the line where the words are said, italic, verbatim from the text at
  the Detail row's `transcript`, and the row stands alone when that text
  does not load. The query is mirrored to the URL. The client never builds
  an index of its own from fetched transcripts: it would search only what
  this browser happened to open.
  - *Replaced* (2026-11-28, Decision 092): "**§4.6 Search** is word-prefix over the projection's term
    files, debounced 180 ms, series first ...", a page that was only a field, with no scope and no
    filters, beside a Browse that was only filters.
- **§4.7 Library** (Decision 087, owner 2026-11-23: *"Most people we exclusively use this app for
  listening, so let's do option B to make it easier for them to use the app that way."*). One scroll:
  the heading, a two-way segmented control **Listening** | **Making** (`#library-sides`, buttons with
  `aria-pressed`), the chosen side, then the foot. Listening is the default; the last side chosen is
  kept in this browser (`localStorage` `ed.library.side`, read and written in try/catch, so a blocked
  store just means Listening). `&side=listen|make` chooses a side in the address and is remembered.
  On a TV (`html.tv`) there is no control and no Making side.
  - **Listening**, in order: **Up next**: the started episodes (`Store.inProgress`, each with its
    progress bar), then the queue in the person's order (`Store.queue()`, an episode already started
    shown once), each queued row keeping Move up, Move down and Remove. Five rows; when there are
    more, the heading carries **All N**, which opens the whole list (`&list=upnext`). Up next is a
    view over the two stores, never a store of its own. **Shows you follow**: the followed shows as
    show tiles on a rail (`shelf()`). **History**: one line with its count ("42 episodes"), opening
    `&list=history`, where the whole history is drawn, each row with its own Remove, then Clear history (which asks first and says
    whether the clearing reaches the account's other devices). No
    Downloads line: the web downloads nothing (Decision 071).
  - **Making**, in order: **Waiting on you**: each class seat this browser holds (§4.20), one line
    with the seat's name, opening Your parts. **Productions**: this browser's productions and the
    shared ones it has not opened (`PlaysShare.libraryRows`) grouped by play (the script id), one row
    per play: its title, then "N productions · newest {state}" or, for one, its own state ("18 of 166
    lines recorded", "Recorded", "Shared"; "Finished" is retired, §4.10d item 7). A play with one production opens it; with several, opens
    `&productions={script id}`, that play's productions newest first, each its state and its date ("Shared · Nov 22, 2026"), since they share a title. **Marks**: one line, "In 3 scripts",
    opening `&list=marks`, one row per script with marks, each opening the reader. **Classes**
    (signed in): one line per class; a class the person teaches opens its class page (§4.19), one
    they belong to opens Your parts. Make a class lives at Record's class door
    (§4.15 item 4), not here; a class is joined by its code under Record's Join with a code (§4.15 item 0).
  - **Empty**: a section with nothing is **absent**, no header and no caption. A side with nothing at
    all is one sentence and one button: Listening "Episodes you start, queue or follow wait here."
    with Search (2026-12-20, Decision 101: was Browse, a place Decision 092 removed); Making "Plays you record, parts you take and classes you join wait here." with
    Record a play.
  - **States**: Listening reads this browser's storage, so it has no loading or offline state; a tile
    or window whose picture does not load draws its title block. Making reads the play store and,
    signed in, the Worker: a spinner in the side's place while it loads; a store that fails to open is
    the problem box with Try again in the side's place; a Worker list that fails leaves the local rows
    standing.
  - **The foot** (both sides): an `h2` "Account and preferences", then one group of rows, in this
    order: **Account** (§4.11), **Voices** (a `<details>` whose summary is "Voices" and its state,
    "Better voices · 1.0×" or "Device · 1.0×"; opening it mounts the full Voices controls in place, §4.11a),
    **Listen together** (§4.12), **Export my data** (opens to Everything and History (CSV)), **Clear this device**
    (its own row, a trash mark, the error color), and **About Ear Drama** (a
    `<details>` holding the site pages: Credits, Privacy, For schools, Security, Take-down requests,
    Delete an account). Library therefore draws no site footer of its own (§4.8).
  - **Wide** (from 1024 px): two columns, the side on the left and the foot on the right.
  - `tools/web_fit_library.py` shoots a new person and a heavy person, both sides, light and dark, at
    320, 375, 390, 430 and 1440 px, and fails on a wrapped button, a sideways scroll, an overflowing
    tile name, an empty section that drew a header, an empty side without exactly one sentence and
    one button, a heavy side that drew nothing, more than five Up next rows, or Voices open when the
    address did not ask for it.
  - *Replaced* (2026-11-23, Decision 087): "Library = the account row (§4.11), then one segmented
    scope ... Continue, Queue, Following, History, and Ear dramas ... an empty section is one caption
    that says what it would hold, and the Browse button".
- **§4.9 Stations** (was Radio, Decision 068: *"collections of ear dramas
  should be stations"*) = the stations row, then Tonight's schedule.
  **The stations row** (R10, contract §8) lists Tonight in 19xx first, then
  each genre station `stations.json` publishes, one row each: the station's
  name (the genre's name from data), what is on now (series, then title), and
  "Listen live" ("Listening live" while on; pressing it pauses). Outside the
  evening Tonight's row says "Starts at" or "Ended at"; before the evening the row
  itself leads down to tonight's schedule. A genre station whose slot on now is withheld says when it is next on
  ("Next at 1:30 PM" and the show), or "Off the air", and offers no Listen live. A genre station joins its
  slot on now where the clock stands and plays each later slot at its own
  time, under the evening's live rules (R14), for at most twelve hours from
  tuning in; its episodes are fetched only on tune-in. With no stations file,
  Tonight stands alone. **Tonight's schedule** is the evening `tonight.json` publishes
  for the listener's own calendar date (contract §8), as the night's
  schedule; an evening shows whenever any of its programs survives
  (Decision 067). When the day offers other published years (`years`), a
  native "Year" select beside the heading picks one: that year's whole
  evening on tonight's clock, and picking ends listening live. Each slot shows its local time with the original Eastern time
  beside it as a fact ("7:00 PM ET" alone where the two agree), and the
  slot on the air is marked on the one clock, read from the file's UTC
  instants (R10). A surviving slot links to its episode and plays from
  its start; "Listen live" joins the slot on the air where the clock
  stands, and each later surviving slot starts at its own time. A pause,
  another episode, or the sleep timer ends listening live, and so does
  the last slot: nothing plays after the evening (R14). A gap is drawn as
  a gap (R9): its time, its length, the catalog series name only where the
  file sets `known_series` (the listing matched a series), and "Not
  surviving" (or "Not in the catalog" for a recording this projection does
  not serve). The newspaper's printed text is never drawn (Decision 067); the
  file no longer carries it. The listing is credited in one caption line linking
  the page it was read from. No evening for today is the empty state.
- **§4.10 Ear dramas: pass the phone** (`docs/PLAYS-DESIGN.md` is binding on
  what the feature does; this rule is how it looks on the web). Code:
  `js/plays-core.js` (the script, production, relay, timeline, and audio
  math, mirroring `apple/Core/Plays`), `js/plays-store.js`,
  `js/plays-voice.js`, `js/plays-audio.js`, `js/plays-worklet.js`,
  `js/plays-session.js`, `js/plays-ui.js`; tests `js/plays.test.js`.
  - **Not on a TV**: the smart-TV layer (`html.tv`) hides every way to
    start an ear drama (the Record section, the plays in Search and
    Surprise, Home's Record a play row and door, and Library's Ear
    dramas), as Android TV does; TVs play back only (research 08 §5).
  - **Record is their section** (Decision 075, §4.15). The plays are
    Record's library and rows in Search (§4.6), Today's scene on Home
    (§4.2), and a pick on Surprise (§4.13); a person's productions lead
    Record and stay in Library's Ear dramas (§4.7). Each play shows its
    title, author, part count, and its rights evidence claims verbatim,
    each linked to its source, and the source's name linked, read
    generically from `data/plays/castable-scripts.json` through
    `API.castableScripts`. Nothing on it is written by the app. The Pages
    deploy copies the file into `data/plays/` (`catalog-publish.yml`);
    locally, copy it into the `data` link's `plays/` folder.
    - *Replaced* (2026-11-14): "**No list of its own** (Decision 068). The
      plays are rows in Browse and Search (§4.3, §4.6) and a pick on
      Surprise (§4.13)".
    - *Replaced*: "**The list** (`?view=plays`): "Your plays" ... then
      "Plays you can cast"."
  - **A play** (`?play=`; D3-6, §4.10b; B31 §3.5): the head board (the window by §6.4r's play window rule,
    title page and author portrait allowed here; the board the form's, else neutral; kicker "Stage play ·
    Comedy · One act", each word only when the record says it; the author with the years the record carries,
    "Attributed to" when the record's author is the catalog's dubious one, the record's year when it has one,
    "N voices", "About M min"; never an age rating, Decision 067; the cast fingerprint in the mark slot), "Record this" (ink; Decision 075, was
    "Start an ear drama") and "Read" beside it (§4.16, any person, no account), its parts
    as part cards largest first (directions and sound are parts too), then for a library play **Scenes for two
    voices** (its scene cards, when any), **Same voices and length** (the rule as the heading: within one voice
    and 15 minutes, closest first), **More by** the author's surname (All when the catalog publishes the author's
    collection), each absent when empty, then the rights line.
    Casting replaces this page in the history with the cast sheet, so the
    depth stays two.
  - **The cast sheet** (`?production=`; D3-6, §4.10b): the head board
    (kicker "Ear drama", "N of M lines recorded"), Listen through, one
    optional "Recording as" name field (Invite sends it as the director's name when
    Invite's own name field is empty, walk WT-03), and the part cards, each with its
    state ("Pat · 12 of 44", "Pat · recorded", "Device voice", "Left
    silent"). Every open or silent part offers "Take part" whatever else is held;
    the largest open part's button is ink, the others `btn` (C7, owner 2026-10-23: any order, largest suggested);
    sound and directions may "Leave silent"; a held part offers Record (it opens the studio at the part's first line with no take here or on the Worker, so one who takes a part over goes on from where it stands, walk WT-04) and "Put down",
    a done one "Record again" (§4.10d item 1). The name field stays while any part can be taken.
    A refusal is one line in the error color. Below: Listen through, any time (§2.6, C5), with no heading
    above its button (it said the same thing twice): until every
    speaking line is human, one Listen through / Stop button runs
    `ListenThrough` (`js/plays-session.js`), the current line shown as the
    teleprompter draws it, labeled "Device voice" when `speechSynthesis`
    reads it; once complete, the rendered mix in its own `<audio>`, and
    Export beside it at any time (it renders the mix if needed). Then
    Discard unused takes, Delete ear drama (asks first).
    - *Replaced* 2026-12-18 (§4.10d items 1, 7 and 11): "Every open part offers "Take part" while no part
      records", "a finished part offers "Open part" only while no part records", the Export button, and
      the words Discard unused takes and Delete ear drama. Parts are never locked by one another; a
      Recorded play leads with Play, Share and Save a copy.
    - *Replaced*: "Only the relay's next part offers "Take part" ..." and
      "Listen through (§2.6, C5: offered only when every speaking line has
      a human take), Export once finished".
  - **The voices on the cast sheet** (Decision 076 S2; PLAYS-DESIGN §2.8 is
    binding; owner 2026-11-14: *"The virtual voices who play the different
    parts should also be intuitive."*). Every part no person holds (open,
    or Left silent) shows its **voice chip** in the status slot, under the
    dashed ring: a quiet button with the voice's own name ("Samantha",
    "Daniel (Enhanced)"), "Not read" for Stage directions and Sound effects
    until given a voice, then any speed or pitch off normal, muted ("1.2×,
    pitch −1": auto-cast's second round on a voice is pitched, and the chip
    says so), and the warning glyph before the name when the cast voice is
    not in this browser and the auto-cast one reads instead. A part nobody
    cast reads its **Default** (Decision 086, §4.11a) and its chip says
    "Default" after the name, wrapping under it in a narrow card.
    A held part shows its performer as before. The chip opens the **voice
    picker**, a `<dialog>` (full screen on a phone, a card from 600 px, the
    reader's sheet): the part's name; the missing-voice warning when there
    is one ("Ava is not in this browser."); **Speed** and **Pitch**, each a
    − value + stepper (speed 0.5× to 2× by 0.1, pitch −5 to +5 steps of
    0.1); then **Default** (a radio naming the voice the Default reads now;
    choosing it drops the part's choice), and for directions and sound "Not
    read"; then **Downloaded**, the Kokoro voices once here (Decision 086 puts
    them above the device's, as the Default pool does); then **On this device**,
    the browser's local English voices
    (`localService`; never an online voice) best first: names carrying
    Premium, then Enhanced, Natural or Neural, then the person's own
    language, the default, the name (`VoiceCast.systemVoices`). Each row is a radio (the
    voice's name, its accent in words beside it as a caption, "US English"; novelty voices are left out) and a Hear
    button that reads **this part's first line** in that voice, live and
    unrecorded (`StandInVoice.speakAs`). Choosing is kept at once; there is
    no Save. A voice the browser names only by its
    locale ("English United States 2", `en-US`) reads "US voice" (never an engine code: the web cannot measure, so one would stay for good), or Android's
    "Low, warm · US" where its id carries one of Google's eight US codes (§2.8 rule 12; nothing
    is measured on the web); a person's name stays; duplicates are listed once (`VoiceCast.label`). No voice at all, on the part's cast
    sheet: "No voice on this device. Recording still works." (a student cannot change the browser's voices, so no settings hint; Library's Voices keeps "This browser has no voice on this device."). **Recast all** (every part
    back to its Default) sits with Discard unused takes and Delete ear drama,
    and, while this browser can run Kokoro voices and they are not here, one
    quiet **Better voices** (a ghost button opening Library at Voices, §4.11a);
    the reader's and the studio's Voices list carry the same one offer. The cast lives in this
    browser only (`localStorage` `ed.cast`, keyed `p:<production>` and, for
    the reader, `s:<script>`; newest 80 kept; only the person's choices are
    written, never the Defaults), is never synced or shared
    (Q8), and leaves with Delete ear drama. Voices arrive late in Chrome
    (`getVoices()` is empty until `voiceschanged`): chips draw once the list
    lands, and auto-cast waits for a non-empty list. Code:
    `js/voice-cast.js` (the model, auto-cast, fallback, storage; no speech
    API), `js/cast-ui.js` (chip, picker, the reader's Voices list), and
    `js/plays-voice.js` (the only file that touches `speechSynthesis`).
  - **Recording** (`?production=&part=`): signed in or out (Decision 079;
    *replaced* 2026-11-15: "signed out, the page says "Recording needs an
    account." with a Sign in button ... and nothing else"), before
    anything, the headphones refusal. The web cannot see the audio route (Safari lists no
    outputs, and Chrome's labels name devices, not the route in use), so
    the page says "Headphones on" over "This browser cannot tell whether
    they are on." and Start recording stays disabled until the person checks
    "My headphones are on", every session (PLAYS-DESIGN §4.3). Start
    recording asks for the microphone then, never earlier
    (`getUserMedia`, `echoCancellation: true`, `autoGainControl` and
    `noiseSuppression` off). Then five seconds of room tone with a
    countdown, then the recorder in one of three modes (§4.10b). Done with
    this part is enabled when every line of a speaking part has a take.
    Leaving the page ends the session and stops the microphone.
    (*Replaced* 2026-12-18, §4.10d items 3, 5 and 6: the headphones checkbox every session, five seconds of
    room tone with a countdown, and Done with this part. One microphone check a page load; a part is
    done by itself.)
    Since Decision 076 S3 all of this happens in the reader's studio
    (§4.16 item 14): `?production=&part=` opens it.
    - *Replaced*: "then the teleprompter: the cue line ..., one record
      control, previous and next, Run-up, Hear it read, the device voice's
      speed, Keep".
- **§4.10b Making in direction D: three recording modes** (D3-6, 2026-10-30;
  owner ruling 4, 2026-10-29: *"One option should let you record and have
  the other parts play (either human voices or generated voices for parts
  that haven't been taken yet) and it should play right through with your
  opportunity to record your part as it shows up naturally within the Ear
  Drama script. Another option should allow you to record each line
  individually or re-record any lines again by tapping them and
  re-recording. Another option could be a "wait for tap" to advance
  through the script as you are describing."*; PLAYS-DESIGN §2.4).
  - **A play is a board.** Every castable script stands on the drama board
    (scripts carry no genre; the genre is never named), with the title
    block in its window and the **cast fingerprint** (each speaking part's
    share of the lines, largest first, in onBoard, told apart by 1 px gaps)
    in the mark slot: the play page, the cast sheet, Browse's play tiles
    and Search's play rows. Picking a play is never a list of plain text.
  - **A part has a hue**: the seven largest speaking parts take the seven
    marks in a fixed order (`PlaysCore.partHue`, golden on every platform);
    the rest, and directions and sound, stand on neutral. A **face** is a
    filled circle on the mark with the performer's initial, or a dashed ring
    with a wave for the device voice (never a face, §5 rule 3), a check
    when the part is recorded. A part card is face, name, "N lines", a
    presence strip (24 bars across the script), who holds it, its action.
  - **The recorder's fixed slots**: the top (close, the part over the play,
    "K of N" kept), the strip (one cell per line: kept in the part's hue,
    flagged in the warning color, current in ink, red while the microphone
    is open), the mode control (a native radio group styled as segments:
    Run through, Line by line, Step; disabled while a cue plays, the
    microphone is open, or a run is on screen), the two nearest partners
    with who each is heard as, the scene, the dock. At 1100 px and wider,
    "In this scene" (faces) on the left and this line's aids and the keys
    on the right.
  - **Your line's box** is your part's board with its one on-board color;
    a dashed red edge and "Next" while the cue plays, a solid red edge and
    "Recording 0:03" while the microphone is open. The cue card is the
    surface; the playing speaker's face takes an ink ring, never red.
  - The round control wears its name under it in caption type ("Record", "Record from here", "Stop", "Cancel", "Pause").
  - **Step**: Previous, the round red Record, Next; the take's review is
    Again (red dot), With cue (blue), Keep (ink); Keep lands on the next
    line, ready (it does not play its cue). Aids: Run-up, Hear it read, the
    device voice's speed.
  - **Run through**: the round red Record labeled "From here" (its name and tooltip "Record from here") starts the
    run at the line on screen; the play plays from that line's cue (human
    takes, the device voice live), the microphone opens on each of your
    lines and the line-end detector closes it; the dock is ink Pause, red
    Stop while the microphone is open (both end the run), and "N taken".
    The review lists the run's takes (each played with its cue, Again on
    any), then Discard the run (blue: its takes and files are deleted, each
    line back on its earlier take) or Keep N takes (ink).
  - **Line by line**: every line of the part with "Take N" or "Not yet";
    tapping a line opens it in place under its cue, with Record (red) and
    Cue (blue). The arrow keys move the selection.
  - Keys: Space records, stops, or pauses; Return keeps; R records again;
    the arrow keys move by line. Rendered at 320, 375 and 1440 px, light
    and dark, with fake audio (`tools/webdrive.py`, muted); no button row
    wraps, nothing overflows (2026-10-30).
  - **Capture is an AudioWorklet writing PCM**, not MediaRecorder: the
    line-end detector reads 20 ms frames as they arrive, the kept window
    (onset less 250 ms to end plus 250 ms) is cut from samples, and every
    browser yields the same PCM, where MediaRecorder gives Opus in WebM
    or AAC in MP4 by browser, lossy and needing a decode to trim. Takes
    are resampled to 48 kHz with an `OfflineAudioContext` and kept as
    24-bit mono WAV.
  - **The device voice is `speechSynthesis`, local voices only**
    (`localService`, English), and is never captured: its sound goes to the
    system output, which a page cannot read. With no local voice the cue is
    shown, not spoken. The bleed check is the microphone's level while
    the device voice speaks (PLAYS-DESIGN §4.1), held only as a number.
  - **Storage is IndexedDB** (`ed-plays`, one `files` store keyed by
    path), laid out like Apple's folder: `{id}/script.json`,
    `{id}/production.json` (the same record and field names),
    `{id}/takes/{line}-{8 hex}.wav`, `{id}/roomtone/`, `{id}/mix.wav`. A
    take is written with `add`, which refuses an existing key, so a take is
    never overwritten. Not OPFS: writing a file from the page needs
    `createWritable`, which older Safari lacks.
  - **The mix** is rendered in 30 s `OfflineAudioContext` chunks from the
    timeline and written as 16-bit mono WAV at 48 kHz: the browser has no
    AAC or Opus file encoder short of real-time MediaRecorder, and WAV
    plays everywhere. The listen-through plays it in its own
    `<audio controls>` in the cast sheet, deliberately not the one player
    of §5.1: a mix has no history, queue, resume, or Media Session, and
    the episode player pauses when it starts. Reaching its end without
    seeking forward finishes the play; Export downloads the WAV.
    (*Replaced* 2026-12-18, §4.10d items 7 and 8: no listen finishes anything; the file a person shares or saves is
    an M4A made from this WAV, and the WAV is the second choice.)
  - `?mute=1` silences the device voice, the cues, and the mix.
- **§4.10c The invitation and the finished ear dramas** (D3-7, 2026-10-30;
  owner rulings 2 and 3, 2026-10-29: *"On an invite link, they should be able
  to see everything. They just can't contribute until they sign in."* and
  *"Finished ear dramas should definitely be listed and credited. Why else
  would we record them?"*). Code: the open reads in `js/plays-ui.js`
  (`renderInvite`, `renderDrama`, `renderDramas`, `newDramas`), the Worker's
  four GET routes through `API.plays.openInvite`, `openInviteAudio`,
  `finished`, `finishedOne` (no account); gate `tools/web_fit_invite.py`.
  - **The invitation** (`?view=invite`, under Home): the production's
    skeleton. The head board (kicker "Ear drama · in progress", the title,
    "Directed by" and "N of M parts taken") and the parts as the cast sheet
    draws them (face, lines, presence, who holds it). No Listen through and no
    play control: takes pass through to the director's device and are never
    served to anyone else (Decision 082, 2026-11-19). Signed out it is all there.
    *Replaced* (2026-11-28, the page changed 2026-11-19 and this rule did not):
    "Listen through, ... and a play control on every held part that plays its
    chosen takes" **Take part** is the only thing that asks for an account: it
    says "Taking a part needs an account." and opens the sign-in sheet at that
    tap. Signed in, a name field ("Recording as") sits above the parts and
    Take part joins. Never a wall, never a dialog before the page. A revoked
    or expired link says "This invitation has ended."
  - **Finished ear dramas** are Search's third scope after Shows and Voices (Decision 092; was Browse's) (a
    segmented control; the filters belong to Shows and hide), and Home's
    **New ear dramas** shelf after Most downloaded (absent when there are
    none). Newest first, the Worker's stated order. A tile is the show tile:
    the title on the drama board, the voice strip as its mark, the names
    performers chose (three, then "and N more") and the month published.
  - **A finished drama's page** (`?drama=`): the board, **Play**
    (the item's derivative MP3 from archive.org's metadata, picked by format
    and never a private file, played in the site's own player; "The audio is
    still being prepared." while there is none), View on archive.org, Share, and the Cast as a
    bill. A part with no chosen name shows the part alone; a name is never
    guessed.
  - **Link previews** are static pages from data only (`/invite`, one fixed
    card; `/drama/{id}`, the title and "Performed by" the chosen names), with
    no image.
- **§4.10a Shared ear dramas** (PLAYS-DESIGN §11.7 is binding on the verbs
  and words; this is the web's idiom). Code: `js/plays-share.js` (no DOM,
  the Worker's record mirrored into this browser's production) and the shared
  views in `js/plays-ui.js`; tests `js/plays-share.test.js` against a stubbed
  Worker. Nothing of it is offered while the Worker's URL is a placeholder
  (`API.plays.available()`), and none of it on a TV.
  - **The cast sheet of an unshared production** ends with **Invite** (an
    optional name field; it was **Share**, a word that now means the system share sheet, §4.10d items 7
    and 11); signed out, Invite opens the account sheet beside
    "Inviting needs an account." An own script's says who can read it there, and
    its shared cast sheet adds §4.21 item 10's rows.
  - **A shared cast sheet** (`?production=` with a `share.json`): the
    local sheet's head board and part cards (`sheetCard`, §4.10d item 1) from the
    Worker's parts and names: Record and Put down on a part I hold, Record again on
    one of mine that is done, Take part on every open or silent part whatever else is held
    (the suggested one ink), Leave silent on open sound and directions, Put down
    on anyone's held part for the director, and no button on another person's.
    Under my card, "{n} takes on this device" while any wait to be sent, or
    "Uploads are off." while the record's `uploads` is false; my takes are listed
    below the cards, each with its one state (§4.10d item 4). Sending asks no consent
    (Decision 072). (*Replaced* 2026-12-18, §4.10d items 1 and 4: "Record and Release on my claim; Take part on
    every open part while none records", Open part, **Upload N takes** and **Done with this part**. The
    shared sheet draws the local sheet's cards.) Then Listen through (§4.10's, over the takes on this
    device; Decision 082 removed the route that fetched other members' takes: a take passes
    through to the director's device, which holds the pickup while the cast sheet is open), "N takes are hidden from you."
    when the Worker hides any; Publish (director, complete play) opens a modal
    `<dialog>` with the Worker's consent words and "I agree to publish my
    recording under CC0." / "Not now", and is offered only while `GET
    /consent` says `publishes`, else "Publishing opens when the Ear Drama
    archive account is connected." A performer who is not the director sees the same words and button inline once the play is complete, with "Not now" (back next open); the director sees each performer's name with a mark, and Publish stays disabled until all have agreed (PLAYS-DESIGN §11.7 rule 6). (The archive.org job reads as PLAYS-DESIGN §11.7 rule 9: a quiet line, **On archive.org** as a link, or the Worker's reason with **Publish again**; once published, a details disclosure "Your lines" (the director's "Lines") offers **Replace** (a link to `?production=&part=&line=`, the recorder on that one line) and **Remove** (`confirm()`, the error color) per rule 13.); then
    **People** (Report opens an inline
    form with a reason select and a note; Block asks with `confirm`), Invite
    for the director (the link in a read-only field, Share link through
    `shareTarget`, "Works for N days."), and Delete ear drama (this
    browser's copy only). Showing the tab again (`visibilitychange`)
    redraws a shared production unless a take records or something plays,
    so parts recorded elsewhere arrive (PLAYS-DESIGN §11.7 rule 7).
  - **Another member's part** (`?production=&part=`) is read-along with Report per line (the
    Take button went with the take audio route, Decision 082).
  - **An invite** arrives as `/invite#{token}` (forwarded by `404.html` as
    `#invite={token}`); `app.js` holds it in `sessionStorage` for the tab,
    clears it from the address, and opens the Invitation page (§11.7 rule 3).
  - **Library's Making side** (§4.7) groups this browser's productions and
    the shared ones not yet opened here (a button that makes the production
    here, then opens it) by play; shared rows say "Shared". **Record's class
    door** (§4.15 item 4, signed in) lists each class with its code (two groups
    of four, tabular) and Make a class (name, "Under 13"). A class the person
    teaches is a link to its class page (§4.19, T3). A student joins by the
    class code under Record's Join with a code (§4.15 item 0), with no account.
- **§4.10d The December 2026 rulings on making: parts, the microphone check, Recorded, shared devices**
  (owner 2026-12-18, "Yes" to each recommended option; Decisions 097 to 100; PLAYS-DESIGN §2.13, §2.14, §2.15,
  §4.3, §2 rule 3b and §12.12 item 8 are binding on what happens, this section on how the web draws it). Where a
  sentence in §4.10, §4.10a to §4.10c, §4.15, §4.16 item 14 or §4.19 to §4.20 says otherwise, this one is the
  rule; the sentences it replaces are marked there. Words are sentence case.
  1. **A part card** (local and shared draw the same `partCard` in the same `playBoard`; one `btn-primary` a
     card): open, "44 lines" or "12 of 44" and **Take part** (the largest open part's is ink, the rest `btn`),
     with **Leave silent** on sound and directions; held by me, "Pat · 12 of 44", **Record** (ink) and **Put
     down** (`btn-ghost`); held by another in a shared ear drama, the name and count and no button (the
     director sees **Put down**); done, "Pat · recorded" and **Record again** (`btn`). Take part never
     disappears because another part is held. `PlaysCore.take`, `putDown`, `leaveSilent`, `settle`; `finish`,
     `reopen`, `current` and `PlaysShare.canClaim`'s "none records" test are removed.
  2. **One microphone a tab, and across tabs**: a second studio opened while a session's microphone is open is
     refused in the dock with "{Part} is still recording." (`navigator.locks`, name `ed-microphone`, held while a
     cue, a take or a run is on; a browser without it refuses only inside the tab).
  3. **The dock when my part is whole**: the status line "44 of 44", the transport's first control **Done** (ink,
     `btn-primary`; it returns to `?production=`), then Previous, the round record control, Next, Listen from
     here. `announce('{Part} recorded')` through `#announcer`. The studio column (860 px and up) carries no
     Done with this part; it gains the row **Microphone**.
  4. **Takes send themselves** in a shared ear drama: `RelayCore`'s sender (`RelayWatch`, the member source) starts when a take is
     saved; each line shows its one state; under my card, "{n} takes on this device" while any wait, or
     "Uploads are off." The **Upload N takes** button and both **Done with this part** buttons are gone.
  5. **The microphone check** takes the dock's status row and transport at the first press of a page load that
     would open the microphone (after `getUserMedia`): the track's `label`; a `<select>` of `audioinput`
     devices when `enumerateDevices` lists more than one; the meter (the studio's `pl-meter`, drawn in
     `--ink`, never the record color); then two `btn` buttons of equal weight, **Headphones on** and **No
     headphones**, disabled until the meter has moved for one second. Pressing **No headphones** shows the caption
     "Cues are shown, not played." under the status line for the rest of the page load. Silence for 3 seconds:
     "No sound from this microphone." (`role="alert"`). The answer and the floor live in one module variable
     (`MicCheck`), shared by the studio, the room recorder and the sound studio; nothing is written to
     `localStorage`, `sessionStorage` or IndexedDB, and no room-sound file is written. The check is drawn once a page
     load, not at every studio entry; it comes back when the microphone is refused, the input dies or changes,
     and at the **Microphone** row (`.st-mic`, the studio's panel). The reading room's recorder and the sound
     board's own sound and performed cue show it with one **Start recording** and no headphones question (§4.3
     rule 10); the board's Record a sound adds **Cancel** under it. The checkbox "My headphones are on", its
     caption and the room countdown are removed.
  6. **Without headphones** `RecordingSession` plays no cue while it records: `playCues` lights the line and
     returns at once, takes are `capture: 'room'`, `heard: {}`. With cue, Listen from here and Listen through
     still sound, the microphone being closed.
  7. **Recorded.** `progressLine` reads "Recorded" when `PlaysCore.isComplete` (Yours, Library's Making, the head
     board's fact); `isFinished` and "Finished" are removed. The cast sheet then opens with the finished block
     above the part cards: **Play** (`btn-primary`; the mix in the block's own `<audio controls>`, seeking
     free), **Share** (`btn`, drawn only when `navigator.canShare({ files: [file] })` is true) and **Save a
     copy** (`btn`), then a ghost **WAV**. While the mix renders: "Mixing" and a `<progress>` with a value.
     After Save a copy: "Saved to your downloads." in the block's `aria-live` line. A shared ear drama on a
     device without every take shows "The recording is on {name}'s device." there.
  8. **The file.** `PlaysEncode.encode(samples, rate, title, { onProgress })` in `js/plays-encode.js` resolves to
     `{ blob, name, mime, kind }`, taking the first rung `AudioEncoder.isConfigSupported` allows: `mp4a.40.2`
     (AAC-LC, mono, 48 kHz, 96 kbps) into an MP4 written by hand as `{title}.m4a`, `audio/mp4` (`ftyp`, then
     `moov` before `mdat` so a share target can read it at once: one `mp4a`/`esds` track, `stts`/`stsc`/`stsz`/
     `stco`, and an `elst` that cuts the encoder's priming, measured in this browser by encoding and decoding a
     click, 2112 samples from Apple's encoder, and the tail); else `opus` at 64 kbps into Ogg as `{title}.ogg`,
     `audio/ogg` (OpusHead with the encoder's pre-skip, OpusTags with the title, pages of about a second, the
     last granule trimmed to the length); else the 16-bit WAV. `PlaysCore.mixFileName` names it, golden-tested.
     The Mixing bar runs over render and encode as one (half each). `store.mixFile` hands back the encoded file
     with the render beside it as `file.wav`: Share (`navigator.share({ files })` with the file's own type) and
     Save a copy use the encoded file; the ghost **WAV** saves the render and is absent where the rung is the
     WAV already. The encoded file is held for the page's life under the fingerprint; it is not yet stored
     beside `mix.wav`. No package and no WASM encoder (AGENTS.md). `?mute=1` and the gates' fake microphone
     still work: the encoder is fed the rendered samples. Tests: `js/plays-encode.test.js` (both containers read
     back by an independent reader, with mutants); `tools/web_fit_encode.py` (each rung in real Chrome, read
     back, decoded, and by `afinfo`/`ffprobe` where present).
  9. **A second ear drama.** `AccountUI.openSheet({ reason: 'A second ear drama needs an account.', remove })`:
     the sentence, the sign-in buttons, and, when exactly one production counts, **Delete {title}** (the
     error color), which runs the production's own `confirm` and then goes on. `PlaysCore.secondNeedsAccount`
     skips any production with a `share.json` or a `room`.
  10. **The age answer** is `localStorage` `ed.over13.{account id}` signed in and `sessionStorage` `ed.over13.session`
     signed out, removed by `Sync.signOut` and account deletion; `ed.over13` is removed unread at load. **Sign out**
     asks **Keep on this device** or **Clear this device** (`.account-sheet` with `#signout-h`; Clear also runs the
     erase below); Library's foot carries **Clear this device**, which asks once, naming the counts ("1 ear drama,
     3 takes, 2 scripts"), and then removes every ear drama, reading, own script (and its draft), own sound, mark,
     note, seat and voice choice, and what was listened to: the history and saved places, Up next, and the
     followed shows, which the question counts too ("12 episodes of history, 1 ear drama, 1 take"). Signed in,
     only this device's copy goes, as at sign-out (design audit, 2026-12-24). **My work on this device** (H7; `js/device-work.js`): Library > Making shows one
     line **On this device** (the counts; absent when nothing is kept) that opens `?view=library&side=make&list=device`:
     each ear drama, reading, script and sound kept in this browser with who made it (the performers its parts
     name, else the reading name, else "You"), its takes and its size, a **Delete** per row (asks first) and
     **Clear this device** under the list.
  11. **Words** (PLAYS-DESIGN §2.15): "ear drama" wherever a sentence said "production" ("Delete ear drama",
     Library's **Ear dramas** heading, "9 ear dramas · newest ..."); **Invite** where the cast sheet said
     Share; **Delete unused takes**, with the studio's confirmation, on the cast sheet too.
- **§4.10e What leads, at each stage** (December 2026 audit P13; PLAYS-DESIGN §2.16 is binding on what leads for
  whom, this item on how the web draws it). Where §4.10 to §4.10d, §4.16 item 14 or §4.20 say otherwise, this
  is the rule.
  1. **One `btn-primary` on a making screen.** `PlaysUI.leadOf(state)` returns which of `play`, `record`,
     `take` or `listen` leads (PLAYS-DESIGN §2.16 rule 2, in that order); `sheetCard` draws ink only on the
     card it names (`x.lead`), and `listenThrough(p, script, rerender, { lead })` draws Listen through ink only
     when it leads, else `btn`. Invite is `btn`. The invitation's suggested Take part is the one ink. Your parts'
     Record is `btn-primary` on the first part with a line not yet sent, `btn` on the others, and absent from
     a part whose lines are all sent. `.btn-accent` is removed from the stylesheet and from every caller
     (WL-33: Sync now `btn`, Delete account `btn-destructive`, Start a room `btn-primary`, Share link `btn`).
     The fit gates count visible `.btn-primary` and fail above one.
  2. **The play's page head** (`heroArt`, `js/app.js`): the shaped window holds the play's label
     (`pictureWindow` with no picture) under the `<img>`, which is transparent until `load`; on load the label
     goes, on `error` the window becomes the label as before. `web_fit_plays` holds the picture's request
     unanswered (DevTools `Fetch`) and fails when the head shows no drawn label (the old blank square).
  3. **A seat in the studio** (`store.share(id).seat` set): the panel draws no Cast section and no Recast all,
     the dock no mode control, and the page's voice rings are not buttons; the session runs in Step. The take
     list adds the line's send state under its takes (`RelayWatch.shared(...).takeState`, `RelayCore.wording`)
     and keeps **Record again**. A member of a shared ear drama gets the same send line.
  4. **A first studio session** starts in Step: `Store.recorderMode()` returns `step` until a mode was chosen.
  5. **The microphone check** (`js/mic-check.js`): under the meter, while the way-on buttons wait for sound
     and no silence refusal stands, the caption "Say a few words." (`.mc-wait`).
  6. **The first control** (`.st-gate > .st-go`) reads **Check microphone** (primary, not red) until the check has
     run in this page load, then **Start recording** (red). It is the full width of the dock and one tap target high
     (it was a 160 px tall block, flex-basis read as height in the column).
  7. **Invite**: the first Invite stores the link (`madeInvites`), draws the sheet again so the link field,
     Share link and "Works for N days." stand, and only then calls `shareTarget`; a `copied` answer writes
     "Link copied" into the slot's status line as well as the live region.
  8. **The invitation's Take part, signed out**: `AccountUI.openSheet({ reason: 'Taking a part needs an
     account.' })`. Its part cards show the count once (no `open` status repeating "{n} lines").
  9. **The age question** (`js/age-gate.js`): `<input inputmode="numeric" autocomplete="bday-year"
     maxlength="4" pattern="[0-9]{4}">`, empty, labeled "Year you were born"; Continue enables on a year from
     this year back 120. Enter submits.
  10. **Library's Making row** of a shared ear drama: `PlaysUI` composes "Shared · {n} lines to go" or "Shared ·
     {Part} · recorded" from the local mirror's parts this person holds; "Shared" alone otherwise (the Worker's
     list carries no parts and is not changed for this).
- **§4.13 Surprise** (`?view=surprise`, Decision 068; opened from the
  Surprise button in Home's heading row since Decision 075, and lighting
  the Home tab; Archive Watch WEB-DESIGN §4.9): three random picks drawn from the data on each visit,
  each playable or startable in one tap, and Shuffle to draw again. **An
  episode**: a served, recommendable episode with a recording (a series
  drawn in proportion to its episodes, then one of its episodes), its
  series, title, and date, and Play. **An evening**: one evening from
  `tonight.json` (contract §8), its date, network, and station, and Play,
  which plays its first surviving slot from the start (never live, never
  a queue: what plays next is the owner's call). **A play**: one castable
  script, its title and author, and "Record this", which makes the
  production and opens its cast sheet (§4.10); not on a TV. The draw is
  `Math.random()`: nothing needs to match another device. No copy is
  written for a pick; a pick with no data is absent.
- **§4.14 A person** (`?person={id}`, `withPerson`, contract §4 and §5):
  every served episode crediting them, grouped by series, each row its date,
  title, and the roles it credits them in ("Cast as Mrs. Stevenson,
  Writer"). Reached from a credited name on Detail (§4.5, each name a link)
  and from Search's People. The head is the portrait when one is served
  (Decision 069, with its credit), the name, and one facts line: the years
  from the people row ("1900–1974", "Born 1915", "Died 1985") and the episode
  count. Facts only from data: no bio, no blurb, no "known for" (R13).
  Order is a segmented Oldest first / Newest first (`&order=newest`), drawn
  only when there is more than one episode; undated episodes are last
  either way, and a series sits where its first episode in that order does.
  A series heading links to the series. The page belongs to Browse's
  section in the nav, as Detail does.
- **§4.15 Record** (`?view=record`, Decision 075; research R2 §3 Concept
  B, "Record tab"). The section for making an ear drama. Not on a TV.
  The heading carries, at its right, **Join with a code**, **Make a class** and **Add a
  script** (`?view=record&add=1`, §4.21), ghost buttons at least 44 by 44, all
  in words at every width, the last with the plus icon (2026-12-26: a lone "+" did not say "Add a
  script"). A text file dropped on the page opens Add a script.
  **Order (2026-12-27, docs/SCREENS.md):** under 720 px Join with a code and Make a class stand beside
  the title, one above the other when both do not fit, never on a line above Today's Scene (both are
  rare); **Add a script** and Your scripts stand under Today's Scene, not in the heading. At 720 px and
  over all three are in the heading. Top to bottom:
  0. **Join with a code** (Decision 106; PLAYS-DESIGN §12.1 rule 2): a button in the heading, a link to
     `?read-room=` (accessible name "Join with a code for a reading or a class"), so the button and the
     address a share card names lead to one place. That page is headed "Join" and says, before it
     asks: **A reading** "Read a play aloud with others. The code is six letters and numbers, from
     whoever started it." **A class** "Open the parts you were given. The code is eight letters and
     numbers, from your teacher." Then one field with the visible label **Code**, no placeholder,
     focused on opening, and a primary **Join** beside it, disabled while the field is blank or a
     request runs (a spinner in the button). `ReadUI.joinForm`, the rule in `js/join-core.js`,
     tested by `js/join.test.js`. It takes a reading's code (six characters: the room is asked for
     first, so "No reading with that code." is said here, then `?read-room={CODE}`), a class's code
     (eight: the PIN field or the class's names at Your parts, §4.20, with no account), or a pasted
     eardrama.org link (a reading's or a class's is opened in place; any other page of the site is
     gone to; another site is refused). Case, spaces and dashes are forgiven. Refusals, one sentence
     under the field, the text and focus kept, cleared on the next edit: "That is not a code. Check
     it and try again.", "No reading with that code.", "This reading has ended.", "No class has
     that code.", "You are offline." A "Your parts" link shows only when this browser holds a seat.
     Signed out works. Absent on a TV. Never on Home (Decision 089). Gate: `tools/web_fit_join.py`.
     *Replaced* 2026-12-26: a "Code or link" field in Record's heading.
  1. **Yours**: first **Your parts** ("From your class", a row to `?read-room=parts`, no student's
     name) when this browser holds a class seat; then this browser's productions and the shared ones it has not
     opened (the rows Library's Making side groups by play, §4.7), newest first.
     **Two rows, then All N** (2026-12-26, design review S10 and Part 2; the shared rule for
     every app, iOS-DESIGN §4.14, ANDROID-DESIGN §4.9a): Record shows the two newest; with three
     or more, one row "All N" (N every row, Your parts not counted) opens the whole list at
     `?view=record&yours=all`, headed "Yours", with no buttons in its head; a row ends in a mark that
     it opens. Your parts stays first and is extra.
     **A row says how far it got** (PLAYS-DESIGN §2.14 rule 2): its title, then "Mr. Roberts,
     12 of 40 lines" for the speaking part of the newest take, "Recorded" when the play is
     whole, or "Shared", then the day. Deleting is never a button on every row (the apps: the
     row's menu or swipe); the web deletes from the production's own page.
     A production with no take is never a row (Decision 079, PLAYS-DESIGN
     §2.3 rule 3a): it is deleted when the studio closes without a take and
     whenever the store loads, so "After Taps · 0 of 594" never appears,
     once or twice. Absent when there are none: the empty state is a real
     play, below, never a sentence about recording.
  1a. **Your scripts** (Decision 088.3): own scripts on this browser, newest
     first, each a 64 px row (the title block, the title, "N parts · N lines",
     "N lines have no part" while it is being corrected, or "N of N lines cast" while a
     transcript is cast in part). Absent when none. A row opens `?play=own-…`, or the parts
     page (the casting page) until it is Done.
  2. **Today's scene**: the same card as Home's (§4.2 item 7), with
     **Try a line**, **Hear it** and **Read**. (*Replaced* 2026-11-15:
     Today's play's board with Record this, Read and Parts.)
  3. **Plays** (B31 §3.1, owner 2026-11-26: *"We need to research a FAR BETTER way of searching for and finding a
     play that you might like to perform/record. I'd love to see themes and collections for plays and different
     ways of finding plays to read or record."*). The published play library (`API.playLibrary`, `API.playIndex`:
     contract §4.1, 1,194 plays on 2026-11-26; when it does not load, the bundled `castable-scripts.json`). Code:
     `js/find-core.js` (pure: facets, counts, rails, search; `js/find.test.js`), drawn by `renderFinder` in
     `js/app.js`. Top to bottom:
     - **A search field** ("Titles, authors, characters, lines"), debounced 180 ms, mirrored to `&q=` with
       `history.replaceState` so the field keeps focus. With two letters or more it replaces everything below with
       the search's sections (§4.6's plays rule: Plays, Characters, Lines).
     - **The facets** as one row of native selects drawn as chips (sideways scroll at 375, wrapping from 768):
       **Voices**, **Length**, **Form**, **Era**, **Sort**, then **Filters**. Each value carries its count against
       the other picks, and a value with none is not offered unless it is the one chosen (§10.5). The bins and the
       form and era values are the index's `facets` (computed by the catalog, never by the client): Voices 1-2,
       3-4, 5-6, 7-10, 11+; Length Up to 10 min, 10-20, 20-40, 40-90, Longer; Form as the catalog names it with
       **Not named** (a form on fewer than five plays counts there, as the index counts it); Era the seven cells and
       **Undated**. **Filters** opens a `<dialog>` sheet of every facet as chips, adding **How the lines are shared**
       (Ensemble, Mixed, A star part), **Subject** (the record's "-- Drama" topics on five or more plays), **Literature
       of the original** (LoCC, by the Library of Congress's class names) and **One act**; its button says "Show N
       plays", counted live. Gender is never a facet.
       Address: `?view=record&voices=&length=&form=&era=&sort=` plus `balance=`, `subject=`, `locc=`, `oneact=1`,
       `collection=`, `scenes=2|3|4`, `q=`. A value the library does not offer (an old link's `voices=3-5` or
       `length=short`) is dropped. *Replaced* 2026-11-26: Voices 1-2 / 3-5 / 6-10 / 11+, Length Under 30 / 30-60 /
       Over an hour, and Kind (Radio play, Stage play).
     - **The ways in**, with no facet chosen: each a rail whose heading is the rule that fills it, its count small
       beside it, and **All** (the whole collection as the grid, `&collection=`, or every scene, `&scenes=2`). In
       order: from January to March, **Published in {year}** (PLAYS-DESIGN §3, New to the public domain); then the **editor's collections** (`collections.json` `editor`, the credit `by` under the heading, `note`
       only in the editor's words; absent while the file is empty), **Scenes for two voices**, then the data
       collections `ten-minutes`, `two-voices`, `star-part`, `one-act` under the catalog's own titles. A play appears
       once on the screen: a rail drops a play a rail above it holds, and a rail left with none is absent. A **scene
       card** (B31 §3.4) is its heading as printed and minutes ("Act II · 4 min"), the play's name, the parts' names;
       *Replaced* 2026-11-26 ("it opens the reader at the scene's first line"): the card opens **that scene's
       production**, made on the first tap (`?production=`, its cast sheet), and **Read**, a book icon on the card's
       corner outside the link, opens the reader at the scene's first line; a scene with no `to` opens the reader as
       before. the four rules of a scene's production (PLAYS-DESIGN §2.12, binding here): (1) its cast sheet lists only the parts with a line in the range, and its voices and minutes are the range's; (2) Done means every line of those parts in the range has a chosen take, never the whole play; (3) Listen Through, export, Read together and Share hold only the range, a cue outside it is out of the mix, and its title is the play's with the heading ("Adelphi, Scene II"); (4) a revision that moves either bound drops the range and says so ("The scene's lines changed. This ear drama is the whole play now."). A production without a range is unchanged. Not on a TV.
     - **The grid** under the sort's name with the count beside it ("Fewest voices 1,194"); with a facet chosen it is
       the only thing below the facets, and with `&collection=` it is that collection, in its own order, under its
       title and credit. Sorts: Fewest voices (ties shortest, then A to Z), Shortest, A to Z.
     Each play is a **play tile** in the show tile's grammar (§6.4b): the window (a picture of the play, else its
     label, §6.4r), the name in the tile's type at most four lines, the cast fingerprint in the strip slot (the
     row's `cast`), the facts "N voices" and "About M min"; the tile stands on the form's board (`hue`), else the
     neutral one. A tile opens the play's page (§4.10); a **Read** button (a book icon, named Read for assistive
     tech) sits over the window's top right corner, outside the link, and opens the reader (§4.16). Facets,
     counts, sort and tiles read the index rows only; no script is fetched until a play opens or a line is searched.
     The grid draws its first 60 tiles, then the next 60 each time its end nears (an `IntersectionObserver` on a
     sentinel). (Not `content-visibility`: the tiles share their rows through subgrid.)
     *Replaced* 2026-11-26: the tile's window as the opening's page on the print ground (2026-11-15 review, F6);
     the label carries the play now, and the opening stays Today's scene's.
  4. **Classes** (Decision 087 moved it here from Library), drawn **above
     Today's scene and the plays**, straight after Yours and Your scripts
     (December 2026 audit W05): an `h2` "Classes" (`#classes-h`) and each class
     the person teaches with its code, absent with none and signed out. **Make
     a class** is in the heading: it opens a `<dialog>` (name, "Under 13"),
     or, signed out, the sign-in sheet with its reason, "Classes need an
     account.". The account-based **Join a class** is retired on the web
     (December 2026 audit W06): a student joins with the class code under
     Join with a code (item 0).
  5. **Made here**: finished ear dramas, as Home's row (§4.2 item 10), one
     rail **above the plays** (W05), after Today's scene; the plays' grid is
     the last thing on the page because it has no end.
     The order is therefore: Yours, Your scripts, Classes, Today's scene,
     Made here, Plays. Gate: `tools/web_fit_class.py`.

  **States** (B31 §3.6): the plays load once; loading is the spinner in the Plays
  box; a failed read is "This did not load." with Try again; offline,
  "You are offline."; facets that match nothing keep "Nothing matches
  these filters." and Clear filters; a search with no hit says "No plays match “q”." and offers Add a script
  (§4.21). A rail with nothing is absent, no header. Yours reads this browser's storage
  and has no loading of its own. `?play=` and `?production=` light the
  Record tab.
  - *Replaced* (2026-11-14): plays reached through Browse's "Has a
    script" box or Kind filter, as fifteen identical monograms headed
    "Most downloaded first".

- **§4.16a Read along** (`?read={script id}&production={id}&along=1`; PLAYS-DESIGN
  §2.11 binding). A production's **Read along** link sits beside Listen through. The
  reader opens on the production's script with `Along` as its transport (below);
  each entry's line id is followed through the handle's `follow` (`ReaderCore.alongLine`); a swipe, tap, key, wheel or scroll
  calls `away`, shows **Back to the line** (`.rd-back-line`, under the dock), and
  Back to the line returns and follows again (`ReaderCore.alongFollow`). Frames and
  gate: `tools/web_fit_along.py`. Not on the TV layer (no reader there).
  **2026-11-23 rewrite, ported** (PLAYS-DESIGN §2.11; Apple is the reference, iOS-DESIGN §4.15a). Code: `js/along.js`
  (the controller: entries from the production's listen plan, the cast over the whole script, or a finished drama's
  files; Pause holds the line, Play restarts it, Previous and Next, Speed, Stop), `ReaderCore` (the mirrors of
  `spoken`/`word`/`textWords`/`kokoroWords`, golden-checked against `catalog/tests/golden/read_along_words.json`,
  the speed steps and `ed.along.speed`), `Reader` (the transport, the word mark, the turning). Read along starts reading
  at once from the reader's place; Hear the cast is the same read-along and takes the bar on its press. The word heard
  comes from the utterance's `boundary` events (`charIndex`, `charLength` in the string given); a voice that sends none,
  a take, a file and a Kokoro line light the line only. It is drawn with the CSS Custom Highlight API as a fill and a
  2 px rule in the speaker's hue (`::highlight(rd-w-{hue})`, ink for a direction or cue) over the printed runs by their
  `data-at` offsets; a browser without the API shows the lit line. The page turns itself (the 240 ms slide, cut under
  Reduce Motion) when the line, or within a long speech the word, sits on a page not in view; either page of a spread
  counts as in view (`ReaderCore.pageContaining`, not `pageAt`, which rounds a line's left edge); Scroll keeps the word
  in view. The transport takes the bottom bar (`.rd-bottom.rd-alonging`): speaker, Previous line, Play/Pause (its word
  from 560 px), Next line, a Speed `<select>` of 0.5x to 2x, Stop, and the page count from 860 px; Space plays and
  pauses where the reader holds the keyboard. Takes and drama files play through an `<audio>` element at
  `playbackRate` with `preservesPitch`; a voice takes a new speed from its next line. When the first line cannot be read
  (a browser holds speech until a press) the reading holds on it instead of racing through. **Kokoro word timing is not
  on the web yet:** the web's ONNX model has a single output, `waveform`; per-token durations need a re-export with a
  `durations` output, and the port of `kokoroWords` waits for it. `KokoroVoice.keyOf` folds two hyphens to a dash and
  drops leading punctuation (Apple `Kokoro.keyOf`, 2026-11-23), and a Kokoro voice's Hear in Library > Voices that
  Kokoro cannot read falls to a device voice (PLAYS-DESIGN §2.8 rule 10). On a TV the production's listen shows the
  rule 10 panel (`.listen-now`: the line with one before and one after, the speaker in hue, 28 px) at the remembered speed.
  Frames and gate: `tools/web_fit_along.py`.
  A **finished ear drama** (`?drama={id}`) offers **Read along** beside Play when its
  item's numbered line files map onto the library script (`?read={script id}&finished={id}&along=1`,
  PLAYS-DESIGN §2.11 rule 11): `ReaderCore.dramaPlan` names each file's line, and
  `ReaderCore.dramaListen` plays the files in order as the reader's transport (the same
  handle as `ListenThrough`), the file playing being the line heard.
- **§4.16 The script reader** (`?read={script id}`; Decision 076, owner
  2026-11-14: *"You should be able to read a script and turn pages and
  mark them up and do all of the things that a good book/script reading
  experience should contain"*; research `R2-script-reader-and-studio.md`
  §4.1; PLAYS-DESIGN §2.7 is binding on the verbs). Code: `js/reader.js`
  (the view), `js/reader-core.js` (settings, page arithmetic, the text
  runs), `PlaysCore` (sections, contents, search, a part's next line);
  tests `js/reader.test.js`. Not on a TV (TVs get a read-along panel only).
  1. **Doors.** **Read** sits on a play's page beside Record this
     (§4.10), on Today's scene on Home and Record (§4.2, §4.15), and under
     every Record play tile. Reading needs no account, no part and no
     microphone. The script comes from the play library's
     `scripts/<id>.json` (contract §4.1), else the bundled file.
  2. **The view.** One full-height view: while it shows, the tab bar and
     the sidebar step aside (`body.reading`; the player bar stays), and
     the view is its own scroller, never `position: fixed` (§10, Safari).
     A **top bar**: Close (back where the person came from, else the
     play's page), the play's title over the act and scene the reading
     position is in (a caption, one line, truncated), then five icon
     buttons with labels for assistive tech: **Contents**, **Search**,
     **Text** (Aa), **Voices** (item 13), **Marks** (item 15). A **bottom bar**: **I'm playing** (a native select:
     Nobody, then the speaking parts largest first with their line
     counts), **Hear the cast** (item 13), and once a part is chosen **Next line** and **Hide my
     lines** (a toggle, `aria-pressed`), then the page count ("12 of 140",
     "11–12 of 140" for a spread; a percentage in Scroll). Both bars stay
     put, so nothing reflows when they would come and go.
  3. **The page: the Ear Drama page** (PLAYS-DESIGN §2.7 rule 10; owner
     2026-11-14 *"You definietly need to work on the formatting of plays…"*;
     research and frames `R2-play-typography.md`). `ReaderCore.layoutOf`
     sets each line (no DOM, tested in `js/reader.test.js`); `js/reader.js`
     draws it. A reading measure of at most 36 em per page, inside a 14 px
     inner margin (the tint of my speeches is painted there, never clipped).
     - A speech is a block (`.rd-sp`, one per speaker; a line whose printed
       text runs a second speaker in holds two): the name (`.rd-who`, body
       strong, the part's hue: the first seven speaking parts take
       PLAYS-DESIGN's part hues, neutral after) on its own line over the
       words (`.rd-body`, body), `break-after: avoid`. When a page is 30 em
       or wider (`ReaderCore.GUTTER_MIN_EM`; `.rd[data-gutter=true]`, set
       on every layout) the name floats into a right-aligned 8.5 em gutter.
     - Verse (`ReaderCore.isVerse`) is a block row per printed line with a
       1.5 em turnover indent (no indent in the gutter), a printed indent
       kept (`.rd-half`), the first and last rows never alone across a page
       break; prose rows reflow.
     - A printed direction inside a speech is italic and muted with upright
       parentheses from `::before`/`::after` (never in the text). A stage
       direction is its own indented, muted italic paragraph, its enclosing
       brackets undrawn, a part named in capitals in that part's hue
       (`.rd-dname`). Printed `_italic_` marks are drawn as italics, never
       shown; a direction wholly in them stays italic.
     - The sound lane: a cue (a sound piece, or an aside beginning "sound
       of", "noise of" or "music") is a row of its own (`.rd-sfx`): the
       speaker glyph (inline SVG, R-ICON-1) and the cue in caption capitals
       on a surface-alt block.
     - A distance or radio cue (PLAYS-DESIGN §2.7, "(off)", "(within)", "(filter)") keeps its
       parenthesis and gets the microphone glyph, muted, before it (`.rd-mic-mark`, inline SVG). The
       studio's act (§2.9 rule 6a) is one `.st-act` in `.st-status`, ink, body strong.
     - The front (`.rd-front`) opens the flow: the title (page title), the
       authors, "Parts" and every speaking part in its hue, largest first.
     - Act and scene headings (`PlaysCore.sectionsOf`): an act (or a
       prologue, epilogue, induction) in the page-title type, opening a page
       in Pages (`break-before: column`); a scene in the section-header type.
       A heading the parser set aside is drawn before its line; a heading
       that is itself a stage direction is that line, drawn as a heading.
     - **"NAME (cont'd)"** (`.rd-heads`, above the page, one per facing
       page, `aria-hidden`): when a page opens inside a speech, its speaker
       in the hue and "(cont'd)" in caption type. None in Scroll.
     - No line numbers.
  4. **Pages** (the default, owner ruling): the script laid out in CSS
     columns inside the page area, one page per screen, **two facing
     pages from 860 px** of reading width. A turn **slides** the strip of
     pages (a 240 ms transform; none under Reduce Motion), never a curl.
     Turns: → ↓ Page Down Space (and a pedal's arrows) on, ← ↑ Page Up
     Shift-Space back, Home and End; a tap or click on the outer fifth of
     either side; a swipe, which follows the finger and turns past a fifth
     of the width or on a flick (`ReaderCore.swipeTurn`).
  5. **Scroll** (a setting): the same page as one continuous column in
     the view's own scroller; the keyboard scrolls natively.
  6. **The reading position** is a line id, never a page: the first line
     still showing at the top of the page (`ReaderCore.lineAtPage`), or at
     the top of the scroller. It is saved per script in this browser
     (`localStorage` `ed.reader.pos`, newest 60) with the part chosen,
     restored on open (a `&line=` in the address wins), and kept through
     every re-layout: a text size, spacing, layout or window change lays
     the script out again and turns to the page holding that line. Pages
     are never stored.
  7. **Text** (Aa, a `<dialog>`): text size, smaller and larger over
     seven steps (87.5% to 175% of the body size, shown as a percentage);
     line spacing Tight, Normal, Loose; layout Pages, Scroll. Remembered
     for this browser (`ed.reader.prefs`); the theme follows the app's.
  8. **Contents** (a `<dialog>`): the acts (and a prologue, epilogue or
     induction) with their scenes indented, each the first line of its
     printed heading, the one holding the reading position marked
     (`aria-current`); a tap goes there. A script that prints no headings
     says "This script prints no acts or scenes." (a fact a person cannot
     see without paging through it). Below, when the script uses any, a
     **Words** section (PLAYS-DESIGN §2.7 rule 11): one `<details>` per word,
     the meaning in a `<blockquote>` and the citation linking to the page image.
     Selecting one of those words adds **Meaning** to the mark bar, which opens
     the same in a small `<dialog>`.
  9. **Search** (a `<dialog>`): one search field; as the person types
     (from two letters), the lines whose words hold it, ignoring case,
     accents, curly quotes and line breaks (`PlaysCore.searchScript`),
     each row the speaker and the words around the match with the match
     marked; the first 100, and "N more" when there are more. A tap goes to
     the line and outlines it a moment. Nothing found: "No line has these
     words."
  10. **I'm playing** (remembered per script with the position): the
     part's speeches carry a 3 px rule outside the text and a light tint in
     its hue (a speech run into another part's line is still the part's),
     and the cue each is heard on, the last sentence of the speech before
     it (`ReaderCore.cueTail`), is underlined in the part's hue. **Next line**
     (and `J`, `K` for the previous) goes to the part's next line after the
     reading position and outlines it. **Hide my lines** draws the part's
     spoken words as bars in its hue, the speaker's name and any printed
     direction left showing; the text keeps its place, so pages never move.
     A tap, click, Enter or Space on a hidden line peeks it until the next
     turn or the next tap; a hidden line is a button to assistive tech
     ("Show line").
  11. **The line, built for what comes next.** Each line is one element,
     `id` and `data-line` its line id, `data-part` its part; each printed
     run inside it is a span whose `data-at` is its offset into the line's
     printed words (`PlaysCore.lineText`, `ReaderCore.runsOf`), so a text
     selection maps to (line id, start, end), the anchor marks will use
     (S5). The reader's `go(lineID)` and `follow(lineID)` (light a line and
     keep it in view; a touch stops following) are the read-along's seam,
     and an empty dock under the page area is the studio's (S3).
  13. **Voices and Hear the cast** (Decision 076 S2, PLAYS-DESIGN §2.8). A
     fourth top-bar icon, **Voices**, opens the play's cast in a sheet: each
     part (speaking parts largest first, then Sound and Stage
     directions) with its voice chip, the same picker as the cast sheet,
     and Recast all. This cast is the play's (`s:<script>`), and a
     production made later starts from it. In the bottom bar, **Hear the
     cast** (a play icon; Stop while reading; its label from 560 px) reads
     from the first line on the page to the end, each part in its voice,
     directions and sound only when given one; the reader follows the
     spoken line (`follow`, a touch stops following, the page turns with
     it), and the dock under the page says "Device voice" with the part's
     name while it reads. It writes nothing (§5) and stops on Close.
  12. **States.** Loading: the spinner in the page area. A failed read:
     "This did not load." with Try again. Offline without the script:
     "You are offline." An id in neither file: "Not in the catalog."
  14. **The studio** (Decision 076 S3; PLAYS-DESIGN §2.9 is binding on the
     verbs; owner 2026-11-14: *"The recording experience should allow you to
     read the script as you would any book or script while you record your
     lines."*). Code: `js/studio.js` (the dock, the panel, the take list),
     `js/studio-core.js` (no DOM: the current line, mode movement, take
     states, the production to record into), the shipped `RecordingSession`
     engine (`js/plays-session.js`) and take model (`PlaysCore`) unchanged
     but for `deleteTake` and a part-scoped `discardUnused`; tests
     `js/studio.test.js`; gate and frames `tools/web_fit_studio.py`.
     - **Address**: `?read={script}&production={id}&part={part}` (the
       reader's `&line=` still opens at a line). The cast sheet's Take part,
       Record and Record again go there (`?production=&part=` is replaced in
       the history by it, so old links land in the studio); a shared
       production's part that is not this person's keeps its read-along
       (§4.10a). The script is the production's own copy (its revision), so
       a line id always names the line its takes were made for.
     - **The reader's Record**: with a speaking part chosen and no studio,
       the bottom bar shows **Record** (a mic icon, red outline, its label from
       560 px) after Hear the cast; it picks the production by PLAYS-DESIGN
       §2.13 rule 4 (`StudioCore.productionFor`: this device's newest unshared production of the play,
       whatever else is held there), takes the part if it is open or silent,
       and attaches the studio in place (the address replaced, never a new
       history entry).
     - **On the page**: each line of my part carries its take state in the
       name row (`.rd-take`, a button after the name; in the gutter, under
       it): an empty ring (`aria-label` "No take"), the ring filled in the
       hue with the count ("3", "3 takes, take 2 chosen"), or the warning
       glyph ("Re-take: the microphone heard the device voice"). The current
       line is outlined in ink (`.rd-cur`); while its cue plays the outline
       is dashed red (`.rd-armed`), solid red while the microphone is open
       (`.rd-rec`); the line being heard is lit as Hear the cast lights it
       (`.rd-now`). A tap on one of my lines makes it current (it does not
       turn the page in Pages); a tap on its take state also opens its take
       list. The page itself is unchanged (§4.16 item 3).
     - **Who reads the other lines** (PLAYS-DESIGN §2.9 rule 3a, 2026-11-15):
       each other part's speech a device voice will read carries `.rd-vc`
       after the name: a dashed ring in the part's hue with a waveform, then
       the voice's short name ("Zoe"; `aria-label` "Device voice for BIJAH:
       Zoe (Enhanced)"); hidden on a line with a usable human take. A tap
       opens `CastUI.picker` for that part; a choice repaints every ring.
     - **Listen from here and Again** (PLAYS-DESIGN §2.9 rules 5 and 6,
       2026-11-15): the transport ends with a play icon button
       (`[data-act=listen]`, "Listen from here"; Stop and `aria-pressed`
       while it plays). In Run through with no run on, a line holding a take
       shows **Again** (`.st-again-line`, the record outline) in the status
       row, before its takes; that single take's round control reads Cancel
       during the cue and Stop while the microphone is open.
     - **The dock** (`.st-dock`, in the reader's dock slot, above the bottom
       bar): the mode control (§4.10b's segments, 44 px), then one status
       row: "Line 3 of 44" and the line's takes ("Take 2 of 3", "No take",
       "Re-take"), which is a button that opens the take list; while a cue
       plays, the speaker in the hue and "Device voice" when the device reads
       it; while the microphone is open, "Recording 0:03" in the record color
       and the live level meter (40 bars, drawn in place). In studio mode the
       **bottom bar** is the transport: on a phone a **Studio** icon (the
       panel as a sheet), then Previous, the round record control (56 px,
       red; Stop while listening; Cancel, ink, while a Step or Line by line
       cue plays; "Record from here" in Run through, Pause or Stop during a
       run; each an `aria-label` and the same `title`),
       Next, Hide my lines, and the page count. Beside the panel the bar is 84 px,
       so the control's ring and its word stand clear of its edges (2026-12-28).
       I'm playing, Next line and
       Hear the cast step aside (the studio's part is the part; cues play
       from the studio). Step's review replaces the transport with Again,
       With cue, Keep; a run's review with Discard the run and Keep N takes.
     - **An honest microphone** (PLAYS-DESIGN §4.7, 2026-12-18; the words are
       `PlaysCore.micRefusal`, one table for the studio, the room and the
       Sound part). The gate's refusal names the cause (refused, "No
       microphone found.", "Another app or tab is using the microphone.")
       and Start recording reads **Try again**. The microphone check
       (`.mc`, `js/mic-check.js`; item 5 of §4.10d) carries the level meter
       in ink on its own line under the input's name.
       A take with no onset keeps nothing and the status row says "The
       microphone heard nothing." (`.st-status .refusal`, its own line under
       the row) until the next take. An input that ends mid-take keeps the
       take, ends the session and shows the gate with "The microphone
       stopped." Hiding or closing the page with the microphone open ends
       the take and keeps it ("The take stopped when you left this page.");
       `beforeunload` asks only then. A screen Wake Lock is held while the
       session is started and taken again on return (`LiveAudio.guard`). A
       line open past twice its expected length pulses Stop (`.st-nudge`; a
       still ring under reduced motion) and announces "Press Stop when you
       finish."; a take is cut at 3 minutes and kept. "Your line" and that
       sentence go to the page's `#announcer` (`LiveAudio.announce`). The
       elapsed time counts from the take's start and is not reset by a
       repaint. Controls in the dock and transport are 44 px or more; the
       take badge and the voice ring keep their size in the line and take a
       44 px hit area (`::after`).
     - **The panel** (`.st-panel`): a heading with the part ("ROSE · You")
       and "K of N" kept; **Takes** for the current line (each row: "Take 2",
       its length, play, With cue, a radio to choose it, Delete on unchosen
       takes; then **Record again**); **Cast** (`CastUI.list` over the
       production's cast, a held part showing its performer); **Listen
       through from here** (`ListenThrough` from the current line; the reader
       follows it); **Delete unused takes** (`confirm()` naming the count,
       hidden when there are none) and **Microphone** (the check again); then the keys
       (*Replaced* 2026-12-18: "Done with this part (enabled when every line has a usable take)"; the dock's
       **Done** is §4.10d item 3). From **860 px** of
       reader width (`ReaderCore.SPREAD_MIN`, the spread width) it is a
       360 px column beside the script (`.rd[data-studio=wide]`), the
       script laid out again in the rest (two facing pages once it still
       holds 860); narrower, it is a `<dialog>` sheet (the reader's sheet:
       full screen on a phone, a card from 600 px) opened from the Studio
       icon or the status row.
     - **Keys** (the reader's handler first, so nothing reaches the player):
       Space records, stops, cancels, or (in Run through) starts and pauses;
       `J` / `K` my next and previous line (current, and the page turned to
       it); `R` records the current line again (Again in a review); Return
       keeps in a review; arrows and Page keys turn pages as before.
     - **States**, in the dock's status area, each in place of the
       transport until it clears: this browser cannot record ("This browser
       cannot record."); the microphone check, once a page load (§4.10d item 5;
       *Replaced* 2026-12-18: the headphones checkbox every session and the room tone countdown); a refused or missing microphone and a take
       not saved (§4.10's words, in the error color, with Start recording
       again). Signed out or offline records as usual: no account line ever
       stands beside the record control (Decision 079, F11; *replaced*
       2026-11-15: "signed out ("Recording needs an account." and Sign in
       ...)").
     - **Leaving**: Close goes back to the cast sheet (or where the person
       came from); leaving the reader ends the session and stops the
       microphone, as leaving the recorder did A local, unshared production
       left with no take is deleted then (PLAYS-DESIGN §2.3 rule 3a).
     - *Replaced*: the recorder's own page (`?production=&part=`): "the
       top (close, the part over the play, "K of N" kept), the strip ... the
       dock. At 1100 px and wider, "In this scene" (faces) on the left and
       this line's aids and the keys on the right" (§4.10b's fixed slots).
  14a. **Stage directions and Sound as parts; the sound board** (B32,
     `docs/research/design/B32-sound-board.md` §2-§3 and §7 are binding on
     the verbs; Decision 091 on the mix; owner 2026-11-26: *"I'd like to add
     the ability to record both stage direction (as a character) and foley
     sounds within a well-designed foley (or sound effects, depending on the
     need of the play) soundboard/interface that would allow someone to add
     sounds in the backgrounds of a recording."*). Code: `js/sound-core.js`
     (no DOM: slots, placement edits, the pack manifest reader, search, the
     live listen's cue schedule), `js/sound-store.js` (the pack in Cache
     Storage `ed-sounds-1`, own sounds in `ed-plays` under `sounds/mine/`, the
     mix's resolver, audition), `js/sound-studio.js` (the Sound part's
     studio and the board); tests `js/sound.test.js`; frames
     `tools/web_fit_sound.py`.
     - **The cast sheet** lists **Sound** after the speaking parts on every
       script (`PlaysCore.castParts` always ends Sound, then Stage directions
       when the script has any). Sound's row: "N cues" (the reader's cue
       rows), "Add sounds" with none; taken, "9 of 12 cues · 2 beds". Stage
       directions' row keeps its voice chip ("Not read" until cast); taken,
       "6 of 22 recorded · the rest silent". A shared production lists Sound
       only where its record holds the part (the Worker's cast is unchanged).
     - **Stage directions** in the studio: each direction line carries the
       take state at its line end (`.rd-take`), records as any line, and
       an unrecorded direction is silent and never keeps the play from being Recorded;
       the part is done when every direction has a take, and until then its holder may
       **Leave silent** or **Put down** (*Replaced* 2026-12-18: "Done with this part is enabled from the first take").
     - **The Sound part's studio** (`?read=&production=&part=sound`): each cue
       row on the page is a **slot** with the take state at its end (an empty
       ring, the number of sounds in it, or a dash for Leave silent); the
       current slot is outlined in ink (`.sb-cur`); its chosen sounds are
       listed under the cue in caption type ("Thunder, close · After"); a bed
       draws a 3 px rule in the left margin from its first line to its last.
       The dock's **Add a sound** (a plus beside the cue count; the words when the script prints no cue) asks
       "Tap the line it starts on." and puts a slot at that line's end; a right click or a long press on any line
       offers **Add a sound here** as the shortcut (a slot removed when left empty; December 2026 audit W19). The dock: one
       status row, "Cue 13 of 34 · Thunder, close · After" (no mode
       control). The transport: **Sounds** (the board), Previous slot, the
       round record control (a performed cue: a take on the slot, never a
       line's chosen take; the microphone check, without its headphones question, at the page
       load's first press, §4.10d item 5), Next slot, Listen from here. Keys:
       `J` / `K` next and previous slot, Space records, `S` the board, `L`
       hears the slot in place.
     - **The board** (a `<dialog>` sheet below 860 px of reader width, the
       studio's 360 px panel from it): the slot ("CUE 13 OF 34 · URIAH" and
       the cue's words), **Done**, and **Leave silent** while empty; **In this
       cue** (each sound: play, title, its length and placement, Remove; for
       the selected one Before · Under · After · Bed as `.pl-mode` radios,
       **Start** −/+ in 0.1 s down to −2 s, **Level and fades** (a
       `<details>`: level −12 to +6 dB, fade in and out 0, 0.2, 0.5, 1, 2 s,
       Under's length Whole or Loop to the end of the line, Under voices the
       lane's or the cue's own, Off included), a Bed's **Until** (a tap on a
       line of the page; the sheet steps aside while it waits) and **Establish** (Off, 2 s, 3 s, 4 s; a select,
       PLAYS-DESIGN §4.2), and **Hear it
       in place**); **Search** (`<input type="search">`, opened holding the
       first word of the cue that is a tag in the pack, else the first word a
       Make it yourself passage answers, else empty; titles and tags); one row of single-select category chips, the pack's own then
       **Mine**; the results (56 px rows: audition, title, "0:06 · OpenGameArt
       · CC0", **Add** / **In cue**; a tap on the title opens its record:
       source, license, evidence, date checked). A category not downloaded
       heads its rows with "Weather · 1.3 MB" and **Download**, its rows
       dimmed; offline, "1.3 MB · Offline".
     - **The pack is a source that may be absent** (BACKLOG-LOOP round 3:
       its hosting waits on the owner). `CONFIG.sounds.manifest` null: the
       library shows nothing and the board is search over Mine, Mine,
       performed cues and Leave silent. Configured but unreachable: one line,
       "The sounds are not downloaded yet." with Try again. A manifest row
       without a license in {CC0-1.0, PDM-1.0, US-pre-1926}, an evidence URL
       and a checked date, or from a refused host, is never listed.
     - **What a new sound starts as** (2026-12-25, craft bible C9). *A cue that is made to play once is placed to play once; only a sound its source marks as a loop starts as a bed.*
       Ambience, and music marked as a loop, start as a Bed. Music marked
       play-once takes the cue's own placement (§3.3), with no loop and no
       fades, and is still ducked by the music lane. Picking Bed by hand works
       as before, loop included; sounds already placed do not change.
     - **Make it yourself** (2026-12-25, craft bible C6, B7). *At most one quoted passage, only where the search or category asks for it, always with author, book, and year.*
       It comes from `catalog/plays/craft-words.json` (CATALOG-CONTRACT §4.2):
       under the results, or in the empty state above Record it. With words
       typed, they decide; with none, the chosen category's title. No match,
       nothing. The citation (with the page) is a link that opens the page it
       is printed on. No heading, no box, no other words.
     - **Hide sound names** (2026-12-25, craft bible C11, B14). *A switch that turns the library into a listening game: play a sound, say what it is, then show its name.*
       Off each time the board opens; never stored or scored. On: the search
       field, the category chips and their names, **In this cue**, the quoted
       passage and the Mine tools step aside; every sound of the pack and then
       of Mine is listed in the pack's order as "Sound 1", "Sound 2" with only
       its length, and its accessible names say the number ("Play Sound 2").
       **Show name** stands where Add stood and reveals that one row (its
       title, source line, and Add); the others stay hidden. A category not
       downloaded heads its rows with its size and **Download**.
     - **Mine** (own sounds, B32 §3.4): this device only, never synced,
       uploaded, shared or published; the production stores the id. **Record a
       sound** (up to 30 s, the microphone check without its headphones question: nothing plays) and **Bring a
       file** (`<input type="file" accept="audio/*">`, up to 10 minutes and
       50 MB, stored as a 16-bit 48 kHz WAV). Export my data carries them
       (docs/EXPORT.md `ownSounds[]`). A slot whose own sound is not here
       reads "On another device" and plays nothing. A pack sound whose pack is
       not here is named by its id in words ("Rain steady"), never by the id
       (every platform, 2026-12-25).
     - **Listening**: Listen through and Listen from here play the cues at
       their anchors live, ducked while a voice entry sounds; a complete play
       renders through `PlaysCore.renderMix` with the duck. A sound the device
       lacks refuses the mix naming it: "2 sounds are on another device: Owl
       at night, Gate creak." with **Export without them** and Cancel.
     - **States** (B32 §7): the manifest loading, three skeleton rows; no
       match, "No sound called “zeppelin”." with **Record it**; Mine empty,
       "No sounds of your own yet." with Record a sound and Bring a file; a
       failed category download says so in its header with Try again. No hint
       banner, no walkthrough. **Record a sound** follows PLAYS-DESIGN §4.7:
       while it records, "Recording 0:03", the level meter and Stop; a
       refused, missing or busy microphone is named (`PlaysCore.micRefusal`)
       and the button reads **Try again**; a recording with no onset is not
       kept ("The microphone heard nothing."); an input that dies keeps what
       it heard ("The microphone stopped."). The microphone check opens first, once a
       page load, with one Start recording (§4.10d item 5); the performed cue's take is the studio's.
  15. **Marks** (Decision 076 S5; PLAYS-DESIGN §2.10 is binding on the
     verbs; owner 2026-11-14: *"...and mark them up and do all of the
     things that a good book/script reading experience should contain."*).
     Code: `js/marks-core.js` (no DOM: the anchor, snapping to words, the
     overlap rules, re-anchoring a revision, the notebook's order, storage
     and the export rows), `js/marks.js` (the bar, drawing, the notebook);
     tests `js/marks.test.js` and the golden
     `catalog/tests/golden/marks_anchor.json`; frames
     `tools/web_fit_marks.py`.
     - **Selecting**: the browser's own selection (the Selection API) over
       the page's runs; each run's `data-at` maps a selection's ends to
       (line id, offset), and a selection across lines becomes one anchor
       per line. Nothing in the page blocks selection except Hide my lines'
       bars (`user-select: none`, as before).
     - **The mark bar** (`.mk-bar`): while a selection inside the page is
       not empty, a floating bar of six 44 px buttons sits centered over the
       page's foot, above the dock and the bottom bar (never beside the
       selection, so it never meets the browser's own selection menu on a
       phone): Highlight (a swatch in the last hue), Underline, Breath,
       Pause, Beat, Note, each an inline SVG (R-ICON-1) with an
       `aria-label` and a `title` naming its key. A tap on a mark opens the
       same bar for that mark: a highlight's four hue swatches (radios) and
       Delete; Delete for an underline, breath or pause; Edit and Delete for
       a beat or a note. After a delete the bar shows **Undo** until the
       next mark, tap or page turn. Esc, a tap elsewhere or a turn closes
       it. A press on the bar never clears the selection
       (`pointerdown` default prevented).
     - **Drawing**: highlights, underlines and notes' dotted rules are
       painted with the CSS Custom Highlight API (`CSS.highlights`, one
       `Highlight` per hue, one for underlines, one for notes; styled by
       `::highlight(ed-mk-…)` with `--color-mark-*`), so the page's text and
       layout never change for them. Breath, pause, beat and a note's glyph
       are empty inline elements (`.mk`) set into the run at their offset,
       their glyph drawn by `::before` / `::after` from `data-label`, so no
       character ever joins the script's text (`textContent` and every
       offset stay the script's); a point mark lays the pages out again.
       Browsers without the Highlight API (Safari before 17.2, Firefox
       before 140) draw the point marks and list everything in the
       notebook, but paint no tint or rule; nothing else changes.
     - **Beat and note** open a `<dialog>` (the reader's sheet): the marked
       words as a caption, then a field (a beat's label, `maxlength` 24; a
       note's `<textarea>`), Save and, for an existing mark, Delete.
     - **The notebook**: a fifth top-bar icon, **Marks**, opens a sheet:
       a **Show marks** switch (`ed.marks.prefs`), then every mark in script
       order (rows: glyph in its hue, the speaker in caption type, the
       words, a beat's label, a note), a tap closing the sheet and going to
       the line with the outline (`goIndex(..., { flash: true })`); then
       "Not placed" with each lost mark's words, note and a Delete. Empty:
       "Select words on the page to mark them."
     - **Keys**, with a selection in the page (the reader's handler, so
       nothing reaches the player): `H`, `U`, `/`, `P`, `B`, `N`, Esc.
       The studio's Space, `J`, `K`, `R` and Return are unchanged.
     - **Storage**: `localStorage` `ed.marks.<script id>`, `{format: 1,
       script, marks: [...]}`, every access guarded; a failed write shows
       "Marks are not being saved on this device." with the warning glyph
       in the bar and the notebook. **Export my data** (Library) adds
       `marks[]` (docs/EXPORT.md).
     - **With the studio**: the page's marks are drawn under the studio's
       take state and outlines; a tap on a mark opens the mark, any other
       tap on my line makes it current (`Studio.tap` runs after the marks').
- **§4.16b Print and line numbers** (PLAYS-DESIGN §2.17, §2.7 rule 11a). The reader's Text sheet has **Line numbers** (a checkbox) and **Print**; a play's page and an own script's page have **Print**. Print opens one dialog: **Part** (Whole script, or one part, the chosen part first) and **Print**. ⌘P or Ctrl P in the reader opens it too. The printed pages are their own element, shown only to `@media print`.


- **§4.17 Reading together: the read room** (Decision 082; PLAYS-DESIGN §12 is binding on the
  verbs, roles, modes and failure words; research R3c §3.2, §3.3, §5.0, §5.0a, §6; built T3,
  2026-11-19). Owner, 2026-11-19: *"We also need to build out how someone would do this with a
  bunch of different devices in the same room (whether a classroom of kids or a group of adults
  doing a table read)."* Code: `js/read-core.js` (pure, the protocol's client side, golden-checked
  against `worker/test/read-golden.json` in `js/read.test.js`), `js/read-session.js` (the
  transport, no DOM), `js/read-ui.js` (the join page, the room bar on the reader, the screen);
  every call is `API.read` (§2.1a). Not on a TV (`html.tv`), as §4.11.
  1. **The link**: `/read/{CODE}` (forwarded by `404.html` to `?read-room={CODE}`; DEEP_LINKS.md)
     and `?read-room={CODE}` open the **join page** (`view-readroom`, lighting Record).
     `?read-room={CODE}&screen=1` (the path's `?screen`) opens the shared screen (§4.18). The
     code is normalized as the protocol says; a bad one is the refusal "That is not a reading
     code." over the two descriptions. Joining takes a tap (Join), never the link alone, except a
     class reading's link on a device with no seat (below). **`/read` with no code**
     (`?read-room=`), the address a share card names, is the page "Join" of §4.15 item 0. A class reading's link carries
     `#class={CLASS CODE}`; `ReadUI.takeClassLink` holds it for the tab (`sessionStorage`
     `ed.classCode`, with the room it came with) and clears it from the address.
  2. **The join page** (one column, 560 px max): the code large in tabular figures split 3 + 3,
     then one primary action. An adult room: **Join** opens the reader following; **Parts** in the
     room bar opens a `<dialog>` of the parts, largest first, each a row with its line count and
     **Take** (first claim wins; a taken part reads "Taken", because a read room carries no
     names) or **Release**; following without a part is the default. A class room: the
     device's seat key from this tab (`sessionStorage` `ed.seats`) joins at once; without one,
     **Class code**, then the class's names as a list of buttons (no typing a name, R3c §4.2).
     When the link carried the class code (W06), the page goes on by itself to the names: no
     Join press and no second code. A room code typed by hand still asks for the class code
     (the Worker names a class's seats only for its code; PLAYS-DESIGN §12.1 rule 2a).
     A held name answers "Someone is already in on another device." with **Move here**. "This
     reading is full." (409 `room_full`) and "Joining is locked." are the only lines under the
     action, with the other refusals of `ReadCore.refusal`.
  3. **Following** reuses the reader (§4.16) with a room attached (`Reader.open(..., { room })`,
     the studio's seam pattern): the page turns to the room's cursor and lights it (`rd-now`),
     my lines carry the I'm playing tint (from my claims or my seat's assignments, ranges
     included; the reader's own part select steps aside), and a touch to the text stops
     following, with **Back to the line** (§4.16a's seam). The room bar sits above the bottom
     bar: on the left one fact, "Next: you, in 3 lines" / "Your line" / the part now reading; on
     the right "{n} here" (tabular), a button for everyone that opens **Here** (item 12). No
     sound plays from a reader's device.
  4. **The leader** (whoever `you.leads`): **Back** and **Next** in the room bar (Next is the
     ink primary, 44 px), and the keys: ArrowRight, ArrowDown, PageDown, Space and Enter move on;
     ArrowLeft, ArrowUp, PageUp move back (a page-turn pedal is a keyboard). Every move carries
     the cursor generation; a stale one resyncs silently. The **mode** is on the bar itself, a
     native radio group above Back and Next (Table read / Rehearse / Record; December 2026
     audit W25: it was inside the disclosure, three levels from a class that wants to record
     together). A `<details>` "Reading" disclosure in the bar holds the rare jobs: **Lock
     joining**, **Open the screen** (the `&screen=1` link in a new window), **End the reading**
     (`confirm()`). For whoever may remove a member (PLAYS-DESIGN §12.13), **Here** (item 12)
     lists, under its share card, each member by name, seat or "A screen", "Away" when away, and
     **Remove** (`confirm()` "Remove {name} and lock joining?"). Closing the reader leaves the room
     and lands where the person came from (W36): a class's teacher on the class page, anyone
     else one step back, a link opened cold on Record. A reader's own arrows turn their page as in §4.16 and stop following.
  5. **Rehearse** adds the reader's **Hide my lines** (peek on tap) and, for the leader,
     **Again** (the cursor back to the scene's first line, ReadCore.sceneStart).
  6. **Failure words** (PLAYS-DESIGN §12.6, each a warning or a refusal): "Waiting for the
     teacher" / "Waiting for {seat}" / "Waiting for the leader" while `waiting_for_leader`;
     "{seat}'s device is away" with **Skip** for the leader when the line now is a seat's and no
     device holds it; "Slow connection" only while the cursor is slower than 2 s; "You are
     offline."; "This reading has ended." with Close. A reload rejoins with this tab's member key
     (`sessionStorage` `ed.read`), never localStorage or a URL.
  7. **Start a reading** (Read together): on a play's page it opens an adult room as leader; on
     the class page (§4.19) a class room. Both land on `?read-room={CODE}`. An own script shares first
     (PLAYS-DESIGN §13 item 13), and every device in its room that lacks the script, the screen too, fetches it with
     its member key; one that was removed, was reported, or did not arrive whole is its refusal in place of the
     reader, with Try again.
  8. **The clock**: every answer and pong is a sample (`API.read.samples()`), and the session's
     `offset()` is ReadCore.clockOffset for T4's delay gate; `?readdiag=1` logs it, nothing on
     screen.
  9. **Record in the room** (T5; PLAYS-DESIGN §12.10 is binding; `js/read-record.js`, no DOM, over
     the studio's `RecordingSession.recordInRoom`). The Reading menu's Mode gains **Record**. In
     Record mode a row joins the room bar: a reader who holds lines taps **Start recording** once
     (`btn-record`, red: Decision 064, red means recording); then their microphone opens by itself
     when the cursor reaches their line, the line wears `rd-rec` (the studio's red outline), and the
     row says **Recording 0:03** with the level meter and **Stop** (PLAYS-DESIGN §4.7: a refusal
     names its cause and Start recording reads **Try again**; a silent take, a dead input and a
     page left mid-take each say their one sentence in the row, and after the last two the device
     records again only at Start recording; Stop pulses on a line past twice its length; the
     screen stays awake while this device is recording). Other devices' fact reads "{name} is reading" and the row
     "Quiet while others record". Waiting takes read "{n} takes on this device". The receiving
     device's row holds **Takes** (a `<dialog>` sheet): counts per reader, each speaking line's
     state (Recorded, On {name}'s device, Waiting, Open) with Play and Again, Approve and Again with
     a note in a class production, then Listen through, Export, and Publish under my name (13 and
     over, with the CC0 consent; "An under-13 class never publishes." otherwise). The menu adds
     **Record every line here** (One microphone) in Record mode.
  10. **Names on join**: the join page carries an optional "Your name" field (the account's name
      when it has one, else the last typed on this device, `localStorage` `ed.readName`, a
      convenience); hidden once the room turns out to be a class's.
  11. **Add a screen**: the Reading menu holds a field "Code on the TV" and **Add a screen**
      (`API.read.attachScreen`), its refusals one line under it.
  12. **Here and the share card** (December 2026 audit W02; PLAYS-DESIGN §12.1 rule 2a;
      `js/share-card.js`, `ShareCard.make`). "{n} here" opens the `<dialog>` **Here** for
      everyone. It is headed by the room's share card, one centered column: a QR code of the
      room's link (`{origin}/read/{CODE}`; at most 208 px), the address to type
      (`eardrama.org/read`, body strong), the code split 3 + 3 at the page-title size, and
      **Share link** (`shareTarget`: the share sheet, else the clipboard, the button reading
      "Link copied" for two seconds; if both fail the link appears in a read-only field,
      selected). Whoever opens a room alone sees Here by itself once (`sessionStorage`
      `ed.readShown`; never again on a reload, never over another sheet). On the teacher's
      device a class reading's link and QR code gain `#class={CLASS CODE}`.
      **The QR code** is the site's own encoder (`js/qr-core.js`: byte mode, level M, versions
      1 to 10, the mask by the standard's penalty score; no third-party code, Decision 084),
      drawn as inline SVG, black on white in both themes with a four-module quiet zone.
      `js/qr.test.js` holds it to the standard's format strings, a decoder of its own (every
      block's syndromes zero, the text read back, all eight masks, versions 1 to 10) and a
      matrix from another encoder; `tools/web_fit_join.py` decodes each frame's code with
      `zbarimg` where that is installed. Frames: `join-leader-card-*`, `join-class-room-card-*`.

- **§4.18 The shared screen** (`?read-room={CODE}&screen=1`; PLAYS-DESIGN §12.2 "Screen"; R3c
  §3.2). A projector's browser, full screen: joins as `role: "screen"` (no seat, holds nothing,
  never leads, records nothing). One centered column on the page ground: the line before
  (muted), **the current line large** (the speaker's name over it in the part hue), then the two
  after (muted); the bottom corner holds the room's share card laid in a row (§4.17 item 12: the
  QR code at `clamp(88px, 14vh, 168px)`, the address `eardrama.org/read` over the code split 3 + 3,
  no button: nobody touches a screen) and "{n} here". The browser's own Fullscreen (a tap on **Full screen**) and **Read open parts**,
  off by default, are its only controls: turned on at the screen, a line nobody holds is read
  aloud by the existing live stand-in voice (`StandInVoice`, PLAYS-DESIGN §5: never stored,
  never mixed), and only by the screen. (The protocol carries no leader switch for it yet, so the
  person at the screen, the leader in a classroom, turns it on there; T4 asks for the message.)
  `?mute=1` keeps it silent. Waiting and ended states read as §4.17 item 6. (T5) The protocol now
  carries Read open parts (`read_open`, the leader's message, which the screen obeys); the voice
  stops the moment the cursor moves, so it never sounds during a take. **Pairing**:
  `?read-room=pair&screen=1` (`/read/pair?screen`) is the screen with no code yet: "Show a reading",
  the pairing code large in tabular figures split 3 + 3, and one line, "On the leader's device:
  Reading, then Add a screen."; it waits (every 2 s) and becomes the room's screen when a leader
  adds it, a fresh code replacing an expired one without a word (PLAYS-DESIGN §12.10 item 9).
  The pairing page wears no share card: its code is typed on the leader's device, not at
  `/read`, and an address above it would send people to a field that refuses it.

- **§4.19 The class page** (`?class={id}`, lighting Library; R3c §4.1-§4.6; PLAYS-DESIGN §12.4;
  `learner-experience-design` §2-§3). Reached from Library's Making side and Record's class door, where each class the
  person teaches is a link. Code: `js/class-ui.js`; every call `API.plays`. The order is
  what needs the teacher now, never a dashboard:
  The order is the period's (December 2026 audit R5): how the class gets in, the reading, each
  play, the takes to review, the names, the class itself. Gate and frames: `tools/web_fit_class.py`.
  1. **The head**: the class name (h1) and the class's **share card** in its row form (§4.17
     item 9: the QR code of `{origin}/parts#class={CODE}` beside the address `eardrama.org/parts`
     and the code 4 + 4), then **Show code**: a `<dialog>` for the projector (the window on a
     phone, up to 1100 px wide from 600 px) holding the same card at its largest sizes with
     Share link (W22). Under 13 without the school's consent reads "Waits for the school's
     consent" (a fact), and **School approval** follows the head: the checkbox, "Approved by",
     and **Confirm approval** (W38: it read "Record", which here means the microphone).
  2. **Now** (only once the class has a play): a native select of the class's plays when there
     are several, the mode (**Table read / Rehearse / Record**, native radios; W25), then
     **Start a reading**, which opens a class room as leader and goes to it. While this tab
     still holds a room it opened from this page (`sessionStorage`: `ed.classRooms` beside the
     room's own `ed.read`), the box leads with that play's name and **Rejoin the reading**, and
     Start a reading steps down from primary. Close in the room leaves it for good (the Worker
     lets no one back in by account), so Rejoin is offered only for a room the tab is still in.
  3. **Waiting for you**: "{n} takes to review" when any wait, a link to the review section.
  4. **Plays**: each class production is a card: its title; **Listen through** first, in the
     primary style, once every speaking line has a chosen take (W21; pressed, the production's
     own listen-through box of §4.10a opens in the card and plays, one card at a time);
     **Cast** (the casting board); **Open** (the production's cast sheet, `PlaysUI.openShared`,
     where it is recorded, heard, saved and published); then its progress per seat ("12 of 15
     lines recorded", approved and again counts; counts only, never a ranking). Under the cards
     **Pick a play** (a native select of the play library by name, `PlaysCore.pickList`: a
     title two plays share carries its author, then its length), then the teacher's own scripts under "Your scripts"
     ("Only this class can read this script." while one is picked), and **Make**, which makes the
     production and lands on its casting board: the cast comes before the reading, and a
     production is never made by starting one. A play whose script is owed says "The
     script was not sent." with **Try again**; a removed one, "This script was removed." Export class adds each own
     script's lines, from this browser or the Worker; one that does not load is said, and the rest is saved.
  5. **Review** (item 7).
  5a. **Seats**: one row per name with "On a device" when claimed, **New PIN** (a Seat cards
     class: PLAYS-DESIGN §12.4; it opens item 9's page with that seat's one card), **Release** (a
     claimed seat) and **Remove** (`confirm()`, it drops the seat's casting); then **Print seat
     cards** (a Seat cards class with names; item 9); under them a `<textarea>` "Names, one a
     line" and **Add**, its refusals listed under it by name. Empty: one fact, "No names yet.",
     and the textarea is the one action.
  5b. **Class**: when it ends, Change date, **Way in** (a native select, **Seat cards** or **Code
     and name**, `PATCH { access }`; absent for an under-13 class, which is always Seat cards),
     **New code** (`confirm()`: "Give the class a new code? The old code stops working."; it also
     reopens a card door closed by wrong PINs), Export class, Delete class. While wrong PINs have
     closed the door, Seats opens with "Card sign-in is locked." and **Unlock**. A class made on the
     web is a Seat cards class (`createClass` sends `access: "card"`); the choice is made here,
     not at making, since one select is fewer words than a question nobody can answer before
     the class exists.
  6. **The casting board** (`?class={id}&cast={production id}`): the seats as draggable chips
     with their totals (lines, words; tabular), then the parts largest first, each row the part
     name in its hue, its facts (lines, words, scenes, longest speech) and a native `<select>` of
     the seats (the keyboard alternative to dragging; drop a chip on a row to assign).
     **Split by scene** opens a `<dialog>` with one select per scene range of that part. **Fill
     evenly** (a proposal over the open parts, ReadCore.fillEvenly), **Clear**, then **Save**
     (PUT the whole casting; `422 bad_assignments` reads "Two seats hold one line."). The app
     never suggests who reads what and never labels a reader. The tools end with **Show code**
     (item 1's sheet), which also opens by itself after the first Save of a visit that leaves
     someone cast (W22): what the class needs next is the way in. Only parts that hold lines
     are rows: Sound's cues sit inside other lines (B32), and a row for it broke the board
     on every play until 2026-12-18. When names outnumber the parts a line under the tools says
     "{N} names have no lines." before Save (`.cb-none`, `ReadCore.seatsWithoutLines`), and **Share
     lines** appears beside Fill evenly: each name with nothing takes a run of lines from the heaviest
     holder, halved at the middle of its words (`ReadCore.shareLines`, by the script's numbers, never
     by the reader). Walk WK-01, 2026-12-19.
     The share card (item 1, the Here sheet) carries **Show on screen** where the browser has full
     screen: the card alone, its QR code and code sized to the window, a click or Escape leaves (WK-09).
  7. **Review**: while the class page is open and shown the teacher's device holds the pickup
     (`GET .../takes/inbox`) so seats' takes pass through to it (Decision 082; nothing waits on
     the Worker); a hidden tab holds none, and after 30 minutes with no take the pickup stops and
     a **Keep receiving takes** button (`btn`) above the review starts it again
     (`RelayCore.receive`; PLAYS-DESIGN §12.11 item 4). **Each arriving take is kept** (December
     2026 audit W03): the class page makes this browser's production of that class play
     (`PlaysShare.localFor`, the one the cast sheet opens) and writes the take into it
     (`bringHome`), exactly as the cast sheet's pickup does, so a reload, a closed laptop or the
     next day loses nothing and Listen through and export hold it. The Worker hands a take over
     before it writes the take's row, so both pickups bring it home through
     `PlaysShare.receivedTake`, which reads the record until it chooses the take and never drops
     the bytes (December 2026 walk WT-02); the cast sheet then redraws from that record, one read
     a take (WT-02b). A pickup is held only for a
     play whose production is in this browser (its script loaded), so nothing is accepted that
     cannot be kept; and a take that arrives while a pickup is being stopped is still handed
     over. The Worker keeps no take and refuses a second send of one (`take_exists`), so a take
     that was received before this rule and lost with its tab is recorded again by its seat.
     The queue lists the seats' chosen takes without a review, in script order: the line, the
     seat, **Play** (from this browser's store), **Approve**, and **Again** with a typed note
     (500 characters at most, shown to that seat only). A take this device does not hold reads
     "On another device" with Approve and Again disabled and no note: a take is reviewed only
     where it can be heard.
  8. **States**: loading (the state box), error with Retry, signed out ("Classes need an
     account." with Sign in, the sheet carrying the same reason). **Offline** is read when it
     changes, never once at draw (W27): on the browser's `offline` event "You are offline."
     stands under the head and every write is disabled; on `online` they come back and a
     stopped pickup starts again, with no reload. The casting board's Save follows the same rule.
  9. **Seat cards** (H7, PLAYS-DESIGN §12.4): Print seat cards asks `POST /classes/:id/cards`
     (a fresh PIN for each seat on no device) and opens a page above the app (`#seat-cards`, a
     fixed section, Escape or **Done** closes it and forgets the PINs): the class name (h1),
     **Print** (`window.print()`) and **Done**, then the cards, each black on white in both themes
     as it prints, with a dashed cut line: the class, the seat's name, the PIN at the page-title
     size, the QR code of `/parts#class={CODE}` (`ShareCard.qr`), the address and the code 4 + 4.
     On screen the cards flow one to a row at 375 px and more across when wider; printed
     (`@media print`), everything else in `<body>` is hidden and the cards are 8 to a page, two
     across and four down, 62 mm tall on 12 mm margins, which fits A4 and Letter alike
     (`ReadCore.cardPages`). Every seat on a device: "Every seat is on a device." No tracking, no
     request beyond the one that made the PINs. Gate: `tools/web_fit_class.py` (prints 10 cards to
     PDF on A4 and Letter and counts 2 pages each).


- **§4.20 Your parts and Relay across time** (`?read-room=parts`, lighting Record; PLAYS-DESIGN §12.11;
  `native-platform-first`, `mobile-first-density-design`). Code: `js/parts-ui.js` (the page),
  `js/relay-core.js` (the sender's rules, no DOM), `js/relay-watch.js` (one sender per production,
  started with the app when this device has takes to pass through); every call is `API.plays`.
  1. **Your parts** (a seat at home). No seat yet: the class code, then the way the class lets a
     student in (`ReadUI.classWay`: a join with no PIN, which names nobody). A **Seat cards** class
     asks for the **PIN** (`ReadUI.pinStep`: four digits, `inputmode="numeric"`, **Join**; a class
     link `#class=CODE` goes straight to it) and shows the seat's name only once the PIN is right;
     its sentences are PLAYS-DESIGN §12.4's (`seat_pin_required`, `seat_pin_wrong`,
     `seat_pin_locked`, `seat_in_use` with "Your teacher can free it.", offline). A **Code and
     name** class shows its names as buttons (the join page's own two steps; no account, nothing
     typed but the code). The join page's class step (a class room's seatless device) takes the
     same two ways. **A seat only stored
     on the device** (a production linked to it, from an earlier tab) is not shown: the page
     asks who is here first, the stored names as buttons with **Not you** (December 2026 audit
     W20, the shared-cart rule of §4.17 item 2); the name's button takes the seat up again in
     this tab, with no code. With a seat: its name and class (h2) with **Not you** beside it,
     which forgets the seat on this device (its production goes when every take in it was sent;
     one with a take still waiting is kept, put down, so the take still reaches the teacher),
     then each class production with a part's name and line count and **Record** (the studio
     opens on a production kept on this device, linked to the seat; its key stays with the takes, so
     the takes can reach the teacher whenever the app is open). Under it every line the seat holds, as
     its first words, with the take's state.
  2. **The states** (one caption under a line that has a take; a line with none shows nothing):
     "On this device · sends when {name} is in Ear Drama", "Sending", "Sent", then the teacher's review
     on its own line, "Approved" or "Again · {note}" (the refusal colour only for Again). A refusal that
     leaves the queue shows the Worker's own words. The join page carries a quiet **Your parts** link.
     A class's own script is fetched with the seat key and kept with the seat's production; its refusal stands where
     the parts would: "This script was removed.", "Your teacher has not sent this script yet.", "This script did not arrive whole."
  3. **A member's takes** (the director's cast sheet for a shared production) carry the same rows under
     "Your takes", the sender working while the page is open; **Upload** stays as the manual door.
  4. **The teacher's progress list** (§4.19 item 5) refreshes on each arrival ("3 of 43 lines recorded").
  5. **Publish held back.** A maker with no account (an adult room's reader, credited by the name they
     gave) is listed with the performers as not yet agreed, and Publish stays disabled until they have.
  6. **States**: loading, error with Retry, "No parts yet." (a fact); offline shows the waiting state.
     Frames: `docs/research/design/img/t6/` (`node tools/relay_frames.mjs`), light and dark, 375 and 1440.

- **§4.21 Adding a script** (`?view=record&add=1`, then `?script={id}&edit=parts`; PLAYS-DESIGN §13
  binding; Decision 088.3). Code: `js/own-ui.js` (the pages), `js/own-store.js` (what is kept),
  `js/own-core.js` (the grammar); tests `js/own.test.js`; frames and gate `tools/web_fit_own.py`. Not on a TV.
  1. **The page** is full-height in the reader's bar grammar (§4.16 item 2): a way out, the title, one
     primary action (Next, then Done). The tab bar steps aside on a phone (`body.scripting`); the sidebar stays.
  2. **The text**: a Title field and a native `<textarea>`, **Paste** (`navigator.clipboard.readText`,
     absent where the browser has none) and **Open a file** (`<input type=file
     accept=".txt,.fountain,.md,.docx,.odt,.rtf,.html,.htm,text/plain">`); a drop on the page and a paste outside the fields are the
     same. A Word, OpenDocument, RTF or web-page file is read by `js/script-import.js` into plain lines
     (a paragraph a line, a table row a line of cells between tabs; bold, comments, headers and footnotes
     left out) and lands in the Script field as if pasted (Google Docs "download as" gives any of them). A
     PDF cannot be read here: "Copy the text from the PDF and paste it." The empty Script field shows a
     three-line sample as its placeholder (`ANNA: Who is there.` / `(A knock.)` / `BEN: Only me.`), and when
     no part is found Next still goes on, to a parts page where every line is No part.
     Tests `js/script-import.test.js`, gate `tools/web_fit_own.py` (opens a .docx through the file input). A file over text already there asks first ("Replace the text?"). The foot is one caption: the
     count ("9 parts · 297 lines") and, once it is true, "Kept on this device". Refusals stand there:
     "That file is too long.", "That file is over 5 MB.", "That file could not be read.", "That is not a text file.", "That text is too long.", "This browser is out
     of space."; Next with no title puts the focus there with "Add a title." "That text is too long." is judged as it
     is typed, on what Done would keep (`OwnCore.builtRefusal`: every line with its id and its part).
  3. **The parts page**: Back, the title (a button that renames the script) over its count, Undo, Done. Under
     it the strip ("2 lines have no part", Next), absent when there are none; the parts as chips, largest first,
     four on a phone and eight from 860 px, then "N more", and **+ Part**. The script is the reader's speaker-over-speech page (§4.16
     item 3, `Reader.drawLine`); a No part line is a dashed box in the warning color with its two nearest
     speakers, Direction and More.
  4. **Drawn by window**: the lines stand in blocks of fifty, each `content-visibility: auto`, so the
     browser lays out and paints only those near the screen while every line stays in the page for find and
     for a screen reader; a step redraws only the lines it changed. While a
     sheet is open (the page behind is inert) the far blocks rest, `hidden`: opening one on a Pixel 8a went from 300 ms to 85. (The plays grid avoids it for its
     subgrid, §4.15; nothing here shares rows.) Gate: no step on a 1,700-line play redraws more than a tenth of its lines.
  5. **The line sheet**: one native `<dialog>`, at the foot on a phone, centered from 860 px: the words with the
     cut, the parts (the line's own, its nearest, **All parts** with a field for a new one), Direction, Sound; Split
     here, Join to line above, Edit words, Leave out, **More** (Leave out everything above, Leave out everything below: one step, one Undo). The cut is a slider over the words: a tap
     between two words places it, Left and Right move it a word. A locked line keeps its words, "This line has
     a take." and Edit words. Focus returns to the line.
  6. **Keys**: the lines are one tab stop (Up and Down, Home and End, Enter opens); a No part line's chips join
     the tab order when it is the current line; Control or Command-Z is Undo. The count and each step are announced.
  7. **An own script's page** (`?play=own-…`) is the play's page (§4.10) with the kicker "Your script", its opening
     as a page (whole speeches only), Record this, Read and Read together, its Parts, then "Added by you · Kept on this device" (once shared,
     "Added by you · Shared") and "This script can't be published.", and Edit (once shared, **Edit a copy**), Save as text,
     Delete (the browser's own confirmation). Sharing is item 10.
  8. **States** stand in the page's own bar, as §4.22 item 8's do, so Close is there on a phone: loading is the spinner; a script not here is "This script is not in this browser."; a failed
     read is "This did not load." with Try again; a script with every line left out says "No lines." with
     Undo in reach. Nothing here needs the network. A write that fails says why above the page ("This browser is out of
     space.", else "This browser could not save it.") with Try again, and the page keeps the work.
  9. **Storage**: `ed-plays` version 2 adds the object store `scripts`; version 1's `files` is untouched. A tab still
     open on version 1 keeps the new one out: "Close Ear Drama's other tabs." A connection now closes itself when a newer
     page asks (`versionchange`). `navigator.storage.persist()` is asked when a script is first kept.
  10. **Shared** (PLAYS-DESIGN §13 items 11 to 16 binding; R4-5). A page that had the script open when it was shared
     elsewhere may not write it ("This script is shared."). Code: `js/plays-share.js` (`share`, `sendScript`,
     `scriptOf`, the one resolver) and the views of §4.10a, §4.17, §4.19 and §4.20; tests `js/own-share.test.js`; the
     bench, the frames and their gate `tools/own_share_bench.py` (real browsers and a local Worker).
     Share stands on an unshared production as on any (§4.10a), over the caption "Only people you invite can read this
     script." A shared cast sheet of one carries after its Parts: that caption, or the state's refusal (with Try again
     when it is owed); "This script can't be published."; then **Read together** (its director), **Edit a copy** (who
     brought it) and **Report script** (a member who did not: §4.10a's report form, Copyright added). People names who
     brought it ("Director · added this script").
  11. **Title sheet**: rename, and **Delete** while the script is not Done (`confirm()` "Delete {title}?").
- **§4.22 Casting by ear** (`?cast={episode id}`; PLAYS-DESIGN §13 item 10 binding; Decision 088.3). Code:
  `js/ear-ui.js` (the page), `js/ear-core.js` (what is lit, heard, and tapped), `js/own-core.js` and
  `js/own-store.js` as §4.21; tests `js/ear.test.js`; frames and gate `tools/web_fit_ear.py`. Not on a TV.
  1. **The page** is §4.21's: Close, the episode's title over "37 of 149 lines cast", Undo, Done. "Automatic
     transcript" heads the lines. A name stands over the first line of its run, in its hue; a line of nobody's is muted;
     a left-out line is struck under "Left out". The line being said is outlined in ink.
  2. **The player is the app's own** (`Player`), never a second audio element, and the mini player gives way to the
     page's transport. Nothing plays before a press. `Player.hold` keeps it on the episode at the page's speed (0.75×
     at first, then the last chosen here, never the person's own), and the episode's end starts nothing; leaving lets
     go, and what is playing plays on. Only the default copy is played: a fall to another would put every time off.
     Opening the page pauses another episode. A Listen Together guest is told "Leave Listen together to play this."
  3. **Below 860 px** the parts (chips; from five, two rows that scroll, the speaker's own in sight), **+ Part**, **Leave out** (always in reach) and the transport (the
     clock, back 5 seconds, play, the speed as a native select) dock at the foot. **From 860 px** they are a right rail:
     each part with its number, its count, and a play button that plays the next of its lines and goes back to the place.
     Parts keep the order they were named in, which is their number and their hue here.
  4. **Following** is the reader's (§4.16a): the lit line stays in view; the person's own scroll stops it, with
     **Back to the line**.
  5. **Keys**: 1 to 9 the parts, Space, Left, U (and Control or Command-Z), before the player's own; a control the
     keyboard is on keeps its Space, and a press with the pointer leaves the keyboard where it was. The lines are one tab stop (Up,
     Down, Home, End, Enter). The lit line is announced only while paused.
     The **+ Part** sheet lists the parts under **Rename**: a tap puts that name in the field (a name another part has
     joins the two). The page's title opens a sheet with **Delete** while the casting is not Done.
  6. **The line sheet** (§4.21 item 5's): the words with the cut, the parts, Direction, Sound, Hear it (the line, then
     back), Edit words, Split here, Join to line above, Leave out, Play from here. What it gives a line is that
     line's alone. The episode waits while a sheet is open. A line with a take keeps Hear it, Edit words, Play from here.
  7. **Times** are `API.transcriptCues`: the `.vtt` at archive.org's `/cors/`, the only path it lets a browser read.
     The episode page reads it before it offers the door; when it cannot be had there is no door.
  8. **States** stand in the page's own bar, so Close is there on a phone: loading is the spinner; no times and nothing begun here, "This did not load." with Try again (offline, "You are
     offline."); an episode the catalog does not serve, "Not in the catalog."; a recording that fails, "This recording did not
     load." above the lines with Try again, the casting kept; a transcript or copy remade since, a caption under the
     bar, in sight wherever casting is taken up; a write that fails, as §4.21 item 8. With no network a casting begun here opens if its episode's data was read before.
- **§4.7a Search's filters are one control on a phone, and a page's Play follows the player** (December 2026 audit WL-07, GL-08,
  WK-13, WK-15). Under 768 px Genre, Decade, Network, Sort and Has a script sit behind one **Filters** disclosure (the count of those in use
  beside it), shut until one is in use; from 768 px it is always open. A field holding one letter keeps Browse and says "Type two letters
  or more." in the count line. A show's or an episode's Play button reads **Pause** while its episode plays and **Resume** while it is paused
  (`bindPlayButton`). A play's row and page add its form (Comedy, Farce, Tragedy ...) from the catalog's own row to its voices and minutes;
  no rating or level is written.

- **§4.8 Site pages live in a quiet footer**, at the end of every view's
  scroll except Home's (Decision 075), Library's, whose About Ear Drama row holds the same pages (Decision 087), and the working screens
  (the reader and studio, a read room, a class, a play, an own script, an invitation; December 2026 audit WK-20), and on each site page: Credits, Privacy, Take-down requests,
  Delete an account (§4.11).
  They are never featured in the main UI (AGENTS.md "side doors").

- **§4.8a The craft page** (`/craft/`, bible B15) is the one site page that teaches. Every sentence
  longer than a heading is quoted, word for word, from `catalog/plays/craft-words.json`, with the
  author, the book, the year, and a link to the page image; the script lines it prints are a cleared
  library play's, a sound cue in capitals as the reader sets it
  (PLAYS-DESIGN §2.7). A date row is a date, a name, a source someone opened, and **Hear it** only where the
  catalog serves that broadcast. The page prints (a button prints the script alone, with a blank
  numbered form). It is linked from `/schools` and the site pages' footers, never from the apps
  (owner 2026-09-26, side doors stay quiet). *Check: `tools/test_craft_page.py`.*

- **§4.11a Voices are a section of Library** (Decision 086, amended 2026-11-22;
  owner, 2026-11-22: *"I was talking about the fact that the "library" page shows the "settings" of the app, even without calling it a settings page. I don't think we need a settings page, but we should continue to iterate upon the library page to make it serve all of the given purposes we need."*). There is no Settings
  page, row, sheet, or route: Library is the app's settings home, and each
  preference is one row of its foot (§4.7, Decision 087). A preference that
  holds across the whole app is a rare job like the account (§4.11), so it
  sits in the foot, below the person's own things (either side), second after
  the account (`learner-experience-design`: account pages hold rare jobs).
  Today the one preference is **Voices**: a `<details id="voices-more">` whose
  summary reads "Voices" and its state ("Kokoro · 1.0×" when the Kokoro
  voices are here and lead the order, else "Device · 1.0×"; the speed is the
  Default speed). Closed by default; opening it mounts the controls, an
  `<h2 id="voices-h">` in `<section id="voices">`, in place on Library, and
  closing it lets them go (a Hear stops). `?view=library&section=voices` is its
  deep link: it opens the disclosure, scrolls it into view and focuses its
  heading; the cast sheet's and reader's **Better voices** close any open
  dialog and navigate to it. (*Replaced* 2026-11-23: Voices drawn in full as
  the last section of Library, about 80% of the page in a browser with fifty
  system voices.) The controls, in this order:
  1. **Better voices** (PLAYS-DESIGN §2.8 rules 10 and 11; the engine's name is on Credits only; the
     first-use sheet, headed Better voices, draws no row label): **Download (… MB)**,
     the size summed from the manifest before anything else loads, an ink
     primary button; never started for the person. While downloading: a
     `<progress>` bar, "116 MB of 340 MB", and Cancel (the parts already
     checked stay, so Download resumes there). Then "Checking this browser"
     while the self-test runs. Once here: **Delete (… MB)** and the attribution
     under it. A failed download: "The download failed." and Try again. Where the
     browser has no WebGPU adapter, or the self-test refused it, one refusal
     line, "This browser can't run Better voices." (with Try again and Delete
     after a refusal); offline, the button is disabled with "Offline".
  2. **Speed**: the − value + stepper of the picker (§4.10), the speed every
     part on its Default reads at.
  3. One caption, a fact the page cannot otherwise show: "Parts you haven't
     cast take the ticked voices in this order, the largest part first." Then
     the voices in that order: **Downloaded** (Kokoro, best grade first) and
     **On this device** (best first, `VoiceCast.systemVoices`), folded in a
     `<details>` once Kokoro is here. Each row: a Use checkbox, the voice's
     name with its quality under it (Kokoro's own grade, "Grade A"; a device
     voice's tier, "Standard", unless its name already says Premium or Enhanced,
     then its language code), Move up and Move down (within its group), and Hear,
     which reads the first speech of today's scene (§4.2 item 5: the play's own
     words, with published phonemes) live and unrecorded, else the voice's name.
     No voice at
     all: "This browser has no voice on this device."
  Every choice is kept at once (`localStorage` `ed.voices`), on this device
  only, never synced. The Kokoro engine's scripts load only when the person
  downloads or a finished download is here (`js/voices.js`); `?kokoro=0`
  switches them off in this browser for testing, `?kokoro=1` back on.
  `tools/web_fit_voices.py` shoots the four Kokoro states and the cast sheet's
  Defaults at 375 and 1440 px, light and dark.

- **§4.11b Better voices at first use (never at launch, I017, 2026-12-20)** (Decision 090; owner, 2026-11-26: *"Can we also ensure that the app download remains small, but that we start working on a onboarding for the app that allows for people to download the better quality voices for their chosen device?"*; PLAYS-DESIGN §2.8 rule 13 is
  binding and quoted: *"One step, skippable, never forced. A platform sheet over the app (never a page,
  a flow, or slides) headed Better voices"*). A `<dialog id="voices-step">` opened with `showModal()`
  (a bottom sheet on a phone, the reader's card from 600 px, `.rd-sheet`): the heading "Better
  voices", the one fact line, then the Kokoro control of §4.11a item 1 itself (`VoiceSettings.hifi`,
  the same function Library draws, so the size, progress, Cancel, failure and Try again are one code
  path), then **Not now** (ghost), **Done** once the voices are ready. Escape and the backdrop are a
  skip. Offered only where `Voices.offered()` holds after the probe (a WebGPU adapter, not refused,
  not here, not downloading, and the first page is not a join, reading, parts, class or invitation
  link or a data-saver session: G01): at page start once the first route is drawn, and once more at the first
  `?read=`, cast sheet or recorder (`js/voices-step.js`; the record is `localStorage` `ed.voicesStep`,
  0, 1 or 2). Low storage (`navigator.storage.estimate()`: quota less usage under the size plus 20%)
  disables Download with "Not enough space: N MB free." The web draws no system-voices line (a page
  cannot open speech settings). `?onboard=0` keeps it away; `?voices_step=1` shows it without
  reading or writing the record. `tools/web_fit_voices.py` adds the step at 375 px.

- **§4.11 The account lives in one row of Library** (Decision 057, 063;
  LOOP-PLAN M5). An account is a rare
  job, so it gets no tab, no route, and no header chrome: the first row of
  Library's foot (§4.7, Decision 087), under either side, and a
  `<dialog showModal>` it opens (full screen on a phone, a 440 px sheet
  from 768 px, like Now Playing, §5.1). Nothing about it appears at first
  launch or anywhere else in the app.
  - **The row, signed out**: "Sign in". While `js/config.js` holds
    `REPLACE_WITH` placeholders the button is disabled and the caption
    reads "Not available yet" (a refusal, §1.5); no error is drawn. After
    the Worker ended the session: "Your sign-in ended." in the error color.
  - **The row, signed in**: "{Apple|Google} account" (opens the sheet),
    the status caption ("Synced 3:42 PM", "Syncing", "Offline", or "Sync
    failed 3:42 PM" in the error color), and a Sync now icon button.
  - **The sheet, signed out**: Sign in with Apple, then Google's own
    button, one column filling the sheet up to 375px, both at its width
    (Google's drawn at the column's measured width, its limit 400px;
    iOS-DESIGN §3.6d, owner 2026-12-21: *"the buttons are small within a
    large box"*; *replaced*: Apple 280px and Google 280px, left), a failed
    sign-in's line under it with **Try again** when Apple failed (Apple's popup
    once more; Google's own button cannot be pressed from code), and one
    caption: what this device has played is kept and added to the account
    (the merge, below). **The sheet, signed in**:
    Signed in with, Last sync, Last error (only when there is one), Sync
    now, Sign out, and Delete account, which asks first with `confirm()`.
  - **Sign out asks about this device's listening** (Decision 099, owner 2026-12-18: *"Signing out asks whether
    to keep or clear this device's listening"*; audit WL-16). Sign out opens a `<dialog>`: "Sign out", then
    **Keep listening on this device**, **Clear listening from this device** (the error color) and Cancel.
    Listening is what sync carries: history with its positions, the queue, and follows. Clear removes those
    from this browser (the account keeps its copy); Keep leaves them and remembers which account they were
    last synced to. At the next sign-in, kept rows are merged up only into that same account; into any other
    account only rows changed after the sign-out are merged, so one student's listening never lands in the
    next student's account. Takes, productions and scripts are never touched by signing out. (*Replaced*:
    "sign-out leaves the listening in place" with every row counted as unsent for the next account.)
  - **Sign-in**: Sign in with Apple JS (popup) and Google Identity
    Services (its rendered button), each the provider's own first-party
    script, loaded only when the sheet opens (§8.3). Each attempt sends a
    fresh raw nonce; Apple's `state` is checked. No PKCE redirect: Google
    requires a client secret to redeem a web client's code, and both
    providers' scripts return the identity token the Worker verifies.
  - **Tokens** (`API.account`): the access token is held in memory only;
    the refresh token is kept in IndexedDB (`ed-auth`) encrypted with a
    non-extractable AES-GCM key, so a copy of the browser profile taken
    off the machine cannot be read. That is the most the web allows
    without an HttpOnly cookie, which the Worker does not issue; it does
    not protect against script on the page. Never in localStorage or a
    URL. A refresh happens before any call with under 5 minutes left, one
    at a time per tab and across tabs (Web Locks), because a refresh token
    sent twice ends the sign-in. A 401 refreshes once and retries; a
    second is surfaced. A refused refresh signs out here.
  - **Sync** (`js/sync.js`): history (positions, finished, removal
    markers), the queue (whole), and follows (`following: false` as the
    marker), last write wins per row by `updated_at` (`Store.applyRemote`;
    a tie keeps this device's), read with `?since=` the last
    `server_time`. The first run after sign-in sends everything this
    browser kept signed out to `/v1/sync/merge`, once. It runs on load,
    on visibility change, back online, Sync now, and 10 s after the
    listening changes (at most 2 min while playback keeps changing it).
    Rows from the Worker carry no card, so the client fills them from the
    catalog. Clearing history sends a marker for every row.
  - **Sign out and deletion** leave this browser's listening in place.
    Deletion forgets the tokens and the account state only after the
    Worker answers; for an Apple account it first asks Apple for a fresh
    authorization code so the Worker can revoke Apple's token.
  - **`/delete-account/`** is the public path Google Play requires for
    someone without the app: what is deleted, then sign in and Delete. It
    is linked from the site footer only. Ear Drama keeps no email, so the
    account is found by signing in with it.
  - **Not on a TV** (`html.tv`): a packaged TV app runs from `file://`,
    which the Worker refuses (docs/WORKER.md).
  - Tests: `js/account.test.js` against a stubbed Worker.

- **§4.12 Listen Together lives on the player** (LOOP-PLAN M6, Decisions
  058, 065; docs/WORKER.md "Listen Together rooms"). No tab, no view, no
  header chrome: a room is something the person does with what is playing.
  - **Where**: a "Listen together" button in Now Playing's options row
    (beside Speed and the sleep timer), and a "Join a room" row in Library
    under the account row (§4.11) for someone with nothing playing. Both
    open one `<dialog showModal>` sheet (full screen on a phone, 440 px
    from 768 px, like the account sheet). While `js/config.js` holds the
    Worker placeholder, both buttons are disabled with the caption "Not
    available yet" (a refusal, §1.5); nothing is an error.
  - **The link**: `?room={CODE}` (DEEP_LINKS.md) opens the sheet with the
    code filled in, then drops the parameter from the address. Joining
    takes the person's tap on Join, never the link alone: a room plays
    sound, and the tap is what lets the browser start it.
  - **Out of a room**: "Start a room" (only while an episode from
    archive.org is loaded; the room carries that exact copy), then the
    code field and Join. Codes are normalized as the protocol says (spaces,
    `-` and `_` dropped, I and L read as 1, O as 0). The one line under
    it is a refusal: "That is not a room code.", "No room has that code.",
    "This room has ended.", "This room is full.", "You are no longer in
    this room.", "Too many tries. Try again in a minute.", "You are
    offline.", "Ear Drama could not be reached."
  - **In a room**: the code, large, in tabular figures, split 3 + 3 for
    reading aloud; "{n} listening"; for a guest, "Following the host";
    Share link (the `?room=` link through `shareTarget`), Leave, and for the
    host End room. Everyone, the host included, is one of the n.
  - **The guest's player**: the transport is the host's. Skip, seek, and
    speed are disabled, and the person's own verbs (keys, Media Session,
    `Player.toggle`) do nothing (`Player.setFollowing`); the room's
    corrections go through `Player.follow`. A drift nudge sets the
    element's rate only and is never kept as the person's speed (§5.2).
    Play and pause are the guest's own (Decision 067): pause holds their
    sound while the room plays on, and play catches them up to where the
    host is now (`Together.hold`, through `Player.setGuestHold`); the same
    tap starts the sound when the browser refused to. The mini player's caption reads
    "Listening together · {n}". Picking another episode, or the sleep
    timer ending, leaves the room, as it ends listening live (§4.9).
  - **The rules are the protocol's**, ported in `js/together-core.js` and
    golden-checked against `worker/src/room-protocol.js`
    (`js/together.test.js`): the host writes state when it changes; every
    member reads every 2 s, every 10 s after a still minute; the clock is
    the smallest-round-trip sample; drift under 150 ms is left, 150 ms to
    2 s is closed by 3% of speed, over 2 s is a seek, and a guest that is
    seeking or buffering is left to catch up. A guest plays
    `https://archive.org/download/{archive_id}/{file}` built here,
    percent-encoded as the pipeline does, never a URL from the room.
    When the host leaves or goes quiet, the next read's `role: "host"`
    hands that member the controls.
  - **A reload keeps the room**: the code and member key are in this tab's
    `sessionStorage` (`ed.room`), never localStorage or a URL. Closing the
    tab sends nothing; the Worker drops a quiet member after 2 minutes.
  - **Not on a TV** (`html.tv`): a packaged TV app's `file://` origin is
    refused by the Worker, as for the account (§4.11).
  - Code: `js/together-core.js`, `js/together.js` (the session, no DOM),
    `js/together-ui.js`; every call is `API.rooms` (§2.1a).

## §5 The player

- **§5.1 One `<audio>` element** owned by `js/player.js`; the views draw
  it (casting by ear holds it: §4.22 item 2). The one exception is a play's listen-through (§4.10), which is not an
  episode. The bar is a flex child above the tab bar, never `position: fixed`
  (§6.3). Now Playing is a `<dialog showModal>`, full screen on a phone.
- **§5.2 Speed, the sleep timer, and skip live on the player** (R18):
  back 15 s, forward 30 s, speeds 0.75, 1, 1.25, 1.5, and 2 (`SPEEDS`,
  DECISIONS 062), kept on the device; a rate kept from an older build
  lands on the nearest choice.
- **§5.3 Bedtime is a mode** (R20). The sleep timer offers "End of this
  episode" first, fades the volume over its last 10 s (`FADE_S`), and
  nothing starts again until the person presses play.
- **§5.4 Lean-back is bounded** (R3, R14, Decision 067): a part of a story arc (contract §3.3) is followed by the arc's next part, automatically; at the arc's last part playback stops and the series' next story is offered as a "Next story" action, never started. Anything the person queued plays after an arc's last part, as after any episode. Outside an arc: one episode, then the queue, then stop. A live slot follows its clock, never an arc
  (`Player.load(…, { arc: false })`). Now Playing's caption names what is
  up next ("Next part:" or "Up next:"); the last part shows a "Next
  story" button (`#np-story`), hidden for a Listen Together guest.
  `Player.upNext` and `Player.nextStory` are the rule; `API.arcOf` reads it.
- **§5.5 Never skip the commercials** (R8). Skip is a fixed interval,
  never a jump past a segment. No data marks a commercial's start and end
  yet, and the web has no chapter surface (contract §3.2a).
- **§5.6 Media Session** carries the title, series, and date, with play,
  pause, and seek handlers, and the artwork Now Playing draws (§6.4): the
  portrait at 500 px, or the typographic card painted to a 512 px PNG. Keyboard: k or space toggles, j and l skip.
- **§5.7 Progress persists** every 5 s (`SAVE_EVERY_MS`) and on pause;
  resume only inside the 10 s to 95% window. A pause the browser made (a
  call, another tab's sound), not the person, is an interruption: the
  next play starts 3 s back (`REWIND_S`). DECISIONS 062 holds all four
  numbers; `js/player.test.js` checks them.
- **§5.8 Audio is never cached** by the service worker (§7.2).
- **§5.9 Volume is leveled on the device** (Decision 067; DECISIONS 070).
  The element plays through a `DynamicsCompressorNode` (`Player.LEVEL`:
  threshold -24 dB, ratio 4, knee 12 dB, attack 3 ms, release 250 ms; the
  browser's own makeup gain, 10.8 dB), on by default, and "Level volume" in
  Now Playing's options turns it off (kept on the device). The copy is
  fetched with `crossorigin` so Web Audio can hear it; a copy refused that
  way plays again without it, unleveled. The graph is built only once a
  tap or key has started the AudioContext. Not on iPhone or iPad (a page's
  AudioContext stops at the lock screen) or a TV engine: the slot's menu
  (On, Off) shows its choices disabled under "Not in this browser" (a
  refusal, §1.5; amended R7c 2026-11-29, when the row became icon slots:
  *replaced* "the button is disabled with 'Not in this browser'"). The sleep fade and
  the mute door ride the graph's output gain. No per-file measurement is
  read.
- **§5.10 Another speaker is the browser's own picker** (the owner,
  2026-10-28: "All apps should be able to make use of native sharing like
  airplay or casting on their platforms."). One button in Now Playing's
  options (`#np-remote`, `js/remote-playback.js`) opens Safari's AirPlay
  picker (`webkitShowPlaybackTargetPicker`) or, in Chrome and Edge, the
  Remote Playback API's Cast picker (`audio.remote.prompt()`). Its label
  is the platform's word, "AirPlay" or "Cast"; it shows only while the
  browser reports a target (`webkitplaybacktargetavailabilitychanged`,
  `remote.watchAvailability`; a browser that cannot watch shows it and lets
  the picker say what it finds), and never on a TV, which is the speaker.
  The receiver fetches the element's own src, the archive.org copy. No
  Cast SDK and no receiver of our own. Listen Together is a separate verb.

- **§5.11 Period radios** (Decision 093, amended by Decision 094; `docs/RADIOS-DESIGN.md` is binding for what they do)
  (owner, 2026-11-28: *"I'd like to upgrade the now playing screen to allow for an optional view that gives you a set fully anachronistic and realistic looking old radios that function with skeuomorphic features ... but only if you enable them."*) (owner, 2026-11-29: *"The modern buttons and features should fade away when you have turned on the Radio mode ... It should be full screen for whatever screen you are using ... The controls are extremely crowded on this view."*) Off by default. A `radio` icon button in the
  Now Playing dialog's header opens the Radio menu (`np-radio`: Off, Match the air date, the radios); Library's foot
  carries the same row after Voices; the header's other button is the transcript (an icon link, when the episode has
  one), which left the options row with Radio. When on, Now Playing is **radio mode** (RADIOS-DESIGN §4.2): the dialog fills the
  viewport and calls `requestFullscreen()` (with the `webkit` fallback) where the browser has it (desktop, Android
  Chrome, iPad Safari; never iPhone Safari, where the dialog already fills the viewport); the radio's rendered sprites
  (RADIOS-DESIGN §2.9) are stacked whole and centered on a dark surround; the header, title, scrubber, transport and
  options fade after 4 s idle and return on a tap off the set, a pointer move or a key; Esc leaves full screen. No
  chrome lies over the set (RADIOS-DESIGN §4.2 rule 4, amended R7c): shown, the set moves and shrinks (a 300 ms FLIP
  `element.animate`, none under Reduce Motion; the layout is final at once, so hit boxes are never scaled) into the
  room above a bottom block (stacked) or beside a right band (`.chrome-side`), whichever draws it larger, stacked on a
  tie: 375 px portrait is stacked, 1440 x 900 is side; faded, it grows back, centered. The
  faded chrome stays in the accessibility tree (`opacity: 0; pointer-events: none`, never `visibility: hidden`; WL-18). The
  chrome never fades while focus is inside it (any focus, not only a keyboard's), a menu is open, or the page cannot know a screen reader is absent
  enough to be sure (`?a11y=1` holds it for tests). Wake Lock is held while radio mode shows and audio plays and
  re-requested on `visibilitychange`. Every drawn control is a real element over an `aria-hidden` drawing
  (`role="slider"`, a radiogroup, `aria-pressed`) and does one verb the player already has (RADIOS-DESIGN §4.3). The first push button is named **This episode** for a screen reader (its drawn legend stays Dial); a knob takes the mouse wheel only inside its drawn radius, one step per 150 ms burst, and the set is drawn again when the stored theme changes (GL-12, GL-18, GL-19). The
  dial's words are printed in League Gothic or Jost from `fonts/` (RADIOS-DESIGN §2.6). Nothing is added to the
  audio. The Media Session artwork stays the episode's (§5.6). The radio scripts, `design-radios.json` and the sprite
  set load only once Radio is first turned on and are not in the shell's precache. Forced colors show the picture.
  *Replaced* (R7a): "When on, the radio replaces only the picture window (§6.4), inside its `min(100%, 44dvh)` bound
  and 480 px wide at most, so Play stays on a phone's first screen; under 240 px tall the picture returns", and the
  `<select>` "on its own line on a phone".

## §6 Look

- **§6.1 Every value is a token** from `design-tokens.json`; nothing in
  `styles.css` names a color. Brand chrome and genre accents never mix
  (R12): genres reach the page only through `data-genre` and
  `--genre-accent`, which the generator sets per catalog genre key.
- **§6.1a Color roles (Decision 064, On Air).** Ink (`--color-primary`,
  `.btn-primary`, `.icon-btn-primary`) is the primary action: Play and
  Pause, Listen through, Listen live, the progress line, and the slot on
  the air now. Red (`--color-record`, `.btn-record`) means recording and
  nothing else (owner, 2026-10-29: *"Red means recording."*): Start
  recording, the record button, and "Your line" while the microphone is
  open. Blue
  does the wayfinding: `--color-link` for links and the focus ring;
  `--color-secondary` for the selected tab and sidebar item, a pressed
  toggle, a checked control and the loading spinner; it fills no button
  (*replaced* 2026-12-19, audit WL-33 and PLAYS-DESIGN §2.16 rule 1: "and
  every filled button that is not Play"). One filled form leads a screen,
  ink; a destructive act is outlined in the error color. Genre hues (`--color-genre-*`) are content:
  the series card's and row's genre edge and the series page head, never
  a button, a tab, or a link.
- **§6.2 Density from removing chrome.** Six type levels (page title,
  section header, body strong, body, caption, tabular). The page title
  and section header set Big Shoulders (the display face); every other
  level sets Public Sans (Decision 060). Both are self-hosted from
  `fonts/` (`font-display: swap`, the display face preloaded, both in the
  service worker's shell), built by `tools/build_fonts.py`.
- **§6.3 Safari layout.** `body { height: 100dvh; display: flex;
  flex-direction: column; overflow: hidden }`, `main` is the one scroll
  container. No `viewport-fit=cover`, no `position: fixed` overlays.
- **§6.4r The label is the default art** (Decision 081, owner 2026-11-19, ruling "label art C on
  every platform"; research R3a §3.4). Binding over §6.4 to §6.4f wherever they name the
  typographic card, the title block or the initial as the art of something without a picture:
  that art is now **the label**, a flat transcription disc drawn from the item's own published
  fields, in the window, on the window's board, with the picture's mount, radius and edge (never a
  shadow, frame or caption a picture would not have). A served picture that passes the size floor
  always wins; the label never sits beside or over a picture of the same object; ranking never
  looks at pictures. Per kind: **series**: board = genre, run arc on the fixed 1930-1962 dial from
  `first`/`last` (none when undated, clamped with a square cap outside the dial), monogram
  (`API.monogram`) on the center label, and at tier L the rim "network · decade" from
  `series.network` (contract §3.3) in our type; **episode**: its show's disc with the episode's
  date block text (or "No." and its number) on the label, so Now Playing, Continue, the mini
  player and the lock screen show each broadcast's own art; **genre station / Tonight in 19xx**:
  the station's board with the evening's year as one tick; **finished ear drama** (user made): the
  same disc with one rim segment per speaking part in its `partHue`, sized by its share of lines,
  the play's monogram, no arc, rim "Recorded · month year" at L; never an uploaded picture;
  **person without a portrait**: a round window, initials inside one groove ring, an arc of their
  credit years at L; **stage play**: the play's label, a printed page (B31 §2.1, below; *replaced*
  2026-11-26: "the script page as today plus 1-4 voice-band rules at its foot"); **network or sponsor**: a name in our type, never a logo. Tiers: S (below 96 px: disc,
  label, arc), M (dial ticks, grooves), L (from 320 px: rim text). Geometry is the `art.label`
  tokens (`design-tokens.json`), and `LabelCore.labelSpec(item, size)` (`js/label-core.js`) is a
  pure function with golden cases shared with Swift and Kotlin
  (`catalog/tests/golden/label_spec.json`); `js/label.js` draws it as inline SVG and, for the lock
  screen, onto a 512 px canvas. Nothing on the label is hashed or invented. Built in Round 3 V3
  (2026-11-19); the constants as built, in units of the 100-unit window:
  - **Tiers**: S below 96 px, M from 96, L from 320.
  - **Dial**: 1930 to 1962, a year one slot of 240/33 degrees, clockwise from 210 degrees (lower
    left) to -30 (lower right); ticks at 1930, 1940, 1950, 1960 from r 40 to 42.5 (M and L).
  - **Disc** r 47 at 10% onBoard; **grooves** from r 21, every 3.1 to 39.5 at M, every 1.6 to 34 at
    L (leaving the rim's band), 0.35 wide at 32%; none at S.
  - **Run arc**: r 43.5 width 7 (S), r 44.75 width 4 (M) or 3.5 (L), from the first year's slot to
    the end of the last's; a round end where the year is on the dial, a square end where it was held
    at 1930 or 1962. Undated: none. **Evening tick**: one rule at the year's mid-slot, r 35 to 47 at S and M; at L it starts at r 40,
    outside the rim's words, so it never crosses them (V8, 2026-11-20: the On the air hero's 1940s
    tick struck through the N of "NBC" on every platform).
  - **Label** r 27 (S), 21 (M), 19 (L), solid onBoard; its text in the board color, fitted to 76% of
    the label's width and 60% of its height from the glyph widths in the tokens. An episode's text
    is the date block's (DEC ’42 over 22; ’55 over APR; 1955; No. over 7), one line at S (’42, No.7).
  - **Rim** (L only): r 36.5, Public Sans Bold 3.4 caps tracked 0.14 em at 85%, centered at the top,
    shrunk to fit 150 degrees: "CBS · 1940s" (network when published, then the decade of the first
    year); an ear drama "RECORDED · NOV 2026".
  - **Ear drama**: one segment per speaking part on a ring in the page color (the backing, 1.4
    wider, so the part marks hold 3:1 in both modes), from the top clockwise, 4 degrees apart, each
    its share of the lines, the seven part hues in `PlaysCore.PART_HUES` order, the rest muted text.
  - **Person**: the round window's board (or surfaceAlt), one ring r 40 at 55%, initials fitted in
    r 25; at L an arc of their credit years at r 45.
  - **Stage play** (B31 §2.1, owner 2026-11-26: *"no visuals for each play that help them to distinguish themselves
    from one another ... design a way to designate the different elements of a play in a similar way from what we
    are doing from the pre-recorded performances"*): the play's label, a printed page and not a disc (a stage play
    was never broadcast; the disc is what it becomes when it is recorded). On the page: the **board** is the play's
    form where the record names one (the row's `hue`, computed by the catalog: comedy and farce `comedy`; tragedy
    and tragicomedy `drama`; history `documentary`; fairy and fantasy `scifi`; religious `serial`; melodrama
    `mystery`; libretto `news`), else the neutral board (`surfaceAlt`, the page's text color); the **monogram**
    (`API.monogram`) in Big Shoulders Bold from x 8.4, its cap height 40 / 34 / 30 (S / M / L) and no wider than 82,
    on a baseline at 47 / 46 / 50; **the cast**: a column per speaking part from x 9, largest first, its height
    that part's lines over the largest part's (at least 8%) of 32 / 26 / 26 standing on 88 / 82 / 82, equal widths
    up to 16 / 13 / 13 with gaps of 3 / 2.2 / 1.6; past 6 / 10 / 12 columns the last is one column at 42% for the
    rest; **the era ruler** (M and L): seven equal cells over 82 units at y 92 (Antiquity, Medieval, 1500s, 1600s,
    1700s, 1800s, 1900-1930), the baseline and ticks at 38%, the playwright's cell (`era`) lit as a pill 3 / 2.2
    high, the baseline alone when undated; at L the line "SURNAME · LIFE YEARS" at (9, 15) in Public Sans Bold 3.6
    tracked 0.14 at 85%, shrunk to fit 82 (the first author's display name's last word, a Jr. dropped; `life` as
    "1856-1950", "496-407 BCE"; the surname alone when undated; none without an author). The top right corner stays
    clear for Read. The geometry is `art.label.play.page`; the cases every stack runs are `playPage` in
    `label_spec.json` (the web now; Swift and Kotlin at B31 A1 and D1, which then retire the two nameless cases in
    `cases`). The tile keeps its horizontal cast fingerprint in the strip slot (§4.15), so the window's columns and
    the strip never draw the same mark the same way. *Replaced* 2026-11-26: "with its opening, the page as today
    and 1 to 4 rules ... without it (rows, the head board), the cast drawn on the drama board, a bar per speaking
    part up to seven, "+N" past them". `LabelCore.labelSpec` still draws those for an item with no `name` (the
    shared golden `cases`), and no surface asks for them.
  - **A play's window** (B31 §1.4) holds a picture **of the play** (`picture.kind` `work`, `production`, or `book`,
    a plate from the book it came from; `API.playWindowPicture`) wherever a window is drawn. A **title page** and
    an **author portrait** lead only on the play's own page header, where they are read large (`API.playLead`); in
    tiles, rows, rails and search rows the play's label stands in. The picture takes the window's grade and mount
    (§6.4b); nothing is drawn over it but Read.
  - The window keeps the picture's hairline edge (`data-art="label"`). `tools/web_fit_label.py`
    fails on a title block left, an empty label, text outside its label, or a 64 px window above
    tier S.
- **§6.4 Art is a served portrait, else the typographic card** (R11,
  Decision 069, contract §3.3a). A picture comes only from the catalog: a
  person's portrait the projection serves, or a card drawn from data (the
  name, one meta line, on the genre hue). No stock, placeholder, or
  uploader art. A stage play draws the same card from its own title, year,
  and genre. Where art appears, and only there:
  - **A row that mixes series** (Continue listening, This day, genre
    shelves, search results, the queue and history, series rows and
    cards, Stations' rows and an evening's aired slots) leads with a 56 px
    tile (§6.4a): the series' star, else the series'
    first letter in its genre hue on the surface. Rows on a series page
    carry none: one picture repeated down a list is chrome. On a phone the
    date stacks above the title (still first, R1) so the title keeps its
    width; from 768 px it takes its column.
  - **A series page, Detail, and a person's page** open with the face
    band (§6.4a), captioned with the person's name (who it is cannot be
    seen; a person's page leaves it to the heading) and the credit when
    the license asks for one. Detail uses the episode's star, a person
    credited in it; a series page its star. No face, no picture: the
    heading is the card.
  - **Cast lines** carry a 32 px round portrait where the person has one;
    a role group with any portrait keeps the slot on every line, so names
    align. Credits owed by those portraits follow the list, one caption,
    each linked to its Commons file page.
  - **Now Playing** (D3-4) leads with the grammar's window at its largest
    slot (360 px, no taller than 44 % of the screen): the show's picture,
    else its star's, else the title block, cropped on the face and held to
    the size floor (`API.windowFill`); a credit the picture owes is
    captioned under it. The episode title and the event line (show, date,
    network; the show name links to its page) come next. §5.6 sends the
    same picture to the lock screen. The mini player is the grammar's row
    in small: a 40 px window, the title, the event line (show, date).
    **The options row is one line of at most five equal slots** (amended
    2026-11-29, Decision 094; owner: *"The controls are extremely crowded
    on this view."*): speed (its value, `1×`), sleep (a moon; minutes left
    only while running), Level volume, Listen together, Cast, each the
    row's width over five and at least 56 px tall, an icon over **one
    visible word** (Speed, Sleep, Levels, Together; December 2026 audit
    WK-11: a row of bare icons said nothing to a new listener; the
    minutes left replace Sleep's word while the timer runs) and the speed
    value, each with its accessible name; Radio is a header button
    (§5.11). Five slots at 320 px are 57 px each, so nothing wraps. Speed is
    a native `<select>` showing its value; Sleep and Level volume open
    Popover API menus; Listen together opens its sheet; Cast or AirPlay
    opens the browser's picker. A slot the browser cannot offer (no speaker
    target, a TV) is absent and the rest stay a fifth wide, centered.
    *Replaced*: "On a phone the options row is speed beside the sleep
    timer, every other verb on its own row, so no pair wraps apart (320 to
    430 px)."
  - **Small crops center on the published face** (amended 2026-10-28,
    V4; `artwork-presentation-design` rules 4 and 5: a crop only in small
    repeated slots, at a focal point computed once in the pipeline). Only
    the small repeated slots crop: the 56 px row tile, the 32 px cast
    face, and any square the system asks for (the lock screen). Each
    shows the square `API.cropRect` picks around the portrait's `art.face`
    box (contract §3.3a, the one formula): the face about half the
    square, at most 4x zoom, so a wide frame (J. Carrol Naish's trailer
    title card) shows his face, not the card's lettering. Without a face:
    an upright or square picture takes its largest square at 50% across
    and 20% down; a wide one is not cropped, so the tile keeps its letter
    and the cast line its empty slot (a blind center crop of a wide frame
    loses the face); an unknown size (an older catalog) keeps the plain
    fill crop at 50% 20%. No client
    detects faces. A page that is about the picture (§6.4a) never crops.
    A failed image leaves the tile's letter or nothing, never a broken
    image. `API.artURL` is the one helper:
    Commons' standard widths (120, 330, 500, 960), never a re-hosted copy.
- **§6.4a Faces lead** (owner, 2026-10-28: *"Portraits should show wherever they are useful or joyful (overall the visuals are not highlighted yet on the app)."* and *"The visual pass should be for all artwork. We want the app to be as visual as possible."*). The only art the
  projection serves with evidence is a person's portrait (§6.4); every
  other image class waits on the owner's V2 to V5. Where a face is served it is the first
  thing on its page and large enough to know. **The box takes the
  picture's shape, never the picture the box's** (owner, 2026-10-28:
  *"I think you can find better solutions for different aspect ratios of
  images, then just blurring and black bars."*; the method is
  `artwork-presentation-design`). Its aspect `a` is the projection's
  width over height (contract §3.3); `a > 1.15` is wide, anything else
  upright (a square included); an unknown size is drawn upright at 4:5
  until the image decodes (`aspect-ratio: auto 4 / 5`). On a series page,
  Detail, and a person's page an upright face is **the print**: beside
  the heading, 168 px tall on a phone and 240 px from 768 px, as wide as
  its aspect makes it (at most 40 % of the head), with a hairline border,
  the control radius, the genre's 3 px edge under it, and its caption
  (whose face, and the credit when owed) directly under it in its own
  column; the heading and facts sit beside it and the actions run under
  both. A wide face is **the plate**: above the heading at the column's
  full width and its own aspect, at most 320 px tall, set at the start
  (never centered in a filled band) when that cap binds, captioned under
  it. Now Playing's bound is a square, full width and no taller than
  44 % of the screen (`min(100%, 44dvh)`) so Play stays on a phone's
  first screen. The options row (Speed, Sleep, Levels, Together) is on that
  first screen too (audit F3, 2026-12-26): the picture's window narrows,
  never under 120 px, until the row is whole (`artFit`; not in radio mode),
  and under 740 px tall the gaps tighten. A portrait is drawn whole at its own aspect inside it and
  its box shrinks to it, centered on the page; a card fills the square;
  a credit the portrait owes is captioned under it (the art is larger
  than a page's head there). Nothing is drawn behind a picture: no wash,
  no bars, no filter; while it loads the box is the surface color at
  exactly the picture's size, so nothing moves when it lands, and a
  failed image removes its box. A row's tile is 56 px. Sizes come from
  the one helper: the 120 step for tiles, the 330, 500 or 960 step for
  the print, the plate and Now Playing by drawn width at the screen's
  density.
  With no face, a series page's head is drawn as its typographic card
  (the name, the facts, Follow and Share on the genre's board, no edge
  stripe, at least 200 px tall, 240 px from 768 px): the designed
  fallback, never a gray box. A play's row in Browse and Search leads
  with its tile (the title's letter; plays carry no genre).
- **§6.4b One grammar for every level of content** (owner, 2026-10-29:
  *"the design is still not uniform for all different levels of content
  (some with images, some without, some with more information, some with
  less). We need to a design approach that evens out all of the
  inconsistencies and make the app look like one complete thought."*;
  then *"Yes to both"*, build D everywhere; `catalog-experience-design`
  rule 11, `uniform-imagery-design` §2 to §7; D3-1). The shared text for
  every platform (iOS-, macOS-, tvOS- and ANDROID-DESIGN R11b). Each
  object has one skeleton of fixed slots; richer data fills more slots
  and never adds, moves or resizes one. Where it amends §6.4 and §6.4a,
  this rule wins.
  - **The window** is one square slot (a circle for a person), radius 4
    inside the card's 12, on the print ground (`color.print.ground`) with
    a 1 px hairline (`color.print.edge`). It holds the series' `picture`
    (contract §3.3a: the show's own image, then its star, then the person
    heard most; `pictureKind` is never said on a tile), cropped by
    `cropRect`, or, when the picture is wide with no face, drawn whole
    inside a 6 % inset on the ground. Below the size floor (the crop's
    pixel height under the slot's points; a whole picture whose short
    side is under half the slot) or with no picture, the window holds the
    **title block**: the monogram (the initials of the first two words
    that start with a letter, skipping the, a, an, of, and, in, on, to,
    for, el, la, le, de, der, die; else the first letter or digit) set in
    Big Shoulders as an outline (no fill, a 1.4 px stroke) in the board's
    onBoard color, on the board, its baseline at 93 % and its start at 9 %
    of the window, sized `min(104, floor(86 / sum(w)))` hundredths of
    the window where w is 0.76 for M, 0.78 for W, 0.45 for J, 0.27 for I or 1, else 0.50 (the advances of the bundled Big Shoulders Bold, the widest cut any platform ships, measured 2026-10-30),
    plus 0.02 per letter; the window's hairline is onBoard at 32 %. The
    name is never drawn twice.
  - **The grade** (`uniform-imagery-design` §2): every picture in a
    window is neutral monochrome (Rec. 709 luminance) then the linear
    levels `k * v + o` in sRGB. The projection does not yet publish
    `art.grade` (contract §3.3a follow-up), so every platform applies the
    documented default, the identity levels (`k` 1, `o` 0) after the
    monochrome; a published grade replaces it with no client change in
    shape. Web: one SVG filter (`feColorMatrix saturate 0`, then
    `feComponentTransfer` linear) with `color-interpolation-filters`
    sRGB.
  - **The show tile**: on the genre's board (`color.board`; the neutral
    `surfaceAlt` with the page text for a show with no genre), padding
    6 px (10 px at the foot), and in order: the window; the name (L2 in
    Big Shoulders, upper case, balanced; a name whose longest word passes
    10 letters steps down to L3's size, past 14 to L5's, never a broken
    word); the **run strip** (18 px, 1930 to 1962 on one fixed axis, in
    onBoard: the axis's baseline at 30 %, and the years from the first to
    the last broadcast as a solid bar; an undated show is the baseline
    alone); the facts (the years, else "Undated"; then the count of
    episodes), each on its own line. Tiles in one grid row share their
    slot tracks (CSS `subgrid`), so every mark in a row sits on one line.
    The strip shows the span, not the surviving episodes by year: the
    projection carries no per-year counts yet (contract follow-up).
  - **The row**: 64 px whatever it carries, a 48 px visual, the title
    (L3), the sub line (L5, muted, an event line), the length (L6), and
    Play (36 px). The visual is the date block (the month in small caps
    over the day in Big Shoulders, on the series' board; an undated
    numbered episode says "No." over its number) in a list of one
    series, and the series' window in a list that mixes series or lists
    series. A missing sub line centers the title in the same height. R1
    holds: the date leads, in the visual.
  - **The head board** (series, episode, ear drama): the board with the
    window (96 px, 128 from 600 px, 176 from 1024), the kicker (L5, upper
    case, tracked), the name (L1 in Big Shoulders, stepping down like the
    tile's), the facts, and the run strip full width under both (18 px
    until per-year counts are published, then 56). Built in D3-1; the series
    and episode pages adopt it in §6.4d.
  - **The event line**: facts joined by " · ", each separator kept with
    the fact before it, so a line may end on a dot and never opens with
    one.
  - **Color**: everything on a board takes its one onBoard color; marks
    (the strip on the page, legend keys, a part's face) take the genre
    hue (`color.genre`); no stripe on a card's edge (the 3 px genre edge
    of §6.4a and the 8 px edge of the typographic card retire with the
    head board in D3-3). Red still means recording.
- **§6.4c Home and Browse in direction D** (owner, 2026-10-29: *"Having
  more shows is better, so 5."*; *"I like the bulky blocks and colors of
  The Sleeve and I like the data visualization options of the Almanac."*;
  D3-2; the shared text for iOS-, macOS-, tvOS- and ANDROID-DESIGN R11c).
  Amends §4.3 (Browse's list) and §4.1 (Home's shelves); where it differs,
  this rule wins. **A show is a series of at least 5 episodes**
  (`API.isShow`); a shorter one is a single recording, counted and listed
  behind its own link, never in a shelf. **Home**: Continue listening and
  Following as before; the **day board** (neutral `surfaceAlt`: the kicker
  "This day in radio", the date, the count of surviving broadcasts and
  years, a strip of that date's broadcasts by year, each bar stacked by
  genre in the genre marks in a fixed order, the selected year outlined,
  and a legend of the genres seen); **that night** (the selected year,
  the peak by default, picked by a radio group of bars: tap, or arrow keys
  with one tab stop): show tiles for the shows on the air that night, a
  copy under the same title folded once, each tile's facts the episode and
  its length, six and then "All N shows that night", the single recordings
  counted as a fact; **Most downloaded**: 12 show tiles in a rail, "All N
  shows" to Browse. The catalog's episode shelves (onThisDay rows,
  mostDownloaded rows, genreFirsts) no longer draw on Home; their genre
  work is Browse's field. **Browse**: every filter and sort stays; a count
  line ("2,036 shows", then "8,605 single recordings" as a link); the
  **decade by genre field** (a square per cell in the genre mark, its side
  the square root of the cell's share of the biggest, 6 to 32 px, the
  count beneath, each cell a link applying genre and decade, counts over
  the shows passing the other filters; "N with no genre or date" is a
  fact); the results as a tile grid whose rows share their slot tracks
  (`subgrid`), headed by the sort ("Most downloaded first", "A to Z",
  "Most episodes", "Oldest first"); A to Z is the `shelf` of the
  prototype, the catalog as it is (most of it title blocks). From 1024 px
  the field sits beside the grid. The rules are `API.isShow`, `dayYears`,
  `nightShows`, `decadeField`, `fieldSide`, golden-tested in
  `js/api.test.js` and mirrored on every platform. Fit: no sideways
  scroll, no overflow, no broken word at 320, 375, 390 and 430 px, light
  and dark (checked in headless Chrome with a control that fails on a
  62-letter name). "Has a script" is a bordered control like the selects,
  filled when on (iPad Pro frame, 2026-10-30: it drew as bare text).
- **§6.4d Series and episode pages in direction D** (owner, 2026-10-29:
  *"an item with a picture, without one, rich or sparse, renders in the
  same structure"*; *"a share button that goes to the next line instead of
  being next to the other buttons"*; D3-3; the shared text for iOS-,
  macOS-, tvOS- and ANDROID-DESIGN R11d). Amends §4.4 and §4.5 and retires
  the print, the plate and the typographic-card head of §6.4a on these two
  pages; where it differs, this rule wins. **The series page** is the head
  board (kicker: the genre, then the one primary network, `series.network` (V8, 2026-11-20: never the `networks` list, which put "CBS · NBC · AFRS · NBC RED" over Lux Radio Theater and "CBS, NBC" over Gunsmoke; none when the catalog names none); name; facts: the years or
  "Undated", then the count of episodes; the run strip), then one button
  row (Follow, Share), the picture's credit when its license asks and the
  window shows it, the season scope, and the episode list. **The episode
  page** is the head board of its show (a link to the series; its name a
  paragraph under the page's own h1), led by `API.leadPicture` (the show's
  own image; else the episode's star; else the first cast with a picture;
  else the series' picture; else the title block), then the episode's title
  (the h1), its **event line** (`API.episodeFacts`: the date, else
  "Undated"; the network, sponsor, length, season, and its number when the
  title does not say it), one button row (Play, Add to queue, Share), the
  "Start an ear drama" row only where a castable script exists, **On the
  air** (`API.onAirOf`: the cast in billing order, each once, at most 6,
  each a 72 px round window over the name and the character; a face with
  no picture is the title block), "Cast and credits" folded (the full
  grouped list), then the recordings and the rights line. A section with
  nothing in it is not drawn and the sections after it close up; no slot is
  moved by a rich page or a bare one. **A button row never wraps apart**:
  one flex row without wrap, Play and Follow taking the room, and Add to
  queue and Share folding to their icons (44 px, the label kept as the
  accessible name) when the row is under 480 px; a long action ("Start an
  ear drama") has its own row. The head board's strip is 18 px until the
  projection carries per-year counts (then 56 px, as in the prototype).
  Rules golden-tested in `js/api.test.js`; fit checked at 320, 375, 390 and
  430 px, light and dark, by `tools/web_fit_actions.py` (a control with the
  row allowed to wrap fails it: the share button drops a line).
- **§6.4e Browse's A to Z jump and the D3-fix rules** (owner, 2026-10-30: *"We are building for each specific platform. It has to look good and use native design and apis on the given platform."*; *"Yes, add a letter jump"*). While Browse sorts A to Z a `nav` of letter links (`API.azLetters`: only a letter that has shows, "#" first for numbers and symbols) sits over the grid; a link pages in the tiles up to its letter and scrolls there. The decade headers are short ('20s). Every platform: an undated, unnumbered episode leads its row with the series' window, never an empty date block; the run strip draws one bar per year from `series.year_counts` (web: `years`), its height the count over the show's busiest year, and falls back to the first-to-last span where the catalog has none; the head board's strip is taller than the tile's; the series page's genre is a link that opens Browse at its root filtered to that genre; an episode with a `script` offers Start an ear drama (not on a TV). The head strip is 32 px, 40 from 600 px.
- **§6.4d2 A broadcast was a night** (bible B12, craft C16; BIBLE history §1.4, 2026-12-25). The
  event line reads, in this order: the date (else "Undated"), the hour, the network, the sponsor or
  "Sustaining", the length, then the season and number. An absent fact leaves no gap. The hour is
  always written with **ET** ("8:00 PM ET": the catalog's hour is Eastern, contract §3.1a, never
  converted to the reader's zone) and never stands without a full date. **Audition** and
  **Rehearsal** join each copy's labels, beside "Armed Forces Radio rebroadcast". **Broadcast
  history** follows About on a series page: one disclosure, closed until opened, a row per run
  ("1943 to 1947 · CBS · Thursdays, 8:00 PM ET · Roma Wines"; "Sustaining" where the network paid),
  absent when the series has none. The years stand in a column of their own and the rest hangs beside
  them, so a long run reads as a timetable (Apple TV sets each row on one line). Now Playing's line is the episode's own: show, date, hour,
  network, sponsor or Sustaining. A catalog without the columns draws none of it. Golden:
  `catalog/tests/golden/broadcast_facts.json` on web, Apple and Android.
- **§6.4d3 A run opens its episodes** (bible B25, craft C16, 2026-12-25). In Broadcast history a run
  with broadcasts (`count` above 0, contract §3.1a) is one button the width of the row: the years, the
  words, and under the words the count ("12 episodes") as a caption. No chevron: nothing is pushed. A
  run with no count (none survive, or a catalog published before counts) stays plain text, as does one
  whose list would come out empty. Pressing it narrows the show's own list to that run's broadcasts,
  oldest first: the season control and season groups give way to one heading that is the row's words,
  the count, and **All episodes**, which brings the whole list back. The pressed row is set in the
  strong weight and says it is pressed. Focus moves to the heading (on a TV, to the first episode) and
  the page scrolls there; All episodes returns focus to the row. The narrowed list is still the show's
  list (the same rows, Play, and queue), and it survives opening an episode and coming back (`&run=N`,
  the row's place in the history, replaces the address as a season does). Nothing new is fetched, so
  there is no loading or error state. Undated episodes are in no run, and neither are auditions or
  rehearsals (the run's `unaired` ids, contract §3.1a): it opens what was broadcast.
- **§6.4f Stations, Surprise, Search's people and a person's page in direction D (D3-8; owner, 2026-10-30: *"It has to look good and use native design and apis on the given platform. There is no reason to degrade one platform in order to make sure everything is uniform across all platforms."*). All from data, no copy written. **Stations**: each station is a grammar row, led by its show's window (the series' picture, else its star, else the title block of the station's name) with an event line of the series and the episode on now; Listen live stands where Play does. Tonight's slots are grammar rows on the one clock: the window, the series, an event line of the local time, the Eastern time where it differs, and the episode, the length at the right; the slot on the air takes an ink pill, "Now", in place of its length (red is Decision 064's recording and is not used for live; the ink is the token `primary`). A gap keeps its row, states why, and offers no Play. tvOS draws each station as a show tile on its genre's board, its slots as rows. **Surprise**: each pick is a head board under its section heading (an episode on its series' picture and run strip; an evening on its first slot's series, named by its date; a play on the drama board with the cast fingerprint) with one Play (the play's Start an ear drama) below, never beside. tvOS draws the play as a tile that takes no focus: the TV records nothing. **Search**: sections unchanged; a person is a grammar row with the portrait in a round window, else the monogram; a transcript hit keeps its matched line. **A person's page** is a head board (portrait or monogram, name, life years, episodes, shows, and a strip of the person's own years), a rail of show tiles carrying the person's own years and episode count in each (more than one show only), the Oldest first or Newest first control, then their episodes by series as date-block rows whose sub line is the roles. The person's years and strip come from their credited episodes only (`PersonShows` on Apple and Android, `stripOf` here; golden cases on all three). Checked by `tools/web_fit_pages.py`. The monogram checks run on two portrait-less fixture people served through the gate's stub (Mae Wells; Anne Quade, whose Q has a tail), never on whoever the live voices list ranks first: a monogram is centered on its cap height (cap top to baseline), so a tail below the baseline never counts, and the gate also fails a monogram drawn more than 2 % off its place (seen to fail with a 4 px CSS shift).

- **§6.4f Now Playing's people, its verbs, and Voices** (D3-9; owner, 2026-10-30: *"It has to look good and use native design and apis on the given platform."*). Under the controls Now Playing draws **On the air** (the §6.4d faces, `airSection`, each opening the person) and **That night on the radio** (§6.4f2). Each is hidden when it has nothing: no credits, an undated episode, a night of one. Add to queue and Share are one row that never wraps apart (`.np-verbs`), the Detail page's verbs. **Voices** is Browse's second scope (Shows, Voices, Ear dramas): the published `index/voices.json` as 84 px round faces over the name and the episodes, each opening the person's page, with the picture credits after; Home carries the first 12 as a rail with All. A catalog without the list draws neither. Fit checked at 320 to 430 px by `tools/web_fit_nowplaying.py` (a control with the row allowed to wrap fails it).
- **§6.4f2 The night, in order** (bible B20, craft C16; BIBLE history §3.1, 2026-12-25). **That night on the radio** is the evening as a schedule, under Now Playing's controls and on the episode page after Cast and credits. Every broadcast of the air date, this episode among them, in the one order of contract §3.3b: hour, network, show name; a broadcast with no hour follows. A row is the hour where a list's date block stands ("8:30" over "PM ET"), else the show's window and no time; then the show's name, the episode's title and network, the length, and Play. This episode is filled and barred in ink in its place (one row's state, not row decoration), says "This episode" to a screen reader, and has no link to itself and no Play. 12 rows, then **All of that night** draws the rest in place, and focus moves to the first row it added. An undated episode or a night of one draws nothing. A row whose length and Play could not be read still shows and still opens. On a TV it is one shelf of cards, the hour first. A shared link's description reads the weekday and date, the hour in ET, the network, and the sponsor or "Sustaining" (contract §3.1a; nothing absent is filled in).

- **§6.4g Item pages wear Home's hero** (Decision 081, Round 3 V7; owner, 2026-11-19: *"We need to
  continue making the app more visually appealing, both from the home screen perspective ... and the
  individual item perspective."*; research R3a §2.2 and §4.3; skills `artwork-presentation-design`,
  `uniform-imagery-design`, `catalog-experience-design`, `mobile-first-density-design`). Binding over
  §6.4d and §6.4f wherever they size the head board's window or place the episode's title, on the
  series, episode, person, play and finished ear drama pages (Surprise's picks and the production and
  invitation boards keep §6.4b's head board). Built web-first, 2026-11-19.
  1. **The head is Home's hero.** The board of §6.4b with the window at tier L: across the board's top
     on a phone (the label square at the column's width), a 320 px column beside the words from 600 px,
     and the words in the same order (kicker, name in page-title type, event line), then the strip.
     The same board, type levels and rhythm as Home's On the air, so a press from Home lands on the
     same object, larger.
  2. **A picture keeps its own shape** (`artwork-presentation-design` §3, page header). Width over
     height from the projection: wide (over `API.wideAspect`, 1.15) is a plate over the words at every
     width, full board width, at most 360 px tall on a phone and 440 from 600 px, sitting at the
     board's start when the cap binds; upright or square stands in the window's place at most 400 px
     tall (and at most 320 wide from 600 px). **A picture over the words that its cap would leave at
     85% of the board's width or more spans the board instead** (B15b, 2026-11-24: This Is Your FBI left
     a 13 pt strip of board on an iPhone 12, which reads as a mistake): the cap is lifted, at most by
     1/0.85, and nothing is cropped; under 85% it stands at the board's start as before, the board
     plainly beside it. `ItemLead.nearFill` (Apple, golden cases in `ItemLeadTests`), the
     `.g-head-hero .g-shaped` width here (`tools/web_fit_pages.py` series-nearfill). Never cropped, never barred, graded as everywhere (the
     same picture as Home's hero). Its credit, when its license asks, is the line under the board. A
     picture with no published size or a short side under 160 px is not shown; one that fails to load
     gives way to the label.
     **A portrait on a phone fills the card** (device pass, 2026-12-25: Suspense's picture left a strip of board at its
     right). Under 600 px, an upright picture (width under height) with a published face is a square at the board's
     width, cropped toward the face (the largest square, moved onto it; no zoom). Without a face it stays whole as above, and when it is narrower than the board it is centered,
     never left with a strip on one side (seen on a Pixel 8a, 2026-12-25).
  3. **Which picture.** A series: `series.hero` when it is wide (contract §3.3a, R3b §5.5), else
     `series.picture`, else the label (`API.seriesLead`). A person: the portrait, else the groove-ring
     label. A play: `play.titlePage`, else `play.authorArt`, else its opening as a page (up to four
     speeches, body type, the voice bands at its foot; only speeches that fit whole above the foot, so no
     name or line is cut by it, 2026-11-24; `API.playLead`). A finished ear drama: always its
     part-color disc (never an uploaded picture, §6.4r).
  4. **An episode's head is the episode's** (R3a §4.3). The window is its own dated label (its show's
     disc with the date block on the label), the kicker is the show (a link), the name is the episode's
     title (the page's h1), the event line `API.episodeFacts`, and the strip is the show's with the
     episode's year at full ink and the rest at 45%. The show's picture, when it has one, is never
     beside the episode's label: it is the show's own grammar row (window, name, show facts) under the
     actions, opening the series, with its credit.
  5. **The recordings are quieter.** The copies are one closed disclosure ("Recordings" and the count,
     the booklet's look), the default copy chosen inside it as before; the page ends on credits and the
     rights line, not on bit rates. Adjacent disclosures share one rule.
  6. **A series' further pictures** (`series.gallery`): drawn only when two or more pass (each with a
     size and its own evidence, the lead excluded), as one row of whole pictures at one height (160 px,
     200 from 600 px), graded as one set, scrolling sideways on a phone, each captioned with its credit
     (else the name of the site its evidence is on) linked to that evidence. One picture, or none, draws
     nothing. Order: head, credit, actions, About, pictures, seasons, the log.
  7. **Unchanged:** the series log's date blocks (the episode labels at tier S, without the disc) and a
     person's date-block rows, Follow and Share, On the air, Cast and credits.
  Checked by `tools/web_fit_pages.py` (each control seen to fail): an item page's head window is never
  blank (a picture or a drawn label); no item page's h1 carries an upload's catalog number or
  identifier; the recordings disclosure is closed on load; the pictures row is absent with fewer than two.
- **§6.5 Icons are inline SVG** (R-ICON-1); emoji are never chrome.
- **§6.6 One text field.** **A text field is the app's own field** (owner, December 2026; DESIGN-REVIEW-1.3.30 S1; the same rule in iOS-DESIGN §6.6, macOS-DESIGN §6.4, ANDROID-DESIGN §6.5 and WEB-DESIGN §6.6): surface fill, a 1 pt controlBorder edge, the control radius (8), 48 tall (44 on the web and 32 on the Mac), body text, the prompt in textMuted. A button beside it is the same height and 8 away. Focus changes the edge to the link color at 2. A field that takes a line of text spans its column; it is not a button, so iOS-DESIGN §3.6d's 375 limit does not apply. The system's own look stays only where the system draws the container: `.searchable`, an alert, and a `Form` row. On the web it is `.field-input`; its fill moves to the surface color with the web package (DESIGN-REVIEW-1.3.30, package 5).

## §7 States, PWA, and offline

The site's icon set (GL-04) is rendered from `branding/icon-master.svg` by `tools/render-web-icons.py`: a 192, a 512 and a maskable 512 PNG in
the manifest, `favicon.svg`, `apple-touch-icon.png` and `/favicon.ico`, linked from every page and kept by `sw.js`; `tools/test_web_icons.py`
fails on a page without them. `404.html` is a styled page with the site bar and a way home.

- **§7.1 Every list has loading, empty, error, and offline states**
  (`universal-feature-states`), drawn by one function, `stateBox`. Empty
  is a sentence (§7.1a); error and offline carry Try again; "Not in the catalog"
  has no retry because retrying cannot help.
- **§7.1b One alert per page, and every state keeps its sign** (December 2026
  audit GL-09, GL-13, GL-05). `stateBox` draws `role="alert"` for the first
  failed block of a visible view and `role="status"` for offline (the
  offline line already speaks) and every later block. Under Reduce Motion the
  spinner pulses in place (no travel). A radio that cannot load says "The radio
  did not load." with Try again where the radio would be, and keeps the pick.
- **§7.1c An outcome or a refusal is seen as well as heard** (WL-05,
  WL-06). `announce(text, true)` speaks to `#announcer` and shows the same
  words for four seconds in `#status-note`, a line in the document flow
  under the offline note (never an overlay), and in Now Playing's panel
  (`#np-status`) while that dialog is open. Used for "Link copied", "Could
  not share", "This did not load.", and "This browser could not save a
  production."; routine state changes (Following, Added to queue) stay
  spoken only, because the control itself shows them. A recording that will
  not play shows "This recording did not load." (or "You are offline.") in
  Now Playing's meta line with **Try again**, as well as in the mini player.
  Every Play, from any row or card, tries the episode's other copies when
  one fails (the player asks the catalog once for copies the card does not
  carry, WL-04). On an episode page, choosing a recording plays it at the
  current place and says "Playing {label}" (WL-14).
- **§7.1a The empty state is the fact and at most one way on** (P4,
  2026-10-28). The rule it serves (AGENTS.md, owner): "Only essential
  words on screen. A caption must be a refusal, a warning, or a fact the
  person cannot discover by looking." `stateBox('empty', { text,
  action })` draws the sentence and, when one helps, one link
  (`{ label, href }`, a `.btn`). In Library an empty section is absent,
  not a sentence (Decision 087); a whole side with nothing is the one
  sentence and one button of §4.7 (Browse, or Record a play). Browse with
  nothing matching links "Clear filters" (keeping the sort). No results echo the query, "No matches
  for “{query}”.", and suggest nothing. An empty state never replaces
  navigation: Library's side control and its foot, and the footer's site
  pages elsewhere, stay drawn around it.
- **§7.1b No hints** (one-shot tips), as iOS §7.5: each candidate
  repeats a visible control, and Search finding words said in an
  episode belongs in the search placeholder (the owner's copy call). No
  dismissal store, no "Show tips again".
- **§7.2 Service worker** (`sw.js`): the shell is cache-first under a
  versioned name (`ed-shell-vN`); catalog JSON is network-first with the
  last good copy as the fallback (`ed-data-vN`), yielding to the copy
  after 4 s; audio, ranged requests, `/pulse/`, `/cast/`, and other
  origins' pages pass through. Activate deletes every older `ed-` cache.
  An offline navigation to a path twin falls back to the cached
  `404.html`, which forwards it. `tools/test_sw.mjs` checks the routing
  out of the shipped file.
- **§7.2a The web does not download audio** (Decision 071). Episodes
  stream from archive.org and pass the service worker untouched; no
  Download control, no audio in Cache Storage or OPFS. The places where
  offline listening matters, a phone in the car and a phone at bedtime
  with the screen locked, are where a browser is weakest: iPhone web
  stops a page's audio at the lock screen and its storage is
  best-effort, so a file counted on for the trip can be gone without a
  word, and Android has the app. A download the web cannot promise to
  keep is not offered. PARITY's Downloads cell is n/a with this reason.
- **§7.3 Offline is a degraded mode, not a failure.** A status line,
  "You are offline.", sits in the document flow while the browser
  reports no network. Whatever the person opened before still opens; a
  view that was never opened shows the neutral offline state, never the
  error color. `API.isOffline()` is the one test of it; the `?offline=1`
  door holds the state for a screenshot (it never blocks the network).
  **A tab left open** (December 2026 audit P12, WL-19): after an hour hidden the next return drops every cached
  published file (`API.dropCatalog()`) and draws a catalog view again; a station list whose last slot has passed is
  fetched once more. **The harness doors** (`?mute`, `?door_seconds`, `?radio`, `?a11y`, `?offline`, `?diag`,
  `?kokoro_manifest`) are removed from the address by `js/compat.js` on the live site; they work on this machine,
  on a private network address, and where `localStorage` `ed.doors` is `1` (WL-37).
- **§7.4 On a local server the worker runs only with `?sw=1`**, and is
  unregistered otherwise, so a cache-first shell never hides an edit.
- **§7.5 Every control is labeled**, and the first screen is usable
  without sight (R21): a skip link, one `<h1>` per view, `aria-current`
  on the active tab, live regions for counts and announcements.

## §8 Values

- **§8.1 The rights line is the projection's words** (contract §5.5),
  drawn under the recordings. An unclaimed recording is every recording's
  default, so it draws no line at all (owner 2026-11-09) and is still never
  called public domain (catalog Decision 001); any other basis keeps its
  line.
- **§8.1a A show explains itself, and a recording is never "Recording N"**
  (owner 2026-11-09). The show page's facts line is its entry point: years,
  network, star, episode count. Under it, `series.about` (when served) draws
  as paragraphs clamped to four lines with a Read more button, and "From
  {source}" linking `about.url` (`rel=noopener`) with its license; no url,
  no About. An episode's `scriptUrl` draws "Read the script" under its
  event line, a new tab naming `scriptSource`. The episode's head board is
  the link to its show (its name underlined). A copy with no published
  label is named by its kbps and length, else "Best copy" or "Another copy".
- **§8.2 The take-down page** says what to send, where, and that removal
  follows a claim a reader can open; the address is one constant in
  `js/site.js`. The designated agent's details are the owner's to fill
  after registration.
- **§8.3 No analytics, no cookies, no third-party scripts**, with one
  exception: Apple's and Google's sign-in scripts (§4.11), loaded only
  after the person opens the sign-in sheet, never on page load, and only
  when that provider is configured. The privacy page states exactly what
  this browser keeps; change it in the same change that changes what is
  kept (signed in: the account state in `ed.account`, the encrypted
  refresh token in IndexedDB `ed-auth`, per-row sync stamps in
  `ed.stamps`).
- **§8.4 The public-web gate is upstream.** Until the DMCA agent is
  registered, eardrama.org is built without `--include-unclaimed`; the
  client never filters.

## §9 Parity discipline

- **§9.1** Update `PARITY.md` in the same change set as any user-facing
  feature; quote these rule numbers in proposals.
- **§9.2 Not on the web yet**, each arriving with its milestone: the
  Stations' genre stations, downloads. Sign-in and sync (M5, §4.11) and Listen
  Together (M6, §4.12) are built and wait on the owner's Worker URL and
  client ids.

## §10 Traps this codebase has already paid for

- **§10.1 `SHELL_VERSION` is stamped at deploy, never bumped by hand.** An
  unchanged version reaches nobody (9 web commits went out under one,
  2026-11-16), and `fetch(url, {cache:'no-store'})` does not bypass a
  service worker. `tools/assemble_site.sh` runs
  `tools/stamp_shell_version.mjs`, which hashes `sw.js` and every SHELL
  file. An open page that a new version takes over shows "A new version
  is ready" with Reload; it never reloads itself, because a reload loses
  a take in progress.
- **§10.2 An author `display` rule beats `[hidden]`.** Write the display
  on `.thing:not([hidden])`.
- **§10.3 An element turned into `<a>` inherits the bare `a` rule.** A
  link not shaped like a link needs `color: inherit; text-decoration:
  none`, with the affordance on `:hover` and `:focus-visible`.
- **§10.4 A render replaces before it appends.**
- **§10.5 Compute each facet against the other facets' selection.**
- **§10.6 One rule, one function.** An episode's name is `epTitle()`
  everywhere it is drawn or spoken.
- **§10.7 Headless Chrome's `--window-size` has a floor near 500 px.** A
  375 px screenshot taken that way is a crop of a wider layout. Set the
  viewport with DevTools' `Emulation.setDeviceMetricsOverride` instead.

**E1 rules (2026-10-30, D4 review).** Stations after the evening ends: the Tonight row keeps "Ended at 9:00 PM" and offers Replay (a primary button, the first playable slot from the top, played as an ordinary episode, never live). Library carries "Export my data" and "Export history (CSV)" as ghost buttons in the account row (`js/export.js`; docs/EXPORT.md). The rights line is read from `rightsLines`, never typed.

**R14 Dates and recordings never show raw archive text** (owner, 2026-10-31: *"We want to be both unambiguous and well designed. Spelling out the month (or abbreviating it for space) is far better."*; AGENTS.md: raw upload text never shows). `API.mediumDate` is the one formatter: rows, event lines, the Now Playing line, the lock screen and share text say "Sep 17, 1949", a month "Sep 1949", a year "1949"; the episode page keeps the long form; a date that is no day shows as stored. `tools/web_fit_*.py` and `js/api.test.js` fail on an ISO shape in the rendered DOM. Recordings are labeled by `recordings.label` (read when the catalog has it, ignored when empty or identifier-shaped), else "Recording N" with the best copy marked; the identifier is only the "View on archive.org" link target (`API.recordingLabel`).

## Gate data

The fit gates read a frozen catalog, not the live site: `tools/fixtures/web-data/`, served on a loopback port by
`tools/web_fixture.py` (`base()` is what a gate puts in `<meta name="ed-data">`). A catalog publish therefore cannot turn
a gate red. `tonight.json` and `stations.json` move by whole days so the snapshot's evening is always tonight (a gate
that reads them through `web_fixture.get` gets the moved copy, the page's own), and any `index/days/MM-DD.json` that is
not in the fixture answers with the snapshot's day, each row's date moved to that MM-DD so "this day" keeps its rows. Pass `--live` (or `ED_WEB_LIVE=1`) to a gate to read the real
site, for a human checking the real data. To refresh the fixture on purpose: run the gates with `ED_WEB_RECORD=DIR`
(they record what they ask the site for), then `python3 tools/make_web_fixture.py DIR` and review the diff. Gates on the
fixture: actions, class, home, invite, join, label, library, nowplaying, pages (item, stations, search and surprise
routes included). Still on the network: plays and scene (they read the play library fetched by `tools/fetch_play_library.py`, whose
source is the site). Negative controls seen to fail: a `.g-name` that overflows (home), a hidden `.g-head-hero` (pages).
