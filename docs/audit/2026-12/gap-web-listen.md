# Web listen: gap pass (radio code, Search states, TV layer, service worker, manifest, static pages, shared CSS)

Scope: what `web-listen.md` listed under "Not covered", read at main after the 1.2.27 fixes. Finding IDs here are GL-01 onward so they do not collide with WL-01 to WL-39. Read-only: nothing was built or run, so "certain" follows from the code as written and "suspect" needs a browser, a panel or live data.
Paths are relative to `/Users/bhwilkoff/Documents/GitHub/Ear-Drama/`.

Read in full: `js/radio.js`, `js/radio-core.js`, `js/radio-mode.js`, `tv.js`, `tv.css`, `sw.js`, `manifest.json`, `404.html`, all seven static pages' bodies, `js/takedown.js`, `js/site.js`, `tv/build-tv-packages.sh`, `tv/webos/appinfo.json`, `tv/tizen/config.xml`. Read in part: `css/styles.css` 243-460, 757-891, 1194-1343 (plus a size, `:hover`, `touch-action` and media-query search of the rest), `js/app.js` 1947-2020, 2519-2675, 3270-3560 (Search and the radio host), `index.html` 1-60, 118-170, 214-262.

## Flow map

| Screen | On-screen title | Buttons and controls as shown | Drawn by |
|---|---|---|---|
| Radio menu (inside Now Playing) | icon only; in radio mode a pill naming the set | select: Off, Match the air date, Battery set, Cathedral, Tombstone, Console, Tabletop, Clock radio, Transistor | `index.html` (np-top), `css/styles.css:1220-1231`, `js/app.js:3282-3314` |
| Radio mode (the set) | (none; aria label "{Name} radio, a set like those of {year}") | Power / Power and volume, Station or Position (slider), Band (Stations, Episode), Level volume, Sleep timer, Signal and Clock (read-outs), push buttons "Dial" and one per station | `js/radio.js`, `js/radio-core.js:77-215`, `js/radio-mode.js`, `js/app.js:3340-3560` |
| Search | h1 "Search" | field "Titles, people, spoken words"; scope Shows, Voices, Ear dramas; Genre, Decade, Network, Sort, Has a script; "Show more"; "Try again"; "Clear filters" | `index.html:135-158`, `js/app.js:1947-2020, 2519-2648` |
| Smart-TV layer | same views; "Exit {title}?" Exit / Stay | D-pad, Back, media keys | `tv.js`, `tv.css`, `tv/` |
| Static pages | Support, Privacy, Ear Drama for schools, Security, Take-down requests, Delete an account, Credits | header link "Ear Drama"; footer links; take-down form "Send request" | `support/`, `privacy/`, `schools/`, `security/`, `takedown/`, `delete-account/`, `credits/` |
| Unknown path | "Not found." | link "Ear Drama" | `404.html` |

## Findings

### GL-01 [major] Smart TV: Back on a person's page still exits the app (WL-08 is not fixed)
- **Surface:** TV layer; person, finished ear drama, reader, class and plays pages.
- **Where:** `tv.js:303-307` `atRoot()` is true whenever there is no `item`, no `series` and no `view`. `js/app.js:583-590` routes `?person=`, `?drama=`, `?read=`, `?class=`, `?play=`, `?production=`, `?cast=`, `?read-room=` with no `view` parameter.
- **What a new user experiences:** Open a cast member from an episode, press Back, get "Exit Ear Drama?" on Samsung or a closed app on LG.
- **Why it is wrong:** The file's own rule (`tv.js:36-37`, "getting it wrong is a certification failure"); the first audit named it and the 1.2.27 commits did not touch it.
- **Proposed fix:** Replace the re-derived root with the router's answer: export `parseRoute().view === 'listen'` from `js/app.js` (or `window.EarDrama.atRoot()`), and call that from `tv.js`. Add a test over every key in `parseRoute`.
- **Confidence:** certain.

