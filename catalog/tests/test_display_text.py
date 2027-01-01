"""The text a listener reads (tools/display_text.py, tools/text_defects.py; DECISIONS 025, owner 2026-10-31).

    python3 tests/test_display_text.py
    PROJECTION=out/publish/ear-drama.sqlite python3 tests/test_display_text.py

Fixtures prove each rule and its refusal. With PROJECTION (or out/publish/ear-drama.sqlite) set, the guard
also runs over every row of the real artifact: no series named for a date, an identifier or a grab bag, no
episode title that is empty, run together or unreadable. The guard counts classes; it never pins a row.
Seen failing on the live projection of 2026-10-30 (297 series named for a date, 3,840 empty titles).
"""
import os
import sqlite3
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "tools"))
import display_text as DT
import broadcast as BR
import text_defects as TD

ran = failed = 0


def check(name, got, want):
    global ran, failed
    ran += 1
    if got != want:
        failed += 1
        print(f"FAIL {name}: got {got!r}, want {want!r}")


# Classifier: each class and its control.
check("dated name", TD.series_defects("1959 10"), ["S_DATED"])
check("long digits then a word", TD.series_defects("19411207 part"), ["S_DATED", "S_LOWER"])
check("control: a real title that starts with a number", TD.series_defects("20000 Leagues Under the Sea"), [])
check("control: a numbered show", TD.series_defects("77 Sunset Strip"), [])
check("lowercase identifier", TD.series_defects("jbintro"), ["S_LOWER"])
check("run together", TD.series_defects("CaseClosed3"), ["S_RUNTOGETHER"])
check("hyphen-joined", TD.series_defects("Remote-HarryJames"), ["S_RUNTOGETHER"])
check("control: Mc names", TD.series_defects("McGee and Molly"), [])
check("grab bag word", TD.series_defects("Singles & Doubles Collection"), ["S_COLLECTION"])
check("control: LibriVox keeps its reader's title", TD.series_defects("Shakespeare Monologues Collection vol. 4", "librivox1396"), [])
check("empty title", TD.title_defects("xx xx xx"), ["T_EMPTY"])
check("rip tag", TD.title_defects("Hillybilly Feud (OTR)"), ["T_RIPTAG"])
check("code", TD.title_defects("Show [b007jvn8]"), ["T_CODE"])
check("doubled", TD.title_defects("To Rent -- Danger"), ["T_DOUBLED"])
check("control: an ellipsis", TD.title_defects("Gone... Again"), [])
check("control: a clean title", TD.title_defects("Sorry, Wrong Number"), [])

# Series withheld.
check("a date name is withheld", DT.series_withheld("1959 10", "195910", True), "series_name_is_a_date")
check("an identifier is withheld", DT.series_withheld("rrthriller2", "rrthriller2", True), "series_name_is_an_identifier")
check("a file name is withheld", DT.series_withheld("Barbara Jean Coles Birthday Party Telegraph Binghamcanyonutah Trip Pics", "x", True),
      "series_name_is_a_file_name")
check("an uploader's grab bag is withheld", DT.series_withheld("Singles & Doubles Collection", "k", False), "series_is_an_uploaders_grab_bag")
check("control: a collection named for a person stays", DT.series_withheld("Boris Karloff Collection", "k", False), None)
check("control: a real program stays", DT.series_withheld("Suspense", "suspense", False), None)
check("control: a long LibriVox title stays", DT.series_withheld("A Very Long Title That A Reader Gave To A Play That Runs On And On Part 2", "librivox1", True), None)

check("an upload code in the name is withheld", DT.series_withheld("UIUC Archives 1306005", "uiuc", True), "series_name_is_a_file_name")
check("control: a year in a name is not a code", DT.series_withheld("Radio News 1944", "radionews1944", False), None)

# Episodes: source, composed, withheld.
check("control: Chapter 19 is the source's own word", DT.decide_episode("Chapter 19", "Woyzeck", None, 19)[1], "source")
check("a readable title is the source's", DT.decide_episode("The Burning Court", "Suspense", "1942-06-17", None),
      ("The Burning Court", "source", ["episodes.title"], None))
check("guard: a repeated air date is dropped from a title", DT.decide_episode("Red Goes To The Fights - 1941-11-11", "Red", "1941-11-11", None)[0], "Red Goes To The Fights")
check("guard: a bracketed air date is dropped", DT.decide_episode("Cops And Robbers [1964-03-19]", "S", "1964-03-19", None)[0], "Cops And Robbers")
check("guard: another date is spelled out", DT.decide_episode("Frankenstein (Repeat of 1931-08-03)", "W", "1932-03-07", None)[0], "Frankenstein (Repeat of August 3, 1931)")
check("guard: a trailing air date is dropped", DT.decide_episode("Criscos Radio Newspaper 1944-03-14", "C", "1944-03-14", None)[0], "Criscos Radio Newspaper")
check("guard: an asterisk-wrapped uploader note leaves a series name", DT.clean_series_name("The Shadow Recreations **Updated 1 27 **", "k")[0], "The Shadow Recreations")
check("guard: an asterisk-wrapped uploader note leaves an episode title", DT.decide_episode("Chapter One **Updated 1 27 **", "S", None, None)[0], "Chapter One")
check("control: a lone asterisk is not an uploader note", DT.strip_uploader_note("MacArthur*s Dismissal"), "MacArthur*s Dismissal")
check("guard: a trailing reel code leaves an episode title", DT.decide_episode("Poison Gas (BB REEL 0552)", "S", None, None)[0], "Poison Gas")
check("guard: a reel code with a track leaves a title", DT.decide_episode("The Raincoat (JD REEL 0206 TRACK 2)", "S", None, None)[0], "The Raincoat")
check("guard: a disc code leaves a title", DT.decide_episode("Night Beat [Disc 123456]", "S", None, None)[0], "Night Beat")
check("control: a parenthesis that is not a code stays", DT.strip_archive_code("Sound (Last Show of the Series)"), "Sound (Last Show of the Series)")
check("date composes", DT.decide_episode("xxx", "Suspense", "1952-04-26", None),
      ("Suspense, April 26, 1952", "composed", ["series.name", "episodes.air_date"], None))
check("number composes", DT.decide_episode("Episode 112", "Gunsmoke", None, 112),
      ("Gunsmoke, episode 112", "composed", ["series.name", "episodes.num"], None))
