"""Which program an upload's file belongs to, and what its series is called (P-6, 2026-10-31).

Imported by `build_db.py`; pure functions over what the build already holds, so a test can feed
fixtures. Three rules, each only on evidence a reader can open, each recorded in the episode's
`identity` (never a guess; an episode that fits no rule stays where the upload put it):

  stem_program        a file whose name BEGINS with a known program's name moves to that program
                      when the rest of the name is a title that program is known to have, or the
                      file's own date falls in that program's run ("Dragnet - Big Flight",
                      "1946-01-12 0006 - Continental Celebrity Club - Guest - ...").
  name_from_metadata  an unregistered series takes its name from the archive.org item's own title
                      when that title spells the same letters (item "Stand by for Mars" for the file
                      prefix "standbyformars"), or from the ID3 album the uploader wrote on nearly
                      every file ("Case Closed" for the item "CaseClosed3").
  prefer_tag_title    a file's own ID3 title beats a title that only restates the file name
                      ("CC211: Sherlock Holmes and The Lineup" over "CaseClosed211").

P-7 (2026-10-31) adds three more, on the same terms:

  near_program        an unregistered series whose name is within two letters of one other program's
                      ("Top Sercet" for "Top Secret") joins that program when the name match is
                      unambiguous and the episodes agree: a title the program has, or every dated episode
                      inside its run.
  disc_groups         "CBS Mystery Theater Fantasy Selection 1, 2, 3" share a base name; the volumes of one
                      program become that program. A base that names a distribution service ("American
                      Armed Forces Radio No 62") is no program: each file moves to the program its own name
                      begins with (stem_program, loose), and the rest is held back from the apps.
  name_from_metadata  also: an item title whose trailing parenthetical ("(Listening Library, 1975)") is
                      what a garbled series name carries on after the title.
"""
import re

import audit_audio_rights as A
import otr_parse as P
import text_defects as TD

PART = re.compile(r"\s+-+\s*|\s*-+\s+|\s*;\s+")
LEAD_SHELF = re.compile(r"^\[[^\]]*\]\s*")
LEAD_NUMBER = re.compile(r"^\d{1,4}[\s._)-]+(?=\S)")
LEAD_DATE = re.compile(r"^(?:(?:19\d\d|\d\d)[-./]\d{1,2}[-./]\d{1,2}|19\d{6}|\d{6})(?:\s+\d{2,4}[a-z]?)?\s*[-:]?\s*(?=\S)")
LEAD_AFRS = re.compile(r"^(?:afrs|afrts)\s*[-#]?\s*\d+\s*(?:-+\s*|\s+|(?=[A-Z]))", re.I)
CODE_PART = re.compile(r"^(?:[\dx\s.\-/]+|[a-z]?\d+[a-z]?)$", re.I)
TRAIL_NOISE = re.compile(r"\s*[(\[](?:afrs|afrts|otr|[^)\]]*\d{2,4}[^)\]]*)[)\]]\s*$", re.I)
GENERIC_ALBUM = {"podcast", "unknown", "album", "audio", "various", "untitled", "otr", "radio", "old time radio",
                 "general", "recording", "recordings", "music", "speech", "other", "none", "radio show", "radio shows"}
MIN_TITLE_KEY = 6
MIN_RUN_DATES = 3
PAREN_RULE = "item title, parenthetical dropped"


GLUED = re.compile(r"^(?:[A-Z][a-z]+){2,}$")   # "FrontLineTheater": one token, several words
LEAD_CODE = re.compile(r"^\d{5,7}[A-Za-z]?\s*-+\s*(?=\S)")
LEAD_SERVICE = re.compile(r"^(?:afrs|afrts)\s+(?=[A-Za-z])", re.I)


def _segments(stem):
    s = re.sub(r"_+", " ", stem or "").strip()
    if " " not in s and s.count("-") >= 3:
        s = re.sub(r"(?<=[A-Za-z])-|-(?=[A-Za-z])", " ", s)
    for _ in range(3):
        for rx in (LEAD_SHELF, LEAD_AFRS, LEAD_CODE, LEAD_SERVICE, LEAD_DATE, LEAD_NUMBER):
            s2 = rx.sub("", s, count=1)
            if s2 != s and s2.strip():
                s = s2.strip()
    return [p.strip() for p in PART.split(s) if p.strip()]


