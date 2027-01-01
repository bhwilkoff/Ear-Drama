"""The served projection (tools/build_projection.py) against docs/CATALOG-CONTRACT.md.

    python3 tests/test_projection.py
A fixture database proves each rule and its broken control; when
out/publish/ear-drama.sqlite exists, the contract's checks also run over every
row of the real artifact (a contract is a test, not a docstring).
"""
import json
import os
import sqlite3
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "tools"))
import build_projection as B
import genres as G
import art_policy as AP
import sponsors as SP
import broadcast as BR
from sort_name import sort_name

ran = failed = 0


def check(name, got, want):
    global ran, failed
    ran += 1
    if got != want:
        failed += 1
        print(f"FAIL {name}: got {got!r}, want {want!r}")


check("a real day is kept", B.real_date("1944-02-29"), "1944-02-29")
check("a day the calendar lacks is no date", B.real_date("1939-02-29"), None)
check("no date stays none", B.real_date(None), None)


def fixture(path):
    d = sqlite3.connect(path)
    d.executescript("""
    CREATE TABLE series (key, name, genre, genres_otrr, is_librivox, first_date, last_date, networks);
    CREATE TABLE episodes (id, series_key, air_date, date_source, num, title, aka, state, rec_bucket, work_bucket,
        no_recommend, network, network_source, has_transcript);
    CREATE TABLE recordings (episode_id, rank, archive_id, file, format, kbps, length_s, variant, partial);
    CREATE TABLE episode_credits (episode_id, person_id, name, role, character);
    CREATE TABLE people (id, name, birth, death);
    """)
    d.executemany("INSERT INTO series VALUES (?,?,?,?,?,?,?,?)", [
        ("suspense", "Suspense", "OTR-Thriller", '["Mystery", "Suspense", "Anthology"]', 0, "1942-06-17", "1962-09-30", None),
        ("shadow", "The Shadow", "OTR-Detective", None, 0, "1937-09-26", "1954-12-26", None),
        ("hoorspel", "Een Hoorspel", None, None, 0, "1960-01-01", "1960-12-31", None),
        ("bare", "Bare", None, None, 0, "1960-01-01", "1960-12-31", None)])
    d.executemany("INSERT INTO episodes VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)", [
        ("suspense|1943-05-25", "suspense", "1943-05-25", "filename", 46, "Sorry, Wrong Number", None,
         "keep_unclaimed", "rec_orphan_unclaimed", "work_none_found", None, "CBS", "otrr", 0),
        ("suspense|1949-09-15", "suspense", "1949-09-15", "filename", 300, "The Night Reveals", None,
         "keep_clean", "rec_pd_published_age", "work_none_found", None, None, None, 0),
        ("shadow|1938-01-02", "shadow", "1938-01-02", "filename", 15, "The Silent Avenger", None,
         "hide_claim", "rec_rights_holder_claim", "work_none_found", None, None, None, 0),
        ("hoorspel|1960-01-01", "hoorspel", "1960-01-01", "filename", 1, "Deel 1", None,
         "keep_clean", "rec_pd_published_age", "work_none_found", None, "CBS", "otrr", 0),
        ("bare|1960-01-01", "bare", "1960-01-01", "filename", 1, "Deel 1", None,
         "keep_clean", "rec_pd_published_age", "work_none_found", None, "NBC", "otrr", 0),
        ("bare|1943-05-25", "bare", "1943-05-25", "filename", 2, "Other night", None,
         "keep_clean", "rec_pd_published_age", "work_none_found", None, "ABC", "otrr", 0)])
    d.executemany("INSERT INTO recordings VALUES (?,?,?,?,?,?,?,?,?)", [
        ("suspense|1943-05-25", 0, "OTRR_Suspense_Singles", "Suspense 43-05-25 Sorry, Wrong Number.mp3",
         "VBR MP3", 64, 1740.0, None, 0),
        ("suspense|1943-05-25", 1, "afrs_set", "Suspense AFRS #12.mp3", "VBR MP3", 128, 1735.0, "AFRS", 0),
        ("suspense|1949-09-15", 0, "susp49", "Café Night/1949.mp3", "VBR MP3", 64, 1700.0, None, 0),
        ("shadow|1938-01-02", 0, "shadow38", "shadow.mp3", "VBR MP3", 64, 1700.0, None, 0),
        ("hoorspel|1960-01-01", 0, "hoor1", "a.mp3", "VBR MP3", 64, 1700.0, None, 0),
        ("bare|1960-01-01", 0, "bare1", "b.mp3", "VBR MP3", 64, 0.0, None, 0),
        ("bare|1943-05-25", 0, "bare2", "c.mp3", "VBR MP3", 64, 1700.0, None, 0)])
    d.executemany("INSERT INTO episode_credits VALUES (?,?,?,?,?)", [
        ("suspense|1943-05-25", "p1", "Agnes Moorehead", "cast", "Mrs. Stevenson"),
        ("shadow|1938-01-02", "p2", "Orson Welles", "cast", "Lamont Cranston"),
        ("suspense|1943-05-25", "p3", "Ken Niles", "announcer", None),
        ("suspense|1943-05-25", "p4", "Lud Gluskin", "conductor", None),
        ("bare|1943-05-25", "p3", "Ken Niles", "cast", None),
        ("bare|1943-05-25", "p3", "Ken Niles", "narrator", None),
        ("bare|1960-01-01", "p3", "Ken Niles", "announcer", None)])
    d.executemany("INSERT INTO people VALUES (?,?,?,?)", [("p1", "Agnes Moorehead", "1900", "1974"),
                                                         ("p2", "Orson Welles", "1915", "1985"),
                                                         ("p3", "Ken Niles", None, None),
                                                         ("p4", "Lud Gluskin", None, None)])
    d.execute("CREATE TABLE series_genre (series_key, genre, source, evidence, items)")
    d.execute("INSERT INTO series_genre VALUES ('hoorspel', 'drama', 'archive.org', '{\"subject:hoorspel\": 1}', 1)")
    d.execute("INSERT INTO series_genre VALUES ('suspense', 'comedy', 'archive.org', '{}', 1)")
    d.execute("CREATE TABLE sponsors (series_key, otrr_idp, sponsor, start, end, source)")
    d.executemany("INSERT INTO sponsors VALUES (?,?,?,?,?,?)", [
        ("suspense", "1", "Roma Wines", "1943-01-01", "1943-12-31", "x"),
        ("suspense", "1", "Autolite", "1948-01-01", "", "x"),
        ("suspense", "1", "Sustained", "1949-01-01", "1949-12-31", "x"),
        ("suspense", "1", "Undated Soap", "", "", "x")])
    d.execute("CREATE TABLE program_runs (series_key, otrr_idp, network, country, start, end, day, time, "
              "length_min, sponsor, source)")
    d.executemany("INSERT INTO program_runs VALUES (?,?,?,?,?,?,?,?,?,?,?)", [
        ("suspense", "1", "CBS", "USA", "1943-01-01", "1943-12-31", "Tu", "10:00 PM", 30, "Roma Wines", "x"),
        ("suspense", "1", "CBS", "USA", "1949-01-01", "1949-12-31", "Th", "9:00 PM", 30, "Sustained", "x")])
    d.commit()
    d.close()



