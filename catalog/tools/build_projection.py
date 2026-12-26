"""The served projection: the database every Ear Drama app reads (docs/CATALOG-CONTRACT.md §3).

    python3 tools/build_projection.py                 # out/radio-catalog.sqlite -> out/publish/
    python3 tools/build_projection.py --clean-only    # the public-web gate: keep_clean rows only
    python3 tools/build_projection.py --db PATH --out DIR
    python3 tools/build_projection.py --loudness .cache/loudness.json.gz   # fill loudness_i, loudness_tp
    python3 tools/build_projection.py --transcripts .cache/transcripts.json.gz   # FTS text, has_transcript
    python3 tools/build_projection.py --previous live/ear-drama.sqlite.zz   # forward the ids that left (§3.5)
    python3 tools/build_projection.py --clean-only --forwarding-from out/publish/ear-drama.sqlite

Reads the full research database (build_db.py, then enrich_db.py) and writes
`ear-drama.sqlite`, its raw-DEFLATE `ear-drama.sqlite.zz`, and `manifest.json`.
Only `keep_*` rows leave: a hidden row is never in a file a client can read.
Nothing here judges rights, ranks copies, or matches identity; it copies what
the pipeline decided (the contract's one rule).
"""
import argparse
import datetime
import hashlib
import json
import re
import os
import sqlite3
import sys
import urllib.parse
import zlib

sys.path.insert(0, os.path.dirname(__file__))
import ia_lib as ia
from genres import genre_of
import shelves as SH
import sponsors as SP
import broadcast as BR
from sort_name import sort_name
import titles as TI
import display_text as DT
import polish as PL
import reattribute as RA
from measure_loudness import load as load_loudness, usable as loudness_usable
import fetch_transcripts as T
import transcript_gate as TG
import art_policy as AP
import episode_scripts as ES
from audit_audio_rights import pd_published_year
import arcs as ARCS
import forwarding as FW
import networks as NW

SCHEMA_VERSION = 1
SERVED = ("keep_clean", "keep_unclaimed")
# The rights line every client shows (contract §5.5), published so no client types it.
def rights_lines(today=None):
    """The published lines; the published-age year moves every January with the
    rule that frees it (audit_audio_rights.pd_published_year)."""
    return {
        "unclaimed": "No rights claim known. Removed on request.",
        "rec_gov_work": "Government recording",
        "rec_librivox": "LibriVox recording",
        "rec_pd_published_age": f"Published before {pd_published_year(today) + 1}",
        "rec_cc_corroborated": "Creative Commons recording",
    }


RIGHTS_LINES = rights_lines()
# A refused projection is better than a shrunken one (Archive Watch Decision 020).
MIN_EPISODES = 10_000

SCHEMA = """
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE series (key TEXT PRIMARY KEY, name TEXT NOT NULL, genre TEXT, genre_source TEXT, first_date TEXT, last_date TEXT,
    networks TEXT, episodes INTEGER NOT NULL, star TEXT, sort_name TEXT NOT NULL, downloads INTEGER,
    picture INTEGER, picture_kind TEXT, picture_source TEXT, raw_name TEXT, year_counts TEXT,
    about_text TEXT, about_source TEXT, about_url TEXT, network TEXT, network_source TEXT,
    hero INTEGER, gallery TEXT,
    runs TEXT);
CREATE TABLE episodes (id TEXT PRIMARY KEY, series_key TEXT NOT NULL, air_date TEXT, date_source TEXT,
    season TEXT, num INTEGER, title TEXT, aka TEXT, length_s REAL, rights TEXT NOT NULL, rights_basis TEXT,
    no_recommend TEXT, network TEXT, network_source TEXT, has_transcript INTEGER NOT NULL DEFAULT 0,
    gain_db REAL, detail_json TEXT, loudness_i REAL, loudness_tp REAL, transcript_url TEXT, star TEXT,
    script TEXT, sponsor TEXT, raw_title TEXT, script_url TEXT, script_source TEXT,
    script_id TEXT,
    -- The night it aired (contract §3.1a, broadcast.py): air_time "HH:MM" Eastern.
    air_time TEXT, air_minutes INTEGER, sustaining INTEGER, recording_kind TEXT);
CREATE TABLE recordings (episode_id TEXT NOT NULL, rank INTEGER NOT NULL, archive_id TEXT NOT NULL,
    url TEXT NOT NULL, format TEXT, kbps INTEGER, length_s REAL, variant TEXT,
    partial INTEGER NOT NULL DEFAULT 0, label TEXT, PRIMARY KEY (episode_id, rank));
CREATE TABLE people (id TEXT PRIMARY KEY, name TEXT NOT NULL, birth TEXT, death TEXT, portrait INTEGER);
-- The most heard voices (contract section 3.3): people ranked by the served episodes they are heard on,
-- most first; `rank` is the row's place. portrait is an art.id or NULL, as in people.
CREATE TABLE voices (person_id TEXT PRIMARY KEY, rank INTEGER NOT NULL, name TEXT NOT NULL, episodes INTEGER NOT NULL,
    portrait INTEGER);
-- Served images and their evidence (art_policy.py): url is Commons' Special:FilePath with no
-- width (a client appends ?width=); credit is the line a CC BY / BY-SA image must carry;
-- face ("x,y,w,h", normalized, top-left origin) is where a small crop centers (contract §3.3a);
-- grade ("k,o") is the linear levels a monochrome picture takes in a repeated slot, NULL for the identity.
-- source and tie (contract section 3.3c): where the file was found and how it is tied to what it stands for.
CREATE TABLE art (id INTEGER PRIMARY KEY, url TEXT NOT NULL, width INTEGER, height INTEGER,
    license TEXT NOT NULL, author TEXT, credit TEXT, evidence_url TEXT NOT NULL, face TEXT, grade TEXT,
    source TEXT, tie TEXT);
CREATE TABLE credits (episode_id TEXT NOT NULL, person_id TEXT NOT NULL, role TEXT, character TEXT);
-- Forwarding ids (forwarding.py, contract §3.5): an id that left forwards to the served episode
-- now holding its default copy, or is tombstoned when none does; cumulative across publishes.
CREATE TABLE episode_aliases (old_id TEXT PRIMARY KEY, new_id TEXT NOT NULL);
CREATE TABLE episode_tombstones (id TEXT PRIMARY KEY);
-- The same for series keys (follows, series links): an alias to the served series now holding
-- more than half of the departed one's recordings, else a tombstone.
CREATE TABLE series_key_aliases (old_key TEXT PRIMARY KEY, new_key TEXT NOT NULL);
CREATE TABLE series_key_tombstones (key TEXT PRIMARY KEY);
-- Story arcs (arcs.py, contract §3.3): a serial plays to its arc's end and stops (Decision 067).
-- next_arc is the series' following arc whose first part is recommendable, offered, never started.
CREATE TABLE arcs (id TEXT PRIMARY KEY, series_key TEXT NOT NULL, title TEXT, parts INTEGER NOT NULL,
    method TEXT NOT NULL, next_arc TEXT);
CREATE TABLE arc_parts (episode_id TEXT PRIMARY KEY, arc_id TEXT NOT NULL, part INTEGER NOT NULL);
-- archive.org's own download count for each item a served recording comes from (contract §3.3);
-- an item whose count was never read is absent.
CREATE TABLE items (archive_id TEXT PRIMARY KEY, downloads INTEGER NOT NULL);
-- Contentless: a match's rowid is the episode's rowid (join episodes ON rowid). Only the index
-- is stored, so the transcript column costs its postings, never its text; only a transcript
-- past the gate is indexed (transcript_gate.py). detail=column keeps
-- word-prefix terms and column filters (every client query) and drops token positions, which
-- only phrase and NEAR queries use: measured 2026-10-22 on 233 transcripts, 2.1 KB compressed
-- each this way, 8.6 KB with positions (about 78 MB over the catalog), contract §3.4.
CREATE VIRTUAL TABLE episodes_fts USING fts5(title, series, people, transcript, content='', tokenize='unicode61',
    detail=column);
"""
INDEXES = """
CREATE INDEX episodes_series ON episodes (series_key, air_date);
CREATE INDEX episodes_date ON episodes (air_date);
CREATE INDEX credits_person ON credits (person_id);
CREATE INDEX credits_episode ON credits (episode_id);
CREATE INDEX arc_parts_arc ON arc_parts (arc_id, part);
"""


def real_date(air_date):
    """A full date that names no day (1939-02-29) is no date (CATALOG-CONTRACT: a full day or NULL):
    a source that contradicts the calendar is not shown, and nothing is guessed in its place."""
    if not air_date or len(air_date) != 10:
        return air_date
    try:
        datetime.date.fromisoformat(air_date)
    except ValueError:
        return None
    return air_date


def season(air_date):
    """The broadcast season, '1949-50': a network season ran from the fall to the
    next summer, so September onward opens a season and January to August closes
    the one before. Summer replacements are told apart by their run, not here."""
    if not air_date:
        return None
    y, m = int(air_date[:4]), int(air_date[5:7])
    start = y if m >= 9 else y - 1
    return f"{start}-{(start + 1) % 100:02d}"


def year_counts(dates):
    """A series' run histogram (contract section 3.3): its served episodes per broadcast year, as
    "first year,count,count,...", one count per year from the first dated year to the last, 0 for a
    year with none; None when no episode is dated. "1932,3,40,0,12" is 3 in 1932 and 12 in 1935."""
    years = [int(d[:4]) for d in dates or () if d and d[:4].isdigit()]
    if not years:
        return None
    lo, hi = min(years), max(years)
    n = [0] * (hi - lo + 1)
    for y in years:
        n[y - lo] += 1
    return ",".join(map(str, [lo] + n))


def download_url(archive_id, file):
    return "https://archive.org/download/{}/{}".format(urllib.parse.quote(archive_id, safe=""),
                                                       urllib.parse.quote(file, safe="/"))


def grade_of(measured, url, width, height, face):
    """`art.grade` for a picture: the levels of its measured luminance range (measure_art_grade.py),
    only while the crop it was measured in is still the crop a client draws; else NULL, the identity."""
    m = (measured or {}).get(url)
    crop = AP.crop_rect(width, height, AP.face_list(face))
    if not m or "lo" not in m or m.get("crop") != (None if crop is None else ",".join(f"{v:.4f}" for v in crop)):
        return None
    return AP.grade_text(m["lo"], m["hi"])