check("none title composes too", DT.decide_episode(None, "Gunsmoke", "1955-09-10", 3)[1], "composed")
check("control: a date wins over a number", DT.decide_episode("deel 04", "Dams", "1950-01-02", 4)[0], "Dams, January 2, 1950")
check("nothing to compose from: withheld", DT.decide_episode("jbintro", "Radio", None, None),
      (None, None, [], "no_readable_title_and_no_date_or_number"))
check("control: a bad date is not composed", DT.decide_episode("xxx", "Radio", "1950-13-40", None)[3],
      "no_readable_title_and_no_date_or_number")

# A placeholder where a title should be is never a title (owner 2026-11-27: "Title Unknown" on Home's On the air).
check("a log's placeholder composes from the date", DT.decide_episode("Title Unknown", "A Man Named Jordan", "1945-04-11", None),
      ("A Man Named Jordan, April 11, 1945", "composed", ["series.name", "episodes.air_date"], None))
check("a placeholder after the series' name composes", DT.decide_episode("Ceiling Unlimited Title Unknown", "Ceiling Unlimited", "1946-12-25", None)[0],
      "Ceiling Unlimited, December 25, 1946")
check("'No Title Given' composes from the number", DT.decide_episode("No Title Given", "Wild Bill Hickok", None, 24)[0], "Wild Bill Hickok, episode 24")
check("a bracketed placeholder with nothing to compose from: withheld", DT.decide_episode("?? Title Unknown ??", "S", None, None)[3],
      "no_readable_title_and_no_date_or_number")
for t in ("Unknown Title", "Untitled", "Unknown", "untitled episode"):
    check(f"placeholder: {t}", DT.placeholder_title(t), True)
for t in ("Murderer Unknown", "The Unknown Voice", "Mission to the Unknown", "The Case of the Unknown Source", "Untitled Love"):
    check(f"control: {t} is a title", (DT.placeholder_title(t, "S"), DT.decide_episode(t, "S", None, None)[0]), (False, t))

# A repository's access-copy file name is never a title (CT-09, P02): composed from the number, or withheld.
for t in ("Casacsh 002125 P01 access", "Calajhs 000005 access", "Car 002231 D01 access", "Tape1 access", "Cabeuroh 000048 t1 access"):
    check(f"access-copy code: {t}", DT.readable_title(t), False)
    check(f"access-copy code composes: {t}", DT.decide_episode(t, "A Show", None, 7)[0], "A Show, episode 7")
for t in ("Bullard Needs Boat Access", "Access to Mars", "The Access Road", "Casablanca Access Code 7"):
    check(f"control: {t} is a title", DT.readable_title(t), True)

# Recovering a despaced name from evidence.
KN = {"annsothern": "Ann Sothern", "mynameisnero": "My Name Is Nero"}
check("a person's name", DT.recover_name("annsothern", KN), "Ann Sothern")
check("control: nothing matches, stays withheld", DT.recover_name("jbintro", KN), None)
check("control: the same spelling is no recovery", DT.recover_name("Ann Sothern", {"annsothern": "Ann Sothern"}), None)

# P-7 job A: a title that is one word and a number is a file name.
check("a series token and a number is composed from the number", DT.decide_episode("TopSecret15", "Top Secret", None, 15),
      ("Top Secret, episode 15", "composed", ["series.name", "episodes.num"], None))
check("a token and a number, a date composes", DT.decide_episode("Hunting300", "Abbott And Costello Show", "1946-02-07", 300)[0],
      "Abbott And Costello Show, February 7, 1946")
check("a token and a number, nothing to compose from: withheld", DT.decide_episode("CheerUp1930", "Belle Baker", None, None)[3],
      "no_readable_title_and_no_date_or_number")
check("control: words and a number are a title", DT.readable_title("Apollo 13"), True)
check("control: a number then words", DT.readable_title("3 Skeleton Key"), True)
check("control: one word, no number", DT.readable_title("Marathon"), True)

# Round 3 (owner 2026-11-19): upload tags in episode titles, removed by class; the words left are the title.
dt = lambda t, s, air=None, num=None: DT.decide_episode(t, s, air, num)
check("initials with a spelled small word and a number", dt("AbyM #026 The Girl on Shipwreck Island Pt 03", "Adventures by Morse")[0],
      "The Girl on Shipwreck Island Pt 03")
check("initials with abbreviated small words", dt("AwtL #007 Sightseeing at Paris", "Abroad with the Lockharts")[0], "Sightseeing at Paris")
check("a word of the series' own name and a number", dt("AFRS #76, Guest Jose Iturbi", "AFRS Transcription Discs")[0], "Guest Jose Iturbi")
check("control: a number after words that are not the series' label stays", dt("Chapter #4 The Cellar", "Adventures by Morse")[0], "Chapter #4 The Cellar")
check("control: initials of another series stay", dt("AbyM #001 The City of the Dead", "Suspense")[0], "AbyM #001 The City of the Dead")
check("initials and a six-digit date code", dt("AC400320 - Lion Hunting", "Abbott and Costello Show", "1940-03-20")[0], "Lion Hunting")
check("initials and an eight-digit date code", dt("AA 19431008 Andys New Wife", "Amos and Andy Show")[0], "Andys New Wife")
check("a series word, a date code and a number in brackets", dt("Clock 461110 (02) The Actor", "The Clock")[0], "The Actor")
check("a date code with nothing after it composes from the record", dt("AC400320", "Abbott and Costello Show", "1940-03-20"),
      ("Abbott and Costello Show, March 20, 1940", "composed", ["series.name", "episodes.air_date"], None))
check("control: a code that is not the series' initials stays", dt("XQ400320 - Lion Hunting", "Abbott and Costello Show")[0], "XQ400320 - Lion Hunting")
check("a season tag in the series' initials", dt("GG Season 05 The Picnic", "The Great Gildersleeve")[0], "The Picnic")
check("control: Season in the title's own words stays", dt("Season 5 Opener", "Dragnet")[0], "Season 5 Opener")
check("a bare number tag", dt("#35 Old Story Re-Told", "Dr Jekyll and Mr Hyde")[0], "Old Story Re-Told")
check("a number run onto the last word", dt("Lou Substitutes for Joe Dimaggio397", "Abbott and Costello Show")[0], "Lou Substitutes for Joe Dimaggio")
check("control: a short word and its number stays", dt("Colgate Cavalcade Ep136", "Colgate Cavalcade")[0], "Colgate Cavalcade Ep136")
check("control: a spaced number stays", dt("Apollo 113", "Space Hour")[0], "Apollo 113")
check("a network, program, title and series audition", dt("CBS Forecast-The Lodger-Suspense audition", "Suspense")[0], "The Lodger (audition)")
check("control: the same frame in another series stays", dt("CBS Forecast-The Lodger-Suspense audition", "Dragnet")[0],
      "CBS Forecast-The Lodger-Suspense audition")

