"""Series registry, abbreviation learning, OTRR log matching and content kinds (Track B,
2026-10-19). Every rule has a control: the case the rule must NOT fire on.

Broken controls, 2026-10-19, each run against a mutated copy (RADIO_TOOLS=<copy>):
    prefix rule without word ends                   56/59
    an alias two programs share is folded           58/59
    one-word generic aliases kept ("Interviews")    58/59
    a conflicting log title is applied              58/59
    no duration check on series + date              58/59
    title -> date in an unchecked series            58/59 (first PASSED 59/59: the control series
                                                     had no log titles at all; Escape's row added)
    number -> date in an unchecked series           58/59
    podcast rule ignores a known series             58/59
    no abbreviation-plausibility check              57/59
    short learned prefixes always applied           58/59
Folds (learn_folds), 2026-10-22, 74 cases:
    no run check                                    73/74 (first PASSED: the outside-run case shared
                                                     no dates, so the shared check hid it; it now
                                                     shares two of three)
    no shared-date check                            73/74
    no date check at all                            72/74
    no undated rule                                 crashes (dividing by zero dates)
    no re-creation rule                             72/74
    no LibriVox collection rule                     73/74
    no date floor for a begins/ends name            73/74
    "project" in item metadata counts               73/74
"""
import collections
import os
import sys

sys.path.insert(0, os.environ.get("RADIO_TOOLS") or os.path.join(os.path.dirname(__file__), "..", "tools"))
import otr_parse as P
import build_db as B

failed = 0
ran = 0


def check(name, got, want):
    global failed, ran
    ran += 1
    if got != want:
        failed += 1
        print(f"FAIL {name}: got {got!r}, want {want!r}")


# --- normalization -----------------------------------------------------------------
same = [("Lone Ranger, The", "The Lone Ranger"), ("TheShadow", "The Shadow"),
        ("Amos 'n' Andy", "Amos and Andy"), ("AmosNAndy", "Amos & Andy"),
        ("Lux Radio Theatre", "Lux Radio Theater"), ("Fibber McGee & Molly", "Fibber McGee and Molly")]
for a, b in same:
    check(f"norm {a!r} == {b!r}", P.norm_series(a), P.norm_series(b))
check("control: The Shadow is not Shadow of Fu Manchu",
      P.norm_series("The Shadow") == P.norm_series("Shadow of Fu Manchu"), False)

# --- the registry ------------------------------------------------------------------
re_series = [{"series": "The Shadow", "episodes": [{}] * 5}, {"series": "Escape", "episodes": [{}] * 9},
             {"series": "Lum And Abner", "episodes": [{}] * 9}, {"series": "Suspense", "episodes": [{}] * 9},
             {"series": "Grey Goose", "episodes": []}, {"series": "The Adventures Of Superman", "episodes": []},
             {"series": "Conflict", "episodes": []}, {"series": "Heritage", "episodes": []},
             {"series": "The Whistler", "episodes": []}]
otrr = {"1": "Shadow, The", "2": "Fleischmann Yeast Hour, The", "3": "Theater of the Air", "4": "Showboat",
        "5": "Superman, The Adventures of", "6": "Adventures by Morse"}
ptitles = [{"idp": "1", "title": "Blue Coal Mystery Revue"},       # an alias of The Shadow
           {"idp": "2", "title": "Rudy Vallee Show, The"},
           {"idp": "3", "title": "Palace Theater"}, {"idp": "4", "title": "Palace Theater"},  # ambiguous
           {"idp": "5", "title": "Superman"},                         # one word, a program's own name
           {"idp": "6", "title": "Interviews"}]                       # one word, a kind of program