def build(src, dst, clean_only=False, loudness=None, transcripts=None, scripts=None, previous=None,
          forwarding_from=None, art_grades=None, liveness=None):
    """`loudness` is the measurement cache (measure_loudness.py), id -> result; only
    a usable measurement of the episode's default copy URL is published.
    `transcripts` is the transcript cache (fetch_transcripts.py), id -> entry: a text
    of the default copy's own transcript is indexed for search, and `has_transcript` and
    `transcript_url` set, only where the gate passes: what Search finds, Detail can show.
    `scripts` is the castable bundle (episode_scripts.load_bundle), id -> entry; None reads
    plays/castable-scripts.json. An episode's `script` is set only where episode_scripts links one.
    `previous` is forwarding.read_projection of the live projection: every id it served that
    this build does not is aliased or tombstoned (§3.5). `forwarding_from` is the same read of
    a wider projection built from the same database, whose forwarding a clean-only one takes."""
    loudness = loudness or {}
    transcripts = transcripts or {}
    if os.path.exists(dst):
        os.remove(dst)
    s = sqlite3.connect(f"file:{src}?mode=ro", uri=True)
    d = sqlite3.connect(dst)
    d.executescript(SCHEMA)
    states = ("keep_clean",) if clean_only else SERVED
    q = ",".join("?" * len(states))
    served = {r[0] for r in s.execute(f"SELECT id FROM episodes WHERE state IN ({q})", states)}
    # Display titles and names (titles.py): one vocabulary from every title and name, so a
    # run-together word is split only into words the catalog itself spells on their own.
    names = {k: n for k, n in s.execute("SELECT key, name FROM series")}
    words = TI.Words([TI.clean(t) for (t,) in s.execute("SELECT title FROM episodes") if t] +
                     [TI.clean(n) for n in names.values() if n])
    by_series_eps = {}
    for eid, sk, air, num, title in s.execute("SELECT id, series_key, air_date, num, title FROM episodes"):
        if eid in served:
            by_series_eps.setdefault(sk, []).append((eid, air, num, title))
    display = {}
    for sk in sorted(by_series_eps):
        display.update(TI.series_titles(by_series_eps[sk], names.get(sk), words))
    shown_name = {k: TI.display_name(n, words) for k, n in names.items()}
    # What a listener may be shown (display_text.py, owner ruling 2026-10-31): a series still named by an upload
    # habit, and an episode with no readable title and nothing to compose one from, are withheld here and kept
    # in the research database; a composed title records the fields it came from.
    own_key = set()
    if "in_spine" in {r[1] for r in s.execute("PRAGMA table_info(series)")}:
        own_key = {k for (k,) in s.execute("SELECT key FROM series WHERE COALESCE(in_spine, 0) = 0 AND "
                                           "otrr_programs IS NULL AND COALESCE(is_librivox, 0) = 0")}
    held = {}
    if "display_hold" in {r[1] for r in s.execute("PRAGMA table_info(series)")}:
        held = dict(s.execute("SELECT key, display_hold FROM series WHERE display_hold IS NOT NULL"))
    if has_table(s, "series_scope"):
        for k, kind in s.execute("SELECT series_key, kind FROM series_scope"):
            held.setdefault(k, DT.SCOPE_REASONS[kind])
    if "alias_names" in {r[1] for r in s.execute("PRAGMA table_info(series)")}:
        for k, al in s.execute("SELECT key, alias_names FROM series WHERE alias_names IS NOT NULL"):
            if k in shown_name:
                shown_name[k] = DT.repair_apostrophe(shown_name[k], json.loads(al))
    shown_name = {k: PL.polish_name(n) or n for k, n in shown_name.items()}
    # P-9 (display_text.py): names an upload cut, numbered or strung together are cleaned to the source's own
    # words or withheld; a leading number goes only where upload-named siblings run in order.
    fragments = set()
    for k in sorted(shown_name):
        if k not in by_series_eps:
            continue
        got, why = DT.clean_series_name(shown_name[k], k)
        if why:
            held.setdefault(k, why)
        elif got != shown_name[k]:
            shown_name[k] = PL.polish_name(got) or got
            fragments.add(k)
    numbered = {k: shown_name[k] for k in shown_name if k in by_series_eps and k not in held}
    for k in sorted(DT.track_numbered(numbered, own_key)):
        stripped = DT.strip_track_number(shown_name[k])
        shown_name[k] = PL.polish_name(stripped) or stripped
        fragments.add(k)
    witnessed = {}
    if has_table(s, "episode_witnesses"):
        for eid, wt in s.execute("SELECT episode_id, title FROM episode_witnesses WHERE episode_id IS NOT NULL AND title LIKE '%''%'"):
            witnessed.setdefault(eid, set()).add(wt)
    for eid in display:
        got = PL.polish_title(DT.cut_title(display[eid]))
        got = PL.apostrophe_from(got, witnessed.get(eid)) if got else got
        display[eid] = got or ""
    # B12 (DECISIONS 042): a "-0" the episode's own file name ends with is the file's, not the title's; a king's
    # numeral is spelled as the episode's own file name spells it ("Mary 1" with a file "Mary I").
    files = {}
    for eid, f in s.execute("SELECT episode_id, file FROM recordings ORDER BY episode_id, rank"):
        if eid in display:
            files.setdefault(eid, []).append(f)
    for eid in sorted(files):
        display[eid] = DT.numeral_from_files(DT.strip_file_zero(display[eid], files[eid]), files[eid])
    # P-12 (DECISIONS 033): a title an upload cut off is restored from a witness of the same episode, else
    # decide_episode composes or withholds it.
    restored = {}
    if has_table(s, "episode_witnesses"):
        wit = {}
        for eid, wt in s.execute("SELECT episode_id, title FROM episode_witnesses WHERE episode_id IS NOT NULL AND title IS NOT NULL"):
            if eid in display:
                wit.setdefault(eid, set()).add(wt)
        for eid in sorted(wit):
            got = DT.restore_cut(display[eid], wit[eid])
            got = PL.polish_title(got) if got else None
            if got:
                restored[eid] = {"from": display[eid], "to": got}
                display[eid] = got
    # N13: a title cut mid-word with no witness is restored from another copy of the same broadcast (same day, a show
    # sharing a name word), when the cut word is one no other title uses.
    used = {}
    for t in display.values():
        for w in DT._fold_words(t).split():
            used[w] = used.get(w, 0) + 1
    used = {w for w, n in used.items() if n >= 2}
    same_day = {}
    for sk in sorted(by_series_eps):
        for eid, air, _n, _t in by_series_eps[sk]:
            if eid in display and air and DT.FULL_DATE.match(air):
                same_day.setdefault(air, []).append((eid, shown_name.get(sk) or names.get(sk) or ""))
    for air in sorted(same_day):
        group = same_day[air]
        for eid, sname in group if len(group) > 1 else ():
            got = DT.restore_cut_from_copy(display[eid], sname, [(display[o], on) for o, on in group if o != eid], used)
            got = PL.polish_title(got) if got else None
            if got and got != display[eid]:
                restored[eid] = {"from": display[eid], "to": got, "by": "same-day copy"}
                display[eid] = got
    known = {}
    def learn(n):
        if n and " " in n.strip() and re.search(r"[A-Z]", n) and not DT.TD.series_defects(n):
            known.setdefault(re.sub(r"[^a-z0-9]", "", n.casefold()), n.strip())
    if has_table(s, "people"):
        for (n,) in s.execute("SELECT name FROM people"):
            learn(n)
    for k, n in shown_name.items():
        if k in by_series_eps and not DT.series_withheld(n, k, False):
            learn(n)
    if has_table(s, "series_aliases"):
        for (n,) in s.execute("SELECT alias FROM series_aliases"):
            learn(n)
    recovered = {}
    for sk in sorted(by_series_eps):
        if DT.series_withheld(shown_name.get(sk) or names.get(sk), sk, sk in own_key):
            got = DT.recover_name(shown_name.get(sk) or names.get(sk), known, words)
            if got and not DT.series_withheld(got, sk, sk in own_key):
                recovered[sk] = {"from": shown_name.get(sk), "to": got}
                shown_name[sk] = PL.polish_name(got) or got
    # N13: a series' known run, from its registry dates and its broadcasts together, bounds a file name's date code.
    series_run = {}
    cols = {r[1] for r in s.execute("PRAGMA table_info(series)")}
    spans = [c for c in (("first_date", "last_date"), ("first_broadcast", "last_broadcast")) if set(c) <= cols]
    for c in spans:
        for k, a, b in s.execute(f"SELECT key, {c[0]}, {c[1]} FROM series"):
            if a and b:
                lo, hi = series_run.get(k, (a, b))
                series_run[k] = (min(lo, a), max(hi, b))
    withheld = {"series": {}, "episodes": {}}
    composed = {}
    bags = {}
    for sk in sorted(by_series_eps):
        why = held.get(sk) or DT.series_withheld(shown_name.get(sk) or names.get(sk), sk, sk in own_key)
        if why in DT.BAG_REASONS:
            bags[sk] = why
            why = None
        if why:
            withheld["series"][sk] = why
            for eid, _a, _n, _t in by_series_eps[sk]:
                withheld["episodes"][eid] = why
            continue
        tags = DT.recurring_tags([display[e] for e, _a, _n, _t in by_series_eps[sk]])
        run = series_run.get(sk)
        for eid, air, num, _t in by_series_eps[sk]:
            why = DT.episode_out_of_scope(display[eid])
            if why:
                withheld["episodes"][eid] = why
                continue
            title, src, fields, why = DT.decide_episode(display[eid], shown_name.get(sk) or names.get(sk), air, num, tags, run)
            if why:
                withheld["episodes"][eid] = why
            else:
                if src == "composed":
                    composed[eid] = {"title": title, "fields": fields}
                display[eid] = PL.small_words(PL.roman_numerals(TI.recase_shout(title, words)))
    served -= set(withheld["episodes"])
    # P-12 (DECISIONS 033): a grab bag is judged on what is served, the same test the publish's guard runs: a series
    # whose other files a rights or scope rule withheld may be left a bag ("Christmas": two collections' singles).
    for sk, why in sorted(served_bags(s, by_series_eps, served, withheld, shown_name).items()):
        bags.setdefault(sk, why)
    folded = {}
    merged = merge_same_shows(s, by_series_eps, served, withheld, shown_name, own_key, fragments, display, composed, folded,
                              bags)
    # A grab bag's broadcasts that P-10 placed in their shows have left it; the rest go with the bag (DECISIONS 032).
    for sk in sorted(bags):
        rest = [eid for eid, _a, _n, _t in by_series_eps[sk] if eid in served]
        withheld["series"][sk] = bags[sk]
        for eid in rest:
            withheld["episodes"][eid] = bags[sk]
        served.difference_update(rest)
    # DECISIONS 053: an undated recording served as a series of its own, which no program source names, from an item
    # the build filed under many served series, is a piece of a grab bag (032) and goes with the bag's reason.
    first_item = dict(s.execute("SELECT episode_id, archive_id FROM recordings WHERE rank = 0"))
    programs = (set(names) - own_key) | set(DT.program_witnesses(s))
    rows = [r for r in s.execute("SELECT id, series_key, air_date FROM episodes") if r[0] in served]
    pieces = DT.bag_pieces(rows, first_item, programs, RA.BAG_FEEDS)
    for eid, sk in s.execute("SELECT id, series_key FROM episodes"):
        if sk in pieces and eid in served:
            withheld["series"][sk] = "series_is_a_grab_bag"
            withheld["episodes"][eid] = "series_is_a_grab_bag"
            served.discard(eid)
    # DECISIONS 054: a series whose titles open with the names of three other shows or more is a compilation of their
    # broadcasts (035), withheld as the bag it is (032), kept in the research database.
    held_titles = {}
    for eid, sk in s.execute("SELECT id, series_key FROM episodes"):
        if eid in served:
            held_titles.setdefault(sk, []).append(display[eid])
    compiled = DT.compilations(held_titles, {sk: shown_name.get(sk) or names.get(sk) for sk in held_titles})
    for eid, sk in s.execute("SELECT id, series_key FROM episodes"):
        if sk in compiled and eid in served:
            withheld["series"][sk] = "series_is_a_compilation"
            withheld["episodes"][eid] = "series_is_a_compilation"
            served.discard(eid)
    script_of, script_report = ES.links(s, served, ES.load_bundle() if scripts is None else scripts)
    script_out = ES.link_outs(s, served)
    print(json.dumps({"episodeScripts": script_report}), file=sys.stderr)

    names = {k: n for k, n in s.execute("SELECT key, name FROM series")}
    people_rows = {}
    credits_by_ep = {}
    same = same_person(s)
    for eid, pid, name, role, character in s.execute(
            "SELECT episode_id, person_id, name, role, character FROM episode_credits"):
        if eid in served:
            pid = same.get(pid, pid)
            role, character = PL.polish_role(role, PL.polish_character(character))
            name = PL.polish_person(name)
            row = (pid, name, role, character)
            if row not in credits_by_ep.setdefault(eid, []):
                credits_by_ep[eid].append(row)
            people_rows.setdefault(pid, name)
    credits_by_ep = {eid: collapse_credits(rows) for eid, rows in credits_by_ep.items()}

    live = liveness or {}
    portraits = served_portraits(s, people_rows, same, live)   # person id -> art row id, rows written to `art`
    for aid, (file, cls, template, author, w, h, face, *archive) in enumerate(portraits["rows"], 1):
        evidence, via, tie = archive or (AP.evidence_url(file), AP.SERVED_VIA, "name+dated person")
        url = file if archive else AP.image_url(file)
        d.execute("INSERT INTO art VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", (
            aid, url, w, h, cls, AP.clean_author(author) if AP.license_name(cls, template) else None,
            AP.credit(cls, template, author), evidence, face, grade_of(art_grades, url, w, h, face), via, tie))
    faces = set(portraits["by_person"])
    series_of = dict(s.execute("SELECT id, series_key FROM episodes"))
    credited_by_series = {}
    for eid, creds in credits_by_ep.items():
        credited_by_series.setdefault(series_of.get(eid), {})[eid] = [(p, r) for p, _n, r, _c in creds]
    marks, sitelinks = star_evidence(s, same)
    served_series = {series_of[e] for e in served if e in series_of}
    show_rows = served_show_rows(s, served_series, live)
    radio_rows = served_show_rows(s, served_series, live, radio_only=True)
    show_images = {sk: AP.pick_show(r, names.get(sk)) for sk, r in show_rows.items()}
    face_of = {sk: AP.series_face(credited_by_series.get(sk, {}), faces, marks.get(sk, ()), sitelinks)
               for sk in show_images}
    face_of.update(AP.assign_faces({sk: (credited_by_series.get(sk, {}), marks.get(sk, ()))
                                    for sk in served_series if sk not in show_images}, faces, sitelinks,
                                   people_rows, names))
    stars = {sk: f[0] for sk, f in face_of.items() if f}
    # The series' picture (contract section 3.3a): its show image, else its star's portrait.
    file_ids = {(r[0] if len(r) > 7 else AP.image_url(r[0])): i for i, r in enumerate(portraits["rows"], 1)}
    next_id = len(portraits["rows"]) + 1

    def art_id(row):
        """The `art` row of a show image, written once (contract section 3.3c: with its source and its tie)."""
        nonlocal next_id
        file, src, cls, template, author, w, h, face, tie = row
        url = AP.image_url(file)
        if url not in file_ids:
            d.execute("INSERT INTO art VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", (
                next_id, url, w, h, cls, AP.clean_author(author) if AP.license_name(cls, template) else None,
                AP.credit(cls, template, author), AP.evidence_url(file), face, grade_of(art_grades, url, w, h, face),
                src, tie))
            file_ids[url], next_id = next_id, next_id + 1
        return file_ids[url]

    pictures, heroes, galleries = {}, {}, {}
    for sk, row in sorted(show_images.items()):
        pictures[sk] = (art_id(row), "show", row[1])
        rows = radio_rows.get(sk, [])
        hero = AP.pick_hero(rows)
        if hero:
            heroes[sk] = art_id(hero)
        gallery = AP.pick_gallery(rows, {row[0]} | ({hero[0]} if hero else set()))
        if gallery:
            galleries[sk] = json.dumps([art_id(g) for g in gallery])
    for sk, f in face_of.items():
        if f and sk not in pictures and not AP.screen_still(portraits["rows"][portraits["by_person"][f[0]] - 1][0]):
            pictures[sk] = (portraits["by_person"][f[0]], f[1], f[2])
    # R3b V5 (Decision 040): pages of unrenewed radio magazine issues that name the program or a marked person.
    # They join the gallery only: a magazine page is a page, not a tile, so it never leads.
    for sk, rows in sorted(served_magazine_rows(s, served_series, live).items()):
        have = json.loads(galleries.get(sk) or "[]")
        ids = []
        for url, w, h, evidence, tie in rows[:max(0, AP.GALLERY_MAX - len(have))]:
            if url not in file_ids:
                d.execute("INSERT INTO art VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", (
                    next_id, url, w, h, "pd_us", None, None, evidence, None, None, AP.MAGAZINE_SOURCE, tie))
                file_ids[url], next_id = next_id, next_id + 1
            ids.append(file_ids[url])
        if ids:
            galleries[sk] = json.dumps(have + ids)

    recs_by_ep = {}
    for row in s.execute("SELECT episode_id, rank, archive_id, file, format, kbps, length_s, variant, partial "
                         "FROM recordings ORDER BY episode_id, rank"):
        if row[0] in served and not any(r[2:4] == row[2:4] for r in recs_by_ep.get(row[0], ())):
            recs_by_ep.setdefault(row[0], []).append(row)   # a folded broadcast's copy the survivor holds is one copy
    item_cols = {r[1] for r in s.execute("PRAGMA table_info(items)")} if has_table(s, "items") else set()
    item_title = dict(s.execute("SELECT id, title FROM items")) if "title" in item_cols else {}
    uploaded = dict(s.execute("SELECT id, publicdate FROM items")) if "publicdate" in item_cols else {}
    item_eps = {}
    for eid, rows in recs_by_ep.items():
        for r in rows:
            item_eps.setdefault(r[2], set()).add(eid)
    labels = {aid: PL.recording_label(aid, item_title.get(aid), len(eids)) for aid, eids in item_eps.items()}
    # Every copy of an episode with several gets a label that tells it apart (polish.copy_labels, owner 2026-11-09).
    copy_label = {eid: PL.copy_labels([{"source": labels.get(r[2]), "variant": r[7], "partial": r[8], "length_s": r[6],
                                        "kbps": r[5], "uploaded": uploaded.get(r[2])} for r in rows])
                  for eid, rows in recs_by_ep.items()}

    sponsor_runs = SP.load(s)
    program_runs = BR.load(s)
    members = {}
    for old, new in merged.items():
        members.setdefault(new, [new]).append(old)

    def runs_of(k):
        """The research runs of a series and of every series folded into it."""
        keys = members.get(k, [k])
        rows = [r for m in keys for r in program_runs.get(m, ())]
        return [r for i, r in enumerate(rows) if r not in rows[:i]]

    def sponsors_of(k):
        return {k: [r for m in members.get(k, [k]) for r in sponsor_runs.get(m, ())]}
    # DECISIONS 035: a production split from a series takes the series' research row for what is not its own.
    split_parent = {u["key"]: k for k, units in (folded.get("split") or {}).items() for u in units if u["key"] != k}
    split_keys = set(split_parent) | set(folded.get("split") or {})
    nets_of = {}
    years_of = {}
    per_series = {}
    aired = {}   # series key -> (episode id, air date, did not air), for each history run's count (§3.1a)
    searchable = 0
    for (eid, sk, air, dsrc, num, title, aka, state, rb, wb, nr, net, nsrc) in s.execute(
            "SELECT id, series_key, air_date, date_source, num, title, aka, state, rec_bucket, work_bucket, "
            "no_recommend, network, network_source FROM episodes"):
        if eid not in served:
            continue
        air = real_date(air)
        recs = recs_by_ep.get(eid) or []
        if not recs:
            continue
        lr = loudness.get(eid)
        if not loudness_usable(lr, download_url(recs[0][2], recs[0][3])):
            lr = None
        turl = T.transcript_url(recs[0][2], recs[0][3])
        text = T.text_for(transcripts.get(eid), turl)
        shown = text is not None and TG.shown(text, recs[0][6])[0]
        searchable += shown
        for i, (_, _rank, aid, file, fmt, kbps, length, variant, partial) in enumerate(recs):
            d.execute("INSERT INTO recordings VALUES (?,?,?,?,?,?,?,?,?,?)",
                      (eid, i, aid, download_url(aid, file), fmt, kbps, length or None, variant, int(bool(partial)), copy_label[eid][i]))
        credits = credits_by_ep.get(eid, [])
        for pid, _name, role, ch in credits:
            d.execute("INSERT INTO credits VALUES (?,?,?,?)", (eid, pid, role, ch))
        cur = d.execute("INSERT INTO episodes VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", (
            eid, sk, air, dsrc, season(air), num, display[eid], PL.polish_title(aka) if aka else aka, recs[0][6] or None,
            "clean" if state == "keep_clean" else "unclaimed", rb, nr, net, nsrc, int(shown), None,
            None, lr and lr["I"], lr and lr["TP"], turl if shown else None,
            AP.episode_star([(p, r) for p, _n, r, _c in credits], faces, stars.get(sk)), script_of.get(eid), PL.small_words(SP.sponsor_for(sponsor_runs, split_parent.get(sk, sk), air, title) or "") or None,
            title if display[eid] != title else None) + script_out.get(eid, (None, None, ES.scheme_id(script_of.get(eid))))
            + BR.episode_facts(runs_of(sk), sponsors_of(sk), sk, air, net, (title, aka))
            + (BR.recording_kind(title),))
        d.execute("INSERT INTO episodes_fts (rowid, title, series, people, transcript) VALUES (?,?,?,?,?)",
                  (cur.lastrowid, " ".join(dict.fromkeys(x for x in (display[eid], title, aka) if x)),
                   " ".join(dict.fromkeys(x for x in (shown_name.get(sk), names.get(sk)) if x)),
                   " ".join(n for _, n, _, _ in credits), text if shown else ""))
        per_series[sk] = per_series.get(sk, 0) + 1
        aired.setdefault(sk, []).append((eid, air, BR.unaired((title, aka))))
        if air:
            years_of.setdefault(sk, []).append(air)
            if net:
                nets_of.setdefault(sk, []).append((air, net))

    kept_genre = dict(((k, (g, src)) for k, g, src in s.execute("SELECT series_key, genre, source FROM series_genre"))
                      if has_table(s, "series_genre") else ())
    series_rows = list(s.execute(
        "SELECT key, name, genre, genres_otrr, is_librivox, first_date, last_date, networks FROM series"))
    widened = DT.merged_span(merged, {r[0]: (r[5], r[6], r[7]) for r in series_rows})
    about = ({k: (t, src, u) for k, t, src, u in s.execute("SELECT series_key, text, source, url FROM series_about")}
             if has_table(s, "series_about") else {})   # enrich_external.py + series_about.py (DECISIONS 030)
    by_key = {r[0]: r for r in series_rows}
    series_rows += [(k, None) + tuple(by_key[p][2:]) for k, p in sorted(split_parent.items()) if p in by_key]
    for key, name, re_genre, otrr_genres, lv, first, last, nets in series_rows:
        if key in widened:
            first, last, nets = widened[key]
        if key in split_keys:   # its own broadcasts' span and networks, not the series it was split from
            ds = sorted(years_of.get(key) or [])
            first, last = (ds[0], ds[-1]) if ds else (None, None)
            seen = list(dict.fromkeys(n for _a, n in sorted(nets_of.get(key) or [])))
            nets = json.dumps(seen) if seen else None
        elif years_of.get(key):   # CT-04: the run a series shows is the run its served episodes cover
            first, last = min(years_of[key]), max(years_of[key])
        if key in per_series:
            genre, gsrc = genre_of(json.loads(otrr_genres) if otrr_genres else None, re_genre, bool(lv))
            if genre is None and key in kept_genre:   # enrich_genres.py: a keyword the records carry (DECISIONS 024)
                genre, gsrc = kept_genre[key]
            pic = pictures.get(key, (None, None, None))
            shown_as = shown_name.get(key) or name
            listed = NW.listed_networks(json.loads(nets) if nets else [])   # CT-13: only networks are listed
            nets = json.dumps(listed) if listed else None
            d.execute("INSERT INTO series VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                      (key, shown_as, genre, gsrc, first, last, nets, per_series[key], stars.get(key),
                       sort_name(shown_as), None) + pic + (name if name and shown_as != name else None,
                                                           year_counts(years_of.get(key))) +
                      about.get(key, (None, None, None)) +
                      NW.primary_network(nets_of.get(key), json.loads(nets) if nets else None) +
                      (heroes.get(key), galleries.get(key),
                       BR.dumps(BR.series_runs(runs_of(key), sponsors_of(key).get(key, []),
                                               years_of.get(key, []) if key in split_keys else None,
                                               aired.get(key, [])))))
    for pid, name, birth, death in s.execute("SELECT id, name, birth, death FROM people"):
        if pid in people_rows:
            d.execute("INSERT INTO people VALUES (?,?,?,?,?)",
                      (pid, PL.polish_person(name), birth, death, portraits["by_person"].get(pid)))

    try:
        counts_by_item = dict(s.execute("SELECT id, downloads FROM items WHERE downloads IS NOT NULL"))
    except sqlite3.OperationalError:  # a registry built before the column: no popularity shelf
        counts_by_item = {}
    used = {aid for (aid,) in d.execute("SELECT DISTINCT archive_id FROM recordings")}
    d.executemany("INSERT INTO items VALUES (?,?)",
                  sorted((a, n) for a, n in counts_by_item.items() if a in used and isinstance(n, int)))
    series_dl = SH.series_downloads(d.execute(
        "SELECT e.series_key, r.archive_id FROM episodes e JOIN recordings r ON r.episode_id = e.id AND r.rank = 0"),
        dict(d.execute("SELECT archive_id, downloads FROM items")))
    recommendable = {k for (k,) in d.execute("SELECT DISTINCT series_key FROM episodes WHERE no_recommend IS NULL")}
    d.executemany("UPDATE series SET downloads = ? WHERE key = ?",
                  [(n, k) for k, n in SH.browse_downloads(series_dl, recommendable).items()])
    write_voices(d)
    write_arcs(d)
    fwd = write_forwarding(d, previous, forwarding_from)
    d.executescript(INDEXES)
    counts = {t: d.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
              for t in ("episodes", "recordings", "series", "people", "credits", "art", "arcs", "arc_parts", "voices")}
    counts["portraits"] = d.execute("SELECT COUNT(*) FROM people WHERE portrait IS NOT NULL").fetchone()[0]
    counts["seriesStars"] = d.execute("SELECT COUNT(*) FROM series WHERE star IS NOT NULL").fetchone()[0]
    counts["seriesDownloads"] = d.execute("SELECT COUNT(*) FROM series WHERE downloads IS NOT NULL").fetchone()[0]
    for kind in AP.KINDS:
        counts[f"seriesPicture{kind.title()}"] = d.execute(
            "SELECT COUNT(*) FROM series WHERE picture_kind = ?", (kind,)).fetchone()[0]
    counts["artGraded"] = d.execute("SELECT COUNT(*) FROM art WHERE grade IS NOT NULL").fetchone()[0]
    counts["episodeStars"] = d.execute("SELECT COUNT(*) FROM episodes WHERE star IS NOT NULL").fetchone()[0]
    for col in ("air_time", "sustaining", "recording_kind"):
        counts[col] = d.execute(f"SELECT COUNT(*) FROM episodes WHERE {col} IS NOT NULL").fetchone()[0]
    counts["seriesRuns"] = d.execute("SELECT COUNT(*) FROM series WHERE runs IS NOT NULL").fetchone()[0]
    counts["clean"] = d.execute("SELECT COUNT(*) FROM episodes WHERE rights = 'clean'").fetchone()[0]
    counts["loudness"] = d.execute("SELECT COUNT(*) FROM episodes WHERE loudness_i IS NOT NULL").fetchone()[0]
    counts["transcripts"] = d.execute("SELECT COUNT(*) FROM episodes WHERE has_transcript = 1").fetchone()[0]
    counts["transcriptsSearchable"] = searchable
    counts["scripts"] = d.execute("SELECT COUNT(*) FROM episodes WHERE script IS NOT NULL").fetchone()[0]
    counts["scriptLinks"] = d.execute("SELECT COUNT(*) FROM episodes WHERE script_url IS NOT NULL").fetchone()[0]
    counts["seriesAbout"] = d.execute("SELECT COUNT(*) FROM series WHERE about_text IS NOT NULL").fetchone()[0]
    counts["seriesNetwork"] = d.execute("SELECT COUNT(*) FROM series WHERE network IS NOT NULL").fetchone()[0]
    counts["aliases"] = d.execute("SELECT COUNT(*) FROM episode_aliases").fetchone()[0]
    counts["tombstones"] = d.execute("SELECT COUNT(*) FROM episode_tombstones").fetchone()[0]
    counts["seriesAliases"] = d.execute("SELECT COUNT(*) FROM series_key_aliases").fetchone()[0]
    counts["seriesTombstones"] = d.execute("SELECT COUNT(*) FROM series_key_tombstones").fetchone()[0]
    reasons = {}
    for kind in ("series", "episodes"):
        for why in withheld[kind].values():
            reasons.setdefault(kind, {}).setdefault(why, 0)
            reasons[kind][why] += 1
    detail = {"withheld": withheld, "composed": composed, "recovered": recovered, "merged": merged,
              "cleanedNames": sorted(fragments), "folded": folded,
              "restored": restored}
    ia.write_json(os.path.join(os.path.dirname(dst) or ".", "display_text.json"), detail)
    meta = {"schemaVersion": SCHEMA_VERSION, "displayText": {"withheld": reasons, "composed": len(composed), "merged": len(merged),
                                                             "foldedBroadcasts": len(folded.get("episodes", {}))},
            "generatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "cleanOnly": clean_only, "counts": counts, "rightsLines": RIGHTS_LINES, "forwarding": fwd,
            "listenShelves": SH.listen_shelves(
                d.execute("SELECT id, series_key, air_date, num, no_recommend, title FROM episodes"),
                {k: (g, n) for k, g, n in d.execute("SELECT key, genre, episodes FROM series")},
                downloads=series_dl,
                lengths=dict(d.execute("SELECT id, length_s FROM episodes WHERE length_s IS NOT NULL")))}
    for k, v in meta.items():
        d.execute("INSERT INTO meta VALUES (?,?)", (k, json.dumps(v)))
    d.execute("INSERT INTO episodes_fts (episodes_fts) VALUES ('optimize')")   # one b-tree, before VACUUM
    d.commit()
    d.execute("VACUUM")
    d.close()
    return meta