# P-7 job C: a grab bag named by a count or a genre and a year (only when an upload named it).
check("a counted bag", DT.series_withheld("500 Christmas Shows", "500christmasshows", True), "series_is_an_uploaders_grab_bag")
check("a genre and a year", DT.series_withheld("Science Fiction 1968", "sciencefiction1968", True), "series_is_an_uploaders_grab_bag")
check("control: a registry program with a count", DT.series_withheld("77 Sunset Strip", "77sunsetstrip", False), None)
check("control: a registry program with a year", DT.series_withheld("Science Fiction 1968", "sciencefiction1968", False), None)
check("control: a numbered show an upload named", DT.series_withheld("77 Sunset Strip", "77sunsetstrip", True), None)

# P-7 job D: an apostrophe only from a registry's spelling.
check("apostrophe from an alias", DT.repair_apostrophe("The Witchs Tale", ["The Witch's Tale", "Witch's Tale", "the witchs tale"]), "The Witch's Tale")
check("apostrophe, curly", DT.repair_apostrophe("Bachelors Children", ["Bachelor’s Children"]), "Bachelor’s Children")
check("control: no alias spells it", DT.repair_apostrophe("Heres To Veterans", ["Here to Veterans"]), "Heres To Veterans")
check("control: two spellings, no guess", DT.repair_apostrophe("Witches Tale", ["Witches' Tale", "Witche's Tale"]), "Witches Tale")
check("control: a stray apostrophe is no possessive", DT.repair_apostrophe("Molle Mystery Theater", ["Molle' Mystery Theater"]), "Molle Mystery Theater")
check("control: a name that has its apostrophe", DT.repair_apostrophe("Duffy's Tavern", ["Duffys Tavern"]), "Duffy's Tavern")
check("control: nothing to compare", DT.repair_apostrophe("Dads Army", None), "Dads Army")

# P-7 job E: scope reasons and music records.
check("a V-Disc is a music record", DT.episode_out_of_scope("048 V-Disc A Chorus and Organ - Joy To The World"), "out_of_scope_music_record")
check("control: a radio show", DT.episode_out_of_scope("Suspense, April 26, 1952"), None)
check("an AFRS Music Transcription Library disc is a music record (DECISIONS 053)",
      [DT.episode_out_of_scope(t) for t in ("AFRS P-1805 - Music Transcription Library - Ralph Marterie",
                                            "AFRS P-899 - Basic Music Library - Louis Armstrong & Jack Teagarden")],
      ["out_of_scope_music_record"] * 2)
check("control: a variety show's first song names no music record",
      DT.episode_out_of_scope("Double Feature - first Song What a Difference a Day Makes"), None)

# P-9: names an upload cut, numbered or strung together. Each class, then the real titles that must survive.
cs = DT.clean_series_name
check("page suffix is dropped", cs("Superman page01"), ("Superman", None))
check("a bare side has no program", cs("Side 2"), (None, "series_name_is_a_fragment"))
check("an unclosed bracket is cut", cs("Banter (s01"), ("Banter", None))
check("a dangling Side is cut", cs("The Best of Fibber McGee & Molly Side"), ("The Best of Fibber McGee & Molly", None))
check("a dangling Part after a dash", cs("The Freedland Files - Part"), ("The Freedland Files", None))
check("control: Sunny Side is a whole title", cs("On the Sunny Side"), ("On the Sunny Side", None))
check("control: Part 1 is the source's own", cs("Henry VI, Part 1"), ("Henry VI, Part 1", None))
check("reels of several programs are withheld", cs("Mystery Reel.Suspense.X Minus One.Black Museum"), (None, "series_is_a_reel_compilation"))
check("a one-letter program in a reel still splits", cs("Mystery Reel.Theatre V.Dimension X.Weird Circle"), (None, "series_is_a_reel_compilation"))
check("a mystery reel of one group", cs("Frank Sinatra and Others Mystery Reel"), ("Frank Sinatra and Others", None))
check("a lone reel word has no program", cs("Christmas Reel"), (None, "series_is_a_reel_compilation"))
check("the reel word goes, the program stays", cs("FDR Speaks.Reel Series"), ("FDR Speaks", None))
check("one program on a reel", cs("Bergen and McCarthy.Bits and Pieces Reel"), ("Bergen and McCarthy", None))
check("programs joined by dots are withheld", cs("Tales of the Texas Rangers.Cisco Kid"), (None, "series_name_joins_programs"))
check("control: a sentence is not a join (speeches stay)", cs("First War Address. WGN."), ("First War Address. WGN.", None))
check("control: a dot inside brackets is not a join", cs('"How Good Is American Air Power" (prog.1, part2) American Legion')[1], None)
check("control: initials are not a join", cs("T.S. Eliot Reading His Poetry"), ("T.S. Eliot Reading His Poetry", None))
check("control: an abbreviation is not a join", cs("Capt.Midnight"), ("Capt.Midnight", None))
check("control: an ellipsis is not a join", cs("This...Our Land Get on Board"), ("This...Our Land Get on Board", None))
check("uploader initials are dropped", cs("APM Stan Kenton Story D.D.Teoli Jr. A.C"), ("APM Stan Kenton Story", None))
check("uploader initials leave no program", cs("101 Vintage No 2 D D Teoli Jr A C"), (None, "series_name_has_no_context"))
check("a glued count is dropped", cs("Jills All Time Jukebox31"), ("Jills All Time Jukebox", None))
check("an episode code is dropped", cs("Sexton Blake - s01e01"), ("Sexton Blake", None))
check("an upload's episode number leaves no program", cs("GG Ep119"), (None, "series_name_has_no_context"))
check("a month and day leave no program", cs("SS Dec18"), (None, "series_name_has_no_context"))
check("control: real titles are untouched", [cs(n)[0] for n in ("33 Half Moon Street", "2000 Plus", "1938 Radio News", "Ford V8 Revue", "Radio 4 Extra")],
      ["33 Half Moon Street", "2000 Plus", "1938 Radio News", "Ford V8 Revue", "Radio 4 Extra"])
check("control: LibriVox keeps its reader's name", cs("Part 2 (Dramatic Reading", "librivox9"), ("Part 2 (Dramatic Reading", None))