# CT-05: the broadcasts the evidence does not place stay in their show; they never become a second "Lights Out".
_s = sqlite3.connect(":memory:")
_s.executescript("CREATE TABLE episode_credits (episode_id); CREATE TABLE series (key);")
_s.execute("INSERT INTO series VALUES ('lo')")
_saved = (B.production_inputs, B.DT.productions)
B.production_inputs = lambda *a, **k: {"lo": ({"e1": ("1934-01-01", "A"), "e2": ("1935-01-01", "B"), "e9": (None, "C")},
                                              {}, [], [], {}, "Lights Out")}
B.DT.productions = lambda *a: ([{"names": {"Lights Out": 2}, "eps": ["e1", "e2"], "first": "1934", "last": "1935"}], ["e9"])
_names = {"lo": "Lights Out"}
_moved, _rep = B.split_productions(_s, {"lo": [("e1", None, None, None), ("e2", None, None, None), ("e9", None, None, None)]},
                                   {"e1", "e2", "e9"}, {}, {"lo": {"bag": False, "librivox": False}}, _names, None)
B.production_inputs, B.DT.productions = _saved
check("CT-05: an undated remainder with the show's own name stays in the show", (_moved, sorted(_names)), ({}, ["lo"]))

# --- CT-13: one credit per person -------------------------------------------------
check("credits: a cast row and a note on the part are one cast credit with the character",
      B.collapse_credits([("p", "Bert Gordon", "cast", None), ("p", "Bert Gordon", None, "The Mad Russian")]),
      [("p", "Bert Gordon", "cast", "The Mad Russian")])
check("credits: the same two rows the other way round are the same credit",
      B.collapse_credits([("p", "Bert Gordon", None, "The Mad Russian"), ("p", "Bert Gordon", "cast", None)]),
      [("p", "Bert Gordon", "cast", "The Mad Russian")])
check("credits: one name under two person ids with one role is one credit",
      B.collapse_credits([("a", "Joe Louis", "cast", None), ("b", "Joe Louis", "cast", None)]), [("a", "Joe Louis", "cast", None)])
check("credits: control: a writer who also directed keeps both roles",
      B.collapse_credits([("c", "Ann", "writer", None), ("c", "Ann", "director", None)]), [("c", "Ann", "writer", None), ("c", "Ann", "director", None)])
check("credits: control: two people of one name in different roles stay two",
      B.collapse_credits([("a", "Pat Smith", "cast", None), ("b", "Pat Smith", "writer", None)]),
      [("a", "Pat Smith", "cast", None), ("b", "Pat Smith", "writer", None)])
check("credits: control: two characters played by one person are two credits",
      B.collapse_credits([("p", "Ann", "cast", "Ma"), ("p", "Ann", "cast", "Pa")]), [("p", "Ann", "cast", "Ma"), ("p", "Ann", "cast", "Pa")])

# --- pure functions --------------------------------------------------------------
check("year_counts: per year from the first to the last", B.year_counts(["1940-01-01", "1942-05-01", "1940-02-02"]),
      "1940,2,0,1")
check("control: undated episodes have no histogram", B.year_counts([None, None]), None)
check("season: fall opens a season", B.season("1949-10-06"), "1949-50")
check("season: spring closes the season before", B.season("1950-04-13"), "1949-50")
check("season: September is the first month", B.season("1949-09-01"), "1949-50")
check("season: summer belongs to the season before", B.season("1950-08-31"), "1949-50")
check("season: century turn", B.season("1999-12-01"), "1999-00")
check("control: an undated episode has no season", B.season(None), None)
import datetime as _dt
from audit_audio_rights import pd_published_year as _pd
check("the published-age line names the year the rule frees through",
      B.rights_lines(_dt.date(2027, 1, 1))["rec_pd_published_age"], "Published before 1927")
check("control: the rule frees through 1925 in 2026", _pd(_dt.date(2026, 6, 1)), 1925)
check("control: and through 1926 in 2027", _pd(_dt.date(2027, 1, 1)), 1926)
check("url: spaces, commas, and the path survive",
      B.download_url("OTRR_Suspense_Singles", "Suspense 43-05-25 Sorry, Wrong Number.mp3"),
      "https://archive.org/download/OTRR_Suspense_Singles/Suspense%2043-05-25%20Sorry%2C%20Wrong%20Number.mp3")
