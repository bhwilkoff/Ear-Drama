# H10: Radio as an optional download; Home persisted and resumable; the TV contract

Written 2026-12-20 before any code. Sources mined: FIX-LIST-1.3.0 (I129 Home built from nothing, I044 radio that cannot load, I173 TV sliders), android-listen F13 (Home from nothing at every cold start), gap-apple-listen (offline rows that cannot play; Downloads as a managed place), gap-web-listen (TV layer, service worker), DEVICE-PASS-ANDROID (the Google TV's cold Home spun about 12 s on a debug build; the Resume card hid above the fold), H5-APPLE-NOTES (the Downloads place), WEB-DESIGN §7.2a and §7.3, Decision 071, the 5.2.3 reply (clean episodes only), owner round 4 ("TV < 2 s"). Decided with the owner's own rules; nothing here asks the owner.

Rules that decide: Home has no doors (Decision 089); only essential words on screen; native look per platform; Library is the settings home (no Settings page); no third-party packages; recordings are never called public domain; the web downloads no audio (Decision 071, WEB-DESIGN §7.2a); a finished file plays with no network, a queued, failed or partial one never plays.

## (a) Radio as an optional download

**What a person downloads.** Tonight's evening, or one station's evening, as the real episode files the Radio already plays: the slots of `tonight.json` / `stations.json` that are on or ahead of the clock, each an ordinary episode id. There is no new file type, no mixed audio and no "radio file": the downloaded slots are plain Downloads rows, so playback, removal, retry, rights and space are the H5 machinery unchanged. The broadcast's order, times and the clock come from the published evening, which Home persists (b), so the radio still tunes in and runs on the one clock offline.

**Rights.** Each slot's episode carries `rights`. Only `clean` slots (documented rights: LibriVox, US government works, corroborated Creative Commons; Decision 071, Guideline 5.2.3 reply) are saved, on Apple and Android alike for the radio (Android's whole-run download stays as it is; the radio's button follows the stricter rule so one control has one meaning). Every other slot streams only. Words never say "public domain" or "free to keep" about a recording; the size line is the only claim. When a station's evening has none, the control is absent (not disabled, not explained), as an empty Library section is absent.

**Where it lives.** In the Downloads place (H5), never a new screen. Entry is one quiet control on the surface that already holds the evening: Stations' evening header (and Now Playing's radio menu on phones), a secondary Download button, never on Home (Home has no doors). Downloaded slots appear in the Downloads place under the series they belong to, like any episode; a small "Tonight" tag is not drawn (only essential words).

**Cost shown before.** Pressing Download opens the same ask the series Download menu uses: "N episodes, X MB. Wi-Fi only." with Download and Cancel (N counts only clean slots; X is the sum of known sizes, or "about" from length_s at the file bitrate when a size is unknown). A free-space refusal reuses "Not enough space: N free." Nothing starts before the ask.

**Wi-Fi only.** Default on, the H5 switch inside the Downloads place; no radio-specific switch. Off-Wi-Fi the row says "Waiting for Wi-Fi" (existing H5 word).

**What plays offline.** The Radio's tuned-in station plays a slot from its file when the file exists and is finished, else streams, else (offline and no file) skips to the next downloaded slot on the clock, else shows the one line "You are offline." and the dial's station says nothing is on that it can play. A station never plays a partial file.

**How it expires.** A downloaded broadcast slot is held until the evening has ended on the clock, plus a grace of 12 hours, then the app removes the slot's file unless the person also downloaded that episode on its own (a separate Download keeps it: each file has a "kept by the person" flag; radio-originated files do not). Removal is silent and never touches a person's own Download. The person can Remove any row earlier (Undo, H5). Expiry runs at launch and after a run, never in the background on tvOS.

**Per platform.** iPhone, iPad, Mac and Android phones: built as above. tvOS: n/a (the download store is compiled out of tvOS; Caches only). Android TV / Fire TV: the rail is read-only and a TV has no place to ask; no radio download on a TV. Smart-TV web and web: n/a by Decision 071. The honest TV offline state is in (c).

## (b) Home persisted and resumable