check("a title cut mid-bracket loses the bracket", DT.cut_title("Jack Armstrong 41-05-07 (FROM (DON MARRIS)"), "Jack Armstrong 41-05-07")
check("control: a closed bracket stays", DT.cut_title("Gone Again (Part 2)"), "Gone Again (Part 2)")
check("control: a date in a name is not a glued month", cs("15 post prayer speeches by Mahatma Gandhi August 24"),
      ("15 post prayer speeches by Mahatma Gandhi August 24", None))
run = {"a%d" % i: "%d Maigret Case %d" % (10 + i, i) for i in range(4)}
check("a numbered run of upload-named series is track numbers", sorted(DT.track_numbered(run, set(run))), sorted(run))
check("control: a registry program is really numbered", DT.track_numbered(run, set()), set())
check("control: a lone number is part of the title", DT.track_numbered({"k": "33 Half Moon Street", "j": "40 Other Show"}, {"k", "j"}), set())
check("control: a quantity is part of the title", DT.track_numbered({"a": "100 Years of Motion Pictures", "b": "101 Dalmatians",
      "c": "99 Best Shows"}, {"a", "b", "c"}), set())
check("an impossible date is a file code", DT.spell_iso_dates("TJed 1946-05-38 #192 Stagecoach Pushed Off Cliff", None), "Stagecoach Pushed Off Cliff")
check("an impossible date with no day", DT.spell_iso_dates("Arch an 1949-09-00 Dinner in a Restaurant", None), "Dinner in a Restaurant")
check("an impossible date as an aka tail", DT.spell_iso_dates("The Mystery of the Magic Mesaaka Tm1949-12-00", None), "The Mystery of the Magic Mesa")
check("a real date is still spelled out", DT.spell_iso_dates("Report of 1944-03-14", None), "Report of March 14, 1944")
check("a track number is removed", DT.strip_track_number("10 Maigret's Boyhood Friend"), "Maigret's Boyhood Friend")
check("dotted track number", DT.strip_track_number("34.Habakkuk"), "Habakkuk")


def S(name, key, own=True, eps=1, first=None, last=None, cleaned=False, lv=False, aliases=()):
    return {"name": name, "cleaned": cleaned, "librivox": lv, "own": own, "eps": eps, "first": first, "last": last, "aliases": list(aliases)}


check("quotes only: one show", DT.merge_into({"armyhour": S("The Army Hour", "x", False, 7), "thearmyhour": S('"The Army Hour"', "x")}),
      {"thearmyhour": "armyhour"})
check("& and 'and': one show", DT.merge_into({"b1": S("Bergen & McCarthy", "x", eps=2), "b2": S("Bergen and McCarthy", "x")}), {"b2": "b1"})
check("a track number on the key: one show", DT.merge_into({"02tarzan": S("Tarzan", "x"), "tarzan": S("Tarzan", "x", False, 152)}), {"02tarzan": "tarzan"})
check("fragments of one upload join", DT.merge_into({"p1": S("Superman", "x", cleaned=True, eps=2), "p2": S("Superman", "x", cleaned=True, eps=9)}),
      {"p1": "p2"})
check("fragments join the registry program that names them", DT.merge_into({"p1": S("Superman", "x", cleaned=True),
      "adv": S("The Adventures Of Superman", "x", False, 1391, aliases=["Superman"])}), {"p1": "adv"})
check("same single air date: one show", DT.merge_into({"n1": S("Naughty Navy", "x", first="1965-12-25", last="1965-12-25"),
      "n2": S("Naughty Navy", "x", first="1965-12-25", last="1965-12-25")}), {"n2": "n1"})
check("a merged series shows the whole run", DT.merged_span({"b": "a"}, {"a": ("1940-01-01", "1941-01-01", '["NBC"]'),
      "b": ("1938-05-01", "1950-02-02", '["CBS", "NBC"]')}), {"a": ("1938-05-01", "1950-02-02", '["NBC", "CBS"]')})
check("control: an undated fragment leaves the dates", DT.merged_span({"b": "a"}, {"a": ("1940-01-01", "1941-01-01", None),
      "b": (None, None, None)}), {"a": ("1940-01-01", "1941-01-01", None)})
check("control: a LibriVox reading and a broadcast are two productions", DT.merge_into({"henryv": S("Henry V", "x", first="1942-10-25", last="1942-10-25"),
      "librivox4773": S("Henry V", "x", False, 5, lv=True)}), {})
check("control: same name, different stems and dates stay apart", DT.merge_into({"01thehobbit": S("The Hobbit", "x", eps=19),
      "hobbit": S("The Hobbit", "x", False, 8, "1968-09-29", "1968-11-17")}), {})
check("control: two interviews with one title stay apart", DT.merge_into({"a": S("In Conversation With", "x", first="2002-01-01", last="2002-01-01"),
      "b": S("In Conversation With", "x", first="2004-01-01", last="2004-01-01")}), {})

# The guard over a real projection.
real = os.environ.get("PROJECTION") or os.path.join(os.path.dirname(__file__), "..", "out", "publish", "ear-drama.sqlite")
if os.path.exists(real):
    d = sqlite3.connect(f"file:{real}?mode=ro", uri=True)
    bad_series = [(k, n) for k, n in d.execute("SELECT key, name FROM series") if DT.series_withheld(n, k, False)]
    check("guard: no series is named for an upload habit", bad_series[:5], [])
    n = d.execute("SELECT COUNT(*) FROM episodes").fetchone()[0]
    empty = [(i, t) for i, t in d.execute("SELECT id, title FROM episodes") if TD.title_defects(t) == ["T_EMPTY"]]
    p9 = [(k, n) for k, n in d.execute("SELECT key, name FROM series") if DT.clean_series_name(n, k) != (n, None)]
    check("guard P-9: no series name is a fragment, reel, code or uploader string", p9[:5], [])
    names = {k: n for k, n in d.execute("SELECT key, name FROM series")}
    check("guard P-9: no run of track-numbered names", sorted(DT.track_numbered(names, set(names)))[:5], [])
    dupes = DT.merge_into({k: {"name": n, "cleaned": False, "librivox": k.startswith("librivox"), "own": True, "eps": c,
                               "first": f, "last": la, "aliases": []}
                           for k, n, c, f, la in d.execute("SELECT key, name, episodes, first_date, last_date FROM series")})
    check("guard P-9: no show is split by quotes, '&' or a track number", sorted(dupes.items())[:5], [])
    cut = [(i, t) for i, t in d.execute("SELECT id, title FROM episodes") if DT.cut_title(t) != (t or "").strip()]
    check("guard P-9: no episode title is cut off mid-bracket", cut[:5], [])
    check("guard: no title is empty or a placeholder", empty[:5], [])
    unreadable = [(i, t) for i, t in d.execute("SELECT id, title FROM episodes") if not DT.readable_title(t)]
    check("guard: every title is readable", unreadable[:5], [])
    iso = [(i, t) for i, t in d.execute("SELECT id, title FROM episodes") if DT.ISO_IN_TITLE.search(t or "")]
    check("guard: no shown title carries an ISO date", iso[:5], [])
    rip = sum(1 for (t,) in d.execute("SELECT title FROM episodes") if "T_RIPTAG" in TD.title_defects(t))
    check("guard: rip tags are rare (under 0.2%)", rip <= n * 0.002, True)
