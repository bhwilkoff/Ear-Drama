# R7 research: the radios full screen, lettered into the dial, uncrowded, and real

*R7a, 2026-11-29. Research and redesign only; the build is R7b to R7f
(RADIOS-DESIGN §11). Amends RADIOS-DESIGN, Decision 093 (by Decision 094) and
the five platform design docs.*

**The owner, 2026-11-29**, about a frame of the clock radio on the open Duo
(the radio in the picture window; title, event line, scrubber, transport;
an options row of 1x, Sleep, Radio, Level volume, Listen Together, AirPlay):

> "I think we need to do a few more rounds on these radios.
> 1. The modern buttons and features should fade away when you have turned on
> the Radio mode. The goal of the mode is that it is just you putting the radio
> up and watching/listening to it as if you were gathered around the radio to
> listen like in the 19030s. It should be full screen for whatever screen you
> are using.
> 2. Text on top of an old radio doesn't make sense if it isn't integrated into
> the design.
> 3. The controls are extremely crowded on this view. It needs to be redesigned
> to better ensure everything fits and is easy to use.
> 4. The radios themselves still really look like a vector drawing of those
> radios rather than a real representation. I'd like these to look like perfect
> replicas, onto-realistic and well-worn works of art."

("19030s" is the 1930s; "onto-realistic" is photorealistic.)

**What the frame shows.** The dial's words ("Tonight in 1943", "Western",
"News", "Serials") are set in the app's UI type floating on the dial,
running over the bezel and the tick marks. The cabinet reads as a flat
vector render: even gradients, a uniform bevel, no grain, no wear that
catches light. The options row holds six controls, two of them with words,
edge to edge with no gutter, and the Radio control sits among the player's
verbs although it changes the whole screen.

---

## 1. Full-screen radio mode

### 1.1 What the platforms already do

