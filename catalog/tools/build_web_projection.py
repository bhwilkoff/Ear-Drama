"""The web projection: the static JSON the browser reads (docs/CATALOG-CONTRACT.md §4).

    python3 tools/build_web_projection.py                       # out/publish/ear-drama.sqlite -> out/web/, clean only
    python3 tools/build_web_projection.py --include-unclaimed   # the gate open (only once the DMCA agent is registered)
    python3 tools/build_web_projection.py --src PATH --out DIR

Cut from the served projection (build_projection.py), never built separately.
The public-web gate is this one flag: without --include-unclaimed only
`rights = clean` rows are written, whatever the source holds, so a build that
forgets the flag stays on the safe side.

Layout (every row positional; fields are only ever appended):
    manifest.json                 counts, field names, shard math, the rights lines, measured bytes
    index/series.json             the gatekeeper: every served series
    index/listen.json             Listen shelves, by rule from data (recommendAnd applied)
    index/days/MM-DD.json         This Day in Radio (recommendAnd applied)
    index/aliases.json            old episode id -> new id (contract §3.5), only to an id this projection serves
    index/tombstones.json         episode ids that left with no successor, sorted (§3.5)
    index/series-aliases.json     old series key -> new key (§3.5), only to a series this projection serves
    index/series-tombstones.json  series keys that left with no successor, sorted (§3.5)
    series/{key}.json             one series page: seasons, episodes oldest first (R1)
    episodes/{shard}.json         Detail, shard = FNV-1a(id) & SHARD_MASK, as 3 hex digits
    search/terms/{p}.json         word -> delta-coded doc numbers, by the word's first two characters
    search/docs/{k}.json          the doc table, DOC_CHUNK rows per file
    people/{shard}.json           withPerson: a person's facts and every served credit, oldest first,
                                  shard = FNV-1a(person id) & SHARD_MASK, as 3 hex digits
    search/people/{p}.json        people, by the first two characters of each word of their name
    search/said/{p}.json          a transcript word -> delta-coded doc numbers, as search/terms, only
                                  transcripts past the gate (DECISIONS 058), words of SAID_MIN_WORD or more
    search/dates/{yyyy}.json      that year's dated docs (the doc row, its number,
                                  network, and hour), oldest first

Search is word-prefix, never substring (contract §3.4), tokenized as FTS5's
unicode61 does: lowercase, diacritics folded, split on anything that is not a
letter or a digit. Doc numbers run in series order (most episodes first), then
oldest first, so a result page touches few doc chunks.
"""
import argparse
import datetime
import gzip
import json
import os
import re
import shutil
import sqlite3
import sys
import unicodedata

sys.path.insert(0, os.path.dirname(__file__))
import ia_lib as ia
from genres import NAMES as GENRE_NAMES
from sort_name import sort_name
import build_projection as P
import fetch_transcripts as T
import shelves as SH
import arcs as ARCS
import networks as NW

SCHEMA_VERSION = 1
SHARD_MASK = 0xFFF
DOC_CHUNK = 500
# A transcript word shorter than this is not filed: "of" and "a" would match nearly every transcript.
SAID_MIN_WORD = 3
SHELF_SERIES = 12
# star: the name of the series' face (contract §3.3, art_policy.series_star); art: that face's portrait.
# scripts: how many of the series' served episodes carry a castable script (episode_scripts.py).
# picture: the series' leading picture (contract §3.3a: the show's own image, else its star's portrait,
# as an art array), pictureKind ("show", "star", "person") and pictureSource; all null for the board.
# years: the run histogram (contract section 3.3 `series.year_counts`) over the web's own episodes, as
# [first year, count, count, ...], one count per year to the last dated one; null when none is dated.
# network: the one primary network (contract section 3.3 `series.network`, networks.primary_network) over the web's
# own episodes; null when none names one. Clients never parse `networks`.
# hero: a landscape show image (an art array) for a page header or Home's lead, or null (contract section 3.3c).
SERIES_FIELDS = ["key", "name", "genre", "first", "last", "episodes", "networks", "star", "art", "sortName", "scripts",
                 "downloads", "picture", "pictureKind", "pictureSource", "years", "network", "hero"]
