# R5 research: period radios on Now Playing

Date 2026-11-28. Research only; no code, no decision taken.

**The ask**, owner, 2026-11-28, verbatim: *"I'd like to upgrade the now playing screen to allow for
an optional view that gives you a set fully anachronistic and realistic looking old radios that
function with skeuomorphic features. You will need to fully research period era radio designs and
the ability to build those designs into the now playing view, but only if you enable them."*

("Anachronistic" is read here as the owner meant it in context: radios of the shows' own era,
anachronistic to a 2026 phone, drawn realistically and true to their period.)

**In short.** Seven generic radios, one per form that actually dominated a stretch of 1923 to 1962,
drawn from one data file of layered vector art plus a few textures we generate ourselves, rendered
natively on each platform (SVG, SwiftUI `Canvas`, Compose `Canvas`) the way the label already is
(Decision 081). The radio replaces only the picture window on Now Playing; the title, event line and
the standard transport stay under it, unchanged. Off by default, one switch. Every knob does one
real thing the player already does, or it is not drawn as a control. The magic eye shows signal
(buffer health), which is what a tuning eye actually measured, not loudness. Nothing is added to the
audio: no fake warm-up delay, no hum, no static. Build web first.

---

## 0. Where the app already is (read from the repo)

- **Now Playing's slot.** WEB-DESIGN §6.4 and §6.4a, iOS-DESIGN R11c: Now Playing leads with the
  grammar's picture window, a square at most 44% of the screen tall (`min(100%, 44dvh)`), so Play
  stays on a phone's first screen. Then the title, the event line (show, date, network), the
  transport, the options row, and below the fold On the air and That night on the radio (§6.4f,
  R11f). The radio view belongs in that one window slot; nothing else moves.
- **The player's real verbs** (WEB-DESIGN §5, iOS R11c "every verb stays"): play/pause; back 15 s,
  forward 30 s (§5.2, never a jump past a commercial, §5.5); seek on the progress line; speeds 0.75,
  1, 1.25, 1.5, 2; the sleep timer ("End of this episode" first, 10 s fade, §5.3); bounded lean-back
  and "Next story" (§5.4); Level volume, a compressor on/off (§5.9, not on iPhone/iPad web or TV
  engines); AirPlay/Cast picker (§5.10); Listen Together; transcript; Add to queue and Share.
  **Stations** (§4.9): Tonight in 19xx and the genre stations from `stations.json`; "Listen live"
  joins a slot where the clock stands; a live slot follows its clock, so there is no seeking in it.
- **A drawn, data-defined art system already exists.** Decision 081's label is "a flat
  transcription disc made only from the item's own data", its geometry in `design-tokens.json` under
  `art.label` (a 100-unit viewBox, tiers by size), one pure `labelSpec()` in `js/label-core.js`
  with goldens in `catalog/tests/golden/label_spec.json` run on web, Swift and Kotlin, and drawing
  that "stays native: SVG, SwiftUI `Canvas`, Compose `Canvas`". The radios should be the same kind
  of thing, and Decision 081 already set the rule we need: **never an invented era** (an undated item
  gets no arc), and networks and sponsors are names in our type, never logos.
- **Floors.** Apple: iOS 18, tvOS 26, macOS 26 (`project.yml`), so SwiftUI `Shader`
  (`colorEffect`/`layerEffect`, iOS 17+) and `MeshGradient` (iOS 18+, macOS 15+) are available on
  every Apple target. Android: `minSdk = 29`, so AGSL `RuntimeShader` (Android 13, API 33) is
  available on only part of the fleet and needs a fallback.
- **Players.** Apple `apple/Core/Player/AudioPlayer.swift` wraps one `AVPlayer`; Android
  `playback/PlaybackEngine.kt` builds an `ExoPlayer`; web `js/player.js` owns one `<audio>` and,
  outside iPhone/iPad and TVs, a Web Audio graph (§5.9).
- **Values that bind this design.** Only essential words on screen (`mobile-first-density-design`
  rule 7); no AI-written copy; native platform first; "Library is the settings home" (no Settings
  page; preferences are Library sections, owner 2026-11-22); app size stays small (B33); feature
  parity, native idiom.

---

## 1. Period radio design, 1920s to early 1960s

### 1.1 The forms and their years

Dates are the span in which a form was common in US homes, not first and last appearance. Where
sources disagree, both are given. A "set" here is the American domestic broadcast receiver; British
sets (Ekco) are cited where a museum record is the best evidence for a material or form.

| Form | Common years | Materials and finish | Typical dial | Typical controls | Evidence |
|---|---|---|---|---|---|
| **Battery breadboard and early box sets** | c. 1921 to 1926 | Components on a wooden board, or a mahogany-stained box with a black hard-rubber or phenolic front panel; separate horn or cone speaker | Two or three large dials marked 0 to 100 (one per tuned stage) | Each stage tuned separately, plus filament rheostats | Wikipedia, *Antique radio*: "Sets made prior to approximately 1924 were usually made on wooden breadboards"; early TRF sets had "two or three tuning knobs and tube filament voltage-control rheostats". Philadelphia History Museum, Atwater Kent breadboard 1923 ("lacks any form of external casing"); Vermont Historical Society 1923 board set; The Henry Ford, a 1924-25 cabinet set |
| **Single-dial cabinet sets (ganged tuning)** | c. 1927 to 1931 | Wood or metal box, often with a separate speaker; AC-powered from about 1927 | One drum or window dial, often a thumbwheel | One tuning control, volume, power | Wikipedia: "Later (late 1920s) TRF sets had ganged tuning", one knob for all stages |
| **Cathedral** (arched top) | c. 1930 to 1935 | Wood veneer (walnut, often with figured or burl panels), fretwork grille over cloth | Small window dial, numbered in tens of kilocycles (55 to 150) | Tuning (center), volume with on/off, tone; three or four knobs | Smithsonian NMAH, a cathedral set "ca 1933"; Hood Museum (Dartmouth), a cathedral dated 1935; radiomuseum.org notes one maker's "early" version of a model as a cathedral and the "late" version as a tombstone |
| **Tombstone** (tall, flat or stepped top) | c. 1933 to 1938 | Wood veneer, often two-tone, vertical grille bars | Window dial, then the round "airplane" dial from about 1934 | Tuning, volume/on-off, tone, band switch on "all-wave" sets; tuning eye on better sets from 1935-36 | Smithsonian NMAH, a "tombstone" receiver of the 1937 model year; Tempe History Museum: cathedrals have rounded tops, tombstones square ones |
| **Molded tabletop: Bakelite, urea, Catalin** | Bakelite and urea c. 1932 to 1950; Catalin c. 1935 to 1948 | Brown or black phenolic (Bakelite), ivory urea or painted Bakelite, cast translucent Catalin in bright colors | Round dial, then slide-rule | Two knobs (tuning, volume/on-off) | Cooper Hewitt, "Radio in the Round": Ekco sold radios "in plastic housings" from 1930 and its round 1934 set came in brown or black Bakelite, later ivory and green; V&A record for the same Wells Coates design (1932, made 1934); Science Museum Group Ekco records (1932, 1935, 1946); SFO Museum: Catalin radios "made from the mid-1930s through the late 1940s" |
| **Streamline Moderne and Art Deco** (in wood, glass, metal, plastic) | c. 1934 to 1941 | Mirrored glass and chrome at the top end; horizontal "speed lines", rounded ends, louvered grilles in ordinary tabletops | Round, then slide-rule | Two to four knobs; push buttons from 1937-38 | Cooper Hewitt, Teague's 1934 mirrored-glass table set (Teague's 1934-36 designs "departed from the conventional wooden-cabinet radios resembling historicized case furniture"); The Henry Ford, a 1937 blue-mirrored streamlined set, "expensive and glamorous" with a "limited market during the Great Depression"; LACMA and the High Museum, a 1935 mirrored-glass console; Brooklyn Museum, a streamlined table set c. 1936 |
| **Console** (floor-standing) | c. 1928 to 1950 (radio-phonographs into the 1950s) | Walnut and figured veneers, carved or Deco fronts, cloth-backed grille, often a phonograph | Large round or slide-rule dial; push buttons on late-1930s sets | Tuning, volume, tone, band switch; eye and push buttons on better sets | Wikipedia: consoles "often costing hundreds of dollars in the late Depression era 1930s"; Smithsonian and Henry Ford hold many (see 1.4) |
| **Chairside** (low cabinet that stands beside an armchair, controls on top) | c. 1934 to 1941 | Wood, often round or semicircular, some with a magazine shelf | Dial on the top surface | As a console, read from above | Collector references (Stein; Bunis, see Sources); no museum record found, so treat the dates as softer |
| **Postwar plastic tabletop and clock radio** | c. 1946 to 1960 | Thermoplastics (polystyrene) in ivory, maroon, green, turquoise, pink, gray; chrome or gold trim; leatherette on portables | Round or half-round dial, slide-rule on wider sets, clock face on clock radios | Two knobs, plus the clock's set and sleep/alarm controls | Wikipedia, *Table radio*: clock radios dominated the 1950s; The Henry Ford: a 1948-49 portable in "ivory, maroon, brown, and green" (plastic "widened the color palette"), a 1953 tabletop with "the influence of contemporary automobile styling", a 1957 teal clock radio; Wikipedia, *Antique radio*: "light coloured thermoplastics in the 1950s made brighter designs practical" |
| **Transistor portable** | 1954 to 1960s (cheap and common by the 1960s) | Molded plastic, perforated metal grille, leather or leatherette case, chrome trim | Small round dial or a thumbwheel with numbers showing through a window | Two thumbwheels (tuning, volume/on-off), earphone jack | Smithsonian NMAH: the first commercial transistor set, four transistors, about $50, "hit stores on October 18, 1954" (Wikipedia: announced that day, on sale 1 November 1954); Wikipedia, *Antique radio*: "Transistor radios appeared on the market in 1954, but at a high price ... By the 1960s ... very popular"; The Henry Ford, a c. 1962 transistor kit |

