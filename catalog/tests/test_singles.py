"""A single recording is a recording, not a show; it joins its program only on the program's own evidence (catalog
DECISIONS 053, CT-01, CT-05, CT-12).

    python3 tests/test_singles.py
    PROJECTION=out/publish/ear-drama.sqlite SOURCE=out/radio-catalog.sqlite python3 tests/test_singles.py

Fixtures prove each class and its refusal; tests never pin catalog contents. The guard over a real build asks the
same questions of what it serves: no upload-named single that a program source's record of its night names, no
undated bag piece served, and no two served series of one name from one split.
"""
import json
import os
import sqlite3
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "tools"))
import build_projection as BP
import display_text as DT

ran = failed = 0


def check(name, got, want):
    global ran, failed
    ran += 1
    if got != want:
        failed += 1
        print(f"FAIL {name}: got {got!r}, want {want!r}")


# ---- fold: a program source's record of the same night names the single's broadcast ----
W = {"1944-02-01": [("everythingfortheboys", "Lost Horizon", "goldin:1")],
     "1949-01-01": [("lonewolf", "The Golden Santa", "otrr"), ("whistler", "The Golden Santa", "goldin:2")],
     "1950-04-04": [("adventuresofphilipmarlowe", "Man on the Roof", "goldin:3")],
     "1947-10-31": [("artbakersnotebook", "Halloween Party", "haendiges")],
     "1944-06-05": [("luxradiotheater", "Jane Eyre", "goldin:6")],
     "1952-03-04": [("mrandmrsnorth", "Hall", "goldin:7")],
     "1946-03-22": [("adventuretrails", "Stampede", "goldin:5")]}
S = {"afrs003everythingfortheboys": ("1944-02-01", ["Lost Horizon", "AFRS - 003 -Everything For The Boys",
                                                    "AFRS - 003 -Everything for the Boys"]),
     "adventuresofthelonewolf": ("1949-01-01", ["The Golden Santa", None, "The Adventures of the Lone Wolf"]),
     "advofphilipmarlow": ("1950-04-04", ["Adv of Philip Marlow, April 4, 1950", "Man on the Roof", "Adv of Philip Marlow"]),
     "halloweenparty": ("1947-10-31", ["Halloween Party - Side 1", None, "Halloween Party Telegraph Bingham Canyon Utah"]),
     "junelux": ("1944-06-05", ["Lux Radio Jane Eyre", None, "June Lux Radio Jane Eyre"]),
     "hallow": ("1952-03-04", ["Hall", None, "Hall"]),
     "adventuretrails": ("1946-03-22", ["Stampede", None, "Adventure Trails"]),
     "nonight": ("1951-01-01", ["Man on the Roof", None, "No Night"])}
PROGRAMS = {"artbakersnotebook": "Art Bakers Notebook", "luxradiotheater": "Lux Radio Theater",
            "everythingfortheboys": "Everything for the Boys", "adventuresofphilipmarlowe": "The Adventures of Philip Marlowe"}
got = DT.witnessed_singles(S, W, PROGRAMS)
check("fold: the night's record names this title under one program", got.get("afrs003everythingfortheboys"),
      ("everythingfortheboys", "goldin:1"))
check("fold: the research title carries the witnessed title when the shown one was composed from the date",
      got.get("advofphilipmarlow"), ("adventuresofphilipmarlowe", "goldin:3"))
check("control: two programs witnessed that night with that title: neither", "adventuresofthelonewolf" in got, False)
check("fold: the witnessed title ends the single's text, which names the program (Lux)", got.get("junelux"),
      ("luxradiotheater", "goldin:6"))
check("control: a witnessed title only begins a text that never names the program (a home disc)",
      "halloweenparty" in got, False)
check("control: a witness title under six letters names nothing", "hallow" in got, False)
check("control: a record filed under the single itself says it is its own program", "adventuretrails" in got, False)
check("control: no record of that night: a name alone never folds", "nonight" in got, False)
check("witness_key drops an article and punctuation", DT.witness_key("The Man on the Roof!"), "manontheroof")