# A served image (art_policy.py): url takes ?width=; credit is set only where the license requires one.
# grade: [k, o], the linear levels a monochrome picture takes in a repeated slot (contract section 3.3a), or null.
ART_FIELDS = ["url", "width", "height", "credit", "evidence", "face", "grade"]
# li, ltp: the default copy's loudness (LUFS) and true peak (dBTP), DECISIONS 061; null when unmeasured.
EPISODE_FIELDS = ["id", "date", "season", "num", "title", "rights", "length", "url", "li", "ltp"]
# transcript: archive.org's own .autogenerated.txt URL, only where the gate passed (DECISIONS 058); else null.
DETAIL_FIELDS = ["series", "title", "date", "season", "num", "network", "networkSource", "rights", "rightsBasis",
                 "length", "dateSource", "aka", "recordings", "credits", "li", "ltp", "transcript", "star", "script",
                 "arc", "sponsor", "scriptUrl", "scriptSource", "scriptId",
                 "airTime", "airMinutes", "sustaining", "recordingKind"]
# scriptUrl, scriptSource: the matched script's own page at its host and the host's name (§3.1 `script_url`,
# `script_source`, catalog DECISIONS 030), a link out whatever the script's rights; null when none.
# scriptId: the script's one id ("grw:<id>", "gut:<id>"; §3.1 `script_id`), null when no script matches.
# arc (Decision 067, contract §3.3): [arc id, part, parts, the next part's id, the next story's first part's id],
# the next part null on the last part, the next story set only there; null when not in an arc the web serves whole.
ARC_FIELDS = ["id", "part", "parts", "next", "nextStory"]
# script: the castable script's id in plays/castable-scripts.json (episode_scripts.py), else null.
RECORDING_FIELDS = ["url", "archiveId", "format", "kbps", "length", "variant", "partial"]
CREDIT_FIELDS = ["name", "role", "character", "person", "art"]
# withPerson (contract §5): facts only, the name, the years, and the credits themselves.
PERSON_FIELDS = ["name", "birth", "death", "art", "credits"]
# One row per credit, oldest first (R1); an episode credited twice (writer and director) has two rows.
PERSON_CREDIT_FIELDS = ["id", "date", "title", "num", "series", "role", "character"]
# A people search row; episodes counts the distinct served episodes crediting the person.
PEOPLE_FIELDS = ["id", "name", "episodes", "art"]
DAY_FIELDS = ["id", "date", "title", "series", "length", "url", "seriesName", "li", "ltp"]
DOC_FIELDS = ["id", "title", "date", "series"]
# An air-date row: the doc row itself, so a date page reads one file, and its doc number to intersect words;
# then the network and the hour (§3.1a), which order that night's schedule (§3.3b) before any shard is read.
DATE_FIELDS = DOC_FIELDS + ["doc", "network", "airTime"]
# The rights line, contract §5.5. Published so no client words it for itself.
RIGHTS_LINES = P.RIGHTS_LINES
VARIANT_LINES = {"AFRS": "Armed Forces Radio rebroadcast", "AFRTS": "Armed Forces Radio rebroadcast"}
PARTIAL_LINE = "Incomplete copy"


def fnv1a(s):
    h = 0x811C9DC5
    for b in s.encode("utf-8"):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return h


def shard_of(episode_id):
    return format(fnv1a(episode_id) & SHARD_MASK, "03x")


def tokens(text):
    """unicode61's words: case and diacritics folded, split on non-alphanumerics."""
    if not text:
        return []
    folded = "".join(c for c in unicodedata.normalize("NFD", text) if unicodedata.category(c)[0] != "M").lower()
    spaced = "".join(c if unicodedata.category(c)[0] in "LN" else " " for c in folded)
    return spaced.split()


def term_file(word):
    """The term shard a word lives in: its first two characters, spelled safely as a file name."""
    p = word[:2]
    return p if re.fullmatch(r"[a-z0-9]{2}", p) else "x" + "".join(format(ord(c), "x") for c in p)


def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))