| Platform | Lean-back idiom | The APIs | How you get out | Sources |
|---|---|---|---|---|
| Web | An element in full screen; controls that fade on idle and return on pointer move or tap | `element.requestFullscreen()` (needs a user gesture; `webkitRequestFullscreen` fallback on iPad Safari), `:fullscreen`, `fullscreenchange`; Screen Wake Lock (`navigator.wakeLock.request("screen")`, released when the page hides, re-requested on `visibilitychange`) | Escape (the browser's own), or our Close, which calls `document.exitFullscreen()` | MDN Fullscreen API; MDN Screen Wake Lock (Baseline 2025, secure context); caniuse wake-lock |
| iPhone Safari | **No element full screen**: only `<video>` can go full screen on iPhone (WebKit bugs 240312, 212934; a flag in the Safari 17.2 beta never shipped). The dialog already fills the viewport; an installed web app (`display-mode: standalone`) hides Safari's bars | Wake Lock in a tab since Safari 16.4; in a Home Screen web app fixed in Safari 18.4 | Close | WebKit bugs above; Apple forum thread 133248; Safari 18.4 release notes ("Fixed Wake Lock API for Home Screen Web Apps") |
| iOS, iPadOS | A full-screen cover with the status bar and home indicator hidden; video-player chrome that fades and returns on a tap | `.statusBarHidden(true)`, `.persistentSystemOverlays(.hidden)` (a request; the system may still show the indicator), `UIApplication.shared.isIdleTimerDisabled` | A tap shows Close (`chevron.down`); a swipe down closes, as the sheet does today | Apple docs for each modifier; HIG *Playing video*: "give people a clear way to dismiss the overlay" |
| macOS | The system full-screen window (`toggleFullScreen`, ⌃⌘F), toolbar hidden "only to prioritize content", restored by moving the pointer to the top; the pointer hides until moved | `NSWindow.toggleFullScreen(_:)`, `.fullScreenPrimary`, `NSCursor.setHiddenUntilMouseMoves(true)` | The green button, ⌃⌘F, Esc in full screen; "Let people choose when to exit" | HIG *Going full screen* ("A full-screen media experience should keep playback controls persistently available or easy to reveal") |
| tvOS | Now Playing is already full screen; an info overlay shown on a swipe or a press and hidden by Menu | Our own focus sections; the screensaver may start during audio unless the person's setting says otherwise ("Show During Music and Podcasts"); `isIdleTimerDisabled` is unreliable across tvOS versions | Menu hides the chrome, a second Menu leaves | Apple TV User Guide, screen saver settings; Apple forums 18720, 93742, 684097 |
| Android | Immersive mode: system bars hidden, shown for a moment by a swipe from the edge | `WindowCompat.getInsetsController(window, view).hide(WindowInsetsCompat.Type.systemBars())`, `systemBarsBehavior = BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE`; `View.keepScreenOn`; Media3's controller hides after `DEFAULT_SHOW_TIMEOUT_MS` = 5,000 | Back, or Close | developer.android.com *Hide system bars for immersive mode*; Media3 `PlayerControlView` |
| Android TV | The playback overlay: Select pauses and shows controls; Up/Down show them without pausing | Compose focus | Back hides, a second Back leaves | developer.android.com *TV playback controls* |

**Accessibility.** Android names the rule outright:
`AccessibilityManager.getRecommendedTimeoutMillis(timeout, FLAG_CONTENT_CONTROLS)`,
"Controls should remain on the screen for at least this long ... Some users
may need extra time to review the controls, or to reach them, or to activate
assistive technology" (API 29). WCAG 2.2 SC 2.2.1 (Timing Adjustable) treats
content that changes after a set time as a time limit the person can turn
off. AppleVis and VLC reports describe VoiceOver users unable to get video
controls back once hidden. No platform rule says "never hide while assistive
technology runs", so that is our inference, and the safe one. Apple's
reduced-motion criteria name a dissolve or fade as the substitute for motion
(App Store Connect, *Reduced motion evaluation criteria*), so a fade is
allowed under Reduce Motion; a slide or scale is not.

### 1.2 Decision

**Radio mode is Now Playing turned into the radio.** When Radio is on and
Now Playing is open, the radio fills the screen; the title, the event line,
the scrubber, the transport, the options and the system bars fade out after
a few seconds and come back on a tap, a pointer move, a key or a remote
press. The radio's own knobs keep working the whole time: power plays and
pauses, tuning seeks or changes station.

- **Composition.** The radio is drawn whole and centered on a dark
  surround: a near-black warm field with a soft pool of light under the set
  and the set's own rendered contact shadow, like a radio on a table in a
  dim room. No photographed room or table (it would crop differently at
  every aspect and invent a setting). Scale: the largest that fits the safe
  area less a 16 pt gutter (8 pt in phone portrait, where width binds),
  never upscaled past the largest rendered sprite, never cropped. The radio
  does not move when the chrome returns; the chrome lays over it on a scrim.
- **The chrome when shown** (§3) is a top strip (Close, the Radio menu,
  AirPlay/Cast) and a bottom panel (title and event line, scrubber, the
  transport, one row of at most five equal options).
- **When it hides.** After `numbers.chromeIdleS` (4 s) with no input,
  stretched to the platform's recommendation (Android's
  `getRecommendedTimeoutMillis`); never while focus or a press is inside the
  chrome, a menu is open, the player is in error, loading or offline, a
  Listen Together guest is following, or VoiceOver, Switch Control, Full
  Keyboard Access, TalkBack or Switch Access is running (then the chrome
  simply stays, and the radio is smaller above it, as today). A 300 ms
  fade; under Reduce Motion, a cut is not required (a fade is the endorsed
  substitute) but nothing slides.
- **What brings it back.** A tap anywhere that is not a radio control; any
  pointer move (web desktop, Mac, iPad with a pointer); any key that is not
  a radio control's own key; on TVs any press that focus would otherwise
  spend (Menu/Back hides it first, a second Back leaves). A tap on a knob
  turns the knob, never reveals the chrome; the person who wants the
  chrome taps the dark around the set.
- **System bars.** Hidden with the chrome: iOS status bar and home
  indicator, Android immersive with transient bars, the web's Fullscreen
  API where it exists (desktop browsers, Android Chrome, iPad Safari). On
  iPhone Safari there is no element full screen, so the page fills the
  viewport and says nothing about it.