reg, _ = B.build_registry(re_series, otrr, ptitles, {"esc": "Escape"}, [])
check("OTRR alias folds into the spine's series", reg.resolve("Blue Coal Mystery Revue")[0], "shadow")
check("OTRR ', The' title meets the spine name", reg.resolve("Shadow, The")[0], "shadow")
check("alias of an OTRR-only program", reg.resolve("The Rudy Vallee Show")[0], reg.resolve("Fleischmann Yeast Hour")[0])
check("control: an alias two programs share folds into neither", reg.k2c.get(P.norm_series("Palace Theater")), None)
check("one-word alias that names a program is kept", reg.resolve("Superman")[0], "adventuresofsuperman")
check("control: one-word alias that names a kind of program is dropped",
      reg.k2c.get("interviews"), None)
check("editorial abbreviation", reg.resolve("ESC")[0], "escape")

# variants and the prefix rule
check("OTRR set words removed", reg.resolve("OTRR Suspense Singles")[0], "suspense")
check("leading collection words removed", reg.resolve("Aus 108 - Grey Goose")[0], "greygoose")
check("'Adventures of' form", reg.resolve("Superman #0942")[0], "adventuresofsuperman")
check("prefix ending at a word", reg.resolve("Lum and Abner Remembers Pine Ridge"), ("lumandabner", "prefix"))
check("control: prefix inside a word", reg.resolve("Conflicting Concepts of Education")[0], None)
check("control: prefix with a possessive", reg.resolve("Whistler's Mother Painting")[0], None)
check("control: one-word prefix", reg.resolve("Heritage of Home Economics in Illinois")[0], None)

# --- abbreviations -----------------------------------------------------------------
check("prefix abbreviation", P.is_abbreviation("esca", "escape"), True)
check("subsequence abbreviation", P.is_abbreviation("dimx", "dimensionx"), True)
check("initials", P.initials("Yours Truly, Johnny Dollar"), "ytjd")
check("control: letters out of order", P.is_abbreviation("xmid", "dimensionx"), False)
check("control: different first letter", P.is_abbreviation("scap", "escape"), False)


def fr(ident, series, item):
    return {"p": {"series": series}, "item_series": item, "ident": ident, "orow": None}


files = [fr("Escape1953", "esca", "Escape")] * 5 + [fr("Suspense1", "zork", "Suspense")] * 5 + \
        [fr("LumAbner1", "la", "Lum and Abner")] * 30 + [fr("LumAbner2", "la", "Lum and Abner")] * 0 + \
        [fr("ShadowX", "sh", "The Shadow")] * 30 + [fr("Odd", "esco", "Escape")] * 2
learned = B.learn_abbreviations(files, reg, set())
check("learned from file prefix vs item title", learned.get("esca", {}).get("series"), "Escape")
check("learned and applied (4+ letters)", learned.get("esca", {}).get("applied"), True)
check("control: a prefix that cannot abbreviate is not learned", "zork" in learned, False)
check("control: two letters from one upload are recorded, not applied", learned.get("la", {}).get("applied"), False)
learned2 = B.learn_abbreviations(files + [fr("LumAbner2", "la", "Lum and Abner")] * 30, reg, set())
check("two letters from two uploads are applied", learned2.get("la", {}).get("applied"), True)
check("control: two letters that are not initials are not learned", "sh" in learned, False)
check("control: fewer than 3 files is not learned", "esco" in learned, False)
check("control: a vetoed abbreviation is not learned", "esca" in B.learn_abbreviations(files, reg, {"esca"}), False)

# --- folds: a known series' name with noise around it ------------------------------
regf, _ = B.build_registry([{"series": "Suspense", "episodes": []}, {"series": "The Shadow", "episodes": []},
                            {"series": "Romance", "episodes": []}, {"series": "Blondie", "episodes": []}],
                           {}, [], {}, [])
sus = ["1942-06-17", "1942-06-24", "1942-07-01", "1942-07-08", "1942-07-15", "1962-09-30"]
shd = ["1937-10-03", "1937-10-10", "1937-10-17", "1954-11-07"]
tdates = {"suspense": set(sus), "shadow": set(shd), "romance": {"1943-05-01", "1957-01-06"},
          "blondie": {"1939-12-25", "1943-05-01", "1948-12-15"}}