elif os.environ.get("PROJECTION"):
    check("the projection named by PROJECTION exists", False, True)
else:
    print("  SKIP  guard: no projection at out/publish/ear-drama.sqlite (name one with PROJECTION)")

# Round 3: classes of upload residue in a title, each with its control.
check("a repeat of a number goes", DT.episode_text("Earned Reward (Repeat of # 122)", "The Bickersons"), "Earned Reward")
check("a repeat of a number goes (no space)", DT.episode_text("The Long Night (Repeat of #84)", "Suspense"), "The Long Night")
check("a bare repeat note goes", DT.episode_text("The Long Night (Repeat)", "Suspense"), "The Long Night")
check("control: a repeat of a dated broadcast stays, as a fact", DT.episode_text("Frankenstein (Repeat of 1931-08-03)", "Lights Out"),
      "Frankenstein (Repeat of 1931-08-03)")
check("control: the word repeat in a title stays", DT.episode_text("The Repeat Offender", "Suspense"), "The Repeat Offender")
check("a list position goes", DT.episode_text("Tracking Counterfeiters (First Song Jingle) #138 on list", "Hawk Larabee"),
      "Tracking Counterfeiters (First Song Jingle)")
check("control: a number in a title stays", DT.episode_text("Room #138 on Fire", "Suspense"), "Room #138 on Fire")
check("a series' name before a dash goes", DT.episode_text("Suspense - The Lodger", "Suspense"), "The Lodger")
check("a series' name before a hyphen goes", DT.episode_text("Suspense-The Pit and the Pendulum", "Suspense"), "The Pit and the Pendulum")
check("a series' name before a colon goes", DT.episode_text("The Whistler: Dead Man's Chest", "Whistler"), "Dead Man's Chest")
check("control: another show's name before a dash stays", DT.episode_text("Gunsmoke - The Lodger", "Suspense"), "Gunsmoke - The Lodger")
check("control: a number after the series' name stays", DT.episode_text("Pepper Young's Family - 30", "Pepper Youngs Family"), "Pepper Young's Family - 30")
check("control: a one-word remainder stays", DT.episode_text("Suspense - Fugue", "Suspense"), "Suspense - Fugue")
check("a duration token is a file name: composed", DT.decide_episode("Lux-530622-56m10s-835hrt-FallofMaggiePhillips-DMcGuire", "Lux Radio Theatre", "1953-06-22", None)[:2],
      ("Lux Radio Theatre, June 22, 1953", "composed"))
check("a leading running time goes", DT.episode_text("56m10s The Fall of Maggie Phillips", "Lux Radio Theatre"), "The Fall of Maggie Phillips")
check("control: m and s inside words is no duration", DT.readable_title("The Dreams and Schemes of Mr Jones"), True)
check("whos before on is who's", DT.episode_text("Whos on First", "Abbott and Costello"), "Who's on First")
check("a slot number, the series, the title and a running time", DT.episode_text("0035 - Bulldog Drummond - Death Uses Disappearing Ink - 25m34s", "Bulldog Drummond"),
      "Death Uses Disappearing Ink")
check("control: a title cut on a small word is not made by an echo", DT.episode_text("Radio Theatre - Murder on the", "Radio Theatre"), "Radio Theatre - Murder on the")
check("control: a surname and s keeps no apostrophe", DT.episode_text("St. John Ervine Roberts Wife", "Mixed Bag"), "St. John Ervine Roberts Wife")
check("an echo's rest starts a sentence", DT.episode_text("Perry Mason-the Case of the Restless Redhead", "Perry Mason"), "The Case of the Restless Redhead")
check("control: whos before a noun stays", DT.episode_text("Whos Murder Is It", "Suspense"), "Whos Murder Is It")
check("a given name's possessive before a wedding", DT.episode_text("Princess Elizabeths Wedding", "Royal Occasions"), "Princess Elizabeth's Wedding")
check("control: a surname and s stays", DT.episode_text("The Joneses Wedding", "Royal Occasions"), "The Joneses Wedding")
check("control: a given name and s before a verb stays", DT.episode_text("Marys Cried Wolf", "Royal Occasions"), "Marys Cried Wolf")

# N13 (2026-11-23): the file name's slots in front of a title (the series' name or a run of its words, a date with xx
# where the uploader did not know it, a date code, an episode number), each with its control.
check("series, xx date, number: the title after them", DT.episode_text("Eb and Zeb 33-xx-xx (120) Missing Boots Discovered", "Eb and Zeb"),
      "Missing Boots Discovered")
check("a run of the series' words, xx date, number", DT.episode_text("And Zeb 33-xx-xx (115) Maj. Barnes Makes a Profit", "Eb and Zeb"),
      "Maj. Barnes Makes a Profit")
check("the start of a long name, xx date, (xxx)", DT.episode_text("Buck Rogers Xx-xx-xx (xxx) Willie Is Lost, Then Found Underground",
      "Buck Rogers in the 25th Century"), "Willie Is Lost, Then Found Underground")
check("a placeholder date in front, the name, a padded number", DT.episode_text("195X-XX-XX Europe Confidential 031 Blackmailed Spy Affair",
      "Europe Confidential"), "Blackmailed Spy Affair")
check("a six-digit date code and a number, then a dash", DT.episode_text("Bold Venture 510716 (17) - Death At The Wedding (aka Frame-up)",
      "Bold Venture"), "Death At The Wedding (aka Frame-up)")
check("the show's fuller name, a date code, a number: nothing left", DT.episode_text("Mary Noble, Backstage Wife 50-0524 (3920)", "Backstage Wife"), "")
check("nothing left but the slots: composed from the record's number", DT.decide_episode("Life of Mary Sothern 19xx-xx-xx (33)",
      "The Life of Mary Sothern", None, 33)[:2], ("The Life of Mary Sothern, episode 33", "composed"))
check("a generic rest: composed from the slot's own number", DT.decide_episode("Buck Rogers Xx-xx-xx (733) Episode 733",
      "Buck Rogers in the 25th Century", None, None)[:2], ("Buck Rogers in the 25th Century, episode 733", "composed"))