- **Wake.** The screen stays on while radio mode is showing and audio is
  playing (Wake Lock, `isIdleTimerDisabled`, `keepScreenOn`), and is let go
  on pause, when the sleep timer ends, when Now Playing closes, and on the
  web whenever the page hides. A bedtime listener who sets the sleep timer
  gets the screen back to its own lock when the timer fires.
- **Getting out.** Three ways, all standard: Close (leaves Now Playing; the
  preference stays, so the radio is there next time), the Radio menu's
  **Off** (Now Playing returns to the picture), and the platform's own
  gesture (swipe down on iOS, Back on Android and TVs, Esc on the web and
  in Mac full screen).
- **Mac.** The Radio window gains the system's full screen (⌃⌘F, the green
  button), where the same fade rules apply and the pointer hides until it
  moves. In a window, the Mac's radio is already an object on the desk,
  without chrome; nothing fades there.

### 1.3 Apple's 2012 Podcasts reel-to-reel, and why this is different

The R5 research (§4) found the failure: a skeuomorphic player **forced on
everyone that replaced the standard control** (the tape scrubber and "fat"
buttons, removed in Podcasts 1.2, March 2013). Radio mode is the opposite on
each count: it is off by default and chosen by name; the standard controls
are hidden, not replaced, and one tap anywhere off the set brings every one
of them back; assistive technology never loses them; and the lock screen,
Control Center, the notification and the car keep the standard player.

### 1.4 Learning orientation, run on the full-screen change

- **Does it make the person more passive?** It removes buttons, which looks
  passive. But what it takes away is the phone's reading surface (title,
  scrubber, chips) while the program plays; what it leaves is listening and
  a set worked by hand. The owner's words are the point: "as if you were
  gathered around the radio". That is attention moving from a screen of
  options to the program, which is more engaged listening, not less.
- **Understanding.** The set still shows its year by its form; the dial
  still reads the program's minutes or the stations by name. Nothing about
  the program is hidden that a tap does not return.
- **Participation.** Several people around one phone or TV can each reach
  the knobs; there is no hidden overflow to find.
- **Agency.** Off by default, three exits, and the chrome a tap away.
- **Clarity over cleverness.** One rule on every platform (idle, fade,
  return) built from each platform's own full-screen API; no gestures to
  learn beyond a tap.
- **The case against.** A screen kept awake at bedtime costs battery and
  light; answered by releasing the wake on pause and when the sleep timer
  ends. A person who does not know the chrome is a tap away could feel
  stuck; answered by showing the chrome on entry for the idle period, so
  the first thing they see is the controls fading, and by the platform's
  own exit gestures working throughout.

---

## 2. Dial lettering, printed into the dial

### 2.1 How period dials carried words and numbers

Sources are collectors' and restorers' accounts; marked where a claim is
general knowledge rather than a citation.

- **Reverse-printed glass.** Slide-rule and many round dials of the late
  1930s and 1940s had their scale painted on the back of the glass, read
  through it; restorers scan "with the paint side face down" (radiomuseum.org
  forum, *Dial scales homemade with inkjet printer*). Philco's 39-36 glass
  scale is its plastic scale "reverse printed on glass"; on that model the
  lettering is embossed into the back and pigment-filled (radiomuseum.org,
  *Philco 39-36 dial glass restoration*).
- **Lit from behind.** The pilot lamp lights the scale through a translucent
  ground: a restorer found a reproduction too clear with the lamp behind it
  and sprayed ivory paint over its center (Philco Phorum thread 10659). A
  1938 Crosley's markings are painted on a glass dome over a gold metal
  plate, a three-dimensional look (geojohn.org, Crosley 817).
- **Aging.** White lettering flakes off dial glass; a brown ground flakes
  off a Philco dial (Philco Phorum thread 12854; radiomuseum.org, Philips
  Iberica 104a). Celluloid yellows (general collector knowledge, seen in
  every reference photograph in §4).
- **Engraved panels, 1920s.** Battery sets' dials were engraved and
  paint-filled numbers 0 to 100, a logbook scale (R5 §1.2; the engraving
  method is general knowledge, not confirmed by a source this round).
