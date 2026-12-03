# Ear Drama period radios: Feature Design (BINDING)

**Binding.** Quote this document before changing any period-radio path on
any platform. Decision 093 is the rule; this document is how it is built.
Where a platform DESIGN doc and this doc disagree about the radios, this
doc wins on what the radios do; the platform doc wins on how the rest of
Now Playing looks. Each platform doc's player section carries a pointer
here (WEB-DESIGN §5.11, iOS-DESIGN §5.10, macOS-DESIGN §5.9, tvOS-DESIGN
§5.6, ANDROID-DESIGN §5.5).

I want a person who turns the radio on to hear an episode on a set like
the ones in homes the year it aired, filling the screen as a real, well-worn
object, and to work it with its own knobs, while every standard control is
one tap away and never lost to assistive technology.

**Amended 2026-11-29 (R7a, Decision 094).** The owner, about a frame of the
clock radio on the open Duo: *"1. The modern buttons and features should
fade away when you have turned on the Radio mode. The goal of the mode is
that it is just you putting the radio up and watching/listening to it as if
you were gathered around the radio to listen like in the 19030s. It should
be full screen for whatever screen you are using. 2. Text on top of an old
radio doesn't make sense if it isn't integrated into the design. 3. The
controls are extremely crowded on this view. It needs to be redesigned to
better ensure everything fits and is easy to use. 4. The radios themselves
still really look like a vector drawing of those radios rather than a real
representation. I'd like these to look like perfect replicas,
onto-realistic and well-worn works of art."* The research is
`docs/research/design/R7-radios-fullscreen-photoreal.md` (cited as R7 §n).
It replaced §4.2 (placement) with radio mode, set the dial's lettering into
the dial (§2.6), moved the Radio control out of the options row (§8.1), and
replaced the vector art with path-traced layered renders (§2.9). Where this
document's older sections and those disagree, §2.6, §2.9, §4.2 and §8.1
win.

**Anchor.** The owner, 2026-11-28: *"I'd like to upgrade the now playing
screen to allow for an optional view that gives you a set fully
anachronistic and realistic looking old radios that function with
skeuomorphic features. You will need to fully research period era radio
designs and the ability to build those designs into the now playing view,
but only if you enable them."* The research is
`docs/research/design/R5-period-radios.md` (R1, merged 2026-11-28); its
section numbers are cited as R5 §n. The main session took the research's
recommendations on 2026-11-28; each is marked **(taken; the owner may
revise)** where it appears.

---

## §0. Learning orientation (`learning-orientation-design`)

- **Should it exist?** Only with the date pairing. A radio matched to the
  air year shows something a picture cannot: how people of that year
  listened (a lit window on a 1933 cathedral, a magic eye on a 1936
  tombstone, push buttons on a 1939 console, a clock radio on a 1953
  nightstand). Without the pairing it is decoration, so the pairing is the
  default when the view is on.
- **Who does it touch?** Listeners; the museums and collectors whose
  records the research read (we copy none of their images); the holders of
  live trademarks on old radio names (we draw no maker, badge, model or
  logo, R5 §2.1).
- **What will people learn, and stop learning?** They learn era, the
  forms of the sets, what a tuning eye measured, that stations were push
  buttons. Nothing in the standard view is removed, so nothing is lost.
  The risk is false history, guarded by §3 and the honesty list in §4.1.
- **The four questions.** Understanding: the set is matched to the year,
  and every control is a real one. Participation: the person can pin a
  set and tune between stations by hand. Agency: every knob is an extra
  way in, never the only one. Clarity over cleverness: one data file, one
  pure function per stack, native drawing of the live parts over art
  rendered once in CI and published (§2.9, since R7a); no photographs of
  real radios, no 3D engine in any client, no
  shaders that a platform cannot run with a fallback.
- **The case against, and the answer.** A beautiful distraction on the
  screen most used at bedtime, and a large drawn surface on five
  platforms. Off by default; no animation at rest; one data file and one
  spec function shared by all; four radios first.

---

## §1. What the radios are

When **Radio** is on, Now Playing becomes **radio mode** (§4.2, since
R7a): the radio fills the screen on a dark surround, and the title, the
event line, the transport and the options fade away after a few seconds,
returning on a tap off the set, a pointer move, a key or a remote press.
The radio is a second face for verbs the player already has; it adds
none. *Replaced* (R7a): "Now Playing's picture window shows a period radio
instead of the episode's picture. The title, the event line, the
transport, the options row and everything below stay exactly where they
are."

| Mode | Binding name | What the person gets |
|---|---|---|
| Off (the default) | **Off** | Now Playing as it is today |
| On, matched | **Match the air date** | The set paired with the item's air year (§3) |
| On, pinned | the radio's name (**Battery set**, **Cathedral**, **Tombstone**, **Console**, **Tabletop**, **Clock radio**, **Transistor**, in that order since R6a) | That one set for everything |

These names are the only words the feature puts on screen outside the
dial's own printed scale (§2.6), and they appear only in menus. They are forms of radio, not products.
No caption names the year or the set under the radio (only essential
words on screen); the accessibility label of the drawing does: "Cathedral
radio, a set like those of 1933" (matched) or "Cathedral radio" (pinned
or undated).

### §1.1 The set

**(taken; the owner may revise)** The first release drew four radios;
R6a (2026-11-29, web first) drew the other three, so the set is seven (R5
§2.2). `set`, and so the menu, runs in the order of the years shown, oldest
first.

| Id | Name | Form and years shown | Body | Dial | Controls drawn (§5) | Release |
|---|---|---|---|---|---|---|
| `cathedral` | Cathedral | Arched top, 1931 to 1935 | Walnut veneer, figured center panel, darker banding; gothic-arch fretwork over patterned cloth | Small lit window dial in a metal escutcheon | power/volume, tuning, tone | R3 (the first, end to end) |
| `tombstone` | Tombstone | Tall stepped top, 1935 to 1938 | Two-tone veneer, vertical grille bars | Round dial under domed glass, long needle; magic eye above | power/volume, tuning, tone, band switch, eye | R3 |
| `console` | Console | Floor cabinet, upper front, 1938 to 1948 | Book-matched walnut, Deco carving, cloth grille below | Wide slide-rule dial; magic eye | six push buttons, power/volume, tuning, tone, band switch, eye | R3 |
| `clock` | Clock radio | Postwar plastic, 1950 to 1959 | Ivory thermoplastic with gold-tone trim (one colorway; turquoise, pink and charcoal are an R6 question for the owner) | Half-round tuning dial beside a clock face | power/volume, tuning, sleep knob, clock | R3 |
| `boxset` | Battery set | Box set with horn, 1923 to 1927 | Mahogany-stained box, black phenolic panel, nickel screws and jacks, a gooseneck horn standing on the lid | Three engraved dials (graduations only, no numerals); the middle one tunes, its pointer reading minutes engraved on the panel above it | power (toggle), tuning; two dials and a rheostat as trim | R6a (web) |
| `tabletop` | Tabletop | Streamline molded plastic, 1938 to 1948 | Brown Bakelite (drawn), with cast-resin butterscotch knobs; ivory and a cast-resin body are an owner question | Round dial at the rounded end; louvered grille and three speed lines | power/volume, tuning | R6a (web) |
| `transistor` | Transistor | Portable, 1955 to 1962 | Red molded case, perforated gold-tone grille in a chrome surround, leather strap, earphone jack | A gold thumbwheel inside a fixed black ring printed with the minutes | tuning thumbwheel, volume thumbwheel with power | R6a (web) |