### 1.2 Dials

| Dial | Years | How it reads | Evidence and notes |
|---|---|---|---|
| **Numbered 0-100 dials** (one per stage) | early 1920s | A logbook of settings, not frequencies; listeners wrote down "station at 42/44/41" | Wikipedia (multiple tuning knobs on TRF sets) |
| **Drum and thumbwheel window dials** | late 1920s to early 1930s | A numbered drum seen through a small window | Wikipedia (ganged tuning); collector references |
| **Escutcheon window dial** | c. 1930 to 1935 | A small lit window in a cast or stamped surround on cathedrals and tombstones | Collector references |
| **"Airplane" dial** (full round, glass, a long pointer sweeping a calibrated face, named after aircraft instruments) | c. 1934 to 1940 | A round face with kilocycle numbers, often several bands in colored rings | No museum source gave a definition or a firm first year; Wolff and Jacobson, *Radio from 1927 to 1942* (1987) and McMahon, *A Flick of the Switch* (1975), both on worldradiohistory.com, are the references to read. Dates here are the usual collector dating, softer than the rest |
| **Slide-rule dial** (a horizontal scale, a pointer moved by a dial cord on pulleys) | c. 1938 to 1960s | A long straight scale; on wider sets with several bands stacked | Mechanism described in collector sources ("pulleys and string"); slide-rule dial units were sold as parts by 1939 (radiomuseum.org, Crowe); a patent for a horizontally sliding pointer dates from about 1929 (US 1,734,553), so the idea predates the fashion. **Sources do not agree on a first year**; none establishes one |
| **Clock-face and clock-radio dials** | 1950s | A clock beside (or around) a round tuning dial | The Henry Ford and antiqueradio.org clock radios of 1950 and 1957 |
| **Thumbwheel with window** | transistor portables, 1954 on | Numbers showing through a slot as the wheel turns | Smithsonian TR-1 record and photographs |

**Numbers on the dial.** The AM broadcast band was printed as 550 to 1500 kc (often abbreviated 55
to 150) until the North American Regional Broadcasting Agreement moved stations in March 1941, after
which dials ran to 1600 kc. FM appeared on 1940s sets first on the prewar 42-50 MHz band and, after
the FCC's 1945 reallocation, on 88-108 MHz. (General radio history; verify against a period service
manual before any of these numbers are drawn. §3 recommends we do not draw kilocycle numbers at all.)

### 1.3 Light, sound and the parts that made a set feel alive

- **Dial lamps.** A small incandescent "pilot lamp" behind the dial, commonly a 6.3 V bayonet bulb
  (the #47 and #44 types are the usual replacements collectors cite), giving a warm yellow-orange
  light, often through a celluloid or printed-glass dial that has yellowed with age. On five-tube
  AC/DC sets the lamp sat in the tube heater string and brightened as the set warmed. (Collector
  and parts-supplier knowledge; no museum source found. Draw it warm, about 2,400 to 2,800 K, never
  white or blue.)
- **The magic eye** (electron-ray tuning indicator). Invented by Allen B. DuMont in 1932 (Wikipedia);
  the RCA 6E5 was registered 27 June 1935 and appeared in RCA's 1935-36 line (Museum of Technology;
  TCNJ Sarnoff collection; radiomuseum.org); US patent 2,051,189 (H. M. Wagner, filed 1935, issued
  1936). Sources disagree on credit (DuMont's concept vs. RCA's commercial tube) and on the year
  (1932 invention, 1935 registration, 1936 model-year sets). It glows "bright green" (some early
  European types yellow); its dark wedge **narrows as a station is tuned in correctly**, because it
  is driven by the automatic volume control voltage, that is, **signal strength, not loudness**.
  Used in tube sets from about 1936 into the 1970s, mostly on better sets; later kin include the
  6U5, 6AF6, 6AD6, the European EM34 and EM84, and tape-recorder level indicators (Wikipedia).
- **Warm-up.** Battery-era bright-emitter tubes came on in "a small fraction of a second"; late-1920s
  and 1930s directly heated tubes in about a second; indirectly heated AC tubes, near universal in
  mains sets from the late 1930s, took "over 10 seconds" (Wikipedia). Owners' reports run 10 to 30
  seconds (Philco Phorum and similar forums). The experience: click the volume knob on, the dial
  lamp glows, a rising hum, then sound swells in.
- **Hum** came from the power supply (60 or 120 Hz) and grew as filter capacitors aged. It is part
  of the memory of the sets, and part of what restorers remove.