def ff(ident, item_series, dates, colls=(), text="", file_series=None):
    return [{"f": {"name": f"{d or 'x' + str(i)}.mp3"}, "p": {"series": file_series, "date": d},
             "it": {"title": item_series}, "item_series": item_series, "ident": ident, "orow": None,
             "colls": list(colls), "text": text or item_series} for i, d in enumerate(dates)]


fold_files = (ff("SUSPENSE_Radio_Digitally_Restored", "SUSPENSE Radio Digitally Restored", sus[:5] + ["1942-08-05"]) +
              ff("TheShadowSeason1", "The Shadow Season 1", shd[:3]) +
              ff("TheShadowRadioShowRecreations", "The Shadow Recreations Updated 1 27", shd) +
              ff("shadowtheater", "The Shadow Theater Players", shd[:3], text="The Shadow Theater Players: "
                 "modern re-creations of the broadcasts, performed live") +
              ff("romance_librivox", "Romance of the Rose", ["1943-05-01"], colls=["librivoxaudio"]) +
              ff("OtrBlondie", "Blondie 42 Eps", [None, None, None]) +
              ff("SuspenseFinalShows", "Suspense Final Shows", ["1942-06-17", "1942-06-24", "1972-01-02"]) +
              ff("ShadowStrikes", "The Shadow Strikes Again", ["1940-01-01", "1940-01-02", "1940-01-03"]) +
              ff("Afrs117", "Afrs117-CharlieMccarthy-guestSuspense", sus[:1]) +
              ff("Bd42", "Blondie Show 42 Eps", ["1943-05-01"]) +
              ff("SuspenseDigitized", "Suspense Digitized Shows", sus[:3],
                 text="Suspense Digitized Shows, part of the Smith Library digitization project"))
folds = B.learn_folds(fold_files, regf, tdates, set())
fs = lambda k: folds.get(k, {})
check("a noisy re-upload folds into the series", (fs("suspenseradiodigitallyrestored").get("target"),
      fs("suspenseradiodigitallyrestored").get("applied")), ("suspense", True))
check("a season upload folds", fs("shadowseason1").get("applied"), True)
check("control: a re-creation named so does not fold", fs("shadowrecreationsupdated127").get("applied"), False)
check("control: a re-creation its item metadata names does not fold", fs("shadowtheaterplayers").get("applied"), False)
check("control: a LibriVox work never folds", any(k.startswith("romance") for k in folds), False)
check("control: an undated candidate never folds", (fs("blondie42eps").get("applied"), fs("blondie42eps").get("why")),
      (False, "undated: a name alone never folds"))
check("control: dates outside the target's run do not fold", fs("suspensefinalshows").get("applied"), False)
check("control: dates inside the run the target never had do not fold", fs("shadowstrikesagain").get("applied"), False)
check("an exact name past its noise folds on one shared date", fs("blondieshow42eps").get("applied"), True)
check("control: a name that only ends with the series' and one date does not fold",
      fs("afrs117charliemccarthyguestsuspense").get("applied"), False)
check("'project' in item metadata alone is not a re-creation", fs("suspensedigitizedshows").get("applied"), True)
check("control: a vetoed fold is not learned",
      "shadowseason1" in B.learn_folds(fold_files, regf, tdates, {"shadowseason1"}), False)
before = B.resolve_file(fold_files[0], regf)[0]
for k, e in folds.items():
    if e["applied"]:
        regf.add(k, e["target"], e["names"][0], "learned fold")
check("an applied fold resolves through the registry",
      (before, B.resolve_file(fold_files[0], regf)[:1]), ("suspenseradiodigitallyrestored", ("suspense",)))

# --- OTRR log matching -------------------------------------------------------------
reg2, _ = B.build_registry([{"series": "Suspense", "episodes": []}, {"series": "Escape", "episodes": []}],
                           {"10": "Suspense", "11": "Escape"}, [], {}, [])