def write_voices(d):
    """The ranked voices (art_policy.rank_voices) over the credits this projection serves."""
    who = {pid: (name, portrait) for pid, name, portrait in d.execute("SELECT id, name, portrait FROM people")}
    ranked = AP.rank_voices(d.execute("SELECT episode_id, person_id, role FROM credits"),
                            {pid: v[0] for pid, v in who.items()})
    d.executemany("INSERT INTO voices VALUES (?,?,?,?,?)",
                  [(pid, i, who[pid][0], n, who[pid][1]) for i, (pid, n) in enumerate(ranked, 1)])


def collapse_credits(rows):
    """One credit per person and role (CT-13). The same person written twice, once as "cast" and once as a note on the
    part ("as the Mad Russian": no role, a character), is one credit: the note becomes the cast credit's character.
    The same name, role and character under two person ids (a log's and OTRRpedia's record of one man) is one credit.
    A person with two real roles (writer and director) keeps both. Order is kept."""
    out = []
    for pid, name, role, character in rows:
        if any((r[1] or "").casefold() == (name or "").casefold() and r[2] == role and r[3] == character for r in out):
            continue
        if role is None and character:
            mate = next((i for i, r in enumerate(out) if r[0] == pid and r[2] == "cast" and not r[3]), None)
            if mate is not None:
                out[mate] = (pid, out[mate][1], "cast", character)
                continue
        if role == "cast" and not character:
            mate = next((i for i, r in enumerate(out) if r[0] == pid and r[2] is None and r[3]), None)
            if mate is not None:
                out[mate] = (pid, out[mate][1], "cast", out[mate][3])
                continue
        out.append((pid, name, role, character))
    return out