check("a lead year and number: the year kept", DT.episode_text("1932 (17) The Treasure Hunt", "The World Adventurer's Club"), "The Treasure Hunt (1932)")
check("a lead index and number", DT.episode_text("102 (101) The Past Is Always Present", "The Zero Hour"), "The Past Is Always Present")
check("a lead date code and number", DT.episode_text("461009 (29) It Happened Tomorrow", "Academy Award Theater"), "It Happened Tomorrow")
check("a placeholder number with its bracket", DT.episode_text("xxx) Four Fatal Jugglers", "ABC Mystery Time"), "Four Fatal Jugglers")
check("a lead number in brackets", DT.episode_text("(05) A Galahad of the Dominion", "The Secret of Dominion"), "A Galahad of the Dominion")
check("a lead XXX", DT.episode_text("XXX Dinner at a Restaurant", "Archie Andrews"), "Dinner at a Restaurant")
check("a placeholder date code after the number", DT.episode_text("This Is the Story 011 4xxxxx Thomas Wolfe", "This Is the Story"), "Thomas Wolfe")
check("a bitrate tail goes, then the slots compose", DT.decide_episode("Night Transmissions #14 64 kbs", "Night Transmissions", None, None)[:2],
      ("Night Transmissions, episode 14", "composed"))
check("control: a padded number glued to a time is no slot", DT.episode_text("Glenn Perry Remarks on the Normandy Invasion, 08:1944",
      "Glenn Perry Remarks on the Normandy Invasion August"), "Glenn Perry Remarks on the Normandy Invasion, 08:1944")
check("a doubt about the date code goes with it", DT.episode_text("My Friend Irma 540119(poss) Irma & Kay Both Out of Jobs", "My Friend Irma"),
      "Irma & Kay Both Out of Jobs")
check("control: a note where the title would start leaves the title alone", DT.episode_text("Cecil and Sally #0771 (damaged disc) incomplete",
      "Cecil and Sally"), "Cecil and Sally #0771 (damaged disc) incomplete")
check("control: a running time inside keeps a file name a file name", DT.decide_episode("Lux 461230 54m52s 553afrs Crack Up POBrienLBari",
      "Lux Radio Theater", None, None)[3], "no_readable_title_and_no_date_or_number")
check("a spaced number sign", DT.decide_episode("Night Transmissions # 45 64 kbs", "Night Transmissions", None, None)[:2],
      ("Night Transmissions, episode 45", "composed"))
check("a placeholder date, then a lead number", DT.episode_text("87-xx-xx (11) The Outsider", "Tales from the Shadows"), "The Outsider")
check("a placeholder date code alone", DT.episode_text("52xxxx The Case of the Hidden Money Killer", "Mr District Attorney"),
      "The Case of the Hidden Money Killer")
check("initials with the name's digit, a year, a number", DT.episode_text("SAK7 1939 (50) Narcotics Smuggled", "Secret Agent K7"),
      "Narcotics Smuggled (1939)")
check("a partial date note keeps its year", DT.episode_text("The Sixth Button (xx-xx-1946)", "The Haunting Hour"), "The Sixth Button (1946)")
check("a shelf code behind a file note still recurs", DT.recurring_tags(["The Krotons (FH) (iPod Audiobook)", "The Invasion (FH) (iPod Audiobook)",
      "The Moonbase (FH)"]), {"FH"})
# Coordinator review of N13 (2026-11-23): a valid date code composes rather than withholds; never a fragment; a leading
# warning keeps the "(partial)" convention.
check("a valid date code composes the dated title", DT.decide_episode("Fred Allen - 391025", "The Fred Allen Show", None, None)[:3],
      ("The Fred Allen Show, October 25, 1939", "composed", ["series.name", "episodes.title (date code)"]))
check("a valid eight-digit code composes too", DT.decide_episode("NY World's Fair Opening 19390430", "NY World's Fair Opening", None, None)[0],
      "NY World's Fair Opening, April 30, 1939")
check("control: a code with a zero month or day stays withheld", DT.decide_episode("AFRTS Charlie Tuna 800100", "Charlie Tuna", None, None)[3],
      "no_readable_title_and_no_date_or_number")
check("control: no February 29 in 1991", DT.decide_episode("AFRTS Charlie Tuna 910229", "Charlie Tuna", None, None)[3],
      "no_readable_title_and_no_date_or_number")
check("control: a code outside the series' run is not its date", DT.decide_episode("Fred Allen - 391025", "The Fred Allen Show", None, None,
      run=("1945-01-01", "1949-12-31"))[3], "no_readable_title_and_no_date_or_number")
check("control: the record's own air date wins", DT.decide_episode("Fred Allen - 391025", "The Fred Allen Show", "1939-10-26", None)[0],
      "The Fred Allen Show, October 26, 1939")
check("a clause an ordinal starts is no title: the dated title", DT.decide_episode("Fred Waring 470507 1st song is It's So Nice to Be Your Neighbor",
      "The Fred Waring Show", None, None)[0], "The Fred Waring Show, May 7, 1947")
check("one short word is no title: the old title stays when nothing composes", DT.decide_episode("AFRTS Charlie Tuna 820000 Torr", "Charlie Tuna",
      None, None)[0], "AFRTS Charlie Tuna 820000 Torr")
check("one short word is no title: dated when the code is a date", DT.decide_episode("AFRTS Charlie Tuna 770503 Son", "Charlie Tuna", None, None)[0],
      "Charlie Tuna, May 3, 1977")
check("control: one word an episode number names stays", DT.decide_episode("A Cavalcade Of Kings xx-xx-xx (44) Anne", "A Cavalcade of Kings",
      None, 44)[0], "Anne")
check("a warning that is all the slots leave rides on the dated title", DT.decide_episode("Fred Allen - 360115 1st half", "The Fred Allen Show",
      None, None)[0], "The Fred Allen Show, January 15, 1936 (1st half)")
check("control: a date the slots would leave in front keeps the slots", DT.episode_text("Quiet, Please #087 02-13-49 VALENTINE", "Quiet Please"),
      "Quiet, Please #087 02-13-49 VALENTINE")