def row(eid, idp, date, title, epnum="", secs=None, people=()):
    return {"eid": eid, "idp": idp, "program": "", "date": date, "title": title, "epnum": epnum,
            "files": [{"seconds": str(secs)}] if secs else [], "people": list(people), "exists": True}


def rec(key, date, title, num=None, length=1800.0, ds="filename"):
    return {"key": key, "date": date, "title": title, "title0": title, "num": num, "num0": num, "length": length,
            "date_source": ds if date else None, "orow": None, "idt": {}, "decade": None}


rows = [row("1", "10", "1942-06-17", "The Burning Court", "1", 1790, [{"id": "9", "name": "Charles Ruggles", "role": "cast"}]),
        row("2", "10", "1942-06-24", "Wanted, Single Woman", "2", 1790),
        row("3", "10", "1942-07-01", "Road to Freedom", "3", 600),
        row("4", "10", "1942-07-08", "Cabin B-13", "4"),
        row("5", "10", "1942-07-15", "Wraith", "5"),
        row("6", "11", "1950-01-01", "Wanted, Single Woman")]       # Escape's log has the title too
# five dated files in Suspense whose own titles agree with the log -> titles may date others
trusted = [rec("suspense", r["date"], r["title"]) for r in rows if r["idp"] == "10"]
r1 = rec("suspense", "1942-06-17", None)
r2 = rec("suspense", "1942-07-01", "Road to Freedom", length=1800)      # the log's copy is 600 s
r3 = rec("suspense", "1942-07-08", "The Hitch-Hiker")                    # the log says Cabin B-13
r4 = rec("suspense", None, "Wanted, Single Woman")
r5 = rec("escape", None, "Wanted, Single Woman")                         # untrusted series
stats = collections.Counter()
B.match_logs(trusted + [r1, r2, r3, r4, r5], rows, reg2, {}, stats)
check("series + date fills the title", r1["title"], "The Burning Court")
check("series + date fills the number", r1["num"], 1)
check("series + date carries the credits", (r1["orow"] or {}).get("people", [{}])[0].get("name"), "Charles Ruggles")
check("series + date is duration verified", r1["idt"].get("otrr_match"), "series_date:duration_verified")
check("control: a copy at 3x the log's length is not matched", r2["orow"], None)
check("control: a conflicting title is not overwritten", r3["title"], "The Hitch-Hiker")
check("series + title dates an undated file", (r4["date"], r4["date_source"]), ("1942-06-24", "otrr_title"))
check("control: title -> date in a series never checked", r5["date"], None)

# number -> date only where numbers have been seen to agree
nums = [rec("suspense", r["date"], None, num=int(r["epnum"])) for r in rows if r["epnum"]]
u = rec("suspense", None, None, num=3)
stats = collections.Counter()
B.match_logs(nums + [u], rows, reg2, {}, stats)
check("number -> date in a series whose numbers agree", u["date"], "1942-07-01")
bad = [rec("suspense", r["date"], None, num=int(r["epnum"]) + 1) for r in rows if r["epnum"]]
u2 = rec("suspense", None, None, num=3)
B.match_logs(bad + [u2], rows, reg2, {}, collections.Counter())
check("control: number -> date where numbers disagree", u2["date"], None)

# --- text dates --------------------------------------------------------------------
check("day month year", P.parse_text_date("Sunday, 27 August 1944"), "1944-08-27")
check("month day, year", P.parse_text_date("Louella Parsons - November 9, 1947"), "1947-11-09")
check("control: a month and year is not a date", P.parse_text_date("May 1944"), None)
check("control: a modern date is not a broadcast date here", P.parse_text_date("20 August 2023"), None)

# --- content kinds -----------------------------------------------------------------
check("scripture", P.content_kind("1 Chronicles 01", 276)[0], "scripture")
check("commercial record",
      P.content_kind("Jim Davidson & His ABC Dance Orchestra - Faithful Forever (1940)", 168)[0], "music")