### GL-02 [major] Smart TV: a `<summary>` is still not focusable, so every disclosure is a dead end (WL-09 is not fixed)
- **Surface:** TV: episode "Cast and credits", "Recording(s)", "Automatic transcript"; Stations' collapsed runs (`js/app.js:1830`); Library's Radio and About rows.
- **Where:** `tv.js:62-68` `FOCUSABLE` has no `summary`; Enter at `tv.js:390-402` would call `.click()` and toggle it if focus ever got there.
- **What a new user experiences:** Cannot read credits, choose another copy, open the transcript, or turn the period radio on.
- **Why it is wrong:** The layer's own "no dead ends" (§1.7); a capability drawn and unreachable.
- **Proposed fix:** Add `'summary'` to `FOCUSABLE`, give `html.tv summary:focus` the ring (`tv.css:76-83` lists only a, button, select, input, [tabindex]), and size `.run-line` text at `--tv-body`.
- **Confidence:** certain.

### GL-03 [major] Smart TV: show names, chips and fields are still under the 24 px floor (WL-10 is not fixed)
- **Surface:** TV: every tile, head board, scope and season chip, search field, Stations' "Now" pill, Now Playing's option values.
- **Where:** `tv.css:151-158` resizes only `.view-heading`, `.section-header`, `.body-strong`, `.body`, `.caption`, `.tabular`, `.btn`. Untouched: `.g-name`, `.g-head-name`, `.home-live-name`, `.g-date-small`, `.segmented button` (`css/styles.css:409`, 14 px), `.field-input` (`:397`, 16 px), `select` (inherits 16), `.g-now` (`:849`), `.np-slot-value` (`:1244`), `.station-go-lab` (`:860`), `.filter-check`.
- **What a new user experiences:** On a TV the facts under a show are 24 px and its name is 13 to 20 px.
- **Why it is wrong:** `tv.css:19-23` ("24px is the ten-foot body floor"); AGENTS.md ten-foot floor.
- **Proposed fix:** Put the grammar classes and form controls in the TV type block (names at `--tv-title`, chips, fields, selects and pills at `--tv-body`). Extend `tools/tv_audit_sizes.mjs` to fail on any computed size under 24 px at 1920 wide. Settle this with the audit's GL-04 below in one TV pass.
- **Confidence:** certain from CSS; not seen on a panel.

### GL-04 [major] The site still has no icon anywhere: empty manifest icons, no favicon, no touch icon (WL-15 is not fixed)
- **Surface:** every web page: tab, bookmark, Add to Home Screen, install prompt, share unfurl.
- **Where:** `manifest.json:9` `"icons": []`; `index.html:28` links only the manifest; no `<link rel="icon">` or `apple-touch-icon` in `index.html` or any of the seven static pages or `404.html`; no `favicon.ico` at the repo root; `.github/workflows/site-deploy.yml` generates none (it only checks `manifest.json` exists, line 84). `branding/icon-master.svg` exists.
- **What a new user experiences:** A generic globe in the tab. Chrome never offers Install (no 192 and 512 icons). iOS "Add to Home Screen" shows a page screenshot. Every browser asks for `/favicon.ico` and gets the full `404.html` document and its forwarding script.
- **Why it is wrong:** PWA installability; the one time the brand is on screen in a tab strip. Also `manifest.json` has no `id`, `scope`, `description`, or `lang`, and a fixed white `background_color`/`theme_color` while `index.html:15-16` is scheme-aware.
- **Proposed fix:** Render `branding/icon-master.svg` to 192, 512 and a maskable 512 PNG, a 180 apple-touch PNG and a `favicon.svg`; add the `<link>`s to all nine documents (the site pages share a head pattern); fill the manifest (`id`, `scope`, `description`, `icons` with a maskable purpose, dark `background_color`); assert in `tools/` that every HTML file links an icon that exists.
- **Confidence:** certain.