- **Push-button tuning.** Automatic tuning existed in some form from the late 1920s, but push buttons
  were the fashion of the 1938 model year: GE offered 18 "Touch Tuning" models for 1938, each button
  marked with a station's call letters and one marked "dial"; Philco's 1937 floor models paired
  automatic and motor tuning; *Electronics* (September 1937) announced "1938 receivers will see a new
  automatic feature-push-button tuning"; trade papers sold retrofit units in 1938 (onetuberadio.com;
  tuberadioland.com; *Electronics* and *National Radio News* scans on worldradiohistory.com). Common
  on better sets from 1938 to about 1941, less so after the war (push buttons moved to car radios).
- **What each knob did.**

  | Knob | Function | Notes |
  |---|---|---|
  | Tuning | Moves the pointer across the band, changes the station | The largest knob, usually center or right; on consoles often with a fine-tuning vernier |
  | Volume, with on/off | The first click turns the set on; further turning raises the volume | The near-universal arrangement from the 1930s; on some sets on/off was on the tone knob |
  | Tone | Bass to treble (actually a treble cut) | Cathedrals and up; many cheap 1950s sets dropped it |
  | Band switch | Broadcast, police, shortwave ("all-wave" sets from about 1933); AM/FM on postwar sets | Detented rotary switch, often with the band named on the dial in a matching color |
  | Push buttons | Preset stations, one marked "dial" for manual | 1938 to 1941 chiefly |
  | Clock knobs | Set time, alarm, and a "sleep" setting that turned the set off after a time | 1950s clock radios |

- **Grilles and cloth.** Wooden fretwork (gothic arches on cathedrals, vertical bars on tombstones,
  Deco geometry later) over a woven grille cloth, often patterned and in late-1930s sets shot with
  metallic thread; molded louvers or a perforated metal plate on plastic and transistor sets
  (collector references and reproduction-cloth suppliers; no museum source found).
- **Wear that makes it read as real.** Shellac or lacquer crazing, veneer lifting at edges, a faded
  top where the sun hit, worn finish around the knobs, a yellowed dial; Bakelite's sheen dulling to
  matte, chipped paint on painted ivory Bakelite; Catalin shrinking "approximately 4-5% within a few
  years ... resulting in numerous cracks" and yellowing "significantly when exposed to ultraviolet
  light", so its colors darken (MFA Boston, CAMEO; antiqueradio.org). **A design choice follows: a
  Catalin set drawn "as it looks today" is butterscotch and amber; drawn "as sold" it was brighter and
  more translucent.** That is an owner question (§8).

### 1.4 Which forms were popular when (for pairing with an air date)

| Air year of the episode | The form a listener most likely heard it on | Also plausible |
|---|---|---|
| 1923 to 1926 | Battery breadboard or box set with a horn | Crystal set and headphones |
| 1927 to 1931 | Single-dial cabinet set, separate speaker | Early console |
| 1931 to 1935 | Cathedral | Console |
| 1935 to 1938 | Tombstone with round dial (eye on better sets from 1936) | Console, early plastic tabletop |
| 1938 to 1941 | Console with push buttons and slide-rule dial | Streamline tabletop, chairside |
| 1942 to 1949 | Molded tabletop (Bakelite, Catalin, then plastic), wartime sets carried on | Console, radio-phonograph |
| 1950 to 1956 | Postwar plastic tabletop or clock radio | Console radio-phonograph, television replacing the console |
| 1956 to 1962 | Clock radio; transistor portable | — |

These are overlapping fashions, not hard edges: a family in 1948 might well have listened on a 1936
tombstone. Any pairing is "a set like the ones in homes that year", never "the set this was heard
on". Sources for the timing: the museum records in §1.1, the Henry Ford's *50 Years of High Design in
Home Radio* set (1937 to 1986), and Wikipedia's *Antique radio* and *Table radio*.

---

## 2. A recommended set of seven generic radios

### 2.1 Why generic archetypes, and the legal position in brief

Not legal advice; a reason for a safe default.

- **Design patents have expired.** US design patents of the period ran 14 years (35 U.S.C. 173;
  15 years from grant for applications filed since May 2015). Every radio of 1923 to 1962 is long out
  of its term.
- **Trade dress is the live risk, and the brands are not as defunct as they look.** Product-design
  trade dress is protected only with secondary meaning (*Wal-Mart Stores v. Samara Bros.*, 529 U.S.
  205 (2000)) and only if non-functional (*TrafFix Devices v. Marketing Displays*, 532 U.S. 23
  (2001); aesthetic functionality can also defeat it). The hard part: several period names are live
  trademarks today, owned or licensed by companies that sell retro reproductions of their famous
  shapes. A famous model's silhouette copied closely, especially next to a name, is the case where a
  claim of secondary meaning is most plausible.
- **Separable artwork can carry copyright.** A decorative grille pattern or dial face that could stand
  alone as a picture may be protected separately from the useful article (*Star Athletica v. Varsity
  Brands*, 580 U.S. 405 (2017)). Copying a specific model's fretwork or dial artwork is the thing to
  avoid.
- **So:** each radio is an archetype of a form, composed from features shared across many makers
  (an arched top, a window dial, three knobs), with our own proportions, our own fretwork and dial
  art, and no maker name, logo, model number, badge, call letters or station names of a real
  station. This also matches Decision 081 (names in our type, never logos) and is more honest: we
  are showing a kind of set, not claiming a particular one.

### 2.2 The seven

Names are working descriptions, not product names.

| # | Archetype | Years shown | Body and colors | Dial | Controls drawn | What makes it read as real |
|---|---|---|---|---|---|---|
| 1 | **Battery box set with horn** | 1923 to 1927 | Mahogany-stained box, black phenolic front panel with nickel screws; a separate gooseneck horn speaker | Three 0-100 engraved dials (drawn, but only one is a control: see §3.4) | One tuning dial, one rheostat-style knob, a toggle | Engraved white numerals filled in the panel, the panel's satin black against oiled wood, nickel that has dulled, fingerprints of wear on the dial edge; no glow (no dial lamp in this era) |
| 2 | **Cathedral** | 1931 to 1935 | Walnut veneer with a figured center panel and darker banding; gothic-arch fretwork over patterned cloth | Small lit window dial in a metal escutcheon | Tuning (center), volume with on/off, tone | Veneer grain running vertically up the arch, shellac sheen with fine crazing, cloth texture behind the fretwork, the window's warm glow spilling onto the wood around it |
| 3 | **Tombstone with round dial and tuning eye** | 1935 to 1938 | Two-tone veneer (dark sides, lighter face), vertical grille bars, stepped top | Round "airplane" dial under domed glass, long pointer; a tuning eye above it | Tuning, volume/on-off, tone, band switch (two positions) | The domed glass's curved highlight that moves with device tilt where allowed (§6), the green fan of the eye, the dial ring's printed bands, chips in the finish at the corners |
| 4 | **Streamline tabletop in molded plastic** | 1938 to 1948 | Rounded left end, three horizontal speed-line louvers; colorways: brown Bakelite, ivory, and one Catalin-like translucent color | Round dial at the rounded end, or a short slide-rule | Tuning, volume/on-off | Bakelite's deep glossy sheen with soft reflections, mold seams, Catalin's internal translucency and swirl, the slightly uneven color of cast resin |
| 5 | **Console with push buttons and slide-rule dial** | 1938 to 1948 | Tall walnut cabinet with book-matched veneer, Deco carving, cloth grille below | Wide slide-rule dial with stacked bands, a tuning eye | A row of five or six push buttons with blank tabs, tuning, volume/on-off, tone, band switch | The book-matched grain (mirror-image veneer leaves), the long lit dial like a city skyline at night, the push buttons' ivory caps with handwritten-looking tab cards (blank or our station names, §3) |
| 6 | **Postwar plastic clock radio** | 1950 to 1959 | Thermoplastic in ivory, turquoise, pink or charcoal, gold or chrome trim | A clock face beside a half-round tuning dial | Tuning, volume/on-off, the clock's sleep knob | The clock showing the real local time, a gloss that is shinier and thinner than Bakelite, a gold-tone grille with a fine perforated pattern, the 1950s automotive trim line |
| 7 | **Transistor portable** | 1955 to 1962 | Molded plastic front with a perforated metal grille, leatherette case and strap; red, black, ivory | Small round dial or thumbwheel window | Tuning thumbwheel, volume thumbwheel with on/off | The thumbwheels' knurled edges, the grille's perforations catching light, a small dent and scuffs on the case; no glow (no dial lamp), an earphone jack |