check("url: non-ASCII and folders", B.download_url("susp49", "Café Night/1949.mp3"),
      "https://archive.org/download/susp49/Caf%C3%A9%20Night/1949.mp3")
check("control: '#' and '?' cannot cut the path short", B.download_url("a", "x#1?.mp3"),
      "https://archive.org/download/a/x%231%3F.mp3")


# The documented same-day query (contract section 3.3b): the episode ids on an air date, network
# first (unknown last), no time of day being known. A client runs it; the projection stores nothing.
SAME_DAY = ("SELECT id FROM episodes WHERE air_date = ? AND id != ? "
            "ORDER BY network IS NULL, network, series_key, id LIMIT ?")

CONTRACT = {
    "every episode is clean or unclaimed": "SELECT COUNT(*) FROM episodes WHERE rights NOT IN ('clean','unclaimed')",
    "every episode has exactly one rank-0 copy": "SELECT COUNT(*) FROM episodes e WHERE (SELECT COUNT(*) FROM "
        "recordings r WHERE r.episode_id = e.id AND r.rank = 0) != 1",
    "no URL holds a raw space": "SELECT COUNT(*) FROM recordings WHERE url LIKE '% %'",
    "every URL names a file, never an item folder": "SELECT COUNT(*) FROM recordings WHERE url LIKE '%/'",
    "every series row is served and counted right": "SELECT COUNT(*) FROM series s WHERE episodes != "
        "(SELECT COUNT(*) FROM episodes e WHERE e.series_key = s.key)",
    "no recording without its episode": "SELECT COUNT(*) FROM recordings r WHERE NOT EXISTS "
        "(SELECT 1 FROM episodes e WHERE e.id = r.episode_id)",
    "loudness comes as a pair": "SELECT COUNT(*) FROM episodes WHERE (loudness_i IS NULL) != (loudness_tp IS NULL)",
    "no implausible loudness is published": "SELECT COUNT(*) FROM episodes WHERE loudness_i IS NOT NULL AND "
        "(loudness_i > -5 OR loudness_i < -45 OR loudness_tp > 6)",
    "gain_db stays empty (the target lives in clients)": "SELECT COUNT(*) FROM episodes WHERE gain_db IS NOT NULL",
    "a sponsor needs a full air date and is never a non-sponsor marker": "SELECT COUNT(*) FROM episodes WHERE "
        "sponsor IS NOT NULL AND (LENGTH(air_date) != 10 OR LOWER(sponsor) IN ('sustained','multi','syndicated','unknown','none'))",
    "an hour needs a full air date and is HH:MM; sustaining is 1 and unsponsored": "SELECT COUNT(*) FROM episodes "
        "WHERE (air_time IS NOT NULL AND (LENGTH(air_date) != 10 OR air_time NOT GLOB '[0-2][0-9]:[0-5][0-9]')) OR "
        "(air_minutes IS NOT NULL AND air_time IS NULL) OR "
        "(sustaining IS NOT NULL AND (sustaining != 1 OR sponsor IS NOT NULL OR LENGTH(air_date) != 10)) OR "
        "(recording_kind IS NOT NULL AND recording_kind NOT IN ('audition','rehearsal'))",
    "a genre is one of the eight and names the source that placed it": "SELECT COUNT(*) FROM series WHERE "
        "(genre IS NULL) != (genre_source IS NULL) OR genre NOT IN ('drama','mystery','scifi','western','comedy',"
        "'news','documentary','serial')",
    "every voice is a served person, named as in people": "SELECT COUNT(*) FROM voices v LEFT JOIN people p "
        "ON p.id = v.person_id WHERE p.id IS NULL OR p.name != v.name OR v.episodes < 1",
    "voices are ranked most heard first": "SELECT COUNT(*) FROM voices a JOIN voices b ON b.rank = a.rank + 1 "
        "WHERE b.episodes > a.episodes",
    "a voice's portrait is its person's": "SELECT COUNT(*) FROM voices v JOIN people p ON p.id = v.person_id "
        "WHERE v.portrait IS NOT p.portrait",
    "a published grade stays inside the grammar's limits (k over 1 and at most 1.6, two numbers)": "SELECT COUNT(*) "
        "FROM art WHERE grade IS NOT NULL AND (grade NOT GLOB '*[0-9],*[0-9]' OR "
        "CAST(substr(grade, 1, instr(grade, ',') - 1) AS REAL) <= 1.0 OR "
        "CAST(substr(grade, 1, instr(grade, ',') - 1) AS REAL) > 1.6)",
    "a shown transcript has its URL, and only a shown one": "SELECT COUNT(*) FROM episodes WHERE "
        "(has_transcript = 1) != (transcript_url IS NOT NULL)",
}

runs = {"s": [("1943-01-01", "1943-12-31", False, "A"), ("1948-01-01", "1950-01-01", True, "B"),
              ("1948-06-01", None, False, "C")]}
check("sponsor_for: inclusive end", (SP.sponsor_for(runs, "s", "1943-12-31"), SP.sponsor_for(runs, "s", "1944-01-01")),
      ("A", None))
