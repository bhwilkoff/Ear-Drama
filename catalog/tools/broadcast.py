"""The night a broadcast aired: hour, length, sustaining, a series' runs, and audition or
rehearsal, computed once for every client (docs/CATALOG-CONTRACT.md §3.1a).

The research database keeps OTRRpedia's run histories per series (`program_runs`). No fact is
better than a likely one, so an episode gets an hour or "sustaining" only when exactly one run
covers its full air date, that run is a US national network's, and its weekday agrees.
"""
import datetime
import json
import re

import networks as NW
import polish as PL
import sponsors as SP

# A run's hour is Eastern only on a national network; a syndicated or station run has no one hour.
NATIONAL = {"NBC", "NBC Red", "NBC Blue", "Blue", "ABC Blue", "ABC", "CBS", "Mutual"}
DAYS = ("M", "Tu", "W", "Th", "F", "Sa", "Su")   # date.weekday() order
FULL_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
TIME = re.compile(r"^\s*(\d{1,2}):([0-5]\d)\s*([AP])\.?M\.?\s*$", re.I)
AUDITION_WORD = re.compile(r"audition|rehears|rehersal", re.I)
# A label: the word alone inside brackets, or set off by a dash. "Jane Rehearses", "The
# Audition" and a bare "Audition" may be the story, so they are not labels.
_LABEL_WORD = r"(?:dress\s+)?(audition|rehearsal)(?:\s+(?:show|program))?(?:\s*#?\s*\d+)?"
LABEL = re.compile(r"(?:[(\[]|(?:(?<=\s)|(?<=[\"'”’)\]]))[-–—]+|[-–—]+(?=\s))\s*" + _LABEL_WORD +
                   r"\s*\.?\s*(?=$|[)\](\[]|[-–—])", re.I)


def recording_kind(title):
    """'audition', 'rehearsal' or None, from a label in the source's own title."""
    found = {m.group(1).lower() for m in LABEL.finditer((title or "").replace("_", " "))}
    return found.pop() if len(found) == 1 else None


def clock(text):
    """'8:00 PM' -> '20:00', or None."""
    m = TIME.match(text or "")
    if not m or not 1 <= int(m.group(1)) <= 12:
        return None
    hour = int(m.group(1)) % 12 + (12 if m.group(3).upper() == "P" else 0)
    return f"{hour:02d}:{m.group(2)}"


def weekdays(text):
    """'M,W,F' -> ['M', 'W', 'F'], or [] when any part is not a day."""
    parts = [p.strip() for p in (text or "").split(",") if p.strip()]
    return [d for d in DAYS if d in parts] if parts and all(p in DAYS for p in parts) else []


def load(db):
    """series_key -> the series' dated runs, as dicts, identical rows once."""
    cols = {r[1] for r in db.execute("PRAGMA main.table_info(program_runs)")}
    if not {"series_key", "network", "country", "start", "end", "day", "time", "length_min", "sponsor"} <= cols:
        return {}
    out = {}
    for key, net, country, start, end, day, time, length, sponsor in db.execute(
            'SELECT series_key, network, country, start, "end", day, time, length_min, sponsor FROM program_runs'):
        if not start or not FULL_DATE.match(start):
            continue
        name = NW.canonical_network(net)
        run = (start, end if end and FULL_DATE.match(end) else None, tuple(weekdays(day)), clock(time), name,
               NW.NON_US_NAMES.get(name) is None and country == "USA",
               length if isinstance(length, int) and 0 < length <= 180 else None, SP.corrected(key, (sponsor or "").strip()) or None)
        out.setdefault(key, set()).add(run)
    keys = ("start", "end", "days", "time", "network", "us", "minutes", "sponsor")
    return {k: [dict(zip(keys, r)) for r in sorted(v, key=lambda r: tuple("" if x is None else str(x) for x in r))]
            for k, v in out.items()}


def hour(run, runs):
    """The run's hour, or None where the source's AM or PM cannot be trusted. OTRRpedia types "8:00 AM"
    for evening runs (The War of the Worlds, 1938-10-30), so a morning hour beside an evening run of the
    same series, or one before 6 AM, is no hour at all."""
    t = run["time"]
    if not t or t < "06:00" or (t < "12:00" and any((r["time"] or "") >= "17:00" for r in runs)):
        return None
    return t


def covering(runs, date):
    """The runs on the air on `date`. A run with no end is known only for its first day."""
    return [r for r in runs if r["start"] <= date <= (r["end"] or r["start"])]