def _program_keys(text):
    return [k for k in [P.norm_series(text)] + P.series_variants_simple(text) if k]


def _title_matches(rest, titles):
    nr = A.norm_title(TRAIL_NOISE.sub("", rest or ""))
    if len(nr) < MIN_TITLE_KEY:
        return False
    return nr in titles or any(len(t) >= 8 and (nr.startswith(t) or nr.endswith(t)) for t in titles)


def stem_program(stem, k2c, titles_of, date, run_of, loose=False):
    """(program key, how, gate) when `stem` begins with a known program's name and a gate holds, else None.
    k2c: alias key -> program key; titles_of(key) -> set of A.norm_title strings the program is known to
    have; date: the file's own date or None; run_of(key) -> (first year, last year, dated count) or None.
    loose: the file sits on a disc of many programs, where the name a file begins with is the evidence."""
    segs = _segments(stem)
    for i, seg in enumerate(segs[:3]):
        if CODE_PART.match(seg):
            continue
        words = seg.split()
        tries = [(seg, " - ".join(segs[i + 1:]), "exact")]
        for n in range(len(words) - 1, 0, -1):
            head = " ".join(words[:n])
            if len(P.norm_series(head)) >= 8 and (n >= 2 or GLUED.match(head)):
                tries.append((head, " ".join(words[n:]) + (" - " + " - ".join(segs[i + 1:]) if segs[i + 1:] else ""), "prefix"))
        for head, rest, how in tries:
            found = {k2c[k] for k in _program_keys(head) if k in k2c}
            if len(found) != 1:
                continue
            c = next(iter(found))
            if _title_matches(rest, titles_of(c)):
                return c, how, "title"
            run = run_of(c)
            if i == 0 and date and run and run[2] >= MIN_RUN_DATES and run[0] - 1 <= int(date[:4]) <= run[1] + 1:
                return c, how, "date"
            if loose and i == 0:
                return c, how, "named"
        return None   # the first usable part is the only place a program name is read
    return None


def _clean_name(s):
    return re.sub(r"\s+", " ", (s or "").replace("_", " ")).strip()


def name_from_metadata(key, files):
    """A better display name for an unregistered series, or None. files: [{"item_title", "album"}] of
    the series' files. Returns (name, new key or None, why). A new key is returned only for the album
    rule, where one name is written on the files of several uploads."""
    n = len(files)
    if not n:
        return None
    titles = {}
    for f in files:
        t = _clean_name(f.get("item_title"))
        if t:
            titles[t] = titles.get(t, 0) + 1
    for t, c in sorted(titles.items(), key=lambda x: (-x[1], x[0])):
        if c * 2 >= n and P.norm_series(t) == key and t != key and re.search(r"[A-Z]", t) and not TD.series_defects(t):
            return t, None, "item title"
        break
    for t, c in sorted(titles.items(), key=lambda x: (-x[1], x[0])):
        m = re.search(r"\s*[(\[]([^)\]]*)[)\]]\s*$", t)
        base = t[:m.start()].strip() if m else ""
        nb = P.norm_series(base)
        if (c * 2 >= n and m and nb and key.startswith(nb) and key != nb and P.norm_series(m.group(1)).startswith(key[len(nb):])
                and re.search(r"[A-Z]", base) and not TD.series_defects(base)):
            return base, None, PAREN_RULE
        break
    albums = {}
    for f in files:
        a = _clean_name(f.get("album"))
        if a:
            albums[a] = albums.get(a, 0) + 1
    for a, c in sorted(albums.items(), key=lambda x: (-x[1], x[0])):
        if (n >= 3 and c * 5 >= n * 4 and re.search(r"[A-Z]", a) and re.search(r"[A-Za-z]{3}", a)
                and a.casefold() not in GENERIC_ALBUM and P.norm_series(a) not in ("", key)):
            return a, P.norm_series(a), "album tag"
        break
    return None