check("sponsor_for: a run's exclusive end is the next run's start", SP.sponsor_for(runs, "s", "1950-01-01"), "C")
check("sponsor_for: overlapping runs are both named", SP.sponsor_for(runs, "s", "1948-07-01"), "B / C")
check("control: no date, no sponsor", (SP.sponsor_for(runs, "s", None), SP.sponsor_for(runs, "s", "1948")), (None, None))
check("control: another series has none", SP.sponsor_for(runs, "t", "1943-05-05"), None)
_pd = sqlite3.connect(":memory:")
_pd.executescript("""CREATE TABLE people (id, name, birth, death);
CREATE TABLE people_wikidata (person_id, qid, basis, credited_episodes);
INSERT INTO people VALUES ('otrr:1173', 'Clayton ''Bud'' Collyer', '1908-06-18', '1969-09-08'), ('otrr:50704', 'Bud Collyer', NULL, NULL),
  ('otrr:713', 'Walter Brennan', '1894-07-25', '1974-09-21'), ('otrr:11999', 'Walter Brennan Jr.', NULL, NULL);
INSERT INTO people_wikidata VALUES ('otrr:1173', 'Q1', 'name+birth_day+death_day', 1152), ('otrr:50704', 'Q1', 'name+death_day', 1283),
  ('otrr:713', 'Q2', 'name+birth_day+death_day', 29), ('otrr:11999', 'Q2', 'name+occupation+unique', 2);""")
check("same_person: two ids on one Wikidata person, both matched on a date, are one (the one with a birth date stands)",
      B.same_person(_pd), {"otrr:50704": "otrr:1173"})
check("control: a name-and-occupation match alone is never merged", "otrr:11999" in B.same_person(_pd), False)
jb = {"j": [("1934-04-06", "1934-10-28", False, "General Tire"), ("1936-10-04", "1942-05-31", False, "Jell-O")]}
check("sponsor_for: a title naming another sponsor of the series shows none",
      (SP.sponsor_for(jb, "j", "1934-10-14", "First show for Jell-O - part 1"), SP.sponsor_for(jb, "j", "1934-10-14", "Grocery Store Owner")),
      (None, "General Tire"))
check("control: a title naming the run's own sponsor keeps it", SP.sponsor_for(jb, "j", "1934-06-01", "The General Tire Hour"), "General Tire")
# MEASURES (truth): a garbled sponsor the series' own record sets right is never shown; another series keeps its own
# IF RED (2): fix before the next publish
_sp = sqlite3.connect(":memory:")
_sp.executescript("""CREATE TABLE sponsors (series_key, sponsor, start, end);
INSERT INTO sponsors VALUES ('helloamericans', 'C. I. A.', '1942-11-15', '1943-01-31'), ('other', 'C. I. A.', '1942-11-15', '1943-01-31');""")
_got = SP.load(_sp)
check("sponsor: the garbled name is set right for its series",
      SP.sponsor_for(_got, "helloamericans", "1942-12-06"), "Office of the Coordinator of Inter-American Affairs")
check("control: the same letters on another series stay", SP.sponsor_for(_got, "other", "1942-12-06"), "C. I. A.")
check("grade: a picture spanning 0.02-0.42 is stretched to the cap and centered",
      tuple(round(v, 3) for v in AP.grade_levels(0.02, 0.42)), (1.6, 0.148))
check("grade: a range of 0.1-0.9 stretches by 0.92 / 0.8 and puts the black point at 0.04",
      tuple(round(v, 3) for v in AP.grade_levels(0.1, 0.9)), (1.15, -0.075))
check("control: a picture already spanning the range is the identity, published as nothing",
      (AP.grade_levels(0.0, 1.0), AP.grade_text(0.0, 1.0)), ((1.0, 0.0), None))
check("grade text: k,o to three places", AP.grade_text(0.02, 0.42), "1.600,0.148")
check("grade_of: a measurement only counts in the crop it was taken in",
      (B.grade_of({"u": {"lo": 0.02, "hi": 0.42, "crop": "0.0000,0.0000,1.0000,1.0000"}}, "u", 100, 100, None),
       B.grade_of({"u": {"lo": 0.02, "hi": 0.42, "crop": "0.1000,0.0000,0.5000,0.5000"}}, "u", 100, 100, None),
       B.grade_of({}, "u", 100, 100, None)), ("1.600,0.148", None, None))
check("genre: OTRR's first mappable label", G.genre_of(["Horror", "Mystery", "Science Fiction"]), ("mystery", "otrrpedia"))
check("genre: a serial queues by arc", G.genre_of(["Action", "Super Hero", "Youth", "Adventure", "Serial"]),
      ("serial", "otrrpedia"))
check("genre: a comedy in serial form stays comedy", G.genre_of(["Serial", "Sitcom", "Comedy"]), ("comedy", "otrrpedia"))
check("genre: RadioEchoes when OTRR is silent", G.genre_of(None, "OTR-Western"), ("western", "radioechoes"))
check("genre: a LibriVox work is drama", G.genre_of(None, None, librivox=True), ("drama", "librivox"))
check("control: an unmapped label is no genre", G.genre_of(["Music", "Other"], "OTR-Miscellaneous"), (None, None))
check("control: every mapped value is one of the eight",
      set(G.OTRR.values()) | set(G.RADIOECHOES.values()) <= set(G.GENRES), True)


def run(**kw):
    return {"start": "1943-01-01", "end": "1943-12-31", "days": ("Tu",), "time": "20:00", "network": "CBS",
            "us": True, "minutes": 30, "sponsor": "Sustained", **kw}


def facts(runs, date="1943-05-25", network="CBS", titles=("Sorry, Wrong Number",), sponsor_runs=None):
    return BR.episode_facts(runs, sponsor_runs or {}, "s", date, network, titles)