- **Type.** Condensed gothics (Alternate Gothic, Franklin Gothic, later
  Raleigh Gothic Condensed, 1934) were the period's working faces in radio
  print (Fonts In Use: a 1937 Mutual Broadcasting advertisement); geometric
  sans (Futura, Kabel) spread through the later 1930s. No source tied a
  face to dials specifically; the reference photographs show small,
  widely spaced capitals and numerals, numerals upright on a round dial's
  arc and station words following the arc.

### 2.2 Decision

**The scale is part of the dial's art, printed in the dial's own face,
under the glass, and lit with it.**

- **What it prints.** On the Episode band, numerals only: the item's
  minutes (`0 5 10 15 20 25`), like a dial's `55 60 70 ... 160`, no unit.
  On the Stations band, short capitals: a station's **dial name**, composed
  by rule from its name (the first word of a genre station, `WESTERN`;
  Tonight's slot is `TONIGHT`, the year dropped because it is in the
  accessibility label and the event line). No other word is ever drawn on a
  radio.
- **Type.** **League Gothic** (SIL OFL 1.1; The League of Moveable Type's
  revival of Morris Fuller Benton's Alternate Gothic No. 1, ATF 1903) for
  every dial; **Jost** (OFL; a 1920s geometric sans in the spirit of Futura)
  for the clock face's numerals and the 1950s sets. Both shipped as files
  under their licenses (web `fonts/`, the Apple bundle, Android `res/font`),
  within the B33 small-download rule (about 30 KB each, subset to capitals,
  numerals and a few marks). Limelight and Poiret One are period but break
  up at dial sizes.
- **Setting.** Wide tracking (0.12 em on capitals, 0.06 em on numerals);
  a size fixed in the radio's own units per scale (`size`), so the
  lettering scales with the set, never with Dynamic Type; on an arc,
  numerals stand upright and centered on their tick, words follow the
  arc's curve (each glyph rotated to the tangent); on a line, all upright.
- **Ink.** The scale's `ink` material, from period practice: dark brown
  ink on a cream celluloid ground (cathedral, tombstone, tabletop),
  cream-white on dark glass (console's slide rule, the transistor's
  black ring), cream fill engraved in black phenolic (battery set), black
  on the clock radio's gold ground.
- **Under the glass.** Drawing order on every platform: the rendered dial
  ground (lit or unlit), then the printed scale, then the needle, then the
  rendered glass layer (its reflections and dust), then the escutcheon. The
  ink is multiplied into the ground, so the ground's grain, stains and
  yellowing show through the letters; a printed letter has slight softness
  (0.4 unit blur) and a few dropouts from a seeded flake mask, so it reads as
  aged print, not crisp UI type.
- **Lit.** When the lamp is on, the scale is lit from behind: the ground's
  lit sprite replaces its unlit one, and dark ink stays dark (it blocks the
  light) while light ink on a dark ground glows faintly amber.
- **Contrast.** RADIOS-DESIGN's 4.5:1 rule holds, measured ink against the
  lit and unlit ground; Increase Contrast drops the flake mask and the
  softness and uses full-contrast ink.
- **Never on the art.** The scale is never baked into a sprite (it changes
  with the item), and nothing else is printed: not the title, the time, a
  caption, a maker or a frequency.

---

## 3. The crowded controls

### 3.1 What is crowded today

The iOS options row holds Speed (`1x`), Sleep (moon and the word "Sleep"),
Radio, Level volume, Listen Together and AirPlay: six controls, two with
words, in about 343 pt. WEB-DESIGN's rule ("on a phone the options row is
speed beside the sleep timer, every other verb on its own row") avoids the
squeeze by stacking, which costs height. Android's row carries speed, the
transcript and sleep as menus, plus the rest.

Apple Podcasts' Now Playing has four items in its bottom row (speed as its
value, AirPlay, sleep as a moon, More). That is the reference: fewer,
equal, labeled by icon and value.

### 3.2 Decision

- **Radio leaves the options row.** It changes the whole screen, so it is
  a toolbar item beside the transcript and Share (iOS, Android, the web's
  header; the Mac's Controls menu and transport-bar button as today; tvOS
  stays in the options because a TV has no toolbar).
