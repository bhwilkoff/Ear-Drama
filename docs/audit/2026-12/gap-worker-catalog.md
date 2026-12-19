# Gap pass: the Worker and the catalog as a listener sees it (2026-12-19)

Scope: Part A, `worker/src` (every file read except `castable-manifest.json`, `plays-castable.js`, `plays-manifest.js`, `read-protocol.js`, `room-protocol.js`, `sync.js` body, `take-relay.js` body, the second half of `read-rooms.js`), `worker/wrangler.toml`, `docs/WORKER.md` (grepped), Decisions 097 to 100, `git show fa97cc71`. Part B, the live published catalog at https://eardrama.org/data/ fetched 2026-12-19 (generatedAt 2026-12-19T15:19Z): all 4,841 series files and the series index (every series, 73,630 episodes), 340 episode detail rows, 40 audio HEAD requests. The local `catalog/out/web` copy is stale (Oct 23, 624 series) and was not used. Network used: GETs and HEADs only, one honest User-Agent, one request per second for audio.

## Flow map

Worker routes in the order a person meets them (index.js `route()`), with auth and the limiter that guards each.

| Route | Auth | Limiter | File |
|---|---|---|---|
| GET /v1/health | none | EVERY_IP 600/min | index.js |
| POST /v1/auth/apple, /google, /refresh | provider id_token / refresh token | AUTH 30/min per IP | auth.js |
| POST /v1/takedown (form) | none, honeypot field `website` | TAKEDOWN 3/min per IP | takedown.js |
| /v1/takedown/cases[/ref], /v1/operator/* | GitHub OIDC, one workflow each | EVERY_IP only | github-oidc.js, plays-retention.js |
| /v1/read/* (read rooms, sockets, polls, pairs, take inbox) | room member key `x-read-key`; class rooms by teacher token / seat key | READ_IP 3000, READ_JOIN 60, READ_MEMBER 120, READ_CREATE 10 | read-rooms.js |
| /v1/rooms/* (Listen Together) | member key | ROOM 300, ROOM_JOIN 20, ROOM_CREATE 10, ROOM_MEMBER 60 | rooms.js |
| GET /v1/plays/finished, /finished/:id, /open/invite[/script] | none (`x-invite` header) | OPEN_READ 60/min per IP | plays-open.js |
| /v1/plays/seat/* (a class's students, no account) | `x-seat-key`; list/claim by class code | SEAT_JOIN 60 per IP, SEAT 120 per seat | plays-seats.js |
| /v1/plays/* (consent, invites, productions, parts, takes, publish, reports, blocks, classes) | bearer access token | USER 120/min per user, PLAY_UPLOAD 30, PLAY_JOIN 20 | plays.js and siblings |
| /v1/account, DELETE /v1/account, /v1/sync, /v1/auth/signout | bearer | USER 120/min | account.js, sync.js |
| cron `23 * * * *` and `*/5 * * * *` | n/a | n/a | index.js `scheduled` |

Catalog surfaces a listener meets: Home shelves (`index/listen.json`), Search (`index/series.json`, `search/*`), a series page (`series/<key>.json`), an episode page (`episodes/<shard>.json`, 4,096 shards by FNV-1a of the id), a person page (`people/*`).

## Findings

Ranked, most severe first. Counts come from the live files unless noted. "Pipeline file" names where the fix belongs.

### CT-01 [blocker] Most of the "shows" are single uploads, and most of the catalog has no date
Surface: Search and Browse (series index), every series page.
Where: `index/series.json` (4,841 rows). 2,879 series (59%) have exactly one episode; 3,086 (64%) have every episode undated; 1,644 (34%) have no genre; 3,890 (80%) have no network; 31,334 of 73,630 episodes (43%) have no date; 22,721 (31%) no episode number. Examples: `100bydonaldineenandjimmyeadie`, `15of18circelargefile` ("15 of 18 Circe Large File"), `dec8my`.
What a listener experiences: a list of about 4,800 programs of which about 2,900 are one file each, named for an upload, with no date, network, cast or genre, ordered by nothing a person can read. The first screen of Search is a wall of archive.org item titles.
Why wrong: Decision 032 ("a grab bag of uploads isn't a series"), 025 ("no context means withheld"). The sister app's audit class "junk or uploader-style titles" is here at catalog scale, not as stray rows.
Fix: pipeline `catalog/tools/build_projection.py` (`split_productions`) and `display_text.py`: a single undated upload with no genre, no network and no credits is not a series. Either withhold it (kept in the research database with a reason code, as 026 does) or file it under one honest "Single recordings" shelf that is not in the series count. Gate by the existing evidence classes, never by a list of ids.
Confidence: certain (counts), the policy call is the owner's (catalog/DECISIONS.md 026, skill §11).

### CT-02 [blocker] Undated, plainly modern recordings are shown as "No rights claim known"
Surface: series and episode pages, Search.
Where: 2,473 non-LibriVox series (11,502 episodes) have no date at all and are all `unclaimed` / `rec_orphan_unclaimed`. Modern examples inside them: `michaelfraynskios` (Michael Frayn, "Skios"), `serpentsbackbyianrankin` (Ian Rankin), `afternoondrama*` (BBC Radio 4 Afternoon Drama, five series), `jimmycraineandthebraincovid` (name says COVID), `suspenseproject15brotherjohn` (title says 2025), `podcastx`, `jasonexplanation` (2003), `fantastic41975` ("Fantastic 4 (1975)", 13 episodes), `thunderbirdsminialbumma107` and its siblings (Century 21 records).
Why wrong: `catalog/DECISIONS.md` 001 keeps a recording only if it is a pre-1972 recording with no claim; an undated recording of a living author's BBC drama is not shown to be pre-1972, and the skill's rule is that a reviewer's reasoned judgment ("this is modern") hides it until identified (`likely_modern`). The post-1972 filter works only where a date exists (the latest dated episode in the catalog is 1972-02-11, correct), so undated is the hole.
Fix: `catalog/tools/audit_audio_rights.py` `judge()`: an undated item whose metadata or title carries a modern marker (a year 1972 or later, COVID, podcast, "BBC Radio 4", "Afternoon Drama", a living-author Name-Title pattern, an `otrr`-less upload from 2000 or later) gets a `hold_undated_modern` state, not `keep_unclaimed`. Add `catalog/editorial/likely_modern.json {id: reason}` for the reviewed ones, with a control test in `catalog/tests/test_audio_rights.py` (undated modern marker hides; undated 1940s drama with a network stays).
Confidence: certain for the named ids; the class size is suspect until a reviewer samples it.

### CT-03 [major] The same broadcast appears twice, under two titles or two dates
Surface: series page episode list, "most downloaded" shelf, Play.
Where: 524 (series, date) pairs hold two episodes (1,048 episodes). Examples: `adventuresofsuperman|1940-02-26`, `greatgildersleeve|1942-06-14` (num 42 appears as "Gildy Produces a Play" and, from `ggseason01`, as "Summer Theater"), `commandperformance|1942-03-01` and `commandperformance|1942-03-08` (the latter titled "Command Performance Ep0001 ...", the same ep 1). `dracula` holds four episodes of one 1938-07-11 Mercury broadcast ("Dracula, July 11, 1938", "Dracula Radio Play", "Mercury Theater Dracula"). 321 series have repeated titles (3,886 extra rows; `goldbergs` 284, `suspense` 157, `magicisland` 100, `dragnet` 94); 228 series repeat an episode number (`goldbergs` 317, `greatgildersleeve` 261).
Why wrong: Decision 031 ("one broadcast in one place, every copy labeled"): copies belong in `recordings`, not as extra episodes. A listener sees "The First Client" twice in Let George Do It.
Fix: `display_text.same_broadcasts` / `build_projection` fold: widen the key from "same date and title of 6+ letters" to "same date and same series run" when a title differs only by a source prefix, an `Ep####` code or a rehearsal/audition marker; two ids of one date inside one series with the same `num` fold unconditionally.
Confidence: certain.

### CT-04 [major] A series' date range disagrees with its own episodes, and 29 series collapse to one date
Surface: series card and series header ("1940 to 1988").
Where: 68 series have `first`/`last` in the index that differ from the min/max of the episode dates in their own file: `adventuresofsuperman` 1940-02-12..1988-06-05 against episodes ending 1950-11-23; `adventuresofnerowolfe` to 1982 against 1951; `adventuresofphilipmarlowe` to 1977 against 1951; `innersanctummysteries` to 1999-01-05; `93khjlosangeles`; `acrossthedial`. 29 series with more than 5 episodes have every episode on one date: `lightningjim` (44 episodes, all 1938-10-18), `twilightzone` (111, 1961-09-29), `standardschoolbroadcast` (42, 1966-12-25), `whitecoolies` (53), `crossroads` (9), `castleplayhouse` (34).
Why wrong: the range advertises episodes the app does not serve (probably rights-hidden ones counted before the hide), and a collapsed date is an upload date read as a broadcast date, which Decision 016 and the internet-archive-source skill (§3) forbid.
Fix: `build_projection.py` series-row builder: compute `first`/`last`/`years` from the episodes actually written to the shard, after the rights hide. `otr_parse.is_upload_stamp` extended: when more than half of a series' episodes share one date, drop the date source and mark them undated.
Confidence: certain.

### CT-05 [major] One show under several names and keys
Surface: Search results, Browse.
Where: 12 display names are held by 26 series: `lightsout`, `lightsout1945`, `lightsoutundated` (all "Lights Out"); `chanduthemagician`, `chanduthemagician1932`, `chanduthemagicianundated`; `tarzan` and `tarzanundated`; `sherlockholmes` and `sherlockholmes1932`; `hobbit` and `01thehobbit`; `noelcowardhayfever`/`09anoelcowardhayfever`; `noelcowardprivatelives`/`11noelcowardprivatelives`; `bergenandmccarthy` and `bergenandmccarthybitsandpiecesreel`; `monkeyspaw` and `librivox933`. The three `*undated` keys are the pipeline's own split of dated and undated episodes, shown to the listener as three programs of one name.
Why wrong: Decision 031, 035. Two cards both titled "Lights Out" cannot be told apart.
Fix: `build_projection.split_productions`: an undated remainder of a series stays inside it (shown last, "Undated"), never its own key. A leading catalog number (`01`, `09a`, `11`) is stripped from the key and name by `clean_series_name` (028 already names this class).
Confidence: certain.

### CT-06 [major] Pictures that are film or TV stills, or of the wrong person
Surface: series header art, Search rows, Home shelves.
Where: of 319 series pictures, 39 are filenames of film or television stills of the person (`Dean_Jagger_in_Dangerous_Number_trailer.jpg` for `bennetts`; `Paul_Frees_in_Suddenly_(1954).jpg` for `escape`; `Irene_Tedrow_in_One_Step_Beyond_(The_Lovers).jpg` for `meetcorlissarcher`; `Sheldon_Leonard_in_Another_Thin_Man_trailer.jpg` for `meetmeatparkys`; `Willis_Bouchey_in_Suddenly.jpg` for `captainmidnight`; `In_a_Lonely_Place_-_trailer_-_10_-_Frank_Lovejoy.png` for `nightbeat`). 35 more show the person 8 or more years after the show ended (`Charles_Kuralt_1976...` for `americanadventure` 1955-56; `Mason_Adams_Lou_Grant_1977` for `gasolinealley`; `Barney_Phillips_"The_Betty_White_Show"_(1977 ...)` for `darkventure`). Plausibly the wrong subject: `spikejones` is led by `Tony_Romano_1944` (a guitarist, not Spike Jones); `cbsnews` by Arthur Godfrey; `mysteryhouse` by `Meet_the_Meeks_cast_1947.jpg` (another show's cast); `walterwinchell` by a photo that is of W.C. Fields with Winchell; `fourstarplayhouse` by Rosalind Russell.
Why wrong: Decision 040 and 017 keep "television and film stills are refused" and "a picture must be of the right subject and dated inside the run". The check keys on a record restriction, not on these.
Fix: `catalog/tools/` picture chooser (`enrich_people_art`, the show-picture pass of 017/021): add a refusal for a Commons file whose name or description matches `trailer|_in_<Title>|still|screenshot` and whose depicted year falls outside the show's run plus 8; a star portrait is used only where the star is the title role or host (018's marked role), never from "heard most" alone. Add negative controls to the picture tests.
Confidence: certain for the 39 and 35 counts; the named wrong subjects are certain from filenames, suspect for the pairing until a person looks at the frames (not done here).

### CT-07 [major] Out-of-scope music, concerts, jingles and speeches are still in the catalog
Surface: Search, Browse.
Where: Decision 026 scope is "drama and spoken story only", concerts and music sets withheld. 44 series names match `album|jingles|concert|orchestra|music library`: `alliedradioartistsradiojingles` (111), `basicmusicallibrary` (45, genre "comedy"), `filmmusicbondthemes`, `minialbumma100..` and the other Thunderbirds/Stingray albums, `esquirejazzconcert`, `genekrupaandhisorchestra`. Others by title: `clashseptember14chicagoil` (18), `policemay25chicagoil` (14), `klausschulzeseptember23kolngermany` (5), `kleberclauxmemorialsingers`, `09sweetlittleangel` (15 blues tracks), `spookmusic2`, `illinoisvsohiostate4thquarter` (a football game).
Fix: the 026 scope rule in `display_text`/`build_projection` (a series whose episode titles are track names, whose name has an album/concert/orchestra word, or whose credits are all musicians). Same reason-code route as the existing withheld set.
Confidence: certain for the ids.

### CT-08 [major] Non-US productions are shown although the catalog's own rule hides them
Surface: Search, Home shelves.
Where: `catalog/DECISIONS.md` 001 keeps only recordings "not of non-US origin"; 035 repeats it. Shown: `jerryatfairoaks` (143 episodes, network "Springbok", South Africa), `springboktheateroftheairsa` (42), `theclock` (Grace Gibson, Australian), `dangerousassignment` (111, "NBC, Australian"), `strangeadventure` (160, "Mutual, Australian, CBS, Syndicated"), `famousjurytrials` (Australian), `lowellthomas` and others. BBC dramas (`britishradiofun`, `chiefinspectordovermysteries`, `agathachristiesherculepoirotbbc`) are shown too.
Why wrong: restored foreign copyrights; the skill (evidence-gated-catalog-curation §1) lets evidence hide, and the evidence here is the catalog's own network field.
Fix: `audit_audio_rights.py` `series_foreign` context: any network token in {Springbok, Australian, BBC, CBC, Grace Gibson ...} makes the series foreign unless a US network is the originator per RadioGOLDINdex (036). Test with Dangerous Assignment as the "US-originated, Australian copy" control (decide: the originator rule keeps the NBC run and hides the Australian copies).
Confidence: certain on the field; the originator split is the owner's call.

### CT-09 [major] Raw file codes, cut-off words and uploader tags survive in titles
Surface: episode rows, Now Playing, Search.
Where: 761 titles open with a code and 327 end with one. Examples: `unit99|tcasacsh002240aaccess` "Casacsh 002240 a access"; `abcnews` "cueth 000353 a access.HD"; `standardschoolbroadcast` "ONH01 Side 1"; `avengers` "Clean Getaway 1o6"; `fredallenshow|n2` "of 5 Gold is Where You Find It (Play)" and 14 more titles opening "of N"; `christmasgreetingsnewzealanders` "OF 12 ..."; `jawsafrstranscriptiondiscs...` "(?) #155 Bob Hope, ..."; 26 carry an OTRRPG/OTRR tag ("Hogan Murder Case (256-44) OTRRPG"); `nightbeat` and `ciscokid` titles in capitals; cut at a fixed width: `springboktheateroftheairsa` 26 of 42 titles are 13 characters ("A Manger in P", "After the Lig"), `breakfastinhollywood` 19 of 32 are 17 ("Guest Host Gary Brec"); the joined "We Hold These Truthscombined American".
Why wrong: Decisions 025 to 028: raw upload text never shows; a cut-off tail is withheld or completed from a source.
Fix: `display_text.clean_title`: add classes (a leading "of N", a trailing `\w+ \d{6} [a-z] access(\.HD)?`, an `OTRRPG?` token, a `\d[oO]\d` that is "n of m", a title of one fixed length for more than 40 percent of a series). Where a cut title has a longer sibling copy (a recording's own filename), complete it from that; otherwise compose "<Series>, episode N" which the catalog already does for 2,368 titles.
Confidence: certain.

### CT-10 [major] Series names that are file names, label numbers or typos
Surface: series list, Search.
Where: 216 names end in digits and 15 in a glued code. Examples: `rcsupptwo` "Rcsupptwo", `demo` "Demo", `dec8my` "Dec 8 ~ my", `isirta0902and` "Isirta 0902 &", `afrs040` "AFRS-040", `afrs390`, `s2wrmc72` "S2 WRMC 72", `gg195401`, `parlophoner5387` "Parlophone R5387", `track2of6`, `unknowncontents11`, `episode8`, `thackeray1`, `aotlr` "Aotlr", `offiialbarnabydruthers` ("Offiial"), `bensenbushsenateraceintexaas1970` ("Texaas1970"), `jimmycraineandthebraincovid` ("Craineandthe"), `propogandaprogramaboutthereh...` (the uploader's description with its own misspelling), `noizesandybeaverdragnestmore` (142 episodes).
Fix: `display_text.clean_series_name` (028): add a catalog-number class (a label or tape code), an initialism-only class, a name that is one word plus digits, and a spell-check against the series' own episode titles (a name whose token is absent from every title but one near-match is the typo). Anything left is withheld per 025.
Confidence: certain.

### CT-11 [major] Genres: a third have none, and the visible ones are often wrong
Surface: genre shelves on Home, Search facet.
Where: 1,644 series (34%) have genre `null` (1,257 of them one-episode); 55 of the 639 series with 20 or more episodes. Wrong or odd: `jeanshepherdshow` (608 episodes of monologue) is "documentary" and heads that shelf in `listen.json`; `dicklawrenceearlyhollywoodmusicals` "mystery"; `barbarawelles` "documentary"; `breakfastwiththejohnsons` "documentary"; `basicmusicallibrary`, `allstarparadeofbands` "comedy"; `aladdinlamp` and `standardschoolbroadcast` "serial". `genreNames` offers Drama, Mystery, Science fiction, Western, Comedy, News, Documentary and "Serials"; "Serials" is a form (the same series are also drama), so the list mixes genres and a format.
Fix: `build_projection` genre pass (024: genre from the records' own keywords): when no keyword gives a genre, leave null AND keep the series off genre shelves (already so) but do not guess a catch-all; remove `serial` from `genreNames` and carry it as a format badge; require two agreeing keyword sources for "documentary" and "news".
Confidence: certain on counts and examples.

### CT-12 [major] Compilations and uploader collections are shown as series
Surface: series list, Home shelves.
Where: `caseclosed` (190 episodes, 86 titles open with another series' name: "21st Precinct and Barrie Craig ..."), `relicradioshow` (145; 78 such titles), `relicradiothrillers` (155; titles end "by the Creaking Door", "by Lux Ra"), `relicradiosciencefiction`, `radiocommercialsshows` (107), `upstateradiotheater` (177, titles are numbers: "Upstate Radio Theatre 1405"), `noizesandybeaverdragnestmore` (142), `publicdomaindomainoldtimeradio` (name is the uploader's collection title), `gregorykeendossierondumetrius` (104, "..., episode N" only). 68 names of 5+ episodes match collection/relic/commercials/jingles/library words.
Why wrong: Decision 032 (a grab bag is not a series) and 035 (a series is one production).
Fix: `split_productions` (035) already splits by credits and run; extend its input with "episode titles begin with another series' name" (the 90 series that do) and run it for these keys. Where the parts are other shows already in the catalog, fold the episodes into those shows as extra copies; otherwise withhold.
Confidence: certain.

### CT-13 [major] Network, credits and sponsor are missing for most episodes, and some networks are not networks
Surface: episode page, series header.
Where: in 340 sampled episode rows, 273 (80%) have no network, 282 (83%) no credits, 318 (94%) no sponsor; BBC and Radio 4 dramas list no cast at all. Series-level `networks` holds 20 non-network strings: `G. Edwards` (`mysteryhouse`, `trueorfalse`), `Father Coughlin` (`fathercoughlin`), `Reed` (`itstimetosmile`), `4` (`presidentfranklinroosevelt`), `NVC` (`lowellthomas`), `Promotional record for the CBS` (`myrtandmarge`), `Produced by the Radio Playhouse for the Serial` (`tohaveandtohold`), `The Irish Football` (`fightingirishfootball`), `Michigan Radio`, `Various`. `commandperformance|1942-03-01` lists "Joe Louis" twice and "Bert 'Mad Russian' Gordon" twice (role null and cast), and its network is "AFRS" for a CBS-originated broadcast.
Fix: `catalog/tools/` network normalizer: accept only the closed set in `network_qids.json` plus named regional variants; drop everything else with a reason; prefer the originating network over the AFRS rebroadcast (007 says the default copy is the domestic network broadcast). Credits dedupe by `person` id in the episode shard builder. For the empty 80 percent, the honest state is no row (essential words only), so no new copy is needed: but a series header that says "No credits" must not be shown.
Confidence: certain on the counts (sample) and the named ids.

### CT-14 [major] Large commercially owned or television programs sit in the catalog as "no rights claim known"
Surface: Home "Most downloaded", Search.
Where: all `unclaimed`: `twilightzone` (111 episodes, a CBS television series; the dates are one upload day), `drwho` (45, "1965 to 1985", television), `avengers` (56, undated), `havegunwilltravel` (119, 1958-60 CBS), `gunsmoke` (533), `dragnet` (451), `adventuresofsuperman` (1,394 episodes, dates 1940-50), `yourstrulyjohnnydollar` (780), `thunderbirdsminialbum*` (Century 21 records). Gunsmoke, Dragnet and Johnny Dollar head the "mostDownloaded" shelf in `manifest.json`.
Why: Decision 032 ("Obviously The Shadow is still under copyright. All seasons should be hidden") shows the owner expects the evidence route for named franchises. `The Shadow` and `The Lone Ranger` are absent, so some of this was done; these were left. I cannot say which have renewal or claimant evidence.
Fix: the owner's call (skill §11): measure with `catalog/editorial/published_records.json` and `film_renewals_cce.json`, show the owner the named list above, apply with a `claimEvidence` source. Television recordings (`twilightzone`, `drwho`, `avengers`) fail the "radio" scope of 026 on their own and can be withheld without a rights call.
Confidence: suspect (rights), certain (they are shown).

### CT-15 [minor] "Public domain" wording
Surface: the Chromecast receiver, one series.
Where: `cast/index.html:74` renders `eardrama.org · public domain · courtesy of the Internet Archive` on the loading screen for every cast episode, and its header comment (`cast/index.html:19-20`) states the provenance line is "archive.org + public domain". `catalog/DECISIONS.md` 001, `takedown/index.html:22` and `docs/store/LISTING-DRAFT.md:11` all say Ear Drama never calls an unclaimed recording public domain. The file is also headed "PORTED FROM ARCHIVE WATCH" with Archive Watch's $5 registration note. `series/publicdomaindomainoldtimeradio.json` is a series named "Public Domain Domain" (an uploader collection). `js/sound-core.js:20` and `apple/Core/Plays/SoundBoard.swift:15` label sound cues "Public domain" from their own license field (`PDM-1.0`, `US-pre-1926`): that is a license claim by the cue's source, acceptable, but not checked here.
Fix: `cast/index.html:74` read the rights line from the episode (`rightsLines`) instead of a literal; remove the comment's claim. Withhold the collection series (CT-12).
Confidence: certain.

### CT-16 [minor] Episodes whose first copy is Ogg or Opus
Surface: Play on iPhone, iPad, Mac, Apple TV.
Where: 45 episodes have an `.ogg`/`.opus` primary `url` (`beulah|1954-01-04`, `goldenageofcomedy|n50`, `pulppourritheaterseason1all12|tepisode13justthefunnybitspart01`); detail rows show an MP3 or M4A alternative for 39, none for 6 (`beulah|1954-01-04`, `-06`, `-08`, `goldenageofcomedy|n50`, ...). Apple players do not open Ogg.
Fix: `build_projection` default-copy picker: prefer MP3/M4A (internet-archive-source §4); where only Ogg exists, mark `partial`/`unplayable_apple` or omit the episode from Apple clients. Confidence: certain on the data; the Apple behavior follows the skill, not tested here.

### CT-17 [minor] Lengths at the edges
Surface: episode rows.
Where: 47 episodes have `length` 0 (`abbottandcostelloshow|1945-01-29`, `aotlr|n1..n3`, `afrspolkaparty|n211`), 2,580 are under 120 s, 36 are over four hours (`15of18circelargefile|n15` 4.8 h). A 0 renders as "0m".
Fix: `build_projection` set `length` null when the probe gave 0; a fragment under 120 s inside a series whose median is 15 minutes carries `partial`. Confidence: certain.

### CT-18 [minor] Audio liveness is fine in the sample
40 of 40 HEAD requests (35 random episodes, 5 Ogg) returned 200 through the redirect. No finding; recorded so the next pass does not repeat it. Index and shard counts agree exactly (4,841 series, 73,630 episodes, no series with zero playable episodes).

### WK-01 [major] A class code is the only secret, and anyone holding it can take a student's seat
Surface: class seats (no account).
Where: `worker/src/plays-seats.js:295-319` `listSeats`/`claimSeat`: the class code (8 characters, 40 bits, `plays.js:864-887`) lists every student's seat name to anyone, and `move: true` (`:312`) takes a held seat and silently ends the student's own key. There is no PIN, no teacher approval and no way to rotate a code (no route changes `play_classes.code`). `listSeats` and `claimSeat` also run before the under-13 school-consent check, which only gates uploads (`:367`), so the roster of an under-13 class with no school consent is readable by code.
What happens: a code projected on a screen or sent home lets an outsider read the names of a class's children, and a student can move another student's seat; the moved student's takes then stop arriving and the teacher cannot tell why (no notice of a move).
Fix: add `POST /v1/plays/classes/:id/rotate-code`; make `move` need the teacher's release (no `move: true` for a held seat from a new device unless the teacher released it); refuse `listSeats` and `claimSeat` while `under13 && !consent`; record `claimed_at` moves in the teacher's roster ("moved at 10:42").
Confidence: certain.

### WK-02 [major] Two members can claim the same part at once, and the second silently wins
Surface: shared productions (Invite, Claim).
Where: `worker/src/plays.js:324-345` (`setPart`, `claim`) and `:445-475` (`claimByInvite`): the code reads `partRows`, checks `claimRefusal`, then writes with `INSERT ... ON CONFLICT DO UPDATE SET status, user_id, claimed_at`, unconditionally. Decision 098 made claims happen in parallel, so the window is now the normal case: two friends tapping the same open part within a few hundred milliseconds both get 200; the later write replaces the first holder, and the first person's next take is refused `403 not_your_claim` mid-recording.
Fix: make the claim one conditional statement: `INSERT ... ON CONFLICT (production_id, part) DO UPDATE ... WHERE play_parts.status = 'silent' OR play_parts.claimed_at < ?ttl`, and read `meta.changes`; answer `409 not_open` when 0. Add a test that fires two claims through `Promise.all` and expects exactly one 200 (no test does: `plays.test.js` claims sequentially).
Confidence: certain from the code; the race window is suspect on real D1 latency.

### WK-03 [major] The free-plan budget is not measured for the held polls
Surface: reading rooms, class take pickup, Listen Together.
Where: `worker/wrangler.toml` (free Durable Object classes) with `read-rooms.js:307` (`LONG_POLL_MS` 20 s) and `take-relay.js:33` (`PICKUP_WAIT_MS` 25 s): an HTTP long poll holds the object awake for its whole wait, so a room or a director's session is an always-on object for as long as one device is open. I estimate (not measured) about 0.125 GB x 3,600 s = 450 GB-s per object-hour against the free plan's 13,000 GB-s a day: about 29 object-hours a day across all rooms and pickups before duration errors. A teacher's class period is one ReadRoom plus one TakeRelay. Listen Together (`rooms.js`, D1 polling every 2 s, then every 10 s after 60 still seconds, `js/together-core.js:22-24`) costs about 360 to 1,800 Worker requests an hour per listener against 100,000 requests a day for the whole Worker (sign-in, sync, plays and the 288 cron runs a day included).
What a launch-week listener sees: rooms that stop answering mid-class, with `500 server_error` (the `catch` at `index.js:115` hides the cause).
Fix: measure first: a dashboard counter in `scheduled` for object-hours and requests a day (the owner reads it); log `exceededDuration`. Use sockets with hibernation as the default and long polls only as the fallback (already coded); lengthen `PICKUP_WAIT_MS` and `LONG_POLL_MS` do not help duration. Document the ceiling in `docs/WORKER.md` with the number that makes the owner move to the paid plan ($5).
Confidence: suspect (arithmetic from published free-plan limits; no live measurement).

### WK-04 [major] Nothing tests the free plan's 10 ms CPU limit
Surface: create production, class export, every record read.
Where: `plays.js:260-300` (`createProduction` parses a body up to 2 MB, `parseCast` up to 6,000 lines, `JSON.stringify(kept)`), `recordFor` (`plays.js:172`) reparses `cast_sheet` and runs `castParts`/`next` on every record read, `plays-retention.js` `exportClass` loops productions with a query per production (its own comment says "20 of them here would pass the CPU limit"). The test pool runs in workerd with no CPU cap.
Fix: add a vitest case that builds a 6,000-line own script and a 20-production class, measures `performance.now()` around the handler and fails over 8 ms; store `cast_sheet`'s parsed `castParts` once; page `exportClass` (one production per request).
Confidence: suspect.

### WK-05 [major] One account can fill the shared script store for everyone
Surface: record your own script.
Where: `plays-own.js:41-43`: 20 scripts of 400,000 bytes per account (8 MB) and one 250 MB cap for all accounts (`SCRIPTS_CAP_BYTES`). Thirty-two free Apple IDs reach the cap; every later `putScript` answers `503 scripts_full` for every person. There is also no content check on the text, which is served to everyone holding an invite or a seat (`sendScript`).
Fix: per-account byte cap well below the global (for example 2 MB), per-IP creation limit on `POST /v1/plays/productions` with `own: true` (it has only USER_LIMITER), and an hourly alert (`scheduled`) when `play_script_total` passes 60 percent. Report path exists (reports flow hides the script) and is the moderation answer; say so in `docs/WORKER.md`.
Confidence: certain (mechanism).

### WK-06 [major] The name gate refuses real surnames
Surface: every display name, class roster paste, credit name.
Where: `worker/src/plays-names.js:18-49`: STRONG terms are matched inside the folded, letters-only name (`squashed.includes`). "Draper" folds to "draper" and contains "rape"; so do "Raper", "Scrape", "Grape" and "Drapery". Also "Scunthorpe"-class: "cunt" inside place names. The class roster paste (`plays-seats.js` `addSeats` through `nameRefusal`) puts a refused student in `refused` and the teacher cannot seat a child named Draper. Tests cover titles through `wordsRefusal` ("Scunthorpe", "Grapes of Wrath" in `own-scripts.test.js:170`) but `nameRefusal` has no such control (`plays.test.js:981-987` lists only a few).
Fix: judge STRONG terms as whole words or word-initial with `ENDING`, like `wordsRefusal` does, except for a short list (the slurs) that stay substring; add "Draper", "Raper", "Grapes", "Cassandra", "Essex", "Hancock" as `nameRefusal` negative controls.
Confidence: certain.

### WK-07 [major] A dismissed report still hides a take from every open-invite viewer, forever
Surface: the invite page a person opens without an account.
Where: `worker/src/plays-open.js:70-83` `withheld`: the set of withheld takes is every `take_id` in `play_reports` for the production, with no `status` filter (`takes = new Set(reports.filter((r) => r.take_id)...)`); only the person-level rule filters `status === 'open'`. After the owner dismisses a report (`worker/ops/reports.json` `dismiss`) the take stays withheld from anonymous viewers; any member can censor another's take on the public invite by one report.
Fix: filter `r.status === 'open'` for takes too, and add the test beside `reports.test.js` (report, dismiss, view anonymously, expect the take back).
Confidence: certain.

### WK-08 [minor] The identity-token nonce is optional
Surface: sign in.
Where: `auth.js:131`: `if (body.nonce !== undefined)` checks the nonce only when the client sends one. A token stolen from a client that never sent a nonce is replayable until its own `exp` (Apple's identity tokens last about ten minutes; `LEEWAY` 60 s).
Fix: require `nonce` on `/v1/auth/apple|google`; reject 400 without it; confirm all five clients send it first (the `auth.test.js` suite has the positive paths only).
Confidence: suspect (depends on whether every client sends it).

### WK-09 [minor] A lost refresh response signs the person out everywhere
Where: `auth.js:154-168`: a refresh token used twice (a retry after a dropped response) revokes the whole family and answers `401 reused`. A phone that loses signal during refresh is signed out of every device of that sign-in.
Fix: keep the previous token valid for 30 s (store `prev_hash`, answer the same new pair idempotently inside the window). Test: two concurrent refreshes, both succeed. Confidence: suspect.

### WK-10 [minor] Reports have no volume cap and cannot be rate-limited by target
Where: `plays.js:806-840`: a member can insert unlimited reports (500-character note each) bounded only by USER_LIMITER (120/min); `play_reports` has no per-user daily cap and no de-duplication. The hourly count issue (`reports.yml`) goes noisy and the owner's queue fills.
Fix: unique index on (user_id, production_id, take_id, reason), cap 20 open reports a day per user. Confidence: certain.

### WK-11 [minor] Take-down form: unbounded body and a storage-fill route
Where: `takedown.js:69-75` `request.json()` has no size limit (the other routes use `readJson` with a cap); fields are sliced afterwards. Three posts a minute per IP times many addresses fills D1 with 15 KB rows (`MAX` sums to about 15,000 characters); the honeypot only helps against scripts that fill every field.
Fix: use `readJson(request, 32 * 1024)`; add a daily cap per address through a second limiter key and a total-open-cases ceiling that pages the owner. Confidence: suspect.

### WK-12 [minor] Reading-room and Listen Together codes are guessable at the stated limits
Where: `read-protocol.js:30` (6 characters of a 32 letter alphabet, 30 bits), joins limited 60 a minute per address (`READ_JOIN_LIMITER`), Listen Together 20 a minute (`ROOM_JOIN_LIMITER`). One address can make 86,400 guesses a day at the first limit; with a few thousand live rooms the daily chance of one hit per address is of the order of a few percent, and addresses are cheap. An adult room has no admit step; a joiner sees the script, names and takes pass-through.
Fix: lock out an address after 20 failed joins in ten minutes (a second limiter keyed on failures); host-side "joining locked" already exists, make it the default after the first reader; consider 8 characters for adult rooms. Confidence: suspect.

### WK-13 [minor] The 13-and-over gate for individual publishing is the client's alone
Where: `plays.js:67-73, 707-722`: the consent text says "You're 13 or older"; the consent route accepts any version string from any member and the age answer is never sent (Decision 099 rule 2). Class productions are enforced on the server (`under_13_never_published`, `plays.js:737`); personal ones are not. By design (no age data stored), but the privacy page's "Before anyone first shares, they say their birth year" is then a client-side promise only.
Fix: say so in `docs/WORKER.md`; or send a boolean `over13` with the consent and store the consent row only when true (still no birth year stored). Confidence: certain (the code), policy is the owner's.

### WK-14 [minor] Account notices that reach no one, and a class that ends without warning
Where: `plays-retention.js:297-313`: an idle account gets `idle_notice_at` (a flag) and deletion 30 days later; the Worker holds no email, so the notice cannot be delivered (the privacy page, line 145, honestly says a sign-in cancels it). A class past `ends_on` is deleted the next day with no notice at all (`ended` query, line 299), unlike an idle class. Accounts with `seen_at IS NULL` are never selected (`seen_at < ?` is false for NULL).
Fix: show the class's end date and deletion day on the class list for 30 days before (the list already has `deletes_on`; fill it for `ends_on` too); backfill `seen_at` for NULL rows in a migration. Confidence: certain.

### WK-15 [minor] Account deletion is two steps, not one transaction
Where: `account.js:84-95`, `plays.js:1026-1060` `playsBeforeDeletion`: it runs three D1 statements (a batch, then an `UPDATE`) before the delete batch. A failure between them leaves productions handed to `deleted-account` or a new director while the person's rows remain; a retry is idempotent (`INSERT OR IGNORE`, the same UPDATEs), so no data is lost, but the first response can be 500 with a half-moved state.
Fix: fold the `UPDATE` into the same `env.DB.batch`; test with a forced failure after the pre-step. Confidence: suspect.

### WK-16 [minor] What Delete account removes versus what Delete for everyone removes
Where: `account.js:36-60` and `plays-retention.js:144-149`. Delete account: every row of the person in `USER_TABLES`, blocks naming them, reports about them become anonymous; a production that has an archive job survives (takes, parts and directorship move to `deleted-account`, credits are rewritten), a production with other members passes to the earliest joiner, one with no one else goes. Delete for everyone (`DELETE /productions/:id`, director only): the production and all its rows go for every member, refused `409 submitted` once a job exists (then lines are withdrawn one by one, P12). Neither removes a published archive.org file already copied; the consent text says so (`plays.js:68-73`). Gap: there is no server route for a member to leave a production and take only their own takes out, so "Delete my recording" on a shared play is a delete of the whole play or a P12 line removal after publish.
Fix: document this table in `docs/WORKER.md` (it is not there) and add `POST /productions/:id/leave`. Confidence: certain.

### WK-17 [minor] Origin `null` is refused, so smart-TV web packages cannot reach the Worker
Where: `http.js:21-29`, `docs/WORKER.md` (CORS paragraph): `Origin: null` and every non-listed origin gets 403 on every route including the read-only `finished` and `health`. The five core platforms send no Origin (native) or `https://eardrama.org` (web), so no live path breaks, but webOS/Tizen packages (`tv.js`) would, and the doc defers it to "until a TV client signs in".
Fix: allow `Origin: null` on GET `/v1/health`, `/v1/plays/finished*` only. Confidence: certain.

### WK-18 [minor] Old clients (1.2.9) after Decision 098: no defect found, two things to watch
Surface: a 1.2.9 client against today's Worker.
Where: `git show fa97cc71`. `done`, `reopen`, `release` and `silent` routes are kept; `incomplete().parts` is now always `[]`; `next` is non-null while a part is held; `another_part_is_recording` is never sent; the 1.2.9 call sequence is replayed in `worker/test/plays.test.js`. A 1.2.9 client that sees two of its own parts held at once still renders (the decision says so). Watch: (1) `claimRefusal` now accepts `silent` parts (`plays-relay.js` `["open","silent"]`), so a 1.2.9 director who set a sound part silent can have it claimed by a newcomer, a state 1.2.9 has no word for; (2) a take that fills a part's last line sets `done` by itself, then a 1.2.9 "Done" returns 200 (tested), but a 1.2.9 "reopen" of that part by a non-holder returns `409 not_your_part` with no message in that build.
Fix: none needed before launch; add the two cases to the 1.2.9 replay. Confidence: suspect (not run against a 1.2.9 device).

### WK-19 [minor] `docs/WORKER.md` is stale on Durable Objects and free-plan numbers
Where: `docs/WORKER.md:192` "Durable Objects are not on the free plan" (read rooms and the take relay use SQLite-backed objects on the free plan, `wrangler.toml`), and the test counts ("717 tests", "507 deliberate breaks") should be re-run before launch. Fix: correct the sentence; add the budget table from WK-03. Confidence: certain.

### WK-20 [minor] Error shape is not one shape
Where: most routes answer `{ "error": code, "detail"? }` (`http.js:12`), but `takedown.js` answers `{ error: "missing", field }`, `problem(405, "method")` vs `problem(405, "method_not_allowed")` (`takedown.js:84`, `rooms.js:213`), `drain` failures and the relay errors answer text, and several 204 and 410 paths return no body. A client that decodes `error` as a string works; one that reads `detail` for the field name misses `field`.
Fix: one `problem(status, error, detail)` everywhere; `field` goes in `detail`. Confidence: certain.

### WK-21 [minor] Test coverage gaps against the routes
`worker/test` is strong (24 files, 507 mutants). Missing: concurrent claim (WK-02), a dismissed report and the open invite (WK-07), `nameRefusal` surnames (WK-06), a seat moved by a stranger and the roster of an under-13 class without consent (WK-01), the script store at its cap from several accounts (WK-05), CPU time (WK-04), `Origin: null` on read routes (WK-17), `sync.js` conflict handling beyond happy paths (not read in full), and any test that runs the sweep with `seen_at IS NULL` (WK-14).

## Redesign proposals

1. **A "Singles" shelf, not a series list** (CT-01, CT-05, CT-12). Series stay for productions (credits, run, network); every other upload is a single recording, found by Search, with the date, source and rights line it already has, and never counted as a show. This is the one change that makes the Search first screen readable and removes the `*undated` duplicates; patching 2,900 names one class at a time will not.
2. **One claim statement for parts** (WK-02, Decision 098). Replace the read-check-write of `claim`, `claimByInvite` and `receiveTake`'s settle with a single conditional write returning `changes`, shared by all three, with one golden test that two simultaneous claims yield one winner.
3. **Class access by teacher-approved seats, not a code** (WK-01). A code opens a "Join" request that the teacher approves (or a printed seat card with a short per-seat PIN); the code alone lists nothing.

## Not covered

- `worker/src/read-rooms.js` after line 140 and `read-protocol.js`, `room-protocol.js`, `plays-castable.js`, `plays-manifest.js`, `take-relay.js` after line 60, `sync.js` conflict logic, `plays-archive.js` beyond its header and retry constants, the 14 migrations' SQL, `docs/PLAYS-DESIGN.md` §11 and §12 in full. WK-12 and WK-03 therefore rest on the constants and docs, not on the object code.
- No request that writes was sent. Auth paths were exercised only as unauthenticated GETs (health, finished, consent 401, account 401, takedown 403, operator 403, CORS headers); nothing signed in, so every claim about behavior behind a token is from the code.
- Cloudflare free-plan limits (CPU 10 ms, 13,000 GB-s, 100,000 requests) are from memory of the published limits, not re-fetched today.
- Part B: all 4,841 series were fetched and counted, but only about 310 series and 340 episodes were read by eye; person pages (`people/*`), `search/*` shards, `index/days`, and `listen.json` shelf contents beyond the genre rows were not read. Wrong-subject portraits (CT-06) were judged from file names, not from the frames (no browser allowed); license and restriction flags on Commons records were not checked (no Commons requests were permitted). Wrong cast and sponsor were judged from the shape of credits (one episode read closely, `commandperformance|1942-03-01`, whose credits are in fact consistent with its fight-night broadcast); a per-episode cast check against a second source was not done. Audio liveness is a 40-URL sample (all 200).
- The pipeline files named for each fix were located by name and by the decisions that govern them, not opened in full; the line to change in each is for the fixer to find.
- `.claude/worktrees/` copies were ignored. There is no Windows app.