check("commercial spot", P.content_kind("VintageCommercialsAlkaSeltzer", 117)[0], "commercial")
check("podcast item", P.content_kind("rdsh032", 2194, "Retro Radio Show", ["podcasts"])[0], "podcast")
check("control: a podcast-collection file of a known program is radio",
      P.content_kind("137 Paradise Regained", 1836, "MINDWEBS", ["podcasts"], known_series=True)[0], None)
check("control: a long file in a music collection is radio",
      P.content_kind("War of the Worlds Special Part 5", 3560, "", ["audio_music"])[0], None)
check("control: a half-hour broadcast with 'Show' is not a spot",
      P.content_kind("The Jack Benny Show 1945 Promo Special", 1800)[0], None)
check("scripture needs an upload of many", B.SCRIPTURE_ITEM_FLOOR >= 10, True)

# --- the UIUC finding aid ----------------------------------------------------------
html = """<dt class='faitem'><a name="id116697"></a>Item 7A: U.S. Objectives in Korea, 9/1/1950</dt>
<dd class='faitemcontent'>Speaker: Truman, Harry S.</dd>
<dd class='faitemcontent'>Filename: UIUC_Archives_1306005_0007_A</dd>
<dt class='faitem'><a name="id116725"></a>Item 21A/B: What the University Means, 2/5/1951</dt>
<dd class='faitemcontent'>Program: Farm and Home Week</dd>
<dd class='faitemcontent'>Filename: UIUC_Archives_1306005_0021_A</dd>
<dd class='faitemcontent'>Filename: UIUC_Archives_1306005_0021_B</dd>
<dt class='faitem'><a name="id1"></a>Item 1B: BBC London Column #337</dt>
<dd class='faitemcontent'>Filename: UIUC_Archives_1306005_0001_B</dd>
</dl>"""
u = P.parse_uiuc_findingaid(html)
check("finding aid: title and date", (u["UIUC_Archives_1306005_0007_A"]["title"], u["UIUC_Archives_1306005_0007_A"]["date"]),
      ("U.S. Objectives in Korea", "1950-09-01"))
check("finding aid: one entry, two sides", u.get("UIUC_Archives_1306005_0021_B", {}).get("program"), "Farm and Home Week")
check("control: finding aid entry with no date", u["UIUC_Archives_1306005_0001_B"]["date"], None)

# --- the default copy (catalog DECISIONS 007) -------------------------------------
def copy(name, length, variant=None, otrr=False, kbps=64):
    return {"name": name, "length_s": length, "variant": variant, "otrr": otrr, "kbps": kbps}
got = [r["name"] for r in B.order_recordings([copy("afrs", 1740, "AFRS", kbps=128), copy("fragment", 463),
                                               copy("domestic", 1720), copy("domestic-otrr", 1710, otrr=True, kbps=32)])]
check("default copy: domestic, OTRR first, then AFRS, fragment last", got,
      ["domestic-otrr", "domestic", "afrs", "fragment"])
check("control: bitrate never outranks the domestic copy",
      B.order_recordings([copy("afrs", 1740, "AFRS", kbps=256), copy("domestic", 1740, kbps=32)])[0]["name"], "domestic")

# CT-16: Apple's players do not open Ogg or Opus, so an MP3 copy leads whatever its bitrate.
check("default copy: an MP3 leads an Ogg or Opus copy of higher bitrate",
      [r["name"] for r in B.order_recordings([dict(copy("o", 1740, kbps=160), format="Ogg Vorbis"),
                                              dict(copy("p", 1740, kbps=128), format="Opus"),
                                              dict(copy("m", 1740, kbps=64), format="VBR MP3")])], ["m", "o", "p"])
check("control: an Ogg copy still leads when it is the only complete one",
      [r["name"] for r in B.order_recordings([dict(copy("o", 1740), format="Ogg Vorbis"),
                                              dict(copy("m", 400), format="VBR MP3")])], ["o", "m"])