**Smallest useful set** if the first release must be smaller: 2, 3, 5 and 6 cover 1931 to 1959,
where most of the catalog sits (the label's dial runs 1930 to 1962), and exercise every control
type (knob, band switch, push button, eye, clock).

### 2.3 Pairing a radio with an episode

- **Default when the view is on: "Match the air date".** The episode's published air year picks the
  radio by §1.4's table (one table, in data, the same on every platform, golden-tested like
  `labelSpec`). Tonight in 19xx uses the evening's year.
- **An undated episode, a play, or a user-made ear drama never gets an era invented for it** (the
  same rule as the label's arc). It uses the radio the person picked last, else number 4 (the
  most era-neutral). No caption claims a year.
- **The person can pin one radio.** A picker of the seven (a native menu or sheet), kept on the
  device. Pinning teaches nothing false: the pin is the person's choice, not a claim.
- **Overlap years** (a 1938 episode could be 3, 4 or 5) take the earlier, more common form, a rule
  written once in the table.

---

## 3. Skeuomorphic function mapping

### 3.1 The principle

A control may be drawn as a working control only if it does a real thing the player already does,
on this platform, right now. Otherwise it is drawn as fixed trim (no affordance, not focusable, not
announced) or left off the drawing. The radio adds no verbs; it is a second face for the verbs in
§0. The standard transport stays under it, always.

### 3.2 Control by control