def has_table(con, name):
    return con.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?", (name,)).fetchone() is not None


def write_arcs(d):
    """Derive the story arcs over the episodes this projection serves (arcs.py) and write them."""
    rows = list(d.execute("SELECT id, series_key, air_date, title FROM episodes"))
    found, report = ARCS.derive(rows, dict(d.execute("SELECT key, name FROM series")))
    bad = ARCS.violations(found, {r[0]: (r[1], r[2]) for r in rows})
    if bad:
        raise SystemExit("refusing to publish arcs: " + "; ".join(bad[:5]))
    quiet = {eid for (eid,) in d.execute("SELECT id FROM episodes WHERE no_recommend IS NOT NULL")}
    nxt = ARCS.next_arcs(found, lambda first: first not in quiet)
    for a in found:
        d.execute("INSERT INTO arcs VALUES (?,?,?,?,?,?)",
                  (a["id"], a["series"], a["title"], len(a["parts"]), a["method"], nxt[a["id"]]))
        d.executemany("INSERT INTO arc_parts VALUES (?,?,?)",
                      [(eid, a["id"], i) for i, eid in enumerate(a["parts"], 1)])
    print(json.dumps({"arcs": {k: report[k] for k in report}}), file=sys.stderr)


def served_bags(s, by_series_eps, served, withheld, shown_name):
    """{series key: series_is_a_grab_bag} for a series that reattribute.grab_bag calls a bag on its served files."""
    cols = {r[1] for r in s.execute("PRAGMA main.table_info(series)")}
    if not {"in_spine", "otrr_programs", "is_librivox"} <= cols or not has_table(s, "series_aliases"):
        return {}
    registry = {k for (k,) in s.execute("SELECT key FROM series WHERE in_spine = 1 OR otrr_programs IS NOT NULL")}
    k2c = {k: k for k in registry}
    for ak, sk in s.execute("SELECT alias_key, series_key FROM series_aliases"):
        if sk in registry:
            k2c[ak] = sk
    lv = {k for (k,) in s.execute("SELECT key FROM series WHERE is_librivox = 1")}
    runs = ({k: (a, b) for k, a, b in s.execute("SELECT key, first_broadcast, last_broadcast FROM series")}
            if "first_broadcast" in cols else {})
    how = {eid: (json.loads(i).get("series") if i else "") or "" for eid, i in s.execute("SELECT id, identity FROM main.episodes")}
    first = {}
    for eid, aid, f in s.execute("SELECT episode_id, archive_id, file FROM main.recordings WHERE rank = 0"):
        if eid in served:
            first[eid] = (aid, f)
    feeds, item_files, by = {}, {}, {}
    for sk in sorted(by_series_eps):
        if sk in withheld["series"]:
            continue
        for eid, _a, _n, _t in by_series_eps[sk]:
            if eid not in first:
                continue
            aid, f = first[eid]
            feeds.setdefault(aid, set()).add(sk)
            item_files[aid] = item_files.get(aid, 0) + 1
            stem = os.path.splitext(f.rsplit("/", 1)[-1])[0]
            p = RA.lead_program(stem, k2c, registry) if how.get(eid) != "otrr_log" else None
            by.setdefault(sk, []).append({"how": how.get(eid), "item": aid, "program": p if p != sk else None})
    feeds_n = {k: len(v) for k, v in feeds.items()}
    out = {}
    for sk in sorted(by):
        a, b = runs.get(sk, (None, None))
        broadcast = sk in registry and bool(a and b) and int(b[:4]) - int(a[:4]) <= RA.BAG_RUN_YEARS
        if RA.grab_bag(shown_name.get(sk), by[sk], feeds_n, item_files, broadcast, sk in lv):
            out[sk] = "series_is_a_grab_bag"
    return out


