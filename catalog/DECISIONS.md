# Radio catalog — decisions

Append-only, lead-with-WHY (the Archive Watch format). This pipeline will move to
Ear Drama's own repository when it is created; these entries move with it.

## 001 — Unclaimed broadcasts are kept and removed on request; nothing is kept on a paid licence
*Date: 2026-10-17*

A pre-1972 radio recording with no claim a reader can open — no Copyright Office
schedule, no named claimant with a source, no take-down, no renewed script or
adapted film, not post-1972, not of non-US origin — is `keep_unclaimed`: shown,
and hidden the moment a claim appears. No recording is kept on a SoundExchange
statutory licence or any other paid licence.

**Why**: the owner, 2026-10-17: *"I like the idea of moving to a 'take down
request' model for this, but a licensed model at $1000 per year is definitely not
in keeping with our regular process."* Federal law protects nearly every pre-1972
recording until 2067 (17 U.S.C. §1401), so "public domain by age" frees almost no
radio drama; but §1401(f)(5) denies statutory damages and fees to an owner who
filed no schedule, and §1401(f)(3) applies the DMCA safe harbor — the reason
archive.org and RadioEchoes run on notice and takedown
(`docs/research/02-rights.md` §12).

**How to apply**: never label `keep_unclaimed` "public domain" in any client —
its rights line says no claim is known and that it is removed on request
(Archive Watch Decision 153's lesson). A take-down goes in
`editorial/takedowns.json` (date and case number only, Decision 029) and takes effect at the next build; a complete notice removes without a record to open (Decision 029). Every new claim
source becomes a hide bucket that runs BEFORE the rescues, with a test and a
control. Register a DMCA agent before launch.

## 002 — An uploader's licence tag neither admits nor hides a recording
*Date: 2026-10-17*

The archive.org `licenseurl` on an OTR item is recorded as provenance and plays
no part in the rights state. OTRR's CC BY-NC-ND sets are kept like any unclaimed
recording, and OTRR is credited (the licence's attribution term; the app is
noncommercial and makes no derivative copy — loudness gain is applied at
playback).

**Why**: measured 2026-10-17, ~1,000 OTR items carry CC BY-NC-ND/ND tags and
~1,490 PD marks on 1940s network broadcasts that uploaders could not own
(02-rights §8). As a rescue they are an uploader's word (Archive Watch Decision
140); as a hide they would remove OTRR's sets, the best-dated copies in the
corpus, on a claim over the compilation that the app already honors. This
departs from 02-rights §10's proposed `rec_uploader_cannot_license` hide, which
was written before Decision 001.

## 003 — The radio app is its own app, not a section of Archive Watch
*Date: 2026-10-19*

Ear Drama ships as a separate app with its own repository, bundle ids
and store listings. This catalog pipeline moves there when that repository is
created.

