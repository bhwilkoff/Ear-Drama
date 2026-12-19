# Gap pass: Roku channel (roku/)

## Verdict first: this is a 1.0 stub, not a shippable channel. Recommendation: LEAVE OUT of 1.3.0

What it does today (every line read: 371 lines of BrightScript/XML, manifest, build.sh, README, runner scripts):
one scene named "Home" that fetches `index/listen.json` and `manifest.json` from eardrama.org/data/ and shows
three-ish RowLists of text-only series tiles (name, "networks · years · N episodes"). Pressing OK on a tile only
prints `ED select: <key>` to the debug console. There is no Series screen, no episode list, no audio playback of
any kind, no search, no Radio, no Library, no recording, no deep link handling, no launch beacon, and the
channel art is the template's labeled placeholder. PARITY.md line 299 already says "No Series screen yet;
placeholder art". It is a real (not template-placeholder) 1.0 stub per DECISIONS 056, but a listener cannot
listen to anything. A channel that plays nothing fails Roku certification on its face and would be a one-star
review at launch.

Recommendation: do not submit Roku in 1.3.0. Keep the PARITY.md Roku cell as a skipped cell with the reason
("1.0 stub: browse only, no playback; needs Series, Episode, audio player, search, deep links, final art, cert
beacons") and keep the code (the owner's rule: skipped cell, not deletion). Fix only the cheap correctness items
below so the stub does not rot or crash in a sideload demo.

What 1.3.0 would need to make it real (rough order, each its own tick; none is a patch):
1. Series screen (poster/backdrop-less typographic hero, episode list, one primary "Play" pill) and Episode rows.
2. An audio player: `Audio` node (not `Video`) plus a Now Playing scene (title, series, position, play/pause,
   skip +/-30 s via Rev/Fwd, sleep timer, sticky error and fallback copy), registry-backed resume (32 KB limit),
   and the VBR-MP3-no-seek-table handling the Apple/Android apps needed (Roku's Audio node cannot do byte ranges).
3. Search (on-screen keyboard grid plus Roku voice search) over `data/search/`.
4. Browse (all 656+ series, not 12 per shelf), Radio (the on-the-air evening), Library (history/follows in registry).
5. Deep links (`contentId`/`mediaType` on launch and `roInput`), AppLaunchComplete beacon, voice search feed.
6. Final art (poster, splash, focus icons), Roku-native design doc (ROKU-DESIGN.md, as the sister app has),
   `tools/test_roku_includes.py`, CI step, and a device sweep on a real Roku (old and new model).
7. "Make an ear drama" cannot exist on Roku (no microphone path); say so in PARITY as n/a with the reason.

## Flow map

1. Launch: splash (`images/splash_fhd.png`, placeholder art, 1 s minimum, `manifest`), then MainScene
   (`components/MainScene.xml`, `MainScene.brs`).
2. MainScene, title "Home" (Label `heading`, MainScene.xml:14). Spinner while loading (BusySpinner).
3. Ready: RowList, rows "Most episodes" then one row per genre shelf titled from `manifest.genreNames`
   (e.g. "Drama"); tiles drawn by `components/SeriesTile.xml/.brs` (name, meta). OK on a tile: nothing visible.
4. Problem state (empty/offline/error): text "Nothing in the catalog yet." / "You are offline." /
   "This did not load." plus button "Try again" (MainScene.xml:17-20, MainScene.brs:83-91).
5. Back or Home exits the channel from every state.

No other screens exist. Names vs other apps: the other platforms' first tab is "Home" (Decision 075), fine, but
the other tabs (Browse/Record/Search/Library) do not exist here.

## Findings

### RK-01 [blocker] The channel plays nothing and OK on a series does nothing
Surface: Roku Home. Where: roku/components/MainScene.brs:94-101 (`onSelect` only prints), README.md:7-9.
What a new user experiences: presses OK on a show and nothing happens, ever. No Series, no episodes, no audio.
Why wrong: the product is listening; also fails Roku cert (non-functional channel). Fix: either leave the
channel out of 1.3.0 (recommended; PARITY cell with reason) or build Series + audio player first (see list above).
Confidence: certain.

### RK-02 [blocker] No AppLaunchComplete beacon (certification)
Where: roku/components/MainScene.brs:48 (end of `init`), roku/source/main.brs:10-27. What happens: the channel never
signals launch complete, so the cert tool reports launch time as unbounded and the five-second launch check fails.
Why wrong: Roku requires `scene.signalBeacon("AppLaunchComplete")` once the first interactive screen is shown
(and "AppDialogInitiate/Complete" around dialogs). Fix: call `m.top.signalBeacon("AppLaunchComplete")` in `onState`
the first time any terminal state (ready or problem) is shown; add the Scene-level `<interface>` as needed.
Confidence: certain (no `signalBeacon` anywhere in roku/).

### RK-03 [blocker] No deep linking or voice search handling (certification)
Where: roku/source/main.brs:10-27 reads only `args.data`; no `roInput`, no `contentId`/`mediaType` handling.
What happens: Roku search/voice launches the channel with contentId and the channel ignores it and lands on Home;
`/input` events while running are lost. Why wrong: deep linking is mandatory for any channel with content;
also the repo's own AGENTS rule (every `appname://item/x` has an https twin). Fix: create an `roInput` on the main
port, route `contentId` (`series:<key>`, `episode:<id>`) through a shared inbox the scene consumes, and add the
`supports_input_launch=1` manifest key; register a content feed for Roku Search when playback exists.
Confidence: certain.

### RK-04 [blocker] Placeholder channel art cannot ship
Where: roku/images/poster_fhd.png (540x405), poster_hd.png (290x218), splash_fhd.png, splash_hd.png;
README.md:33-44 states each is a labeled placeholder from `tools/make_tv_stub_art.py`. What happens: the store
tile and splash show a placeholder face. Sizes match current Roku specs (FHD 540x405 / HD 290x218 poster, 1920x1080
and 1280x720 splash), so only the pictures are wrong. Fix: replace with final art at the same names/sizes (the Apple
icon system exists); the build must refuse a build whose art hash still equals the stub's. Confidence: certain.

### RK-05 [major] Tile grid runs past the bottom of the screen (rows 3 and 4 drawn off the safe area)
Where: roku/components/MainScene.xml:15 (RowList at y=250), MainScene.brs:12-17 (itemSize h=200, itemSpacing 96,
numRows=3). What happens: three rows need 250 + 3x(200+96) = 1138 px, more than the 1080 canvas, and the overscan-safe
bottom is 1026; the third row (and the row label above it) is clipped or in the overscan margin on many TVs.
Why wrong: the 5% safe-area rule the file itself cites. Fix: numRows=2 with itemSpacing 72, or heading removed and
RowList moved to y=96; verify by pressing Down to the third row on a real box. Confidence: certain (arithmetic);
suspect on the exact clip.

### RK-06 [major] The catalog is capped at about 30 tiles; "a grid that stops short"
Where: roku/components/ListenTask.brs:39-47; data: catalog/out/web/index/listen.json (12 "most" + 2 shelves holding
12 and 2 series on the local projection). What happens: of 656 series only one 12-tile row and a couple of genre rows
are reachable; the second shelf may hold 2 tiles. No Browse, A to Z, search, or "more". Fix: when Roku becomes real,
read `index/series.json` (the web's full list) into a MarkupGrid Browse with paging; do not rely on `listen.json`.
Confidence: certain.

### RK-07 [major] Roku depends on a file the contract calls legacy
Where: roku/components/ListenTask.brs:19; docs/CATALOG-CONTRACT.md:1108 ("index/listen.json stays for older clients
(Roku)"). What happens: if the web projection ever drops `listen.json` (Decision 067 already removed "Most episodes"
from the new shelves), Roku silently shows "This did not load." for everyone. Fix: add a test in
`catalog/tests/` that fails if `listen.json` is removed while roku/ exists, or move Roku to the same
`listenShelves` source as the other TV clients. Confidence: certain.

### RK-08 [major] Genre row title falls back to the raw slug
Where: roku/components/ListenTask.brs:30-45. What happens: if `manifest.json` fails (it is fetched second, with its
own 15 s timeout) rows are titled "drama", "comedy" (lower-case slugs). Why wrong: raw slugs on screen (the sister
audit's lint rule; Display text ruling 2026-10-31). Fix: if `genreNames` is missing, drop the row or title it
from the title-case of the slug via one function shared with tests; never print the raw key. Confidence: certain.

### RK-09 [major] Two sequential 15-second network waits before anything shows on a slow link
Where: roku/components/ListenTask.brs:19-32, 124-129. What happens: listen.json then manifest.json fetched in
series; a stalled manifest delays the rows by up to 15 s even though rows are already parsed and the manifest is
only decorative. Why wrong: five-second launch rule; the spinner has no timeout message. Fix: start both
`roUrlTransfer` objects on one port and wait for both with an 8 s cap; render rows as soon as listen.json arrives and
re-title when the manifest lands. Confidence: certain.

### RK-10 [major] Four Font nodes are created for every tile
Where: roku/components/SeriesTile.brs:2 calls `theme()` (Theme.brs:6-18), which builds four `roSGNode` Font objects each
call; every tile (about 30 on screen, recycled and re-inited as rows scroll) does it. What happens: memory churn and
slow scroll on old low-memory boxes, the "old box that crashes in a long session" class the sister audit found.
Fix: build the fonts once (a global field on the Scene, or `m.global.addFields({...})` in `init` of MainScene) and let
tiles read `m.global.theme`. Confidence: suspect (needs an old Roku; the allocation is certain).

### RK-11 [major] No automated guard runs for the channel; the compiler is not in CI
Where: no workflow or `tools/prepush.sh` line mentions roku (grep); only `tools/test_roku_run.py` (runner only) exists;
README.md:22-24 leaves `bsc` as a manual npx command. What happens: a missing `<script>` include, a typo'd function,
or the reserved-word trap compiles nowhere and fails on a customer's TV (skill 1: "missing include is a runtime
error"). Fix: add `tools/test_roku_includes.py` (every xml's script uri exists; every called sub is defined; the six
type levels) and call it plus `roku_design_lint.py` from prepush and from the web/apple CI; negative control on both.
Confidence: certain.

### RK-12 [major] Production build honors a `data=` launch parameter
Where: roku/source/main.brs:19. What happens: any deep link or ECP launch with `?data=<url>` repoints the channel at
an arbitrary JSON host; a hostile link could put its own series names on a trusted channel. Fix: honor `args.data`
only when `roAppInfo.IsDev()`. Confidence: certain.

### RK-13 [minor] The meta line truncates the episode count, the one useful fact
Where: roku/components/SeriesTile.xml:15 (352 px wide, single line), ListenTask.brs:70-90 puts networks first.
What happens: "AFRS, CBS, AFRTS, Mutual · 1942–1977 · 110 episodes" ends in an ellipsis before the years. Fix:
order years, episodes, then networks, or cap networks to the first one; verify with the longest meta in the data.
Confidence: certain.

### RK-14 [minor] "Home" heading is chrome and Home has no lead
Where: roku/components/MainScene.xml:14. What happens: a 64 pt title restates the screen name; other platforms lead
Home with what is on the air (Decision 075). Fix: drop the heading (the rows are the screen), lead with the
on-the-air row when it exists. Confidence: certain.

### RK-15 [minor] Retry button: first press on Home during load, focus ownership
Where: roku/components/MainScene.brs:59-70. What happens: during loading focus rests on the Scene (not a real
focusable) so the remote does nothing visible; OK does nothing; only Back works. Why wrong: skill 3 (a Group is not
focusable); acceptable only because nothing is meant to be pressed. Fix: leave as is but trace
`ED focus: scene` in the harness; low priority. Confidence: suspect.

### RK-16 [minor] Unguarded JSON assumptions can halt the component
Where: roku/components/ListenTask.brs:35-37, 62-67. What happens: `listen.fields` not an array, a missing
column name (`col.key` invalid), or a series row shorter than `fields` makes `s[col.key]` a runtime error and the Task
ends without setting `state`, leaving the spinner forever. Fix: validate `type(listen.fields)="roArray"` and the five
required columns; wrap `addRow` so a bad row is skipped; always set a terminal state. Confidence: suspect.

### RK-17 [minor] No tile art, no show identity at ten feet
Where: roku/components/SeriesTile.xml (text only, neutral 4 px edge). What happens: 30 identical grey text boxes;
the owner's ruling (portraits wherever useful) and Direction D (show-level pictures first) are not met.
Fix: add the series poster from the image CDN (small URL, not a downscaled big one, per skill 2) with the
uniform-imagery mount; only with RK-01. Confidence: certain.

### RK-18 [minor] `build.sh` uses BSD `sed -i ''`
Where: roku/build.sh:40. What happens: fails on a Linux CI runner when `ED_DATA_BASE` is set. Fix: write to a temp
file and `mv`, as the manifest line above does. Confidence: certain.

### RK-19 [minor] Version stamping drops the build into `build_version`; no check that the zip's manifest matches AppVersion
Where: roku/build.sh:35-38 (manifest ships `1.0.0` in the repo file, stamped at build). What happens: a zip made
by hand from `roku/` (not the script) ships 1.0.0 while the stores say 1.3.0. Fix: add Roku to
`tools/test_version_contract.py` once it is submitted, or keep the repo manifest equal to the current version.
Confidence: certain.

### RK-20 [minor] Colors and type: fine, but only four of six type levels exist and the ring is unproven
Where: roku/components/Theme.brs:6-18; `python3 tools/roku_design_lint.py` reports 0 findings across 7 files;
`python3 tools/test_roku_run.py` ALL PASS (run here). Text is #EBEBEB (under the 235 cap), ground #141619 (above 16).
Smallest type is 28 px at 1080p, which meets the ten-foot floor. Note only: the ring/pill nine-patch were never
seen in this audit (no device). Confidence: suspect.

## Redesign proposals

1. If Roku ships after 1.3.0: do it as a Roku-native listening app (Roku's own pattern: left-rail categories,
   Series as a scene with one primary Play, an audio Now Playing with a minimal screensaver-safe layout), written from
   a ROKU-DESIGN.md first, as the sister app did. Patching the stub's one RowList screen will not get there.

## Not covered

- No device, simulator, or network was used; nothing was observed on a Roku. All focus, clipping, ring and
  scroll findings follow from the code only.
- Did not read `tools/roku_run.py` (511 lines) or `tools/roku_sweep.py` (165 lines) in full: only their headers, key
  table (`Select` is mapped; unknown names are refused) and test results. Did not read `tools/roku_playback_audit.py`.
- Did not read the sister app's DESIGN-AUDIT-2026-12.md ticks 46-58 in detail (its heading list shows ticks only
  through the 20s in my grep; ROKU-DESIGN.md read only to line 40). The class checklist was applied from the brief
  and the skill. Classes not applicable because the screens do not exist: filters, one-primary-button on a show page,
  show page without Play, wrong back behavior inside a flow, copy-fails-with-no-fallback (no copy action).
- Did not open the PNGs or fonts (only `file` sizes); Public Sans license file present, subsetting and package size
  not measured.
- Roku certification text was taken from the skill and memory of current criteria, not fetched from Roku.