def merge_same_shows(s, by_series_eps, served, withheld, shown_name, own_key, fragments, display=None, composed=None,
                     folded=None, bags=None):
    """Fold series that are one show into the surviving one (display_text.merge_into, then P-10's same_program and
    dissolve) by reading their episodes under the surviving key from here on; the departed key forwards through
    the series aliases. P-10 also folds an episode that is another series' broadcast (display_text.same_broadcasts)
    into that one: its copies are read as the survivor's further copies and its id leaves `served`, so the
    publish forwards it to the episode now holding its default copy (forwarding.py). `folded` receives the
    report: series folds with their rule, and episode folds."""
    has_alias = "alias_names" in {r[1] for r in s.execute("PRAGMA main.table_info(series)")}
    has_idp = "otrr_idp" in {r[1] for r in s.execute("PRAGMA main.table_info(series)")}
    idps = dict(s.execute("SELECT key, otrr_idp FROM series WHERE otrr_idp IS NOT NULL")) if has_idp else {}
    info = {k: (lv, first, last, al) for k, lv, first, last, al in s.execute(
        "SELECT key, is_librivox, first_date, last_date, " + ("alias_names" if has_alias else "NULL") + " FROM series")}
    series = {}
    for k, eps in by_series_eps.items():
        n = sum(1 for e in eps if e[0] in served)
        if n and k not in withheld["series"] and k in info:
            lv, first, last, al = info[k]
            series[k] = {"name": shown_name.get(k) or k, "cleaned": k in fragments, "librivox": bool(lv),
                         "own": k in own_key or k in (bags or ()), "eps": n, "first": first, "last": last,
                         "aliases": json.loads(al) if al else [], "bag": k in (bags or ()),
                         "idps": sorted(idps[k].split(",")) if idps.get(k) else []}
    got = {k: v for k, v in DT.merge_into(series).items() if not series[k]["bag"] and not series.get(v, {}).get("bag")}
    if display is not None:
        got = fold_same_broadcasts(s, by_series_eps, served, series, got, display, composed or {}, shown_name,
                                   folded if folded is not None else {})
    else:
        got, _renamed = name_survivors(s, DT.resolve_chains(got), series)
    # DECISIONS 034: a show still under an upload-shaped name takes the one program name its sources write for it.
    texts = {}
    DT.program_witnesses(s, texts)
    keys = {}
    for old, new in got.items():
        keys.setdefault(new, {new}).add(old)
    titled = {}
    for k in sorted(series):
        if k in got or series[k]["bag"] or series[k]["librivox"]:
            continue
        name = DT.witness_name(sorted(keys.get(k, {k})), shown_name.get(k) or k, texts)
        if name:
            titled[k] = {"from": shown_name.get(k), "to": PL.polish_name(name) or name}
            shown_name[k] = titled[k]["to"]
    if titled and display is not None and composed is not None:
        for k0, eps in by_series_eps.items():
            k = got.get(k0, k0)
            if k not in titled:
                continue
            for eid, air, num, _t in eps:
                if eid in composed and eid in served:
                    new = DT.compose_title(shown_name[k], air, num)
                    if new:
                        composed[eid] = {"title": new[0], "fields": new[1]}
                        display[eid] = PL.small_words(new[0])
    if folded is not None:
        folded["titled"] = titled
    # DECISIONS 035: a series that holds several productions is split, each under its own witness title.
    moved, split = split_productions(s, by_series_eps, served, got, series, shown_name, (folded or {}).get("episodes") or {})
    if folded is not None:
        folded["split"] = split
    if moved and display is not None and composed is not None:
        for k0, eps in by_series_eps.items():
            for eid, air, num, _t in eps:
                if eid in moved and eid in composed and eid in served:
                    new = DT.compose_title(shown_name[moved[eid]], air, num)
                    if new:
                        composed[eid] = {"title": new[0], "fields": new[1]}
                        display[eid] = PL.small_words(new[0])
    if got or moved:
        s.execute("CREATE TEMP TABLE series_merge (old TEXT PRIMARY KEY, new TEXT NOT NULL)")
        s.executemany("INSERT INTO series_merge VALUES (?,?)", sorted(got.items()))
        s.execute("CREATE TEMP TABLE episode_series (id TEXT PRIMARY KEY, series_key TEXT NOT NULL)")
        s.executemany("INSERT INTO episode_series VALUES (?,?)", sorted(moved.items()))
        cols = [r[1] for r in s.execute("PRAGMA main.table_info(episodes)")]
        sel = ", ".join("COALESCE((SELECT x.series_key FROM temp.episode_series x WHERE x.id = e.id), "
                        "(SELECT new FROM temp.series_merge m WHERE m.old = e.series_key), e.series_key) AS series_key"
                        if c == "series_key" else f"e.{c}" for c in cols)
        s.execute(f"CREATE TEMP VIEW episodes AS SELECT {sel} FROM main.episodes e")
    eps_fold = (folded or {}).get("episodes")
    if eps_fold:
        s.execute("CREATE TEMP TABLE episode_fold (old TEXT PRIMARY KEY, new TEXT NOT NULL)")
        s.executemany("INSERT INTO episode_fold VALUES (?,?)", sorted(eps_fold.items()))
        for table, rank in (("recordings", "rank"), ("episode_credits", None)):
            cols = [r[1] for r in s.execute(f"PRAGMA main.table_info({table})")]
            sel = ", ".join("COALESCE(f.new, t.episode_id) AS episode_id" if c == "episode_id" else
                            "t.rank + CASE WHEN f.new IS NULL THEN 0 ELSE 1000 END AS rank" if c == rank else f"t.{c}"
                            for c in cols)
            s.execute(f"CREATE TEMP VIEW {table} AS SELECT {sel} FROM main.{table} t "
                      "LEFT JOIN temp.episode_fold f ON f.old = t.episode_id")
    return got


def split_productions(s, by_series_eps, served, got, series, shown_name, eps_fold):
    """DECISIONS 035 over the research database: display_text.productions for every served series after the folds
    (evidence: production_inputs). The production named as the series is keeps its key; another takes the key of its
    own name (with its first year when that key is taken); the broadcasts the evidence does not place stay together
    under the registry's own name for the program the series was filed under. Returns ({episode id: new series
    key}, report); `shown_name` gains the new keys."""
    if not has_table(s, "episode_credits"):
        return {}, {}
    group = {}
    for old, new in got.items():
        group.setdefault(new, {new}).add(old)
    eps_of = {}
    for k0, eps in by_series_eps.items():
        k = got.get(k0, k0)
        if k not in series or series[k]["bag"] or series[k]["librivox"]:
            continue
        for eid, air, _num, title in eps:
            if eid in served:
                eps_of.setdefault(k, {})[eid] = (air, title)
    eps_of = {k: v for k, v in eps_of.items() if len(v) >= 2 * DT.MIN_RUN}
    inputs = production_inputs(s, eps_of, {k: sorted(group.get(k, {k})) for k in eps_of}, shown_name, eps_fold)
    used = {k for (k,) in s.execute("SELECT key FROM main.series")}
    moved, report = {}, {}
    for k in sorted(inputs):
        eps, cast, wit, runs, nights, umbrella = inputs[k]
        prods, rest = DT.productions(eps, cast, wit, runs, nights)
        if not prods:
            continue
        parent = shown_name.get(k) or k
        named = [PL.polish_name(DT.witness_text(max(sorted(p["names"]), key=lambda n: p["names"][n])))
                 if p["names"] else None for p in prods]
        same = [i for i, n in enumerate(named) if n and DT.name_tokens(n) == DT.name_tokens(parent)]
        keep = max(same, key=lambda i: (len(prods[i]["eps"]), -i)) if same else None
        rest_name = PL.polish_name(DT.COLLECTION_NOTE.sub("", DT.witness_text(umbrella))) if umbrella else None
        units = [(named[i] or rest_name or parent, prods[i]["eps"], prods[i]["first"], prods[i]["last"],
                  sorted(prods[i]["names"].items(), key=lambda kv: (-kv[1], kv[0]))[:3]) for i in range(len(prods))]
        if rest:
            units.append((rest_name or parent, rest, None, None, []))
        if keep is None:
            keep = len(prods) if rest and rest_name is None else max(range(len(prods)), key=lambda i: (len(prods[i]["eps"]), -i))
        shown_name[k] = units[keep][0]
        keys = unit_keys(k, [(u[0], [eps[e][0] for e in u[1]], u[2]) for u in units], keep, used)
        for i, ((name, es, first, last, wits), key) in enumerate(zip(units, keys)):
            if key != k:
                shown_name[key] = name
                for eid in es:
                    moved[eid] = key
            report.setdefault(k, []).append({"key": key, "name": name,
                                             "episodes": len(es), "first": first, "last": last,
                                             "witnesses": [f"{n} ({c})" for n, c in wits],
                                             "unplaced": first is None and i == len(prods)})
    return moved, report


def unit_keys(k, units, keep, used):
    """The series key of each production a split finds in series `k` (DECISIONS 035, 053). `units`: [(name, its air
    dates, first date)]; the unit at `keep` keeps `k`; `used`: the keys already taken (grows). Productions under one
    name are one show and share one key (Lights Out's 1936-43 and 1945-47 runs, Chandu's two serials); a production
    under another name takes the key of its name, with its first year when that key is taken."""
    by_name = {tuple(DT.name_tokens(units[keep][0])): k}
    out = []
    for i, (name, dates, first) in enumerate(units):
        t = tuple(DT.name_tokens(name))
        if i == keep or t in by_name:
            out.append(by_name.get(t, k))
            continue
        key = RA.P.norm_series(name)
        if key in used:
            dated = sorted(d for d in dates if d and DT.FULL_DATE.match(d))
            key = f"{key}{(first or (dated[0] if dated else ''))[:4] or 'undated'}"
        n = 2
        while key in used:
            key, n = f"{key.rstrip('0123456789')}{n}", n + 1
        used.add(key)
        by_name[t] = key
        out.append(key)
    return out