| Physical control | Honest mapping | Why it is honest | Not this |
|---|---|---|---|
| **Volume knob, first click = power** | **Play/pause.** Turning on: the dial lamp and tubes glow up over the real time it takes to start playing (the load and buffer), not a fixed delay. Turning off: the glow fades over about 1 s as the audio pauses (with the existing fade where one exists) | On almost every period set the power switch was on the volume knob; pause is the nearest player verb to "off", and resuming plays from the same place | An artificial 10 to 30 s warm-up before sound; "off" meaning stop-and-forget |
| **Volume knob, turning** | Where the app can set its own output level (web desktop, macOS, Android `STREAM_MUSIC`): the player's volume. Where it cannot (iOS and iPadOS apps cannot set system volume; iPhone Safari ignores `audio.volume`; tvOS volume belongs to the TV): the knob **follows** the system volume read-only, turning when the person presses the hardware buttons, and is announced as a value, not an adjustable control | A real radio's volume knob is the loudness; mirroring the real loudness is true, and the hardware buttons turning the knob is a small delight | A knob that turns and changes nothing; a private-API volume hack |
| **Tuning knob, with the dial pointer** | **Band "Episode": seek.** The dial is printed with the episode's own minutes (0, 5, 10 ... from its duration), the pointer is the playhead, turning the knob scrubs. Coarse turns move by the minute, a fine (slow) turn by seconds. **Band "Stations": change station.** The dial is printed with the names of Tonight and the genre stations (from `stations.json`, in our type), turning to a station joins it live, the pointer rests on the one playing | The tuning knob moved a pointer across a printed scale; we print our own scale truthfully. In a live slot seeking is not allowed (§4.9), so on the Stations band the knob can only change station, exactly like the real thing | Kilocycle numbers whose positions mean minutes; invented call letters or frequencies for our stations; tuning static between stations |
| **Band switch** | Two detents: **Episode** and **Stations**. On sets without a band switch (2, 4, 6, 7) the Stations band is reached from the standard UI as it is today | All-wave and AM/FM switches changed which scale the pointer read; ours changes which scale the dial shows | A third position that does nothing |
| **Tone knob** | **Level volume** (the compressor, §5.9) as a two-detent switch, "on" and "off", where Level volume exists; drawn as fixed trim where it does not (iPhone web, TV engines) | Tone shaped the sound; leveling shapes the sound. A continuous tone knob would promise an EQ the player does not have | A fake treble control |
| **Push buttons** (console) | **Presets: the genre stations**, one per button, in `stations.json` order, tabs carrying the station names in our type; the first button is "Tonight"; a button for the band "Episode" acts as the period "dial" button. Pressed button stays down (it latches, as the real mechanism did) while that station plays | Exactly what push buttons did: jump to a preset station | Buttons for back 15 / forward 30 (that is the standard transport's job, and period buttons never did it); presets the person cannot see the meaning of |
| **Magic eye** | **Signal**, from real buffer health: closed (tuned) while playing smoothly, opening as the buffer drains, wide open when stalled or offline; off when paused. Optional second mode on platforms where real audio level is available: the eye narrows with the program level, as 1950s tape-recorder eyes did | A tuning eye showed signal strength, not loudness (§1.3); buffer health is our signal. The level mode copies a real later use of the same tube, labeled as such in the code, not on screen | A random flicker; a level animation driven by nothing |
| **Dial lamp** | On while the player is playing or loading; dims when paused; warm color only | It was a power indicator | Pulsing or breathing glow (no period lamp did that, and it costs battery) |
| **Clock and sleep knob** (clock radio) | The clock shows the **real local time**. The sleep knob is the **sleep timer**: detents for the existing choices, "End of this episode" first; the knob turns back toward off as time runs down | 1950s clock radios had exactly this sleep setting | A clock showing the air date's time; a sleep knob with choices the timer does not have |
| **Speed** | Not on any period set. Stays in the standard options row | No honest physical analogue on a radio | A "speed" knob on a 1935 set |
| **Skip back 15 / forward 30, Next story, queue, Share, AirPlay/Cast, Listen Together, transcript** | Stay in the standard controls under the radio | No period control did these | — |

### 3.3 What must not be faked (the list to test against)

1. No delay is ever added to audio for effect; the warm-up glow follows the real load.
2. Nothing is mixed into the audio: no hum, crackle, static or tuning noise. The recordings carry
   their own surface noise, and added noise harms listeners who are hard of hearing. (Whether a
   purely optional "tuning sound" between stations is ever offered is an owner question, §8.)
3. The eye and the lamp are driven by real state, or are static.
4. No printed frequencies, call letters, maker names, logos or model numbers; station names and
   minutes only, from data, in our type.
5. A control that cannot act on this platform is not drawn as a control.
6. The radio never claims an episode's era it does not know, and pairing says "a set like those of
   the year", never "the set it was heard on".
7. The lock screen, widgets, CarPlay and Android Auto keep the episode's picture, never the radio.

### 3.4 Gestures and assistive input

| Input | Behavior |
|---|---|
| **Touch, rotary drag** | Angle from the knob's center (`atan2`) with a dead zone near the center; a drag that starts on a knob owns the gesture (the sheet does not scroll). Most audio software also accepts a vertical drag on a knob; offer both, so a thumb need not circle |
| **Single-pointer alternative** (WCAG 2.2, 2.5.7 Dragging Movements) | Tapping a point on the dial scale moves the pointer there (seek, or tune to that station); tapping a band position or push button selects it; the standard transport is always present. Swipes alone do not count (2.5.1) |
| **Detents and haptics** | Discrete controls (band switch, tone, sleep, push buttons) click into detents with the project's `selection` haptic (AGENTS.md taxonomy; it "always accompanies a page/segment change"); power uses `light`. Continuous seek gets a `selection` tick each minute mark, not each pixel |
| **Keyboard** (web, macOS, iPad keyboards) | Each control is focusable in reading order (power, tuning, band, tone or sleep, push buttons); arrows turn a knob (left/right or up/down), Page Up/Down a minute, Home/End the ends; Space/Enter presses a button or toggles power. The existing k / space, j, l shortcuts keep working |
| **D-pad** (tvOS, Android TV, smart-TV web) | Focus moves between controls; left/right turns the focused knob a detent (seek: 30 s per press, matching skip); select toggles power or presses a button. One focused control is lit, the rest stay dim (tvOS focus does the work) |
| **Scroll wheel and trackpad** (macOS, web desktop) | Scrolling over a focused or hovered knob turns it |
| **VoiceOver, TalkBack** | Each knob is one adjustable element: web `role="slider"` with `aria-valuetext` ("12 minutes of 29", "Station: Mystery"), the band switch a `radiogroup`, push buttons `aria-pressed`; SwiftUI `.accessibilityRepresentation { Slider }` or `.accessibilityAdjustableAction`, Compose `Modifier.semantics { progressBarRangeInfo; setProgress }`. Swipe up/down adjusts by a detent. Labels say the function ("Position", "Volume", "Station"), never the period name ("Tuning knob") alone. Decorative layers (wood, cloth, glass) are hidden from assistive tech |

---

## 4. Lessons from skeuomorphic media players

| Case | What delighted | What annoyed | Lesson for us |
|---|---|---|---|
| **Apple Podcasts reel-to-reel** (standalone app, June 2012; removed in Podcasts 1.2, March 2013) | Some users found the tape animation "charming" | Reviewers called it the prime example of excess: "why does a podcast app need a reel-to-reel?" (Gizmodo); Fortune listed it among iOS 6 irritations; the tape scrubber and "fat" buttons were replaced with controls Apple said were "easier to use" (The Next Web, iMore) | A skeuomorph that is **forced on everyone and replaces the standard control** fails. Ours is off by default, sits above the standard controls, and the knobs are an extra way in, never the only one |
| **Apple's 2013 turn to flat design** (iOS 7, June 2013) | Clarity, deference to content | NN/g found that ultra-flat interfaces lost signifiers, then argued for a middle ground ("flat 2.0"): texture and depth that tell you what is clickable | Depth and realism are fine when they **signal function** (a knob looks turnable because it is). Realism with no function is decoration that confuses |
| **Teenage Engineering** (hardware and on-screen UIs) | Color-coded encoders that map one-to-one to on-screen values; physical controls that are clearly physical | Reviewers note the graphics can obscure what a control does (MusicRadar); critics call the minimalism toy-like | **One control, one meaning, everywhere.** A knob that changes its meaning by context must show the new meaning (our band switch reprints the dial, so the meaning is visible) |
| **Audio-software knobs on touch screens** (amp and synth apps) | The beauty of the objects | Small knobs are hard to turn with a finger; circular drags fight the scroll view; VoiceOver often sees an unlabeled image | Big hit areas (44 pt / 48 dp at least, larger than the drawn knob), vertical-drag alternative, real adjustable semantics |
| **Retro radio and tuner apps in general** | Ambient pleasure on a nightstand or a TV | Fake static, fake warm-up waits, and dials that do not correspond to anything | The honesty list in §3.3 |

Accessibility failures that recur in these designs, all avoidable: knobs not reachable by keyboard
or switch control; values not announced; motion that cannot be turned off; low-contrast engraved
text as the only label; drag-only operation. Our answer to each is §3.4 and §6.

---

## 5. Building it on each platform

### 5.1 The options compared

| Approach | Fidelity | Cost per radio | Size | One source across platforms? | Accessibility | Verdict |
|---|---|---|---|---|---|---|
| **Layered vector art defined in data + a few generated texture tiles, drawn natively** | High at any size; realism comes from layered gradients, specular highlights and texture | Medium (a spec per radio) | ~10-20 KB spec per radio + ~60-120 KB of shared tiles | **Yes**: the spec is data, like `art.label`; each stack draws it natively | Each control is a real native view | **Recommended** |
| Photographs of real radios | Highest, but only of real, specific models | Low to draw, high in rights work | 100-500 KB per radio per resolution | Yes (images) | Controls must be overlaid on a picture; knobs cannot turn convincingly | No: copies a specific model's trade dress, museum photos carry their own rights, and turning knobs in a photo looks wrong |
| 3D (RealityKit / SceneKit / three.js) | High, with real lighting | Very high (modeling, materials) | 1-5 MB per radio | No: three engines, and the web has no build step (a three.js dependency is a large exception to the vanilla stack) | Hard; hit-testing 3D knobs for assistive tech is custom work | No, for this feature |
| Fully procedural shaders (wood, cloth computed per pixel) | High where shaders run | Medium | Tiny | Partly: AGSL needs API 33 (our floor is 29), WebGL is a second web stack | Neutral | Use only for live effects (glow, glass), with fallbacks |

### 5.2 The recommended art pipeline

1. **One data file of radios**, beside the tokens: a `radios` group (in `design-tokens.json` under
   `art`, or its own `design-radios.json` if it grows past what the tokens generator should carry).
   For each radio: a viewBox, layers in order (body paths, veneer panels with grain direction,
   fretwork paths, grille-cloth area, dial face with printed-scale geometry, glass, knobs, lamp,
   eye), each layer's material by name (`walnut`, `bakelite-brown`, `catalin-amber`, `cloth-weave`,
   `nickel`, `gold-trim`), and each control's kind (knob, switch with detent angles, push button,
   eye, clock), position, hit radius, and the verb it maps to (§3.2).
2. **Materials in the same file**: base color references (never new hues outside the tokens'
   groups), gradient stops for sheen, specular highlight shape and strength, and which texture tile
   it uses.
3. **Textures we generate ourselves**: a build tool (alongside `tools/design_tokens.mjs`) renders
   three or four small seamless tiles from fixed seeds (wood grain, grille-cloth weave, a fine noise
   for Bakelite and dust, a crazing pattern) to WebP and PNG. Our own procedural output has no
   license question, and every platform ships identical bitmaps.
4. **A pure `radioSpec(radioId, state)`** in JS, Swift and Kotlin: from the published state
   (position, duration, playing, buffer health, band, station index, sleep remaining, system volume)
   it returns pointer position, knob angles, lamp level, eye angle, and which push button is down,
   with goldens on all three stacks (`cross-platform-determinism`), and the pairing table (§2.3).
   Drawing stays native.