### GL-05 [major] Choosing a radio that cannot load does nothing, says nothing, and stays "on"
- **Surface:** Now Playing's Radio menu, Library's Radio row, and any first use offline or on a TV package.
- **Where:** `js/app.js:3316-3323` `loadRadios()` swallows its failure (`console.error`, `return null`); `:3331-3338` `radioResolve` then calls `radioUnmount()` silently; `chooseRadio` (`:3299-3306`) has already announced "Radio: Cathedral" and stored `ed.radio.on=true`. `sw.js:117` keeps the radio scripts, art and fonts out of the shell precache ("kept after first use"), so the first use offline always fails.
- **What a new user experiences:** They pick Cathedral on a flaky connection, hear "Radio: Cathedral", and see the ordinary picture. The menu now says Cathedral, so the next episode retries silently. Nothing tells them it failed.
- **Why it is wrong:** Missing error state (universal-feature-states); a control that lies about its outcome.
- **Proposed fix:** In `radioResolve`, when `loadRadios()` returns null announce "The radio did not load." as an error (`announce(..., true)`), and keep the pick but show "Try again" through the status note. Precache `js/radio-core.js`, `js/radio.js`, `js/radio-mode.js`, `design-radios.json` and the chosen set's smallest sprite width when Radio is turned on (one `cache.add` from the page), so a person who chose a radio at home has it on the train.
- **Confidence:** certain for the silence; suspect for the offline first use.

### GL-06 [major] Smart TV: Left and Right on the Now Playing slider move focus instead of seeking, and a radio knob does both
- **Surface:** TV: the position slider (`.seek`, an `input[type=range]`), and the radio's knobs (`div[role=slider]`) when Radio is on.
- **Where:** `tv.js:385-389` the capture-phase handler calls `preventDefault()` and `move()` for every arrow; only `<select>` is exempted (`:352-356`). `js/radio.js:675-691` also handles the same keydown on the knob (it stops propagation, but the window capture listener has already run).
- **What a new user experiences:** Focus lands on the position slider, Right does not seek (the default is cancelled) and focus jumps to the next control. On a radio knob, Right turns the knob one step and moves focus to the next knob.
- **Why it is wrong:** A focusable control that cannot be operated; double action on one key.
- **Proposed fix:** In `onKeyDown`, when the focused element is `input[type=range]` or `[role=slider]` and the key is Left/Right (or Up/Down for a vertical knob), `return` without `preventDefault`, as the select case does; let Up/Down still leave a horizontal slider. FF and REW already exist for seeking.
- **Confidence:** certain from code; not seen on a panel.