**The three of R6a, control by control (§4.3 applies).** *Battery set:* the
toggle is **power** alone (play/pause; a battery set had no volume knob, its
rheostats set the tubes' filaments), announced "Power", On or Off. The middle
dial is **tuning**: its pointer sweeps the minutes engraved on the panel. The
left and right dials and the rheostat knob are **trim**, drawn as `part`
layers (§2.4): no hit area, not focusable, not announced; a second and third
tuning stage would be controls that do nothing (honesty item 5). *Tabletop:*
**power/volume** knob and **tuning** knob, both cast-resin. *Transistor:*
the large thumbwheel is **tuning** (its pointer reads the fixed ring), the
small one **power/volume** (its first click off, as on the real sets). The
battery set and the transistor draw **no dial lamp**, as none had one (R5
§2.2): `radioSpec` still returns `lamp`, and the drawing shows power by the
toggle's bat and the volume wheel's turn instead.

The console is drawn as its upper cabinet, seen standing in front of it:
its dial, buttons and knobs sit at the top of a real console, and drawing
the whole floor cabinet would make every control too small. The drawing is
composed to that frame, never cropped from a larger one: it ends on the
cabinet's waist molding, with the grille whole above it.

**Drawn whole (binding, 2026-11-28).** Every radio is drawn whole at every
width: no layer of its art reaches past its `viewBox` (shadows count with
their offset), and its solid art touches no edge of the window, since an edge
it touches is an edge it was cut at. `tools/test_radios_data.mjs` checks the
geometry and `tools/web_fit_nowplaying.py --radios` the painted art and that
the window ends above the title (§9.2). Both were seen to fail on the R3
console, whose grille ran off the bottom of its window.

### §1.2 "Realistic"

**(taken; the owner may revise)** Each radio is drawn as it survives
today, gently aged, not showroom-new: light plastics carry a slight amber
(`aging`, §2.3), veneer is worn at its edges and around the knobs, dial
faces are faintly yellowed, nickel is dulled, and lacquer shows fine
crazing (the `crazing` tile, §2.7) and lighter, rubbed edges (`wear`). Restrained, never grungy: no
cracks across a face, no dirt, no broken parts. A cast-resin colorway
(R6's tabletop) is drawn butterscotch-shifted, as such resin looks today
(R5 §1.3).

**Amended 2026-11-29 (R7a): photographic, and well worn.** The owner asked
for "perfect replicas, onto-realistic and well-worn works of art". Each
radio is a path-traced render of an original period form (§2.9) that must
pass for a photograph of a surviving set beside a museum record: real
veneer, cloth and metal scans, the lacquer rubbed through on the edges and
around the knobs, grime in recesses, crazing, finger smudges, sun fade,
tarnished brass, yellowed celluloid, dust on the glass. "Well worn" moves
the dial further than "gently aged": wear that shows use is wanted; damage
(cracks across a face, missing parts, burns) is still not.

---

## §2. The art spec format

**Since R7a (2026-11-29)** the cabinet, its parts and its light are
rendered, not drawn (§2.9). This file keeps what every client computes
from: `numbers`, `pairing`, `set`, each radio's `viewBox`, `controls`
(positions, hit areas, detents, verbs), the `scale` geometry and its `ink`
and `face`. Its materials, layers, parts and textures (§2.3, §2.4, §2.7)
remain the drawing until a radio's rendered layer set ships on a platform,
then become the render script's input or are retired (R7b decides which).

One data file, **`design-radios.json`** at the repository root beside
`design-tokens.json`. It is too large for the tokens generator to carry
(about 15 KB per radio), so it is shipped as-is on every platform, the way
`catalog/plays/castable-scripts.json` is: the web fetches it, `project.yml`
bundles it as a resource, Android's Gradle copies it into generated assets.
`tools/test_radios_data.mjs` validates it (§9.2). No client edits or
derives it; a change is a change to this file and, where the spec function
reads it, to the goldens (§9).

### §2.1 Top level

```json
{
  "v": 1,
  "$about": "Period radios (Decision 093, docs/RADIOS-DESIGN.md).",
  "set": ["boxset", "cathedral", "tombstone", "console", "tabletop", "clock", "transistor"],
  "pairing": { "rows": [ { "to": 1927, "radio": "boxset" } ], "fallback": "tabletop" },
  "numbers": { },
  "textures": { },
  "materials": { },
  "parts": { },
  "radios": { "cathedral": { } }
}
```

- `v` is the format version. A client that reads a higher `v` than it
  knows draws no radio and keeps the picture (the option is offered as
  usual; the window simply shows the picture). Never a guess.
- `set` is the radios drawn in this build, in menu order. A radio named
  anywhere else but not in `set` is a validation failure.
- `pairing` is §3's table.
- `numbers` holds every threshold `radioSpec` uses (§6), so the three
  stacks read one set of numbers and a golden pins them.

### §2.2 Coordinates and paths

- Each radio has its own `viewBox` `[w, h]` in units (the cathedral
  `[1000, 1240]`; widths are 1000, heights vary by form). The window takes
  the radio's shape, never the reverse (`artwork-presentation-design`):
  the slot keeps Now Playing's height bound and narrows to the radio's
  aspect.
- Angles are degrees, 0 at twelve o'clock, **clockwise positive** (a knob's
  natural sense; this differs from the label's convention on purpose and
  is stated in the file's `$about`).
- Paths use a **restricted SVG path grammar**: absolute `M`, `L`, `C`,
  `Q`, `Z` only. No `A` (elliptical arcs map differently onto SwiftUI and
  Compose path APIs, and a small parser per stack is the point); circles
  and ellipses are their own layer kinds. `tools/test_radios_data.mjs`
  rejects any other command.

### §2.3 Materials

A material is how a surface is painted. Its colors are the radios' own,
content colors of a drawn object, not UI chrome: they live in this file,
never in `design-tokens.json`'s brand or semantic groups (Decision 012),
and no radio color is ever used for a button, a link or a page surface.

```json
"walnut": {
  "base": "#5b3a22",
  "gradient": { "kind": "linear", "angleDeg": 180, "stops": [[0, "#6c4629"], [1, "#3d2615"]] },
  "texture": { "tile": "wood-grain", "opacity": 0.38, "scale": 1.0, "blend": "multiply" },
  "sheen":   { "kind": "band", "angleDeg": 150, "at": 0.28, "width": 0.14, "opacity": 0.16 },
  "aging":   { "tint": "#c79a4a", "amount": 0.0 }
}
```

- `gradient.kind`: `linear` or `radial` (`radial` adds `center` and `r` in
  0-1 of the layer's box). Stops are `[offset, color]`.
- `texture` is one texture or a list, laid in order over the gradient. Two
  tiles of different periods (straight grain under figure, crazing over both)
  hide each other's repeat. `texture.blend`: `normal`, `multiply` or
  `screen` only (all three exist as SVG blend, SwiftUI `.blendMode`, Compose
  `BlendMode`).
- `sheen` is one sheen or a list, each drawn in white at `opacity`, static
  (no tilt, §11): a soft specular band (`band`: `angleDeg`, `at`, `width`
  in 0-1 of the layer's box), a spot (`spot`: `center`, `r`), or a
  **crescent** (`crescent`: the layer's shape less a copy of itself moved by
  `offset` [dx, dy] in fractions of the layer's box, softened by `soft` units
  of blur, faded by a white-to-clear linear gradient at `angleDeg` that clears
  at `at`). The crescent is the curved reflection a lacquered arch, a domed
  glass or a polished knob rim throws; on Apple it is the shape masked by the
  moved copy with `.blendMode(.destinationOut)`, on Android a
  `Path.op(DIFFERENCE)`. Added in R3b, 2026-11-28, for realism.
- `aging.amount` 0-1 mixes `tint` over the base and stops: 0.08 to 0.15
  on light plastics, 0 on wood (wood ages by `wear`, §2.4).
- Required materials in the first release: `walnut`, `walnut-figured`,
  `walnut-dark`, `veneer-light`, `cloth-weave`, `escutcheon-brass`,
  `dial-face` (yellowed celluloid), `dial-ink`, `glass`, `knob-bakelite`,
  `button-ivory`, `plastic-ivory`, `gold-trim`, `chrome`, `eye-green`,
  `lamp-warm` (about 2,600 K, never white or blue). R6a added `mahogany`,
  `phenolic`, `nickel`, `engrave-fill`, `horn-shell`, `horn-inside`,
  `knob-black`, `bakelite-brown`, `catalin-butterscotch`, `case-red`,
  `leather`, `grille-gold` (the perforation tile over gold), `grille-plain`,
  `dial-black` and `dial-cream`.

### §2.4 Layers

Each radio's `layers` is an ordered array, drawn first to last. A layer:

```json
{ "id": "body", "kind": "path", "d": "M 80 1240 L 80 520 C 80 180 920 180 920 520 L 920 1240 Z",
  "material": "walnut", "grain": { "angleDeg": 0 }, "clip": null, "opacity": 1,
  "wear": [ { "kind": "edge", "width": 10, "strength": 0.25 } ], "dark": { "ambient": 0.72 } }
```

| `kind` | Fields | Notes |
|---|---|---|
| `path` | `d` | The restricted grammar of §2.2 |
| `rect` | `x y w h`, optional `rx` | |
| `ellipse` | `cx cy rx ry` | Circles have `rx = ry` |
| `group` | `layers` | For a shared clip or opacity |
| `fretwork` | `d` (the holes, even-odd fill) over a `cloth` layer id | The grille: cloth shows through the holes |
| `shadow` | `d`, `blur`, `opacity`, `offset` | Contact shadows and the under-knob shadow; static, drawn once |
| `glass` | `d` or ellipse fields, `highlight` (`band` or `spot`) | Domed dial glass; static highlight |
| `scale` | see §2.6 | The printed dial scale, the one place text is drawn |
| `lamp` | `at`, `r`, `halo.r`, `spill` (a layer id the glow warms) | §2.5 |
| `part` | `part`, `at`, `r`, `deg` | A shared part (§2.5) drawn as fixed **trim**: placed and scaled as a knob of radius `r` would be, its turning layers set once at `deg`, never moved, with no hit area, focus or label (the battery set's second and third dials and its rheostat). Added in R6a, 2026-11-29 |

- `grain.angleDeg` rotates a wood texture so veneer runs the way it
  would (vertical up a cathedral's arch, mirrored on a console's
  book-match: a `mirror: true` flag flips the tile on the right leaf).
  `grain.shift` [x, y] (units, default [0, 0]) moves the tile's origin, so
  two panels cut from the same tile do not show the same wood. The tile is
  placed in the radio's units: translate by `shift`, then rotate, then mirror.
- `wear` kinds: `edge` (lighter, rubbed finish along the layer's outline,
  `width` units, `strength` 0-1), `ring` (rubbed finish around a control,
  `around` a control id), `fade` (a sun-faded top, `from` 0-1 of the
  layer's height). Wear is static and deterministic; nothing is random at
  draw time.
- `dark.ambient` multiplies the layer's lightness in dark mode (§7.3).
  Default 1. Materials are never inverted. Drawn as `dark.tint` (a hex
  color, default black) over the layer at opacity 1 − `ambient`: a warm brown
  tint keeps ivory plastic ivory under a dimmer, warmer light instead of
  turning it gray (the clock radio; R3b).
- `bevel` (`w`, `hi`, `lo`, optional `inset`, optional `spec`) lights
  the inside of a layer's outline from the upper left and shades it at the
  lower right (swapped when `inset`, for a recess such as a dial window). It
  is drawn as a soft roll (a white and a black stroke of width `w` at 0.75 ×
  `hi` and `lo`, moved 0.55 `w` toward and away from the light, blurred
  `w`/3) and then the molding's crisp edges: a light line and a dark line of
  width `c` = max(1.5, 0.3 `w`), moved `c`/2, at min(1, 1.3 `hi`) and
  min(1, 1.2 `lo`), unblurred; `spec` (0-1) adds a thin white specular line
  of width max(1, `c`/2) moved `c` + 0.25 `w`, just inside the lit edge. All
  of it is clipped to the layer's own shape (R3b, 2026-11-28); `clip`
  names an earlier layer whose shape bounds this one (a needle inside its
  window, slots that run off the console's frame). A lamp's `halo.clip`
  keeps the glow on the cabinet. Added in R3, 2026-11-28, for realism.
- A part's layer marked `fixed: true` does not turn with the control (its
  shadow and its specular highlight stay where the light is).
- **No literal text in any layer.** The only text a radio draws comes from
  a `scale` layer's data source (§2.6) or the clock; there is no field
  for a string, so no maker, model, call letters or frequency can be
  drawn (the honesty list, §4.1 item 4; checked by §9.2).

### §2.5 Controls and live parts

Each radio's `controls` is an array; its order is the focus and reading
order (§5.1).

```json
{ "id": "power", "kind": "knob", "verb": "power-volume", "part": "knob-fluted",
  "at": [700, 1090], "r": 44, "hitR": 64,
  "detents": [ { "value": "off", "deg": -150 }, { "value": "on", "deg": -120 } ],
  "range": { "fromDeg": -120, "toDeg": 135 } }
```

| `kind` | Verbs it may carry | Geometry fields |
|---|---|---|
| `knob` | `power-volume`, `tune`, `tone`, `band`, `sleep` | `at`, `r`, `hitR`, `range` (continuous) and/or `detents`; `turns` for `tune` (full scale = `turns` × 360°; a period tuning knob turned more than once) |
| `thumbwheel` | `power-volume`, `tune` (R6 transistor) | `at`, `w`, `h`, `hitR` (at least half of `w` and `h`), and a knob's `range`/`detents`/`turns`; turns as a knob, vertical drag only |
| `toggle` | `power` (R6 battery set) | `at`, `w`, `h`, `hitR`, `detents` `off` and `on` (the bat's angle: `on` 0, pointing up; `off` −180, pointing down) |

A thumbwheel's or toggle's part is drawn in a 200-unit box around its
origin and scaled by `w`/200 and `h`/200 (a knob's part by `r`/100, a push
button's by `w`/100 and `h`/100). The `power` verb is play/pause alone: no
volume, label "Power", value "On" or "Off"; a tap, Space or Enter flips it,
an up or down drag or arrow key sets it.

**A tuning knob that is its own pointer** (the battery set's dial, the
transistor's wheel). The scale's needle pivots on the knob's center and is
drawn under it, longer than the knob, so only its tip shows past the rim as
the knob's pointer. `turns` is then (`toDeg` − `fromDeg`)/360, so the knob
and the needle turn together.
| `button` | `preset` | `at`, `w`, `h`, `index` (0 = Dial, 1 = Tonight, 2 onward the genre stations in `stations.json` order) |
| `eye` | `signal` | `at`, `r`, `minDeg`, `maxDeg` (the dark wedge's angle) |
| `clock` | `time` | `at`, `r`, `hands` (hour and minute lengths and widths) |
| `pointer` | `tune` (the needle the tuning knob drives) | belongs to the `scale` layer, §2.6 |

- `part` names a drawing in the shared `parts` table (a fluted knob, a
  skirted knob, a push-button cap, a thumbwheel), each part a small layer
  list drawn around its own origin and rotated as one. Radios reuse parts.
- `hitR` (or the box) is in viewBox units; at draw time each platform
  floors it at **22 pt / 22 dp / 22 CSS px radius** (a 44 target) after
  scaling. Where hit areas overlap, the control whose center is nearest
  the touch wins.
- A control whose verb cannot act on this platform or in this state is
  drawn as **trim**: no hit area, not focusable, not announced (§4.1 item
  5). `radioSpec` decides this per state (§6.2), not the drawing.
- Every radio in `set` must carry exactly one `power-volume` (or `power`)
  and exactly one `tune`. `band` only where the form had one (tombstone,
  console). `preset` only on the console, six buttons. `sleep` and `time`
  only on the clock radio.

### §2.6 The dial scale

The scale is the one place a radio prints words, and every word comes from
data:

```json
{ "id": "scale", "kind": "scale", "shape": "arc", "c": [500, 640], "r": 150, "fromDeg": -60, "toDeg": 60,
  "ink": "dial-ink", "font": "text", "size": 26, "maxMarks": 7,
  "needle": { "pivot": [500, 700], "len": 170, "width": 4, "part": "needle-brass" } }
```

- `shape`: `arc` (window, round and half-round dials) or `line` (`from`,
  `to`: the slide-rule dial).
- The marks are not in the file. `radioSpec` returns them (§6.3): on the
  **Episode** band, the item's own minutes (`0`, `5`, `10` …); on the
  **Stations** band, the stations' names from `stations.json` in its order
  (Tonight first), in our type. Never kilocycles, call letters or invented
  frequencies (R5 §3.2).
- An arc scale also carries `tick` (tick length) and `textR` (the radius
  its words sit on); a line scale carries `tick` and `textDy`. The needle
  has `len`, `width`, an optional `hub`, a `material`, and on a line
  scale its `y`.
- `face` names the material the scale is printed on (default `dial-face`):
  the battery set engraves cream fill into its black `phenolic` panel, the
  transistor prints cream on a `dial-black` ring. `tools/test_radios_data.mjs`
  holds every scale's `ink` on its `face` to 4.5:1, and the high-contrast
  scale (§7.2: black ink, or white on a dark face, whichever reads) to 7:1.
  Added in R6a, 2026-11-29.
- `font`: **amended 2026-11-29 (R7a)**: `dial` (League Gothic, SIL OFL
  1.1, the revival of Alternate Gothic No. 1, ATF 1903) on every set, or
  `dial-geo` (Jost, OFL, a 1920s geometric sans) on the clock radio's face
  and the 1950s sets, at `size` units. Both ship as font files under their
  licenses, subset to capitals, numerals and the marks a dial uses. *Replaced*:
  "`text` (Public Sans) or `display` (Big Shoulders) ... no period
  typeface is added."
- **Printed into the dial (R7a, R7 §2).** The owner: *"Text on top of an
  old radio doesn't make sense if it isn't integrated into the design."*
  Rules: (1) the Episode band prints **numerals only** (the item's minutes,
  no unit), the Stations band prints each station's **dial name** in
  capitals, composed by rule from its name (a genre station's first word;
  Tonight's slot `TONIGHT`, its year in the accessibility label), never
  another word; (2) tracked wide (0.12 em capitals, 0.06 em numerals),
  sized in the radio's units so it scales with the set, never with Dynamic
  Type; (3) on an arc, numerals stand upright on their ticks and words
  follow the curve, each glyph turned to the tangent; on a line, upright;
  (4) the ink is multiplied into the rendered dial ground, softened 0.4
  units and broken by a seeded flake mask, so the ground's grain and
  yellowing show through like aged print; (5) drawing order: dial ground
  (lit or unlit sprite), scale, needle, the glass sprite, the escutcheon,
  so the words sit under the glass; (6) when the lamp is on, the lit ground
  replaces the unlit one: dark ink stays dark, light ink on a dark face
  glows faintly amber; (7) nothing is printed outside the scale's arc or
  line, and no label may cross the bezel or a tick (the scale's `textR`
  and `inner`/`outer` radii are checked, §9.2); (8) Increase Contrast drops
  the softening and flakes and prints full-contrast ink.
- A label that would not fit between its neighbors at the drawn size is
  dropped (its tick stays); the first and last always print where they
  can. **Amended 2026-11-29 (R7b):** an end label that would cross the
  ground's edge slides along the scale toward the center until it fits;
  when even the first and last cannot share the dial (the cathedral's
  window on the Stations band) the first prints. Dial names are composed
  at draw time by `RadioCore.dialName`, not by `radioSpec`, so the golden's
  marks keep the stations' names and no stack's golden changes; labels are
  placed and dropped by `RadioCore.dialLabels` (pure, with League Gothic's
  and Jost's advance widths), which `tools/test_radio_scale_fit.mjs`
  measures. On an arc a word is set as quads on the tangent (the web draws
  it on an SVG `textPath`, each glyph on the curve); on the lower half of a
  round dial a word reads upright with its tops toward the center. The
  data's `font` is now `dial` or `dial-geo` (the clock radio and the
  transistor); the native drawers fall back to their text face until R7d
  and R7e load the fonts.
- **Native printing (amended 2026-11-29, 1.2.8).** Apple and Android print
  the dial as the web does: `RadioDial.swift` and `RadioDial.kt` are ports
  of `dialName` and `dialLabels` (with `labelQuads`, `bezelOf`, `tickOf`),
  held to the web by `catalog/tests/golden/radio_dial.json`
  (`node tools/radio_dial_golden.mjs`; 112 cases, both bands, the drawn
  size and a ten-foot size, and real station names from `stations.json`).
  `RadioDialTests` and `RadioDialTest` also measure the web's no-crossing
  rule natively (separating axes), with a numeral set on its own tick as
  the control. The faces ship as the OFL subsets: `LeagueGothicDial.ttf`
  and `JostDial.ttf` in `apple/Resources/Fonts` (UIAppFonts; the Mac reads
  `ATSApplicationFontsPath`) and `league_gothic_dial.ttf` and
  `jost_dial.ttf` in Android `res/font`. Each label is drawn as
  `js/radio.js` draws it: the word straight, turned to its tangent at its
  center (the web uses a rotated `text`, not a `textPath`), the baseline
  half the cap height below the center, tracked by its em value.

### §2.7 Textures

Three tiles we generate ourselves, so no license question arises and every
platform ships identical bitmaps (R5 §5.2):

| Tile | Size | Use |
|---|---|---|
| `wood-grain` | 384 × 768, seamless | Straight-grained walnut: domain-warped fine streaks, uneven late-wood lines, pores as short dashes; every wood material, rotated by `grain` |
| `wood-figure` | 384 × 512, seamless | Crotch feathers with fiddleback ripple, for the show panels (cathedral face, console leaves), over `wood-grain` |
| `crazing` | 256 × 256, seamless | Aged lacquer's hairline crazing, laid faintly over every wood |
| `cloth-weave` | 128 × 128, seamless | Grille cloth |
| `fine-noise` | 128 × 128, seamless | Plastics, dust on glass, dial faces, phenolic knobs |
| `perforation` | 64 × 64, seamless | A punched grille: 4 × 4 staggered round holes, shaded inside; the transistor's grille (R6a) |

`tools/radio_textures.py` (stdlib only, a zlib PNG writer, fixed seeds in
`design-radios.json` `textures`) writes them to `art/radios/*.png`; a
test re-runs it and fails on any byte difference. The figure and crazing
tiles were added in R3b (2026-11-28), when the owner asked for sets that
look photographed: one repeating grain tile read as printed wood. CC0 textures (ambientCG, Poly Haven) are a fallback only if
our own look fake, recorded in `credits/` with the asset id. Never a
texture taken from a photograph of a radio.

### §2.8 Size budgets

| Item | Budget | Check |
|---|---|---|
| One radio's entry (minified JSON) | ≤ 20 KB | `tools/test_radios_data.mjs` |
| Texture tiles, together | ≤ 160 KB (raised from 120 KB in R3b: the figure and crazing tiles and a larger grain tile, so no repeat shows) | same |
| `design-radios.json` + tiles, all seven radios | ≤ 300 KB | same |
| Web code (`js/radio-core.js` + `js/radio.js` + `js/radio-mode.js`) | ≤ 62 KB unminified (raised from 40 KB in R3b: crisp bevels, crescents, texture and sheen lists; from 48 KB in R7b: sprite stacking and the dial's printing, with the vector path kept until the six other renders land; from 58 KB in R7c: radio mode's chrome fade, its holds and the wake lock, 3.6 KB in `js/radio-mode.js`) | same |

**(taken; the owner may revise)** Bundled in the Apple and Android apps
(well inside B33's small-download rule, Decision 090). On the web nothing
loads until Radio is first turned on: the two scripts, the data file and
the tiles are fetched then and cached by the service worker on first use,
never added to the shell's precache.

### §2.9 The rendered art (R7a, 2026-11-29; R7 §4)

**Path-traced renders of original period forms, built by script, rendered
off the Mac, published once as layered sprites.**

- **Source.** One Blender LTS `bpy` script per radio in
  `tools/radio_render/` (the spike: `render_cabinet.py`, the cathedral's
  cabinet), modeling our own form of each type: our proportions and
  fretwork, no maker, badge, model, logo or lettering (§4.1 item 4), the
  same archetypes as §1.1.
- **Materials.** CC0 photoscans only (Poly Haven, CC0 1.0), listed by asset
  id in `tools/radio_render/materials.json` and credited in `credits/`; the
  rest as physically based shaders. Never a texture taken from a photograph
  of a radio; never a photograph of a radio as art (R7 §4.1: the CC0 photos
  that exist cover three of seven forms, nearly all show a maker's name,
  and their knobs, needles and reflections are baked in).
- **Wear** is authored in the shaders from fixed seeds (rubbed edges, grime,
  crazing, smudges, sun fade, tarnish, dust), with optional hand-painted
  masks per radio checked into the repo. The same inputs render the same
  pixels.
- **Camera and light**, one for all seven: straight on, a long lens, the
  same museum softbox, fill, top light and studio HDRI, so a knob sprite
  turned in 2D stays true and the seven read as one collection.
- **Layers per radio.** `body` (everything fixed, every live part removed,
  contact shadow in alpha), each knob, wheel, toggle and push button (up and
  down) on its own, `dial-unlit` and `dial-lit` (the ground the scale is
  printed on), `glass`, `glow` (the lamp's light on the cabinet, added at
  the lamp's level), the eye's sectors, the clock's hands, and a
  `layout.json` placing each in the radio's `viewBox` units so `controls`,
  hit areas and the goldens do not change.
- **Screen sprites carry their light as alpha (amended 2026-11-29, 1.2.8).**
  `glass` and `glow` are rendered opaque on black and laid on with screen.
  Inside an isolated group (Apple's stack is a compositing group; an
  Android crossfade draws offscreen) a screen blend over a transparent
  backdrop paints the source as it is, so the sprite's black box covered
  the surround past the body (the owner's tabletop frame, Apple 1.2.6).
  Both apps decode a screen sprite with alpha set to its brightest channel
  and the premultiplied color unchanged, which is exactly screen over an
  opaque backdrop and only adds light over a transparent one. *Check: the
  screen-check frames of `RadioModeRenderTests` and `RadioModeRenderTest`
  (no point off the body darker than the surround; with the sprites
  decoded as they are, the check must fail).*
- **Sizes and formats.** Widths 720, 1440 and 2160 px; WebP everywhere
  (amended R7d, 2026-11-29: Apple decodes the release's WebP with ImageIO,
  native since iOS 14, tvOS 14 and macOS 11, so it ships the published bytes
  rather than a re-encoded copy; *replaced*: "HEIC (PNG fallback) for
  Apple"). Budget per radio at 1440: 450 KB
  for every layer together; all seven at all three sizes under 12 MB.
- **Rendering.** `.github/workflows/radio-render.yml`, dispatch only:
  Ubuntu, Blender LTS from a release mirror, Cycles on CPU with
  OpenImageDenoise, the scans fetched by `fetch_materials.py`. **Never on
  this Mac.** The job uploads the set as an artifact; a publish step (R7b)
  attaches it to a release `radios-art-vN` with a manifest of sizes and
  hashes.
- **Consumption (the data plane).** Built once; every client consumes it.
  The web fetches the sprite set for one radio on first use (service-worker
  cached, never precached); the apps bundle 1440 (phones) and 2160 (iPad,
  Mac, TV) or fetch the larger set on first use if the bundle would pass
  B33's budget (Decision 090). No client renders, edits or derives art.
  **As built (R7d, 2026-11-29):** Apple bundles one width, 2160 (58 files,
  1.9 MB for all seven), in `apple/Resources/RadioArt/<radio>/2160/`,
  placed by `tools/fetch_radio_art.py apple/Resources/RadioArt --widths
  2160` and held byte for byte to the index by `tools/test_radio_art.py`
  (a new release fails the check until the copy is refreshed; control
  `apple-stale`), and decodes each sprite with ImageIO's thumbnail path at
  the drawn size (a power-of-two step) so a phone never holds a 2160 px
  bitmap. One width, not 1440 and 2160: the 1440 set would add 1.3 MB to
  save a decode that happens once per size. **Android (R7e, 2026-11-29)**
  ships the same 58 files with no second copy in git: Gradle's `copyRadios`
  copies `apple/Resources/RadioArt/<radio>/2160/*.webp` and
  `art/radios/render/index.json` into the generated assets
  (`radios/render/...`), so the Apple copy's byte-for-byte check covers both
  apps; `RadioSprites` decodes each with `BitmapFactory` at a power-of-two
  `inSampleSize` at or above the drawn width (the same buckets as ImageIO's
  thumbnail path), off the main thread, in a 64 MB LRU.
- **Drawing.** Each client stacks the sprites natively (`<img>`/CSS
  transforms or a canvas on the web, SwiftUI `Image` layers, Compose
  `Image`/`drawImage`), turning knob sprites about their centers, cross-fading
  `dial-unlit` to `dial-lit` and `glow` by the lamp level, and drawing only
  the scale (§2.6) and the needle as vectors.
- **The bar for done.** Each radio's museum frame (the set on a grey sweep,
  rendered by the same job) is read beside a CC0 museum photograph of a
  surviving set of its form; it ships when it reads as a photograph of a
  real, used object. An honest "it still looks rendered" sends it back.
- **As built (R7b, 2026-11-29).** `tools/radio_render/render_radio.py` is
  the driver (passes `museum`, `body`, `parts` on one camera, light and
  seed); `radio_common.py` the shared Blender helpers (the viewBox-to-world
  frame, meshes from outlines, the lathe-turned knob, the studio);
  `radio_geom.py` and `cathedral_design.py` the front drawn in viewBox
  units in plain Python (checkable without Blender); `cathedral.py` the
  model, its materials and its painted wear mask (fixed seeds). The camera
  is a pinhole whose front-panel plane maps 1:1 onto the viewBox; a knob's
  front face is placed so it projects exactly onto its control's `at`.
  Layers: `body` (contact shadow in alpha; every live part out but still
  casting its shadow), `esc` (the escutcheon, drawn over the glass, rule 5
  of §2.6), `knob-<control>`, `dial-unlit`, `dial-lit`, `glass`
  (transparent glass film: only its reflections and dust) and `glow` (the
  lit frame less the unlit one, drawn `screen`). Each is cut to what it
  paints on a 3-pixel grid at 2160 so 1440 and 720 stay whole; a knob's box
  is centered on its control. `tools/radio_render/package_art.py` writes
  WebP and PNG at the three widths (WebP quality steps down until 1440 is
  inside 450 KB), `layout.json` (each layer's `box` in viewBox units, its
  `role`, `blend`, a knob's `control` and `pivot`) and a manifest of bytes
  and SHA-256. HEIC for Apple waits for R7d; PNG is its fallback now.
- **Published and placed (R7b).** `tools/publish_radio_art.py` uploads a
  package to the `radios-art-vN` release (an asset already there with other
  bytes stops it: a published version never changes) and rewrites
  `art/radios/render/index.json`: each rendered radio's layout inline and
  every file's asset, bytes and SHA-256. **That index is the switch**: a
  radio it names is stacked from sprites, any other stays on the vector
  path until R7c renders it. `tools/fetch_radio_art.py` (run by
  `tools/assemble_site.sh`) places the WebP files under
  `art/radios/render/<radio>/<width>/`, each checked against the index and
  the release, or the site build stops. The web picks the smallest width
  that covers the set's drawn size times the device pixel ratio.
- **The realism pass (R7b2, 2026-11-29; `radios-art-v2`).** Rules every
  radio's render now follows, each learned on the cathedral:
  - *The rig.* The key is close and to the upper left (the light falls off
    across the front and down to the base). Two dim round cards sit behind
    the camera, up and to the left (`radio_common.SHEEN`): a flat front seen
    straight on mirrors only what is beside the lens, so without them a
    lacquered face shows no sheen, and no smudge, check or rubbed patch can
    read.
  - *Procedural noise is in world space* (`NT.noise`), never a part's own
    bounding box, which stretched it along the base and changed its scale
    from part to part. A scan is tiled by its real size (`materials.json`
    scans are a metre square; the cloth 267 mm).
  - *The finish* (`lacquered`): open pores, toner, blush, checking as
    hairlines along the grain with a net only where the finish is oldest
    (color and sheen, never relief), dusting hairlines, dust, and a coat
    whose roughness varies with handling.
  - *Wear is never mirrored.* The painted mask says who used the set: one
    hand, the control it reached most, the shoulder it was lifted by, the
    edge that met the shelf. Bare wood is a dry grey-tan, never orange.
  - *Nothing fixed shades a turning sprite*: a knob's pass renders with
    every other part's shadow off.
  - *Cost.* Fine detail defeats adaptive sampling; keep checks and pores
    out of bump chains. The cathedral's body at 2160 px and 128 samples is
    about 55 runner minutes; a 1000 px museum preview at 96 is 6.
  - *Where it stands.* Beside the reference it reads as a kept antique in a
    studio, not yet as a photograph under inspection: the geometry is
    ideal (true arcs, an even inlay, straight unchipped silhouettes), the
    veneer scan is soft at 2160, and the knobs' fluting is too regular.
    Frames in `build/qa/radios-r7b2`.
- **The six after the cathedral (R7c, 2026-11-29; `radios-art-v3`).** What
  building them added to the rules above:
  - *The front is read, not copied.* `radio_kit.Spec` takes each radio's
    outlines, controls and scale from `design-radios.json`, so a sprite
    registers by construction. `tools/radio_render/check_models.py` builds
    every model against a stand-in for Blender and checks that each live
    part projects onto its control before a render is spent on it; all six
    rendered on their first CI run.
  - *A molded case is a height field* (clock radio, tabletop, transistor):
    `radio_kit.relief` builds the whole front from signed distances (the
    roundover, wells, louvers, ribs, bosses, a slow warp), and draws the
    points just outside the outline back onto it so the silhouette is a
    clean curve. It cannot undercut: an opening is a deep groove shaded
    dark (`deep_y`).
  - *A crystal casts no shadow* (`radio_kit.clear`). Path-traced glass left
    the dial under it dark and grey. Once the key reaches it, celluloid
    must be painted darker than seems right, and the pilot lamp kept
    gentle: under AgX a strong lamp washes the ground to white and the
    scale printed over it loses its ground.
  - *Plastic needs a skin as lacquer does*: `plastic(coat=...)`, a coat
    whose roughness carries the scuffs and grease. Without it a flat molded
    front seen straight on has no sheen at all (the rig rule above).
  - *A set with no lamp or no glass* (the battery set, the transistor)
    publishes no `glow`; its `dial-lit` is a copy of `dial-unlit`, so every
    client stacks all seven the same way and prints the scale after it.
    The battery set has no `glass` either: its dial ground is a patch of
    the phenolic panel, cropped clear of the rheostat and the switch.
    `tools/test_radio_art.py` asks for `glow` only where the radio has a
    `lamp` layer and for `glass` only where it has one.
  - *What does not move is in `body`*: the clock's face, batons and
    crystal; the tuning eye's rim and dark well; the console's six buttons
    (up); the switch's washer and nut (only its bat is a sprite). A client
    stacking sprites draws over them only what moves: the clock's hands,
    the eye's green, a pressed button. Sprites for a button down and for
    the eye's sectors are not rendered yet.
  - *Six at once.* The workflow's concurrency group is per ref and cancels
    a run in progress, so each radio is dispatched on its own ref
    (`r7c-art-<radio>`, the same commit). A `parts` run re-renders the live
    layers alone; `package_art.py` then runs over that artifact merged with
    the earlier `museum` and `body` ones.
  - *Cost* at 2160 px (96 to 128 samples), runner minutes for museum, body
    and parts: clock radio 15, 41, 36; tabletop 8, 21, 32; transistor 11,
    22, 7; tombstone 13, 33, 15; console 11, 28, 33; battery set 10, 18, 3.
    A 1000 px museum preview at 64 samples is 3 to 5.
  - *Where they stand*, read stacked at 1440 and at phone width
    (`build/qa/radios-r7c/<radio>/`): at phone size all six pass for
    photographs. At full size the transistor and the battery set hold up
    best; the tabletop and the clock radio are close (the Bakelite's
    marbling repeats in character, the clock radio's three knobs are
    identical and too clean); the tombstone and the console read, like the
    cathedral, as kept antiques in a studio (reeds and rods too true, the
    veneer scan soft, the console's buttons and paper tabs unmarked).

---

## §3. Which radio, and when it is decided

### §3.1 The pairing table

One table, in `design-radios.json` `pairing.rows`, read top to bottom: the
first row whose `to` is at or after the item's air year wins; the last row
has `to: null` and takes every later year. Overlap years take the earlier,
more common form (R5 §2.3).

**First release (four radios; replaced in R6a).** Until a form was drawn,
its years went to the nearest drawn form:

| Air year | Radio |
|---|---|
| through 1934 | `cathedral` |
| 1935 to 1937 | `tombstone` |
| 1938 to 1949 | `console` |
| 1950 and later | `clock` |

`fallback`: `console` (the widest-spanning drawn form, standing in for the
tabletop until R6).

**From R6 (seven radios; in `design-radios.json` since R6a, 2026-11-29).**
The same file, these rows, and `fallback: "tabletop"`, the most era-neutral
form, replacing the console as the undated set:

| Air year | Radio |
|---|---|
| through 1927 | `boxset` |
| 1928 to 1934 | `cathedral` |
| 1935 to 1937 | `tombstone` |
| 1938 to 1941 | `console` |
| 1942 to 1949 | `tabletop` |
| 1950 to 1957 | `clock` |
| 1958 and later | `transistor` |

Changing a row changes the goldens the same day (§9).

### §3.2 `pairRadio(item, prefs)`

A pure function on every stack, beside `radioSpec`, in the same golden
file.

- `prefs`: `{ on, pin, last }` from the device (§8).
- If `pin` names a radio in `set`: that radio. A pin is the person's
  choice, not a claim about the item.
- Else, if the item has an air year: the table's radio. The year is the
  item's own published date (an episode's `date`, at year precision or
  finer); **Tonight in 19xx** uses the evening's year; a slot on a genre
  station uses the slot episode's year.
- Else (undated, a play's listen-through, a person's own ear drama, a
  finished ear drama): `last` if it names a radio in `set`, else
  `fallback`. **Never an invented era** (Decision 081's rule): no year is
  claimed in the accessibility label, and the table is not consulted.
- **(taken; the owner may revise)** "The last pick" is read as **the radio
  last shown on this device**, whether pinned or matched: the set in the
  room stays when nothing says otherwise. Every resolved radio writes
  `last`.

### §3.3 When the choice is locked in

- The radio is resolved when the person starts an item (a play, a resume,
  a tap in the queue) and when an automatic advance starts the next item
  (an arc's next part, the queue).
- **Listening live holds the radio** for the whole live session: Tonight
  and a genre station resolve once when the person joins, and the slots
  that follow on the clock keep that set. Changing station (the tuning
  knob on the Stations band, a push button) is a new join and resolves
  again. A set that changed under a listener every half hour would read
  as a fault.
- Changing the menu (§8.1) re-resolves at once.
- A change of radio crossfades over 250 ms; with Reduce Motion it cuts.

---

## §4. Rules (binding)

### §4.1 The honesty list

From R5 §3.3; every rule here is a check in §9 or says "no check yet".

1. **No delay is ever added to audio.** The warm-up glow follows the real
   load. *Check: `tools/test_radio_honesty.py`* (the radio modules never
   call play, never set a timer that gates playback).
2. **Nothing is mixed into the audio**: no hum, crackle, static, warm-up
   swell or tuning noise. **(taken; the owner may revise.)** *Check: same
   tool* (the radio modules hold no audio API: no `AudioContext`,
   `AVAudioEngine`, `AVAudioPlayer`, `SoundPool`, `MediaPlayer`, `ToneGenerator`).
3. **The eye and the lamp are driven by real state** (§6) or are static.
   *Check: the goldens.*
4. **No printed frequencies, call letters, maker names, logos, badges or
   model numbers.** Dial names and minutes only, from data, printed in the
   dial's period type (§2.6); nothing baked into the rendered art carries a
   letter (§2.9). *Check: `tools/test_radios_data.mjs`* (no text field exists in a
   layer; a negative control adds one and must fail).
5. **A control that cannot act on this platform, in this state, is not
   drawn as a control** (§6.2). *Check: the goldens' capability cases.*
6. **The radio never claims an era it does not know**, and pairing says
   "a set like those of 1933", never "the set it was heard on". *Check:
   the goldens' undated cases and the accessibility-label cases.*
7. **The lock screen, Control Center, the notification, widgets, Top
   Shelf, CarPlay and Android Auto keep the episode's picture**, never the
   radio. *Check: `tools/test_radio_honesty.py`* (no radio type is
   referenced from the media-session, Now Playing info, CarPlay, Android
   Auto or Top Shelf files).

### §4.2 Radio mode (replaces Placement, R7a 2026-11-29; R7 §1)

The owner: *"The modern buttons and features should fade away when you have
turned on the Radio mode ... It should be full screen for whatever screen
you are using."*

1. **Full screen.** With Radio on, Now Playing is the radio: drawn whole,
   centered, on a near-black warm surround with a soft pool of light under
   the set and its rendered contact shadow. Scale: the largest that fits
   the safe area less a 16 pt gutter (8 pt in phone portrait), never
   upscaled past the largest sprite, never cropped. No photographed room or
   table. *Check: `tools/web_fit_nowplaying.py --radios` (the set whole and
   inside the safe area at every size, §9.2).*
2. **The chrome fades.** The title and event line, scrubber, transport,
   options and the system bars fade out (300 ms) after `numbers.chromeIdleS`
   (4 s, stretched on Android to `getRecommendedTimeoutMillis` with
   `FLAG_CONTENT_CONTROLS`; a new number in `design-radios.json`, so R7c
   adds it to the golden on three stacks with `radioSpec` returning
   `chromeHides` per state and assistive flag; **R7c note, 2026-11-29:** the
   web reads `numbers.chromeIdleS` and uses 4 s while the data file has
   none, because `design-radios.json` was being re-rendered in parallel that
   tick; the number and `chromeHides` join the golden with R7d) without input, and are shown on entry so the
   person sees them go. (R7e, Android: `getRecommendedTimeoutMillis(4000,
   FLAG_CONTENT_CONTROLS | FLAG_CONTENT_ICONS)`, which is 4 s unless the
   person set a longer accessibility timeout.) They return on a tap that is not on a radio control,
   any pointer move, a key that is not a focused radio control's own, and
   on TVs any press focus would spend (Menu or Back hides them first; a
   second leaves). A tap on a knob turns the knob and does not reveal the
   chrome.
3. **Never hidden from people who need it.** The chrome does not fade while
   VoiceOver, Switch Control, Full Keyboard Access, Voice Control, TalkBack
   or Switch Access is running, while focus or a press is inside it, while
   a menu is open, while loading, in error or offline, or for a Listen
   Together guest. Then it stays, laid over the lower part of the screen,
   and the radio fits above it. Reduce Motion: the fade stays (a dissolve
   is the endorsed substitute); nothing slides or scales. iOS has no public
   signal for Full Keyboard Access, so an attached hardware keyboard holds
   the chrome there (R7d); the Mac reads
   `NSApplication.isFullKeyboardAccessEnabled`. On a TV focus is always
   somewhere and opens on Pause, so focus in the chrome does not hold it;
   when it fades, its buttons stop taking focus and focus stays on the
   radio (§10.3). On the web the
   stylesheet's one Reduce Motion rule cuts every transition, so there the
   chrome hides at once, without the dissolve (R7c, 2026-11-29). The web
   cannot see a screen reader; it holds the chrome while keyboard focus
   (`:focus-visible`) is inside it, and `?a11y=1` holds it for tests.
   Android reads TalkBack as touch exploration and Switch Access as an
   enabled accessibility service of that id, both followed live (R7e).
   The rule now lives in three languages (`js/radio-mode.js`,
   `RadioChrome.swift`, `RadioChrome.kt`); *check:
   `tools/test_radio_chrome_parity.py --control`* holds their holds, the
   knob-turn exemption, the hold that reveals, the 4 s idle and the
   placement numbers to one rule (five planted drifts each caught).
4. **The chrome when shown** is a top strip (Close, the Radio menu,
   AirPlay or Cast) and a panel: title and event line, the scrubber with
   times, back 15, Play, forward 30, and the five-slot options row of
   §8.1 (AirPlay or Cast is that row's last slot and is not repeated in the
   top strip, amended R7d: one control, one place). **Nothing of it lies over the set** (amended R7c, 2026-11-29; the
   owner: *"Text on top of an old radio doesn't make sense if it isn't
   integrated into the design."*). When the chrome shows, the set moves and
   shrinks (300 ms, with the fade; at once under Reduce Motion) into the
   room the chrome leaves; when it fades, the set grows back to its full
   size, centered. The room is chosen by rule, per screen: **stacked** (the
   panel a block at the bottom, the set top-aligned under the top strip)
   or **side** (the panel a band at the right, at most 400 pt or 40% of
   the width, the set centered in the rest under the top strip), whichever
   draws the set larger; stacked on a tie or when the band's contents do
   not fit its height. A phone in portrait is stacked; a laptop or TV
   screen in landscape is side. If the set would be under the 240 pt floor
   with the chrome shown, it steps out until the chrome fades (rule 7).
   *Check: `tools/web_fit_nowplaying.py --radios` (no chrome box meets the
   set's box at any width; control seen to fail); Apple:
   `RadioChromeTests` over `RadioChrome.place`.* On a TV the transport is
   one focus row that needs the screen's width, so it is always stacked
   (R7d). **On a TV the chrome is compact (amended 2026-11-29):** the title
   line (title and event line on one line), then one row of the transport
   and the options; no scrubber row, since the needle on the dial is the
   position and the tuning knob seeks. The set takes the rest of the height
   and stays the dominant thing on screen. (Seen on Android TV: the full
   phone panel, stacked, left the set about a quarter of the screen.)
   tvOS: `ContentView_tvOS.radioMode`; Android TV:
   `RadioModePanel(compact = true)`. *Check: the TV frames of
   `RadioModeRenderTests` and `RadioModeRenderTest`.* A band narrower than 320 pt cannot hold the transport and the five
   slots, so it never counts as fitting (R7d, seen on the iPhone 12: a
   156 pt portrait band wrapped the title and cut off the transport). *Replaced* (R7c): "and
   a bottom panel on a scrim ... The radio does not move when it
   appears."
5. **System bars and wake.** Hidden with the chrome (iOS status bar and
   home indicator; Android immersive, transient bars by swipe; the web's
   Fullscreen API on the dialog where it exists, which iPhone Safari lacks:
   there the dialog already fills the viewport). The screen is kept awake
   while radio mode shows and audio plays (Wake Lock, `isIdleTimerDisabled`,
   `keepScreenOn`) and let go on pause, when the sleep timer ends, when Now
   Playing closes and whenever the page hides.
6. **Getting out.** Close (leaves Now Playing; the preference stays), the
   Radio menu's Off (the picture returns), and each platform's own gesture
   (swipe down on iOS, Back on Android and TVs, Esc on the web and in Mac
   full screen). The Podcasts 2012 lesson (R5 §4) holds: opt-in by name,
   the standard controls hidden, never replaced, one tap away.
7. **The floor.** A radio is never drawn smaller than 240 pt tall (web 240
   CSS px, Android 240 dp); with the chrome held up (rule 3) on a phone in
   landscape, the set may fall under it, and then the picture shows until
   there is room. No caption explains it. Android TV's floor is 120 dp
   (R7e): tvOS's 240 pt is a fifth of its 1080 pt screen, and an Android
   TV is 540 dp tall, where 240 dp put the set out of sight whenever the
   stacked chrome showed (seen in the R7e frames).
8. **Nowhere else.** Not the mini player, rows, tiles, Detail, Home,
   Library, the lock screen or the car (§4.1 item 7).
9. **Off by default** on every platform and every new install.

*Replaced* (R7a): "§4.2 Placement. 1. The radio replaces only Now
Playing's picture window. Its height bound is the window's (44% of the
screen on phones, `min(100%, 44dvh)` on the web; the art area on TVs,
§10), so Play stays on a phone's first screen. 2. The standard transport,
the options row, the event line, On the air and That night on the radio
are unchanged and always present under it." Rules 3 to 5 of the old list
are rules 7 to 9 here. On the air and That night on the radio are not
shown in radio mode; they return with Off.

### §4.3 Mapping

Every drawn control maps to one verb the player already has (R5 §3.2; the
full gesture table is §5).

| Control | Verb | Where it cannot act |
|---|---|---|
| Power/volume knob, first click | **Play/pause.** On: lamp warms over the real load time. Off: lamp fades over 1 s as the audio pauses | Never trim; a Listen Together guest's knob follows the host and is not adjustable |
| Power/volume knob, turning | **Volume** where the app sets its own level (web desktop, macOS, Android `STREAM_MUSIC`) | iOS and iPadOS apps, iPhone/iPad Safari, tvOS, smart TVs, AirPlay/Cast: the knob **follows** the real volume read-only (iOS reads `AVAudioSession.outputVolume`), announced as a value |
| Tuning knob and needle, band Episode | **Seek**: the needle is the playhead on a scale of the item's own minutes | Live slot, guest, unknown duration: trim on Episode |
| Tuning knob and needle, band Stations | **Change station**: turning to a name joins it live; the needle rests on the station playing | No `stations.json` loaded: Stations band absent |
| Band switch (tombstone, console) | Which scale the dial shows: **Episode** or **Stations** | Never trim where drawn |
| Tone knob | **Level volume** on/off, two detents | Trim where Level volume does not exist (iPhone/iPad web, TV engines) |
| Push buttons (console) | **Presets**: Dial (band Episode), Tonight, then the first four genre stations in `stations.json` order; the pressed button latches down while its station plays | Guest: not adjustable |
| Magic eye (tombstone, console) | **Signal**: buffer health, never loudness | Always shown; static closed under AirPlay/Cast |
| Dial lamp | On while playing or loading | Always shown |
| Clock (clock radio) | **The real local time** | Always shown |
| Sleep knob (clock radio) | **The sleep timer**: detents Off, End of this episode, then the timer's minute choices; turns back toward Off as time runs down | Guest: not adjustable |
| Speed, skip, Next story, queue, Share, AirPlay/Cast, Listen Together, transcript | Stay in the standard controls | No period control did these |

**Console push buttons.** Six, in `stations.json` order: **Dial**,
**Tonight**, then four genre stations; the other genre stations are on the
Stations scale. Six fit a 320 pt phone with every hit target at least 44 pt
wide; a real console of 1938 carried five to eight. **(taken; the owner may
revise the count.)**

**The band switch while listening live.** Live is always the Stations
band's business: when a live slot is playing the dial shows the Stations
scale whatever the switch says on a set without one. On a set with a
switch, turning it to Episode while live shows the slot's minutes
read-only (the needle moves with the clock; the tuning knob is trim,
announced "Live: follows the clock"); turning the tuning knob on Stations
changes station. No new verb is added: leaving live is the standard
transport's pause, as today.

---

## §5. Every control's gestures, keys, assistive actions and haptics

### §5.1 Input

| Input | Behavior |
|---|---|
| **Rotary drag** (touch, pointer) | The angle from the control's center (`atan2`), with a dead zone of 30% of `r` around the center. A drag that starts on a control owns the gesture: the sheet does not scroll or dismiss. |
| **Vertical drag** (touch, pointer) | Also turns a knob: up is clockwise, 1 unit of travel per 1 pt over a 200 pt full range. Offered on every knob so a thumb need not circle. A thumbwheel takes vertical drag only. |
| **Detents** | Discrete controls (power, band, tone, sleep) snap to the nearest detent on release and click through detents during the drag. |
| **Seek resolution** | A tuning drag moves by the minute at normal speed and by the second when the drag is slow (under 40 pt per second), as a period vernier did. The seek is committed on release; while dragging, the needle and the standard scrubber's readout move together and audio does not stutter. |
| **Tap** (the single-pointer alternative, WCAG 2.2 §2.5.7) | A tap on the power knob toggles play/pause. A tap on a point of the dial scale moves the needle there (seek, or join that station). A tap on a band position, a tone position or a sleep detent's mark selects it. A tap on a push button presses it. No control needs a drag. |
| **Keyboard** (web, macOS, iPad and Android with keyboards) | Each control is a focus stop in `controls` order. Arrow keys turn the focused knob one step (Left/Down counterclockwise, Right/Up clockwise): a detent on discrete controls, 30 s on seek (the skip size), 5% on volume, one station on the Stations band. Page Up/Page Down move a minute on seek. Home/End go to the ends. Space or Enter toggles power, presses a button, and on any other control does nothing. The player's own shortcuts (web k / space, j, l; Mac Space, ⌘←, ⌘→) keep working everywhere outside a focused radio control. |
| **Scroll wheel and trackpad** (web desktop, macOS) | Scrolling over a hovered or focused knob turns it one step per notch (a continuous trackpad scroll in proportion), and the page does not scroll while the pointer is over a knob. |
| **D-pad** (tvOS, Android TV, smart-TV web) | §10. |

### §5.2 Assistive technology

Each knob is **one adjustable element**; decorative layers (wood, cloth,
glass, the radio's outline) are hidden. Labels name the function, never
the period part alone.

| Control | Label | Value text (examples, from `radioSpec`) | Adjust step |
|---|---|---|---|
| Power/volume | "Power and volume" (read-only volume: "Power") | "On, volume 60 percent" / "Off" | A detent at the off end; 5% above it |
| Tuning, Episode | "Position" | "12 minutes of 29" | 30 s |
| Tuning, Stations | "Station" | "Mystery" / "Tonight in 1941" | One station |
| Band | "Band" | "Episode" / "Stations" | One position (a two-way choice) |
| Tone | "Level volume" | "On" / "Off" | One position |
| Push buttons | the station name, or "Dial" | selected or not | Activate |
| Eye | "Signal" | "Strong" / "Weak" / "None" | Not adjustable |
| Clock | "Clock" | the local time, formatted by the system | Not adjustable |
| Sleep | "Sleep timer" | "Off" / "End of this episode" / "15 minutes left" | One detent |

| Platform | How |
|---|---|
| Web | Each control is a real element over the drawing: `role="slider"` with `aria-valuemin/max/now` and `aria-valuetext` for knobs, a `role="radiogroup"` of two `role="radio"` for the band switch and the tone knob, `<button aria-pressed>` for push buttons and power. The SVG is `aria-hidden="true"`; the drawing group's label is on the window (`role="img"` with the §1 label) only when no control is focusable (a guest with every knob read-only). |
| iOS, iPadOS, macOS, tvOS | `.accessibilityElement(children: .ignore)` per control with `.accessibilityLabel`, `.accessibilityValue` and `.accessibilityAdjustableAction` (swipe up/down in VoiceOver); buttons carry `.isSelected`. The Mac's knobs are also `accessibilityRepresentation { Slider }` so Full Keyboard Access and Voice Control see a slider. |
| Android, Android TV | `Modifier.semantics { contentDescription; stateDescription; progressBarRangeInfo; setProgress { } }` per knob; push buttons `Role.RadioButton` with `selected`; decorative layers `clearAndSetSemantics { }`. |
| Read-only follow (volume on iOS, guest controls) | Announced as a value with no adjustable action; never an adjustable control that does nothing. |

Voice Control and Switch Control reach every control through the same
elements. Text on the dial scale is never the only label of anything: the
standard elapsed and remaining times stay under the radio.

### §5.3 Haptics (AGENTS.md taxonomy, mapped in one place per platform)

| Moment | Haptic |
|---|---|
| Power on or off (tap, detent, or a drag through the off detent) | `light` |
| Band, tone or sleep detent crossed; a push button pressed; a station reached on the Stations band | `selection` |
| Seek drag crossing a minute mark on the scale | `selection` (one per minute mark, never per pixel or second) |
| A radio change from the menu | `selection` |
| An error while the radio is showing | `error`, with the standard error banner, exactly as today; never a second one from the radio |

None on the web (no haptic API worth relying on), the Mac (no
user-facing haptic for this) or TVs.

---

## §6. `radioSpec` and its numbers

### §6.1 The function

`radioSpec(radioId, state)` is pure on every stack (`js/radio-core.js`,
`apple/Core/Radios/RadioSpec.swift`, Android `data/RadioSpec.kt`), reads
`design-radios.json` and returns what the drawing needs. Drawing stays
native: SVG on the web, SwiftUI `Canvas` on Apple, Compose `Canvas` on
Android (Decision 081's pattern). No time source, no randomness, no device
query inside it: the caller passes everything.

**Input `state`** (normalized from each player; every field required, null
where unknown):

| Field | Type | Meaning |
|---|---|---|
| `phase` | `idle` `loading` `playing` `buffering` `paused` `error` | The player's state (offline is `buffering` or `error` with `online: false`) |
| `online` | bool | The network as the app already reports it |
| `position`, `duration` | seconds, seconds or null | Duration null when unknown; while live, the slot's recording length (the Episode band shows its minutes read-only) |
| `ahead` | seconds or null | Buffered seconds ahead of the playhead |
| `band` | `episode` `stations` | The switch's position (sets without one pass `episode`) |
| `live` | bool | A live slot is playing |
| `stations` | list of names, or null | `stations.json` order, Tonight first ("Tonight in 1941") |
| `station` | index or null | The station playing, when live |
| `volume` | 0-1 or null | The real output level where readable |
| `caps` | `{ volumeSettable, levelAvailable, remote, guest }` | What this platform and this session allow |
| `level` | bool or null | Level volume on/off; null where unavailable |
| `sleep` | `{ choice: off | end | minutes, remaining: seconds or null, fade: 0-1 }` | The sleep timer as it stands; `fade` is the 10 s fade's gain |
| `clock` | `{ h, m }` | Local time, passed in (the caller formats nothing) |
| `year` | integer or null | The year §3 resolved with, for the label |

**Output** (the golden pins every field):

| Field | Meaning |
|---|---|
| `radio` | The id drawn |
| `label` | The accessibility label of §1 ("Cathedral radio, a set like those of 1933") |
| `lamp` | 0-1 target brightness, and `fadeMs` |
| `eye` | `{ on, wedgeDeg }` |
| `scale` | `{ band, marks: [{ at 0-1, text }] }` |
| `needle` | 0-1 along the scale |
| `controls` | per control id: `{ deg, detent, role: control | readout | trim, value, valueText }` |
| `buttons` | per push button: `{ text, down, role }` |
| `clockHands` | `{ hourDeg, minuteDeg }` |

### §6.2 The rules it computes

- **Lamp.** `idle`, `paused`, `error`: 0, `fadeMs` 1000. `loading`:
  `0.15 + 0.85 × min(1, ahead / numbers.lampReadyS)` (ahead null: 0.15),
  so the warm-up is the real load. `playing`, `buffering`: 1, `fadeMs`
  300. During the sleep fade: `× sleep.fade`. A paused player shows no
  glow; nothing pulses or breathes.
- **Eye** (signal). Off when `idle`, `paused`, `error`. Otherwise
  `wedgeDeg = minDeg + (maxDeg − minDeg) × (1 − min(1, ahead /
  numbers.eyeFullS))`; ahead null or 0 while `buffering`: `maxDeg` (wide
  open); `caps.remote`: `minDeg` (static closed, the local buffer says
  nothing about the receiver). The eye's update is quantized to 6 steps so
  it changes only when health changes.
- **Needle and scale, Episode band.** `needle = position / duration`
  (duration null: 0, tuning `trim`). Marks every *step* minutes, *step*
  the smallest of `numbers.minuteSteps` (1, 2, 5, 10, 15, 30, 60) giving at
  most `maxMarks − 1` intervals; texts are whole minutes ("0", "5" …).
- **Needle and scale, Stations band.** One mark per station, evenly
  spaced; `needle` on the playing station, else at 0 with no station
  named.
- **Knobs.** Power/volume: `off` detent's angle when `idle`, `paused` or
  `error`; otherwise `range.fromDeg + volume × (toDeg − fromDeg)`
  (volume null: the `on` detent). Role `control`, except: volume not
  settable → the turning part is `readout` (the click still toggles);
  guest → `readout`. Tuning: `needle × turns × 360`, role `control`
  unless live on Episode, guest, or duration null (`trim`). Tone: the
  `on`/`off` detent; `trim` when `level` is null. Sleep: the detent of
  `choice`; while minutes run, the angle moves back toward Off in
  proportion to `remaining` over the choice's minutes.
- **Push buttons.** `down` on the button whose station is playing live;
  Dial `down` when not live. Guest: `readout`.
- **Clock hands.** `hourDeg = (h mod 12) × 30 + m × 0.5`,
  `minuteDeg = m × 6`.

### §6.3 `numbers`

In `design-radios.json`, pinned by the golden; changing one changes three
stacks' outputs at once and the golden the same day.

| Name | Value | Why |
|---|---|---|
| `lampReadyS` | 4 | About the buffer most players need to start; the glow is full by first sound |
| `eyeFullS` | 20 | Twenty seconds ahead reads as a station tuned in |
| `eyeSteps` | 6 | The eye moves only when health moves |
| `minuteSteps` | 1, 2, 5, 10, 15, 30, 60 | Readable scales for 3 to 120 minutes |
| `lampFadeOffMs` | 1000 | R5 §3.2 |
| `lampFadeOnMs` | 300 | |
| `swapMs` | 250 | §3.3 |
| `needleHz` | 1 | The needle moves at most once a second while playing |
| `darkGlow` | 1.4 | The lamp's halo in dark mode (§7.3) |
| `slowDragPtS` | 40 | Under this drag speed a seek moves by the second (§5.1) |
| `charEm` | 0.56 | The average advance of a scale word, in ems, for dropping words that would crowd (§2.6) |
| `labelGapEm` | 0.6 | The least space between two scale words, in ems |
| `volumeStep` | 0.05 | One key or wheel step of the volume knob (§5.1) |
| `sleepMinutes` | 15, 30, 45, 60 | The sleep timer's minute choices, each a detent of the sleep knob |

---

## §7. Every player state, and the settings that change the drawing

### §7.1 Player states

| State | Lamp | Eye | Needle and knobs | Standard UI |
|---|---|---|---|---|
| **Idle** (Now Playing open, nothing loaded) | Off | Off | Needle at 0, power in Off | Unchanged |
| **Loading** (first play, a resume) | Warms with the real buffer | Wide open, closing as the buffer fills | At the resume position | Unchanged; the spinner is still the signal |
| **Playing** | Steady | Closed, opening only if the buffer thins | Needle with the playhead, once a second at most | Unchanged |
| **Buffering / stalled** | Steady | Opens with the drain; wide when stalled | Needle holds | Unchanged; the radio is never the only signal |
| **Paused** | Fades off over 1 s | Off | Holds; power in Off | Unchanged |
| **Error** | Off | Off | Holds | The standard error banner and `error` haptic, as today |
| **Offline** | Steady while audio still plays from the buffer, then off | Opens as the buffer runs out, wide at empty | Holds | The standard offline warning |
| **Live evening** (Tonight, a genre station) | Steady | Signal | Stations scale, needle on the station; tuning changes station; no seeking; the console's button for it latched down | "Listening live" as today; pause ends listening live, as today |
| **Sleep timer running** | Steady; dims with the 10 s fade | Signal | The clock radio's sleep knob turns back as time runs down; other sets show nothing (the timer is in the options row) | Unchanged |
| **Undated item, a play's listen-through, an ear drama** | As playing | Signal | The last radio shown, else the fallback; no year in the label | Unchanged |
| **Listen Together guest** | Follows the host | Signal (local) | Every knob a readout; announced as values | "The transport is the host's", as today |
| **AirPlay / Cast** | Follows state | Static closed | Volume a readout (the receiver owns it) | Unchanged |
| **Transcript open** | Unchanged | Unchanged | Unchanged; the transcript sits where it does today | Unchanged |

### §7.2 Reduce motion, contrast, larger text

| Setting | Radio behavior |
|---|---|
| **Reduce Motion** (`prefers-reduced-motion`, `accessibilityReduceMotion`, Android's animator scale 0 or Remove animations) | Needle and knobs jump; the lamp cuts on and off; the eye shows only its quantized states with no transition; a radio change cuts. |
| **Increase Contrast** (`prefers-contrast: more`, `colorSchemeContrast == .increased`, Android high-contrast text) | Textures off, sheen off, the lamp's halo off; a light overlay (a material whose every gradient stop is translucent, `light-falloff`) is not drawn, since its flat base would paint the cabinet black (found and fixed on Apple and the web in R6b and on Android in R6c, 2026-11-29); the dial face plain and the scale and needle in full-contrast ink (black on the face, at least 7:1); focus rings at double width. |
| **Forced colors** (web, Windows High Contrast) | The radio steps aside for the picture window; the option stays on and the radio returns when forced colors end. |
| **Larger text / Dynamic Type** | The radio scales with the window, not with text; every essential fact (title, event line, times) is in the standard text under it. The scale's printed labels do not grow; they are never the only label (§5.2). |
| **Bold text, Smart Invert** | Bold text changes nothing in the drawing. Smart Invert must not invert the radio (`accessibilityIgnoresInvertColors` on Apple; the web drawing is an image role). |

### §7.3 Dark mode

The radios are objects, not themes. In dark mode each layer's lightness is
multiplied by its `dark.ambient` (default 1; bodies about 0.72), toward its
`dark.tint` (black for wood; a warm brown for ivory plastic, so it stays
ivory, §2.4), so the set reads as in a dim room, and the lamp's halo opacity is multiplied by
`numbers.darkGlow` (1.4), so the dial glows more visibly. The surface
around the radio follows the tokens as the rest of Now Playing does. Wood,
plastic and glass are never inverted or recolored.

### §7.4 Battery and performance

- **Nothing animates at rest.** The lamp is a static gradient; no glow
  pulses; no shader runs per frame. The only timed transitions are the
  lamp fades (300 ms on, 1000 ms off), a knob settling into a detent
  (≤ 150 ms), and the radio swap (250 ms).
- **Updates arrive on change only**: play, pause, a buffer step (the eye's
  six steps), a seek, a station, the sleep timer's detent, the clock's
  minute, and the needle at most once a second while playing and visible.
  Hidden page (`document.hidden`), app in background, screen off, the
  sheet closed: no updates at all.
- **Low Power Mode, battery saver** (`isLowPowerModeEnabled`,
  `PowerManager.isPowerSaveMode`; the web cannot know): the needle moves
  once every 5 s and every transition is a cut.
- **The body is drawn once** per size and color scheme and cached
  (`drawingGroup()`/a cached `Canvas` layer on Apple, `drawWithCache` on
  Android, the static SVG subtree on the web); only the live parts
  (needle, knobs, lamp, eye, buttons, clock hands) redraw.
- **Budgets**, measured with the env-gated diagnostics (`?diag=radio`,
  `APP_RADIO_DIAG=1`, printed, removed from any shipped log): first draw
  of a radio ≤ 100 ms and a state update ≤ 4 ms on the iPhone 12 and the
  Pixel 8a; on the web ≤ 150 ms first draw at 375 px in Chrome.
- **Shaders.** None required. Apple may use `MeshGradient` for plastic
  sheen (inside the iOS 18 floor) as a static fill. Android draws plain
  gradients on every API level so API 29 to 32 and 33+ look the same; an
  AGSL bloom is out of scope for the first release (§11). The web uses no
  SVG filter that runs per frame; `feGaussianBlur` only inside the static,
  cached body (and none on smart-TV engines, §10).

---

## §8. The switch

### §8.1 One menu, in Now Playing's top bar (amended R7a, 2026-11-29)

**(taken; the owner may revise)** One control named **Radio**, a native
menu whose choices are: **Off**, **Match the air date**, then the radios in
`set` order by name. Choosing anything but Off turns radio mode on; it is
the toggle and the pin in one control.

**Moved out of the options row (R7a, R7 §3).** The owner: *"The controls
are extremely crowded on this view."* Radio changes the whole screen, so it
is a top-bar control beside the transcript and Share, never one of the
player's verbs. The options row is then **at most five equal slots**: Speed
(its value, `1×`), Sleep (a moon; the minutes left only while running),
Level volume, Listen Together, AirPlay or Cast; icons and those two values
only, each slot the row's width divided by five and at least 44 pt / 48 dp
tall, each with its label for assistive technology. In radio mode the same
row is the revealed bottom panel's last line (§4.2 rule 4).

| Platform | Control |
|---|---|
| Web | A `radio` icon button in the Now Playing dialog's header, opening a native `<select>`-backed menu (the `np-radio` element keeps its id and its label "Radio"). In radio mode it is an outlined pill naming the set drawn ("Tombstone", with a down caret), so the switch reads as one; focus on it holds the chrome (owner 2026-12-03: *"It doesn't seem as though I can easily switch to the different kind of radios within the web interface while I am playing from a single radio."*) |
| iOS, iPadOS | A `Menu` labeled "Radio" (SF Symbol `radio`) as a toolbar item beside the transcript and Share; at regular width in the player pane's toolbar |
| macOS | Unchanged: a **Radio** submenu in the Controls menu, the transport-bar `radio` button, ⌥⌘R; the Radio window (§10.2) |
| tvOS | Unchanged: a Radio button in the options at the transport row's right (a TV has no toolbar) |
| Android | An `IconButton` (Material Symbol `radio`) in the sheet's top row beside the transcript and Share, opening a `DropdownMenu` |
| Android TV | A focusable Radio option in the options, as tvOS |

*Replaced* (R7a): "One control named **Radio** in Now Playing's options
row"; the web row "in the options row's own line"; iOS "beside Speed and
Sleep"; Android "beside Speed and Sleep, as they are".

### §8.2 Library's foot

The same preference is one row in Library's foot, "Account and
preferences" (Decision 087 rule 3: a new app-wide preference becomes one
foot row with its state, disclosed in place), **after Voices**: "Radio",
its state on the right ("Off", "Match the air date", or the pinned
radio's name); choosing it discloses the same choices in place. On TVs
(no Voices row) it follows Account. No Settings page (Decision 086).

### §8.3 Storage

On the device, never synced (a nightstand preference, like Level volume):
`ed.radio.on` (bool, default false), `ed.radio.pin` (radio id or empty),
`ed.radio.last` (radio id or empty). Web `localStorage` (wrapped in
try/catch; failure means Off), Apple `UserDefaults` (tvOS included: a few
bytes, Decision 017 allows defaults), Android the app's preferences store.
**Export my data** includes the three keys. The menu's **Match the air
date** is `on && !pin`.

---

## §9. Golden tests and checks

### §9.1 The golden

`catalog/tests/golden/radio_spec.json`, generated from the JS by
`tools/radio_spec_golden.mjs` (the `mix_sound` pattern, Decision 091),
read straight from the repo by `js/radio.test.js`,
`apple/Tests/RadioSpecTests.swift` and Android `RadioSpecTest.kt`.
Numbers match within the file's `tolerance` (0.01); strings, nulls and
array lengths exactly.

Cases, at least:

- **Pairing**: years 1922, 1923, 1927, 1928, 1934, 1935, 1937, 1938,
  1941, 1942, 1946, 1949, 1950, 1957, 1958, 1962, 1975; a year-only date
  and a full date; undated with `last` set, with `last` naming a radio not
  in `set`, and with nothing (the tabletop fallback since R6a); a pin over a
  dated item; a pin naming a radio not in `set`; Tonight in 1941; a
  genre-station slot; a live session that holds across two slots of
  different years; since R6a, the battery set and the tabletop pinned and
  the transistor as `last` and as a held live set.
- **States**, for each radio in `set`: idle, loading at ahead 0, 2 and 4
  s, playing, buffering at ahead 15, 5 and 0, paused, error, offline with
  and without buffer, live on a set with and without a band switch, the
  Episode band while live, sleep at each detent and mid-countdown and mid-
  fade, guest, AirPlay.
- **Scales**: durations of 3, 14.5, 29, 59.9, 120 minutes and unknown;
  eight stations; a station name too long for its gap.
- **Capabilities**: volume settable vs read-only vs null; Level volume
  available vs null; every `trim` in §4.3's table.
- **Labels and value texts**: every string in §5.2's table.

**Negative controls**, each seen to fail on every stack before the tick is
reported (a test is not a test until seen to fail): change one pairing row
(1934 → 1935), change `eyeFullS`, and drop the guest rule; plus each
stack's own comparator mutant (the `theComparatorSeesADifference` pattern
of `LabelSpecTests`).

**R6a (2026-11-29) regenerated the golden on the web only**: 34 pairing
cases and 267 spec cases, with the three new radios in every state and the
new pairing rows. `apple/Tests/RadioSpecTests.swift` and Android
`RadioSpecTest.kt` read the same file, so their ports (R6b Apple, R6c
Android) must rerun them, and port the `power` verb's label (a toggle is
"Power", never "Power and volume"), before either stack ships the seven.
R6b (Apple, 2026-11-29) passes all 34 + 267; with the `power` label rule
reverted, 36 cases failed (`boxset: idle $.controls.power.label: Power and
volume, wanted Power`), and the file was put back.
R6c (Android, 2026-11-29) passes all 34 + 267 in `RadioSpecTest`; the same
revert failed the same 36 cases, and the file was put back.

### §9.2 Data and honesty checks

| Tool | What it proves | Negative control |
|---|---|---|
| `tools/test_radios_data.mjs` | `design-radios.json` matches §2: known kinds and verbs, the path grammar, every radio in `set` has one power and one tune control, no text field in any layer, every material and part referenced exists, sheens of known kinds (a crescent with its offset), every layer and control inside its radio's `viewBox` (drawn whole, §1.1), size budgets of §2.8, the dial ink against the dial face at least 4.5:1 (7:1 in its high-contrast form) | A layer with a `text` field; an `A` in a path; a radio over 20 KB; a layer past the viewBox (the R3 console fails it); a sheen of an unknown kind |
| `tools/radio_textures.py --check` | The tiles regenerate byte for byte from their seeds | Change one seed |
| `tools/test_radio_honesty.py` | §4.1 items 1, 2 and 7 by reading the source: radio modules hold no audio API and never start playback; no media-session, Now Playing info, CarPlay, Android Auto or Top Shelf file references a radio type | Import a radio type into the media-session file |
| `tools/test_radio_parity.py` (site deploy, 2026-11-29) | The stored keys (§8.3), the menu's choices and the radio names match on the three stacks; the web's names and menu follow the data's `set` order | `--control`: a renamed key on Android, a renamed radio in the data |
| `tools/web_fit_nowplaying.py` (extended; **changes in R7c** for §4.2) | With Radio on: the set whole, centered and inside the safe area less its gutter, never upscaled past its sprite; no sideways scroll; every radio control's hit box at least 44 px; the chrome shown on entry and gone after `chromeIdleS`, back on a tap off the set and on a pointer move, never on a knob tap; with a screen-reader flag set (`?a11y=1` door) the chrome never fades; the revealed options row one line of at most five slots each at least 44 px, at 320, 375, 390, 430, 844 x 390 and 1440 px, light and dark. *Replaced* (R7a): "Play's bottom inside the first screen ... the window above the title" | The chrome fading under the screen-reader flag; a sixth slot in the row; a set scaled past the safe area |
| `tools/test_radio_art.py` (built R7b; run by `tools/test_web.sh`, `--release` also reads the release's digests) | The published layer set: every radio in `set` has every layer §2.9 names at each width, under the size budget, with `layout.json` placing each live layer on its control's `at` within 1 unit; the manifest's hashes match; the render script names only assets in `materials.json`, each CC0 | A missing knob sprite; a layer 2 units off its control; a non-CC0 asset id |
| `tools/test_radio_scale_fit.mjs` (built R7b; a `tools/test_web.sh` suite; `--control tonight`, `--control outward`) | §2.6 rule 7: at the drawn size, no scale label crosses the dial's bezel or a tick, on every radio, band and golden scale case; every label is numerals or a composed dial name in capitals | A dial name of "Tonight in 1943"; a label moved 10 units outward |
| `tools/web_fit_nowplaying.py` Reduce Motion check (R6d, 2026-11-29) | The whole radios run emulates `prefers-reduced-motion: reduce`; fails on a running animation, an animation or a transition over 0 s on any radio element (the lamp and needle cut, §7.2) | Delete the global reduce rule's `transition`/`animation` lines, make the `.radio-set` rule apply always and drop `opt.reduce` from the lamp fade: "radio-set has animation rx-in" and "a 0.3s transition on opacity" (seen 2026-11-29) |
| `js/export.test.js`, `DataExportTests.jsonCarriesTheThreeRadioKeys`, `DataExportTest` "the json carries the three radio keys" (R6d) | Export my data holds `radio: { on, pin, last }` on all three stacks, Off and empty by default (§8.3) | Drop `radio` from any one `build`/`json()`; its test fails |
| `RadioSpecTests.reduceMotionCutsTheLampAndTheSwap`, `RadioMotionTest` (R6d) | Apple: the lamp fade and radio swap resolve to `nil` (a cut) under Reduce Motion (`RadioSpec.motionSeconds`, the one function `RadioArt`, `RadioView` use); Android: animator duration scale 0 makes `RadioMotion.reduce()` true, which sets the Crossfade to `snap()` and the lamp `cut` | Return a duration under reduce; flip `reduce()` |

---

## §10. Platforms

### §10.1 Phones and tablets (web, iOS, iPadOS, Android)

**Amended R7a (2026-11-29).** Radio mode (§4.2) takes the whole screen in
portrait and landscape: on iOS the sheet or the regular-width cover
becomes a full-screen cover with the status bar and home indicator hidden;
at regular width (the open Duo, an iPad, an Android tablet) the queue pane
steps aside while the radio shows and returns with the chrome; on Android
the sheet goes immersive; on the web the dialog fills the viewport and
calls the Fullscreen API where the browser has it (desktop, Android
Chrome, iPad Safari; not iPhone Safari). Every phone in landscape gets the
radio now (the 240 pt floor binds only when the chrome is held up). The Duo
is checked open and closed, portrait and landscape, on every change.
*Replaced*: "The radio is in the picture window's place, inside the sheet
or dialog ... Web desktop: the radio's width is capped at 480 px inside the
dialog."

### §10.2 macOS: the Radio window

The Mac has no Now Playing sheet (macOS-DESIGN §5.2: the transport is a
bar along the window's bottom). **(Decided here; the owner may revise.)**
The radio is its own window, `Window("Radio", id: "radio")`: it opens at
420 pt wide, keeps the radio's aspect when resized (min 240 pt tall, the
§4.2 floor), remembers its frame, floats like any document window (not
always-on-top), and shows only while an item is loaded or the menu is set.
Its title is the radio's name. **Since R7a** it can go full screen with the
system's own control (⌃⌘F, the green button), where §4.2's chrome rules
apply, the transport bar is the revealed chrome, and the pointer hides
until it moves (`NSCursor.setHiddenUntilMouseMoves`); in a window nothing
fades. The pointer hovers knobs (the knob lifts a
shade), the scroll wheel turns them, and Full Keyboard Access walks them in
order. A Mac radio is a thing on the desk beside the work, which is the
Mac's idiom for an object you glance at.

### §10.3 TVs (tvOS, Android TV; smart-TV web later)

**(taken; the owner may revise)** The radio is not the TV's default.
**Amended R7a:** when Radio is on, Now Playing is the radio full screen
inside the 90 x 60 safe area (§4.2); the hero text, progress and transport
row fade after `chromeIdleS` and return on any press focus would spend;
Menu hides them, a second Menu leaves; the screensaver is the system's
(the person's "Show During Music and Podcasts" setting decides), never
blocked. Focus stays on the radio's controls while the chrome is hidden.
*Replaced*: "it is Now Playing's picture at ten-foot size: on tvOS it takes
the hero's art area at 560 pt tall (tvOS-DESIGN §5.2a; 29 pt is the floor
for any printed scale text that carries meaning, so the scale prints
fewer, larger marks: `maxMarks` 5 at ten feet), on Android TV the same area
in dp.

- **Focus.** The radio's controls are one focus section above the
  transport row, reached by moving up. Focus still opens on Pause (the
  documented inversion of tvOS-DESIGN §5.2a stays). Only the focused
  control is lit and lifted; the rest stay dim.
- **D-pad.** Left/Right turns the focused knob one step (a detent; 30 s on
  seek, matching skip; one station on the Stations band). Select toggles
  power, presses a button. Up/Down move between controls and back to the
  transport row. Play/Pause on the remote toggles from anywhere, as today.
  Seek repeats while held at one step per 300 ms.
- **No volume control.** The TV owns volume; the power knob's turning
  part is a readout of nothing and is drawn at its `on` detent.
- **Library foot** row after Account (§8.2).
- **Smart-TV web** (webOS, Tizen): the web drawing with blur and texture
  blend off, discrete steps with no transitions. After R6.
- **Roku**: not built (posters only); PARITY says so.

### §10.4 Never

CarPlay, Android Auto, the lock screen, Control Center, the notification,
widgets, Top Shelf, Live Activities, the mini player: always the episode's
picture (§4.1 item 7).

---

## §11. The build ticks and their evidence

Every tick runs muted (mute doors on; no audible run without the owner's
yes), on real devices (never a simulator or emulator), and names what it
did not cover. Frames are read by the agent before the tick is reported.

| Tick | Scope | Evidence the tick must show |
|---|---|---|
| **R3a Web: the spec and one radio** | `design-radios.json` with `numbers`, materials, parts and the `cathedral`; `tools/radio_textures.py` and the three tiles; `js/radio-core.js` (`pairRadio`, `radioSpec`) and `tools/radio_spec_golden.mjs`; `js/radio.test.js` with the §9.1 mutants seen to fail; `tools/test_radios_data.mjs`, `tools/test_radio_honesty.py`; `js/radio.js` drawing the cathedral as SVG with live parts and the real controls of §5; the `np-radio` menu; Library's foot row; the `?radio=` door (`?radio=cathedral`, `?radio=match`) for frames | Frames of Now Playing with the cathedral at 320, 375 and 430 px (through an iframe; headless Chrome lays out narrow pages wide) and 1440 px, light and dark, in idle, loading, playing, paused, buffering (stubbed), live (the `?now=` door) and error; a Reduce Motion and an Increase Contrast frame; the fit gate passing; a keyboard walk recorded as the focus order printed by the test; real iPhone Safari through `SafariKokoroUITests`' harness at 390 pt with the radio on |
| **R3b Web: the four** | `tombstone`, `console`, `clock` in the data file; eye, band switch, push buttons, tone, clock and sleep knob in `js/radio.js`; goldens for all four | The R3a frame set for each radio (each radio in at least playing and paused at 375 and 1440, light and dark), the console at 320 px with all six buttons ≥ 44 px wide, the clock radio showing the real time; `test_radios_data` under budget; Chrome's accessibility tree dump for every control |
| **R4 Apple** | `RadioSpec.swift` (Core) with `RadioSpecTests` passing the golden and its negative controls; `RadioView` (SwiftUI `Canvas`) in iOS/iPadOS Now Playing, the Mac Radio window, the tvOS art area; the Radio menu and the Library foot row on each; `xcodegen` first | Frames on the **iPhone 12** (light and dark, each radio playing), the **open and closed Duo** (the player pane at regular width; the sheet closed), the iPad; the Mac Radio window (window-only capture) at its default and a resized frame; **Ben Bedroom** Apple TV with the tombstone focused on its tuning knob (frames read; `pyatv` presses Left/Right and Select); VoiceOver's adjustable actions driven by the `ios_uitest.py` tap tier on the iPhone 12 (`accessibilityIncrement` moves Position by 30 s); clean Release builds of iOS, macOS and tvOS with no warnings |
| **R5 Android** | `RadioSpec.kt` with `RadioSpecTest` passing the golden and its negative controls; `RadioArt` (Compose `Canvas`) in the sheet and the two-pane layout; the Radio menu and the foot row; Android TV focus | Frames on the **Pixel 8a** (each radio, light and dark), a Robolectric render at API 29 and 34 showing the same look, the **Google TV** (10.0.0.55) and the second TV (10.0.0.139) with the radio at ten feet and D-pad turns observed; TalkBack's adjust actions driven by a UI Automator test; `lintRelease` clean |
| **R6a The set of seven, web** (done 2026-11-29) | `boxset`, `tabletop`, `transistor` in `design-radios.json`; the `part` layer, the scale's `face`, the toggle and the thumbwheel drawn on the web; the perforation tile; the seven-row table and the tabletop fallback; the golden regenerated | Frames at 1440 dark and 375 light beside Wikimedia Commons photos of surviving sets, three critique passes each; `web_fit_nowplaying.py --radios` over all seven (build/qa/radios-r6a) |
| **R7a Research and redesign** (done 2026-11-29) | R7 research; §2.6, §2.9, §4.2, §8.1, §9, §10, this table; Decision 094; the platform docs; the spike `tools/radio_render/render_cabinet.py` and `.github/workflows/radio-render.yml` | The spike's frames read beside CC0 museum photographs (R7 §5) |
| **R7b Pipeline and one radio, web** (built 2026-11-29; the museum frame does not yet pass §2.9's bar: a believable cathedral at a glance, still a clean render on inspection, wear too even; frames in build/qa/radios-r7b) | The cathedral modeled whole (cabinet, fretwork cut into the front, escutcheon, three knobs, dial ground lit and unlit, glass, glow); every layer of §2.9 at three widths; `layout.json`; the release publish step; `tools/test_radio_art.py`; `tools/test_radio_scale_fit.mjs`; League Gothic and Jost subset into `fonts/`; `js/radio.js` stacking sprites with the scale printed per §2.6 | The museum frame beside the CC0 Philco cathedral record, read and judged in writing; the web Now Playing at 375 and 1440, lit and unlit, playing and paused (headless Chrome, muted, iframe at 375); the art test's controls seen to fail; sizes against the budget |
| **R7b2 The cathedral's realism pass** (done 2026-11-29; `radios-art-v2`; clearly closer, not yet a photograph under inspection, §2.9) | The rig's one-sided key and reflection cards; world-space noise; the lacquer finish; wear that is not mirrored; a stamped escutcheon; the aged dial ground; knob sprites unshaded by fixed parts | Four museum passes read in writing beside the Philco record and the R7b frame (`build/qa/radios-r7b2/side-by-side.jpg`); the stack lit and unlit; the art test against the release; the web at 375 and 1440 |
| **R7c-art The other six, rendered** (done 2026-11-29; `radios-art-v3`; phone size passes, full size per §2.9) | Clock radio, tombstone, tabletop, console, battery set and transistor modeled from `design-radios.json` (`radio_kit.py` and one script each), two or three museum passes each, every layer at three widths, the cathedral carried over | Each stack lit and unlit, each knob sprite read for foreign shading, each museum frame beside a reference photograph where one exists (`build/qa/radios-r7c/<radio>/`); the art test against the release |
| **R7c The seven and radio mode, web** (radio mode, the header Radio menu and the five-slot row built 2026-11-29, branch `r7c-radio-mode-web`, stacking `radios-art-v3`) | The other six radios stacked from `radios-art-v3` (clients draw only what moves over `body`, §2.9); radio mode (§4.2) with the chrome rules, Fullscreen API, Wake Lock and exits; Radio in the header and the five-slot options row (§8.1, WEB-DESIGN §6.4 as amended) | Each museum frame beside its form's reference; `web_fit_nowplaying.py --radios` as amended at every size including 844 x 390; the chrome fade and return recorded; real iPhone Safari through `SafariKokoroUITests` with radio mode |
| **R7d Apple** (built 2026-11-29, branch `r7d-radios-apple`: sprites bundled at 2160 and stacked by `RadioSpriteStack`; `RadioChrome` in Core with `RadioChromeTests`; `RadioModeStage` shared by iOS, Mac full screen and tvOS; compiled and tested in the cloud, `.github/workflows/apple-build.yml` and `apple-radio-check.yml`, frames from the render tests; device frames per PARITY) | Sprite stacking in `RadioArt` (iOS, iPadOS, macOS, tvOS); radio mode as a full-screen cover with hidden bars, idle timer, VoiceOver and Switch Control holding the chrome; the toolbar Radio menu and five-slot options row (iOS-DESIGN §5.3 as amended); Mac full screen; tvOS chrome fade; one build-heavy job at a time | Frames on the open and closed Duo (portrait and landscape), iPhone 12, iPad, the Mac window and full screen, Ben Bedroom; VoiceOver run showing the chrome stays; Release builds clean |
| **R7e Android** (built 2026-11-29, branch `r7e-radios-android`: sprites from the Apple bundle stacked by `RadioSpriteStack`; `RadioChrome.kt` with `RadioChromeTest` and three runner-seen mutants; `RadioModeScreen` and `RadioModeStage`; `tools/test_radio_chrome_parity.py` across the three stacks; compiled, tested and framed in the cloud, `android-build.yml` and `android-radio-check.yml`; device frames per PARITY) | Sprite stacking in `RadioArt.kt`; immersive radio mode with `keepScreenOn`, `getRecommendedTimeoutMillis`, TalkBack holding the chrome; the top-row Radio button and five-slot row (ANDROID-DESIGN §5.3 as amended); Android TV chrome fade | Pixel 8a portrait and landscape, a tablet or Robolectric 840 dp render, both TVs; TalkBack run; `lintRelease` clean |
| **R7f Device pass and ship** | Every platform on its device, light and dark, each radio at least once; owner-eye review sheet with each museum frame beside its reference | Frames read; PARITY cells honest; ship per the release rules |
| **R6 Polish and the set of seven** | `boxset`, `tabletop`, `transistor`; the seven-row pairing table and `fallback: "tabletop"`; goldens regenerated on three stacks the same day; an owner-eye review sheet (each radio beside the museum records R5 cites, linked, not copied) for the owner to judge; smart-TV web; PARITY to its new cells | The review sheet published for the owner; every radio framed on web, iPhone 12, Duo, Mac, Ben Bedroom, Pixel 8a and Google TV; Reduce Motion and VoiceOver/TalkBack passes on one radio per platform; a sound test only with the owner's yes |

---

## §12. Requirements checklist for a new platform

1. [ ] Which controls can act here (volume settable? Level volume? live
   stations?) Record each `trim` in §4.3 and the golden's `caps` case.
2. [ ] Does it bundle `design-radios.json` and the tiles, or fetch them on
   first use? Under §2.8's budget either way.
3. [ ] `radioSpec` and `pairRadio` mirrored and passing the golden, its
   negative controls seen to fail.
4. [ ] The menu, the Library foot row and the three stored keys (§8).
5. [ ] Every input of §5.1 that exists on the platform, and its assistive
   adjustable actions (§5.2).
6. [ ] Its row in PARITY.md and its pointer in its DESIGN doc's player
   section, the same day.
7. [ ] Every kind the data uses, R6a's included: the `part` trim layer,
   the scale's `face` (white high-contrast ink on a dark face), the
   `toggle` (verb `power`) and the `thumbwheel` (vertical drag), parts in
   a 200-unit box for both, and the `perforation` tile; a set with no
   `lamp` layer draws no glow.

---

## §13. Out of scope

| Idea | Why not | Date |
|---|---|---|
| A hum, static, warm-up swell or tuning sound, even optional | §4.1 item 2; added noise harms listeners who are hard of hearing; the owner may ask for an optional one later (R5 §8 question 3) | 2026-11-28 |
| A delay before sound to imitate tube warm-up | §4.1 item 1 | 2026-11-28 |
| The eye following program level (a tape-recorder eye) | Needs an audio tap beside the existing leveling tap on Apple and a `TeeAudioProcessor` on Android for a second meaning of one control; signal only in the first release | 2026-11-28 |
| A glass highlight that moves with device tilt | Motion sensors (and a permission prompt on iOS Safari) for decoration; static highlight | 2026-11-28 |
| AGSL or Metal bloom on the lamp | Plain gradients look the same on every Android API level; a shader is a second look to keep | 2026-11-28 |
| Photographs of real radios as the art | CC0 photos cover three of seven forms, nearly all show a maker's name, each is one famous model's trade dress, and their knobs, needles and reflections are baked in (R7 §4.1). Amended 2026-11-29: path-traced renders of our own forms are now the art (§2.9); a 3D engine in any client is still out | 2026-11-28, amended 2026-11-29 |
| Image generation for the radios or their textures | The owner's rule against AI-made product content; provenance unclear; knobs and symmetry come out wrong | 2026-11-29 |
| A photographed room or table behind radio mode | Crops differently at every aspect and invents a setting; a dark surround with the set's own shadow instead (§4.2) | 2026-11-29 |
| A "keep controls visible" preference for radio mode | Assistive technology already holds the chrome (§4.2 rule 3) and a tap returns it; a preference would be a Library row for a rare need. Revisit if anyone asks | 2026-11-29 |
| A speed knob | No period set had one; speed stays in the options row | 2026-11-28 |
| The radio on the lock screen, CarPlay, Android Auto, widgets, Top Shelf | §4.1 item 7 | 2026-11-28 |
| The radio as the TV's default ambient view | Not the default (§10.3); the owner may revise | 2026-11-28 |
| Kilocycle numbers, call letters or real station names on the dial | §4.1 item 4 | 2026-11-28 |
| Roku | Posters only; no drawing surface worth this | 2026-11-28 |

Re-measure §10 and the PARITY row whenever a platform or an OS floor
changes.