# CT-16: archive.org keeps an Ogg derivative after its uploaded file is renamed; it is the served file again, not an
# episode (TheBeulahShow_201606: "1954-01-04 ... .ogg" derived from "1954-02-16 ... .mp3").
def af(name, fmt, source="original", original=None):
    return {"name": name, "format": fmt, "source": source, "original": original, "size": "6000000", "length": "855.95"}
def names(files):
    stale = B.stale_leftovers(files)
    return sorted(f["name"] for f in B.pick_files(files) if f["name"] not in stale)
check("stale derivative: an Ogg of a differently named served MP3 is not an episode",
      names([af("1954-02-16 - Part 2.mp3", "VBR MP3"),
             af("1954-01-04 - Part 1.ogg", "Ogg Vorbis", "derivative", "1954-02-16 - Part 2.mp3")]),
      ["1954-02-16 - Part 2.mp3"])
check("stale derivative: Opus, and a name that differs only in case",
      names([af("episode13.mp3", "VBR MP3"), af("Episode13.opus", "Opus", "derivative", "episode13.mp3")]),
      ["episode13.mp3"])
check("control: an Ogg whose original is not in the item stays",
      names([af("a.mp3", "VBR MP3"), af("b.ogg", "Ogg Vorbis", "derivative", "gone.mp3")]), ["a.mp3", "b.ogg"])
check("control: an Ogg of a FLAC, which is not served, stays",
      names([af("disc.flac", "Flac"), af("side1.ogg", "Ogg Vorbis", "derivative", "disc.flac")]), ["side1.ogg"])
check("control: an uploaded Ogg stays", names([af("a.mp3", "VBR MP3"), af("b.ogg", "Ogg Vorbis", "original", "a.mp3")]),
      ["a.mp3", "b.ogg"])
# The leftovers leave after the series-level judgements, which count every file an item holds (SF68).
def ep(i, *recs):
    return {"id": i, "recordings": [{"stale": x} for x in recs]}
eps = {e["id"]: e for e in (ep("a|1", True), ep("a|2", True, False), ep("b|1", True), ep("c|1"))}
series = {"a": [eps["a|1"], eps["a|2"]], "b": [eps["b|1"]], "c": [eps["c|1"]]}
B.drop_leftovers(eps, series)
check("leftovers: an episode that was only leftovers goes, with its empty series",
      (sorted(eps), sorted(series), len(eps["a|2"]["recordings"])), (["a|2", "c|1"], ["a", "c"], 1))

# A compilation file is not a copy of one episode (Q1, 2026-10-29): five serial parts in one 73-minute file.
arc = [copy("a", 875, otrr=True), copy("b", 875), copy("c", 4365, kbps=320), copy("d", 877)]
check("overlong: a copy 5x the median of 4 is dropped", sorted(r["name"] for r in B.order_recordings(arc)), ["a", "b", "d"])
two = [copy("short", 875), copy("long", 4365)]
check("control: with two copies nothing is called overlong", len(B.order_recordings(two)), 2)
check("control: 2x the median stays", len(B.order_recordings([copy("a", 900), copy("b", 900), copy("c", 1800)])), 3)

# A length the size cannot hold (Space Patrol 1952-10-04: 107,185.94 s in 4.1 MB) is unmeasured.
bad = {"name": "x.mp3", "format": "VBR MP3", "size": "4104364", "length": "107185.94"}
ogg = {"name": "x.ogg", "format": "Ogg Vorbis", "size": "4096871", "length": "451.71"}
check("length: an impossible length takes the derivative's measured one", B.sane_length(bad, [ogg])["length"], "451.71")
check("length: with no good derivative it is left empty", B.sane_length(bad, [])["length"], "")
good = {"name": "y.mp3", "format": "VBR MP3", "size": "11048085", "length": "456.72"}
check("control: a plausible length is untouched", B.sane_length(good, [ogg]), good)
check("control: no size, no judgement", B.sane_length({"length": "99999"}, [ogg])["length"], "99999")

print(f"{ran - failed}/{ran} passed")
sys.exit(1 if failed else 0)