def episode_facts(runs, sponsor_runs, series_key, air_date, network, titles):
    """(air_time, air_minutes, sustaining) for an episode; each None unless the source supports it.

    `runs` and `sponsor_runs` are load()'s and sponsors.load()'s results for the episode's
    series, `network` the episode's own witness, `titles` every title a source gave it."""
    none = (None, None, None)
    try:
        day = DAYS[datetime.date.fromisoformat(air_date or "").weekday()]
    except ValueError:   # no date, or only a month
        return none
    if unaired(titles):
        return none
    on = covering(runs, air_date)
    if len(on) != 1:
        return none
    run = on[0]
    if not run["us"] or run["network"] not in NATIONAL or day not in run["days"]:
        return none
    if network and NW.fold_network(network, air_date) != NW.fold_network(run["network"], air_date):
        return none
    time = hour(run, runs)
    minutes = run["minutes"] if time else None
    sustaining = None
    if run["sponsor"] and run["sponsor"].lower() == "sustained":
        named = [s for _a, _b, _x, s in sponsor_runs.get(series_key, ()) if s and s.lower() not in SP.NOT_SPONSORS]
        words = [" " + SP._words(t) + " " for t in titles]
        if not SP.sponsor_for(sponsor_runs, series_key, air_date) and \
                not any(" " + SP._words(s) + " " in t for s in named if SP._words(s) for t in words):
            sustaining = 1
    return time, minutes, sustaining


def _backer(run, sponsor_runs):
    """{"sponsor": name} or {"sustaining": True} for one run, or {} when the source is mixed."""
    text = run["sponsor"] or ""
    if text.lower() == "sustained":
        return {"sustaining": True}
    if not text or text.lower() in SP.NOT_SPONSORS:
        return {}
    # program_runs carries an open-ended sponsor into every later run; the dated sponsor runs close it.
    last = run["end"] or run["start"]
    for start, end, exclusive, name in sponsor_runs:
        if name == text and start <= last and (end is None or (run["start"] < end if exclusive else run["start"] <= end)):
            return {"sponsor": PL.small_words(text)}
    return {}


def _disagree(a, b):
    """True when two history rows cannot both be right: one network, a shared weekday, overlapping
    dates, two hours. OTRRpedia lists some runs twice, once by a Central clock, and nothing says which.
    A run that ends the day the next begins is a time change, not a disagreement."""
    nets = {a["network"], b["network"]}
    one_network = len(nets) == 1 or nets in ({"NBC", "NBC Red"}, {"NBC", "NBC Blue"})
    if not (one_network and a["time"] != b["time"] and set(a["days"]) & set(b["days"])):
        return False
    first, last = max(a["start"], b["start"]), min(a["end"] or a["start"], b["end"] or b["start"])
    one_day = any(r["start"] == (r["end"] or r["start"]) for r in (a, b))
    return first < last or (one_day and first == last)


def unaired(titles):
    """An audition or a rehearsal did not air (contract §3.1a): any title a source gave it says so."""
    return any(AUDITION_WORD.search(t or "") for t in titles)


def in_run(row, air_date):
    """Whether an episode aired on `air_date` belongs to the history row `row` (contract §3.1a)."""
    if not FULL_DATE.match(air_date or ""):
        return False
    try:
        day = DAYS[datetime.date.fromisoformat(air_date).weekday()]
    except ValueError:
        return False
    return bool(covering([row], air_date)) and day in row["days"]


def series_runs(runs, sponsor_runs, dates=None, episodes=()):
    """A series' broadcast history: its US national-network runs that name a day and a time, oldest first.
    `dates`, when given, keeps only runs that cover one of them (a series that shared its name with
    another production). Rows that disagree on the hour (_disagree) are all left out.
    `episodes` are the series' served (id, air date, unaired) triples: each row says how many are its own
    (`count`) and, when any, the earliest (`first`). An audition or rehearsal dated inside the row is not
    its own; `unaired` lists those ids so a client leaves out the same ones."""
    out = []
    for r in runs:
        time = hour(r, runs)
        if not (r["us"] and r["network"] in NATIONAL and r["days"] and time):
            continue
        if dates is not None and not any(covering([r], d) for d in dates):
            continue
        row = {"start": r["start"], "end": r["end"], "days": list(r["days"]), "time": time,
               "network": r["network"], **_backer(r, sponsor_runs)}
        if row not in out:
            out.append(row)
    out = [a for a in out if not any(_disagree(a, b) for b in out)]
    for row in out:
        own = sorted((air, eid) for eid, air, off in episodes if not off and in_run(row, air))
        out_of_it = sorted(eid for eid, air, off in episodes if off and in_run(row, air))
        row["count"] = len(own)
        if out_of_it:
            row["unaired"] = out_of_it
        if own:
            row["first"] = own[0][1]
    return sorted(out, key=lambda r: (r["start"], r["end"] or "", r["days"], r["time"]))


def dumps(rows):
    return json.dumps(rows, ensure_ascii=False, separators=(",", ":")) if rows else None