def production_inputs(s, eps_of, members_of, shown_name, eps_fold=None):
    """DECISIONS 035: the evidence display_text.productions reads, for each series `k` in `eps_of` ({k: {episode id:
    (air date, title)}}), whose research keys are `members_of[k]`. Returns {k: (eps, cast, witnesses, runs, nights,
    umbrella)}: each broadcast's network (episodes.network); cast credits (episode_credits) and the performers
    RadioGOLDINdex's record of the broadcast names; the program names that record writes (linked to the episode, a
    credit taken from it, or an unlinked record of the same night whose name carries every word the series' names
    share); the registry's broadcast runs (program_runs); the nights RadioGOLDINdex gives an undated title; and the
    registry's own name for the program the series was filed under (OTRR, the shortest name it maps by). The
    projection's split and the guard over the real build both read this."""
    owner = {eid: k for k in eps_of for eid in eps_of[k]}
    into = {old: new for old, new in (eps_fold or {}).items() if new in owner}
    net = ({eid: n for eid, n in s.execute("SELECT id, network FROM main.episodes WHERE network IS NOT NULL") if eid in owner}
           if "network" in {r[1] for r in s.execute("PRAGMA main.table_info(episodes)")} else {})
    person = lambda n: re.sub(r"[^a-z]", "", (n or "").casefold())
    cast = {}
    for eid, name in s.execute("SELECT episode_id, name FROM main.episode_credits WHERE role = 'cast'"):
        eid = into.get(eid, eid)
        if eid in owner and person(name):
            cast.setdefault(eid, set()).add(person(name))
    gold = {}
    if has_table(s, "goldin_records") and {"catalognum", "program", "air_date", "artists", "title", "episode_id"} <= {
            r[1] for r in s.execute("PRAGMA main.table_info(goldin_records)")}:
        gold = {c: (p, a, DT.goldin_cast(art), t) for c, p, a, art, t in s.execute(
            "SELECT catalognum, program, air_date, artists, title FROM goldin_records WHERE program IS NOT NULL")}
    wit = {}

    def witness(eid, c):
        prog, _air, names, _t = gold[c]
        wit.setdefault(eid, set()).add(prog)
        cast.setdefault(eid, set()).update(person(n) for n in names if person(n))
    for c, eid in (s.execute("SELECT catalognum, episode_id FROM goldin_records WHERE episode_id IS NOT NULL")
                   if gold else ()):
        eid = into.get(eid, eid)
        if eid in owner and c in gold:
            witness(eid, c)
    credit_cols = {r[1] for r in s.execute("PRAGMA main.table_info(episode_credits)")}
    for eid, ref in (s.execute("SELECT episode_id, source_ref FROM main.episode_credits WHERE source = 'goldin'")
                     if gold and {"source", "source_ref"} <= credit_cols else ()):
        eid = into.get(eid, eid)
        if eid in owner and str(ref or "").isdigit() and int(ref) in gold:
            witness(eid, int(ref))
    otrr = {}
    if has_table(s, "series_map") and "method" in {r[1] for r in s.execute("PRAGMA main.table_info(series_map)")}:
        for k, prog, method in s.execute("SELECT series_key, program, method FROM series_map WHERE source = 'otrr'"):
            otrr.setdefault(k, []).append((method != "name", len(prog or ""), prog or ""))
    by_night, by_title = {}, {}
    for c, (prog, air, _names, title) in gold.items():
        if air and len(air) == 10:
            by_night.setdefault(air, []).append(c)
            if DT._undated_key(title):
                by_title.setdefault(DT._undated_key(title), []).append(c)
    runs = {}
    if has_table(s, "program_runs") and "start" in {r[1] for r in s.execute("PRAGMA main.table_info(program_runs)")}:
        for k, b, e in s.execute('SELECT series_key, start, "end" FROM program_runs'):
            runs.setdefault(k, []).append((b, e))
    small = DT.GENERIC_WORDS | DT.SMALL_INITIAL
    out = {}
    for k in sorted(eps_of):
        members = members_of.get(k) or [k]
        names = [shown_name.get(m) or m for m in members if m in shown_name] + [x[2] for m in members for x in otrr.get(m, ())]
        common = set.intersection(*[set(DT.name_tokens(n)) - small for n in names]) if names else set()
        eps = {eid: (air, net.get(eid), title) for eid, (air, title) in eps_of[k].items()}
        nights = {}
        if common:   # RadioGOLDINdex's records of a program named with every word the names share: same night, same title
            for eid, (air, _n, title) in eps.items():
                for c in by_night.get(air or "", ()):
                    if common <= set(DT.name_tokens(gold[c][0])):
                        witness(eid, c)
                t = None if air and DT.FULL_DATE.match(air) else DT._undated_key(title)
                for c in by_title.get(t, ()) if t else ():
                    if common <= set(DT.name_tokens(gold[c][0])):
                        nights.setdefault(t, set()).add(gold[c][1])
        umbrella = sorted(x for m in members for x in otrr.get(m, ()))
        out[k] = (eps, cast, wit, [r for m in members for r in runs.get(m, ())], nights,
                  umbrella[0][2] if umbrella else None)
    return out


def name_survivors(s, cur, series):
    """DECISIONS 034 over the research database: display_text.name_survivors with the program sources' names
    (series_map, goldin_records, series_wikidata) and the registry's sponsors."""
    sponsors = {}
    if has_table(s, "sponsors"):
        for k, sp in s.execute("SELECT series_key, sponsor FROM sponsors WHERE sponsor IS NOT NULL"):
            sponsors.setdefault(k, set()).add(sp)
    return DT.name_survivors(cur, series, DT.program_witnesses(s), sponsors)


def fold_same_broadcasts(s, by_series_eps, served, series, got, display, composed, shown_name, report):
    """P-10 (display_text.py): series that are one program (same_program, then dissolve by shared broadcasts) join
    it, and an episode that is a broadcast another series serves folds into that episode. Returns the series folds
    (merge_into's and these); `served` loses the folded ids; `report` gets {"series": {old: [new, rule]},
    "episodes": {old: new}}. A composed title moved to another series is composed again under its name."""
    eps_of = {}
    for k, eps in by_series_eps.items():
        for eid, air, num, _t in eps:
            if eid in served and k in series:
                eps_of[eid] = (k, air, num)
    copies, items_of = {}, {}
    item_title = (dict(s.execute("SELECT id, title FROM items"))
                  if has_table(s, "items") and "title" in {r[1] for r in s.execute("PRAGMA table_info(items)")} else {})
    for eid, rank, aid in s.execute("SELECT episode_id, rank, archive_id FROM main.recordings ORDER BY episode_id, rank"):
        if eid in eps_of:
            copies.setdefault(eid, set()).add(aid)
            if eid not in items_of:
                items_of[eid] = aid
    def info(cur):
        feeds = {}
        for eid, (k0, _a, _n) in eps_of.items():
            for aid in copies.get(eid, ()):
                feeds.setdefault(aid, set()).add(cur.get(k0, k0))
        out = {}
        for eid, (k0, air, _n) in eps_of.items():
            k = cur.get(k0, k0)
            v = out.setdefault(k, dict(series[k], eps=0, dates=[], items={}, titles=[]))
            v["eps"] += 1
            if air and len(air) == 10:
                v["dates"].append(air)
            t = item_title.get(items_of.get(eid))
            if t:
                v["items"][t] = v["items"].get(t, 0) + 1
                v.setdefault("feeds", {}).setdefault(t, set()).update(feeds.get(items_of.get(eid), ()))
            if display.get(eid) and eid not in composed:
                v["titles"].append(display[eid])
        for k, v in out.items():
            ds = sorted(v["dates"])
            lo = [x for x in (v.get("first"), ds[0] if ds else None) if x]
            hi = [x for x in (v.get("last"), ds[-1] if ds else None) if x]
            v["dates"], v["run"] = ds, (min(lo) if lo else None, max(hi) if hi else None)
        return out
    clean = {eid for (eid,) in s.execute("SELECT id FROM main.episodes WHERE state = 'keep_clean'")}
    def broadcast_rows(cur):
        return {eid: (cur.get(k0, k0), air, display.get(eid) or "", eid in composed, copies.get(eid, set()), eid in clean)
                for eid, (k0, air, _n) in eps_of.items()}
    rules = {}
    cur = DT.resolve_chains(got)
    for _ in range(2):
        _f, shared = DT.same_broadcasts(broadcast_rows(cur), info(cur))
        prog = DT.same_program(info(cur), shared)
        prog = {k: v for k, v in prog.items() if k not in cur and not series[k].get("bag") and not series.get(v[0], {}).get("bag")}
        if not prog:
            break
        rules.update({k: list(v) for k, v in prog.items()})
        cur = DT.resolve_chains({**cur, **{k: r for k, (r, _rule) in prog.items()}})
    one_show = set()
    for _ in range(2):   # P-12 (DECISIONS 033): one star's show under a sponsor- or title-era name
        same = {k: v for k, v in DT.same_show(info(cur)).items() if k not in cur and not series[k].get("bag")
                and not series.get(v[0], {}).get("bag")}
        if not same:
            break
        rules.update({k: list(v) for k, v in same.items()})
        one_show |= set(same)
        cur = DT.resolve_chains({**cur, **{k: r for k, (r, _rule) in same.items()}})
    for _ in range(2):
        _f, shared = DT.same_broadcasts(broadcast_rows(cur), info(cur))
        gone = {k: r for k, r in DT.dissolve(info(cur), shared).items()
                if k not in cur and not series[k].get("bag") and not series.get(r, {}).get("bag")}
        if not gone:
            break
        rules.update({k: [r, "shared"] for k, r in gone.items()})
        cur = DT.resolve_chains({**cur, **gone})
    # DECISIONS 053: an upload-named single whose night and title a program source's record names is that program's.
    as_copies, _shared = DT.same_broadcasts(broadcast_rows(cur), info(cur))   # another series' broadcast folds as a copy
    witnessed = DT.witnessed_singles(*single_witness_inputs(s, eps_of, series, cur, display, shown_name, set(as_copies)),
                                     shown_name)
    witnessed = {k: v for k, v in witnessed.items() if k not in cur and not series.get(v[0], {}).get("bag")}
    if witnessed:
        rules.update({k: [p, "witness"] for k, (p, _src) in witnessed.items()})
        report["witnessed"] = {k: [p, src] for k, (p, src) in sorted(witnessed.items())}
        cur = DT.resolve_chains({**cur, **{k: p for k, (p, _src) in witnessed.items()}})
    folds, _shared = DT.same_broadcasts(broadcast_rows(cur), info(cur))
    moved = {eid for eid, (k0, _a, _n) in eps_of.items() if cur.get(k0, k0) != k0}
    rows = {eid: (cur.get(k0, k0), air, display.get(eid) or "", eid in composed, k0, eid in clean)
            for eid, (k0, air, _n) in eps_of.items() if eid not in folds}
    folds.update(DT.same_day_in_series(rows, moved, one_show))
    folds.update({e: k for e, k in DT.same_numbered_broadcasts(
        {eid: (cur.get(k0, k0), air, num, eid in clean) for eid, (k0, air, num) in eps_of.items()
         if eid not in folds}).items() if e not in folds})
    folds = DT.resolve_chains(folds)
    served.difference_update(folds)
    # DECISIONS 034: the folds are decided; the group keeps the program's own title, and the key follows the name.
    cur, renamed = name_survivors(s, cur, series)
    rules.update({old: rules[new] for old, (new, _why) in renamed.items() if new in rules})
    report["named"] = {old: [new, why] for old, (new, why) in sorted(renamed.items())}
    moved = {eid for eid, (k0, _a, _n) in eps_of.items() if cur.get(k0, k0) != k0}
    for eid in sorted(moved - set(folds)):
        if eid in composed:
            k0, air, num = eps_of[eid]
            new = DT.compose_title(shown_name.get(cur[k0]) or cur[k0], air, num)
            if new:
                composed[eid] = {"title": new[0], "fields": new[1]}
                display[eid] = PL.small_words(new[0])
    report["series"] = {k: [cur[k], rules[k][1] if k in rules else "merge_into"] for k in sorted(cur)}
    report["episodes"] = folds
    return cur