**Why**: the owner, 2026-10-19: *"It is definitely a separate app."* (Answering
RESEARCH.md §7 Q2.) App Store guideline 4.3(a) ("Don't create multiple Bundle
IDs of the same app") is answered by the app's different content and audio-first
design, which the research (`docs/research/04`, `05`) documents.

**How to apply**: nothing here imports Archive Watch code at runtime; the one
file this pipeline reads from Archive Watch (`shared/editorial/cce_renewals.json`)
is copied into the new repository when it moves. Cross-links to Archive Watch
films (RESEARCH §6) are links between two apps, by archive.org id.

## 004 — An unregistered network script follows the recording: kept while unclaimed
*Date: 2026-10-22*

A script with no registration, renewal, or sourced claim does not hide its
episode; the episode takes the recording layer's state. A script registered and
renewed (the CCE drama renewals, 679 of them radio) still hides it as
`work_script_claim`.

**Why**: the owner answered RESEARCH §7 Q4 on 2026-10-22 with the take-down
model rather than "protected: hide". Treating every unregistered script as
protected would remove most network drama on a claim nobody has made, while the
real script risk is the registered and renewed kind (*Lone Ranger*, 1984).

**How to apply**: the CCE renewals must be wired into the audit before any
old-time radio item is published (README: "not yet wired in"), with a test and
a control. A registration found later is a new hide bucket, never a list of ids.

## 005 — A named, sourced claimant hides a series; a sales listing alone does not
*Date: 2026-10-22*

A series hides when a claim a reader can open names it (The Shadow and Condé
Nast, The Lone Ranger, the Lum and Abner takedowns). A licensee selling the
series on CDs is not, by itself, a claim.

**Why**: the owner chose this for Q5 on 2026-10-22 over "hide anything sold" and
"keep until a takedown". It is the rule the audit already applies; a sales
catalog says what someone sells, not what they own.

**How to apply**: `rec_rights_holder_claim` needs a source on every row; a new
claimant enters through `editorial/audio_claims.json` with its evidence link.

## 006 — The remaining buckets, with a stricter rule for music
*Date: 2026-10-22*

These settle Q6-Q9 and 02-rights §11 items 5-10:

| Bucket | Rule |
|---|---|
| Non-US productions | hidden unless licensed |
| Post-1972 series (CBS Radio Mystery Theater) | hidden unless licensed |
| A general takedown naming no episodes | hides the whole series; the case is listed in `takedowns.json` (date and case number; the letter stays private, Decision 029) |
| 10+ live script renewals in a series | a series claim |
| CBS news broadcasts Sony scheduled | hidden; news is out of scope anyway |
| Music and variety shows built on popular songs | **hidden** (stricter than drama) |
| AFRS originals | kept as government work only when no commercial performer is credited |
| WWII and Cold War propaganda | never recommended, always findable (Archive Watch 149; `no_recommend`) |
| Racist caricature (Amos 'n' Andy, minstrel shows, Fu Manchu) | never recommended, always findable, on a source (013) |
| Noncommercial-use notices ($50 each) | not filed |

**Why**: the owner accepted the defaults on 2026-10-22, "but stricter music".
Song copyrights are the live risk in a variety hour: the music publishers are
active, and their works are registered, so a hidden variety show costs little
drama and removes the claim most likely to be made.

**How to apply**: music and variety need a `content_kind` from data (archive.org
subjects, log genres, Goldin's program type), never from a model's reading of a
title; a comedy-variety show whose songs are incidental stays with drama only
when its data says so. The AFRS rule reads the credits table. Each row above is
a bucket with a paired test and a broken control in `tests/test_audio_rights.py`.

## 007 — The default copy is the domestic network broadcast, commercials included
*Date: 2026-10-22*

When a domestic network copy and an AFRS disc of one broadcast both survive, the
domestic copy plays by default and the AFRS disc is a version a listener can
pick, even when the disc sounds better.

**Why**: the owner chose R5 for Q9 on 2026-10-22. The sponsor and the pitch are
the era's history (R8), and the domestic copy is what people heard that night.

**How to apply** (amended the same day, tick 8): `build_db.order_recordings` sorts
a complete copy before a partial one (under 60% of the median length), then the
domestic broadcast before an AFRS, AFRTS, or rehearsal variant, then OTRR's copy,
then the measured bitrate; never the format label. Completeness comes before kind
because a seven-minute fragment of the domestic broadcast is not the broadcast as
aired; the first wording here put kind first, which the test's control now refuses.

## 008 — Transcripts: archive.org serves the text; search indexes every one, without positions
*Date: 2026-10-22*

The projection indexes every fetched transcript in `episodes_fts` and sets
`has_transcript` (and `transcript_url`, archive.org's own `.autogenerated.txt`)
only where `transcript_gate.shown` passes; the text itself is never in a file
we publish to clients. `episodes_fts` is `detail=column`.

**Why**: DECISIONS 058 says always searchable, shown only past the gate. A
browser can fetch archive.org's text directly (measured 2026-10-22: `*` CORS on
the 302 and the storage node's 200, preflight allowed), so re-hosting about 181
MB of text would add a copy that can drift and buys nothing. Token positions
would have cost 8.6 KB compressed per transcript (about 78 MB, three times the
projection); `detail=column` costs 2.1 KB and keeps every query the clients
make (quoted prefix terms, column filters); only phrase and NEAR queries lose.

**How to apply**: the gate is re-run on the cached text at build time, so the
cache's stored verdict is evidence, not the decision. A transcript of a copy
that is no longer the default is neither indexed nor shown. A phrase search
feature would need positions back, measured against the size budget first.

## 009 — Genre stations: the genre's broadcasts in the order they aired, one published clock
*Date: 2026-10-24*

A genre station (R10, Decisions 058 and 068) is a published schedule in
`stations.json`: the genre's served, recommendable, complete episodes, 5 to 90
minutes, back to back on one UTC clock, in the order they first aired, each
build keeping every published slot and appending four days ahead. No episode
repeats in the window, and a series waits for six others before it airs again.

**Why**: everyone tuned to a station must hear the same episode at the same
moment (AGENTS.md: publish a computed value, never a seeded shuffle), and the
owner rules out AI-written lists, so the order has to be a fact of the data.
Broadcast order is one: a station walks its genre's surviving radio as it aired,
which mixes series the way a real evening did. Measured 2026-10-24 on the
2026-10-22 projection: eight stations, 1,905 slots for four days, 23 to 73
series per station in a window (drama spans 1936 to 1939 in four days, so a
pass through a genre takes months). With a three-slot wait, drama cycled four
1936 series for hours; six gives 23 series in the same window. A complete
default copy only: a partial one is a broadcast as it was not aired.

**How to apply**: never rebuild a schedule from scratch over a published one;
a change to the order rule applies to the slots appended after the kept ones.
A pass over a series the wait skipped is lost for that cycle, not deferred
(the file carries no cursor). A station that cannot fill three days without a
repeat fails the build rather than repeat.

## 010. A semicolon list of artists is credits, never one person

**Rule**: `enrich_db.parse_artists` splits Goldin's Artists string on top-level
semicolons first (when 2+ non-empty segments), then parses each segment as
before; the person id is the normal one for the name (`People.goldin`).

**Why**: Goldin types some cast lists with semicolons, and the comma-only
split made the whole list one person: 1,247 people rows with ';' in the name
(a whole cast under one name, shown in Search and as a person page).

**How to apply**: measured 2026-10-24 on the real database: people rows with
';' 1,247 to 7 (two are OTRR names, five are strings with an unbalanced quote
that cannot be split safely; counted as `goldin_compound_names_unparsed`),
people 53,925 to 53,101, episode credits 334,592 to 340,487. A ';' inside a
parenthesis is not a separator. Comma-only variants were measured (9 names)
and left alone.

## 011 — Story arcs come from what titles say, and any doubt leaves the episodes single
*Date: 2026-10-24*

A story arc (contract §3.3, `arcs` and `arc_parts`; `tools/arcs.py`) is the
parts of one serial story, in order. It is derived only from titled parts in
one series ("The Molly K Matter - Ep 3", "Space Station of Danger, Part 2",
"Chapter 4"), and kept only when the parts run 1 to n with no gap and no part
twice, n is at least 2 and no more than a stated "of N", and the dates, where
known, rise with the part, neighbors at most 45 days apart. A bare "Episode 7",
or the series' own name and a number, numbers a series, not a story. Same-titled
dated episodes without a part number are not arcs.

**Why**: Decision 067 plays a serial to its arc's end and stops, so an arc
decides what plays without being asked. A wrong arc plays the wrong thing on
its own; a missing arc only falls back to the rule that stood before (one
episode, then the queue). Measured 2026-10-24 on the 121,907-episode served
build: 1,988 candidate stories, 480 arcs over 3,886 episodes in 238 series
(Johnny Dollar's 1955-56 five-part stories make 49); 330 refused for a lost
part, 23 for a part twice (The Molly K Matter's "Ep 5" and "pt5"), 2 for parts
against the calendar. A gap is refused, not cut short: playing parts 1 and 2 and
then offering the next story would skip a part 4 that survives.

**How to apply**: loosen a rule only with a measurement of what it adds and a
sample read against the episodes. The web serves an arc only whole (a part the
gate holds back would be skipped), so its counts are smaller (198 arcs on the
clean-only web). `next_arc` is the series' following arc whose first part is
recommendable (`recommendAnd`: the offer chooses for the listener); parts inside
an arc play regardless, since the listener chose the story. No source marks a
commercial's start and end yet, so there are no chapters (R8); see contract §3.2a.

## 012 — Search finds only what Detail can show: transcripts past the gate, words without text
*Date: 2026-10-27*

Only a transcript that passes `transcript_gate.shown` is indexed: in the served
projection's `episodes_fts.transcript` column, and in the web projection's
`search/said/` files, which hold each transcript word's doc numbers and never
the text. A snippet is cut on the device from archive.org's own text at
`transcript_url`, verbatim. This narrows 008, which indexed every fetched
transcript.

**Why**: the 2026-10-27 brief asked that only transcripts above the gate be searchable
(Search by what is said and by air date). A search hit on a looped transcript would show a row whose text
Detail refuses, and a snippet from that text is exactly the garble the gate
exists to keep off screen. Shipping snippets instead of cutting them on the
device was measured and refused: one 80-character snippet per word per
transcript is 11 MB gzipped for the rarest words alone (those in at most 20 of
5,657 transcripts) and 30 MB for those in at most 110, against 4.7 MB for every
word's doc numbers.

**How to apply**: measured 2026-10-27 on the 2026-10-22 research database with
the transcripts-latest cache (5,657 shown of 5,889 fetched): the served
projection fell 59 KB compressed (32.55 to 32.49 MB) and the clean-only seed 3
KB (1.266 to 1.264 MB); the gate-open web projection gained `search/said/`
(91,535 words in 796 files, 12.8 MB raw, 4.7 MB gzip, the largest `co.json` at
387 KB raw, 144 KB gzip) and `search/dates/` (53 year files, the doc rows by air
date, for Search's dates). A word under three letters is not filed.

## 013 — Racist caricature is never recommended and always findable, on a source a reader can open
*Date: 2026-10-28*

`build_db.no_recommend_reason` sets `no_recommend` (the 006 mechanism) for three
kinds of evidence, in this order. A Nazi-state recording: the speech words now
include German compounds (Wahlkampfrede, Rundfunkansprache, Kundgebung), and a
title that opens with the speaker's full name in the German archive's form
("Adolf Hitler - Kulturtagung", "Adolf Hitler vor dem Reichstag"). A recording
whose archive.org item is in archive.org's own `deemphasize` collection. And
racist caricature, from `catalog/editorial/racist_caricature.json`: a series or
title pattern, each with a source that documents it as racial caricature
(Amos 'n' Andy, Beulah, Aunt Jemima, the minstrel show, the Mitchell Minstrels,
Fu Manchu); `not` exempts a program about the act with its reason. The reason
text names the source. Every surface that chooses for the listener already
skips the flag (contract §5 `recommendAnd`); Search, Browse and Detail keep
the episodes.

**Why**: the owner, 2026-10-28: *"If we don't yet have flags for offensive
materials we need to implement them. Archive watch has multiple different flags
for racist materials that allow them to be searched for but never recommended
on the surfaces we want users to leverage for discovery."* The flag existed
for Nazi speeches only, and that rule missed 87 of the regime's own recordings
because their titles name the speaker and the occasion, not a speech word.
archive.org's subject tags were measured and refused as evidence here: the 18
items tagged racism (11), stereotyping (4) or minstrels (3) are mostly programs ABOUT racism
(Pacifica reels, anti-apartheid journalism), and one "minstrels" tag sits on a
107-show variety collection. A guest spot where the Amos 'n' Andy act performs
in character is flagged with the show; an interview or history program about
it is not.

**How to apply**: measured 2026-10-28 on the local research database: 1,016
episodes flagged racist caricature (786 Amos and Andy Show, 89 The Shadow of
Fu Manchu, 59 Beulah, 20 Aunt Jemima, the rest guest spots and minstrel
episodes across 30 series), Nazi-state 97 to 184, 5 more on archive.org's
deemphasize alone; none lost its flag. Add a program with a source a reader can
open, never on a hunch or a bare keyword; exempt one in `not` with its reason.
Left for the owner: Charlie Chan; Frank Watanabe and the Honorable Archie (no
source found); The Goon Show's Fu Manchu parody (exempted); Jungle Jim's
wartime slurs in titles; coon songs and "darkies" in record titles; Blue Coal
Minstrels; Al Jolson's "Mammy".

## 014 — An id that leaves the catalog forwards, permanently: an alias by its recording, else a tombstone
*Date: 2026-10-28*

Every publish compares the new served projection with the one live on
`catalog-latest` (`catalog/tools/forwarding.py`, `build_projection.py
--previous`). Each id the live one served and the new one does not gets an
alias to the served episode now holding its default copy, matched by
archive.org item and file name, or a tombstone when no served episode holds
it. Aliases and tombstones are cumulative, chains collapse, an id served again
sheds both, and the build, the diff, and the publish lock each refuse what
breaks that (contract §3.5). Every client resolves through them in one place
and rewrites what it stored once.

**Why**: an episode id is the person's data, not ours: it sits in their
history, their place in an episode, their queue, their downloads, the rows
their other devices sync, and every link they shared. A parse fix changes ids
(C1, 2026-10-28: 984 served ids left when "43-11-21" stopped reading as
1921-03-11), and the `episode_aliases` table that was meant to catch this had
never been filled, so each fix would have silently broken those records. The
owner, 2026-10-28: *"Let's just get everything set up the way that we want it
to be. We don't have to worry about current users, but we do have to worry
about building for the future."* So this is the permanent mechanism, run on
every publish, not a one-off migration. The recording is the identity because
it is the one thing a parse fix does not change: a title guess would forward a
listener to a different broadcast, which is worse than a dead link. A
tombstone, unlike a missing id, tells a client the id is gone for good, so it
can drop it from a queue; an id a client merely does not know may come from a
newer catalog than the one it holds and is kept.

**How to apply**: measured on the C1 rebuild against the pre-fix rebuild (same
cache, PYTHONHASHSEED=0): 984 ids left, 899 aliased onto 895 episodes, 85
tombstoned (all now hidden under their corrected ids). A pipeline change that
moves ids needs nothing more: the next publish forwards them. Never hand-write
an alias; fix the parse and let the recording decide. Never reuse an id for a
different broadcast. A client rewrite keeps each row's own stamp and is never
uploaded as new, so a device on an older catalog is not overwritten by one on
a newer catalog. Series keys forward too (015).

## 015 — A series key that leaves forwards to the series holding more than half of its recordings, else a tombstone
*Date: 2026-10-28*

Every publish forwards series keys the way 014 forwards episode ids
(`forwarding.forward_series`, tables `series_key_aliases` and
`series_key_tombstones`, contract §3.5): a key the live projection served and
this one does not gets an alias to the served series now holding more than half
of the distinct recordings (archive.org item plus file) of every episode it
served, or a tombstone. Cumulative, chains collapse, a key served again sheds
both, the clean-only projection inherits them, the builder refuses a broken
forwarding, and `publish_diff.py` refuses a key that left with neither. Every
client resolves a key in the same one place as an episode id and rewrites the
follows it kept, once, by the newer stamp.

**Why**: a series key is the person's data too: their follows, the Worker's
follow rows, every series link they shared. 237 of the C1 rebuild's 899 episode
aliases changed series key, and 46 served keys left outright; without this,
each one is a follow that silently stops and a link that opens nothing. The
owner, 2026-10-28: *"Let's just get everything set up the way that we want it
to be. We don't have to worry about current users, but we do have to worry
about building for the future."* More than half, not a plurality: a follow is a
choice of one program, and a series that leaves by splitting ("Tube Talk" into
one series per month) has no single successor; forwarding it to the biggest
fragment would name a different program, which is worse than a dead follow.
The denominator is every recording the series served, so a series mostly taken
down is not forwarded on its remainder.

**How to apply**: measured on the same pair of builds as 014: 46 keys left, 20
aliased (each onto a series holding all of its recordings, the largest 139 of
139 onto Information Please), 26 tombstoned (24 with no recording served
anywhere; "Tube Talk" at most 4 of 26 in one series, "The Big Broadcast" 1 of
20). Any threshold above 15 % gives the same rows today; if a future parse
produces a borderline split, the rule stays at more than half and the split is
a tombstone. Downloads need no series rewrite: their series is read from the
episode id, which 014 forwards.

## 016 — A fact the source contradicts itself on is not shown; a name's digits are not a broadcast date

Q1 audit fixes (2026-10-29), each a builder rule with a fixture test.
(1) A date in a file name that is the item's own upload day (`otrt-9-25-21` on an item
uploaded 2021-09-25) is dropped, never read as 1921 (`otr_parse.is_upload_stamp`); a date
glued to more digits (`004-24-1-1437`, a Hijri year) is not a date. (2) `series - YYMMDD -
NNN - title` is its own family (F2d): F5 had read the YYMMDD as part of the series name and
dated the file by its number. (3) Two ids matched to one Wikidata person on a birth or death
date are one person in the served catalog (`build_projection.same_person`); a name-and-
occupation match alone never merges (Walter Brennan Jr.). (4) A length the file's size cannot
hold (under 8 kbps) is unmeasured: the same recording's derivative gives it, else it is
empty. (5) A copy over 2.5 times the median of three or more is a several-episode file and
is not listed as a copy. (6) A title naming another sponsor of its series shows no sponsor.
(7) A Goldin cast string with an unclosed parenthesis, a trailing `;` or a hedge
("possibly") is split per person, and an OTRR role that is the character the same person's
cast row names is dropped.

**Why**: each was a fact a listener can see and a reader can check: Escape's earliest
episode read 1921; Space Patrol ran 29 hr 46 min (archive.org's own record says 107,185.94 s
for a 4.1 MB file and 451.71 s for its Ogg); Jack Benny's "First show for Jell-O" named
General Tire; Johnny Dollar 1955-10-03 listed a 73-minute five-part file and two copies of
the 1955-08-29 episode; Bud Collyer was credited twice on 1,099 episodes. None is a rights
call and nothing is hidden: it is no longer asserted. Left as the source has them, reported
and not corrected: OTRRpedia's own names with a nickname in parentheses ("Richard (Dick)
Aurandt", 563 episodes; "Alan Reed (aka Teddy Bergman)", 481) are 980 of the 1,043 episodes
D1b counted as Goldin fragments; OTRRpedia's General Tire run (1934-04-06 to 1934-10-28)
overlaps Jell-O's start.

**How to apply**: measured against the main checkout's caches, served episodes 107,369 to
107,190 (179 fewer, 0.17 %; MAX_SHRINK is 2 %): 191 ids left, 12 appeared, 166 of the
departures are Johnny Dollar number-only episodes now filed under the date their file names
carry. 1,311 copies dropped as overlong, 21 impossible lengths removed, 11 upload-day dates
dropped, 51 fewer people, 63 episodes with a Goldin fragment credit down to 6.

## 017 — The picture that leads a show is the show's own, then its star, then who is heard most

*Date: 2026-10-29*

A series' picture (`series.picture`, `picture_kind`, `picture_source`; contract §3.3a) is,
in order: **show**, a file from the show's own record (its Wikidata item's image, logo, poster,
collage or related image; a Commons file whose Structured Data depicts the item; a file whose
own page lists the item's Commons category); **star**, a person the program's OTRRpedia record
marks (title role, Star, Host) heard on at least 3 and a tenth of its credited episodes, else
a regular whom a Wikipedia covers, scored share of credited episodes x `1 + ln(1 + Wikipedias)`;
**person**, the heard-most rule; else the typographic board. A show image needs a match on more
than the title (the item's years, or its description's, overlap ours ±2, or its broadcaster is
our network), an item its own description does not call a television program, a license class
a portrait is served under, a shorter side of 160 px, no television in its name or categories,
and no date of its own outside the run (±2 years of the earliest logged broadcast and our last
episode).

**Why**: the owner, 2026-10-29: *"images/graphics that show the full 'show' are better than
individual contributors. Images that show the star(s) are better than those that show folks that
are less recognizable."* An image is used when its own record carries the evidence (DECISIONS
055/069), and a title alone is no identity (`evidence-gated-catalog-curation` §7). archive.org
cover art is not a source: a sample of 60 shows found uploaded art on 26 items, whose only rights
statement is the uploader's license for the item (DECISIONS 002).

**How to apply**: `art_policy.show_served`, `series_identity`, `series_face`; harvest
`harvest_series_art.py` (`.cache/series_art/`); evidence tables from `enrich_series_art.py`, run
by `enrich_people_art.py`; guard `tests/test_projection_art.py`. MEASURED on the 2026-10-28
caches, 2,036 shows of 5+ episodes: before, 263 wore a person and 1,773 the board; after, 37
show, 261 star, 1 person, 1,737 board (all 10,641: 49 / 309 / 1 / 10,282). Of 251 identity-
checked matches a random 40 checked by eye held 1 wrong item (Twenty Questions, the TV program),
which the television rule now refuses; of the 55 show pictures first served, 1 was wrong (Hilltop House:
a Commons depicts statement on a 1914 photograph of the hotel), and the date rule now refuses it
with 5 more dated before their program (Pal as Lassie 1942, a 1928 Strange as It Seems strip,
George Raft's 1939 trailer, William Gargan 1933, Leon Janney as a child): 49 served. On 42 shows whose title-role
holder has a portrait, the heard-most rule and share x recognizability each pick the title role
32 times (raw sitelink counts: 28); the marks make the title role win, and the 25 shows that
gained a face had none before. Coverage is bounded by Wikidata: 268 of the 2,036 shows match an
item at all.


## 018 — A person is the picture of at most one show

*Date: 2026-10-29*

Of the shows that would be led by the same person's portrait (017's star and person kinds), they
keep one, by this order: a show whose title holds their full name (the Jack Benny Program); then a
marked role (the title role, Star, Host) in a show holding at least half as many of their credited
episodes as their biggest show; then the show with the most of their episodes; then the highest share;
then the series key. Every other show is decided again without
them (its next candidate, else the typographic card), and `series.star` follows. A show's own image is
never affected and never counts.

**Why**: the owner, 2026-10-29, to "one face per star": "Yes". William Conrad led both Gunsmoke
and Escape; 51 people led more than one show. The floor is there because a mark is a title role:
Jack Webb is the title role of Pete Kelly's Blues (7 episodes) and not marked in Dragnet (474), and
the plain "marked first" rule gave Webb to the 7.

**How to apply**: `art_policy.assign_faces`; guard: the contract query "a person's portrait leads at
most one show" (seen failing on the pre-rule projection: 51) and the unit cases in
`tests/test_projection_art.py`. MEASURED on the 2026-10-28 caches (10,641 shows): 82 shows changed their
star, 53 lost their picture to the card; by kind before and after: star 309 to 255 (with 019), person 1 to 1, show
49 to 49, none 10,282 to 10,336 (floor and own-work only). Webb leads Dragnet, Conrad Gunsmoke (Escape falls to Paul Frees),
Superman keeps Bud Collyer, The Whistler Marvin Miller, Perry Mason John Larkin. The named-show rule was
added after the first measure gave Jack Benny to The Grape Nuts Program (735 episodes, Host marked) and left the
Jack Benny Program (950) to Eddie Anderson; with it the star counts are star 258, person 1, show 49, none
10,333, Benny leads the Jack Benny Program, and The Grape Nuts Program falls to Eddie "Rochester" Anderson.
It also gives Mel Blanc the Mel Blanc Show, Dinah Shore her show, Walter Winchell, Frances Langford and
Charlie Ruggles theirs, and Boris Karloff the Karloff Collection (16 shows changed against the floor-only rule).


## 019 — An own-work license the picture's own date contradicts is not served

*Date: 2026-10-29*

A portrait (or a show image) whose file page gives the uploader's own license (`{{self|...}}`, PD-self,
PD-user, or a Creative Commons license with `source={{own}}`) is refused when the file's own date is
after the death of the person it is of (Wikidata's death; for a show image, the earliest death among
the people the program's record marks). A public-domain template on a scan the uploader calls their own
is not an own-work license and is unaffected.

**Why**: File:Kollmar.jpg led Boston Blackie: "a photograph I took of Richard Kollmar and his
fiancee", `{{self|cc-by-sa-4.0}}`, dated 2019; Kollmar died in 1971. An uploader's word is not
evidence (`evidence-gated-catalog-curation`), and here the word contradicts itself.

**How to apply**: `art_policy.implausible_own_work`, `enrich_people_art.own_work` (the `own_work`
column of `people_art` and `series_art`); guard: `retrace` in `tests/test_projection_art.py` (seen failing
on a projection built before the rule: it lists the removed files) and the unit cases. MEASURED: 177 of
3,875 person files and 39 of 288 show files are own work; 19 served portraits removed, none replaced, no
show image (2,174 to 2,155 portraits). Of five checked by eye, all five were period photographs no
uploader could have taken (Kollmar, Madge Evans and Billy Halop studio portraits, a Dick Elliott television
still, and Oliver Wakefield's file, a theatre programme page, not a portrait at all). Removed: Audrey Call,
Billy Halop, Dick Elliott, Don Albert, Eddie Arcaro, Gaylord Carter, Hugo Weisgall, Irve Tunick, Jack
Wilson, Joan Barton, Ken Carson, Madge Evans, Max Miller, Nathan Van Cleave, Norman Rose, Oliver Wakefield,
Richard Kollmar, Samson Raphaelson, Yoichi Hiraoka.


## 020 — A build's output never depends on the hash seed

*Date: 2026-10-30*

Two builds of one cache under different `PYTHONHASHSEED` values publish the same projection. Wherever
a set or a count's ties set an order a row can depend on (which spelling names a series alias, which
series key a Goldin record links through, the order of a series' networks), the order is sorted.

**Why**: CI pins `PYTHONHASHSEED=0`, which hid it; two local builds differed by about 400 credit rows
and 74 network rows (first run of `tools/check_build_determinism.py`, before the fix: 172 credit
rows, 49 episodes, 3 people and 4 series differed).

**How to apply**: `tools/check_build_determinism.py [seedA seedB]` runs the whole chain twice and compares
every table (about 20 minutes, so not in `run_all.sh`); run it after touching `build_db.py` or
`enrich_db.py`. Sorted: `build_db.build_registry` (names), `enrich_db.SeriesMap.by_dates`, the OTRR
program loop, a series' networks.


## 021 — A portrait under the size floor gives way to a larger file of the same person showing one face

*Date: 2026-10-30*

A person's portrait is still their own image (Wikidata P18) of the most permissive class, unless it fills
less than the largest window a client draws (`art_policy.LARGEST_SLOT`, 300: tvOS's show tile; `fill_px` is
the crop height every client's `windowFill` compares). Then a file of the same person that shows one face
and fills more is served, the one that fills most, an own image before a stand-in. A stand-in may be a file
whose Structured Data depicts the person, only when the detector read exactly one confident face on it, it
passes every other check `served` makes, and the person has a served own image. A group never replaces a
portrait, and nobody gains a face this way.

**Why**: the size floor (uniform-imagery-design §4) draws the title block under it, so the Jack Benny Program,
led by Jack Benny, drew "JB" on every tile: his own image, JackBenny1958Cropped.jpg, is 174 x 333 and its crop
147 px. NBC's 1938 photograph of him alone (1139 x 1479, a depicts file) fills 513. A depicts file was refused
because it is often a group (DECISIONS 069 in the app log); one face is the evidence that this one is not,
and the depicts statement is on the image's own record (owner 2026-10-21). Ranking by size alone was tried and
refused: it gave David Rose a photograph of him with three soldiers and Rod Cameron a theater program.

**How to apply**: `art_policy.pick`, `alternate`, `crop_rect`, `fill_px`, `face_count`; `people_art.faces`
(`enrich_people_art.py`); guard: `floor_misses` in `tests/test_projection_art.py` (seen failing on the
projection built before the rule: 12 people) and the fixture's controls. MEASURED on the 2026-10-29 caches:
12 of 2,155 portraits change, every one checked by eye a single, right person (Jack Benny, Gracie Allen,
Marian Jordan, Parkyakarkus, Jan Miner, Ona Munson, Charles Winninger, Bennett Cerf, Fay Wray, Ben Hecht,
George du Maurier, Gene Roddenberry). Led shows drawing the title block: at a 200 window 22 to 21, at 300
50 to 48 (the Jack Benny Program and Hilltop House). The rest have no larger file: 17 of the 22 at 200 would
fill if the clients' crop widened toward the largest square instead of the title block, a client rule.


## 022 — Display titles and names are derived from the data, and never reorder a series

*Date: 2026-10-30*

`episodes.title` and `series.name` are the display forms (`titles.display_title`, `display_name`); the
source's are kept in `raw_title` and `raw_name` where they differ, and search indexes both. Beyond the
2026-10-22 rules: a leading episode code (EP001, #257), a leading zero-padded number or run of numbers,
a duration (14m42s), a " - " part that is a code (32-22, xxxx) or a first part that is a lone number,
and the series' own name (two words or more, at the start before a separator or as a part) are stripped
where words remain. An all-capitals title takes the case the catalog's own mixed-case titles write each
word in (articles and short joining words lower), and a run-together word of ten letters or more is split
only when every piece is a word at least three titles spell on their own (three letters or more, a listed
two-letter word, never an acronym, never two short words in a row) and exactly one fewest-piece split exists.
A series whose order would change with a leading number dropped keeps the 2026-10-22 rules: with no date and
no number, "03 - Mrs. Hudson" is what lists it third. `sort_name` is the display name's key.

**Why**: the owner's catalog rule, no AI-written copy: a title is the source's words, so the rules only remove
and recase, and every word out is a word the raw title spelled. Upload habits put "EP001 TARZANSFIRSTBIRTHDAY",
"0005 - The Babe Ruth Collection - Harry The Hat - 32-22 - 14m42s" and "01 The Hobbit" on screen and at the
top of A to Z. A larger dictionary split real words ("BEAUTIES" to "Beau Ties", "CORSICAN" to "COR sic an",
"POSTTOASTIES" to "Post to as Ties"); each limit above is one of those refusals.

**How to apply**: `titles.py` (`Words` is built once per build from every title and name; no client
re-derives); `build_projection.py`; guards `tests/test_titles.py` (fixture vocabulary; four mutations seen
failing) and the contract checks in `tests/test_projection.py`. MEASURED on the 2026-10-29 caches: 3,125 of
107,190 served titles change beyond the 2026-10-22 rules (45 by a split), 902 of 10,641 series names, 41
series (794 episodes) keep the older rules for their order, and 116 all-capitals titles keep a long word
whole. Arcs: 451 to 455, the four new ones parts whose leading numbers had hidden a shared name ("Epilogue
Chapter 1, 2"). Known residue: a brand split on proven words ("MAYFIELD" to "May Field"), and a series named
for its work drops that name ("The Magic Flute - Mozart" to "Mozart").


## 023 — A display rule never deletes a letter, splits a spelled name, or drops a name said once

*Date: 2026-10-30*

Amends 022. On the iPad two Barbershop Quartet episodes read "ArbershopQuartet barbershopQuartet" and "Ouvenir
barbershopQuartet". The rules did not strip those letters: the archive.org files are named
`ArbershopQuartet_barbershopQuartet.mp3` and `Ouvenir_barbershopQuartet.mp3` (the item's own metadata title
reads "arbershop Quartet"), so the missing "B" and "S" are the source's and `raw_title` equals `title`. What the
rules owe the reader is only what the dictionary proves. Three changes: (1) a token with one lower-to-capital
hump is split when both halves (four letters or more) are words at least three titles spell on their own and
the whole is not spelled twice ("barbershopQuartet" waits for a third title to spell "barbershop"; "MacArthur"
stays whole); (2) a run-together split keeps joined any pieces a mixed-case title spells joined ("MAYFIELDCIGARETTES"
to "Mayfield Cigarettes", not "May Field Cigarettes"); (3) a series name is stripped from a title only when two
or more of that series' episodes carry it, so "The Magic Flute - Mozart" under the one-episode series "Magic
Flute" keeps its words.

**Why**: the owner's catalog rule, no invented words: a rule may remove and recase, and every word out is a word
the raw title spelled. "Mozart" lost the work; "May Field" split a name a title spells whole.

**How to apply**: `titles.py` (`Words.hump`, `Words._whole`, `Words.spelled`, `series_titles`); guard
`tests/test_titles.py` (five cases seen failing on the 022 code). MEASURED on the 2026-10-29 caches: 676 of
121,907 episode titles change from the 022 build (570 humps split, 106 series names kept) and 64 series names
(humps); no schema change, so no client change, and the apps see it with the next cache Release and catalog publish.


## 024 — Direction D's data: a genre from the records' own keywords, ranked voices, picture grades, and same-day as a query

*Date: 2026-10-30*

Four things direction D's design asked of the pipeline (`docs/research/design/directions/d/direction.md`, "Pipeline
work D needs"). (1) **A genre for a series no OTRRpedia label, RadioEchoes tag or LibriVox listing places**, only from
a word its own records carry: Wikidata's `genre` on an item matched on the years or the network, else the one genre
that more than half of the series' archive.org items name in their subject keywords or the genre tag of their default
copy's file (`genres.KEYWORD`, exact whole words; "drama" yields to a specific genre that also passes; two specific
genres, or none, leave it NULL). An item counts only when every served default copy in it belongs to the one series:
a day's broadcasts and a collector's compilation carry keywords for the item, not for any program in it (found by
looking: "NBC, WEAF, NY" read as a soap opera because its day-long item said so). A collection never counts
("audio_news" is where an uploader files everything that is not music: it put a Thanksgiving record show under
News). The source is stored: `series.genre_source` is `archive.org` or `wikidata:genre`. (2) **`voices`**, the 300 most
heard people, ranked by served episodes they are heard on (`art_policy.VOICE_ROLES`: on-air credits plus announcers
and commercial spokespeople; a writer or conductor is not a voice). (3) **`art.grade`**, `"k,o"` per picture, from
the luminance range of the picture inside the crop a slot shows (uniform-imagery-design section 2),
measured once (`measure_art_grade.py`, `.cache/art_grade.json`). (4) **`sameDay`** is not published: it is a
documented query (contract 3.3b).

**Why**: the owner's catalog rules (evidence or nothing; never a guess from a title) and the owner's picture rule
(2026-10-29: the pictures must read as one set). A genre only from the record, held to one program per item, loses
coverage and keeps the rule; a table of the other broadcasts that night costs 0.68 MB deflated for what an index
returns in 15 microseconds.

**How to apply**: `tools/enrich_genres.py` runs after `enrich_photo_archives.py` (the publish workflow does);
`build_projection.py` reads `series_genre`, `.cache/art_grade.json` (absent: no grades, every client takes the
identity) and writes `voices`; `build_web_projection.py` writes `index/voices.json` and the art arrays end with the
grade. Guards: `tests/test_genre_evidence.py`, `tests/test_projection.py` (voices, grade limits, same-day plan, each
with a broken control), `tests/test_web_projection.py`. MEASURED 2026-10-30 on the 2026-10-29 caches: of 8,519
served series with no genre, 1,543 get one (all `archive.org`; no unplaced series has a Wikidata genre) and 6,976
stay unassigned; of the 834 shows (five episodes or more) with none, 89 get one (47 drama, 14 science fiction, 13
mystery, 6 documentary, 5 comedy, 3 news, 1 serial), 745 stay on the neutral board; a version that let multi-series
items speak assigned 220 of the 834 and misread the day compilations, so the 131 it added are held back, not
guessed. Voices: 300 rows. Grades: 2,184 pictures measured, 1,461 graded (51 at the 1.6 cap), 723 the identity,
none unreadable. Size on the 2026-10-29 build: the app database 125,087,744 to 125,161,472 bytes (+74 KB) and its
download 25,433,689 to 25,463,104 (+29 KB, 0.12%); the web's `index/voices.json` 19.4 KB, 5.1 KB gzipped. A new
cache Release is needed for the grades (`art_grade.json` is a new harvest file); the genres and voices need none.


## 025 — Raw uploader text never reaches a display field: clean it from its source, compose it from data, or withhold it

*Date: 2026-10-31*

Audit: `audits/2026-10-31-display-text.md`. Owner, 2026-10-31: "I don't want raw text uploads to show at all. There is
no benefit to having raw text that is meaningless within the app ... Titles without context don't belong in the app ...
If it means writing with AI, based upon data, that is okay. The goal is to avoid AI writing titles that it doesn't know
(making them up)." Amends 022 and 023 (their protections stand: a rule removes and recases, never cuts a word) and the
"no AI-written copy" line (a title may be composed from the episode's own fields, never invented).

For every episode, in order: (1) the source's title, cleaned (`titles.py`, which now also drops rip tags, shelf and
track codes and doubled punctuation, and sets a title with no capital in the catalog's case); (2) a title composed from
data, "Series, April 26, 1952" (series name + air date) or "Series, episode 112" (series name + number), recorded with
the fields it used; (3) otherwise the episode is withheld from the apps. A series still named by an upload habit (a date,
an identifier, a file name, an uploader's grab bag, an item titled by an upload code) is withheld with its episodes.
Withheld rows stay in the research database untouched, with a reason code (`tools/display_text.py`; the build writes
`display_text.json` beside the projection and the counts into the projection's `meta.displayText`). Upstream, three
evidence rules (`tools/reattribute.py`, `build_db.improve_attribution`) put more of the catalog under a real name: a file
whose name BEGINS with a known program moves to it when the rest is a title that program has, or its own date is inside
the program's run (recorded in the episode's `identity.reattributed`); an unregistered series takes its name from the
item's own title when that spells the same letters, or from the ID3 album written on 80% of its files; a file's own ID3
title beats a title that only restates the file name. The parser also reads `YYYY MM DD` (spaces) as a date: it had read
"1959 10" as a series.

**Why**: the owner's catalog rule is no invented words, and her reading of it is that a meaningless raw string is worse
than a composed or absent one. The measured defects were uploader habits (297 series named for a date, 3,840 empty or
placeholder titles, 3,322 rip tags), not facts about the programs.

**How to apply**: a new display rule goes in `titles.py` with a fixture and a case seen failing; a new withhold reason in
`display_text.py` with a control; never read a file name, identifier or folder date into a display field. Guard:
`tests/test_display_text.py` (fixtures, and over `PROJECTION` the live artifact fails it: 297 date-named series).
`tests/test_reattribute.py`, `tests/test_titles.py`, `tests/test_otr_parse.py`. MEASURED on the 2026-10-29 caches, see the
audit for the table: series 10,641 to 8,740, episodes 107,190 to 103,027 (3.9%, so the publish needs a `shrink_reason`);
episode ids that changed are forwarded by recording (`forwarding.py`), no client change. A cache Release is not needed.


## 026 — Scope is drama and spoken story; a misspelled or numbered series is the program it spells, by evidence

*Date: 2026-10-31*

Amends 025 (P-7). Owner, 2026-10-31: "Drama and spoken story only." Keep radio drama, comedy, audio plays, readings,
serials, and the variety and news shows of radio's golden age; withhold university concerts, music sets and lecture
series, kept in the research database with a reason code. And: "Titles without context don't belong in the app ...
Never invent." Five rules, each only on evidence a reader can open:

1. **A title that is one word and a number** ("TopSecret15", "Hunting300") is a file name: composed from the series
   name and date or number, else the episode is withheld (`display_text.readable_title`).
2. **A series within two letters of one program** ("Top Sercet", "Yours Truly Johny Dollar") joins it
   (`reattribute.near_program`, `build_db.merge_near_names`) only when exactly one program is that near, the names are
   spelled with the same words (one joining word may differ: "Murder At Midnight"; "Lux Radio Theater - AU" is another
   production and stays), and the episodes agree: a title the program has, or every dated episode inside its run, a year
   either side. Recorded in the episode's `identity.reattributed`. "ABC Radio Workshop" is one letter from "CBS Radio
   Workshop" and stays: 1953 is outside its 1956-57 run.
3. **Numbered volumes** ("CBS Mystery Theater Fantasy Selection 1 to 8", "Reel 1, 2") that share a base name become one
   series (`reattribute.disc_groups`, `build_db.merge_disc_series`; LibriVox projects excluded, each is a work). A base
   that names a distribution service ("American Armed Forces Radio No 62", "AFRS V Disc 4") is no program and never
   becomes one: each file moves to the program its own name begins with (`stem_program(loose)`: the program's name leads
   the file name, hyphenated or behind a shelf code), and the rest of the disc is held back (`series_is_a_numbered_disc`).
   An undated volume file loses its bare number as identity (two volumes both have a number 1).
4. **An apostrophe** is restored only from a name a registry spells with it ("The Witch's Tale" for "The Witchs Tale",
   from the series' recorded names): `display_text.repair_apostrophe`; the same letters, one such spelling, never a guess.
   Also: an item title whose trailing parenthetical the series name carries on past ("Ray Bradbury: Bradbury Reads
   Bradbury (Listening Library, 1975)") names the series with the parenthetical dropped (62 series).
5. **Scope.** `tools/enrich_scope.py` (after `enrich_genres.py`) writes `series_scope(series_key, kind, reason, evidence,
   items)`; the build withholds the series as `out_of_scope_concert|lecture|music_set`. Never classified: a program a
   registry names (OTRR, RadioEchoes, the spine), a LibriVox project, a series with a genre label, a series half of whose
   items' own keywords name a spoken genre, a name with a dramatic word (reading, play, story ...), a series on
   `editorial/scope_review.json` (a reviewed keep list, each with a reason; none yet). Evidence: *concert*: concert or
   recital in the name; one performer on every file's ID3 artist with "live" in the name. *lecture*: lecture, symposium,
   colloquium or convocation in the name; or `content_kind = lecture` on 60% of the episodes (build_db's finding-aid
   speaker rule). *music set*: archive.org subject keywords (jazz, big band, bluegrass, opera ...) on 60% of the series'
   own items, or a band, orchestra or choir name with a music collection (`audio_music`, `78rpm`, `etree`); an item that
   feeds several series is a compilation and is never read. An episode whose own title is a V-Disc is a music record
   (`out_of_scope_music_record`).

**Why**: the owner's scope and no-invention rules. Every merge is a fact a reader can check in the dates or titles; none
is a likeness of a name. The 2026-10-31 live sample showed the same upload habit in four more shapes (a file name that
survived, a typo that made a second show, a disc number that made 93 shows, a garbled uploader name).

**How to apply**: a new scope word goes in `enrich_scope.py` with a fixture in `tests/test_scope.py` and a control; a
program wrongly caught goes on `editorial/scope_review.json` with its reason, never a looser rule. Guards:
`tests/test_scope.py`, `tests/test_reattribute.py`, `tests/test_display_text.py` (each seen failing on the 62e7d02 tools;
the projection guard fails on the live artifact with 37 one-word-and-number titles). MEASURED on the 2026-10-29 caches:
series 8,763 to 6,980 and episodes 103,077 to 96,397 (6.5%, so the publish needs a `shrink_reason`). Withheld, in
episodes: lecture 2,017, music set 667, concert 95, V-Disc records 487, numbered discs 3,404 (93 series, about 2,350
of them V-Discs), uploader grab bags 1,076 to 1,469. Merged: 34 misspelled series (452 files), 21 volume series
(274 files); 247 disc files moved to their programs by the loose rule (more by the dated rule once hyphenated stems parse); one-word-and-number titles 37 to 0; apostrophes restored on 40
names. Forwarding against the live projection: 7,670 episode ids left, 744 aliased, 6,926 tombstoned, none neither;
1,802 series keys left, 50 aliased, 1,752 tombstoned. Station slots: 0 changed against the live `stations.json`.
Known residue: "Science Fiction 1968" (OTRR names it, so the build does not call it a grab bag) keeps its name;
"Poetry and Modern Man" (a talk about poetry, kind lecture) and a DJ show that is unlisted music stay or go on the
data alone.


## 027 — Every string the apps render is audited, not every column we chose; the last pass undoes upload habits and adds no word

*Date: 2026-10-31*

Amends 025 and 026 (P-8). Owner, 2026-10-31: "I don't want raw text uploads to show at all ... Titles without context
don't belong in the app. If it means writing with AI, based upon data, that is okay." Never invent.

1. **The audit starts from the clients' rendering code**, not from the columns the pipeline picked: 31 fields in
   `audits/2026-10-31-display-fields.md`. P-6 and P-7 audited series names and episode titles only, so roles with broken
   encodings (202), recording identifiers shown as names, wiki markup in picture credits and 10,523 titles in uploader
   casing went unseen.
2. **`tools/polish.py` is the one last pass** (series names, titles, `aka`, sponsors, roles, characters, person names,
   recording labels), and `tools/field_defects.py` is the one classifier the build, the guard and the audit share.
   A text still carrying a hard defect after the pass is composed from data or withheld (`display_text.readable_title`,
   `series_withheld`), never shown.
3. **Apostrophes** are restored from a dictionary of unambiguous contractions (`Dont`, `Isnt`; `Lets` only as the first
   word, because it is a verb elsewhere) or from exactly one independent witness spelling (`episode_witnesses`), never
   from a guess ("Witchs" needs a source).
4. **`recordings.label`** (additive column, contract 3.2): an `OTRR_` identifier is the Old Time Radio Researchers; else
   the item's own title cleaned (organization before " - ", count and rip tags dropped, run-together words split, a
   shouted word set in case); NULL for an item that is a single broadcast or whose title restates one. Clients show the
   label, else "Recording N", never the identifier.
5. **Scope additions** (`enrich_scope.py`): a band remote ("Remote-HarryJames", "Band Remotes") is music; a run-together
   music-group name ("ArbershopQuartet barbershopQuartet") is music without keywords because a broken name has none to
   read. **Speeches stay.** The first P-8 pass withheld speeches and addresses (28 series); the owner ruled the same day
   "Keep them": historical speeches and wartime addresses (Churchill, FDR, Truman, Lindbergh, Nimitz, the Hitler
   speeches) are the spoken word of radio's golden age and are in scope. The rule was removed whole; no pass may
   withhold a series or episode for being a speech (stated in `enrich_scope.py`'s docstring). Nazi-state recordings keep
   `no_recommend` (never recommended, always findable).
6. **Pictures and plays**: credit lines lose wiki markup and links (`art_policy.clean_author`); a play's title loses
   cataloguer boilerplate and each author gets a `display` name.

**Why**: the owner's no-raw-uploads and no-invention rules; an audit that starts from the schema finds only what the
schema's author already looked at.

**How to apply**: a new displayed field goes in the inventory and in `field_defects.FIELDS`; a new habit gets a rule in
`polish.py` with a fixture and a control in `tests/test_display_fields.py`. The guard fails on the 2026-10-31 live
projection (about 30 classes of defect) and passes on the rebuild. MEASURED on the 2026-10-30 caches against the live
projection: episode titles changed 13,111 of 95,641, series names 1,496, series 6,980 to 6,767 (band
remotes 28, file-name and date fragments, run-together names), episodes 96,397 to 95,641 (-0.8%, inside the 2% floor, so
no `shrink_reason` is needed; if the merge guard is run against a fresher live count, use "P-8 scope: band
remotes, upload fragments, 2026-10-31"). Arcs 335 to 455 (`Ep01of18` now parses as a part). Station slots changed:
0 (`build_stations.py kept`). Two builds under different hash seeds publish identical tables. Episode ids are unchanged
by display text; forwarding is recomputed by the publish as usual. The publish workflow should also run
`PROJECTION=out/publish/ear-drama.sqlite python3 tests/test_display_fields.py` beside the other real-artifact tests
(a workflow edit, outside this change).

## 028 — A name an upload cut, numbered or strung together is its source's own words or withheld; one show under several names is folded only on evidence (P-9)

*Date: 2026-11-04*

Amends 025 to 027. Owner rulings stand: raw upload text never shows; a name comes from a source, cleaned residue or the
record's own data, never invented; no context means withheld, counted, kept in the research database; speeches stay.

1. **One pass, `display_text.clean_series_name`**, run in `build_projection.py` after `polish_name`. Classes: page or side
   fragment ("Superman page01", "Side 2"), cut-off tail (an unclosed bracket, a bare Part or Side; "On the Sunny Side" is
   whole), episode code ("- s01e01", "Deel18"), uploader initials, a glued count or month ("Jukebox31", "Dec18"), reel
   compilations (a reel word and dot-joined programs: one program keeps its name, several are withheld). Each removes words the
   uploader added and adds none. A residue under four letters or a numbered stub ("Vintage No 2") is withheld
   (`series_name_has_no_context`); the others carry `series_name_is_a_fragment`, `series_is_a_reel_compilation`,
   `series_name_joins_programs`.
2. **A leading number goes only as a track number** (`track_numbered`): the series is upload-named (a registry program may be
   really numbered: 33 Half Moon Street, 2000 Plus), three upload-named names within two of its number write the number the
   same way, and the next word is not a quantity ("100 Years").
3. **Same show, several names** (`merge_into`) folds series only on data: names differing by quotes or "&" for "and", keys
   differing by a leading track number, the same single air date, or fragments whose cleaned name is another fragment's or a
   registry program's name or alias. A LibriVox reading and a broadcast are different productions and are never folded. Episodes
   are read under the surviving key (a TEMP view over `episodes`), so the departed key forwards through `series_key_aliases`
   (forwarding.py) with no second mechanism.
4. **Left for the owner:** pairs with the same name and different key stems or dates (The Hobbit 01thehobbit and hobbit,
   Noel Coward Hay Fever 09a/09), and Christopher Marlowe's Faustus (1964 and 1970 productions, kept apart).
5. **Guards** in `tests/test_display_text.py`: fixtures for each class with its control, and over the real projection no name
   the pass would change, no run of track-numbered names, no show split by quotes, "&" or a track number, no title cut off
   mid-bracket.


## 029 — A complete notice removes on its own; the bar of "a claim a reader can open" is for what we hide unprompted
*Date: 2026-11-04*

A take-down notice with every element of 17 U.S.C. section 512(c)(3) removes the
recording without a record to open. `takedown/index.html` no longer asks for one.
"A claim a reader can open" (Decision 001, `evidence-gated-catalog-curation` rule 1)
stays the bar for what the pipeline hides on its own initiative.

**Why**: the owner, 2026-11-04, on Archive Watch's seven proposals: *"All of these
proposals seem incredibly reasonable."* and *"Let's keep personal details out of the
public repo."* Refusing a complete notice for want of extra evidence may cost the
safe harbor Decision 001 relies on.

**How to apply**:
- The public `editorial/takedowns.json` holds `{date, case, scope, key}` and never a
  claimant or a letter link. The requester's details sit in the Worker's D1 table
  `takedown_cases` (`worker/src/takedown.js`), erased three years after a case closes
  (hourly cron; privacy page says so). Old `claimant` / `letter_url` fields are not read.
- `.github/workflows/takedown-check.yml` runs `tools/takedown_cases.py judge` every six
  hours, then lists, records, and dispatches `catalog-publish.yml`. A complete notice
  removes unless the evidence contradicts it. Contradictions go to the owner as an issue
  to answer `remove` or `keep`: a claim naming only a word of a longer title; a recording
  old enough to have no recording right (pre-1926 in 2026) whose archive.org record shows
  no modern layer; a privacy request or incomplete notice. A record that could not be
  read contradicts nothing. A modern layer (a restoration or remaster, new narration, a
  music bed, a re-recording, a post-1971 date, read from archive.org's own record) removes
  even a word-only claim. No audio is decoded: the film-only signals were not ported.
- At most 5 automatic removals a run; the rest wait as holds, so a false sworn form
  cannot do much.
- One footer link, no highlight. The page also says what happens after a mistake and
  that repeat infringers lose the service.
- Nothing a requester wrote reaches a log, issue or the public list, links and the
  work's name included. `tests/test_takedown_check.py` plants a requester and fails if
  it appears; the same run with a leak in place is part of the test.

## 030 — A show's "about" is its Wikipedia article's lead, attributed; a matched script is a link out
*Date: 2026-11-09*

A series carries an `about` only when its English Wikipedia article is the one its
Wikidata match names and that article is about the radio program; the text is the
article's own lead, unchanged but for residue, with "Wikipedia", the article URL and
CC BY-SA 4.0 beside it. An episode whose broadcast matches a script carries a link to
that script's page at its host (`script_url`, `script_source`), whatever the script's
rights: we link out and neither host nor cast it (rights item 16 and Decision 068's
castable rule are unchanged).

**Why**: the owner, 2026-11-09: *"we need to significantly upgrade the individual show
pages with actual info for the show if possible. Most people will have no idea what the
shows are about and they will need an entry point to know whether or not they should
listen. ... ear dramas that have a recording and a script should allow for accessing the
script easily."* No AI copy and no raw upload text may show (AGENTS.md; display-text
ruling 2026-10-31), so the words must come from a human source a reader can open.
Wikipedia's leads are human-written, licensed for reuse with attribution, and already
reached through the Wikidata match the art and witnesses rely on. A wrong "about" is
worse than none: it tells a listener what a show is not.

**How to apply**:
- `tools/harvest_ext_wikipedia_about.py` (after `enrich_external.py`) reads the intro,
  page Wikidata id, short description and canonical URL of every matched article into
  `.cache/wikipedia/about.json`; it stores what Wikipedia said, never a verdict.
  `--report` prints each series' verdict with its evidence; spot-check it after a harvest.
- `tools/series_about.py` decides: the page's `wikibase_item` is the matched qid; the
  short description says radio and names no person, station, character, film, novel or
  franchise (with none, the first sentence names a radio program); the first two
  sentences say "radio". Prefer skipping: The Shadow's article (a fictional character)
  gives that series nothing. `enrich_external.py` writes the rows to `series_about`.
- Trim to whole paragraphs up to 900 characters, else whole sentences of the first;
  never mid-sentence. Strip only template residue (empty parentheses, IPA, citation
  marks). The projection copies `about_text`, `about_source`, `about_url`; the web series
  page carries `about: {text, source, url, license}`. Clients show the source and license
  with a link to the article wherever the text shows.
- Scripts: `episode_scripts.link_outs` uses Decision 068's match rules 1-3 (the research
  database's series + date match, the same date and series, agreeing titles) and drops
  only rule 4 (castable). A source needs a name in `SOURCE_NAME`; today that is the
  Generic Radio Workshop.
- One script id everywhere: `<source>:<the source's own id>` (`grw:<GRW id>`), published as
  `episodes.script_id` / web `scriptId` beside the link; a castable bundle id is the same id
  with a hyphen (`grw-A1` is `grw:A1`, `gut-49295` is `gut:49295`), so a reader resolves a
  GRW broadcast script and a stage play the same way (`episode_scripts.scheme_id`).
- Read-along groundwork (owner, 2026-11-09: *"We will be building a feature for plays,
  radio dramas, and ear dramas that will allow reading the script as the voice actors are
  saying those words ... anything we are building for the ability to read the scripts
  should be with this in mind."*): `build_db.py` keeps each matched script's parsed cues in
  the research database's `script_cues` (script id, order, line id, kind, speaker, spoken
  words), never published. Read-along then needs two things: a rights basis to SHOW the
  text (GRW's permission, or a script whose own record frees it; rights items 15/16
  unchanged until then), and cue-to-audio alignment. archive.org's automatic transcripts
  carry segment timings only: `{stem}.autogenerated.vtt` beside each `.autogenerated.txt`
  holds WebVTT cues of a line or two (measured 2026-11-09 on Cavalcade of America
  1951-12-11: 538 cues over 28 minutes, about 3 s each, no word times, no speakers). The
  pipeline caches only the `.txt` today, so alignment starts by caching the `.vtt` and
  matching cue words to transcript segments (fuzzy, in order), interpolating within a
  segment.
- A new `about.json` reaches the apps only through a new cache Release (README).

## 031 — One broadcast in one place, one show under one name, every copy labeled (P-10)
*Date: 2026-11-09*

Owner, 2026-11-09: *"we need to do significant audits on the database, as I see lots of things in recordings that
still are called 'Recording 2'. Also, I see a lot of things that seem disconnected from their shows."* Extends 028's
`merge_same_shows` (same TEMP-view mechanism, same forwarding; no second mechanism). Every fold is read from the data
and listed in `display_text.json` under `folded` (series with their rule, episodes) for review.

1. **A broadcast filed under two series is one episode** (`display_text.same_broadcasts`): the same full air date and
   the same title (six letters or more, not the series' own name, not composed from the date), when a series is
   upload-named, the two share an archive.org item, or the two series repeat each other at least 3 times. One
   coincidence between two registry programs ("A Christmas Carol" on December 24) is two productions. The survivor
   is the episode of the series with fewer partner series (a compilation repeats many shows), then a registry
   program, then the larger. The folded episode's copies become the survivor's further copies (after its own, the
   same file once) and its id forwards by recording (014). A copy the audit served as unclaimed never joins an
   episode served as clean (the clean-only public web would carry it under the clean line); the reverse is allowed,
   the stricter line holds. The rights vocabulary is untouched.
2. **A series that is one program joins it** (`display_text.same_program`, then `dissolve`), each rule needing every
   dated episode inside the program's run (a year either side) and the program to be the larger: *alias* (its name
   spells a registry alias: "FM&M"), *variant* (names differ by the, show, program, radio or hour: "Red Skelton"),
   *item* (half its episodes come from items titled with one registry program's name and collection words only,
   feeding no third series, three dated episodes, no production qualifier like "(South Africa)", and a season name or
   a shared broadcast: "Grape Nuts Program" is "Jack Benny - Single Episodes - 1932-1934"), *initials* ("GG Season
   05", with a shared broadcast and one program with those initials), *prefix* ("Escape the Birds", dated, the rest an
   episode's own title or a number), *shared* (an upload-named series more than half of whose dated broadcasts are
   one larger series'). A LibriVox project never folds. A moved episode on a date its new series holds, with a title
   one contains, is that broadcast. 028's fragment rule now also finds a registry program of the same cleaned name
   ("The Whistler reel" beside "The Whistler"). An arc whose first part was folded in keeps that part's whole id.
3. **Every copy of an episode with several has a label** (`polish.copy_labels`; contract 3.2): the source name when
   no other copy shares it, else the name or nothing and the first fact that differs, read from the copy's own row
   (variant, partial, clearly longer or shorter, a bitrate 25% apart, the item's upload year, the length in minutes),
   and "Best copy" / "Another copy" only when the rows hold nothing that differs. Never the identifier, never a word
   the row does not support; NULL stays a client fallback only.
4. **Raw title classes** (`display_text.episode_text`, `decide_episode`, `polish.polish_title`): a reel track tail
   (".t01": the reel's name is no title, unless it names the series and one title), "1942-xx-xx" (the year kept at
   the end), the series' initials with a date, date code, "#" or zero-padded number or SxxEyy ("OMB #001", "CGS #055";
   a bare number and a network stay), a trailing code a series' titles carry three times or more ("(DM)", "(JR)"; a
   network's stays), "xx" in front, "Production N" / "Tape N", recording-condition notes ("clipped"), "(Combines all
   dates)", a glued small word ("WithThe"), a series' one-word name plus s before a word ("Tarzans First Birthday": the
   series name is the witness), and a title that only repeats its series' name, composed from the date or number when
   the record has one (else the name is the work's title).

**Why**: the owner's two reports, measured on the live data (manifest 2026-11-08): the 1947-11-09 Home row showed
"Corner Drug Store" under Jack Benny and under "Grape Nuts Program" (735 OTRR Jack Benny singles named for a sponsor),
the same Chase and Sanborn broadcast in two series, a season-named series, and 21,974 copies that read "Recording N".
A person who taps a broadcast should land in its show; a fold on a likeness of names alone would be a guess, so each
rule names its evidence and a control proves its refusal.

**How to apply**: a new fold rule goes in `display_text.py` with a fixture and a control in
`tests/test_same_broadcast.py`; a wrong fold is fixed by tightening its evidence, never by a hand-written alias.
Guards over the real projection: no two series repeat each other's broadcasts 3 times or share an item, no multi-copy
episode has an unlabeled copy, no reel track tail, xx-date or recurring shelf code (seen failing on the unchanged
tools' dry-run projection: 21,974 bare copies, the Michael Fisher / baseball pairs, 271 reel tails, 5+ coded series).
MEASURED on the 2026-10-30 cache Release against the live projection (PYTHONHASHSEED 0 and 7 publish identical
tables): series 6,745 to 6,640, one-episode series 3,952 to 3,906 (two or fewer 4,542 to 4,496); episodes 95,587 to
91,301 (-4.5%, so the publish needs a `shrink_reason`, e.g. "P-10: duplicate broadcasts folded into their shows,
2026-11-09"): 4,042 duplicate broadcasts folded (every one aliased to the episode now holding its copy), 245 reel
tracks whose only title was the reel's name withheld (tombstoned); 97 series folded (66 by these rules: alias 3,
variant 32, item 3, initials 13, prefix 1, shared 14; merge_into 31), series keys 76 aliased, 29 tombstoned (series
of withheld reel tracks only). Copies with no label 21,974 to 0; copies sharing a label within an episode 14,771 to
1,701. Titles changed on episodes served before and after: 2,906 ("(DM)" 837 to 0, ".tNN" 271 to 0, xx-dates 132 to
4, series-initials prefixes 728 to 128 (the rest are networks and stations), titles that only repeat the series'
name 1,315 to 918 (no date or number), "clipped"/"xx"/"WithThe" 344 to 35).
**Left for the owner**: "The Shadow" is hidden by its series renewals, but its season uploads ("Season 11
(9-7-47 to 5-30-48)", 27 episodes) are served as their own series and "Season 17" joined "The Shadow Recreations" by
shared broadcasts: a rights question, not a display one. Two registry programs that are one show on air (The Chase
and Sanborn Hour and Edgar Bergen and Charlie McCarthy; The Fred Allen Show and Town Hall Tonight) keep both series;
their shared broadcasts fold.

## 032 — A rights hide follows the work; a grab bag is not a series; forwarding starts at launch (P-11)
*Date: 2026-11-09*

Owner, 2026-11-09: *"Obviously The Shadow is still under copyright. All seasons should be hidden if the copyright is
still active. Obviously, a grab bag of uploads isn't a series. ... These are incredibly easy questions to answer using
our own rules for how we build."* and *"I'm really not sure what you are saying is 'passing' when we are attempting to
find issues in the database."* And on forwarding: *"the app has not launched yet. Forwarding content only matters if
folks are going to look for it at the old location ... We are trying to get everything set up correctly the first time
and not create a bunch of cruft for things that were set up incorrectly the first time and had to be fixed before
launch."* A data audit: each rule below was found in the real build and is measured there.

1. **A rights hide follows the work** (`tools/same_work.py`, `build_db.follow_work`). The audit judged an episode by
   its series key, so a work hidden on a claim (005's named claimant, a series takedown, 10+ live script renewals, a
   renewed script) stayed served wherever an upload named it otherwise. After the first pass, an episode it served is
   the work's when: *broadcast*, it has the same full air date and title (six letters or more, a trailing
   parenthetical note dropped) as an episode hidden on such a claim, and its series is upload-named, shares the item,
   carries an item whose own name names the work, or repeats the work's broadcasts 3 times (031's test); it takes that
   episode's verdict. *series*, an upload-named series more than half of whose dated episodes (3 at least) are the
   work's broadcasts goes whole ("Season 11 (9-7-47 to 5-30-48)"). *named*, an upload-named series carrying the work's
   name as whole words, not followed by "of"/"'s" ("The Shadow of a Gunman" is another work), with one of the work's
   titles, a date inside its run, or the "Work - Title" form, goes whole ("20 best The Shadow", "The Shadow
   Recreations": a re-performance of a claimed script is the claimed work). Those are judged by the same audit under
   the work's key, the same claims file, no second list; the evidence leads with `same_work`. A post-1972 date or a
   foreign producer describes one production and is not followed. LibriVox never.
2. **A grab bag is not a series** (`reattribute.grab_bag`, `build_db.merge_grab_bags`). A series is an uploader's or
   collection's mixed bag when (*item*) it is named for an archive.org item whose files the build filed under 5+
   series and two registry programs lead its file names or it holds under half the item; (*programs*) three registry
   programs lead a quarter of its file names; (*collection*) its name is a collection's ("Christmas Shows",
   "Singles and Doubles", "Golden Age", "... Radio News", "Weekend", "Audition Recordings", a year or decades of news,
   an uploader's news files) with two programs leading its files or a mixed item. A registry program whose logs span 40
   years at most is judged by its name only; LibriVox never; "Mixed Doubles", "The Wizard of Odds" and "NBC News" are
   programs. Each bag file moves to the program its name begins with when the program has its title or its date is in
   the run (stem_program, gated); an undated piece of a bag that made its own series by its file name ("Richard Nixon"
   from "Grandpa's Old Time Radio Stories") and an undated bag file a registry program took by its name alone with no
   title it has ("Bob Hope #3") go back to the bag. The projection passes the bag through P-10 as a donor only (it
   never survives a fold, never receives one, never joins or is joined by same_program, dissolve or merge_into), then
   withholds what is left (`series_is_a_grab_bag`; the old `series_is_an_uploaders_grab_bag` now donates the same way).
   A dated piece with its own name stays a single (display-text ruling: a name and a date are context).
3. **Rights, two holes the audit sample found** (`audit_audio_rights.foreign_series`, `modern_date`). A one-recording
   series whose item title or file name names a non-US broadcaster is non-US (006): the old two-recording floor let
   every single BBC upload through. A BBC programme id in brackets ("[b007k108]") names a BBC broadcast; a series whose
   files mostly carry one is a BBC programme (Jack Benny's one Radio 4 Extra copy is not most of Jack Benny). An
   undated episode whose own file name or title carries a full date after 1972-02-15 outside brackets is post-1972
   ("BBC R4 SD - A Slow Air ... 20121201", "The-Big-Broadcast-2003-05-04"); a bracketed or parenthesized date is a note
   on the copy ("[Rpt 2019-01-07]", "(Recreation 4-22-2016)") and is never read.
4. **Forwarding starts at launch** (`forwarding.LAUNCHED`). Until it holds the launch date, every build publishes the
   alias and tombstone tables empty and carries nothing from the live projection; pre-launch fixes leave no trail, and
   `publish_diff.py` reports ids that left instead of refusing them. The mechanism and its fixtures stay (its tests run
   it as it will run after launch); set `LAUNCHED` in the commit that launches.

**Why**: the owner's own rules already answered each case: a claim a reader can open hides the work (005), not a
series key; a series is a program, and an uploader's bag is an upload habit (025-028); no context means withheld
(display-text ruling 2026-10-31); non-US and post-1972 productions are hidden (006). The guards that passed before
checked shapes; none asked whether a hidden work was served under another name.

**How to apply**: a new follow rule goes in `same_work.py` with a fixture and a control in `tests/test_same_work.py`; a
bag rule in `reattribute.grab_bag` with both in `tests/test_grab_bag.py`; a program wrongly caught is fixed by
tightening the evidence, never by a list of keys. Guards over the real build (in the publish's contract step): no
served episode is the broadcast of an episode hidden on a claim that follows the work; no served upload-named series
carries a hidden work's name with its titles or dates; no served series is a grab bag by the same test run on what is
served. Each failed on the unchanged tools' dry-run artifacts (94 broadcast leaks, 5+ named series, 57 bags).
MEASURED on the catalog-2026-11-09 Release against the live projection (PYTHONHASHSEED 0, `catalog_dryrun.sh
--with-suites` green): series 6,640 to 5,594, one-episode series 3,906 to 3,393, episodes 91,301 to 82,177 (-10.0%, so
the publish needs a `shrink_reason`, e.g. "P-11: rights follow the work, grab bags withheld, BBC and post-1972 holes
closed, 2026-11-09"). Of the 9,350 ids that left (226 appeared): 5,325 withheld with their bag and 2,489 more that were bag pieces or
name-only bag files returned to it (204 bags: item 149, collection 50, programs 5; 389 bag files moved to the program
their name begins with), 519 bag broadcasts folded into the show that holds them, 709 non-US (BBC 963 of the 1,128
newly flagged series, CBC 122, a BBC programme id 25), 175 post-1972 by a date in their own name, 131 the hidden work's
(research database: 139 episodes, broadcast 102, series 16, named 21; The Shadow's three season uploads, "The Shadow
Recreations", "20 best The Shadow", "Types of The Shadow Radio", the Ghost of Radio singles, "House of Horror"; a Vic
and Sade, a Fibber McGee renewed script, a Free Company renewed script, a Nick Carter). Forwarding: 0 aliases and 0
tombstones published (the live projection carried 9,059 aliases, 13,234 tombstones, 334 series aliases and 3,740 series
tombstones). Home day files for ten dates: 1,290 rows to 1,183, every bag row gone. **Left** (each a class the next
pass can take by rule): undated episodes of real shows in mixed uploads with no date or known title go with the bag
("W B Hickok", 240 Wild Bill Hickok files; "Deadline - Have Gun Will Travel", whose program name trails); Dutch, Japanese
and other non-English productions with no broadcaster named (archive.org's `language` field is on few of them, and
006's non-US rule would also take the Hitler speeches 027 keeps: an owner question); Australian "(AU)"/"Aus NN" uploads;
baseball-game collections ("Classic Baseball on the Radio"), which hold games, not programs; one show under two names
where the spelling differs and nothing is dated ("Big Jon and Sparky"/"Sparkie", "Tarzan"/"Tarzan (all runs)");
fragments of one broadcast filed as singles ("Orson Welles War of the Worlds 10 30" beside the Mercury Theatre);
modern recordings whose date is not a full date ("Oct 2019"); raw titles inside real shows ("Blackstonethe Magic
Detective48 10 03 01The Ghost...").

## 033 — What P-11 left open, each decided by a rule we already had (P-12)
*Date: 2026-11-09*

Owner, 2026-11-09: *"These are incredibly easy questions to answer using our own rules for how we build."* and *"I'm
really not sure what you are saying is 'passing' when we are attempting to find issues in the database."* Nothing here
is a new policy: each class is a case of 006 (non-US and post-1972 productions hidden; music shows hidden), 026 (scope
is drama and spoken story; a misspelled or abbreviated series is the program it spells, by evidence), 027 (speeches
stay), 025 (raw upload text never shows: clean it from its source, compose it from data, or withhold it) or 031 (one
broadcast in one place, one show under one name). The app has not launched, so nothing changed here forwards (032).

1. **A show under its initials or another spelling is that show** (026; `reattribute.renamed_program`,
   `build_db.merge_renamed`, before the grab-bag pass). An upload-named series whose words are a registry program's
   with some written as initials ("W B Hickok" for Wild Bill Hickok) or spelled another way (each word the same or two
   letters apart with the same first letter, one extra word inside the name at most: "Big Jon And Sparky", "Big John
   and Little Sparky" for Big Jon and Sparkie) joins it when exactly one program is that near and its episodes agree:
   three of its titles the program has (all, when it has fewer), read as `stem_program` reads a file's rest, or every
   date inside the run. Undated is fine: an episode needs no date. The renamed key then resolves to the program, so a
   file named "W B Hickok 051 - The Treasure of Old Number" moves too. A name with a production label ("Lux Radio
   Theater - AU") or an extra word at an edge ("Suspense AFRS") is another production; two programs that near
   ("Bill Stern Colgate Sports Newsreel": two registry spellings) leave it where it is.
2. **Non-US productions** (006), three new readings of the record: a production label the series' name, most of its
   items' titles, or the episode's own title or file name carries ("- AU", "(Aus)", "Aus 62", "[SA]", "(South
   Africa)", "(UK)", "Sth African"); "Aussie" or an Australian station and city in item metadata; OTRRpedia's own
   broadcast history when every run is outside the USA. **Language**: archive.org's `language` field (now kept in the
   research database's `items.language`), else the title's script or two function words of another language and none
   of English, else a Dutch or German genre word on the item ("hoorspel", "luisterboek", "Hörspiel"). Exempt exactly
   what 027 keeps, a speech or address (speech, address, Rede, Ansprache, Kundgebung, Aufruf, Parteitag, Kongress,
   discours, discurso ... in the title, file or item record), plus a US government service broadcasting abroad and
   any program OTRRpedia gives a US run (an item's language field does not outweigh a registry's broadcast history:
   Hello Americans, the Newly Discovered Casebook). LibriVox is not read: its recordings are PD-dedicated readings,
   not another country's broadcasts, and 006's concern is a claim regime, not a language.
3. **Out of scope** (026; `enrich_scope.py`, kind `sports`, reason `out_of_scope_sports`): a series whose name names a
   game broadcast (a sport and a broadcast word, a sporting event's own name, a sport alone), whoever names it; a sports
   talk or story show ("Bill Stern Sports Newsreel", "Red Grange Football Show") names no game and stays. A series
   named for V-Discs is music records. A registry program with no story label (OTRRpedia or RadioEchoes) whose own
   items' subject keywords name music on 60% of its episodes is a music show (006's stricter music rule, from data).
4. **One show under two names** (026, 031). Spelling variants are rule 1. A collection's note on a program's name is
   the program ("Tarzan (all runs)", "(Combines all dates)": `display_text.COLLECTION_NOTE`, then 028's fragment fold).
   Two registry programs that are one star's show under a sponsor- or title-era name fold (`display_text.same_show`)
   when both map to the same OTRRpedia programs and nothing else (`registry_alias`), or they share an OTRRpedia program
   and more than half of the smaller one's dated episodes aired on nights the larger holds (`same_nights`); every date
   inside the larger's run. The nights are the stronger evidence. Their same-night episodes are one broadcast (the
   catalog's identity for a dated episode is the series and the night).
5. **A piece of one broadcast filed as a single** (031; `display_text.contained_broadcasts`): an upload-named series'
   episode on the same full date as exactly one registry program's episode, one title's letters (eight or more)
   inside the other's, folds in as a copy. A title composed from the series' name is read as that name. Rights as in
   031: an unclaimed copy never joins a clean episode ("AFRS Thanksgiving Special" stays apart from Command
   Performance's).
6. **A year after 1972 dates a production after 1972** (006; `audit_audio_rights.modern_date(partial=True)`): a month
   and year ("Oct 2019"), a day, month and year with a four-digit year ("14.03.1988"), a year on its own ("Upstate
   Radio Theatre 2004"), a bracket holding only a date ("(2015)", "[2013]"), in the episode's own title or file name,
   folders included ("Bob & Ray - 1973 - WOR, NY - Skits/..."); an upload-named series' own name ("WKBW 1973 Halloween
   Show"). Not read: a bracket with words ("[Rpt BBC7 3 Oct 2003]", "(Recreation 4-22-2016)"), a bracketed date beside
   the copy's own date (032's rebroadcast note), a year the series' own name carries ("2000 Plus"), a title that is
   only a year ("1984"); a dated episode reads only a bracketed year or a month-year. A two-digit year read as 1920-26
   in an item uploaded within three years after the 20YY reading is this century's ("The Glowing Dial" 2020).
7. **Raw titles** (025): lower-to-capital humps split when every piece is a word the catalog spells (two letters at
   least: "Meta Tells Ted Off", "No Leg To Stand On"); markup ("<strong>"); a leading shelf or date code, alone or
   behind the series' name ("67073A-", "460507 249.5", "Crime Does Not Pay-500529-34-"); a collector's credit ("Tom C.
   Miller Collection"), a bracketed note ("(Radio Comedy)"), a network or station alone ("NBC", "WOR, NY") or "Xx"
   where a title should be; the uploader's signature ("D.D.Teoli Jr. A.C") on a title as on a name; a series name's sort
   letter ("zSherlock Holmes"), trailing date code ("Big City Nights 30 10 13") or leading two-letter code ("Rc
   Superman": no context, withheld). A title an upload cut off is restored from a witness of the same episode already
   harvested (OTRR, GOLDINdex, Haendiges, Wikipedia) that begins with every letter of it; with none, a title ending on
   a dangling small word is composed or withheld. "The Silver Clippe" is rule 5: the same day's "Menace to the Silver
   Clipper".
8. **Grab bags are judged on what is served** (032; `build_projection.served_bags`): a series left a bag once rules
   above withhold its other files is withheld as a bag, by the same test the publish's guard runs.

**Why**: the owner's rules already decided each case; P-11 listed them as open. A guard that passes only proves the
shapes it checks, so each new guard asks whether the build serves something a rule withholds.

**How to apply**: a new reading goes beside its rule (`audit_audio_rights.py`, `enrich_scope.py`, `reattribute.py`,
`display_text.py`) with a fixture and a control in `tests/test_p12_audit.py`. A wrong catch is fixed by tightening the
evidence, never by a list of keys. Guards over the real build (`tests/test_p12_audit.py`, in the publish's contract
step): no served episode in another language (speeches and US-run programs kept); no served episode or series with a
production label; no served undated episode with a year after 1972; no served series naming a game broadcast or
V-Discs; no served upload-named series that is one program under its initials or spelling; no two served registry
series that are one show; no piece of one broadcast served as a single. Each failed on the P-11 dry-run artifacts of
the unchanged tools (1,334 other-language episodes, 418 labeled series and episodes, 577 modern undated episodes, 14
game or V-Disc series, 2 spelled series, 4 same-show pairs, 98 broadcast pieces).
MEASURED on the catalog-2026-11-09 Release against the P-11 build (PYTHONHASHSEED 0, `catalog_dryrun.sh --with-suites`
green): series 5,594 to 4,954, one-episode series 3,393 to 2,986, episodes 82,177 to 75,057 (-8.7%, so the publish
needs a `shrink_reason`, e.g. "P-12: non-US and modern productions, game broadcasts and music shows withheld; shows
under other names joined, 2026-11-09"). Newly hidden by source, in research-database episodes: OTRRpedia runs only
outside the USA 952, archive.org language 569, the title's words 755, a Dutch or German genre word 1,163, a label on
the series or its items 415, a label on the episode 105, a year after 1972 in the episode's own name 532 to 2,235, in
an upload-named series' name 31; non-US broadcasters named in item metadata 8,228 to 9,833. Scope: 20 game-broadcast
series (1,705 episodes withheld), 8 music shows and 7 V-Disc series (music withheld 733 to 1,227). Joined to their
program: by initials 338 episodes (W B Hickok 220 into Wild Bill Hickok, V Point 98, AFRS P 20), by spelling 330
(Great Gildersleeves 102, Big Jon And Sparky 96, Martin Lewis Show 34, Grand Old Opry 31, Top Sercet 15, Dick Tracey 12,
Big John and Little Sparky 11 ...). One show under two names: Chase and Sanborn Program into Edgar Bergen and Charlie
McCarthy, Hour of Smiles and Town Hall Tonight into The Fred Allen Show, The New Adventures of Sherlock Holmes into
The Newly Discovered Casebook of Sherlock Holmes (the larger keeps its name), Stars in the Air into Screen Guild
Theater, Adventures of Babe Ruth into Babe Ruth Collection; name folds (merge_into, "Tarzan (all runs)") 23 to 65;
the 1947-11-09 Home row now lists Bergen once. Titles restored from witnesses 91. Home day files for ten dates: 1,175
rows to 1,147. **Left, each by a rule**: undated parts ("War of the Worlds Part 1-4") have no night to fold on (031);
"Bill Stern Colgate Sports Newsreel" is near two registry spellings (026: exactly one); humps whose pieces the catalog
never spells ("JrsSecret") stay (023); a production no record dates or labels (NPR's 1981 Star Wars) is not knowable
from the record (001: not knowing is not a claim); "AFRS Thanksgiving Special" stays beside Command Performance's
episode (031: an unclaimed copy never joins a clean one); speeches in other languages (027) and LibriVox readings in
other languages (PD-dedicated, not another country's broadcast) stay.

## 034 — A fold keeps the program's own title, and the key follows the name; a dry run checks only its own build
*Date: 2026-11-09*

Amends 028, 031 and 033's folds. Nothing here is a new policy: 025 (a display name is the source's own words) and 026
(a series is the program it spells), applied to the one choice every fold makes.

1. **The surviving name is the program's own title, by evidence** (`display_text.name_survivors`, run on every fold
   path: `merge_into`, `same_program`, `same_show`, `dissolve`, after the folds are decided and before composed titles
   are written). In each group (a survivor and every series folded into it) the name kept is, in order: the one the
   most program sources write, OTRRpedia, RadioGOLDINdex, and Wikipedia/Wikidata counted as one encyclopedia
   (`program_witnesses`: `series_map`, `goldin_records`, `series_wikidata`; the group's witnesses pooled, since it is
   one show); then the one that is not upload-shaped (`upload_shaped`: Collection, Singles, a trailing Project, Reel,
   Season/Volume/Part N, an episode count; or a sponsor's name when another is not); then a registry program's over an
   upload-named series'; then the larger. The same name either way keeps the survivor's key ("Tarzan (all runs)"). The
   key follows the chosen name; episode ids do not change. `display_text.json` lists each change under
   `folded.named` with its reason.
2. **A show still under an upload-shaped name takes the one program name its sources write**
   (`display_text.witness_name`): exactly one name that is not upload-shaped, among the witnesses for it and every
   series folded into it; two names, or none, and the name stands. Listed under `folded.titled`.
3. **A dry run starts from an empty workdir** (`tools/catalog_dryrun.py`): a reused `--workdir` is emptied first, and
   each step prints the build it checks (the restored Release, the projection's hash, write time, whether this run
   wrote it, and its `generatedAt`). A reused workdir let the suites step (which runs before the build) read the
   previous run's `out/publish`, so its guards checked stale data.

**Why**: P-12 folded The New Adventures of Sherlock Holmes (the Rathbone/Bruce program's title, written by OTRRpedia,
GOLDINdex and Wikipedia) into "The Newly Discovered Casebook of Sherlock Holmes" and Adventures of Babe Ruth into
"Babe Ruth Collection" because the larger series' key and name survived. Size says which upload held more files, not
what the program was called. A guard that checks stale artifacts proves nothing about the build it reports on.

**How to apply**: a new fold path returns its {old: new} map and goes through `name_survivors`; never pick a survivor
by size alone. A wrong name is fixed by the evidence (a witness, an upload-shaped word), never by a list of keys.
Guard over the real build (`tests/test_p12_audit.py`, in the publish's contract step): no served series' name is
upload-shaped where a program source names its show (seen failing on the unchanged tools' dry-run artifacts of
catalog-2026-11-09: "Babe Ruth Collection" with "Adventures of Babe Ruth"/"Babe Ruth", "Boris Karloff Collection" with
"Boris Karloff Show"). 032's grab-bag guard reads a file led by a program the build folded into a series as that
series' own (`display_text.json` `merged`): renamed, the Sherlock group's "Sherlock Holmes ..." files had read as
another program's and flagged it a bag. MEASURED on the catalog-2026-11-09 Release (PYTHONHASHSEED 0): series 4,954 and episodes
75,057 unchanged, no episode id changed; names changed: The Newly Discovered Casebook of Sherlock Holmes (449 episodes)
is The New Adventures of Sherlock Holmes, Babe Ruth Collection (19) is Adventures of Babe Ruth, Beyond Teaching
Series (14) is Beyond Teaching, Commercials (126) is Radio Commercials (each by witness), Boris Karloff Collection (10)
is Boris Karloff Show; 9 composed titles follow their series' new name. The Fred Allen Show, Edgar Bergen and Charlie
McCarthy and Screen Guild Theater keep their names (the most witnessed). **Left**: the Casebook series is the build's
home for OTRRpedia's umbrella program "Sherlock Holmes" (8101), so the New Adventures group still carries every
Sherlock Holmes production it held (a 1934 Richard Gordon broadcast among them): which production an episode is
belongs to the fold rules (031, 033), not to the name.

## 035 — A series is one production: a fold never joins what the credits, runs, networks and witnesses separate
*Date: 2026-11-09*

Amends 031, 033 and 034's folds. Nothing here is a new policy: 026 (a series is the program it is; an adaptation of the
same character by another producer, network, run or cast is another program), 025/034 (a name is a source's own words)
and 006 (non-US productions are hidden), applied to the catch-all programs the folds trusted.

1. **The split** (`display_text.productions`, run by `build_projection.split_productions` after every fold and after
   034's naming). Evidence (`build_projection.production_inputs`): the cast its credits name and the performers
   RadioGOLDINdex's record of the broadcast names; the program name that record writes (linked to the episode, a credit
   taken from it, or an unlinked record of the same night whose name carries every word the series' names share); each
   broadcast's network; the registry's broadcast runs (`program_runs`). A principal is a cast member on 3 episodes;
   principals credited together on 2 broadcasts are one cast (Nigel Bruce joins Rathbone's seasons to Tom Conway's; one
   shared credit may be a slip). Each cast's dated broadcasts are a block (two years apart, two blocks), and so is a run
   of 3 uncredited broadcasts that carries a program name. In air order a block starts another production on
   *silence* (two years no registry run covers, and two casts sharing no one, or different program names) or on a
   *boundary* (the network changes where they meet and the names differ). One cast is always one production; a recast
   under one name and network is one program (Mr. Keen, Red Ryder, Johnny Dollar); with no registry runs a gap in the
   surviving recordings is no silence on the air. An episode is placed by its cast, else its date inside exactly one
   production's span, else (undated) the nights its title aired (this series' dated broadcasts of it, RadioGOLDINdex's
   records of it, a trailing date note dropped) inside exactly one span. The rest is the remainder.
2. **Names and keys** (034). Each production takes the program name most of its broadcasts carry; the one named as the
   series keeps the key (and its picture and "about"); another takes the key of its own name, with its first year when
   that key is taken. The remainder stays together under the registry's own name for the program the series was filed
   under (OTRR's shortest name, a collection note dropped): it is what OTRRpedia files there and no evidence places, so
   it is neither the largest production nor withheld (001: not knowing is not a claim). Two series may carry one name
   (two productions a source names alike); their years tell them apart. `display_text.json` lists each split under
   `folded.split` with its witnesses.
3. **A registry vouches only for its own country** (033's exemption; `audit_audio_rights.us_program`,
   `us_series_keys`). A program's US run outweighs an item's language field only when its record is all American: a run
   in another country or a title with a production label ("Sherlock Holmes [SA]", 8101's United Kingdom run) means the
   program files other countries' productions, and its US run does not speak for a German or Dutch recording under it.

**Why**: OTRRpedia's "Sherlock Holmes" (8101) files Richard Gordon's NBC run, Rathbone and Bruce, John Stanley's Mutual
seasons, Gielgud and Richardson's 1955 series, the BBC's Hobbs and Shelley, German and Dutch radio plays and modern
productions under one id; the folds trusted it, so "The New Adventures of Sherlock Holmes" held all of them. The
original Casebook/New Adventures fold is checked here too: Tom Conway's 1946-47 ABC season is Rathbone's production
(Nigel Bruce, the same writers, RadioGOLDINdex's same title); Stanley's is another (another cast, network, writer and
title). Ben Wright's 1949-50 season has no served broadcast.

**How to apply**: a new kind of evidence goes in `production_inputs` (both the split and the guard read it), a new
separation in `productions`, each with a fixture and a control in `tests/test_productions.py`. A wrong split is fixed by
tightening the evidence, never by a list of keys. Guard over the real build (`tests/test_productions.py`, in the
publish's contract step): no served series holds two productions the same evidence separates; seen failing on the
unchanged tools' dry-run artifacts of catalog-2026-11-09 (4 series: The New Adventures of Sherlock Holmes in 4
productions, Tarzan, Chandu the Magician, Lights Out). `tests/test_p12_audit.py`'s language guard now exempts only the
series `us_series_keys` vouches for; on the unchanged build it failed with 36 German and Dutch Sherlock episodes.
MEASURED on the catalog-2026-11-09 Release (PYTHONHASHSEED 0, `catalog_dryrun.sh --with-suites` green): series 4,954 to
4,964, episodes 75,057 to 75,021 (37 research episodes newly hidden as `rec_foreign_origin`, all under 8101: German BR
Hörspiele, Dutch, Italian; none newly served). Split, 1,245 episodes in 4 series:
- The New Adventures of Sherlock Holmes (413): The New Adventures of Sherlock Holmes 1939-47, Rathbone/Bruce/Conway, 178
  (68 undated placed by their titles' nights); Sherlock Holmes 1947-49, John Stanley, Mutual, 80; The Adventures of
  Sherlock Holmes 1955, Gielgud/Richardson, NBC, 12; The Adventures of Sherlock Holmes 1959-69, Hobbs/Shelley, 55;
  remainder "Sherlock Holmes" 88 (the 1932-36 Gordon and Hector broadcasts among them: too few credits or witnesses to
  stand as a production).
- Tarzan (400): Tarzan of the Apes 1932-36, syndicated, 232; Tarzan 1951-53, Lamont Johnson, 117; remainder 51.
- Chandu the Magician (282): 1932-35, Gayne Whitman, 102; 1948-49, Tom Collins, 167; remainder 13.
- Lights Out (150): 1936-43 (Oboler, NBC then CBS), 98; 1945-46 NBC summer runs, 13; remainder 39.
Read for mistakes: no served one-program show split (Johnny Dollar, The Shadow, Superman, Mr. Keen, Red Ryder, The Fred
Allen Show, Burns and Allen stay whole: their casts bridge or their names agree). Forwarding: none (032).
**Left, each by a rule**: the Gielgud (1955, "BBC origination, NBC net rebroadcast") and Hobbs/Shelley (BBC Home
Service) productions are served: 006 hides non-US productions on the evidence the rights audit reads (item records,
OTRRpedia runs), and neither names the BBC; RadioGOLDINdex's `source_text` does, a reading the audit does not yet make
(the next pass for 006, not a display rule). The Gordon-era broadcasts and undated pieces with no credit, witness or
title night stay in their remainder (001). Superman, Dracula, Frankenstein, A Christmas Carol and The Mysterious
Traveler hold one production by this evidence (Frankenstein and Dracula are undated; A Christmas Carol's years are
single broadcasts, no run).

## 036 — Who originated a broadcast is read from RadioGOLDINdex; a date note on a title dates it (P-13)
*Date: 2026-11-09*

What 035 left open, each a case of a rule we had: 006 (non-US productions are hidden; WWII propaganda is never
recommended and always findable), 001 (not knowing is not a claim), 025 (raw upload text never shows) and the parser's
own date conventions. The app has not launched, so nothing here forwards (032).

1. **Non-US by RadioGOLDINdex's Source** (`audit_audio_rights.goldin_origin`, `goldin_productions`;
   `build_db.goldin_foreign`, on the records `enrich_db.link_goldin` links, now shared by both). The originator a
   record names is the producer: a segment naming an origination, production or syndication ("BBC origination, NBC
   net rebroadcast", "Grace Gibson syndication (Australia)", "CBC net, Toronto origination"), else the station or
   network it names. A carrier's copy (a rebroadcast, aircheck, recording, relay, simulcast, coverage, a station's
   date note, a commercial release, and the station an aircheck was taken from) never says who made it. A US party
   named beside the originator, as a co-producer, or as the network it was made for makes the reading joint and
   unread: "NBC net origination, CBC rebroadcast", "NBC net, BBC rebroadcast", "CBS net origination for the BBC" and
   "transcribed in London for NBC" are US; "BBC/CBS co-production", "BBC origination for Mutual" and "Mutual net, CBC,
   Toronto origination" are joint; a city alone ("NBC Blue net, Montreal origination") is no producer. Non-US:
   BBC, CBC, Radio-Canada and Canadian call signs, Australian producers (Grace Gibson, Macquarie, Artransa, ABC
   Australia), SABC and Springbok, Radio New Zealand, Radio Luxembourg, Towers of London, German, French, Dutch and
   Japanese broadcasters, and the like. Read three ways: *episode*, its own record or a record of its night whose
   program names its series (035's witness test, `display_text.program_namer`); *run*, a program's dated records with
   no two-year silence, two non-US at least, outnumbering the US ones and none naming a US origination (a program
   whose weeks alternate, "Transatlantic Call", is not one production), is one production, and holds the episodes
   of every series it maps to or names dated inside it, or undated with every night its title aired inside it; and
   *series*, its episodes' records non-US on two and half (foreign_series' share), applied per episode. A series an
   all-American registry record vouches for (033, 035) reads only an explicit origination, never a foreign carrier's
   copy ("BBC7" is a rebroadcast of an American show). Kept, as 033 keeps them from the language rule: a speech or
   address (027), an episode `no_recommend` already marks, and the Axis states' own radio before 1945-09-02 (Lord Haw
   Haw, Tokyo Rose's Zero Hour, the Hitler broadcasts): WWII propaganda, findable (006). LibriVox is never read.
2. **A date note on an undated episode's own title or file name dates it** (`otr_parse.title_date_note`,
   `build_db.first_parse`): a bracket holding only a date ("The Viennese Strangler (04-09-45)") or a date ending a
   title ("Barry Gray 49-10-07", "Father Coughlin 38-11-20 (fixed)"), the only date in it. Read by the parser's own
   conventions: two-digit years YY-MM-DD, else MM-DD-YY (`_date`; "19-07-45" is not guessed); a four-digit year last
   is month-day, or day-month when the first field cannot be a month; never on or after 1972-02-15 (a bracketed date
   is never read as a modern one, 032); upload-day digits and this century's two-digit years are not a broadcast's
   (`is_upload_stamp`, `modern_two_digit`). A bracket with words ("[Rpt 1966-10-16]") is a note on the copy, and two
   dates are not known apart. A name that is only a date ("Johnny Dollar/1957/06-15-57") notes no title: 33 of the 38
   such files fall the day before the logged broadcast, so they are left to the logs. The title loses the note (025),
   and so does any title whose note restates its episode's own date.

**Why**: 035 measured that the 1955 Gielgud/Richardson and 1959-69 Hobbs/Shelley Sherlock Holmes productions were
served because the audit read only item records and OTRRpedia runs, though RadioGOLDINdex, a source the build already
links, names the BBC as their origin. A note a title carries is the file's own words for its night; withholding the
date it states while serving the note in the title broke 025 twice.

**How to apply**: a new producer or carrier phrase goes in `GOLDIN_NON_US`, `GOLDIN_US` or `GOLDIN_COPY` with a
fixture and a control in `tests/test_p13_audit.py`; a wrong reading is fixed by tightening the evidence, never by a
list of keys. Guards over the real build (`tests/test_p13_audit.py`, in the publish's contract step): no served
episode is a production RadioGOLDINdex names a non-US origin for; no served undated episode carries a date note the
build would read on its own title or file name; no served title carries a note restating its own date. Seen failing on
the unchanged tools' dry-run artifacts of catalog-2026-11-09 (437 foreign episodes, 270 undated notes, 25 restating
titles) and, mid-change, on a build that missed "(fixed)" after the date (3).
MEASURED on the catalog-2026-11-09 Release against the 035 build (PYTHONHASHSEED 0, `catalog_dryrun.sh --with-suites`
green): series 4,964 to 4,954, episodes 75,021 to 74,166 (-1.1%). RadioGOLDINdex origin: 447 research episodes newly
hidden as `rec_foreign_origin` (episode 248, run by date 109, run by its title's nights 9, series 81; BBC 303, Towers
of London 70, Radio Luxembourg 62, Australian producers 10, CBC 1, Springbok 1), 421 of them served before: The Goon
Show 191, the Gielgud/Richardson and Hobbs/Shelley Sherlock Holmes 70, The Lives of Harry Lime 62, Horatio Hornblower
54, London Column 10, The Ovaltineys 8, The Witch's Tale's Australian transcriptions 7, Living in an Atomic Age 7,
London Forum 4, Famous Jury Trials' Grace Gibson remakes 2, London Calling 2, and one BBC origination each in An
American in England ("The Yanks Are Here"), Columbia Workshop ("Death of a Queen"), Transatlantic Call and a BBC
programme. Read for mistakes: the Rathbone/Bruce, Stanley and Gordon broadcasts stay; the Axis readings (Hitler, Lord
Haw Haw, Zero Hour, German Radio) stay as propaganda. Dates: 441 research episodes dated from a note (288 kept), served
undated episodes 32,591 to 31,918 (dated copies join the night's broadcast: The New Adventures of Sherlock Holmes 178 to
116 episodes, every one still served). Spot check, 20 kept at random against RadioGOLDINdex and OTRR records of the
same night: 16 agree, 4 have no witness, none differs; over all 288 kept, 218 agree, 59 have no witness, 11 differ.
**Left, each by a rule**: seven Gielgud and Hobbs/Shelley broadcasts dated outside any RadioGOLDINdex run (the 1954
Light Programme airings, 1955-05-01, 1955-12-13, 1957-11-05) stay in the remainder 035's split leaves them in; carrying
a production's rights verdict to its cast-placed siblings is the split's next pass, not this reading's. Of the 11 note
dates a same-program witness puts on another night, the syndicated transcriptions (The Haunting Hour 3, The Sealed Book
2) aired on different nights by station; two Casebook notes are a day or a digit off (09-02-45 for 09-03, 02-17 for
12-17): a note a witness contradicts is 016's case and the next pass for this reading.

## 037 — A split never leaves a run's own broadcasts in a second series of its name; a slipped date is not shown; two-digit years by the parser's own order (P-14)
*Date: 2026-11-09*

What 035 and 036 left in the served catalog, each a case of a rule we had: 035 (a series is one production; a
silence separates productions), 016 (a fact the source contradicts itself on is not shown), 006 (post-1972
productions are hidden), 025 (no raw upload text; a title or date only from the record) and the parser's own date
conventions. The app has not launched, so nothing here forwards (032).

1. **A production reaches a silence** (`display_text.productions`). A dated broadcast outside every production's
   span, less than two years (SILENCE_DAYS) from exactly one, is that production's; a cast-placed broadcast a silence
   from its production's broadcasts is placed as any date is (035: a stray date is no block). The remainder had held
   "Tarzan" 1951-01-04 (a week before the run's first recording) and the 1953 broadcasts OTRR's log re-dated, so it
   read as a second "Tarzan" of the same years; the Stanley "Sherlock Holmes" showed 1933-1949 from one stray credit.
2. **Two upload-named series of one name with no date between them are one series** (`display_text.merge_into`):
   nothing a list shows could tell them apart ("Noël Coward Hay Fever" twice, "The Best of Jack Benny" and its
   "Side"). Dated series of one name stay apart; their years tell them apart in every list (web `showTile`/`seriesRow`,
   Apple `ShowTile`/`SeriesRowLabel`, Android `ShowTile`/`SeriesListItem` all show the year span or "Undated" and the
   count), so no client change and no new field.
3. **A date its own number contradicts is not shown** (016; `build_db.number_contradicted_dates`, after the logs). A
   file's own number and date, when the numbers within five of it that files carry with one date hold a chain in
   order (one broadcast a day to one a week, 14 days slack) of four or more on both sides, its date falls outside
   the chain's nearest dates, the same date with one digit of its year changed falls inside, a log does not confirm
   it, and no other broadcast of the series sits within 60 days but other slips: "Chandu the Magician 135 48-01-03"
   between #134 1948-12-30 and #138 1949-01-05. A run numbered again (Chandu's 1932 serial, Superman's 1949 half
   hours) keeps its dates. The number stays and names the broadcast.
4. **A two-digit year in this century** (`otr_parse.this_century`, `build_db` pass 1): the one date group of a name,
   read in the parser's own order (YY-MM-DD, else MM-DD-YY), is this century's when that 20YY reading is on or before
   the item's upload and no 19YY reading in the first order exists: "BB_06-17-07" (WAMU's The Big Broadcast,
   2007-06-17, was 73 undated one-episode series), "The '70s- The Hard Years 03-11-28" (2003-11-28, was 1928-03-11).
   A name with a four-digit year, or a group beside other digits ("1932-06-16-04", "TARZ.1932.09.16_03"), is never
   re-read. A 20YY date is post-1972 (006). Measured: every one of the 27 names in the corpus whose 1920-31 reading
   had a 20YY alternative is a modern upload (the Blues series of 2003, CBC's 2001 Mystery Project, Fuse! 2006).
5. **A "._" file is a macOS resource fork** (`build_db.pick_files`): never audio, never a copy.
6. **Parser** (F1g): "Captain Midnight #167 39-10-17" (a "#" before the number) and "Chandu the Magician 113
   48-12-02LUPU ARRIVES" (a capitalized title glued to the date) are dated.

**Why**: the owner saw "Tarzan" twice over 1951-53, "Chandu the Magician" with 13 episodes over two days and "Lights
Out" with 39 on 1947-07-16. Measured: no series serves more than 2 broadcasts on one night (525 nights hold 2: serial
doubles and two-part nights), so nothing was piled. Those series were 035's remainders: one or two dated broadcasts
plus undated ones (Lights Out 1 dated and 38 undated; Chandu's two dates the slipped year above), and the first and
last dates of a mostly undated series read as a pile. The remainder's dates came from broadcasts the split did not
reach and from a pen slip.

**How to apply**: a new reach or placement goes in `productions` with a fixture and a control in
`tests/test_p14_audit.py`; a wrong date reading is fixed by tightening its evidence, never by a list of keys. Guards
over the real build (`tests/test_p14_audit.py`, in the publish's contract step): no served broadcast within a season
(91 days) of a broadcast of another served series of its name; no two served series of one name with the same
years and count; no series with more than 2 broadcasts on one night (MAX_PER_NIGHT, from the data); no served date its
own number contradicts; no served episode whose two-digit year this rule reads in this century; no served "._"
copy. Seen failing on the unchanged tools' dry-run artifacts of catalog-2026-11-10: 1 same-name pair within a season
(Tarzan, 26 broadcasts), 2 look-alike pairs, 5 contradicted dates, 157 this-century two-digit years, 11 resource-fork
copies (Jim Beshears Collection files under ten series); the night guard passed (max 2). Mid-change it failed on
this branch's own build (6: a four-digit date's tail read as a two-digit year, which had re-dated 233 genuine
1930s broadcasts), and the fixtures now refuse that.
MEASURED on the catalog-2026-11-10 Release against the unchanged build (PYTHONHASHSEED 0, `catalog_dryrun.sh
--with-suites` green): series 4,954 to 4,842, one-episode series 2,984 to 2,879, episodes 74,166 to 73,642 (-0.7%),
undated 31,918 to 31,345. Two-digit years read in this century 56 to 412 (343 undated names, 69 misread 1920s), 673
more research episodes post-1972 (WAMU's Big Broadcast 121 served episodes gone, the 2003 Blues series, CBC's
Mystery Project). Dates dropped as slips: 10 (Chandu 135-136, Philo Vance 93-94 1951-04, Campbell Playhouse 50
1950-02-18, Theater Guild on the Air 14 1949-12-11, Chase and Sanborn 22 1932-10-30, Nick Carter 39 1943-01-15).
Resource forks 49 research copies to 0. JD/RB REEL files undated and kept 85 to 64. Same name, served: Tarzan 1951-53
124 plus 44 undated (the 1936 "Fires of Tohr" serial among them); Chandu 1948-49 167, 1932-35 102, 7 undated; Lights
Out 1936-43 98, 1945-47 14 (the 1947 ABC broadcast joins it), 37 undated; Sherlock Holmes 1947-49 (Stanley) 79 and the
registry remainder 63.
**Left, each by a rule**: the remainder "Sherlock Holmes" still holds six 1953-57 Gielgud/Richardson and Hobbs/Shelley
broadcasts no RadioGOLDINdex record dates (036's left item); the 1968 BBC "The Hobbit" (8 episodes) is served because
no record we read names the BBC (001); OTRR's log re-dates five "Tarzan - Lord of the Jungle" files a week or a year
off their own names (016's next pass); "Philip Marlowe #053 10-08-49" (MM-DD-YY beside a number) and "Chandu 118
48-12" (a month only) are still read wrong; a two-digit year read for a genuine 1920-31 broadcast uploaded after the
20YY reading would be re-read (none in the corpus); Android's search row shows no "Undated" (a client gap, not data).

## 038 — Play phonemes are built here, from misaki, rules, an editor, CMUdict, and only then a guess (Decision 078)
*Date: 2026-11-15*

Every speech line of the play library gets its phonemes in the catalog (`tools/build_play_phonemes.py`,
`docs/CATALOG-CONTRACT.md` 4.1); no device converts text to phonemes. For a word misaki 0.9.4 does not know
(run with no fallback, so no eSpeak): `plays/phoneme-corrections.json`, then rules that are kept only when
the lexicon knows the result (`tools/play_phonemes.derive`), then CMUdict, then g2p_en's network, which is
the only step counted as guessed. A play with more than 5% of its words guessed gets no phoneme file until
an editor looks; its Kokoro parts are read by the system voice.

**Why**: the owner chose phonemes in the catalog (Decision 078). CMUdict was added beyond the spike's plan:
misaki lacks common first names (Leonard, Sylvia, Percy, Cordelia), and the spike measured the guesser
right on only 19% of unseen names. CMUdict is BSD-style (notice kept in `play_phonemes.CMUDICT_NOTICE`),
pinned by commit and SHA-256, and build-time only. MEASURED 2026-11-15 on the 803-play library
(10,857,947 words): 104,855 words by rule, 70,887 by CMUdict, 109,764 guessed (1.01%; the spike's figure
for misaki plus five rules was 1.86%), 791 plays with phonemes, 12 held. The rest of the guesses are names
(Rosmer, Torvald, Gaveston) and dialect spellings (wid, dere, jes), which a person must judge.

**How to apply**: correct a word in `plays/phoneme-corrections.json` (a play's own entry under `plays`);
add a rule only with a fixture case in `tests/test_play_phonemes.py` and only if it is accepted when the
lexicon knows the result. Review the top of `phonemes-report.json` after each library refresh. A new
dictionary or guesser is a new third-party data dependency: its license is checked first, and nothing
GPL runs, even at build time.

## 039 — More real pictures: two new show sources, a hero, a gallery, play pictures, and liveness (Round 3 V2)
*Date: 2026-11-19*

A show image may now come from the lead image of its English article (`commons:enwiki`, only when Wikipedia's
own `page_image_free` names it and its Commons page reads) or from a Commons file whose own title or
categories carry the program's name and whose own date lies inside the run (`commons:name`). Neither
changes a rule: both pass `show_served`, `names_the_show`, the license classes and the television/film
refusal like every other source, and rank after the item's own records. The pipeline publishes up to one
`hero` (landscape, 600 px or wider), up to six `gallery` images, and `art.source`/`art.tie` for every image;
plays carry a work image, a pre-1931 edition's title page and a dated author portrait in the library index.

**Why**: the owner asked for hero images and posters as Archive Watch has them (2026-11-19). R3b measured that
the picture universe for old-time radio is thin and mostly already served, so the lever is the identity rule
and the file's own name and date, not a looser license. The name hit has no Wikidata item to vouch for it,
so the file must vouch for itself: it is about the program (its title opens with the name, or a category
is the program; a program's name inside a longer one is not it), it has a date of its own inside the run
(an undated hit says nothing about which broadcast it shows), and it says radio in its own title or
categories. The last is the twin rule: Gunsmoke, Father Knows Best, The Twilight Zone, Burns and Allen have
a television run whose stills carry the same name, stars, plain "publicity photos" category and a date inside
the run. The first version of this rule (name anywhere, radio only for short names) put television stills and
a different program ("Radio Theater" for Lux Radio Theatre, "Music" for a photograph of a tenor) among the
96 name hits it admitted (about a third of the first 30 listed, by their titles, categories and dates); the
three rules above leave 36, and the 30 read by eye afterwards held none of either kind. A series whose matched
item is the television work gets no name hit.

**How to apply**: a new source goes in `SHOW_SOURCES` after the existing ones with a predicate in
`art_policy.py`, a fixture test and a broken control in `tests/test_art_v2.py`, and the builder re-checks it
from source rows (`served_show_rows`, `retrace_shows`). A served file is hot-linked, never mirrored; the
liveness phase (`harvest_art_v2.py --phase liveness`, a HEAD on a 14-day TTL) records `gone` for a 404 or 410
only, and the builder drops a gone candidate so the next one leads. Network and sponsor logos, magazine
pages and undated person matches are not served (owner rulings 2026-11-19).

## 040 — An image is used unless its own record marks a restriction (owner 2026-11-21)

**Rule**: a portrait or picture is served when nothing in its own record restricts it: no
copyright notice or "all rights reserved", no non-free or fair-use license (including non-free
files hosted on English Wikipedia), no "rights restricted" or "permission required" status, and no
license that forbids reuse. Absence of a rights sentence is no longer a refusal. This replaces
"an image is used when its own record carries the evidence" (055/069, 002's cover-art reasoning
for uploaded art stays: an uploader's own item license is not a statement about the picture).
Identity and accuracy rules are unchanged: a title alone is no identity, television and film
stills are refused, a picture must be of the right subject and dated inside the run.

**Why**: the owner, 2026-11-21: *"As for image rights, portraits and images that don't have
explicit copyright issues, should be included in our app."* This answers RESEARCH §12 V1-V5 and
R3b §7: Federal Theatre Project photographs (no rights sentence, WPA work) are used (V3); pages
and covers from unrenewed radio magazine issues are used on the issue's renewal record unless the
page carries its own notice (V5); LoC "no known restrictions" and Smithsonian CC0 were already used
(V2, V4). Undated person matches (V1) are an accuracy question, not a rights one: they are used
when the person's own record names a radio, stage, or screen occupation and no other person of
that name in our credits competes; otherwise withheld.

**How to apply**: `art_policy.py` rights predicates refuse only on an explicit restriction;
fixtures for each restriction class and for each newly allowed class (no rights sentence, FTP,
unrenewed issue), each with a negative control. Who gains: listeners (more real pictures).
Who pays: Ear Drama carries the take-down path for any picture a holder disputes (the existing
take-down page and 48-hour reply).

**Built and measured 2026-11-21** (same session as the rule). Rights: `art_policy.restricted_template` /
`restriction_in` refuse a non-free, fair-use, non-commercial or no-derivatives template, "all rights reserved",
"permission required", "rights restricted" and a file hosted on English Wikipedia itself; a page with none is
class `unmarked` and is served, as are PD-where-made (`pd_source_only`) and "no known restrictions"; all three rank
after the free classes. A free class that quotes the original notice (a not-renewed page) stays free. The doors
this opens (those classes, and the undated person rule) admit only a file with exactly one confident face that is no
trailer frame, title card, poster, logo, grave or signature: a spot check of 33 new portraits found a film
trailer frame (Robert Donat), a wedding photograph (Anya Seton) and a politician matched on "record producer".
Undated person matches need a radio, stage or screen occupation of their own and no other person of the name in our
credits (`undated_served`, `build_projection.undated_people`). Federal Theatre Project records (5,228 harvested,
`harvest_loc_photos.py --phase ftp`) are a play's `production` picture only when the quoted production title is the
play's title word for word and any author the poster names is ours (the FTP's "Brothers" by Herbert Ashton Jr. is
not Terence's); they reach 2 of the 803 library plays, because the FTP staged few Gutenberg classics. Magazine
pages (`harvest_magazine_pages.py`, 560 issues of Radio Mirror, Radio Guide, Radio Stars, Radio Digest and others
whose year is `not_renewed` or `pd_by_age`) would join a series' gallery only, never lead, but the owner ruled them OFF for this batch (the main thread, 2026-11-21: right subject about one time in two): `art_policy.SERVE_MAGAZINE_PAGES = False` and the projection serves none, tested. The page rule, if switched on, is: the page is short (25 to 450
words), carries no notice of another holder and no advertisement words, and names the program twice with the name in
its first 80 characters. The first version (any mention) was right for about one page in three by eye, the last
for about one in two; the take-down path is the remedy for the rest, and the gallery is where a wrong page costs least.

**How to apply**: a rule change here needs no re-harvest (`enrich_people_art`, `enrich_photo_archives` and
`enrich_magazine_pages` class every file and record again from their own words); `tests/test_image_rule_040.py` holds
a control for each rule, each seen to fail.


## 041 — A file name's slots, notes about the file, and a cut word a same-day copy completes (N13)

*Date: 2026-11-23*

**Rule**: in front of an episode title, a file name's slots go: the series' name (a run of its words, its fuller
name, or its initials with a digit it carries) followed by a date with xx where the uploader did not know it
("33-xx-xx", "19xx-xx-xx", "195X-XX-XX", "46xxxx"), a date code ("510716", "50-0524") or an episode number ("(120)",
"(xxx)", "#2225", "031"); and a lead number with no name ("1932 (17)", "xxx)", "(05)"). A year written in four digits
is kept at the end, as `XX_DATE` already did; a number a slot held composes the title when nothing else is left and
the record has none. Notes about the file go wherever they stand: cleaned, WebRip, iPod audiobook, date
approximate, muffled, scratchy, poor quality, a bitrate, a running time with a space or in minutes; a cast note on
an audition keeps only "(audition)". A warning ("partial", "incomplete", "no ending") stays. A lowercase small word
glued to the next ("toTestify", "akaOne") is split. A title cut mid-word with no witness ("The Silver Clippe") takes
the title of another copy of the same broadcast: aired the same day, a show sharing a name word, the cut word one no
other title uses. Refused: a year alone after the name ("Suspense 1945 Election Night"), an unpadded bare number
("Big Town 22 Skidoo Street"), a fuller name before a number only ("Night of Suspense (2)"), slots before a note
("(damaged disc) incomplete"), anything with a ripper's running time inside (still a file name). Apostrophes stay
batch 2's: a series' own spelling elsewhere was measured and is not certain ("The Goldbergs Everywhere", "Comanche
Joe Carries Nitro"). A call-letter-shaped tag ("(WSJ)" on Father Knows Best) stays under `BROADCASTERS`.

**Why**: the owner's display-text ruling (025, 2026-10-31) and the raw titles seen on screens 2026-11-04 (DESIGN-LOOP
N13: "CGS #055", "GG Season 05", "(DM)", "1943-xx-xx RRGO", "The Silver Clippe", "(second audion ...)"). Batch 2
had fixed most of the named ones; the classes behind them were still on about 1,900 titles. Every rule removes the
record's own residue or takes words from another copy of the same broadcast; none writes a word.

**How to apply**: `display_text.file_slots`, `copy_notes`, `restore_cut_from_copy`, `polish._GLUED_LOWER`; the
same-day pass in `build_projection` lists each restore in `display_text.json` (`restored`, `"by": "same-day copy"`).
Fixtures and controls in `tests/test_display_text.py` and `tests/test_display_fields.py`, each rule seen failing on
the old code. Revised the same day on review: a valid date code in the slots ("Fred Allen - 391025", YYMMDD read in the 1900s as
otr_parse reads it, or YYYYMMDD, a real calendar day inside the series' known run when one is recorded) composes the
title with the existing composer when the record has no air date, its field recorded as "episodes.title (date code)";
a code that is no day ("740000", "800100", "910229") does not. What the slots leave is never a fragment: a lone
number or ordinal, a clause an ordinal starts ("1st song is ..."), or one word of four letters or fewer with no
episode number ("Torr") falls back to the dated title, else the old title is kept. A warning the slots leave alone
("1st half") rides on the composed title in brackets; one that leads ("PARTIAL SHOWRUSTLER") moves to the end as
"(partial)". Slots that would leave a date in front ("#087 02-13-49 VALENTINE") stay. MEASURED on catalog-2026-11-21
(two full dry runs, old code against new, same Release): 1,875 of 73,636 episode titles changed (836 composed), 9
withheld (no valid date or number: three "Burns and Allen xx-xx-xx UnknownN", five Charlie Tuna codes 032282, 800100
twice, 840000, 910229, and "Shady Acres Ranch - xx-xx-49"), 1 folded as a copy ("The Silver Clippe"), 4 newly served.
Titles with an xx date 370 to 25, with xxx 380 to 62, with a bracketed number 346 to 24. No new word in a source title
but the two same-day restores ("Clipper", "Corregidor") and the split glued words.

## 042 — A king's numeral as the record spells it, a shouted title only in words the catalog writes, a file's "-0" (B12)

*Date: 2026-11-23*

**Rule**: three repairs, each from the record's own words. (1) A roman numeral an upload's title case wrote as a
word ("Henry Iii", "Part Ii", "Rocky Iii and the Dead Mans Chest") is set in capitals when it is I, V, X and L up to
89, two letters or more, and the word before makes it a number: a word that takes one (Part, Vol., Chapter, Act, Book,
No, War, Side ...), a regnal name (Henry, Mary, George ...), or any capitalized name when the numeral ends the title or
a part of it, or is three letters or more. "I" alone, "Mix", "Civil", "Dim", "Mild", a placeholder ("ep xx", "Xx-Xx")
and Vi, Xi, Li, Xl, Liv, Ix after an ordinary name ("Aunt Vi", "Chang Li") are never read. A regnal name followed by a
digit or by numeral letters split one by one ("Mary 1", "Henry V I I I", from a glued file name split letter by letter)
takes the numeral the episode's own file name spells for the same value ("Mary I.mp3", "Henry VIII Part 1.mp3"); with
no such file it stays ("Richard 1": its files say "Richard 1"). (2) A title whose every letter outside brackets is a
capital once the slots are gone ("Cisco Kid 5XXXXX CUP OF JUSTICE" -> "Cup of Justice") is recased only when every word
has proof: a mixed-case title in the catalog writes it with a lowercase letter (its own form kept, "McGee"), or it is
four letters or fewer and the catalog writes it in capitals at least as often as not ("AFRS", "YMCA", "TV"), or three
letters with no vowel ("JFK", "RB"). One word without proof leaves the whole title as it was ("SILVERTON SWINDLE":
"Silverton" is written in capitals only inside shouted titles; "RESCUE OF RUSTY SIL": a cut word, which 041 restores
only from a same-day copy). A bracketed note keeps its case ("(R)", "(FD)"); letters glued to a number are a suffix
("10TH" -> "10th"); "vs." is lower case. No word is split or added. The all-capitals rule in `titles._recase` now also
keeps such an acronym ("MTV", "SRP"). (3) A "-0" at the end of a title, after a letter or bracket, goes when one of the
episode's own files ends with the title's last word and "-0" ("... BEAU GESTE-0.mp3", a collection's file naming); a
"-0" no file carries, a cut date ("1968-01-0") and one after a number ("Lighthouse 12-0") stay.

**Why**: the owner's display-text ruling (025): no raw upload text on screen, and a title may be composed or repaired
only from the record's own data. The N13 pass (2026-11-23) saw "Henry Iii" and the all-capitals Cisco Kid and Escape
titles on screens. The shouted titles had escaped `titles._recase` because a file name's slots ("Cisco Kid 5XXXXX",
"Escape 48-06-06") held the lowercase letters until `decide_episode` removed them. Recasing a word whose case the
catalog never shows would be a guess ("POORAH", "AFVN"), so such a title keeps its capitals.

**How to apply**: `polish.roman_numerals` (end of `polish_title`, and again after `decide_episode`),
`display_text.numeral_from_files` and `strip_file_zero` (both fed the episode's recordings in `build_projection`),
`titles.recase_shout` with `Words.forms`, after `decide_episode`. Fixtures and controls in `tests/test_display_fields.py`,
`tests/test_titles.py` and `tests/test_display_text.py`, each rule seen failing on the old code. MEASURED on
catalog-2026-11-21 (two full dry runs, HEAD against this change, same Release, 51/51 suites and the contract tests
green): 258 of 73,630 episode titles changed and none withheld or added; shouted titles 216 to 41, titles ending "-0" 127
to 6, numerals cased as words 8 to 0, numerals split letter by letter 21 to 0; two series names ("MTV Killed the Video
Star", "Area Summerween VX 2 4 Air"). No letter in a changed title that the old title or the episode's file names lack.

---

## 043 — A play is read by its printed layout, and the first reader's plays never move (B16, Decision 088.1)

**Rule**: a stage text `script_parse` does not read clean is read again by `play_layouts`, which finds the one way that
text prints its speakers (a family: the name alone on a line, or opening it; in capitals, italics, `=`, `+`, braces or
mixed case; ended by a stop, colon, dash, bracket or, for a listed name, a space). The first reader's plays are settled
first and alone; a second-reader play never displaces, renumbers or changes one. The clean test is the same one, plus
tests only the second reader must pass (`refuse`): labels it could not read, a recurring label nobody speaks, two casts
one after the other, words lost between a speech's source and its parts, another language, a novel set as dialogue. A
play found through a volume's contents list is `gut-<ebook>-<100 + n>`, so it never takes a number `split_volume` gave;
it is credited to the author printed over it, or held. What is held is in `held.json` beside the index (not in it: phones
load the index), and a text that is not a play says why (its Gutenberg subject, its title, or its share of speech).

**Why**: the owner, 2026-11-24: "All radio and regular play scripts should be able to be re-recorded." People have takes
by line id against the first reader's plays, so a better reading of the same text cannot replace them. An unread label is
the dangerous failure: its words go to the speaker before it and the script still looks clean, so it is counted and holds
the play. Every wrong speaker found in the read-throughs became a test that holds its class.

**How to apply**: a new layout is a new family or a wider `Family.match`, with a fixture in `tests/test_play_layouts.py`
the first reader fails. Never widen the first reader for a layout: it would renumber published lines. A defect in a
published script is fixed in `script_parse` so that every other line keeps its id: a line that should not be one keeps
its id used (`gone`, as a picture does), a note inside a speech leaves the speech its id. A Latin-1 file is mended only
where no id, role or speaker moves (`mend`); gut-8499-1, gut-8499-3, gut-8688-4 and gut-8689-3 wait for a ruling.

## 044 — A play's roles are mended after it is judged clean, without moving an id (B16c)

**Rule**: `play_roles.refine` runs over the items of a play that is kept, after both readers and after the clean test, the
dedupe and the choice of edition, which all read it as it was. It finds what was read as a speaker and is not (a heading, a
place, a direction, a title page, a cast list, a note, a notice, the first word of a sentence, half of a label) and what is a
speaker and was read as something else (an italic label read as a direction, a label folded into the speech above it). Each
rule does one of four things: the line becomes a direction with its words; the line is set aside and its id stays used; the line
goes to the speaker the print names; or a speech takes a line of its own, `split: "new"`, with the next letter the published
reading left free after that number (`L0730d` between `L0730` and `L0730a`). An entry nothing changes in is returned as it
was, byte for byte (`build_castable_scripts.refined_entry`, which also refuses a reading that moves an id). What no rule
settles: an unpublished play is held (`READ_AND_HELD`), a published one is served and listed in `plays/known-faults.json`.

**Why**: the owner, 2026-11-24: "All radio and regular play scripts should be able to be re-recorded." Every play's cast and
edges were read and the faults listed, but the sheets that were read printed no words (`line["text"]`, a key no line has), so
only labels were judged. Reading the words found more than the labels showed: 6,800 speeches printed `_Name._ ...` shown as
directions (A Doll's House, Troilus, The Lady of Pleasure), 4,000 folded into the speech above (Ghosts, Rosmersholm, An Enemy
of the People, You Never Can Tell), and two people under one cut label ("DON" for Donna Louisa and Donna Clara). A scan for the
shape found in one play, over all of them, is worth more than the fault itself. The gate reads the play unrefined so that a
mended role can never bring a play in, drop one, or change which edition is given.

**How to apply**: a new class of fault is a step in `play_roles`, a fixture in `tests/test_play_roles.py` that shows the fault
unrefined, and its line in `tests/mutate_play_roles.py`. Run it over every play and read what changed, grouped by class, before
the fixture: a rule that is right for one play renames a Justice called Silence in another. A label is never guessed from sense:
the role is one the print names (its own label, a name it alone shortens, the label standing over it in the text). Songs under a
bare SONG or AIR keep that label, because the print does not say who sings.

## 045 — The public cache holds no text a source has not let us republish (R4-9a)

*Date: 2026-11-24*

**Rule**: a dated Release is publication. What we may read for matching but not republish stays on the machine that
harvested it, and the Release carries the non-text fact the build needs in its place. `tools/cache_denylist.txt` names
the paths and tables that never go in, and `tools/cut_catalog_release.sh` refuses a staged folder that holds one.

**Why**: the Generic Radio Workshop's text is for matching only (Decisions 067 and 088: none ships without their
answer; "Assume Copyright" is their own advice), yet every dated Release from 2026-10-21 on carried its 1,028 scripts in
`harvest-cache.tar.xz`, and from 2026-11-10 also 251,775 `script_cues` rows made of them in `radio-catalog.sqlite.xz`.
Nobody decided it: the cache is how the publish job gets its inputs, and "never published" was read as "never in the
projection". R4-9's design found it.

**How to apply**:
- `build_db` reads `grw/scripts.json` (id, series, title, date, page) and `grw/text_ids.json` (the ids whose text was
  read, so `scripts.text_cached` is unchanged); it never opens a text and writes no `script_cues`. 030's cues move to a
  file of their own on a machine that holds the texts: `python3 tools/episode_scripts.py --cues`.
- MEASURED on catalog-2026-11-21's assets: see `docs/research/data/public-cache-inventory.md` section 4.
- A new harvester decides, before its first cut, whether its source's words may be republished. The inventory names the
  other parts of the cache in question; none is changed here, and each is the owner's.

## 046 — A person's reading of one line is a correction, audited and bound to the text it read (B22)

*Date: 2026-11-25*

**Rule**: what a class of three plays or more has gets a rule in `play_roles` (044). What one play has, one line at a time,
is a correction in `editorial/play_corrections.json`, applied by `play_corrections.apply` after the roles, to the entry the
build has chosen and mended. A correction can reassign a speech to the speaker the print names (`role`), make a speech a
direction (`direction`) or a direction a speech (`speech`), set a line aside (`drop`), or cut a line where a quoted passage
begins into speeches and directions (`split`, a printed label between two pieces cut away with `cut`, a piece set aside with
`as: drop`). It never adds a word: every piece is a slice of the line, and the build refuses a split whose letters are not the
line's, less the quoted cut. Each correction carries the `revision` of the play it was read against, `evidence` (at most twelve
words, found in the play's own lines or labels) and a `why`; a play that has changed since is refused, loudly, and read again.
A piece after the first takes the next letter its number has not used (`L0331` to `L0331a`), so no id moves.

**Why**: the owner, 2026-11-24: "All radio and regular play scripts should be able to be re-recorded." A fault found by
reading (a label run into the speech above, a tableau printed inside a speech, a cast row read as the first speech) is settled
by a rule only when the print shows it the same way in three plays; a rule written for one play renames a Justice called Silence
in another. B22 settled 103 published plays that `known-faults.json` listed, plus two more: one rule (a part who speaks seldom
still has a label, inside another's speech: `_label_inside` asks one speech elsewhere, not five) and 113 corrections in 60
plays. A wider rule for brackets the print never closes was tried and refused: it changed 58 of the 176 scripts it was run on,
most of them not listed, and "moves no play it was not asked about" is the first test of a rule here. The one rule that stayed
also mended three plays no list named (gut-6788, gut-70261, gut-7172-101), each read line by line before it was kept.

**How to apply**: a fault in a published play is first asked whether a class of three has it; if so, a step in `play_roles`
with a fixture and, when it is a one-line change, a text mutant in `tests/mutate_play_roles.py`; if not, a correction. Read the
line and its neighbors before and after (`tests/test_play_corrections.py` holds the guards; `tests/mutate_play_corrections.py`
removes each in turn). A rule change that moves a corrected play changes its revision and refuses its corrections: run a build,
read the play again, and re-issue them. `plays/known-faults.json` keeps only what no rule or correction settles. A library with
phonemes needs them rebuilt for the plays whose lines changed (their files are keyed to the lines).

## 047 — A direction's closing stop is not the speaker's; a play's voices are every part that speaks (B27)

*Date: 2026-11-25*

**Rule**: `play_punctuation.mend` runs after `play_corrections.apply` and takes the stop a split-off direction leaves at the
head of the words ("[yawning impatiently]. Come!" is a direction and ".\nCome!"): a `say` after a direction with no words said
before it loses its leading run of `. , ; :`; a `say` after a direction in mid-speech loses a leading ". " only when the words
before it already end in `. ! ?` (a comma ending is the sentence's own stop: "any thing, [Arnoldo]."). Never an ellipsis, a
dash, a quote, a bracket or a letter. An empty `say` goes; a speech left with no words becomes a direction. No id moves; a line
nothing is mended in is the same object. The index's `voices` is every role with a spoken line, not the roles with five speeches
(`script_parse.CASTABLE_LINES`, which now only names "main parts" inside the build, for editions and role artifacts).
`play_corrections` gains `merge` (two labels the print gives one part; every line takes the kept label) and `nth` on a split's
`from` (which of a repeated start).

**Why**: 6,006 speeches in 338 plays opened on a stray stop a voice reads as a pause or a "dot", and 3,203 more carried the
direction's second stop mid-speech. A play of thirteen roles read "2 voices" in every list and could be chosen as Today's scene,
"a short play for two" (Decision 079).

**How to apply**: a speech that opens on punctuation is a build defect, not a text to edit. A rule that changes a published
line changes the play's `revision`, so its phoneme file and any Kokoro cache keyed by the line's words (`play_phonemes.line_text`)
are rebuilt for those plays; line ids and `roles` order are unchanged. Clients that count `voices` from a whole script (roles
with five speeches) disagree with the index until they count every role.

## 048 — An italic word of a speech is spoken only on the sentence's own evidence; a verse's line numbers are not words (B28)

*Date: 2026-11-25*

**Rule**: `script_parse` marks a direction that was printed in bare italics (`Italic`, a string equal to its words), and
`play_emphasis.mend`, run after the corrections and before the stops, makes it spoken when its sentence shows it is said: a
closed-class word joined to the speech, words the ones before cannot end without, a name called or named, words in quotation
marks; and, only in a play that brackets its directions and prints no business in bare italics, a short span inside a sentence,
a word that opens one going on in lower case, or an exclamation. A stage word, a label, a note, a word beside a name in capitals,
a span of an entrance still going on, a line mostly in italics and a span of six words and more stay directions, and so does
whatever no rule settles. The words are carried as the parser's own emphasis is (a `say` part and its index in `em`), so offsets
stay; only where the print sets the italics against a letter ("_I_'ll") is the word one part with its printed marks.
`play_margins.mend`, before it, takes off the line numbers a verse text prints after its rows, in a play that prints five or
more of them apart, rising, all multiples of five.

**Why**: an emphasized word the first reader took for a direction was drawn as stage business and never spoken, heard or put in
phonemes ("be [yourself]."). Measured over 1,194 plays: 25,360 bare italic directions in speeches, 14,258 clear of brackets. 400
of those from 227 plays were labeled by hand (about three in four are spoken), the rule was built on half, and on the other half
104 of 104 it speaks are spoken (recall 68%); 215 more read afterwards were all right. A direction read aloud is as wrong as a
word left out, so the rest wait: 2,792 short uncertain spans in 477 plays. Thirty-one verse plays spoke 5,339 line numbers.

**How to apply**: a new kind of evidence is a branch of `why` with a play's own sentence in `tests/test_play_emphasis.py` and a
mutant; read a hundred of what it newly speaks before it is kept. Proof for a change here: every changed speech's letters, in
print order, are the ones it had, and what is said is the old words and those directions (nothing dropped, no id moved).

## 049 — A stand-in voice takes the register the play's own print gives the part, or none (B30)

*Date: 2026-11-26*

**Rule**: `play_voices.annotate` runs last in `build_play_library.refined` and gives a role `register` (`high` or `low`) only
from the play's own print: a title or word in its name (`MRS.`, `LADY`, `KING`, `FIRST WITCH`, `THE KING'S DAUGHTER`; a child
is high); the list of persons (the first word of the row's first clause that names a person, never one after a preposition:
"his wife", "Helmer's wife", "son to Montague", not "servant to the Countess"; a brace beside names, "ILSE ) Children"; a heading
over names only in a list that heads both `MEN` and `WOMEN`; the row's own title, "MR. DARCY" for `DARCY`); the stage directions,
weighed (inside the part's own speech, "to herself" 3 and an opening "She"/"He" 1, never when the direction names anyone or holds
the other sex's pronoun; in a direction the part's name opens, "himself"/"herself" 3, "he"/"she" 2, "his"/"her" before a word 1,
up to the next person; a side at least 2 and six times the other); and the play calling the name with a title ("Mr. Darcy", at
least twice and six times the other kind, never a name a family shares; a mixed count is no evidence). Only when none of these speaks: an actor's title in a first-night cast, unless the
play casts a woman as a man anywhere, and the role's given name in `plays/given-name-registers.json` (the 1990 US Census name
files, public domain; 97% one sex; less English words and `NOT_GIVEN`). Two kinds that disagree leave the part unmarked; a crowd,
a pair or a voice alone (`ALL`, `BOTH`, `A VOICE`, `PAUL AND LUCY`) is never marked. The index carries `registers`, one letter a
role in the order of `cast`. Clients cast a part with a register on a voice of its kind (PLAYS-DESIGN §2.8 rule 4, golden
`tests/golden/voice_register_cast.json` on JS, Swift and Kotlin); a person's choice always wins, and nothing shows a register.

**Why**: the owner, 2026-11-26: "While I'm not interested in making it so that only men can play men's parts and women can play
women's, but I think for the play along, the voices that are chosen for a given role should match the gender of the character
(i.e, higher voices for the female roles and lower voices for the male roles)." Auto-cast alternated the voices' genders without
knowing the character, so Nora could be read by a man's voice beside her husband in a woman's. A woman's part in a man's voice is
worse than a part cast as before, so precision comes first: 477 roles from 98 plays were labeled by hand, each read in its play
(`tests/golden/play_voice_labels.json`). The rules were written on 158 (80 marked, all right) and held to 155 more (first reading
72 of 74 right; the two faults, a dot-leader row and a subject named after another, mended; then 65 of 65), 104 more (first
reading 50 of 56: four were my labels, the play's own list heads them MEN; two faults mended, "Mary's photograph. He" and SANTA
read as a woman's name; then 56 of 56), and 60 drawn after the rules were frozen: 30 marked, 30 right. Reading two known plays afterwards found Lady Bracknell unmarked
(her absent "Lord Bracknell" made the title count mixed, which then vetoed her name); a mixed count now says nothing, and the 477
labels read again give no wrong register. About 55% of the roles a
reader can settle are marked (the library of 2026-11-26: 4,182 high, 5,526 low, 12,018 unmarked of 21,726 roles; every play's
revision unchanged); the rest have no evidence in the print (a Greek name, a cut label with no list) and keep the old
alternation. Weak signals were measured and refused: a reply's "sir"/"madam" (wrong on two of thirteen) and a possessive alone.

**How to apply**: a new kind of evidence is a function in `play_voices` with a play's own row or sentence in
`tests/test_play_voices.py` and a line in `tests/mutate_play_voices.py`; then label fresh roles (at random, from plays not yet
labeled) and read what changed before it is kept, and keep the held-out precision at 98% or more (the test reads the labels
again where a library and the harvest are on the machine). A register is not part of `revision`, so phonemes and takes are
untouched; the bundled `castable-scripts.json` carries none until it is rebuilt. Never a register in an own script (a person's
own words), never one shown on screen.

## 050 — A play is found by rules shown as rules: pictures attach or the build stops, facets from the record, titles that name plays (B31 C1, C3, C4)

*Date: 2026-11-26*

**Rule**: the play library's pictures are read from the catalog Release's harvest cache, which
`tools/refresh_play_library.sh` restores first (`tools/restore_play_art_caches.sh`: `art_v2`, `people_wd`, `loc`,
`commons`, `series_art`, adding only missing files to the shared `catalog/.cache`, never overwriting one), and
`play_art.attach` raises `NoArtCache` when it finds none; `check_play_library` fails a library whose `pictures` summary
is under 25%. Every row carries its finding facets from `play_facets.py` (form, era, life, one act, balance, subjects,
LoCC, translated, attributed, scenes for 2 to 4 voices), the index its facet counts, and beside it `collections.json`
(data rules, plus the editor's `catalog/plays/collections.json`, shipped empty), `characters.json` and
`search/said/<p>.json`. A row whose title is a credit line, a periodical issue, or a book shelved only as essays is
held (`play_titles.py`, `title_not_a_play`); a record with no author shows the catalog's Dubious author (marked
`attributed`) or Librettist, for display only.

**Why**: the published library had no picture on any of its 1,194 rows because `attach` returned the rows bare without
a word on a Mac with no `art_v2` (B31 design 1.1): a silent no-op hid a whole feature. With the caches and a
`--phase plays` harvest of the 235 books that had no record (869 of 869 now), 786 of 1,186 rows (66%) carry a picture:
101 lead with the work's own image, 190 with a title page, 495 with an author's portrait; production 0 because the
shared `loc/records.json.gz` is older than the Release's (12,664 vs 16,385 records) and was kept. Only the 101 are
pictures of the play itself (design 1.4), so `picture.kind` is what a client reads before it puts one in a tile. Form
from LCSH subjects or the title, never a bookshelf: a fresh random read of 30 formed rows (seed 1126031) found 29 right
(Kotzebue's The Virgin of the Sun, "Tragedies (Drama)" by its record, is a romance). Two refusals came from the data:
a play cut from a volume never takes the volume's title ("Plays: ...; Easter" made Pariah religious), and Gilbert's
"Original Plays" is filed under "Operas -- Librettos" so its Engaged was a libretto: a volume gives its one subject
form only when its title is not a collection's (form on 380 rows, 32%, down from the design's 38% for precision). A
star part needs three parts or more: in a two-hander one part always has half (the design's 45 counted the 27
two-handers). Titles key every finding surface, and eight rows were not plays by their titles (Otway's "Edited by
Havelock Ellis", Dekker's "Thomas Dekker Edited", two issues of The Glebe, Wilde's Intentions, ...). Poor Jack showed no
author because Gutenberg's RDF names Cabell only as `[Dubious author]`, as it does the eleven Shakespeare apocrypha;
crediting them as plain authors would claim more than the record does, and judging rights on them again could move a
rights bucket.

**How to apply**: a new form, era or collection rule is a golden case in `tests/golden/play_facets.json` with a planted
refusal in `tests/test_play_facets.py`; read 30 random rows it changes before keeping it. Never rank a collection by
anything but A to Z or length. An editor collection is the owner's; no agent writes one. A held title is mended by an
editor, never repaired by a guessed title. Play numbers in `characters.json` and `search/said/` are places in the same
build's `index.plays`: ship them only in one archive with it.

**Scene part names (2026-11-26)**: a scene's `parts` carry the name the play's print gives the part, not the speech
label ("DEMEA", not "DEM"): another role it begins, else the one capitalized word of a stage direction it begins
(`play_facets.full_names`). **Why:** the scene cards read "Dem and Mic", "Ana and Tri". 373 of 1,226 cards (101 plays)
change; a label with two candidates or none keeps the label. **How to apply:** `parts` is display text only; a role's
`name` stays the id of its part and its takes.

## 051 — A placeholder is never a title; a part printed with an article and without is one part

*Date: 2026-11-27*

**Rule**: an episode title that is a stand-in for a missing one ("Title Unknown", "?? Title Unknown ??", "Unknown
Title", "No Title Given", "Untitled", alone or after the series' own name) is unreadable (`display_text.placeholder_title`):
the title is composed from the air date or number, else the episode is withheld (025). The clients refuse the same
placeholders wherever they already refuse raw upload text (`uploadTagged` in js/api.js, HomeShows.swift, HomeShows.kt,
one regex, the same cases on each stack). In a play, a speaker printed as "A MEGARIAN" or "THE WITCH" where the play
also prints "MEGARIAN" or "WITCH" is the one part, under the bare name (`play_roles.articles`); "AN OLD SLAVE" and
"SLAVE", "FIRST WOMAN" and "SECOND WOMAN" stay apart.

**Why**: Home's On the air showed "Title Unknown" on the open iPhone Duo (owner 2026-11-27); nine episodes of the
published projection carried such a title, and the earlier rule caught only "no title". The Acharnians claimed 34
voices because its first entrances print the article ("A MEGARIAN", "AN INFORMER") and its speech labels do not; the
merge changes 92 of 1,186 library plays and folds 193 roles (The Acharnians 34 to 27, Chantecler 181 to 167, Lysistrata
28 to 21). Nine of those plays carry audited corrections; their revisions were rebound after a build showed every
correction still applies (the merge renames labels only, no word or line id moves).

**How to apply**: a new placeholder phrase goes in all four regexes with a case on each stack. A role's name is still
the id of its part and its takes: the merge changes the revision of those 92 plays, so publish it with the library, not
alone.

## 052 — Undated items with a modern sign are held, and five franchise shows are hidden (owner 2026-12-19)

The owner, 2026-12-19, ruled twice on the December audit's catalog findings (`docs/audit/2026-12/gap-worker-catalog.md`
CT-02): an undated non-LibriVox series is HELD (`rec_held_modern`, `hide_unidentified`: withheld from every client's
data) when its name or title carries a modern sign (`editorial/modern_signals.json`: a year after 1971, BBC Radio 3 or 4
branding, a named living author, COVID, a podcast); every other undated item stays under Decision 055's take-down model.
Twilight Zone, Dr Who, Gunsmoke, Dragnet and Superman are hidden (`rec_held_rights`, `editorial/held_series.json`)
until a rights position is documented.

**Why**: the rights rule needs pre-1972 evidence and undated BBC Radio 4 dramas, a 2025 title and an aircheck dated
1973 were showing as "No rights claim known". The real-data dry run (release catalog-2026-11-24) holds 865 series
(606 on BBC Radio 3 or 4 branding, 224 on a year in the name, 25 Afternoon Drama, 10 other); a 40-name sample of the
year signal found no title that is merely a year in the story.

**How to apply**: add a sign or a reviewed id to `modern_signals.json` with its reason, never a code constant; a held
item returns when a date or evidence shows it is before 1972. Publishing this removes 803 series and 4,158 episodes
(5.6%), past the 2% merge guard: dispatch `catalog-publish.yml` with a `shrink_reason` naming this decision.

## 053 — A single recording joins its program only on the program's own record; one name is one show; a grab bag's undated piece is not a series (CT-01, CT-05, CT-12)

*Date: 2026-12-19*

**Rule**: an upload filed as a series of its own is that program's broadcast only when a program source says so, and
each fold records the source that said it. Four readings, each a case of a rule we had (026: a series is the program
it spells, by evidence; 031: one broadcast in one place; 032: a grab bag is not a series, rights follow the work; 033:
a US government service broadcasting abroad is not a foreign producer; 035: a series is one production):

1. **A disc number is not a name** (`reattribute.LEAD_AFRS`, `GLUED`; `stem_program`'s gates unchanged). "AFRS - 003
   -Everything For The Boys 44-02-01 Lost Horizon" and "Afrs184-FrontLineTheater-..." begin with the program they
   name once the Armed Forces disc number is read as a code, and a run-together program name ("FrontLineTheater") is
   read as its words. The file moves only when the program has its title or its date is in the program's logged run
   (three dated broadcasts at least); recorded in `identity.reattributed` as before.
2. **A witness of the night** (`display_text.witnessed_singles`, `build_projection.single_witness_inputs`). An
   upload-named, non-LibriVox series serving one broadcast with a full air date joins the one program whose
   RadioGOLDINdex record or log entry (`goldin_records`, `episode_witnesses`) of that same night carries its title:
   the same title (six letters at least), or a title that begins or ends one of its texts (eight at least) when the
   upload's own words also name the program ("June Lux Radio Jane Eyre"). Refused: two programs witnessed, a record
   filed under the upload itself, no record of the night, a name alone ("Halloween Party - Side 1", a family's disc,
   shares a title with an Art Baker broadcast that night and stays apart). `display_text.json` lists each under
   `folded.witnessed` with the record (`goldin:<catalog number>` or the log's source).
3. **One name, one key** (`build_projection.unit_keys`). The productions 035's split finds under one program name
   are one show and keep the series' key: Lights Out's 1936-43 and 1945-47 runs, Chandu the Magician's two serials,
   Stanley's Sherlock Holmes and the registry's remainder. A production under another name still takes its own key
   (Tarzan of the Apes, The New Adventures of Sherlock Holmes). The episodes under `lightsout1945` were ids prefixed
   `lightsout`; they are now that series' again (CT-05), and Home's two-key dedupe in `js/api.js` stays as a guard.
4. **A grab bag's undated piece** (`display_text.bag_pieces`). A series of one undated recording that no program
   source names (no registry, LibriVox, OTRRpedia, RadioGOLDINdex or Wikidata record), from an item the build filed
   under five or more served series (`reattribute.BAG_FEEDS`), is a piece of that bag (032) and is withheld as
   `series_is_a_grab_bag`, kept in the research database. A dated piece stays (a name and a date are context); an
   undated one-off from an item of its own stays (001: not knowing is not a claim).

And one hole the folds opened: an Armed Forces Radio item's description tells the BBC's part in AFN's history, so
the series-level foreign reading (`foreign_series`, 032) read it as a BBC production once AFRS files joined their
programs. An item in archive.org's `armedforcesradioservice` collection is read by its title only
(`audit_audio_rights.us_service_item`), as a one-recording series already was.

**Why**: CT-01 measured 2,879 one-upload series of 4,841, and the live catalog after today's holds still had 2,149
of 4,035. Read one by one, most are what they say: a one-off recording (an undated modern reading, a station's own
special), or a program a registry names whose only surviving copy this is (OTRR's Singles and Doubles); the clients
already count every series under five episodes as a single recording, beside the shows (owner 2026-10-29,
`SHOW_MIN`). What was wrong is the rest: nineteen Everything for the Boys broadcasts, each its own "series" because
a disc number led the file name; broadcasts a RadioGOLDINdex or log record places on a program's night; sermons and
medleys from mixed items shown as programs; and Lights Out under two keys. A name alone never folds, because a
title shared by a home disc and a broadcast is a coincidence a reader cannot check.

**How to apply**: a new lead code goes in `reattribute.py` with a fixture and a control in `tests/test_reattribute.py`;
a witness source goes in `single_witness_inputs` with a case in `tests/test_singles.py`. A wrong fold is fixed by
tightening the evidence, never by a list of keys. Guards over the real build (`tests/test_singles.py`, in the publish's
contract step beside `test_productions.py`): no served upload-named single is a broadcast a program
source's record of its night names; no undated grab-bag piece is served; no split leaves two served series of one
name. `tests/test_productions.py`'s guard now counts a series as mixed only when its productions carry different
names.
MEASURED on the catalog-2026-11-24 Release rebuilt with today's tools (the unchanged build reproduces the live
projection exactly: 4,035 series, 2,149 of one episode, 69,464 episodes; PYTHONHASHSEED 0): series 4,035 to 3,938
(-2.4%), one-episode series 2,149 to 2,042, under five episodes (the clients' singles) 2,763 to 2,663, episodes
69,464 to 69,475. Files a program name leads once a disc number is a code: 1,184 to 1,513 (research series 13,811 to
13,568; Everything for the Boys 1 to 18 broadcasts, Front Line Theater, The Globe Theater, Command Performance, This
Is the Story). Witnessed singles folded: 8 after those (on the live data, before the disc-number reading, 45 dated
singles had one). One name, one key: `lightsout1945`, `chanduthemagician1932` and `sherlockholmes1932` leave (Lights
Out 149, Chandu the Magician 276, Sherlock Holmes 142 under one key each). Grab-bag pieces withheld: 68 served series
(sermons from two items, Ovaltineys medleys, a modern comedy item's sketches, station hours). The AFRS reading:
387 research episodes no longer judged BBC (without it the folds hid Sound Off, Double Feature and Music We Love,
served today); AFRS's Basic
Music Library and Music Transcription Library discs are music records (`episode_out_of_scope`). Forwarding, computed
as if launched (`FORWARDING_TEST_LAUNCHED`): 112 series keys leave, 38 aliased to the program now holding most of
their recordings (each `afrsNNNeverythingfortheboys` to `everythingfortheboys`, `lightsout1945` to `lightsout`), 74
tombstoned (the bag pieces and series whose files a rights rule now hides); 107 episode ids, 32 aliased, 75
tombstoned. Before launch the tables publish empty (032). Guards seen failing on the unchanged build: 6+ bag pieces,
6+ witnessed singles, three same-name pairs from one split.
**Left, each by a rule**: the remaining 2,042 one-episode series are one-off recordings or programs a registry names
with one surviving copy, and the clients already count every series under five episodes as a single recording
(`SHOW_MIN`); AFRS music programs no longer hidden as BBC (Supper Club, Sunday Serenade, Here's to Romance, The Bob
Carleton Show, about 20 episodes) are CT-07's music-show rule to extend, not a reason to keep a wrong foreign
reading; "Your Radio Theater" (AFRS's name for Lux) stands as its own series because no registry maps the name to Lux.

## 054 — A series whose titles open with other shows' names is a compilation, not a show; a repository's access-copy code is not a title (CT-12, CT-09)

*Date: 2026-12-20*

**Rule**: a series of five episodes or more whose served titles open with another served show's name (a whole word,
six letters or more) in a third of them, across three shows or more, is a collection of those shows' broadcasts
(`display_text.compilations`). It is withheld as `series_is_a_compilation` and kept in the research database, as a
grab bag is (032): a series is one production (035). A series named for the program its titles open with ("Othello",
"Othello Johnson Holm ..." and its acts) and a LibriVox volume, which collects its readers' own pieces, are not. And a
title that is only a repository's call number and copy class ("Casacsh 002125 P01 access", "Tape1 access.HD") is not
readable (`ACCESS_COPY_CODE`): it composes from the number or date like every unreadable title, or is withheld.

**Why**: CT-12 named `caseclosed` (190 episodes, 86 titles open with another show's name) and `relicradioshow` (145; 78
such), which Decision 053 left because a name alone never folds a single recording. These are not singles: a third of
their titles name three or more other programs in the catalog, so the series is an uploader's shelf, and each of its
broadcasts is already findable in, or a copy of, the program it names. The 19 access-code titles are the repository's file
names (CT-09); nothing a listener can read.

**How to apply**: tighten `COMPILATION_SHARE` or `COMPILATION_PROGRAMS` when a real show is caught (a series titled for
its parts); never a list of keys. The guard over the real build is in `tests/test_singles.py` ("no served series is a
compilation"; seen failing on the build before this change, naming `caseclosed` and `relicradioshow`).
MEASURED on the catalog-2026-11-24 Release, rebuilt from scratch by `tools/catalog_dryrun.py --with-suites` (all 60
suites and the contract tests green): live 3,938 series and 69,475 episodes to 3,930 and 69,125 (-0.50%, under the
merge guard's 2%; no `shrink_reason` needed). Eight series leave and none arrives: `caseclosed` and `relicradioshow` as
compilations (335 episodes), six more whose every title was an access code and had no date or number to compose from
(`allstarfootballbanquet`, `recollectionsofjohnmuir`, `signingofthenorthatlantictreatyorganizationnato`,
`governorearlwarrenspeech`, `kfbkinterviewsbaseballplayersguyfletcherandkelly`, `coronathenandnowjoegreer`); three lose one
episode each. One-episode series 2,042 to 2,040.
**Left, each by a reason**: CT-08 (non-US network on a series: Springbok, Australian, CBC copies) is the owner's
originator call and stays open (Jerry at Fair Oaks, 143 episodes, is the clear case); CT-11 (genres), CT-13 (networks
that are not networks) and CT-14 (rights position for television and franchise programs) need evidence the pipeline
does not hold; CT-16's six Ogg-only episodes have no native copy to prefer (`recordings` carries one copy each).

## 055 — A run's network name can name its country; a series name can name its broadcaster; talk is not documentary; a series lists networks only; three more franchises are held (CT-08, CT-11, CT-13, CT-14)

*Date: 2026-12-20*

**Rule**: five readings, each a case of a rule we had (006: non-US productions are hidden; 001: not knowing is not a
claim; 024: a genre comes from a record's own words; 052: a franchise with an active rights holder is held until a
position is documented).

1. **A run's country is its network's own when only a non-US broadcaster carries the name** (`networks.run_country`,
   `NON_US_NAMES`: Springbok, Australian). OTRRpedia files Jerry at Fair Oaks, a Springbok Radio serial, under
   country "USA"; every run of it is now outside the USA, so the series is the non-US production the existing
   rule already hides. "CBC" is NOT on the list: OTRRpedia types it for CBS (My Friend Irma, 1947 to 49), so a
   country field is read as it stands.
2. **A series name that ends with a non-US broadcaster is that broadcaster's production**
   (`audit_audio_rights.broadcaster_label`: "- BBC", "(CBC)", "[Springbok]"), read on the series' own name only, never
   on an episode title, where "BBC" can be the carrier of an American program's copy (036).
3. **Talk is not documentary, an audience is not a form** (`genres.OTRR`, `RADIOECHOES`, `KEYWORDS`): OTRRpedia's Talk
   Show, Discussion, Interview, Youth and Children, RadioEchoes' OTR-Talk and OTR-Kids, and the keywords "interview"
   and "talk show" place no genre; the series falls to RadioEchoes' other tag, then to its records' keywords, then to
   none. And "news" and "documentary", the genres a stray keyword misplaces, need two agreeing sources from
   archive.org's own records (two items, or a subject word and the file's genre tag): `genres.archive_genre`.
4. **A series lists networks** (`networks.listed_networks`, applied in `build_projection`): a primary network, a named
   variant (the keys of `FOLD` and `BLUE`) and Syndicated. A log's network column also holds a country, a producer, a
   person, a number, a sentence; they never reached `series.network` and now do not reach `series.networks`. One
   credit per person (`build_projection.collapse_credits`): a cast row and a note on the same part is one cast credit
   with the character; one name, role and character under two person ids is one; a writer who directed keeps both.
5. **Held until a position is documented** (`editorial/held_series.json`): The Avengers (the key holds Big Finish's
   audio dramas of a British television franchise), Have Gun Will Travel (a CBS franchise, Gunsmoke's holder) and
   Thunderbirds (every key that starts "thunderbirds": Century 21's discs of an ITV franchise).

**Why**: CT-08, CT-11, CT-13 and CT-14 of `docs/audit/2026-12/gap-worker-catalog.md`. Read against the data, CT-08 is
mostly not a defect: Dangerous Assignment, Famous Jury Trials, The Clock and Strange Adventure carry an "Australian"
network because OTRRpedia lists an Australian run beside their American ones, and every episode served is dated
inside an American run, so they stay (a date-in-run rule was tried and dropped: its one hit, a 1940 Fannie Hurst
broadcast, was a coincidence with a BBC run of 1940 to 1988). What was wrong is a Springbok serial filed as American,
and series whose own name says "BBC". CT-14: Johnny Dollar stays (a CBS radio original, no television franchise, the
class of the unclaimed CBS radio the catalog keeps under 001); it is the one rights position the rules do not decide,
listed for the owner.

**How to apply**: a non-US run name goes in `NON_US_NAMES` only when no American network's typo can be it. A genre
mapping that reads an audience or a format as a subject is the bug, never a list of keys. A held franchise leaves with
a source in `audio_claims.json`, as 052 says. `serial` stays in the genre list: moving it to a format badge changes
every client (Apple, Android, web) and is a design item.
MEASURED on the catalog-2026-11-24 Release rebuilt from scratch by `tools/catalog_dryrun.py --with-suites` (all
suites and the contract tests green; the unchanged tree reproduces 3,930 series and 69,125 episodes): series 3,930 to
3,926, episodes 69,125 to 68,804 (-0.46%, under the 2% guard; no `shrink_reason`). Series leaving: jerryatfairoaks
(143, non-US), havegunwilltravel (119 served), avengers (56), agathachristiesherculepoirotbbc (9, a BBC series name);
Thunderbirds' 20 episodes and 23 Mini Albums were already outside the projection. Six `poirotus` episodes arrive
(the Mutual run, no longer shadowed). Genres: 123 series change; documentary 199 to 114, serial 128 to 99, none 1,346 to
1,443 (97 series whose genre was a wrong guess are now honestly none); Jean Shepherd comedy (RadioEchoes' own tag), Barbara
Welles and Breakfast with the Johnsons none. Networks: distinct strings listed 42 to 27; credits 247,435 to 243,163.
**Left**: Dick Lawrence's musicals keep "mystery" (one item's one keyword, `crime`; the one-source rule is not applied to
mystery); BBC dramas whose item text names no BBC (British Radio Fun, Chief Inspector Dover Mysteries) have no evidence in
the data; the "No credits" header is a client line; `serial` as a format is a design item.

## 056 — A renamed file's Ogg leftover is not an episode; "Golden Age of Comedy" is held (CT-16; owner 2026-12-21)

*Date: 2026-12-21*

**Rule**: an Ogg or Opus file that archive.org derived (`source` derivative) from a differently named file of the same
item, where that file is one we serve, is not its own episode or copy (`build_db.stale_leftovers`, removed by
`drop_leftovers` after the series-level judgements). The series
`goldenageofcomedy` is held in `editorial/held_series.json`.

**Why**: the owner asked whether the Ogg-only episodes Apple cannot open could be converted and reuploaded. Nothing
needs converting. Five of CT-16's six were leftovers: `beulah|1954-01-04`, `-06`, `-08` derive from the February 1954
MP3s already served (identical lengths), and Pulp Pourri's two derive from MP3s served under names that differ only in
case. The sixth is a 1971 commercial record album; the owner chose to hold it. The hold covers the whole series, not
only episode 50: its other ten tracks are the same album, and the twelfth episode is a record side of the same name
from another item.

**How to apply**: read a file's `original` before counting an Ogg as a recording. An Ogg whose original is missing, is
a format we do not serve (FLAC, WMA), or is an upload itself still stands. Do not drop them earlier: the first
build did, and SF68 (South African, hidden by 006) surfaced with 39 episodes, because half its files naming
Springbok Radio had been counted with the leftovers among them. That share counting every file is fragile.

## 057 — An uploader's source note is not part of a title; a sponsor the series' own record sets right is set right

**Rule**: a bracketed note about a log, a date doubt, a reel or tape, list bookkeeping or a re-upload comes off the title
(`display_text.strip_log_notes`). An audition or rehearsal label beside such a note goes with it, and stays as
`recording_kind`; a label standing alone stays, since no client shows `recording_kind` yet. What a listener needs before
pressing play (skips, a damaged disc, "incomplete") and a repeat of a dated broadcast stay. "C. I. A." on Hello
Americans is the Office of the Coordinator of Inter-American Affairs, as the series' about text says.

**Why**: a Big Town episode showed "(REHEARSAL) (RGI's log claims last show of season". Raw upload text never shows.

**How to apply**: a new note kind goes in `LOG_NOTE` with a test; a garbled sponsor goes in `sponsors.CORRECTED` only
when the record itself names the right one.