# Contract §3.1a. 1943-05-25 was a Tuesday. A fact only when the source supports it.
check("night: one US run with the right weekday gives hour, length, sustaining", facts([run()]), ("20:00", 30, 1))
check("night: a sponsored run is not sustaining", facts([run(sponsor="Roma Wines")]), ("20:00", 30, None))
check("control: a wrong weekday gives nothing", facts([run(days=("W",))]), (None, None, None))
check("control: two covering runs give nothing", facts([run(), run(time="21:00")]), (None, None, None))
check("control: a UK run gives nothing", facts([run(us=False)]), (None, None, None))
check("control: a UK run beside a US one gives nothing", facts([run(), run(us=False, network="BBC")]),
      (None, None, None))
check("control: a syndicated run has no one hour", facts([run(network="Syndicated")], network=None), (None, None, None))
check("control: a month-only date gives nothing", facts([run()], date="1943-05"), (None, None, None))
check("control: a date after the run gives nothing", facts([run()], date="1944-05-23"), (None, None, None))
check("control: a run with no end is known only for its first day",
      (facts([run(end=None)])[0], facts([run(start="1943-05-25", end=None)])[0]), (None, "20:00"))
check("control: another network's witness gives nothing", facts([run()], network="NBC"), (None, None, None))
check("night: NBC Blue and Blue are one network", facts([run(network="NBC Blue")], network="Blue")[0], "20:00")
check("control: an audition never aired", facts([run()], titles=("Sorry, Wrong Number (audition)",)),
      (None, None, None))
check("control: a sponsor the dated sponsor runs name means not sustaining",
      facts([run()], sponsor_runs={"s": [("1943-01-01", "1943-12-31", False, "Roma Wines")]}), ("20:00", 30, None))
check("control: a title naming a sponsor of the series means not sustaining",
      facts([run()], titles=("The Roma Wines Show",),
            sponsor_runs={"s": [("1950-01-01", "1950-12-31", False, "Roma Wines")]}), ("20:00", 30, None))
check("kind: labels", [BR.recording_kind(t) for t in
      ("Dead of Night (Audition)", "Aunt Jemima -- Audition Program", "The Railroad (rehearsal)",
       "Contests - Dress Rehearsal", "Carolyn_Day_-_Audition_3", "Secret Word - Air - Audition -")],
      ["audition", "audition", "rehearsal", "rehearsal", "audition", "audition"])
check("control: kind is never read from a plot", [BR.recording_kind(t) for t in
      ("The Audition", "Audition", "Jane's Phone Calls Interrupt Rehearsals", "A Rocky Rehearsal",
       "Jane Gets Johnny Ready for an Audition", "Pre-Audition Jitters", "Unrehearsed Courtroom", None)],
      [None] * 8)
check("clock", [BR.clock(t) for t in ("8:00 PM", "12:00 PM", "12:15 AM", "6:35 PM", "8 PM", None)],
      ["20:00", "12:00", "00:15", "18:35", None, None])
# MEASURES (copy): a listener is never told an evening broadcast aired in the morning ("8:00 AM ET")
# IF RED (2): fix before the publish
# SEEN RED: catalog/tools/broadcast.py: `if not t or t < "06:00" or (t < "12:00" and any((r["time"] or "") >= "17:00" for r in runs)):` -> `if not t:`
_mistyped = run(time="08:00")
check("night: a morning hour beside the series' evening run is an AM for PM typo and gives no hour",
      facts([_mistyped, run(start="1940-01-01", end="1940-12-31", days=("M",), time="21:00")]), (None, None, 1))
check("night: a morning series keeps its hour", facts([run(time="09:30")])[0], "09:30")
check("control: no network program before 6 AM", facts([run(time="05:15")])[0], None)
check("history: an untrusted hour is no row",
      [r["time"] for r in BR.series_runs([_mistyped, run(start="1944-01-01", end="1944-12-31", time="21:00")], [])],
      ["21:00"])
_sp = [("1943-01-01", "1943-12-31", False, "Roma Wines"), ("1943-01-01", "1943-12-31", False, "Multi")]
check("history: sustaining, sponsor, and neither when mixed or stale",
      [{k: r[k] for k in ("sponsor", "sustaining") if k in r} for r in BR.series_runs(
          [run(), run(start="1943-02-01", sponsor="Roma Wines"), run(start="1943-03-01", sponsor="Sustained; Roma Wines"),
           run(start="1950-01-01", end="1950-12-31", sponsor="Roma Wines"), run(start="1943-04-01", sponsor="Multi")], _sp)],
      [{"sustaining": True}, {"sponsor": "Roma Wines"}, {}, {}, {}])
check("history: US national runs with a day and a time only", BR.series_runs(
    [run(us=False), run(network="Syndicated"), run(days=()), run(time=None)], []), [])
_nbc = dict(network="NBC", days=("Su",), start="1936-10-04", end="1942-05-31")
check("history: one network at two hours on the same days is neither",
      BR.series_runs([run(time="18:00", **_nbc), run(time="19:00", **{**_nbc, "network": "NBC Red", "start": "1936-10-11"})], []), [])
check("history: a time change, another day, and another network all stay",
      [r["time"] for r in BR.series_runs(
          [run(time="18:00", **_nbc), run(time="19:00", **{**_nbc, "start": "1942-05-31", "end": "1944-01-01"}),
           run(time="20:00", **{**_nbc, "days": ("F",)}), run(time="21:00", **{**_nbc, "network": "CBS"})], [])],
      ["20:00", "18:00", "21:00", "19:00"])
check("history: a series that shared its name keeps only runs covering its own broadcasts",
      [r["start"] for r in BR.series_runs([run(), run(start="1950-01-01", end="1950-12-31")], [], ["1943-05-25"])],
      ["1943-01-01"])