def single_witness_inputs(s, eps_of, series, cur, display, shown_name, as_copies=()):
    """DECISIONS 053: the (singles, witnesses) display_text.witnessed_singles reads. Singles: each upload-named,
    non-LibriVox series (after the folds so far) serving one broadcast with a full air date, with its own texts (the
    display title, the research title, the series name). Witnesses: each night's records that name a program, from
    RadioGOLDINdex (goldin_records) and the logs (episode_witnesses), each under the served key its series folded into.
    A single whose broadcast another series serves (`as_copies`, same_broadcasts) is left to fold there as a copy."""
    count = {}
    for eid, (k0, air, _n) in eps_of.items():
        count.setdefault(cur.get(k0, k0), []).append((eid, air))
    raw = dict(s.execute("SELECT id, title FROM main.episodes"))
    singles = {}
    for k, eps in count.items():
        v = series.get(k) or {}
        if len(eps) != 1 or k in cur or not v.get("own") or v.get("bag") or v.get("librivox"):
            continue
        eid, air = eps[0]
        if air and DT.FULL_DATE.match(air) and eid not in as_copies:
            singles[k] = (air, [display.get(eid), raw.get(eid), shown_name.get(k)])
    nights = {a for a, _t in singles.values()}
    witnesses = {}
    def add(k, air, title, src):
        k = cur.get(k, k)
        if air in nights and k in series and k in count:
            witnesses.setdefault(air, []).append((k, title, src))
    if has_table(s, "goldin_records"):
        for k, air, title, c in s.execute("SELECT series_key, air_date, title, catalognum FROM goldin_records "
                                          "WHERE series_key IS NOT NULL AND title IS NOT NULL"):
            add(k, air, title, f"goldin:{c}")
    if has_table(s, "episode_witnesses"):
        for k, air, title, src in s.execute("SELECT series_key, air_date, title, source FROM episode_witnesses "
                                            "WHERE series_key IS NOT NULL AND title IS NOT NULL"):
            add(k, air, title, src)
    return singles, witnesses


def write_forwarding(d, previous, forwarding_from):
    """Write episode_aliases, episode_tombstones, and their series-key twins (forwarding.py),
    refusing a projection whose forwarding breaks a rule. Returns the manifest's `forwarding`:
    the base it was computed against (the previous projection's .zz sha256, null on a first
    publish), the episode report, and the series report under `series`."""
    served = {r[0] for r in d.execute("SELECT id FROM episodes")}
    served_series = {r[0] for r in d.execute("SELECT key FROM series")}
    if forwarding_from is not None:
        aliases, tombstones = FW.inherit(forwarding_from, served)
        s_aliases, s_tombstones = FW.inherit(forwarding_from["series"], served_series)
        report, s_report = {"inherited": True}, {"inherited": True}
        base = forwarding_from.get("base")
    else:
        copies = {}
        for eid, aid, url in d.execute("SELECT episode_id, archive_id, url FROM recordings ORDER BY episode_id, rank"):
            copies.setdefault(eid, []).append(FW.copy_key(aid, url))
        aliases, tombstones, report = FW.forward(previous, served, copies)
        s_aliases, s_tombstones, s_report = FW.forward_series(previous and previous["series"], served_series,
                                                              FW.series_copies(d))
        base = (previous or {}).get("base")
    bad = FW.violations(aliases, tombstones, served)
    bad += [f"series {v}" for v in FW.violations(s_aliases, s_tombstones, served_series)]
    if bad:
        raise SystemExit("refusing to publish forwarding ids: " + "; ".join(bad[:5]))
    FW.write(d, aliases, tombstones, s_aliases, s_tombstones)
    print(json.dumps({"forwarding": report, "seriesForwarding": s_report}), file=sys.stderr)
    return {"base": base, **report, "series": s_report}