5. **Size budget**: specs under 20 KB each, tiles under 120 KB total, so the full set is under
   about 300 KB. On the web it is fetched only when the view is turned on (service-worker cached
   after). On Apple and Android it ships in the bundle only if it stays under the B33 budget;
   otherwise it is fetched on first use like the better voices (owner question, §8).

**Textures from outside, only if our own look fake.** ambientCG's assets are CC0 1.0, covering files
and previews, no attribution required (docs.ambientcg.com/license); Poly Haven's textures are also
CC0. Either would do for a wood or cloth tile, recorded in `credits/` with the asset id. Museum
photographs are not used for UI textures even where the catalog's image rule would allow them
(owner 2026-11-21: "an image is used unless its record marks a restriction" governs catalog art,
not chrome), because a texture lifted from a photographed radio carries that model's look.

### 5.3 Per platform

| Platform | Body (static, drawn once and cached) | Live parts | Shaders | Notes |
|---|---|---|---|---|
| **Web** (vanilla, no build step) | Inline SVG from the spec, texture tiles as `<pattern>` fills; gradients and `feSpecularLighting`/`feTurbulence` only where cheap | Knobs are SVG groups rotated by CSS custom properties (`--angle`) with `transform` transitions; the eye a clipped SVG fan; the lamp a radial gradient whose opacity follows state | None needed. WebGL rejected (a second rendering stack for a glow) | `prefers-reduced-motion`, `prefers-contrast`, `prefers-color-scheme`, `document.hidden` pauses all updates. Real controls are `<input type="range">`-backed or `role="slider"` elements laid over the drawing for semantics. Audio level for the eye's optional level mode: an `AnalyserNode` on the existing §5.9 graph where it exists (not on iPhone/iPad or TVs; signal mode everywhere) |
| **iOS, iPadOS, macOS** (SwiftUI) | `Canvas` (or `Shape` paths) from the spec, cached with `drawingGroup()` | Knobs as separate views with `.rotationEffect`; eye and lamp as small views | `colorEffect` for the warm lamp bloom and `layerEffect` for the dial glass's moving highlight (iOS 17+, within our iOS 18 floor); `MeshGradient` (iOS 18 / macOS 15) for Bakelite and Catalin sheen | `.sensoryFeedback(.selection)`; `accessibilityReduceMotion`; `isLowPowerModeEnabled` stops the eye. Volume follows `AVAudioSession.outputVolume` (KVO) on iOS and iPadOS, where the app cannot set it. Level mode: an `MTAudioProcessingTap` on the `AVPlayerItem`'s audio mix (works for progressive MP3, which archive.org serves; not for HLS; verify under AirPlay). Mac: pointer hover, scroll wheel turns knobs, keyboard focus ring |
| **tvOS** (ten-foot) | Same SwiftUI drawing, larger: the radio fills the art area | One focused control at a time, lifted and lit; D-pad left/right turns it | Same as iOS | The TV is lean-back: the radio here is mostly to look at. Play/pause on the remote toggles power. No volume knob control (the TV owns volume). 29 pt text floor applies to any printed scale that carries meaning; the dial's minutes are announced, and the standard progress line stays |
| **Android, Android TV** (Compose) | `Canvas`/`DrawScope` paths with `drawWithCache` | Knobs with `graphicsLayer { rotationZ }` | AGSL `RuntimeShader` via `ShaderBrush` on API 33+ for glow and glass; on API 29-32 plain radial and linear gradients (the look loses only the bloom) | Haptics through the project's taxonomy mapping (`CLOCK_TICK` style ticks). Level mode: a Media3 `TeeAudioProcessor` in the ExoPlayer audio sink, which reads our own decoded audio and needs no permission; **not** `android.media.audiofx.Visualizer`, which requires `RECORD_AUDIO`. Volume knob sets `STREAM_MUSIC` through `AudioManager` |
| **Smart-TV web** (webOS, Tizen) | The web SVG, with filters off | Discrete D-pad steps, no transitions | None | TV browsers are slow at SVG filters; draw flat gradients there |
| **Roku** | — | — | — | Out of scope for a first pass (posters only); a 🚫 or ⏳ cell in PARITY.md with the reason |
| **CarPlay, Android Auto** | Never | — | — | Driver distraction, and templates only |

---

## 6. Accessibility, motion, power, and every player state

### 6.1 Settings that change the drawing

| Setting | Radio behavior |
|---|---|
| **Reduce motion** | Pointer and knobs jump to their positions (no sweep), the lamp switches on and off without a fade, the eye shows only open/closed, no glass highlight moving with tilt |
| **Increase contrast / forced colors** | Printed scale and pointer in full-contrast ink on a plain dial; glow and texture reduced; focus rings thicker. In Windows-style forced colors (web), the radio falls back to the picture window (the standard view) |
| **Dark mode** | The radios are objects, not themes: they keep their materials and are drawn as in a dim room (darker ambient, the lamp glow more visible). The surface around them follows the tokens. Never invert wood or Bakelite |
| **Low Power Mode / battery saver / screen off / app backgrounded** | Nothing animates: the lamp is a steady state, the eye stops updating (shows its last state), no shader runs per frame. Updates arrive only on state changes (play, pause, buffer change, a seek, once a second for the pointer at most, and only while visible) |
| **Larger text** | The radio scales with the window; the essential facts (title, event line, time) are in the standard text under it, so nothing important lives only in the drawing |

**Battery rule:** no continuously animated glow. The lamp's warmth is a static gradient; the only
time-driven animations are the power-on fade (under 1 s) and the eye's level mode (at most 15 Hz,
only while playing, visible and not in a power-saving mode).

### 6.2 Every player state

| State | Lamp | Eye | Pointer and knobs | Standard UI |
|---|---|---|---|---|
| **Idle (nothing loaded)** | Off | Off | Pointer at 0 | Unchanged |
| **Loading** (first play) | Warms up over the real load time | Wide open, closing as the buffer fills | At the resume position | Unchanged spinner or state |
| **Playing** | Steady warm | Closed (signal) or following level | Pointer moves with the playhead (once a second at most) | Unchanged |
| **Buffering / stalled** | Steady | Opens with the drain, wide when stalled | Pointer holds | Unchanged (the radio is never the only signal) |
| **Paused** | Fades off | Off | Holds position; power knob in the off detent | Unchanged |
| **Error** | Off | Off | Holds | The standard error banner and `error` haptic, exactly as today |
| **Offline** | Off, or steady if the audio is still playing from buffer | Wide open when the buffer runs out | Holds | The standard offline state |
| **Live broadcast evening** (Tonight, a genre station) | Steady | Signal | Band switch shows Stations; pointer on the station playing; tuning changes station; **no seeking** (a live slot follows its clock) | "Listening live" as today; a pause ends listening live, as today |
| **Sleep timer running** | Steady; during the 10 s fade the lamp dims with the volume | Signal | The clock radio's sleep knob turns back as time runs down | Unchanged |
| **Episode with no date** | — | — | The person's last radio, else the neutral tabletop; no era claimed | Unchanged |
| **A play's listen-through, a user-made ear drama** | As playing | Signal | Same radio rules; no era | Unchanged |
| **Listen Together guest** | Follows the host's state | Signal | Knobs that the guest cannot use (the host owns transport) are not adjustable, announced as values | "The transport is the host's" as today |
| **AirPlay / Cast to another speaker** | Follows state | Signal from the local player where known, else static closed | Volume knob not drawn as a control (the receiver owns volume) | Unchanged |