- **The options row is at most five equal slots**, each the full width
  divided by five and at least 44 pt / 48 dp tall: **Speed** (shows its
  value, `1×`), **Sleep** (a moon; shows the minutes left, `12`, only while
  running), **Level volume**, **Listen Together**, **AirPlay / Cast**. No
  words beyond the two values; each keeps its label for assistive
  technology. Five slots at 320 px are 57 px each.
- **Where a platform has a sixth verb in the row** (Android's transcript),
  it moves to the toolbar with Share.
- **In radio mode** the same row is the bottom panel's last line, so
  nothing new is designed for it.

### 3.3 The radio's own knobs at full screen

Computed from `design-radios.json` (smallest drawn knob radius and smallest
hit radius, in points, the set fitted to the safe area less 16 pt):

| Radio | 375 x 667 | iPhone 12, 390 x 844 | Duo inner, about 460 x 700 | Phone landscape, 844 x 390 | TV, 1920 x 1080 |
|---|---|---|---|---|---|
| Battery set | drawn 18, hit 18 | 19, 19 | 22, 22 | 19, 19 | 52, 52 |
| Cathedral | 16, 22 | 16, 23 | 20, 27 | 14, 19 | 38, 53 |
| Tombstone | 14, 21 | 14, 21 | 17, 26 | 11, 17 | 31, 47 |
| Console (push buttons, half height) | 13, 13 | 13, 13 | 16, 16 | 13, 13 | 35, 35 |
| Tabletop | 14, 21 | 15, 22 | 18, 27 | 20, 29 | 54, 80 |
| Clock radio | 14, 21 | 14, 22 | 17, 27 | 18, 27 | 49, 76 |
| Transistor | 19, 22 | 20, 23 | 24, 27 | 23, 27 | 64, 74 |

Every hit radius is floored at 22 pt (a 44 target) after scaling, as
RADIOS-DESIGN §2.5 already says; the table shows where the floor does the
work (the console's buttons and the tombstone on phones). Full screen does
not make portrait phones' knobs bigger (width binds there, as it did in the
picture window); it makes landscape usable, which the 240 pt floor used to
refuse, and it gives the Duo and tablets a set a third larger. The console's
push buttons get 44 x 42 pt hit boxes on a 390 pt phone, at the floor; the
8 pt portrait gutter takes them to 44 x 44.

---

## 4. Photoreal, well-worn art

### 4.1 The options

| | (a) Photographs of surviving radios | (b) Path-traced renders of original period forms | (c) Our vector spec, pushed further | (d) Image generation |
|---|---|---|---|---|
| Realism | Highest for the one model shot | Photographic when modeled and lit well; wear is ours to author | Owner's verdict: "a vector drawing" | Plausible at a glance, wrong on inspection (knobs, symmetry) |
| Coverage of the seven | Cathedral 1, tombstone 1 clean, Bakelite 2-3 in vitrines, **clock radio 0, console 0, transistor 0 clean, horn set 0** (CC0/PD, Wikimedia Commons; Smithsonian records carry CC0 metadata but no confirmed CC0 images; Met radios not public domain) | All seven, in one light, one lens, one angle | All seven | All seven |
| Rights | CC0 covers the photograph, not the radio's marks: nearly every photo shows a maker's name or crest ("PHILCO", "AIR KING", a Zenith crest) to retouch out, and each is one famous model's trade dress (Decision 093's reason for archetypes) | Ours entirely: original forms, CC0 scans (Poly Haven, CC0 1.0) for wood, cloth and light | Ours | Unclear provenance; the owner's rule against AI-made product content |
| Live layers (knobs, needle, lamp, glass) | Knobs photographed at one angle with their shadows baked into the cabinet; needles painted on the dial; glass reflections baked; every lift leaves a hole to inpaint | Rendered as separate passes by construction: the cabinet without knobs, each knob alone, the dial lit and unlit, the glass alone, the shadow alone | Yes | No |
| Consistency across seven | Low: different photographers, lenses, color casts, backgrounds (a mural, a plain wall, a vitrine) | Total | Total | Low |
| Size | 100-500 KB per radio per size | Same as photographs (layered WebP/HEIC) | 20 KB + tiles | Same as photographs |
| Effort | Rights and retouching per photo, then still four forms missing | A modeling script per radio; wear authored in shaders; CI renders | Already spent | Low, but disqualified |