check("a leading warning keeps the convention", DT.episode_text("Cisco Kid 5XXXXX PARTIAL SHOWRUSTLER", "The Cisco Kid"), "SHOWRUSTLER (partial)")
check("control: Partial inside a title stays", DT.episode_text("Cisco Kid 5XXXXX The Partial Eclipse", "The Cisco Kid"), "The Partial Eclipse")
check("control: a year alone after the name is not a slot", DT.episode_text("Suspense 1945 Election Night", "Suspense"), "Suspense 1945 Election Night")
check("control: a bare unpadded number after the name stays", DT.episode_text("Big Town 22 Skidoo Street", "Big Town"), "Big Town 22 Skidoo Street")
check("control: a part number after a title stays", DT.episode_text("The Devil Tracks of Devonshire (2)", "Strange As It Seems"),
      "The Devil Tracks of Devonshire (2)")
check("control: another show's name before slots stays", DT.episode_text("Gunsmoke 33-xx-xx (12) The Lodger", "Suspense"),
      "Gunsmoke 33-xx-xx (12) The Lodger")
# A note about the file's condition or the upload, not the program; a warning a listener needs (partial) stays.
check("a condition note goes", DT.episode_text("Martians Never Die (poor quality audio)", "Tales of Tomorrow"), "Martians Never Die")
check("a date-approximate note goes", DT.episode_text("Gusher James (date approximate)", "Night Beat"), "Gusher James")
check("a rip note goes", DT.episode_text("Hair of the Dog (WebRip)", "Afternoon Drama"), "Hair of the Dog")
# File slots still shown on 2026-12-25 (bible follow-up): each keeps only the source's words and dates.
for name, raw, show, want in (
        ("a doubted short date and a slot number go", "Escape 49-03-13 #73 (Question Date) A Shipment of Mute Fate", "Escape",
         "A Shipment of Mute Fate"),
        ("a month and day never filled in go", "48mmdd Stassen vs Taft", "Bert Andrews", "Stassen vs Taft"),
        ("the same behind a slot number", "Bert Andrews #004 48mmdd (approx date) Stassen vs Taft", "Bert Andrews", "Stassen vs Taft"),
        ("an undoubted short date is kept, spelled, after the title", "Fibber McGee and Molly 42-11-17 $20000 in the Sofa",
         "Fibber McGee and Molly", "$20000 in the Sofa (November 17, 1942)"),
        ("a coast note follows the title", "Escape 48-01-07 (East Coast Ver) Second Class Passenger", "Escape",
         "Second Class Passenger (East Coast Ver) (January 7, 1948)"),
        ("a number before an unknown date", "GI Jive 1194 46xxxx 1st Song - Boy Meets Horn", "GI Jive", "1st Song - Boy Meets Horn"),
        ("the series' name in another order", "Sammy Kaye - Swing and Sway 430523 1st Song - If You Please",
         "Swing and Sway with Sammy Kaye", "1st Song - If You Please"),
        ("initials in front of the slots", "TFS 87-xx-xx (01) Diary Of A Madman", "Tales from the Shadows", "Diary Of A Madman"),
        ("an unknown number slot", "You Bet Your Life 5xxxxx xx Secret Word Glass", "You Bet Your Life", "Secret Word Glass")):
    check(name, DT.decide_episode(raw, show, None, None)[0], want)
check("a repeat's mark beside the date goes",
      DT.decide_episode("Escape 50-07-07 A Shipment of Mute Fate (R)", "Escape", None, None)[0], "A Shipment of Mute Fate (July 7, 1950)")
check("control: a series name that holds numbers leaves a short date alone",
      DT.episode_text("Avalon Time 39-07-08 Picnic", "Avalon Time 39 07 08"), "Avalon Time 39-07-08 Picnic")
check("the record's own date is not said twice",
      DT.decide_episode("Fibber McGee and Molly 42-11-17 The Sofa", "Fibber McGee and Molly", "1942-11-17", None)[0], "The Sofa")
check("a muffled note goes, then the slots compose", DT.decide_episode("Perry Mason #2225 (MUFFLED)", "Perry Mason", None, None)[:2],
      ("Perry Mason, episode 2225", "composed"))
check("control: a partial note is a warning and stays", DT.episode_text("Yankees at Braves World Series Game 6 (Partial)", "Yankees"),
      "Yankees at Braves World Series Game 6 (Partial)")
check("a running time with a space goes", DT.episode_text("Rede auf dem Wiener Heldenplatz (8m 39s)", "Reden"), "Rede auf dem Wiener Heldenplatz")
check("a running time in minutes goes", DT.episode_text("Beulah the Author (15m.)", "Beulah"), "Beulah the Author")
check("a running time in words goes", DT.episode_text("Dover and the Smoking Gun (45 min)", "Dover"), "Dover and the Smoking Gun")
check("control: minutes that are the title stay", DT.episode_text("The Last 15 Minutes", "Suspense"), "The Last 15 Minutes")
check("a website in front goes", DT.episode_text("FreeOTRShows.com - El Capitan (1897)", "Sousa's Band"), "El Capitan (1897)")
check("a website at the end goes", DT.episode_text("War Bonds Appeal from www.nakedgord.org", "Orson Welles"), "War Bonds Appeal")
check("an audition note keeps its kind", DT.episode_text("Mark Dillon Goes To Gough Eye (second audion starring Howard Culver)", "Gunsmoke"),
      "Mark Dillon Goes To Gough Eye (audition)")
check("control: a named audition note stays", DT.episode_text("Milford Brooks III (Dick Powell Audition)", "Yours Truly Johnny Dollar"),
      "Milford Brooks III (Dick Powell Audition)")
check("control: a project named Audion stays", DT.episode_text("Witness on the West-Bound Train (Project Audion 2023)", "Suspense"),
      "Witness on the West-Bound Train (Project Audion 2023)")
# A title cut mid-word, restored from another copy of the same broadcast: the same day, a show sharing a name word, the
# cut word one the catalog never uses and the copy's word one it does.
words = {"menace", "to", "the", "silver", "clipper", "shadow", "shadows", "of", "doubt"}
check("a cut word restored from a same-day copy", DT.restore_cut_from_copy("The Silver Clippe", "Superman",
      [("Menace to the Silver Clipper", "The Adventures of Superman")], words), "Menace to the Silver Clipper")
check("control: a whole word is not a cut", DT.restore_cut_from_copy("The Shadow", "Suspense",
      [("The Shadows of Doubt", "Suspense")], words), None)
check("control: another show's copy is no witness", DT.restore_cut_from_copy("The Silver Clippe", "Gunsmoke",
      [("Menace to the Silver Clipper", "The Adventures of Superman")], words), None)
check("control: a short cut is not restored", DT.restore_cut_from_copy("Clippe", "Superman",
      [("Menace to the Silver Clipper", "The Adventures of Superman")], words), None)