Home is what the person sees first; it must never be built from nothing. Per platform, write the last Home to disk on every successful build and draw it from disk at cold start and offline; compute the next behind it and repaint only what changed (no layout jump: the hero's height is reserved while loading).

What is persisted is the Home's own inputs, never copy: the on-air evening and genre stations (slots with episode ids), the Resume card and Continue rows (already the person's own state), and the shelf rows with their episode cards. Art is not persisted (the image cache and the drawn label cover it). The snapshot is stamped with its time; a slot that has ended by the clock is not drawn as on now (the clock decides, as ever); a snapshot older than three days is not used for the hero.

Continue resumes at the saved position: a press on the Resume card or a Continue row starts the episode at `resumeAt` (10 s to 95% window), never from the top. Resume sits first on every platform.

Per platform:
- **Web**: Continue and Resume were already drawn at once from localStorage (`Store`). The hero and the dial were not: they waited behind a spinner on two fetches, and offline they depended on the service worker's last copy. Now the evening and stations are written to localStorage as a Home snapshot (only today's evening and the stations' slots near the clock) and drawn at once; the fetch refreshes behind (stale while revalidate), repainting the hero. A packaged smart-TV app has no service worker (file://), so the page's own snapshot is its only disk layer.
- **Apple**: a Codable snapshot in Application Support (not tvOS: Caches) read by `HomeModel` before the catalog is ready; shelves wait on the catalog only to refresh. tvOS keeps it in Caches.
- **Android**: persist `LiveLoad.Ready`, `homeShelves` and the day's rows (as Archive Watch's `rememberHomePayload`); `ScreenMemo` today lives for the process only (F13). Hero height reserved; when offline with no snapshot the hero is absent, not an error row.

## (c) The TV contract

One contract for tvOS, Android TV, Fire TV and smart-TV web (webOS, Tizen, VIDAA).

1. **Cold start: first focusable content in under 2 seconds** (owner, round 4) on the lowest TV we serve, measured from launch to a focus ring on the first row, with a warm disk and no network. The snapshot in (b) is what makes it possible: Home draws from disk first, focus lands on content, then the network refreshes. A debug build's 12 s on the Google TV is the failing baseline; the contract is measured on a release build. A first-ever launch with no snapshot draws the structure and the hero's reserved box at once, then fills.
2. **Focus landing**: focus is always on something, and never on chrome. First launch: Resume if there is one (Play on the Resume card), else the hero's Listen live, else the first shelf's first card. Returning from a screen: the card you left. After the network refresh repaints, focus does not move.
3. **Back**: layered. An open popover, then an open sheet or Now Playing, then the previous screen, then at Home the exit question where the store requires it (Tizen) or the system exit. Back from Now Playing leaves audio playing, as everywhere else. Never swallowed, never a trap.
4. **Offline**: Home draws from the snapshot with the one line "You are offline."; rows that cannot play offline are absent, not disabled, when the platform has no downloads (every TV). A row opened offline that needs the network says it in the same line; nothing waits behind a spinner longer than the 2 s budget before saying so.
5. **Sliders and keys** (I173, built): arrows seek on a slider; media keys drive the player; Enter activates.

Build list with sizes, per platform:

| Platform | Work | Size |
|---|---|---|
| Web | Home snapshot drawn at once and refreshed behind; the TV layer keeps focus after a refresh repaint; the snapshot used by the packaged TV app; no radio download (Decision 071) | S, built here |
| Apple (iOS, iPadOS, macOS) | Home snapshot to Application Support; radio Download on Stations and the radio menu, clean slots only, the ask with count and size; expiry of radio-originated files; `HomeSnapshotTests`, `RadioDownloadTests` | L |
| tvOS | Home snapshot in Caches drawn before the catalog; focus on Resume or Listen live; Back and 2 s budget measured on Ben Bedroom; no radio download | M |
| Android phone | Persist Home to disk and draw first; hero height reserved; no error row offline; radio Download through the H5 run, clean slots only; expiry | L |
| Android TV / Fire TV | Same snapshot; read-only; the 2 s budget on the Google TV and the Fire TV (release build); focus landing | M |
| Smart-TV web | Done on web (below); a packaged webOS/Tizen run on a device is not yet done | S |

## Out of scope (so it is not re-litigated)

- A web radio download: Decision 071 (a browser cannot promise to keep a file; iPhone web stops audio at the lock screen).
- A mixed or pre-rendered "radio broadcast" audio file: the radio is the real episodes on a clock.
- A Settings page for radio downloads: the Wi-Fi switch is the Downloads place's.
- A download control on Home.