# ---- bag pieces: an undated recording a grab bag's item filed as a series of its own ----
rows = [("a|1", "oneoff", None), ("b|1", "dated", "1942-06-28"), ("c|1", "bagpiece", None), ("d|1", "show", None),
        ("d|2", "show", "1940-01-08"), ("e|1", "registered", None), ("f|1", "datedbag", "1942-10-25")]
rows += [(f"o{i}|1", f"other{i}", "1943-01-01") for i in range(4)]
items = {"a|1": "oneoff-item", "b|1": "acc", "c|1": "acc", "d|1": "acc", "d|2": "acc", "e|1": "acc",
         "f|1": "acc", **{f"o{i}|1": "acc" for i in range(4)}}
check("bag piece: one undated recording, no program source, its item filed under five or more series",
      DT.bag_pieces(rows, items, {"registered"}, 5), {"bagpiece"})
check("control: under five series the item is no bag", DT.bag_pieces(rows[:5], items, {"registered"}, 5), set())

# ---- one name, one key: productions a split finds under one name stay one show ----
used = {"lightsout", "chanduthemagician", "sherlockholmes", "newadventuresofsherlockholmes", "tarzan"}
check("one name: Lights Out's 1936-43 and 1945-47 runs share the key (no lightsout1945)",
      BP.unit_keys("lightsout", [("Lights Out", ["1937-03-10"], "1936-06-17"), ("Lights Out", ["1945-09-01"], "1945-06-28"),
                                 ("Lights Out", [None], None)], 0, set(used)), ["lightsout"] * 3)
check("one name: Stanley's Sherlock Holmes and the registry's remainder are one key",
      BP.unit_keys("newadventuresofsherlockholmes", [("The New Adventures of Sherlock Holmes", ["1940-01-01"], "1939-10-02"),
                                                     ("Sherlock Holmes", ["1948-01-01"], "1947-09-28"),
                                                     ("Sherlock Holmes", [None], None)], 0, set(used)),
      ["newadventuresofsherlockholmes", "sherlockholmes1947", "sherlockholmes1947"])
check("control: another name is another program and takes its own key (Tarzan of the Apes)",
      BP.unit_keys("tarzan", [("Tarzan", ["1951-01-04"], "1951-01-04"), ("Tarzan of the Apes", ["1932-09-12"], "1932-09-12")],
                   0, set(used)), ["tarzan", "tarzanoftheapes"])

# ---- compilations: a series of other shows' broadcasts is not a production (DECISIONS 054, CT-12) ----
shown = {"suspense": "Suspense", "thewhistler": "The Whistler", "box13": "Box 13", "philovance": "Philo Vance",
         "relicshow": "Relic Radio Show", "othello": "Othello", "othelloacts": "Othello Johnson Holm", "librivox1": "Monologues vol. 1",
         "oneprogram": "Mixed Bag", "fewprograms": "Mostly Itself"}
T = {"suspense": [f"Suspense {i}" for i in range(8)], "thewhistler": [f"Whistler {i}" for i in range(8)],
     "box13": [f"Box 13 Show {i}" for i in range(8)], "philovance": [f"Philo Vance Case {i}" for i in range(8)],
     "relicshow": ["Suspense - The Dunes", "Suspense - Fire", "The Whistler - Rain", "The Whistler - Dark", "Box 13 - Kill",
                   "Box 13 - Mask", "Philo Vance - Cane", "Plain Title 1", "Plain Title 2", "Plain Title 3"],
     "othello": [f"Othello Act {i}" for i in range(8)], "othelloacts": [f"Othello Act {i}" for i in range(6)],
     "librivox1": ["Hamlet speech", "Hamlet again", "Othello soliloquy", "Box 13 recital", "Suspense monologue"],
     "oneprogram": ["Suspense A", "Suspense B", "Suspense C", "Suspense D", "Suspense E", "Suspense F"],
     "fewprograms": ["Suspense A", "The Whistler B", "Mostly Itself 1", "Mostly Itself 2", "Mostly Itself 3", "Mostly Itself 4",
                     "Mostly Itself 5", "Mostly Itself 6", "Mostly Itself 7"]}