### GL-07 [major] Smart TV packages leave out `fonts/`, `art/` and every script `index.html` does not name
- **Surface:** the webOS and Tizen packages (and so the TV layer on a real set).
- **Where:** `tv/build-tv-packages.sh:38-40` `APP_DIRS=()` is empty; `:57-59` copies only files named in `APP_FILES`, the `<script src="js/...">` tags of `index.html`, and `css/styles.css`. The CSS loads `../fonts/big-shoulders.woff2` and `public-sans*.woff2` (`css/styles.css:11-13`); `js/app.js:3318` loads `js/radio*.js` and `art/radios/` at run time; the Library's Radio row is not hidden on TV.
- **What a new user experiences:** A TV that falls back to the system face for every heading (the brand's display face is gone), and a Radio choice that cannot load (GL-05).
- **Why it is wrong:** The script's own note says "Keep this list in sync with sw.js SHELL_URLS"; they have drifted.
- **Proposed fix:** Stage `fonts/` and the files `sw.js`'s `SHELL` names; hide the Library Radio row and Now Playing's Radio menu under `html.tv` until radio is packaged, or package `js/radio*.js`, `design-radios.json` and `art/radios/`. Add a `tools/` test that every `url(...)` in the CSS and every `loadScript('...')` in `js/app.js` exists in the staged folder.
- **Confidence:** suspect (the staged output was not built).

### GL-08 [minor] One or two letters of a search are silently ignored
- **Surface:** Search.
- **Where:** `js/app.js:1978` `API.tokens(q).some(w => w.length >= 2)`; otherwise `drawBrowse(f)` runs with `q` still in the field (`:1950-1951`).
- **What a new user experiences:** They type "a" or "x": the field keeps their letter, the list is the unfiltered Browse, and nothing says the letter did nothing. "Voices" with one letter does the same through `renderVoices`.
- **Why it is wrong:** A control that lies.
- **Proposed fix:** When the field holds text but no usable word, keep Browse and show the caption "Type two letters or more." in `#browse-count`, as a refusal; do not clear the field.
- **Confidence:** certain.

### GL-09 [minor] Home and lists fire one `role="alert"` per failed shelf
- **Surface:** any page of several shelves with no network or a failing catalog.
- **Where:** `js/app.js:181` every non-empty `stateBox` is `role="alert"`; Home renders a shelf per row.
- **What a new user experiences:** A screen reader interrupts itself with "This did not load. Try again" for each shelf in turn.
- **Why it is wrong:** `alert` is for one urgent message; `#offline-note` (`index.html:36`, `role="status"`) already says "You are offline."
- **Proposed fix:** Use `role="status"` for `kind === 'offline'` and for shelves that are not the page's first block; keep `alert` for the page's one failure.
- **Confidence:** suspect (needs a screen reader).

### GL-10 [minor] The 404 page is still a bare unstyled line (WL-30 is not fixed)
- **Surface:** any unknown path, and `/favicon.ico` today (GL-04).
- **Where:** `404.html:6-39` has no stylesheet, no `<h1>`, no `<main>`, no theme color or color-scheme; body is `<p>Not found. <a href="/">Ear Drama</a></p>`.
- **What a new user experiences:** Times New Roman, white, in dark mode a white flash; a dead share link offers one link and no search.
- **Why it is wrong:** Missing error state on a public page; WL-30.
- **Proposed fix:** Link `/css/styles.css`, use `class="site-page"` with the site bar, an `<h1>` "Not found", and two links, Home and Search. Keep the forwarding script above untouched.
- **Confidence:** certain.

### GL-11 [minor] Smart TV: the Voices scope is hidden, so people cannot be browsed
- **Surface:** TV Search.
- **Where:** `index.html:150` `#browse-scope` carries `ear-drama-only`; `tv.css:235` `html.tv .ear-drama-only { display: none !important; }` hides the whole bar (Shows, Voices, Ear dramas), not just Ear dramas.
- **What a new user experiences:** No way to open "Most heard voices" except through a search for a name.
- **Why it is wrong:** A listen capability on the web that the TV drops without a refusal; PARITY says the listen verbs are identical.
- **Proposed fix:** Put `ear-drama-only` on the Ear dramas button only (it is drawn in `js/app.js:1960`), and show the scope bar on TV.
- **Confidence:** certain.

### GL-12 [minor] Radio mode's first push button is named "Dial", which says nothing
- **Surface:** radio mode, screen reader and keyboard.
- **Where:** `js/radio-core.js:192` `name = c.index === 0 ? 'Dial' : ...`; `js/radio.js:477-478` uses it as the button's `aria-label` with `aria-pressed`.
- **What a new user experiences:** "Dial, toggle button, pressed" beside "Tonight, toggle button" and station names. The button returns the set to the episode's own dial (`js/app.js:3548`, `preset 0`).
- **Why it is wrong:** Unclear name; the Band switch calls the same thing "Episode" (`radio-core.js:159`).
- **Proposed fix:** Name it "This episode" (the word the Band readout already uses), keep "Dial" only as the drawn legend.
- **Confidence:** certain.

### GL-13 [minor] Reduce Motion turns the only loading indicator into a frozen ring
- **Surface:** every list and page while loading.
- **Where:** `css/styles.css:287-289` removes every animation; `:423-428` the spinner is a ring with a colored arc and the word "Loading" is `sr-only` (`js/app.js:170-171`).
- **What a new user experiences:** A static half-colored circle that looks like an icon, with no sign it is working.
- **Why it is wrong:** State must be told when motion is off.
- **Proposed fix:** Under `prefers-reduced-motion: reduce` give `.spinner` a one-step opacity pulse over 1.2 s, or show the visible word "Loading" beside the ring. A slow pulse is not vestibular motion.
- **Confidence:** certain.

### GL-14 [minor] More 36 px targets that WL-23 did not list
- **Surface:** the "A new version is ready. Reload" line, and Now Playing's "Try again" after a failed recording.
- **Where:** `css/styles.css:1293` `.update-note .btn { min-height: 36px }`, `:1285` `.np-fail .btn { min-height: 36px }`.
- **What a new user experiences:** The one control that fetches a fixed build is the smallest button on the page.
- **Why it is wrong:** The 44 floor; `--tap` exists.
- **Proposed fix:** Use `min-height: var(--tap)`; the line can wrap.
- **Confidence:** certain.

### GL-15 [minor] The take-down form refuses in a line under the button and moves nothing
- **Surface:** `takedown/`.
- **Where:** `js/takedown.js:44-47` writes "Please add the links." to `#takedown-status`; fields have no `aria-invalid`, focus does not move, the whole form is `novalidate` (`takedown/index.html:34`). On success (`:41-43`) the form resets and the case number lives only in that one line.
- **What a new user experiences:** On a phone the status can sit below the fold of a long form, away from the empty field; a rights holder who closes the tab has no copy of the case number.
- **Why it is wrong:** Error beside the field; an outcome that is not kept.
- **Proposed fix:** Focus the named field and set `aria-invalid` and `aria-describedby` to the status; after success offer a `mailto:` link prefilled with the case number so the sender's own mail keeps it.
- **Confidence:** certain.

### GL-16 [minor] The Support page names three controls with other capitals than the app
- **Surface:** `support/`.
- **Where:** `support/index.html` "Read Together" (app: "Read together", `js/plays-ui.js`, `index.html`), "Make a Class" (app: "Make a class", `js/plays-ui.js:258`), "Delete Account" (app: "Delete account", `js/account.js:229, 284`), "Library, open Account" (the Library foot is headed "Account and preferences", `index.html:171`).
- **What a new user experiences:** Looking for a button whose name differs by a capital; a screen-reader search for "Delete Account" matches case-insensitively, a visual scan does not.
- **Why it is wrong:** Two names for one thing; the owner's own comment on the page says every step is from the app's own screens.
- **Proposed fix:** Copy the strings from the app; add a `tools/` check that every quoted control on `support/` appears in `js/*.js` or `index.html` with the same case.
- **Confidence:** certain.

### GL-17 [minor] The disclosure arrows on Stations' runs are CSS text glyphs
- **Surface:** Stations.
- **Where:** `css/styles.css:842-843` `content: '\25BE'` and `'\25B4'`.
- **What a new user experiences:** Some screen readers read generated content as "black down-pointing small triangle"; on a TV set in a face that lacks the glyph a box can show.
- **Why it is wrong:** R-ICON-1: UI icons come from the platform icon system (inline SVG on the web).
- **Proposed fix:** Draw a chevron as a background mask or an inline SVG with `aria-hidden`, rotated by `details[open]`.
- **Confidence:** certain for the rule; suspect for the reading.

### GL-18 [minor] The radio reads the theme once when it is mounted, so a theme change leaves the set drawn for the old room
- **Surface:** radio mode.
- **Where:** `js/app.js:3353` reads `data-theme` at mount; the listeners at `:3484-3486` re-mount only on OS color-scheme, contrast and motion changes, not on the stored `app_theme` that `js/site.js:11` and `js/app.js:29-31` apply.
- **What a new user experiences:** Switching the stored theme while a set is mounted leaves the set drawn for the old room until the next episode.
- **Why it is wrong:** Stale drawing; the set is one of the few things that reads the theme in JS.
- **Proposed fix:** Re-mount from the same place that writes `data-theme` (or observe `documentElement`'s `data-theme` attribute).
- **Confidence:** suspect (no theme control seen in the listen UI; may be a harness-only path).

### GL-19 [minor] Radio knobs claim the mouse wheel anywhere near them
- **Surface:** radio mode on a desktop.
- **Where:** `js/radio.js:696-703` calls `preventDefault()` for any wheel over a control's hit area (`nearest` uses at least a 22 px radius at the drawing scale).
- **What a new user experiences:** Scrolling over the page's edge of a large set turns Volume or Station by accident; with a trackpad's momentum a station can change by several steps.
- **Why it is wrong:** An accidental, un-undoable change to what is playing.
- **Proposed fix:** Require the pointer to be inside the knob's drawn radius for the wheel (not the 22 px floor) and ignore a wheel burst after the first step for 150 ms.
- **Confidence:** suspect.

### GL-20 [minor] The packaged TV icons are placeholders, and the webOS icon color is the recording red
- **Surface:** webOS and Tizen store listings.
- **Where:** `tv/build-tv-packages.sh:10-11` ("PLACEHOLDERS from tools/make_tv_stub_art.py; replace them"); `tv/webos/appinfo.json` `"iconColor": "#E3384B"`.
- **What a new user experiences:** A stub icon on the TV launcher; a red tint on a non-recording surface.
- **Why it is wrong:** Red means RECORDING only (Decision 064); a store would see the placeholder.
- **Proposed fix:** Render the TV icons from `branding/icon-master.svg` with the same script as GL-04, and set `iconColor` to the ink token.
- **Confidence:** certain for the file; suspect for what the store shows.

## Redesign proposals

1. **One TV pass instead of three patches (GL-01, 02, 03, 06, 07, 11).** The TV layer is a second app that reads the first one's DOM. Give it a real contract: the router exports `isRoot()`, a list of focusable roles (links, buttons, inputs, selects, summaries, sliders) and the keys each role owns; `tv.css` sizes the grammar's classes through the same six tokens; the build script stages from the same list as `sw.js`. Gate it with `tools/tv_audit_sizes.mjs` and `tools/test_tv_focus.mjs` in CI, so a screen added next month cannot regress.
2. **Radio as an optional, downloaded feature (GL-05, GL-07).** Treat the period radios like the Better voices: one explicit "Add the radios" step that caches scripts, data, fonts and the sprites the person's screen needs, shows progress, and states failure. Then "Radio: Cathedral" is true offline and on the train, and TV can say "not on this device" on the Library row instead of silence.

## Checked and not found

- Service worker: every `SHELL` path exists and every `<script>` and `<link>` in `index.html` is in the list; navigations ignore the query string; an offline path twin falls back to `404.html` and forwards to the cached shell (`sw.js:120-135, 191-202`); old shell caches are deleted on activate and the sound, voice and data caches are kept.
- One support address: all 22 `mailto:` uses are `support@eardrama.org`, in the pages, `js/site.js:8` and `.well-known/security.txt`.
- Static pages: each has a skip link, one `h1`, `lang="en"`, labelled fields, a `role="status"` line on the form, and a footer that includes every sibling page with `aria-current` on its own. Privacy's claims on listening, sign-in storage (`js/api.js:1514-1554` an encrypted IndexedDB vault) and the third parties match the code. Support's "iOS 18 or later" matches `project.yml:17`.
- Reduce Motion: the radio's lamp fade, the set's entrance (`css/styles.css:783`) and the FLIP move (`js/app.js:3437`) are all guarded. Forced colors returns the picture (`:786`).
- Type tokens: the literal pixel sizes in `css/styles.css` outside the token block are all in the plays, reader, studio and sound board rules (gap-web-make's territory); none were found in the listen rules read.
- Focus rings: global `:focus-visible` (`:302`), the radio's 3 px ring and the Radio menu's `:has()` ring are present; `.g-yr` is WL-24.

## Not covered

- `docs/WEB-DESIGN.md`, `docs/RADIOS-DESIGN.md` and `docs/TV-PLATFORMS.md` were not read in full; rules were taken from the code's own comments and from AGENTS.md. No rule in them was checked beyond what those comments quote.
- `css/styles.css` 460-756 (the grammar, head board, tiles, rows) and 892-1193, 1344-1504 were read by the first audit and not re-read here; 1505-2536 is the reader, recorder and class styling, left to gap-web-make. Contrast in dark mode was not measured (the token test covers text pairs, not state colors such as `.slot-gap` at 0.6 opacity).
- `js/app.js` outside the Search and radio-host ranges above; `js/api.js` was read only for the sign-in vault; `tools/tv_audit_sizes.mjs`, `tools/test_tv_focus.mjs` and `tools/web_fit_*.py` were not run or read, so some findings may already be flagged by them.
- Whether station names collide on the dial (`radio-core.js:241-246` prints only each name's first word in capitals; two stations beginning with the same word would print the same label): needs `stations.json`, which is not in the working tree.
- The live Search, Stations and radio data, any real layout at 320, 375, 430 or 1440 px, large-text rendering, VoiceOver, TalkBack, a real TV panel, and what the share pages (`catalog/tools/build_share_pages.py`) emit for persons, ear dramas and read codes (the router and `404.html` forward them, but GitHub Pages serves that page with a 404 status, so link previews for those paths were not checked).
- `tv/tizen/config.xml` beyond its first 30 lines, and the `tv/*/app` staging output.