Reference photographs fetched (CC0, Wikimedia Commons; sidecars with the
record and license in `build/qa/radios-r7a/reference/`): a Philco tombstone
(Wilfredor, São Paulo, 2015) and a Philco cathedral (Daderot, Bayernhof
Museum). Both show the maker's name on the cabinet; the cathedral stands in
front of a mural.

### 4.2 Decision: path-traced renders, built once, published as layered sprites

- **Built by script.** One Blender (4.2 LTS) `bpy` script per radio in
  `tools/radio_render/`, modeling an original period form from the forms R5
  catalogs: our proportions, our fretwork, no maker, badge, model or
  lettering. Geometry is parametric (profiles, bevels, booleans), so a
  change is a code review.
- **Materials.** CC0 photoscans from Poly Haven (walnut and figured veneers,
  linen for grille cloth, a studio HDRI), named with their asset ids in
  `tools/radio_render/materials.json` and credited in `credits/`; Bakelite,
  brass, celluloid and glass as Principled BSDF with measured-looking
  values. Never a texture from a photograph of a radio.
- **Wear, authored.** In the shaders, from fixed seeds, so every run is the
  same: lacquer rubbed through to lighter wood on convex edges (an
  inside-AO edge mask broken by noise), grime in recesses (AO), lacquer
  crazing (Voronoi distance to edge), finger smudges in the coat's
  roughness, sun fade at the top, tarnish in brass recesses, rubbed shine
  on knob edges, dust on the glass. Restrained, as RADIOS-DESIGN §1.2
  already says: no cracks, no broken parts. A later pass may add
  hand-painted wear masks per radio (a PNG per cabinet, in the repo).
- **Rendered off the Mac.** `.github/workflows/radio-render.yml`
  (`workflow_dispatch`; Ubuntu runner, Blender LTS from the release mirror,
  Cycles on CPU with OpenImageDenoise). The Mac never runs Blender.
- **Camera and light, one for all seven.** Straight on, a long lens (135
  mm at 3.4 m), so a knob sprite rotated in 2D stays true; a museum
  softbox from the upper left, a cool fill, a top light, the HDRI for
  reflections. A straight-on camera is what lets every live part be a flat
  layer.