def prefer_tag_title(file_title, tag_title, stem):
    """The title to keep: the file's own ID3 title when the title the file name gave only restates the name."""
    if not isinstance(tag_title, str) or not P.is_titleish(tag_title) or P.parse(tag_title)["date"]:
        return file_title
    if file_title is None:
        return tag_title
    fold = lambda x: re.sub(r"[^a-z0-9]", "", (x or "").lower())
    restated = " " not in file_title.strip() and (fold(file_title) == fold(stem) or fold(file_title) in fold(tag_title)
                                                   or fold(tag_title).endswith(fold(file_title)))
    if restated and " " in tag_title.strip():
        return tag_title
    return file_title


# ---- P-7: a name a source misspelled, and the volumes of one program ----

STOP_WORDS = {"a", "an", "at", "of", "the", "and", "in", "on", "to", "for"}
MIN_KEY = 9
DISC_NAME = re.compile(r"^(?P<base>.+?)[\s,:\-]+(?:no\.?|vol\.?|volume|disc|disk|selection|reel|tape|set)\s*#?0*(?P<n>\d+)$", re.I)
SERVICE_BASE = re.compile(r"\b(?:armed forces radio|afrs|afrts|afvn|v[- ]?disc)\b", re.I)


def _lev(a, b, cap=2):
    if abs(len(a) - len(b)) > cap:
        return cap + 1
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        if min(cur) > cap:
            return cap + 1
        prev = cur
    return prev[-1]


def _words(name):
    return [w for w in re.findall(r"[a-z0-9]+", P._fold(name).replace("'", "")) if w != "the"]


def names_agree(a, b):
    """The two names are spelled with the same words, or one has one extra joining word ("Murder Midnight",
    "Murder At Midnight"); never a longer or shorter name ("Lux Radio Theater - AU" is another production)."""
    wa, wb = _words(a), _words(b)
    if len(wa) == len(wb):
        return True
    if abs(len(wa) - len(wb)) == 1:
        long_, short = (wa, wb) if len(wa) > len(wb) else (wb, wa)
        extra = list(long_)
        for w in short:
            if w in extra:
                extra.remove(w)
        return len(extra) == 1 and extra[0] in STOP_WORDS
    return False


def near_program(src, cands):
    """(target key, how) when `src` is a misspelling of exactly one program in `cands`, else None.
    src: {"key", "name", "n", "years": [int], "titles": set of A.norm_title}; a candidate adds "run"
    (first year, last year, dated count) and its titles. The name test is the key within two edits (digits
    equal, nine letters at least) and the same words; the episode test is a title the program has, or every
    dated episode inside the program's run (a year either side) when the run has three dates."""
    if len(src["key"]) < MIN_KEY:
        return None
    digits = re.sub(r"\D", "", src["key"])
    hits = [c for c in cands if c["key"] != src["key"] and c["n"] > src["n"] and re.sub(r"\D", "", c["key"]) == digits
            and _lev(src["key"], c["key"]) <= 2 and names_agree(src["name"], c["name"])]
    if len(hits) != 1:
        return None
    c = hits[0]
    if any(len(t) >= MIN_TITLE_KEY and t in c["titles"] for t in src["titles"]):
        return c["key"], "title"
    run = c.get("run")
    if src["years"] and run and run[2] >= MIN_RUN_DATES and all(run[0] - 1 <= y <= run[1] + 1 for y in src["years"]):
        return c["key"], "date"
    return None


def disc_base(name):
    """(base name, number) of a numbered volume, disc, selection, reel or tape, else None."""
    m = DISC_NAME.match(name or "")
    if not m or not m.group("base").strip():
        return None
    return m.group("base").strip(), int(m.group("n"))


def disc_groups(names, skip=()):
    """{base key: (base name, [member keys], service)} for series that share a base name: two or more
    numbered siblings, or one and the series named for the base itself. `names`: key -> shown name.
    `service`: the base names a distribution service, not a program. Keys in `skip` (LibriVox projects,
    each a work of its own) are never members."""
    by_base = {}
    for k, n in names.items():
        got = None if k in skip else disc_base(n)
        if got:
            by_base.setdefault(P.norm_series(got[0]), (got[0], []))[1].append(k)
    out = {}
    for bk, (bn, members) in by_base.items():
        whole = [bk] if bk in names and bk not in skip and bk not in members else []
        if len(members) + len(whole) >= 2 and bk:
            out[bk] = (names.get(bk) or bn, sorted(members + whole), bool(SERVICE_BASE.search(bn)))
    return out