# MEASURES (feature): pressing a run in a show's history opens the broadcasts of that run, and the count beside it
# is the number of rows it opens; an undated episode is in no run
# IF RED (2): fix before the publish; the history would count one thing and list another
# SEEN RED: catalog/tools/broadcast.py `series_runs`: `if not off and in_run(row, air)` -> `if in_run(row, air)`
# SEEN RED: catalog/tools/broadcast.py `in_run`: `return bool(covering([row], air_date)) and day in row["days"]` ->
# `return bool(covering([row], air_date))`
with open(os.path.join(os.path.dirname(__file__), "golden", "broadcast_facts.json"), encoding="utf-8") as f:
    _golden = json.load(f)["runEpisodes"]
for case in _golden:
    eps = [(e["id"], e["date"], BR.unaired([e.get("title")])) for e in case["episodes"]]
    built = BR.series_runs([run(start=r["start"], end=r["end"], days=tuple(r["days"]), network=r["network"]) for r in case["runs"]],
                           [], None, eps)
    check(f"run episodes: {case['name']}",
          [[eid for eid, d, off in eps if not off and BR.in_run(r, d)] for r in case["runs"]], case["want"])
    check(f"run count and unaired: {case['name']}",
          [(x["count"], x.get("unaired")) for x in sorted(built, key=lambda x: x["start"])],
          [(len(w), r.get("unaired")) for r, w in zip(case["runs"], case["want"])])
_two = BR.series_runs([run(end="1943-12-31"), run(start="1944-01-01", end="1944-12-31", days=("Su",)),
                       run(start="1950-01-01", end="1950-12-31")], [], None,
                      [("late", "1943-06-01", False), ("early", "1943-05-25", False), ("sun", "1944-01-02", False),
                       ("und", None, False), ("aud", "1943-05-18", True)])
check("history: each run counts its own broadcasts and names the earliest; a run with none names nothing",
      [(r["count"], r.get("first")) for r in _two], [(2, "early"), (1, "sun"), (0, None)])


def violations(db):
    """The contract's checks over every row of a built projection: name -> offending rows."""
    c = sqlite3.connect(db)
    out = {name: c.execute(sql).fetchone()[0] for name, sql in CONTRACT.items()}
    cols = {r[1] for r in c.execute("PRAGMA table_info(series)")}
    if {"raw_name", "year_counts"} <= cols:   # D3 display names and run histograms (contract section 3.3)
        dated = dict(c.execute("SELECT series_key, COUNT(*) FROM episodes WHERE air_date IS NOT NULL GROUP BY 1"))
        bad_hist = bad_name = 0
        for key, name, raw, sort, hist in c.execute("SELECT key, name, raw_name, sort_name, year_counts FROM series"):
            n = [int(v) for v in hist.split(",")] if hist else None
            if (sum(n[1:]) if n else 0) != dated.get(key, 0) or (n and (n[1] == 0 or n[-1] == 0)):
                bad_hist += 1
            if raw == name or sort != sort_name(name):
                bad_name += 1
        out["a series' run histogram counts its dated episodes, first and last years non-zero"] = bad_hist
        out["a raw name only where it differs, and sort_name follows the display name"] = bad_name
        out["a raw title only where it differs"] = c.execute(
            "SELECT COUNT(*) FROM episodes WHERE raw_title IS NOT NULL AND raw_title = title").fetchone()[0]
    if "about_text" in cols:   # catalog DECISIONS 030 (contract section 3.3)
        out["a series' about is set all together, from Wikipedia, linked to its article"] = c.execute(
            "SELECT COUNT(*) FROM series WHERE (about_text IS NULL) != (about_url IS NULL) "
            "OR (about_text IS NULL) != (about_source IS NULL) OR (about_text IS NOT NULL AND "
            "(about_source != 'Wikipedia' OR about_url NOT LIKE 'https://en.wikipedia.org/wiki/%'))").fetchone()[0]
    if "script_id" in {r[1] for r in c.execute("PRAGMA table_info(episodes)")}:   # section 3.1
        out["a script link has its host and id; an id has a script or a link"] = c.execute(
            "SELECT COUNT(*) FROM episodes WHERE (script_url IS NULL) != (script_source IS NULL) "
            "OR (script_url IS NOT NULL AND script_id IS NULL) "
            "OR ((script_id IS NOT NULL) != (script_url IS NOT NULL OR script IS NOT NULL))").fetchone()[0]
    c.close()
    return {k: v for k, v in out.items() if v}