# B12 (DECISIONS 042): a "-0" the episode's own file name ends with.
check("a file's -0 tail goes", DT.strip_file_zero("(Redub) BEAU GESTE-0", ["Escape 48-06-06 (Redub) BEAU GESTE-0.mp3"]),
      "(Redub) BEAU GESTE")
check("control: a -0 no file carries stays", DT.strip_file_zero("BEAU GESTE-0", ["Escape_48-06-06_Beau_Geste.mp3"]), "BEAU GESTE-0")
check("control: a cut date is not a -0 tail", DT.strip_file_zero("KLIK Radio Lai Khe. 1968-01-0", ["KLIK Radio Lai Khe. 1968-01-0.mp3"]),
      "KLIK Radio Lai Khe. 1968-01-0")
check("a king's number spelled as the file spells it", DT.numeral_from_files("Mary 1",
      ["Cavalcade of Kings xx-xx-xx (31) Mary I.mp3", "ACavalcadeOfKingsXx-xx-xx31Mary1.mp3"]), "Mary I")
check("a numeral split letter by letter, joined as the file spells it", DT.numeral_from_files("Henry V I I I Part 1",
      ["Cavalcade of Kings xx-xx-xx (28) Henry VIII Part 1.mp3"]), "Henry VIII Part 1")
check("control: Richard 1 with no file that spells a numeral stays", DT.numeral_from_files("Richard 1",
      ["Cavalcade of Kings xx-xx-xx (12) Richard 1.mp3", "ACavalcadeOfKingsXx-xx-xx12Richard1.mp3"]), "Richard 1")
check("control: a file with another value is no evidence", DT.numeral_from_files("Henry V I I I Part 1",
      ["Henry VII Part 1.mp3"]), "Henry V I I I Part 1")
check("control: Part 1 is not a king's number", DT.numeral_from_files("King John Part 1", ["King John Part I.mp3"]),
      "King John Part 1")
check("control: another title's -0 file is no evidence", DT.strip_file_zero("The Brute-0", ["Escape Beau Geste-0.mp3"]), "The Brute-0")

# CT-09 (audit 2026-12): raw file codes and upload tags never show; what is left is the title or nothing.
for raw, want in (("of 5 The Big Strike (Play)", "The Big Strike (Play)"), ("Hogan Murder Case (256-44) OTRRPG", "Hogan Murder Case (256-44)"),
                  ("Casacsh 002240 a access", ""), ("cueth 000353 a access.HD", ""), ("A access", ""),
                  ("Access to Heaven", "Access to Heaven"), ("Of Mice and Men", "Of Mice and Men")):
    check("file residue: " + raw, DT.strip_uploader_note(raw), want)
check("a title that was only a file code is composed from the date", DT.decide_episode("A access", "Odyssey", "1950-03-04", None)[1], "composed")
# CT-07: music sets, albums, jingles and concerts are out of scope by name (026).
for n, want in (("Allied Radio Artists Radio Jingles", "out_of_scope_music_set"), ("Basic Music Library", "out_of_scope_music_set"),
                ("Space Original Album", "out_of_scope_music_set"), ("Lux Radio Theater", None), ("Family Album", None)):
    check("scope by name: " + n, DT.series_withheld(n, "x", False), want)

# CT-10: an upload-named series whose name is a label or tape number is a file name (028).
for n, own, want in (("AFRS-040", True, "series_name_is_an_identifier"), ("Parlophone R5387", True, "series_name_is_an_identifier"),
                     ("Episode8", True, "series_name_is_an_identifier"), ("Thackeray1", True, "series_name_is_an_identifier"),
                     ("Track 2 of 6", True, "series_name_is_an_identifier"), ("Unit 99", False, None), ("Unit 99", True, "series_name_is_an_identifier")):
    got = DT.series_withheld(n, "x", own)
    check(f"label number {n} (own={own})", got, want)

# MEASURES (copy): an episode's title does not repeat its show's name and date above the page that already says both
# IF RED (2): fix before the next publish
# SEEN RED: catalog/tools/display_text.py: `shown = quoted_echo(shown, series_name, air_date)` -> `shown = shown`
LUX = "Lux Radio Theater 'Mr. Deeds Goes to Town' - Feb 1, 1936"
check("show name, quoted title and the air date: the title alone", DT.decide_episode(LUX, "Lux Radio Theater", "1936-02-01", None)[0], "Mr. Deeds Goes to Town")
check("control: a date that is not the air date stays", DT.quoted_echo(LUX, "Lux Radio Theater", "1937-02-01"), LUX)
check("control: another show's name stays", DT.quoted_echo(LUX, "Suspense", "1936-02-01"), LUX)

# MEASURES (copy): an uploader's note about a log, a date doubt or a reel is not part of the title a listener reads
# IF RED (2): fix before the next publish
BIG = "Bobby is sent away when his mother is jailed) (REHEARSAL) (RGI's log claims last show of season"
shown = lambda t: DT.decide_episode(t, "Big Town", "1939-06-30", None)[0]
check("a log note, its rehearsal label and the stray bracket go", shown(BIG), "Bobby is sent away when his mother is jailed")
check("the rehearsal fact is still read from the source's title", BR.recording_kind(BIG), "rehearsal")
check("who prepared a log goes", shown("The Highwayman (This Log was originally prepared by Ann Lee)"), "The Highwayman")
check("a log named after a dash goes", shown("Welcome Home - (from Goldin's log)"), "Welcome Home")
check("a list's repeat-title bookkeeping goes, square brackets too", DT.strip_log_notes("Alibi Ike [repeat title of 44-02-19 #08]"), "Alibi Ike")
check("a date doubt goes", DT.strip_log_notes("A Study in Wax (Question Date)"), "A Study in Wax")
check("an upload's update mark goes mid-title", DT.strip_log_notes("#027 (Update New) A Bit of Logic"), "#027 A Bit of Logic")
check("a reel code and the copy number go", DT.strip_log_notes("Hired Wife (JD Reel 1540) 2"), "Hired Wife")
check("a reel code keeps the bracket before it", DT.strip_log_notes("Gun Maker (FD) BB REEL 0185b TRACK 4)"), "Gun Maker (FD)")
for kept in ("The Lodger (audition)", "Dead Man (REHEARSAL)", "Sally Plans a Date (damaged disc late start)",
             "Frankenstein (Repeat of 1931-08-03)", "Log of the Black Parrot", "The Confession (aka Goldin Rule)"):
    check(f"control: {kept} stays", DT.strip_log_notes(kept), kept)

print(f"{ran - failed}/{ran} passed")
sys.exit(1 if failed else 0)