def build(src, out, include_unclaimed=False, transcripts=None):
    """`transcripts` is the transcript cache (fetch_transcripts.py): the served projection's
    FTS is contentless, so the words Search finds in a transcript are cut from the cache, and
    only for an episode whose `transcript_url` is set (the gate passed on that copy)."""
    transcripts = transcripts or {}
    if os.path.isdir(out):
        shutil.rmtree(out)
    os.makedirs(out)
    s = sqlite3.connect(f"file:{src}?mode=ro", uri=True)
    rights = ("clean", "unclaimed") if include_unclaimed else ("clean",)
    q = ",".join("?" * len(rights))

    eps = {}
    for row in s.execute(f"SELECT id, series_key, air_date, season, num, title, aka, length_s, rights, rights_basis, "
                         f"no_recommend, network, network_source, date_source FROM episodes WHERE rights IN ({q})",
                         rights):
        eps[row[0]] = row
    cols = {r[1] for r in s.execute("PRAGMA table_info(episodes)")}
    loud = ({eid: (li, tp) for eid, li, tp in s.execute("SELECT id, loudness_i, loudness_tp FROM episodes")}
            if {"loudness_i", "loudness_tp"} <= cols else {})
    lt = lambda eid: list(loud.get(eid, (None, None)))
    turls = (dict(s.execute("SELECT id, transcript_url FROM episodes WHERE transcript_url IS NOT NULL"))
             if "transcript_url" in cols else {})
    recs = {}
    label_col = "label" if "label" in {r[1] for r in s.execute("PRAGMA table_info(recordings)")} else "NULL"
    for eid, rank, aid, url, fmt, kbps, length, variant, partial, label in s.execute(
            f"SELECT episode_id, rank, archive_id, url, format, kbps, length_s, variant, partial, {label_col} FROM recordings "
            "ORDER BY episode_id, rank"):
        if eid in eps:
            recs.setdefault(eid, []).append([url, aid, fmt, kbps, length, variant, partial, label])
    names = dict(s.execute("SELECT id, name FROM people"))
    lives = {pid: (b, d) for pid, b, d in s.execute("SELECT id, birth, death FROM people")}
    tables = {r[0] for r in s.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    has = lambda t, c: t in tables and c in {r[1] for r in s.execute(f"PRAGMA table_info({t})")}
    face_col = "face" if has("art", "face") else "NULL"
    grade_col = "grade" if has("art", "grade") else "NULL"
    art = ({aid: [url, w, h, cr, ev, P.AP.face_list(fc), [float(v) for v in gr.split(",")] if gr else None]
            for aid, url, w, h, cr, ev, fc, gr in
            s.execute(f"SELECT id, url, width, height, credit, evidence_url, {face_col}, {grade_col} FROM art")}
           if has("people", "portrait") and "art" in tables else {})
    face = ({pid: art[a] for pid, a in s.execute("SELECT id, portrait FROM people WHERE portrait IS NOT NULL")
             if a in art} if art else {})
    ep_star = dict(s.execute("SELECT id, star FROM episodes WHERE star IS NOT NULL")) if has("episodes", "star") else {}
    series_star = dict(s.execute("SELECT key, star FROM series WHERE star IS NOT NULL")) if has("series", "star") else {}
    series_pic = ({k: (art.get(a), kind, src) for k, a, kind, src in s.execute(
        "SELECT key, picture, picture_kind, picture_source FROM series WHERE picture IS NOT NULL") if a in art}
        if has("series", "picture") and art else {})
    # contract section 3.3c: the landscape hero and the ordered gallery of a series, as art arrays.
    series_hero = ({k: art[a] for k, a in s.execute("SELECT key, hero FROM series WHERE hero IS NOT NULL") if a in art}
                   if has("series", "hero") and art else {})
    series_gallery = ({k: [art[a] for a in json.loads(g) if a in art] for k, g in s.execute(
        "SELECT key, gallery FROM series WHERE gallery IS NOT NULL")} if has("series", "gallery") and art else {})
    ep_script = (dict(s.execute("SELECT id, script FROM episodes WHERE script IS NOT NULL"))
                 if has("episodes", "script") else {})
    ep_sponsor = (dict(s.execute("SELECT id, sponsor FROM episodes WHERE sponsor IS NOT NULL"))
                  if has("episodes", "sponsor") else {})
    # §3.1a: the night it aired, and a series' broadcast history.
    ep_night = ({r[0]: list(r[1:]) for r in s.execute(
        "SELECT id, air_time, air_minutes, sustaining, recording_kind FROM episodes")}
        if has("episodes", "air_time") else {})
    series_runs = ({k: json.loads(v) for k, v in s.execute("SELECT key, runs FROM series WHERE runs IS NOT NULL")}
                   if has("series", "runs") else {})
    ep_script_link = ({eid: [u, src, sid] for eid, u, src, sid in s.execute(
        "SELECT id, script_url, script_source, script_id FROM episodes WHERE script_id IS NOT NULL")}
        if has("episodes", "script_id") else {})
    # A series page's `about` (§3.3, catalog DECISIONS 030): Wikipedia's lead, its URL and license; absent when none.
    series_about = ({k: {"text": t, "source": src, "url": u, "license": "CC BY-SA 4.0"} for k, t, src, u in s.execute(
        "SELECT key, about_text, about_source, about_url FROM series WHERE about_text IS NOT NULL")}
        if has("series", "about_text") else {})
    credits = {}
    for eid, pid, role, ch in s.execute("SELECT episode_id, person_id, role, character FROM credits"):
        if eid in eps and pid in names:
            credits.setdefault(eid, []).append([names[pid], role, ch, pid, face.get(pid)])
    for eid in [e for e in eps if not recs.get(e)]:
        del eps[eid]   # nothing to play: never listed

    by_series = {}
    for e in eps.values():
        by_series.setdefault(e[1], []).append(e)
    series = {}
    primary = {}
    for key, name, genre, first, last, nets in s.execute(
            "SELECT key, name, genre, first_date, last_date, networks FROM series"):
        if key in by_series:
            primary[key] = NW.primary_network([(e[2], e[11]) for e in by_series[key] if e[2] and e[11]],
                                              json.loads(nets) if nets else None)
            star = series_star.get(key)
            series[key] = [key, name, genre, first, last, len(by_series[key]),
                           ", ".join(json.loads(nets)) if nets else None,
                           names.get(star) if star in face else None, face.get(star), sort_name(name),
                           sum(1 for e in by_series[key] if e[0] in ep_script)]
    for k in [k for k in by_series if k not in series]:
        for e in by_series.pop(k):
            del eps[e[0]]   # an episode whose series is not served is not served
    aliases = {o: n for o, n in s.execute("SELECT old_id, new_id FROM episode_aliases") if n in eps}
    tables = {r[0] for r in s.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    tombstones = sorted(r[0] for r in s.execute("SELECT id FROM episode_tombstones")) \
        if "episode_tombstones" in tables else []
    series_aliases = {o: n for o, n in s.execute("SELECT old_key, new_key FROM series_key_aliases") if n in series} \
        if "series_key_aliases" in tables else {}
    series_tombstones = sorted(r[0] for r in s.execute("SELECT key FROM series_key_tombstones")) \
        if "series_key_tombstones" in tables else []
    item_downloads = dict(s.execute("SELECT archive_id, downloads FROM items")) if "items" in tables else {}
    series_dl = SH.series_downloads(((e[1], recs[e[0]][0][1]) for e in eps.values()), item_downloads)
    popular = SH.browse_downloads(series_dl, {e[1] for e in eps.values() if e[10] is None})
    for k, row in series.items():
        row.append(popular.get(k))
        row.extend(series_pic.get(k, (None, None, None)))
        hist = P.year_counts([e[2] for e in by_series[k]])
        row.append([int(v) for v in hist.split(",")] if hist else None)
        row.append(primary[k][0])
        row.append(series_hero.get(k))
    arc_rows = {}
    if {"arcs", "arc_parts"} <= tables:
        for aid, sk, eid in s.execute("SELECT a.id, a.series_key, p.episode_id FROM arcs a JOIN arc_parts p "
                                      "ON p.arc_id = a.id ORDER BY a.rowid, p.part"):
            arc_rows.setdefault(aid, {"id": aid, "series": sk, "parts": []})["parts"].append(eid)
    s.close()
    # An arc is served on the web only whole: a part the gate holds back would be skipped.
    web_arcs = [a for a in arc_rows.values() if all(e in eps for e in a["parts"])]
    after = ARCS.next_arcs(web_arcs, lambda first: eps[first][10] is None)
    first_part = {a["id"]: a["parts"][0] for a in web_arcs}
    arc_of = {}
    for a in web_arcs:
        n = len(a["parts"])
        for i, eid in enumerate(a["parts"]):
            arc_of[eid] = [a["id"], i + 1, n, a["parts"][i + 1] if i + 1 < n else None,
                           first_part.get(after[a["id"]]) if i + 1 == n else None]

    def oldest_first(e):
        return (e[2] is None, e[2] or "", e[4] if e[4] is not None else 1 << 30, (e[5] or "").lower(), e[0])

    # The gatekeeper index.
    index_rows = sorted(series.values(), key=lambda r: (r[9], r[0]))
    dump(os.path.join(out, "index", "series.json"), {"fields": SERIES_FIELDS, "rows": index_rows})

    # Series pages.
    for key, rows in by_series.items():
        rows.sort(key=oldest_first)
        seasons = sorted({e[3] for e in rows if e[3]})
        meta = series[key]
        page = {
            "key": key, "name": meta[1], "genre": meta[2], "first": meta[3], "last": meta[4],
            "networks": meta[6], "star": meta[7], "art": meta[8], "picture": meta[12], "pictureKind": meta[13],
            "pictureSource": meta[14], "years": meta[15], "network": meta[16], "networkSource": primary[key][1],
            "hero": meta[17], "gallery": series_gallery.get(key) or None,
            "seasons": seasons, "fields": EPISODE_FIELDS,
            "episodes": [[e[0], e[2], e[3], e[4], e[5], e[8], e[7], recs[e[0]][0][0]] + lt(e[0]) for e in rows]}
        if key in series_about:
            page["about"] = series_about[key]
        if key in series_runs:
            page["runs"] = series_runs[key]
        dump(os.path.join(out, "series", f"{key}.json"), page)

    # Detail shards.
    shards = {}
    for eid, e in eps.items():
        shards.setdefault(shard_of(eid), {})[eid] = [
            e[1], e[5], e[2], e[3], e[4], e[11], e[12], e[8], e[9], e[7], e[13], e[6], recs[eid],
            credits.get(eid, [])] + lt(eid) + [turls.get(eid), ep_star.get(eid) if ep_star.get(eid) in face else None,
                                ep_script.get(eid), arc_of.get(eid), ep_sponsor.get(eid)] + ep_script_link.get(eid, [None, None, None]) \
            + ep_night.get(eid, [None, None, None, None])
    for sh, rows in shards.items():
        dump(os.path.join(out, "episodes", f"{sh}.json"), rows)

    # Listen: shelves by rule, recommendAnd applied (contract §5).
    rec_ok = [e for e in eps.values() if e[10] is None]
    rec_count = {}
    for e in rec_ok:
        rec_count[e[1]] = rec_count.get(e[1], 0) + 1
    by_genre = {}
    for k, n in rec_count.items():
        g = series[k][2]
        if g:
            by_genre.setdefault(g, []).append(k)
    shelves = []
    for g, keys in sorted(by_genre.items(), key=lambda kv: (-sum(rec_count[k] for k in kv[1]), kv[0])):
        keys.sort(key=lambda k: (-rec_count[k], series[k][1].lower()))
        shelves.append({"rule": "genre", "genre": g, "series": [series[k] for k in keys[:SHELF_SERIES]]})
    top = sorted(rec_count, key=lambda k: (-rec_count[k], series[k][1].lower()))[:SHELF_SERIES]
    dump(os.path.join(out, "index", "listen.json"), {
        "fields": SERIES_FIELDS, "most": [series[k] for k in top], "shelves": shelves})

    days = {}
    for e in rec_ok:
        if e[2] and len(e[2]) == 10:
            days.setdefault(e[2][5:], []).append(e)
    for md, rows in days.items():
        rows.sort(key=oldest_first)
        dump(os.path.join(out, "index", "days", f"{md}.json"), {"fields": DAY_FIELDS, "rows": [
            [e[0], e[2], e[5], e[1], e[7], recs[e[0]][0][0], series[e[1]][1]] + lt(e[0]) for e in rows]})
    dump(os.path.join(out, "index", "aliases.json"), aliases)
    dump(os.path.join(out, "index", "tombstones.json"), tombstones)
    dump(os.path.join(out, "index", "series-aliases.json"), series_aliases)
    dump(os.path.join(out, "index", "series-tombstones.json"), series_tombstones)

    # withPerson: per-person shards, every served credit, oldest first (R1).
    person_credits = {}
    for eid, cs in credits.items():
        if eid in eps:
            for c in cs:
                person_credits.setdefault(c[3], []).append((eid, c[1], c[2]))
    people_shards, people_rows = {}, []
    for pid, cs in person_credits.items():
        cs.sort(key=lambda c: oldest_first(eps[c[0]]) + (c[1] or "", c[2] or ""))
        people_shards.setdefault(shard_of(pid), {})[pid] = [
            names[pid], lives[pid][0], lives[pid][1], face.get(pid),
            [[eid, eps[eid][2], eps[eid][5], eps[eid][4], eps[eid][1], role, ch] for eid, role, ch in cs]]
        people_rows.append([pid, names[pid], len({c[0] for c in cs}), face.get(pid)])
    for sh, rows in people_shards.items():
        dump(os.path.join(out, "people", f"{sh}.json"), rows)
    people_rows.sort(key=lambda r: (-r[2], r[1].lower(), r[0]))
    # The most heard voices (contract section 3.3): the same ranking the apps' `voices` table holds,
    # over the credits this build serves.
    voices = P.AP.rank_voices([(eid, c[3], c[1]) for eid, cs in credits.items() if eid in eps for c in cs], names)
    dump(os.path.join(out, "index", "voices.json"), {"fields": PEOPLE_FIELDS, "rows": [
        [pid, names[pid], n, face.get(pid)] for pid, n in voices]})
    people_files = {}
    for r in people_rows:
        for f in sorted({term_file(w) for w in tokens(r[1]) if len(w) >= 2}):
            people_files.setdefault(f, []).append(r)
    for f, rows in people_files.items():
        dump(os.path.join(out, "search", "people", f"{f}.json"), {"fields": PEOPLE_FIELDS, "rows": rows})

    # Search: doc numbers in series order (most episodes first), then oldest first.
    order = sorted(by_series, key=lambda k: (-len(by_series[k]), k))
    docs = [e for k in order for e in by_series[k]]
    postings = {}
    for n, e in enumerate(docs):
        words = set(tokens(e[5]) + tokens(e[6]) + tokens(series[e[1]][1]))
        for c in credits.get(e[0], []):
            words.update(tokens(c[0]))
        for w in words:
            if len(w) >= 2:
                postings.setdefault(w, []).append(n)
    files = {}
    for w, ns in postings.items():
        files.setdefault(term_file(w), {})[w] = [ns[0]] + [b - a for a, b in zip(ns, ns[1:])]
    for f, words in files.items():
        dump(os.path.join(out, "search", "terms", f"{f}.json"), words)
    for k in range(0, len(docs), DOC_CHUNK):
        dump(os.path.join(out, "search", "docs", f"{k // DOC_CHUNK}.json"),
             [[e[0], e[5], e[2], e[1]] for e in docs[k:k + DOC_CHUNK]])

    # What is said: only a transcript past the gate, never its text, only its words' doc numbers.
    said, said_docs = {}, 0
    for n, e in enumerate(docs):
        text = T.text_for(transcripts.get(e[0]), turls.get(e[0])) if e[0] in turls else None
        if text is None:
            continue
        said_docs += 1
        for w in set(tokens(text)):
            if len(w) >= SAID_MIN_WORD:
                said.setdefault(w, []).append(n)
    said_files = {}
    for w, ns in said.items():
        said_files.setdefault(term_file(w), {})[w] = [ns[0]] + [b - a for a, b in zip(ns, ns[1:])]
    for f, words in said_files.items():
        dump(os.path.join(out, "search", "said", f"{f}.json"), words)

    # Air dates: a year's dated docs, oldest first, so "1954", "August 1954", and "1954-08-02" each read one file.
    years = {}
    for n, e in enumerate(docs):
        if e[2] and re.fullmatch(r"\d{4}(-\d{2}(-\d{2})?)?", e[2]):
            years.setdefault(e[2][:4], []).append([e[0], e[5], e[2], e[1], n, e[11], (ep_night.get(e[0]) or [None])[0]])
    for y, rows in years.items():
        rows.sort(key=lambda r: (r[2], r[4]))
        dump(os.path.join(out, "search", "dates", f"{y}.json"), {"fields": DATE_FIELDS, "rows": rows})

    manifest = {
        "schemaVersion": SCHEMA_VERSION,
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "cleanOnly": not include_unclaimed,
        "counts": {"series": len(series), "episodes": len(eps), "shards": len(shards), "days": len(days),
                   "terms": len(postings), "termFiles": len(files), "docs": len(docs),
                   "portraits": len({c[3] for e, cs in credits.items() if e in eps for c in cs if c[4]}),
                   "seriesStars": sum(1 for r in series.values() if r[8]),
                   "seriesDownloads": sum(1 for r in series.values() if r[11] is not None),
                   "people": len(people_rows), "voices": len(voices), "peopleShards": len(people_shards), "peopleFiles": len(people_files),
                   "arcs": len(web_arcs), "arcEpisodes": len(arc_of),
                   "seriesAbout": sum(1 for k in series if k in series_about),
                   "seriesRuns": sum(1 for k in series if k in series_runs),
                   "airTime": sum(1 for e in eps if (ep_night.get(e) or [None])[0]),
                   "sustaining": sum(1 for e in eps if e in ep_night and ep_night[e][2]),
                   "recordingKind": sum(1 for e in eps if e in ep_night and ep_night[e][3]),
                   "scriptLinks": sum(1 for e in eps if (ep_script_link.get(e) or [None])[0]),
                   "saidTerms": len(said), "saidFiles": len(said_files), "saidDocs": said_docs,
                   "dateYears": len(years)},
        "shard": {"hash": "fnv1a32-utf8", "mask": SHARD_MASK, "digits": 3},
        "search": {"docChunk": DOC_CHUNK, "minWord": 2, "prefix": 2, "saidMinWord": SAID_MIN_WORD},
        "fields": {"series": SERIES_FIELDS, "episode": EPISODE_FIELDS, "detail": DETAIL_FIELDS,
                   "recording": RECORDING_FIELDS, "credit": CREDIT_FIELDS, "day": DAY_FIELDS, "doc": DOC_FIELDS,
                   "art": ART_FIELDS, "person": PERSON_FIELDS, "personCredit": PERSON_CREDIT_FIELDS,
                   "people": PEOPLE_FIELDS, "arc": ARC_FIELDS, "date": DATE_FIELDS},
        "genreNames": GENRE_NAMES,
        "listenShelves": SH.listen_shelves([(e[0], e[1], e[2], e[4], e[10], e[5]) for e in eps.values()],
                                           {k: (r[2], r[5]) for k, r in series.items()},
                                           downloads=series_dl,
                                           lengths={e[0]: e[7] for e in eps.values() if e[7]}),
        "rightsLines": RIGHTS_LINES, "variantLines": VARIANT_LINES, "partialLine": PARTIAL_LINE,
    }
    manifest["bytes"] = measure(out)
    dump(os.path.join(out, "manifest.json"), manifest)
    return manifest


def measure(out):
    """Raw and gzip bytes per part, and the largest file of each, so a size claim is a reading."""
    parts = {}
    for root, _dirs, fs in os.walk(out):
        for f in fs:
            p = os.path.join(root, f)
            rel = os.path.relpath(p, out)
            part = rel.split(os.sep)[0] if os.sep in rel else rel
            if part in ("index", "search"):
                part = os.sep.join(rel.split(os.sep)[:2])
            with open(p, "rb") as fh:
                raw = fh.read()
            z = len(gzip.compress(raw, 6))
            a = parts.setdefault(part, {"files": 0, "raw": 0, "gzip": 0, "maxRaw": 0, "maxGzip": 0, "maxFile": ""})
            a["files"] += 1
            a["raw"] += len(raw)
            a["gzip"] += z
            if len(raw) > a["maxRaw"]:
                a.update(maxRaw=len(raw), maxGzip=z, maxFile=rel)
    return parts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=os.path.join(ia.OUT, "publish", "ear-drama.sqlite"))
    ap.add_argument("--out", default=os.path.join(ia.OUT, "web"))
    ap.add_argument("--include-unclaimed", action="store_true",
                    help="open the public-web gate; only once the DMCA agent is registered")
    ap.add_argument("--transcripts", help="fetch_transcripts.py cache (.json.gz); absent = no transcript words filed")
    a = ap.parse_args()
    if a.transcripts and not os.path.exists(a.transcripts):
        raise SystemExit(f"--transcripts {a.transcripts} does not exist (omit the flag to build without transcripts)")
    m = build(a.src, a.out, a.include_unclaimed, T.load(a.transcripts) if a.transcripts else None)
    print(json.dumps({k: m[k] for k in ("cleanOnly", "counts", "bytes")}, indent=1))


if __name__ == "__main__":
    main()