with tempfile.TemporaryDirectory() as tmp:
    src, dst = os.path.join(tmp, "src.sqlite"), os.path.join(tmp, "out.sqlite")
    fixture(src)
    meta = B.build(src, dst)
    c = sqlite3.connect(dst)
    ids = {r[0] for r in c.execute("SELECT id FROM episodes")}
    check("served: the kept rows", ids, {"suspense|1943-05-25", "suspense|1949-09-15", "hoorspel|1960-01-01",
                                         "bare|1960-01-01", "bare|1943-05-25"})
    check("control: a hidden row's people never leave either",
          c.execute("SELECT COUNT(*) FROM people WHERE id = 'p2'").fetchone()[0], 0)
    check("default copy keeps the pipeline's rank",
          c.execute("SELECT variant FROM recordings WHERE episode_id = 'suspense|1943-05-25' AND rank = 0").fetchone()[0], None)
    check("rights shown", dict(c.execute("SELECT id, rights FROM episodes")),
          {"suspense|1943-05-25": "unclaimed", "suspense|1949-09-15": "clean", "hoorspel|1960-01-01": "clean",
           "bare|1960-01-01": "clean", "bare|1943-05-25": "clean"})
    check("CT-17: a length the probe measured as 0 is unknown (NULL), never 0 and never 0m",
          (c.execute("SELECT length_s FROM episodes WHERE id = 'bare|1960-01-01'").fetchone()[0],
           c.execute("SELECT length_s FROM recordings WHERE episode_id = 'bare|1960-01-01'").fetchone()[0]), (None, None))
    check("control: a measured length stays",
          c.execute("SELECT length_s FROM episodes WHERE id = 'bare|1943-05-25'").fetchone()[0], 1700.0)
    check("CT-04: a series' run is the span of the episodes it serves, not the registry's run (a hidden one never counts)",
          c.execute("SELECT first_date, last_date FROM series WHERE key = 'suspense'").fetchone(), ("1943-05-25", "1949-09-15"))
    check("genre: a series nothing else places takes the evidence the records carry, with its source",
          c.execute("SELECT genre, genre_source FROM series WHERE key = 'hoorspel'").fetchone(), ("drama", "archive.org"))
    check("control: a series with no evidence stays unassigned",
          c.execute("SELECT genre, genre_source FROM series WHERE key = 'bare'").fetchone(), (None, None))
    check("control: evidence never overrides a genre the sources already place",
          c.execute("SELECT genre, genre_source FROM series WHERE key = 'suspense'").fetchone(), ("mystery", "otrrpedia"))
    check("voices: heard credits only, an episode once however many credits, most first",
          c.execute("SELECT person_id, rank, name, episodes, portrait FROM voices ORDER BY rank").fetchall(),
          [("p3", 1, "Ken Niles", 3, None), ("p1", 2, "Agnes Moorehead", 1, None)])
    check("art.grade exists and a catalog without measurements publishes none",
          ("grade" in {r[1] for r in c.execute("PRAGMA table_info(art)")},
           c.execute("SELECT COUNT(*) FROM art WHERE grade IS NOT NULL").fetchone()[0]), (True, 0))
    check("same day: the other surviving broadcasts on an air date, ids only, capped, by network",
          [r[0] for r in c.execute(SAME_DAY, ("1943-05-25", "suspense|1943-05-25", 12))], ["bare|1943-05-25"])
    check("same day: the query rides the air_date index",
          any("episodes_date" in r[3] for r in c.execute("EXPLAIN QUERY PLAN " + SAME_DAY, ("1943-05-25", "x", 12))), True)
    check("search is word-prefix",
          [r[0] for r in c.execute("SELECT e.id FROM episodes_fts f JOIN episodes e ON e.rowid = f.rowid "
                                   "WHERE episodes_fts MATCH 'sorr* wrong'")], ["suspense|1943-05-25"])
    check("control: search is not substring",
          c.execute("SELECT COUNT(*) FROM episodes_fts WHERE episodes_fts MATCH 'orry'").fetchone()[0], 0)
    check("search finds credited people",
          c.execute("SELECT COUNT(*) FROM episodes_fts WHERE episodes_fts MATCH 'people:moorehead'").fetchone()[0], 1)
    check("run histogram: the first dated year, then one count a year",
          c.execute("SELECT year_counts FROM series WHERE key = 'suspense'").fetchone()[0], "1943,1,0,0,0,0,0,1")
    check("series sort_name is computed once in the pipeline (stored)",
          c.execute("SELECT sort_name FROM series WHERE key = 'suspense'").fetchone()[0], "suspense")
    check("the rights lines are published, never 'public domain'",
          json.loads(c.execute("SELECT value FROM meta WHERE key = 'rightsLines'").fetchone()[0])["unclaimed"],
          "No rights claim known. Removed on request.")
    check("control: no published rights line says public domain",
          any("public domain" in v.lower() for v in B.RIGHTS_LINES.values()), False)
    check("seasons stored", c.execute("SELECT season FROM episodes WHERE id = 'suspense|1949-09-15'").fetchone()[0],
          "1949-50")
    check("sponsor: the dated run covering the air date", c.execute(
        "SELECT sponsor FROM episodes WHERE id = 'suspense|1943-05-25'").fetchone()[0], "Roma Wines")
    check("control: 'Sustained' is not a sponsor, and an undated run never covers", c.execute(
        "SELECT sponsor FROM episodes WHERE id = 'suspense|1949-09-15'").fetchone()[0], None)
    night = "SELECT air_time, air_minutes, sustaining, recording_kind FROM episodes WHERE id = ?"
    check("night: the covering run gives the hour, not sustaining beside a sponsor",
          c.execute(night, ("suspense|1943-05-25",)).fetchone(), ("22:00", 30, None, None))
    check("night: a sustaining run", c.execute(night, ("suspense|1949-09-15",)).fetchone(), ("21:00", 30, 1, None))
    check("history: the series carries its runs, oldest first", json.loads(c.execute(
        "SELECT runs FROM series WHERE key = 'suspense'").fetchone()[0]), [
        {"start": "1943-01-01", "end": "1943-12-31", "days": ["Tu"], "time": "22:00", "network": "CBS",
         "sponsor": "Roma Wines", "count": 1, "first": "suspense|1943-05-25"},
        {"start": "1949-01-01", "end": "1949-12-31", "days": ["Th"], "time": "21:00", "network": "CBS",
         "sustaining": True, "count": 1, "first": "suspense|1949-09-15"}])
    check("control: a series with no runs has none", c.execute(
        "SELECT runs FROM series WHERE key = 'bare'").fetchone()[0], None)
    c.close()
    check("contract holds on the fixture", violations(dst), {})
    clean = os.path.join(tmp, "clean.sqlite")
    B.build(src, clean, clean_only=True)
    check("public-web gate: clean rows only",
          sorted(r[0] for r in sqlite3.connect(clean).execute("SELECT id FROM episodes")),
          ["bare|1943-05-25", "bare|1960-01-01", "hoorspel|1960-01-01", "suspense|1949-09-15"])

    # Broken control: a projection that leaks a hidden row must fail the contract.
    bad = sqlite3.connect(dst)
    bad.execute("UPDATE episodes SET rights = 'hide_claim' WHERE id = 'suspense|1949-09-15'")
    bad.execute("UPDATE recordings SET url = 'https://archive.org/download/a/b c.mp3' WHERE rank = 1")
    bad.commit()
    bad.close()
    bad = sqlite3.connect(dst)
    bad.execute("UPDATE episodes SET sponsor = 'Sustained' WHERE id = 'suspense|1943-05-25'")
    bad.commit()
    bad.close()
    check("control: the contract catches a published non-sponsor", sorted(violations(dst)),
          ["a sponsor needs a full air date and is never a non-sponsor marker", "every episode is clean or unclaimed", "no URL holds a raw space"])