found = DT.compilations(T, shown)
check("compilation: titles opening with three other shows' names, in a third of them", sorted(found), ["relicshow"])
check("compilation: the programs it names are recorded", sorted(found.get("relicshow", {})), ["box13", "philovance", "suspense", "thewhistler"])
check("control: a series named for the program its titles open with is that program, not a compilation", "othelloacts" in found, False)
check("control: a LibriVox volume collects its readers' pieces, a compilation by no one", "librivox1" in found, False)
check("control: titles that open with one other show are a show's copies, not a compilation", "oneprogram" in found, False)
check("control: two other shows in a few titles are below the line", "fewprograms" in found, False)
check("control: a show under five episodes is never judged", DT.compilations({"x": T["relicshow"][:4], **T}, {**shown, "x": "X"}).get("x"), None)

# ---- the guard over a real build ----
real = os.environ.get("PROJECTION") or os.path.join(os.path.dirname(__file__), "..", "out", "publish", "ear-drama.sqlite")
src_db = os.environ.get("SOURCE") or os.path.join(os.path.dirname(__file__), "..", "out", "radio-catalog.sqlite")
if os.path.exists(real) and os.path.exists(src_db):
    d = sqlite3.connect(f"file:{real}?mode=ro", uri=True)
    s = sqlite3.connect(f"file:{src_db}?mode=ro", uri=True)
    names = dict(d.execute("SELECT key, name FROM series"))
    n_eps = dict(d.execute("SELECT key, episodes FROM series"))
    own = {k for (k,) in s.execute("SELECT key FROM series WHERE COALESCE(in_spine, 0) = 0 AND otrr_programs IS NULL "
                                   "AND COALESCE(is_librivox, 0) = 0")}
    programs = (set(n_eps) - own) | set(DT.program_witnesses(s))
    rows = list(d.execute("SELECT id, series_key, air_date FROM episodes"))
    first = dict(d.execute("SELECT episode_id, archive_id FROM recordings WHERE rank = 0"))
    check("guard: no undated piece of a grab bag is served",
          sorted(DT.bag_pieces(rows, first, programs, BP.RA.BAG_FEEDS))[:6], [])
    texts = {}
    for eid, k, air, title, raw in d.execute("SELECT id, series_key, air_date, title, raw_title FROM episodes"):
        if n_eps.get(k) == 1 and k in own and air and DT.FULL_DATE.match(air):
            texts[k] = (air, [title, raw, names.get(k)])
    nights = {a for a, _t in texts.values()}
    witnesses = {}
    for k, air, title, src in list(s.execute("SELECT series_key, air_date, title, 'goldin' FROM goldin_records "
                                             "WHERE series_key IS NOT NULL AND title IS NOT NULL")) + list(s.execute(
            "SELECT series_key, air_date, title, source FROM episode_witnesses WHERE series_key IS NOT NULL "
            "AND title IS NOT NULL")):
        if k in n_eps and air in nights:
            witnesses.setdefault(air, []).append((k, title, src))
    left = DT.witnessed_singles(texts, witnesses, names)
    check("guard: no served single is a broadcast a program source's record of its night names",
          sorted(left.items())[:6], [])
    try:
        detail = json.load(open(os.path.join(os.path.dirname(os.path.abspath(real)), "display_text.json")))
    except (OSError, ValueError):
        detail = {}
    split = (detail.get("folded") or {}).get("split") or {}
    twice = []
    for p, units in sorted(split.items()):
        by = {}
        for k in sorted({p} | {u["key"] for u in units}):
            if k in names:
                by.setdefault(tuple(DT.name_tokens(names[k])), []).append(k)
        twice += [tuple(ks) for ks in by.values() if len(ks) > 1]
    check("guard: no split leaves two served series of one name", twice[:6], [])
    titles_of = {}
    for k, title in d.execute("SELECT series_key, title FROM episodes"):
        titles_of.setdefault(k, []).append(title)
    check("guard: no served series is a compilation of other shows", sorted(DT.compilations(titles_of, names))[:6], [])
elif os.environ.get("PROJECTION"):
    check("the build named by PROJECTION and SOURCE exists", False, True)
else:
    print("  SKIP  guard: no build at out/publish/ear-drama.sqlite and out/radio-catalog.sqlite (name them)")

print(f"{ran - failed}/{ran} passed")
sys.exit(1 if failed else 0)