---

## 7. Learning orientation (`learning-orientation-design`)

- **Should it exist?** Yes, if it does what a picture cannot: it shows how people of the time
  listened, set by the episode's own year. Without the date pairing it is decoration.
- **Who does it touch?** Listeners; also collectors, restorers and museums whose photographs and
  knowledge we draw on (we copy none of their images and cite their records here), and the holders of
  live trademarks on old radio names (we use none).
- **What will people learn?** That a 1933 drama was heard on a set with a small lit window and a
  1953 one on a plastic clock radio; that a tuning eye showed signal; that stations were presets on
  push buttons. **What might they stop learning?** Nothing in the standard view is removed. The risk
  is false history (a wrong set for a year), which §1.4 and §2.3 guard against.
- **The four questions.** Deepens understanding: yes, if paired by year and honest about controls.
  Invites participation: modestly, through pinning a radio and tuning between stations by hand.
  Supports agency: every knob is a real control, the standard ones remain. Clarity over cleverness:
  a vector drawing and a mapping table, not a 3D engine.
- **The strongest case against:** it is a beautiful distraction on the screen most used at bedtime,
  and seven drawn objects on five platforms is a large maintenance surface. Answer: off by default,
  one data file and one spec function shared by all, and a smallest first set of four.

---

## 8. Recommendation

**The set.** The seven archetypes of §2.2; first release the four that cover 1931 to 1959 (cathedral,
tombstone with eye, push-button console, clock radio), then the tabletop, the 1920s box set and the
transistor portable.

**The art.** One data file of layered vector radios plus three or four seamless texture tiles we
generate ourselves from seeds, a pure `radioSpec()` with goldens on JS, Swift and Kotlin, and native
drawing (SVG; SwiftUI `Canvas` with `colorEffect`/`layerEffect`/`MeshGradient`; Compose `Canvas`
with AGSL on API 33+ and gradients below). Under about 300 KB for the whole set. No photographs of
real radios, no 3D, no maker names or logos.

**The mapping.** Volume knob's click = play/pause (glow follows the real load), turning = volume
where the app can set it, else it follows the system volume; tuning knob = seek on a dial printed
in the episode's minutes (band Episode), or change station on a dial printed with our station names
(band Stations, live, no seeking); band switch = Episode/Stations; tone = Level volume on/off; push
buttons = Tonight and the genre stations; eye = signal (buffer health), optionally program level;
clock radio's sleep knob = the sleep timer. Speed, skip, queue, Share, AirPlay/Cast, Listen Together
and transcript stay in the standard controls under the radio.

**The switch.** Off by default. One toggle, kept on the device: **"Radio" in Now Playing's options
row** (beside the other per-listening options; selecting it swaps the picture window for the radio)
and the same preference in **Library's preferences foot**, since Library is the settings home. With
it on, a small picker (a native menu) offers "Match the air date" (default) or one of the seven.

**Build order.** (1) Spec and pairing table in data, `radioSpec()` with goldens; (2) **web** (fast to
observe, `tools/web_fit_nowplaying.py` extended to the radio at 320-430 px, Node-shim pixel checks),
one radio first, then the first four; (3) **Apple** (iOS, iPadOS, macOS, then tvOS); (4) **Android**,
then Android TV; (5) smart-TV web. PARITY.md gets a "Period radios" row; WEB-DESIGN §6.4 and the
iOS, macOS, tvOS and Android design docs get the rule first (`binding-design-doc-discipline`), and a
DECISIONS.md entry records the honesty list of §3.3.

### Questions only the owner can decide

1. **Pairing**: match the air date automatically (recommended) with a pin, or always the person's
   pick?
2. **Catalin colors**: drawn as sold (bright, translucent) or as they look today (amber, aged)? The
   same question for wear in general: showroom-new radios, or loved and worn ones?
3. **Sound**: nothing added to the audio (recommended), or an optional power-on hum and tuning
   sound between stations, separate from the program audio and off by default?
4. **How many in the first release**: four (recommended) or all seven, and is the 1920s box set in
   at all (its catalog share is small)?
5. **Where the switch lives**: Now Playing's options row plus Library's preferences foot
   (recommended), or one of the two?
6. **Size**: bundle the radios in the Apple and Android apps (about 300 KB), or fetch on first use
   like the better voices?
7. **TV**: on Apple TV and Google TV, should the radio be the default ambient view when the view is
   on, filling the screen while an episode plays?

---

## Sources

Museum collections
- Smithsonian NMAH, a cathedral receiver ca. 1933: https://www.si.edu/object/philco-model-16b-cathedral-radio:nmah_714028
- Smithsonian NMAH, a "tombstone" receiver, 1937 model year: https://si.edu/object/philco-model-37-620-tombstone-radio-receiver%3Anmah_713413
- Smithsonian NMAH, the first commercial transistor radio (1954): https://www.si.edu/object/nmah_713528
- Smithsonian Magazine, "The Transistor Radio Launches the Portable Electronic Age": https://www.smithsonianmag.com/smithsonian-institution/the-transistor-radio-launches-the-portable-electronic-age-110761753/
- Computer History Museum, transistor radio 1954: https://www.computerhistory.org/revolution/artifact/273/1373
- The Henry Ford, *50 Years of High Design in Home Radio*: https://www.thehenryford.org/collections/explore/sets/detail/50-years-of-high-design-in-home-radio
- The Henry Ford, a 1924-25 cabinet receiver: https://www.thehenryford.org/collections/explore/artifact/109746
- The Henry Ford, a 1957 clock radio: https://www.thehenryford.org/collections-and-research/digital-collections/artifact/73213
- Cooper Hewitt, "Radio in the Round" (2019): https://www.cooperhewitt.org/2019/04/17/radio-in-the-round/
- Cooper Hewitt, Teague's 1934 mirrored-glass table radio: https://si.edu/object/model-566-bluebird-radio:chndm_2018-22-1 ; 1936 model: https://collection.cooperhewitt.org/objects/68814023
- LACMA, a 1935 mirrored-glass console: https://collections.lacma.org/object/167542
- High Museum of Art, the same design: https://high.org/collection/nocturne-radio/
- Brooklyn Museum, a streamlined table radio c. 1936: https://www.brooklynmuseum.org/objects/1679
- Science Museum Group, Ekco round Bakelite receivers (1932, 1935, 1946): https://collection.sciencemuseumgroup.org.uk/objects/co34543/ekco-sh25-radio-in-phenoilc-plastic-case-1932 ; https://collection.sciencemuseumgroup.org.uk/objects/co34542 ; https://collection.sciencemuseumgroup.org.uk/objects/co35702/ekco-ad75-radio-receiver-1946 ; https://collection.sciencemuseumgroup.org.uk/objects/co8356281/ekco-ad65-radio-receiver
- V&A, the Wells Coates round radio: https://collections.vam.ac.uk/item/O22790/ekco-ad-65-radio-coates-wells
- Hood Museum (Dartmouth), a 1935 cathedral: https://hoodmuseum.dartmouth.edu/objects/2007.1.19
- Tempe History Museum, cathedral radio record: https://emuseum.tempe.gov/objects/26705/radio-cathedral
- Philadelphia History Museum, a 1923 breadboard: https://philadelphiaencyclopedia.org/archive/artifact-atwater-kent-radio/
- Vermont Historical Society, a 1923 board set: https://hub.catalogit.app/vermont-historical-society/folder/entry/abb56630-89a6-11ea-9760-cfd273e2ec6c
- SFO Museum, radio exhibition (Catalin dates): https://www.sfomuseum.org/exhibitions/radio/gallery
- MFA Boston CAMEO, Catalin (shrinkage, yellowing): https://cameo.mfa.org/wiki/Catalin
- TCNJ Sarnoff collection, the magic eye: https://davidsarnoff.tcnj.edu/?p=1272
- Museum of Technology (UK), 6E5 registration date: https://www.museumoftechnology.org.uk/objects/_expand.php?key=1085