# ---- 2026-11-09: an uploader's or a collection's mixed bag is not a series (catalog DECISIONS 032) ----

BAG_FEEDS = 5            # an item whose files the build filed under this many series holds many programs
BAG_PROGRAMS = 2         # distinct programs that lead a series' file names: a collection of them, not one show
BAG_SHARE = 1 / 4        # of a series' files led by other programs, with three or more of them
BAG_RUN_YEARS = 40       # a registry program whose logged broadcasts span this many years at most is one program
# Words that name a collection rather than a program. "Singles and Doubles" and "Odds and Ends" as phrases only:
# "Mixed Doubles" and "The Wizard of Odds" are programs.
COLLECTION_NAME = re.compile(
    r"\b(?:collection|acc|misc\w*|various|assorted|odds (?:and|&) ends|odd (?:shows|bits)|singles (?:and|&) doubles|"
    r"specials|playlist|unsorted|compilation|goodies|golden age|radio news|news reports|rare|weekend|"
    r"audition recordings|public service|vol|volume|(?:shows|programs|broadcasts|recordings|episodes)$)\b", re.I)
YEAR_NEWS = re.compile(r"^(?:19\d0'?s|19\d\d|\d0'?s)\s+(?:radio\s+)?news$|\bnews\b.*\bthrough the\b|"
                       r"^radio news$|\bnews\b.*\b(?:sound files|collection)\b", re.I)


def lead_program(stem, k2c, registry):
    """The registry program a file name begins with (two words and eight letters at least, one program only),
    else None: "Cbs World News Today 1944-06-06", "Lux_Dark Victory_1-17-40"."""
    for seg in _segments(stem)[:2]:
        if CODE_PART.match(seg):
            continue
        words = seg.split()
        for n in range(len(words), 1, -1):
            head = " ".join(words[:n])
            if len(P.norm_series(head)) >= 8:
                found = {k2c[k] for k in _program_keys(head) if k in k2c and k2c[k] in registry}
                if len(found) == 1:
                    return next(iter(found))
        return None
    return None


def grab_bag(name, files, item_feeds, item_files, broadcast=False, librivox=False):
    """The rule by which a series is an uploader's or a collection's mixed bag, else None.

    name: the series' shown name. files: [{"how": how the build named its series, "item": archive.org item,
    "program": the registry program its file name begins with, if not this series}]. item_feeds: item -> number of
    series its files were filed under; item_files: item -> number of its files. broadcast: a registry program
    whose logged broadcasts span BAG_RUN_YEARS at most (one show on the air, whatever an upload calls it).
      item        named for its archive.org item (most files), an item whose files are filed under BAG_FEEDS series
                  or more, and either two programs lead its own file names or it holds under half of that item;
      programs    three or more registry programs lead its file names, on a quarter of its files or more;
      collection  a collection's name ("Christmas Shows", "1945 Radio News") with two programs leading its file
                  names or an item filed under BAG_FEEDS series or more.
    A LibriVox project is a work, never a bag; a broadcast program is judged only by its name."""
    if librivox or not files:
        return None
    n = len(files)
    items = {}
    for f in files:
        items[f["item"]] = items.get(f["item"], 0) + 1
    top = max(sorted(items), key=lambda i: items[i])
    mixed = item_feeds.get(top, 0) >= BAG_FEEDS
    progs = {}
    for f in files:
        if f.get("program"):
            progs[f["program"]] = progs.get(f["program"], 0) + 1
    named_for_item = sum(1 for f in files if (f.get("how") or "").startswith("item")) * 2 > n
    if not broadcast:
        if named_for_item and mixed and (len(progs) >= BAG_PROGRAMS or items[top] * 2 < item_files.get(top, 0)):
            return "item"
        if len(progs) >= 3 and sum(progs.values()) >= BAG_SHARE * n:
            return "programs"
    if YEAR_NEWS.search(name or "") or (COLLECTION_NAME.search(name or "") and (len(progs) >= BAG_PROGRAMS or mixed)):
        return "collection"
    return None


# ---- P-12: a show under its initials or another spelling is that show (catalog DECISIONS 033) ----

SPELL_MAX = 2            # letters two spellings of one word may differ by ("Sparky", "Sparkie"; "Jon", "John")
MIN_AGREE = 3            # titles a renamed series must share with the program (or all of them, when it has fewer)