def same_person(s):
    """person id -> the id that stands for the person, where two ids are one Wikidata person.
    OTRRpedia files "Bud Collyer" and "Clayton 'Bud' Collyer" apart; each matched Q2927489 on a
    death or birth date. Only a match on a date counts (a name-and-occupation match is not enough:
    "Walter Brennan Jr." shares his father's); the id with a birth date, then the most credits, stands."""
    tables = {r[0] for r in s.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    if not {"people_wikidata", "people"} <= tables:
        return {}
    born = dict(s.execute("SELECT id, birth FROM people"))
    groups = {}
    count = "credited_episodes" if any(r[1] == "credited_episodes" for r in s.execute("PRAGMA table_info(people_wikidata)")) else "0"
    for pid, qid, basis, n in s.execute(f"SELECT person_id, qid, basis, {count} FROM people_wikidata "
                                        "WHERE qid IS NOT NULL AND qid != ''"):
        if re.match(r"name\+(birth|death)_", basis or ""):
            groups.setdefault(qid, []).append((pid, n or 0))
    out = {}
    for members in groups.values():
        if len(members) > 1:
            keep = sorted(members, key=lambda m: (not born.get(m[0]), -m[1], m[0]))[0][0]
            out.update({pid: keep for pid, _ in members if pid != keep})
    return out


def star_evidence(s, same=None):
    """({series key: {person id}} the program's record marks as its star, {person id: Wikipedias
    covering them}) from enrich_series_art.py; empty for a source without its tables."""
    tables = {r[0] for r in s.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    same = same or {}
    marks, sitelinks = {}, {}
    if "series_marks" in tables:
        for sk, pid in s.execute("SELECT series_key, person_id FROM series_marks"):
            marks.setdefault(sk, set()).add(same.get(pid, pid))
    if {"wikipedia_sitelinks", "people_wikidata"} <= tables:
        for pid, n in s.execute("SELECT w.person_id, l.n FROM people_wikidata w JOIN wikipedia_sitelinks l "
                                "ON l.qid = w.qid"):
            pid = same.get(pid, pid)
            sitelinks[pid] = max(n, sitelinks.get(pid, 0))
    return marks, sitelinks


def served_show_rows(s, series_keys, live=None, radio_only=False):
    """{series key: [(file, source, cls, template, author, width, height, face, tie)]}: every show image
    art_policy serves for each series (show_served and names_the_show, and for a Commons name hit
    name_hit_served again), checked again here from the source rows, none whose file a liveness check found
    gone (H9). The picture is chosen from these; the hero and gallery from the same with `radio_only` (a file that
    says radio, names a marked person without being a screen capture, or sits in a radio publicity category). A source without series_art (a
    fixture, an older build) serves none."""
    tables = {r[0] for r in s.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    if "series_art" not in tables:
        return {}
    rows = {}
    run = AP.run_dates(s)
    deaths = {}
    if {"series_marks", "people_wikidata"} <= tables and "death" in {
            r[1] for r in s.execute("PRAGMA table_info(people_wikidata)")}:
        deaths = AP.earliest_death(s.execute(
            "SELECT m.series_key, w.death FROM series_marks m JOIN people_wikidata w ON w.person_id = m.person_id"))
    own = "own_work" if "own_work" in {r[1] for r in s.execute("PRAGMA table_info(series_art)")} else "0"
    names = dict(s.execute("SELECT key, name FROM series"))
    nets = {k: json.loads(n) if n else [] for k, n in s.execute("SELECT key, networks FROM series")} \
        if "networks" in {r[1] for r in s.execute("PRAGMA table_info(series)")} else {}
    p373 = dict(s.execute("SELECT series_key, commons_category FROM series_wikidata")) \
        if "series_wikidata" in tables else {}
    people = AP.show_people(s)
    for sk, file, src, identity, cls, template, author, w, h, face, cats, when, own_work in s.execute(
            f"SELECT series_key, file, source, identity, license_class, template, author, width, height, face, "
            f"categories, date_field, {own} FROM series_art"):
        cats = json.loads(cats or "[]")
        if sk in series_keys and AP.alive(live, file) and AP.show_served(identity, src, cls, author, w, h, file, cats,
                                                when, *reversed(run.get(sk, (None, None))), own_work,
                                                deaths.get(sk)) and \
                AP.names_the_show(file, cats, names.get(sk), people.get(sk, ()), p373.get(sk), nets.get(sk)) and \
                (src != AP.NAME_SOURCE or AP.name_hit_served(file, cats, when, names.get(sk), *run.get(sk, (None, None)))) and \
                (not radio_only or AP.gallery_is_radio(file, cats, template, author, people.get(sk, ()), nets.get(sk))):
            rows.setdefault(sk, []).append((file, src, cls, template, author, w, h, AP.face_text(AP.face_list(face)),
                                            identity))
    return rows


def served_magazine_rows(s, series_keys, live=None):
    """{series key: [(url, width, height, evidence url, tie)]}: the magazine pages enrich_magazine_pages.py found for a
    program, judged again here from their rows (the issue-year status, the tie, the run). A source without the table
    (a fixture, an older build) serves none."""
    tables = {r[0] for r in s.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    if not AP.SERVE_MAGAZINE_PAGES or not {"magazine_pages", "magazine_rights"} <= tables:
        return {}
    status = {(t, y): st for t, y, st in s.execute("SELECT title, year, status FROM magazine_rights")}
    run = AP.run_dates(s)
    out = {}
    for sk, item, leaf, magazine, year, tie, words, evidence, url in s.execute(
            "SELECT series_key, item_id, leaf, magazine, year, tie, words, evidence_url, image_url FROM magazine_pages "
            "ORDER BY series_key, (tie != 'name'), words, year, item_id, leaf"):
        first, last = run.get(sk, (None, None))
        if sk not in series_keys or status.get((magazine, year)) not in AP.MAGAZINE_STATUS or tie not in (
                "name", "marked person") or not AP.alive(live, url):
            continue
        if first and last and not (AP.year_of(first) - AP.YEAR_SLACK <= year <= AP.year_of(last) + AP.YEAR_SLACK):
            continue
        out.setdefault(sk, []).append((url, None, None, evidence, "issue+" + tie.replace(" ", "-")))
    return out


def served_show_images(s, series_keys, live=None):
    """{series key: the one show image}: pick_show over served_show_rows."""
    names = dict(s.execute("SELECT key, name FROM series"))
    return {sk: AP.pick_show(r, names.get(sk)) for sk, r in served_show_rows(s, series_keys, live).items()}


def served_portraits(s, people, same=None, live=None):
    """The portraits art_policy serves for the people this projection carries:
    {"rows": [(file, cls, template, author, width, height, face)], "by_person": {pid: art id}}.
    A source without the people tables (a fixture, an older build) serves none."""
    tables = {r[0] for r in s.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    out = {"rows": [], "by_person": {}}
    if not {"people_art", "people_wikidata"} <= tables:
        return out
    dims = {}
    if "art" in tables:
        for f, w, h in s.execute("SELECT file, width, height FROM art WHERE width IS NOT NULL"):
            dims[f[5:] if f.startswith("File:") else f] = (w, h)
    # The portrait's own size (harvest_people_wikidata.py --phase dims) wins: a client lays a
    # face out by its shape before the image arrives.
    cols = {r[1] for r in s.execute("PRAGMA table_info(people_art)")}
    if "width" in cols:
        for f, w, h in s.execute("SELECT file, width, height FROM people_art WHERE width > 0 AND height > 0"):
            dims[f] = (w, h)
    # The face box (harvest_people_wikidata.py --phase faces) is the anchor of a small crop;
    # face_text drops one that does not lie inside the image.
    focus = ({f: AP.face_text(AP.face_list(t)) for f, t in
              s.execute("SELECT file, face FROM people_art WHERE face IS NOT NULL")} if "face" in cols else {})
    by_person = {}
    own = "a.own_work" if "own_work" in cols else "0"   # a source from before the column: none known
    dated = "a.date_field" if "date_field" in cols else "NULL"
    wcols = {r[1] for r in s.execute("PRAGMA table_info(people_wikidata)")}
    died = "w.death" if "death" in wcols else "NULL"
    faces = "a.faces" if "faces" in cols else "NULL"
    occs = "w.occupations" if "occupations" in wcols else "NULL"
    stand_ins = {}
    undated = undated_people(s, same)   # 040: the undated matches no other person of the name competes with
    for pid, file, cls, usable, via, author, template, basis, own_work, when, died, n, occ in s.execute(
            f"SELECT a.person_id, a.file, a.license_class, a.usable, a.found_via, a.author, a.template, w.basis, "
            f"{own}, {dated}, {died}, {faces}, {occs} FROM people_art a "
            f"JOIN people_wikidata w ON w.person_id = a.person_id"):
        orig = pid
        pid = (same or {}).get(pid, pid)
        if pid not in people or not AP.alive(live, file):   # H9: a file found gone falls back to the next
            continue
        px = AP.fill_px(*dims.get(file, (None, None)), AP.face_list(focus.get(file)))
        ok = basis == AP.UNDATED_BASIS and AP.undated_served(basis, json.loads(occ or "[]"), orig in undated["competing"])
        if AP.served(basis, cls, usable, via, author, own_work, when, died, ok, n, file):
            by_person.setdefault(pid, []).append((file, cls, template, author, True, px, n))
        elif AP.alternate(basis, cls, usable, via, author, own_work, when, died, n, ok, file):
            stand_ins.setdefault(pid, []).append((file, cls, template, author, False, px, n))
    ids = {}
    for pid in sorted(by_person):
        file, cls, template, author = AP.pick(by_person[pid] + stand_ins.get(pid, []))[:4]
        if file not in ids:
            out["rows"].append((file, cls, template, author) + dims.get(file, (None, None)) + (focus.get(file),))
            ids[file] = len(out["rows"])
        out["by_person"][pid] = ids[file]
    for pid, row in sorted(served_archive_portraits(s, people, same, live, set(out["by_person"])).items()):
        out["rows"].append(row)
        out["by_person"][pid] = len(out["rows"])
    return out


def undated_people(s, same=None):
    """{"competing": person ids whose name (or an alias of it) another person of ours also carries}. The undated
    portrait rule (art_policy.undated_served) serves a person only when nobody else of the name is in our credits;
    a person merged into another by `same_person` is the same person, not a competitor."""
    same = same or {}
    who = {}
    owners = {}
    has_names = "names" in {r[1] for r in s.execute("PRAGMA table_info(people)")}   # a fixture may not carry aliases
    for pid, name, names in s.execute(f"SELECT id, name, {'names' if has_names else 'NULL'} FROM people"):
        try:
            aliases = json.loads(names or "[]")
        except ValueError:
            aliases = []
        keys = {AP.norm_name(x) for x in [name] + list(aliases) if x} - {""}
        who[pid] = keys
        for k in keys:
            owners.setdefault(k, set()).add(same.get(pid, pid))
    return {"competing": {pid for pid, keys in who.items() if any(len(owners[k]) > 1 for k in keys)}}


def served_archive_portraits(s, people, same, live, have):
    """H5 (R3b section 5.1; art_policy.archive_portrait_served): {person id: portraits row} for people with no Commons
    portrait whose own birth and death place a Library of Congress or Smithsonian record's title: that record is
    their portrait. The row carries the evidence (the record page), where it was found and how it is tied. A source
    without the archive tables (a fixture, an older build) serves none."""
    tables = {r[0] for r in s.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    if not {"archive_photos", "archive_photo_links", "people"} <= tables:
        return {}
    wd = {}
    if "people_wikidata" in tables:
        wd = {pid: (basis, birth, death) for pid, basis, birth, death in s.execute(
            "SELECT person_id, basis, birth, death FROM people_wikidata")}
    ours = {pid: (name, json.loads(names or "[]"), birth, death) for pid, name, names, birth, death in s.execute(
        "SELECT id, name, names, birth, death FROM people")}
    cands = {}
    kcol = "a.object_type" if "object_type" in {r[1] for r in s.execute("PRAGMA table_info(archive_photos)")} else "NULL"
    for (src, rid, title, year, w, h, cls, usable, evidence, image, pid, link_basis, kind) in s.execute(
            "SELECT a.source, a.record_id, a.title, a.year, a.width, a.height, a.rights_class, a.usable, a.evidence_url, "
            f"a.image_url, l.target_id, l.basis, {kcol} FROM archive_photos a JOIN archive_photo_links l "
            "ON l.source = a.source AND l.record_id = a.record_id WHERE l.target_kind = 'person' "
            "AND l.strength IN ('title', 'heading') AND a.usable = 1 ORDER BY a.source, a.record_id, l.target_id"):
        pid = (same or {}).get(pid, pid)
        if pid not in people or pid in have or pid not in ours:
            continue
        kind = kind or ("Photograph" if src == "loc" else None)   # an older table: LoC's search keeps photographs only
        name, aliases, birth, death = ours[pid]
        basis, wbirth, wdeath = wd.get(pid, (None, None, None))
        birth, death = birth or wbirth, death or wdeath
        url = AP.archive_image_url(src, image)
        if not url or not evidence or (w and h and min(w, h) < AP.SHOW_MIN_SIDE) or not AP.alive(live, url):
            continue
        if any(AP.archive_portrait_served(src, cls, usable, title, n, year, birth, death, basis, link_basis, kind)
               for n in [name] + aliases if n):
            tie = "record title is the person; " + ("sitter lifespan agrees" if str(link_basis).startswith("portrait:")
                                                    else "photograph year inside their life")
            cands.setdefault(pid, []).append(
                (url, AP.ARCHIVE_CLASS[cls], None, None, w, h, None, evidence, AP.ARCHIVE_VIA[src], tie))
    return {pid: min(rows, key=lambda r: (-min(r[4] or 0, r[5] or 0), r[0])) for pid, rows in cands.items()}


def deflate(src, dst):
    c = zlib.compressobj(9, zlib.DEFLATED, -15)
    with open(src, "rb") as f, open(dst, "wb") as o:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            o.write(c.compress(chunk))
        o.write(c.flush())


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--db", default=os.path.join(ia.OUT, "radio-catalog.sqlite"))
    ap.add_argument("--out", default=os.path.join(ia.OUT, "publish"))
    ap.add_argument("--clean-only", action="store_true")
    ap.add_argument("--loudness", help="measure_loudness.py cache (.json or .json.gz); absent = columns NULL")
    ap.add_argument("--transcripts", help="fetch_transcripts.py cache (.json.gz); absent = none searchable or shown")
    ap.add_argument("--art-grade", help="measure_art_grade.py cache (.json); default .cache/art_grade.json when present")
    ap.add_argument("--previous", help="the live projection (.sqlite or .zz) whose ids this one forwards; absent = "
                                       "a first publish, nothing to forward")
    ap.add_argument("--forwarding-from", help="a projection built from the same database whose forwarding this one "
                                              "takes (the clean-only build takes the served one's)")
    a = ap.parse_args()
    for flag in ("previous", "forwarding_from"):
        if getattr(a, flag) and not os.path.exists(getattr(a, flag)):
            raise SystemExit(f"--{flag.replace('_', '-')} {getattr(a, flag)} does not exist")
    previous = forwarding_from = None
    if a.previous:
        previous = FW.open_projection(a.previous)
        previous["base"] = sha256(a.previous) if a.previous.endswith(".zz") else None
    if a.forwarding_from:
        forwarding_from = FW.open_projection(a.forwarding_from)
        with open(os.path.join(os.path.dirname(a.forwarding_from), "manifest.json")) as f:
            forwarding_from["base"] = (json.load(f).get("forwarding") or {}).get("base")
    os.makedirs(a.out, exist_ok=True)
    db = os.path.join(a.out, "ear-drama.sqlite")
    if a.loudness and not os.path.exists(a.loudness):
        raise SystemExit(f"--loudness {a.loudness} does not exist (omit the flag to build without loudness)")
    if a.transcripts and not os.path.exists(a.transcripts):
        raise SystemExit(f"--transcripts {a.transcripts} does not exist (omit the flag to build without transcripts)")
    grades = a.art_grade or os.path.join(ia.CACHE, "art_grade.json")
    if a.art_grade and not os.path.exists(a.art_grade):
        raise SystemExit(f"--art-grade {a.art_grade} does not exist (omit the flag to build without grades)")
    live_path = os.path.join(ia.CACHE, "art_v2", "liveness.json.gz")
    meta = build(a.db, db, a.clean_only, load_loudness(a.loudness) if a.loudness else None,
                 T.load(a.transcripts) if a.transcripts else None, previous=previous,
                 forwarding_from=forwarding_from, art_grades=ia.read_json(grades) if os.path.exists(grades) else None,
                 liveness=ia.read_json(live_path) if os.path.exists(live_path) else None)
    floor = 1_000 if a.clean_only else MIN_EPISODES
    if meta["counts"]["episodes"] < floor:
        raise SystemExit(f"refusing to publish: {meta['counts']['episodes']} episodes is below the floor of {floor}")
    deflate(db, db + ".zz")
    meta["bytes"] = {"sqlite": os.path.getsize(db), "zz": os.path.getsize(db + ".zz")}
    meta["sha256"] = {"zz": sha256(db + ".zz")}
    ia.write_json(os.path.join(a.out, "manifest.json"), meta)
    print(json.dumps(meta, indent=1))


if __name__ == "__main__":
    main()