- **Layers per radio.** `body` (the cabinet with every live part removed,
  its contact shadow in alpha), one sprite per knob, wheel, toggle and push
  button (up and down), the dial ground `unlit` and `lit`, `glass` (premultiplied,
  drawn over the scale and needle), `glow` (the lamp's light on the cabinet,
  drawn additively at the lamp's level), the eye's sectors, the clock's
  hands. Each at three widths (720, 1440, 2160 px) as WebP (web, Android)
  and HEIC or PNG (Apple), plus a `layout.json` giving each layer's
  placement in the radio's existing `viewBox` units, so `radioSpec`, the
  controls, the goldens and the hit areas do not change.
- **Published once.** The CI job publishes the layer set as a release
  asset (`radios-art-vN`, the Kokoro and cache releases' pattern), with a
  manifest of sizes and hashes; the web fetches it on first use and the
  service worker caches it; the apps bundle the sizes their screens need
  (Apple: 1440 for phones, 2160 for iPad, Mac and TV; Android: 1440 and
  2160) or fetch the larger on first use if the bundle would break B33's
  budget. No client re-renders or derives art.
- **What stays from the vector spec.** `design-radios.json` keeps
  `numbers`, `pairing`, `set`, `controls` (positions, hit areas, detents,
  verbs) and the `scale` geometry; its material and layer lists become the
  render script's input or are retired (R7b decides which, by what the
  script reads). The goldens are untouched.

### 4.3 The spike

See §5.

---

## 5. Spike: one cathedral cabinet, rendered in CI

`tools/radio_render/render_cabinet.py` (Blender 4.2.9 LTS, `bpy`) builds an
original cathedral: an arched cabinet with rounded edges on a plinth, a
raised grille panel with six lancet slots cut by booleans over linen grille
cloth, a bead molding along the arch, two inlay stripes, an arched brass
escutcheon over a celluloid dial ground and glass, and three fluted
Bakelite knobs with pointer notches. Materials: Poly Haven
`black_walnut_veneer_01` and `american_walnut_veneer` (2k diffuse, normal,
roughness) under an amber lacquer coat; `rough_linen` desaturated and tinted
gold; `studio_small_09` for reflections. Wear: inside-AO edge mask broken by
noise (lacquer rubbed through to lighter wood), AO grime, Voronoi crazing,
smudged coat roughness, sun fade at the top, tarnished brass, dust on the
glass. `.github/workflows/radio-render.yml` installs Blender from a release
mirror on `ubuntu-24.04`, fetches the scans, renders with Cycles on CPU (96
samples, OpenImageDenoise) and uploads `museum.png` (880 x 1000),
`sprite_body.png` (transparent, knobs out, contact shadow kept) and
`sprite_knob.png` (one knob alone). The whole job takes about 10 minutes
of runner time; nothing ran on the Mac.

Four runs (2026-11-29, Mountain time 06:35 to 07:05): a script error (a
noise node's `W` input exists only in 4D), an overexposed frame (area
lights about five times too strong), a correctly exposed frame, and one
with amber lacquer, stronger wear, finer cloth, knob pointers and inlay.
Frames: `build/qa/radios-r7a/render2/` and `render3/` (gitignored), beside
the CC0 references in `build/qa/radios-r7a/reference/`.

**Honest judgment.** The layer cut works: the body sprite has no knobs and
keeps its contact shadow in alpha, and the knob sprite stands alone, so the
pipeline produces live parts by construction. The light is right (soft key,
real contact shadow, specular on the lacquer and the brass, cloth seen
through the slots in shadow). **But it does not yet read as a photograph of
a real, well-worn radio.** Beside the Philco cathedral and tombstone
records it reads as a clean product render: the veneer is straight-grained
and even where the real sets show figured, book-matched walnut with deep
amber-red lacquer; the wear is authored but too faint to see at this size
(no rubbed patches around the knobs, no edge chips, no stains); the grille
is an applied flat plate where real fronts are cut and carved with
pilasters and moldings; the knobs are plain discs without knurled skirts;
the proportions are a little toy-like. None of this is a limit of the
method; it is modeling and art direction that a light spike did not do.

**What closes the gap (R7b's brief):** model the front as real cabinetry
(the grille cut into the front, carved pilasters, a shaped base molding,
screws and escutcheon fixings); use figured and book-matched veneer scans
with the lacquer's color measured from the reference photographs; paint
per-radio wear masks (hand-placed rubs around the knobs and the top edge, a
few chips, water rings) at 4k and drive the shaders with them; knurled
knob skirts and domed caps; a slightly lower-key light and a touch of lens
falloff; then a side-by-side frame with the reference that a stranger
would take for two photographs. If two more iterations do not get there,
the fallback is the same pipeline with a hand-modeled cabinet (a modeler's
`.blend` checked in) instead of a scripted one.

---

## Sources

- MDN, Fullscreen API: https://developer.mozilla.org/en-US/docs/Web/API/Fullscreen_API
- MDN, Screen Wake Lock API: https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API
- caniuse, Screen Wake Lock: https://caniuse.com/wake-lock
- WebKit bug 240312 (element full screen on iPhone): https://bugs.webkit.org/show_bug.cgi?id=240312
- WebKit bug 212934: https://bugs.webkit.org/show_bug.cgi?id=212934
- WebKit bug 254545 (Wake Lock in Home Screen apps): https://bugs.webkit.org/show_bug.cgi?id=254545
- Apple Developer Forums 133248: https://developer.apple.com/forums/thread/133248
- Safari 18.4 release notes: https://developer.apple.com/documentation/safari-release-notes/safari-18_4-release-notes
- SwiftUI `statusBarHidden(_:)`: https://developer.apple.com/documentation/swiftui/view/statusbarhidden(_:)
- SwiftUI `persistentSystemOverlays(_:)`: https://developer.apple.com/documentation/swiftui/view/persistentsystemoverlays(_:)
- HIG, Playing video: https://developer.apple.com/design/human-interface-guidelines/playing-video
- HIG, Going full screen: https://developer.apple.com/design/human-interface-guidelines/going-full-screen
- AppleVis, VoiceOver and player controls: https://applevis.com/bugs/ios/when-using-voiceover-it-not-possible-dismiss-player-controls-tv-app
- AVKit, `customOverlayViewController`: https://developer.apple.com/documentation/avkit/avplayerviewcontroller/customoverlayviewcontroller
- Apple TV User Guide, screen saver: https://support.apple.com/guide/tv/adjust-screen-saver-settings-atvbfa999b99/tvos
- Apple forums on tvOS `isIdleTimerDisabled`: https://developer.apple.com/forums/thread/18720, https://developer.apple.com/forums/thread/93742, https://developer.apple.com/forums/thread/684097
- Android, immersive mode: https://developer.android.com/develop/ui/views/layout/immersive
- Media3 `PlayerControlView`: https://developer.android.com/reference/androidx/media3/ui/PlayerControlView
- Android `AccessibilityManager.getRecommendedTimeoutMillis`: https://developer.android.com/reference/android/view/accessibility/AccessibilityManager
- Android TV playback controls: https://developer.android.com/training/tv/playback/controls
- WCAG 2.2, Understanding SC 2.2.1: https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html
- App Store Connect, reduced motion criteria: https://developer.apple.com/help/app-store-connect/manage-app-accessibility/reduced-motion-evaluation-criteria
- MacRumors on Podcasts 1.2 (2013): https://www.macrumors.com/2013/03/21/apple-updates-podcasts-ios-app-with-custom-stations-playlists-and-icloud-syncing/
- radiomuseum.org forum, inkjet dial scales: https://radiomuseum.org/forum/dial_scales_homemade_with_inkjet_printer.html
- radiomuseum.org forum, Philco 39-36 dial glass: https://radiomuseum.org/forum/philco_39_36xx_39_36_dial_glass_restoration.html
- Philco Phorum, backlit dial: https://philcoradio.com/phorum/printthread.php?tid=10659
- Philco Phorum, flaking lettering: https://philcoradio.com/phorum/printthread.php?tid=12854
- geojohn.org, Crosley 817: https://geojohn.org/Radios/MyRadios/Crosley/Crosley.html
- Fonts In Use, Raleigh Gothic: https://www.fontsinuse.com/typefaces/5978/raleigh-gothic
- Fonts In Use, 1937 Mutual advertisement: https://www.fontsinuse.com/uses/54008/big-results-from-small-budgets-advertisement
- League Gothic: https://www.theleagueofmoveabletype.com/league-gothic and https://github.com/theleagueof/league-gothic
- Jost: https://github.com/indestructible-type/Jost
- Poly Haven license (CC0): https://polyhaven.com/license; assets `black_walnut_veneer_01`, `american_walnut_veneer`, `rough_linen`, `studio_small_09` via https://api.polyhaven.com
- Wikimedia Commons, Philco tombstone (Wilfredor, CC0): https://commons.wikimedia.org/wiki/File:Philco_tombstone_radio_with_a_wooden_cabinet.jpg
- Wikimedia Commons, Philco cathedral at the Bayernhof Museum (Daderot, CC0): https://commons.wikimedia.org/wiki/File:Philco_radio_-_Bayernhof_Museum_-_DSC06230.JPG
- Blender 4.2 LTS release mirror: https://mirrors.ocf.berkeley.edu/blender/release/Blender4.2/

### Gaps

- Dial-making methods by era are from restorers' forum posts, not a period
  source; engraved 1920s panels and celluloid scales are general knowledge
  here. Period service manuals on worldradiohistory.com are the next read.
- Smithsonian NMAH records for a clock radio, a console and the Regency
  TR-1 carry CC0 metadata; their images were not confirmed (the API's demo
  key hit its limit). They would be references, not art, under §4.2.
- AVPlayerViewController's hide delay and its VoiceOver behavior are not
  documented by Apple.