def _name_words(name):
    return [w for w in re.findall(r"[a-z0-9]+", P._fold(name or "").replace("'", "")) if w != "the"]


def spells_by_initials(src, prog):
    """True when the words of `src` are the words of `prog` with one or more written as their initial ("W B Hickok"
    for "Wild Bill Hickok"): as many words, each the same word or its first letter, one initial at least and one
    whole word of four letters or more."""
    a, b = _name_words(src), _name_words(prog)
    if len(a) != len(b) or len(a) < 2:
        return False
    initial = sum(1 for x, y in zip(a, b) if len(x) == 1 and len(y) > 1 and y[0] == x)
    whole = sum(1 for x, y in zip(a, b) if x == y and len(x) >= 4 and x.isalpha())
    return initial >= 1 and whole >= 1 and all(x == y or (len(x) == 1 and y[0] == x) for x, y in zip(a, b))


CALL_SIGN = re.compile(r"^[kw][a-z]{2,3}$")


def _variant(x, y):
    if CALL_SIGN.match(x) and CALL_SIGN.match(y):
        return False   # KEAR and KYA are two stations, not two spellings
    return x[0] == y[0] and min(len(x), len(y)) >= 3 and x.isalpha() and y.isalpha() and _lev(x, y, SPELL_MAX) <= SPELL_MAX


def spelled_alike(src, prog):
    """True when `src` is `prog` spelled another way ("Big Jon And Sparky", "Big John and Little Sparky" for "Big Jon
    and Sparkie"): its words are the program's in order, each the same word or a spelling of it (the same first letter,
    two letters apart at most), with one extra word at most inside the name (one at an edge is a qualifier); one word differs at least and one whole
    word is the same, three letters of such words at least; never a name with a production label."""
    a, b = _name_words(src), _name_words(prog)
    if a == b or not a or not b or abs(len(a) - len(b)) > 1:
        return False
    if len(a) == len(b):
        pairs = list(zip(a, b))
    else:
        long_, short = (a, b) if len(a) > len(b) else (b, a)
        pairs = None
        for i in range(1, len(long_) - 1):   # an extra word at an edge is a qualifier ("Suspense AFRS"), not a spelling
            rest = long_[:i] + long_[i + 1:]
            if all(x == y or _variant(x, y) for x, y in zip(rest, short)):
                pairs = list(zip(rest, short))
                break
        if pairs is None:
            return False
    if A.country_label(src) or A.country_label(prog):
        return False   # "Lux Radio Theater - AU" is another production (DECISIONS 026, 033)
    return (all(x == y or _variant(x, y) for x, y in pairs)
            and sum(len(x) for x, y in pairs if x == y and x not in STOP_WORDS) >= 3)


def _agree(src, c):
    """The episode test for a renamed series: MIN_AGREE of its titles (all of them, when it has fewer) are titles
    the program has, read as stem_program reads a file's rest; or every dated episode inside the program's run, three
    dated episodes at least."""
    titles = [t for t in src["titles"] if t]
    hits = sum(1 for t in titles if _title_matches(t, c["titles"]))
    if titles and hits >= min(MIN_AGREE, len(titles)):
        return "title"
    run = c.get("run")
    if len(src["years"]) >= MIN_AGREE and run and run[2] >= MIN_RUN_DATES and all(run[0] - 1 <= y <= run[1] + 1 for y in src["years"]):
        return "date"   # three dated episodes at least: one date inside a long run is a coincidence ("Freedom Forge")
    return None


def renamed_program(src, cands):
    """(program key, rule, gate) when an upload-named series is exactly one registry program under its initials
    (`initials`) or another spelling (`spelling`), and its episodes agree (_agree), else None. src: {"key", "name",
    "n", "titles": raw titles, "years"}; cands: the registry programs, each {"key", "name", "n", "titles": set of
    A.norm_title, "run"}. A program with fewer episodes than the series never takes it."""
    for rule, test in (("initials", spells_by_initials), ("spelling", spelled_alike)):
        hits = [c for c in cands if c["key"] != src["key"] and c["n"] > src["n"] and test(src["name"], c["name"])]
        if len(hits) == 1:
            gate = _agree(src, hits[0])
            if gate:
                return hits[0]["key"], rule, gate
    return None