# --- loudness: only a usable measurement of the default copy is published --------
A = "https://archive.org/download/OTRR_Suspense_Singles/Suspense%2043-05-25%20Sorry%2C%20Wrong%20Number.mp3"
GOOD = {"suspense|1943-05-25": {"url": A, "I": -19.2, "TP": -1.3, "LRA": 9.0, "measuredAt": "2026-10-22T00:00:00Z"}}
with tempfile.TemporaryDirectory() as tmp:
    src, dst = os.path.join(tmp, "src.sqlite"), os.path.join(tmp, "out.sqlite")
    fixture(src)

    def loud(cache):
        m = B.build(src, dst, loudness=cache)
        c = sqlite3.connect(dst)
        got = {r[0]: (r[1], r[2]) for r in c.execute("SELECT id, loudness_i, loudness_tp FROM episodes")}
        c.close()
        return got, m["counts"]["loudness"]

    got, n = loud(GOOD)
    check("loudness: a good row fills both columns", got["suspense|1943-05-25"], (-19.2, -1.3))
    check("loudness: an unmeasured episode stays NULL", got["suspense|1949-09-15"], (None, None))
    check("loudness: the manifest counts filled rows", n, 1)
    check("loudness: the contract holds with loudness filled", violations(dst), {})
    got, n = loud({k: {**v, "suspect": "I -70 LUFS below -45", "I": -70.0} for k, v in GOOD.items()})
    check("control: a suspect row never publishes", (got["suspense|1943-05-25"], n), ((None, None), 0))
    got, _ = loud({k: {**v, "I": 9.1, "TP": 54.0} for k, v in GOOD.items()})
    check("control: implausible values never publish, flagged or not", got["suspense|1943-05-25"], (None, None))
    got, _ = loud({k: {**v, "url": A.replace("Singles", "Other")} for k, v in GOOD.items()})
    check("control: a measurement of another copy never publishes", got["suspense|1943-05-25"], (None, None))
    got, _ = loud({k: {"url": A, "error": "Server returned 404 Not Found", "measuredAt": "x"} for k in GOOD})
    check("control: an error row never publishes", got["suspense|1943-05-25"], (None, None))
    got, n = loud(None)
    check("control: no cache, no loudness", (set(got.values()), n), ({(None, None)}, 0))
    bad = sqlite3.connect(dst)
    bad.execute("UPDATE episodes SET loudness_i = 9.1, loudness_tp = 54 WHERE id = 'suspense|1943-05-25'")
    bad.execute("UPDATE episodes SET loudness_i = -20 WHERE id = 'suspense|1949-09-15'")
    bad.commit()
    bad.close()
    check("control: the contract catches implausible and unpaired loudness", sorted(violations(dst)),
          ["loudness comes as a pair", "no implausible loudness is published"])
    dst2 = os.path.join(tmp, "broken-d.sqlite")
    B.build(src, dst2)
    bad = sqlite3.connect(dst2)
    bad.execute("INSERT INTO art (id, url, width, height, license, author, credit, evidence_url, face, grade) VALUES (1, 'u', 10, 10, 'pd_us', NULL, NULL, 'e', NULL, '2.500,0.1')")
    bad.execute("UPDATE voices SET episodes = 9 WHERE rank = 2")
    bad.execute("UPDATE series SET genre_source = NULL WHERE key = 'hoorspel'")
    bad.execute("UPDATE voices SET name = 'Someone Else' WHERE rank = 1")
    bad.commit()
    bad.close()
    check("control: the contract catches an unlimited grade, a misranked voice, a misnamed voice and an unsourced genre",
          sorted(violations(dst2)),
          ["a genre is one of the eight and names the source that placed it",
           "a published grade stays inside the grammar's limits (k over 1 and at most 1.6, two numbers)",
           "every voice is a served person, named as in people", "voices are ranked most heard first"])

real = os.environ.get("PROJECTION") or os.path.join(os.path.dirname(__file__), "..", "out", "publish", "ear-drama.sqlite")
def _has_sponsor_column(path):
    with sqlite3.connect(path) as con:
        return "sponsor" in {r[1] for r in con.execute("PRAGMA table_info(episodes)")}

if os.path.exists(real) and not os.environ.get("PROJECTION") and not _has_sponsor_column(real):
    print("  SKIP  real artifact: the local build predates episodes.sponsor; rebuild or name it with PROJECTION")
elif os.path.exists(real):
    check("contract holds on the real artifact", violations(real), {})
elif os.environ.get("PROJECTION"):
    check("the projection named by PROJECTION exists", False, True)   # asked for, so never a skip
else:
    print("  SKIP  real artifact: out/publish/ear-drama.sqlite not built")

print(f"{ran - failed}/{ran} passed")
sys.exit(1 if failed else 0)