Radio-history references and period scans
- Wikipedia, *Antique radio*: https://en.wikipedia.org/wiki/Antique_radio
- Wikipedia, *Magic eye tube*: https://en.wikipedia.org/wiki/Magic_eye_tube
- Wikipedia, *Catalin*: https://en.wikipedia.org/wiki/Catalin
- Wikipedia, *Table radio*: https://en.wikipedia.org/wiki/Table_radio
- Wikipedia, *Regency TR-1*: https://en.wikipedia.org/wiki/Regency_TR-1
- radiomuseum.org, 6E5: https://www.radiomuseum.org/tubes/tube_6e5.html ; cathedral to tombstone versions: https://www.radiomuseum.org/r/philco_37_60.html ; slide-rule dial units: https://www.radiomuseum.org/r/crowe_slide_rule_dial_9.html
- US patent 2,051,189, tuning indicator tube (via Wikipedia's citation); US patent 1,734,553, sliding-pointer dial: https://patents.google.com/patent/US1734553
- GE Touch Tuning, 1937-38: https://onetuberadio.com/2017/09/27/ge-touch-tuning-1937/
- Automatic tuning and AFC history: https://www.tuberadioland.com/automatic_tuning_and_AFC.html
- *Electronics*, September 1937 (push-button tuning): https://www.worldradiohistory.com/Archive-Electronics/30s/Electronics-1937-09.pdf
- *National Radio News*, June 1938: https://www.worldradiohistory.com/Archive-National-Radio-News/NRN-1938-06-07.pdf
- *Radio-Craft*, "Design problems of tuning dials", September 1935: https://www.rfcafe.com/references/radio-craft/design-problems-tuning-dials-radio-craft-september-1935.htm
- Wolff and Jacobson, *Radio from 1927 to 1942* (1987): https://worldradiohistory.com/Bookshelf/History/Radio-from-1927-to-1942-Wolff-Jacobson-1987.pdf
- McMahon, *A Flick of the Switch 1930-1950* (1975): https://worldradiohistory.com/Bookshelf/Radio-Programming/A-Flick-of-the-Switch-1930-1950-McMahon-1975.pdf
- Douglas, *Radio Manufacturers of the 1920's* (1988): https://www.worldradiohistory.com/BOOKSHELF-ARH/History/Radio-Manufacturers-of-the-1920's-Douglas-1988.pdf
- Schiffer, *The Portable Radio in American Life* (1991): https://www.worldradiohistory.com/BOOKSHELF-ARH/History/The-Portable-Radio-In-American-Life-Schiffer-1991.pdf
- Philco Phorum, warm-up times: https://philcoradio.com/phorum/showthread.php?tid=3686
- antiqueradio.org, plastic and clock radios: https://antiqueradio.org/plastics.htm ; https://antiqueradio.org/ge05.htm
- Collector books referred to (not read for this note): Stein, *Cathedral & Tombstone Radios*; Bunis, *Collector's Guide to Antique Radios*

Skeuomorphism and players
- Gizmodo on the Podcasts reel-to-reel removal: https://gizmodo.com/apples-podcasts-app-no-longer-has-horrible-reel-to-reel-5991798
- The Next Web, Podcasts update (March 2013): https://thenextweb.com/news/apple-updates-podcasts-app-with-custom-stations-on-the-go-playlists-and-less-skeuomorphic-design
- iMore, iOS 6 Podcasts review: https://www.imore.com/ios-6-apple-podcast-app-review
- Fortune, iOS 6 disappointments: https://fortune.com/2012/10/04/maps-isnt-the-only-disaster-in-ios-6
- A user's defense of the reels: https://morrick.me/archives/6183
- NN/g, Skeuomorphism: https://www.nngroup.com/articles/skeuomorphism/
- Teenage Engineering design commentary: https://blakecrosley.com/guides/design/teenage-engineering ; https://boingboing.net/2013/11/07/op-1-portable-synthesizer-by-t.html ; https://musicradar.com/reviews/teenage-engineering-op-1

Law (not legal advice)
- *Wal-Mart Stores v. Samara Bros.*, 529 U.S. 205 (2000): https://www.law.cornell.edu/supremecourt/text/99-150
- Finnegan, a guide to trade dress in the US: https://www.finnegan.com/en/insights/articles/a-guide-to-trade-dress-in-the-united-states.html
- *TrafFix Devices v. Marketing Displays*, 532 U.S. 23 (2001); *Star Athletica v. Varsity Brands*, 580 U.S. 405 (2017); 35 U.S.C. 173 (design patent term)

Platform documentation
- SwiftUI `Shader`: https://developer.apple.com/documentation/swiftui/shader ; `colorEffect`: https://developer.apple.com/documentation/swiftui/view/coloreffect(_:isenabled:)
- SwiftUI `MeshGradient`: https://developer.apple.com/documentation/swiftui/meshgradient
- Android AGSL: https://developer.android.com/develop/ui/views/graphics/agsl ; using AGSL: https://developer.android.com/develop/ui/views/graphics/agsl/using-agsl ; `RuntimeShader`: https://developer.android.com/reference/android/graphics/RuntimeShader
- Compose brushes and shaders: https://developer.android.com/develop/ui/compose/graphics/draw/brush
- WCAG 2.2, Understanding 2.5.7 Dragging Movements: https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements

Textures
- ambientCG license (CC0 1.0): https://docs.ambientcg.com/license
- Poly Haven (CC0): https://polyhaven.com/license

### Gaps and where sources disagree

- **Magic eye**: 1932 (DuMont's invention) vs 1935 (RCA registration) vs 1936 (first model-year
  sets); credit is split between DuMont and RCA's Wagner.
- **Catalin**: developed 1926 (CAMEO) or 1927 (Wikipedia, when the Bakelite patent expired); radios
  mid-1930s to late 1940s.
- **First transistor radio on sale**: 18 October 1954 (Smithsonian) vs announced then and sold from
  1 November 1954 (Wikipedia); 100,000 or 150,000 sold.
- **Slide-rule and airplane dials**: no source found gives a first year; the dates in §1.2 are the
  usual collector dating. Read Wolff and Jacobson and period *Radio-Craft* issues before drawing a
  dial claimed for a year.
- **Chairside sets, grille cloth and dial lamps**: collector and supplier knowledge only; no museum
  record found.
- **Warm-up time**: 10 s (Wikipedia, indirectly heated tubes) vs owners' 20 to 30 s.
- **Not verified**: the AM band's 1941 extension and FM's 1945 move are stated from general radio
  history; `MTAudioProcessingTap` behavior during AirPlay; whether the Siri Remote's circular
  clickpad gesture is available to apps.
