# The television platforms beyond Apple TV

Read this before expanding to Android TV, Fire TV, webOS, Tizen, Cast,
or Roku. Apple TV's rules are in [apple.md](apple.md), and the store-by-
store overview is [`docs/TV-PLATFORMS.md`](../TV-PLATFORMS.md).

These rules lived in `AGENTS.md` until October 3, 2026, when it was cut
below 24,000 bytes so that Antigravity, which stops reading a rule file
at that size, would read all of it. They moved here word for word, and
`AGENTS.md` links to this page with one line saying when to read it. The
rules that hold on every platform stayed in `AGENTS.md`.

## Which skill

- **Android TV / Fire TV**: `androidtv-compose-focus`: tv-material
  only, the runtime `UiModeManager` branch (never a fork), the focus
  contract, the Google TV quality gates, and the Fire TV zero-GMS
  flavor rule.
- **Smart-TV web (webOS / Tizen / Cast)**: `smarttv-web-app`: the
  additive `tv.js`/`tv.css` layer over the vanilla web app, the
  spatial-navigation engine, per-platform shims, `.ipk`/`.wgt`
  packaging from the one shared root. Vendor overview + store
  process: `docs/TV-PLATFORMS.md`.
- **Roku**: `roku-brightscript-app`. Start from `smart-tv-platform-expansion`,
  which sequences every TV platform, and use `ten-foot-detail-design` for
  any Detail, Series, or Search screen.

## Cold start: a TV waits for nothing it can be spared (B36)

Owner, 2026-11-27: "13 seconds is too long to wait for anything on a TV." A Google TV drew Browse > Plays 13.5 s after a cold
start on a debug build: the 1.8 MB `index.json` fetched (1.7-5.5 s) and decoded (7-10 s debug, 4.4 s on a release build) before one
shelf drew. The rules:

- **A first screen reads a first-screen file.** Browse > Plays reads `tv.json` (contract section 4.1: the shelves and a slim row for
  each play on them, about 30 KB), the copy kept in the cache first and the published file behind it. The whole index loads when
  a play's page, a search or a facet needs it (Android warms it 2.5 s after the shelves draw), never before the shelves.
  A library published without `tv.json` reads through the index, as before.
- **Measure on a release-like build, never debug.** Android: `./gradlew :app:assembleBenchmark` (R8, not debuggable, signed with the
  debug key, application id `app.eardrama.bench`, `BuildConfig.PERF` on so `EDPERF` lines print and the DEBUG doors open; never
  published, never signed with the upload key). Launch with `appname_start_tab=browse`, `appname_browse_scope=plays`,
  and `appname_library_root=http://<mac>:<port>/data/plays/library/` to read a library served from the Mac before it is
  published (the benchmark build allows cleartext). The mark is `EDPERF process+Nms tv shelves drawn`: milliseconds since the
  process began, the whole cold start. Apple TV: a Debug build with `SWIFT_OPTIMIZATION_LEVEL=-O`, the same doors, `PerfClock`
  prints the same mark; seed a kept `tv.json` with `devicectl device copy to --domain-type appDataContainer` to read a library
  not yet published. Five or more runs, the median.
- **Baseline Profile.** `android/app/src/main/baseline-prof.txt` lists the packages and libraries the TV start path runs (wildcard
  rules), installed by `androidx.profileinstaller` at first launch. A sideload only compiles it at the next background dexopt or
  after `adb shell cmd package compile -f -m speed-profile <package>`; Play installs it compiled. It is a hand-written rule set, not
  a recording: a Macrobenchmark `:baselineprofile` module (commented in `settings.gradle.kts`) run on the Google TV replaces it.
- **Decode off the main thread**, always: the index, `tv.json`, `collections.json` and a script decode on `Dispatchers.IO` or
  `Default`, never in a composable.
