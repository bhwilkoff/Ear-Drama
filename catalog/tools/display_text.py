"""What text a listener is shown, and what is withheld (owner ruling 2026-10-31, catalog DECISIONS 025).

Raw uploader text (a file name, an identifier, a folder date, a rip string) never reaches a display field; it
stays in the `raw_` columns for provenance and search. For each episode, in order:

  1. the source's title, cleaned (titles.py), when it reads as a title;
  2. a title composed from the episode's own data: "Suspense, April 26, 1952" (series name + air date) or
     "Gunsmoke, episode 112" (series name + number); the fields used are recorded, nothing is invented;
  3. otherwise the episode is withheld from the apps, with a reason code. It stays in the research database.

A series whose shown name is still an upload habit (a date, a run-together identifier, a lowercase
identifier, an uploader's grab bag with no program behind it) is withheld with all its episodes.
"""
import re

import field_defects as FD
import otr_parse as OP
import polish as PL
import text_defects as TD

MONTHS = ("January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December")
FULL_DATE = re.compile(r"^(19\d\d|20\d\d)-(\d\d)-(\d\d)$")

GRAB_BAG = re.compile(r"^(?:otrr\s+)?(?:singles\s*(?:&|and)\s*doubles(?:\s+collection)?|misc(?:ellaneous)?|various|assorted|"
                      r"afrs\s+collection|old[- ]?time[- ]?radio(?:\s+(?:collection|shows?))?|odds\s*(?:&|and)\s*ends)$", re.I)
FILE_NAMED = re.compile(r"\d{6,}|[A-Za-z]\d{3,}[A-Za-z]|\b(?:x{3,}|afrs\d+)\b|[^\W\d_]{16,}", re.I)
COUNTED_BAG = re.compile(r"^\d[\d,]*\+?\s+(?:[A-Za-z']+\s+){0,3}(?:shows?|episodes?|programs?|programmes?|broadcasts?|recordings?)$", re.I)
GENRE_YEAR = re.compile(r"^[^\W\d_]+(?:\s+[^\W\d_]+){0,3}\s+(?:19|20)\d\d$")
V_DISC = re.compile(r"\bV[- ]?Discs?\b|\b(?:Basic Music|Music Transcription) Library\b", re.I)   # AFRS's music library discs
FILE_DURATION = re.compile(r"(?<![A-Za-z0-9])\d{1,3}m\d{1,2}s(?![A-Za-z0-9])", re.I)
DURATION_TOKEN = re.compile(r"^\(?\d{1,3}m\d{1,2}s\)?\s+|\s+(?:[-\u2013]\s*)?\(?\d{1,3}m\d{1,2}s\)?$", re.I)
IDENTIFIER_TITLE = re.compile(r"^[^\W\d_]+\d+$")
HARD_TITLE = {"IDENT", "GLUED", "RIPTAG", "COUNT", "UPLOADER", "MOJIBAKE", "CODE", "FILE", "DOUBLED"}
INTRO_TRACK = re.compile(r"^(?:old[- ]time radio researchers(?: group)? (?:introduction|information)|otrr (?:introduction|information)|"
                         r"kbps(?:\[\d+\])?|old[- ]time radio(?: \d+)?)$", re.I)
HARD_NAME = {"IDENT", "GLUED", "RIPTAG", "COUNT", "UPLOADER", "MOJIBAKE", "CODE", "FILE", "DOUBLED"}
LONG_NAME = 60
GENERIC_TITLE = re.compile(r"^(?:(?:xx\s+)*no\s+title|(?:episode|ep|deel|program|file|track|nr|no|side|disc|show|production|tape|reel|recording)\.?\s*[\d.\-]*)$", re.I)
# A log's or an uploader's stand-in for a title it did not have ("?? Title Unknown ??", "No Title Given", "Untitled"):
# never a title, so the episode's title is composed from its date or number, or withheld (owner 2026-11-27).
PLACEHOLDER_TITLE = re.compile(r"^[?*\s\-\u2013.]*(?:title\s+(?:unknown|not\s+known)|unknown\s+title|no\s+title(?:\s+given)?|"
                               r"untitled(?:\s+episode)?|unknown|n/a|tba|tbd)[?*\s\-\u2013.]*$", re.I)
AIRED_FRAGMENT = re.compile(r"\b(?:aired|air\s?date)\s+[\d/ ,-]*$", re.I)

SCOPE_REASONS = {"concert": "out_of_scope_concert", "lecture": "out_of_scope_lecture", "music": "out_of_scope_music_set",
                 "sports": "out_of_scope_sports"}
# A grab bag (DECISIONS 032) is withheld as a series only after P-10 folds every broadcast of it another series
# holds into that series: it gives broadcasts, never keeps or receives one.
BAG_REASONS = {"series_is_a_grab_bag", "series_is_an_uploaders_grab_bag"}
SERIES_REASONS = {"S_DATED": "series_name_is_a_date", "S_RUNTOGETHER": "series_name_is_an_identifier",
                  "S_LOWER": "series_name_is_an_identifier", "S_COLLECTION": "series_is_an_uploaders_grab_bag"}


OUT_OF_SCOPE_NAME = re.compile(r"\b(?:jingles?|concerts?|orchestras?|music(?:al)? library|mini\s?albums?|original albums?|film music|"
                               r"symphon(?:y|ic))\b|\bsingers\b", re.I)


# A repository's access-copy file name ("Casacsh 002125 P01 access", "Tape1 access.HD"): a call number and a copy
# class, never a title (CT-09).
ACCESS_COPY_CODE = re.compile(r"^(?:[A-Za-z]{2,10}\s+)?(?:[A-Za-z]{0,10}\d\w*\s+)+access(?:\.HD)?$", re.I)

SERIES_LABEL_NUMBER = re.compile(r"^(?:[^\W\d_]+(?:\s[^\W\d_]+)?[\s-]?[A-Za-z]?\d{1,6}|track\s*\d+\s*of\s*\d+|[A-Za-z]\d\s+[A-Za-z]{2,5}\s+\d+)$", re.I)


def series_withheld(shown_name, key, own_key):
    """The reason a series is not shown, or None. `own_key`: the series exists only because an upload named it
    (no spine, OTRR or editorial source knows it); a grab bag is judged only then."""
    if not shown_name:
        return "series_name_has_no_words"
    if not re.search(r"[^\W\d_]", shown_name):
        return "series_name_is_a_date" if "S_DATED" in TD.series_defects(shown_name, key) else "series_name_has_no_words"
    if not (key or "").startswith("librivox") and (len(shown_name) > LONG_NAME or FILE_NAMED.search(shown_name) or TD._runtogether(shown_name)):
        return "series_name_is_a_file_name"
    if own_key and (COUNTED_BAG.match(shown_name.strip()) or GENRE_YEAR.match(shown_name.strip())):
        return "series_is_an_uploaders_grab_bag"
    if own_key and SERIES_LABEL_NUMBER.match(shown_name.strip()):
        return "series_name_is_an_identifier"
    if OUT_OF_SCOPE_NAME.search(shown_name):
        return "out_of_scope_music_set"
    for c in TD.series_defects(shown_name, key):
        if c == "S_COLLECTION" and not (own_key or GRAB_BAG.match(shown_name.strip())):
            continue
        return SERIES_REASONS[c]
    if AIRED_FRAGMENT.search(shown_name) or set(FD.text_defects(shown_name, "name")) & HARD_NAME:
        return "series_name_is_a_file_name"
    return None


def placeholder_title(t, series_name=None):
    """True for a stand-in where a title should be, alone or after the series' own name ("Ceiling Unlimited Title Unknown")."""
    t = (t or "").strip()
    if PLACEHOLDER_TITLE.match(t):
        return True
    name = (series_name or "").strip()
    return bool(name) and t.casefold().startswith(name.casefold()) and bool(PLACEHOLDER_TITLE.match(t[len(name):].lstrip(" -\u2013:,")))


def readable_title(t):
    t = (t or "").strip()
    if not t or GENERIC_TITLE.match(t) or PLACEHOLDER_TITLE.match(t) or not re.search(r"[^\W\d_]{3}", re.sub(r"[\[{][^\]}]*[\]}]", " ", t)):
        return False
    bad = set(TD.title_defects(t)) & {"T_EMPTY", "T_RUNTOGETHER"}
    if bad:
        return False
    if " " not in t and t == t.lower() and not re.search(r"\d", t):
        return False   # one lowercase token: an identifier
    if ACCESS_COPY_CODE.match(t):
        return False   # "Casacsh 002125 P01 access": a repository's call number and copy class
    if FILE_DURATION.search(t):
        return False   # "56m10s": a ripper's running time, so the whole string is a file name
    if IDENTIFIER_TITLE.match(t):
        return False   # one word and a number ("TopSecret15", "Hunting300"): a file name, not a title
    if set(FD.text_defects(t, "title")) & HARD_TITLE:
        return False   # a habit polish.py could not undo: composed from data or withheld
    return True


def episode_out_of_scope(title):
    """The reason an episode is not shown for being music, from its own title ("048 V-Disc A Chorus and Organ"), or None."""
    if INTRO_TRACK.match((title or "").strip()):
        return "out_of_scope_not_a_program"
    return "out_of_scope_music_record" if V_DISC.search(title or "") else None


def repair_apostrophe(shown, aliases):
    """A name the source spelled without its apostrophe, set back from a name a registry spells with it
    ("The Witchs Tale" from the alias "The Witch's Tale"): the same letters, one such spelling, no guess."""
    if not shown or re.search(r"['\u2019]", shown):
        return shown
    flat = lambda x: re.sub(r"['\u2019]", "", x).casefold()
    good = {a.strip() for a in aliases or () if re.search(r"\w['\u2019](?:s|t|re|ll|d|ve|m)\b|s['\u2019](?!\w)", a)
            and flat(a) == shown.casefold() and a != a.upper() and a != a.lower() and not TD.series_defects(a)}
    return good.pop() if len(good) == 1 else shown


def compose_title(series_name, air_date, num):
    """(title, fields used) from the episode's own data, or None."""
    m = FULL_DATE.match(air_date or "")
    if m and 1 <= int(m.group(2)) <= 12:
        return f"{series_name}, {MONTHS[int(m.group(2)) - 1]} {int(m.group(3))}, {m.group(1)}", ["series.name", "episodes.air_date"]
    if num:
        return f"{series_name}, episode {num}", ["series.name", "episodes.num"]
    return None


ISO_IN_TITLE = re.compile(r"(?<![\d])((?:19|20)\d\d)[-.](\d\d)[-.](\d\d)(?!\d)")


UPLOADER_NOTE = re.compile(r"\s*\*{2,}[^*]*\*{2,}")


FILE_RESIDUE = re.compile(r"^of\s+\d+\s+(?=\S)|\s*\bOTRRPG?\b\s*|(?:\s*\b[A-Za-z]+\s+\d{5,}\s+)?\s*\b[A-Za-z]\s+access(?:\.HD)?\s*$")


def strip_uploader_note(text):
    """An uploader's asterisk-wrapped note ("The Shadow Recreations **Updated 1 27 **") is raw upload residue: removed.
    So is a leading "of 5" (the tail of "1 of 5"), an OTRRPG tag, and a trailing file code ("Casacsh 002240 a access.HD";
    CT-07, CT-09): what is left is the title, or nothing, and the title is composed from the record's data."""
    t = re.sub(r"\s{2,}", " ", UPLOADER_NOTE.sub("", text or "")).strip()
    return re.sub(r"\s{2,}", " ", FILE_RESIDUE.sub(" ", t)).strip(" -\u2013")


ARCHIVE_CODE = re.compile(r"\s*[(\[]\s*(?:[A-Z]{1,4}\s+)?(?:REEL|TAPE|DISC)\s*#?\d[\w.\-]*(?:\s+TRACK\s*\d+)?\s*[)\]]\s*$", re.I)


def strip_archive_code(title):
    """A trailing reel, tape or disc code an uploader added ("Poison Gas (BB REEL 0552)") is residue: removed."""
    return ARCHIVE_CODE.sub("", title or "").strip()


# A bracketed note about the uploader's research or source, not about the program: whose log says what, a doubt about
# a date, a reel or tape, a list's bookkeeping, a re-upload. A bracket the upload never closed runs to the end. What a
# listener needs before pressing play (skips, a damaged disc, "incomplete") and a repeat of a dated broadcast are not here.
_LOG_NOTE_BODY = (
    r"[^()\[\]]*\b(?:RGI|Goldin)(?:'?s)?\s+log\b[^()\[\]]*"
    r"|(?:this\s+)?log\s+(?:was\s+)?origin[^()\[\]]*"
    r"|(?:question|approx(?:imate)?|script)\s+date|date\s+added\s+to\s+force[^()\[\]]*|[^()\[\]]*\bbad\s+date\b[\s!]*"
    r"|sometimes\s+misdated[^()\[\]]*|listed\s+in\s+(?:the\s+)?(?:NY|New\s+York)\s+Times[^()\[\]]*"
    r"|according\s+to\s+script|no\s+script\s+#\d+\s+produced|possible\s+re-?used\s+script|repeat\s+title\s+of[^()\[\]]*"
    r"|unmarked\s+tape|shellac\s+disc|78\s?rpm|need|maybe\s+better|raw\s+dub|broadcast\s+master|upgrade"
    r"|updated?(?:\s+new)?(?:\s*-\s*pr\s+snd[^()\[\]]*)?|fixed\s+skips[^()\[\]]*|corrected\s+for\s+microphone\s+problem")
LOG_NOTE = re.compile(r"(?:\s+-)?\s*[(\[]\s*(?:" + _LOG_NOTE_BODY + r")\s*(?:[)\]]|$)", re.I)
# "(BB REEL SH10 TRACK 4)", "(JD Reel 1540) 2" (the last number is the copy's), and the same with a wrong opening bracket
REEL_NOTE = re.compile(r"(?:\s*[(\[]|\s+\))?\s*\b(?:BB|JD)\s+REEL\s+[\w.]+(?:\s+TRACK\s+[\d-]+)?[)\]](?:\s+\d$)?", re.I)
KIND_LABEL = re.compile(r"\s*[(\[]\s*(?:audition|rehearsal)\s*[)\]]", re.I)


def strip_log_notes(title):
    """The title without an uploader's source notes (LOG_NOTE, REEL_NOTE). An audition or rehearsal label beside such
    a note goes with it (broadcast.recording_kind keeps the fact, read from the source's title); a label standing alone
    stays. A closing bracket left without its opening one at the end goes too."""
    t = title or ""
    left = REEL_NOTE.sub("", LOG_NOTE.sub("", t))
    if left == t:
        return t
    left = re.sub(r"\s{2,}", " ", KIND_LABEL.sub("", left)).strip(" -\u2013")
    if left.endswith(")") and left.count(")") > left.count("("):
        left = left[:-1].rstrip()
    return left


def drop_impossible_date(title):
    """A date no calendar holds ("1946-05-38", "1949-09-00") is a file name's code, not a date: it goes with
    the short code before it, or an "aka" tail, and the words of the title stay."""
    for m in ISO_IN_TITLE.finditer(title or ""):
        if 1 <= int(m.group(2)) <= 12 and 1 <= int(m.group(3)) <= 31:
            continue
        head, tail = title[:m.start()], title[m.end():].strip()
        if tail and len(head.split()) <= 2:
            return re.sub(r"^#\d+\s*", "", tail)
        if not tail:
            return re.sub(r"(?:\s*aka)?\s*\b[A-Za-z]{0,3}$", "", head)
    return title


def spell_iso_dates(title, air_date):
    """No ISO date on screen (owner 2026-11-04): a date the title repeats from the record's own air date is
    dropped with its brackets and separators (the date line already shows it); any other is spelled out."""
    def one(m):
        y, mo, d = m.group(1), int(m.group(2)), int(m.group(3))
        if not 1 <= mo <= 12 or not 1 <= d <= 31:
            return m.group(0)
        if f"{y}-{mo:02d}-{d:02d}" == (air_date or ""):
            return "\0"
        return f"{MONTHS[mo - 1]} {d}, {y}"
    t = ISO_IN_TITLE.sub(one, drop_impossible_date(title) or "")
    if "\0" in t:
        t = re.sub(r"\s*[\[(]\s*\0\s*[\])]|\s*[-\u2013\u2014:,]\s*\0|\0\s*[-\u2013\u2014:]\s*|\s*\0", "", t)
        t = re.sub(r"\(\s*\)|\[\s*\]", "", t)
    return re.sub(r"\s{2,}", " ", t).strip(" -\u2013\u2014:,")


TRACK_TAIL = re.compile(r"\.t\d{1,3}$", re.I)
XX_DATE = re.compile(r"^((?:19|20)\d\d)-xx-xx\b\s*[-–:]?\s*(?=\S)", re.I)
TAIL_TAG = re.compile(r"\s*\(([A-Z]{1,4})\)$")
BROADCASTERS = re.compile(r"^(?:[KW][A-Z]{2,3}|NBC|CBS|ABC|MBS|BBC|CBC|AFRS|AFRTS|AFN|RRG|DRF|TV|US|USA|UK|NYC)$")


XX_LEAD = re.compile(r"^(?:x{2,4}[\s-]+)+(?=[A-Za-z]{2})", re.I)


# N13 (2026-11-23): a file name's slots in front of a title. The series' name (or a run of its words, or its fuller
# name ending in it), then a date with xx where the uploader did not know it ("33-xx-xx", "19xx-xx-xx", "195X-XX-XX"),
# a date code ("510716", "50-0524"), and an episode number ("(120)", "(xxx)", "#2225", "031"). The slots restate the
# series and the record's own date and number fields; a year the upload wrote in four digits is kept, as XX_DATE does.
SLOT_XDATE = re.compile(r"(?:(?:(?:19|20)?[\dX]{2}|XX)[-.](?:\d\d|XX)[-.](?:\d\d|XX)|\d\dmmdd)(?!\w)", re.I)
SLOT_DATE = re.compile(r"(?:(?:(?:19|20)?[\dX]{2}|XX)[-.](?:\d\d|XX)[-.](?:\d\d|XX)|\d{1,2}x{4,5}|\d\dmmdd|19\d{6}|\d{6}|\d\d-\d{4}|(?:19|20)\d\d)(?!\w)", re.I)
SLOT_NUM = re.compile(r"\((\d{1,4}|x{2,4})\)|#\s?(\d{1,4})(?!\w)|(\d{1,4}|0?xx)(?=\s|$)", re.I)
SHORT_DATE = re.compile(r"([2-6]\d)-(\d\d)-(\d\d)$")   # "49-03-13": a whole date, year first
DOUBT_NOTE = re.compile(r"^\s*(?:#\d{1,4}\s*)?\((?:question|approx(?:imate)?\.?)\s*date\)", re.I)
# "(East Coast Ver)" in front of the title is about which broadcast this is: it follows the title.
VERSION_LEAD = re.compile(r"^(\((?:east|west) coast[^()]*\))\s*(?=\S)", re.I)
SLOT_SEP = re.compile(r"\s*[-–:,]?\s*")
LEAD_SLOT = re.compile(r"^(?:(\d{1,6})\s+)?\((\d{1,4}|x{2,4})\)\s*[-–:]?\s*(?=[A-Za-z])|^(x{2,4})\)\s*(?=[A-Za-z])"
                       r"|^\d\d(?:x{4}|mmdd)\s+(?:(\d{1,3})\s+)?(?=[A-Za-z])", re.I)
# A note about the file, not the program: its sound, its rip, a cleaning, a date the uploader guessed, a running time.
# A warning a listener needs before pressing play ("(partial)", "(incomplete)", "(no ending)") is not one of these.
COPY_NOTE = re.compile(r"\s*\((?:(?:ai\s+)?cleaned|webrip|ipod audiobook|date approximate|approximate date|muffled|scratchy|"
                       r"redub|pr snd|(?:poor|low|bad)(?: (?:quality|sound|audio))+|\d{2,3}\s?kbps?|(?:\d{1,2}h\s?)?\d{1,3}m\.?"
                       r"(?:\s?\d{1,2}s)?|\d{1,3}\s?(?:mins?|minutes|secs?)\.?)\)|\s+\d{2,3}\s?kbp?s$", re.I)
SITE_TAG = re.compile(r"^(?:www\.)?[A-Za-z0-9-]+\.(?:com|org|net)\s*[-–:]\s*|\s+(?:from|at|via)\s+(?:www\.)?[A-Za-z0-9-]+"
                      r"\.(?:com|org|net)$", re.I)
# "(second audion starring Howard Culver)": the cast is a credit, not the title; the note keeps only its kind.
AUDITION_NOTE = re.compile(r"\s*\((?:(?:first|second|third|1st|2nd|3rd)\s+)?audi(?:ti)?on\s+(?:starring|with)\s+[^()]+\)$", re.I)


PARTIAL_DATE_NOTE = re.compile(r"\((?:xx|\d\d)[-/.]xx[-/.]((?:19|20)\d\d)\)", re.I)   # "(xx-xx-1946)": its year is all it knows


def copy_notes(title):
    """The title without notes about the file (COPY_NOTE), an uploader's website, or a cast note on an audition; a
    partial date note keeps its year."""
    t = AUDITION_NOTE.sub(" (audition)", SITE_TAG.sub("", COPY_NOTE.sub("", title or "")))
    t = PARTIAL_DATE_NOTE.sub(r"(\1)", t)
    return re.sub(r"\s{2,}", " ", t).strip()


def _name_run(words, series_name):
    """True when `words` (tokens) are the series' name: a run of its own words holding one that is not small, or a
    fuller name that ends in all of it ("Mary Noble, Backstage Wife" for Backstage Wife), which counts only before a
    date slot ("Night of Suspense (2)" is a title)."""
    name = name_tokens(series_name or "")
    while words and words[0] in ("the", "a", "an"):
        words = words[1:]
    if not name or not words:
        return False
    n = len(words)
    if n <= 2 and len(name) >= 2 and "".join(words) == "".join(w if w[0].isdigit() else w[0] for w in name):
        return "run"   # "SAK7" for Secret Agent K7: the initials, a word with a digit kept whole
    if any(tuple(name[i:i + n]) == tuple(words) for i in range(len(name) - n + 1)) and \
            any(w not in SMALL_JOIN and not w.isdigit() for w in words):
        return "run"
    if n >= 3 and set(words) <= set(name) and {w for w in name if w not in SMALL_JOIN} <= set(words):
        return "run"   # "Sammy Kaye - Swing and Sway" for Swing and Sway with Sammy Kaye
    if n > len(name) and tuple(words[-len(name):]) == name and (len(name) >= 2 or len(name[0]) >= 4):
        return "fuller"
    return False


def code_date(code):
    """A date code read as the parser reads one (otr_parse: YYMMDD in the 1900s, or YYYYMMDD), as an ISO date when it
    is a real calendar day; "740000", "800100" and "910229" are not."""
    m = re.fullmatch(r"(19\d\d|\d\d)(\d\d)(\d\d)", code or "")
    if not m:
        return None
    y = m.group(1) if len(m.group(1)) == 4 else "19" + m.group(1)
    return f"{y}-{m.group(2)}-{m.group(3)}" if OP.valid_date(y, m.group(2), m.group(3)) else None


WARNING_LEAD = re.compile(r"^(partial|incomplete)\b(?:\s+show\b)?\s*[-:,]?\s*", re.I)


def _rest(rest):
    """What the slots leave, starting a sentence; a warning that leads it ("PARTIAL SHOWRUSTLER") goes to the end in the
    catalog's convention ("(partial)")."""
    m = WARNING_LEAD.match(rest)
    if m and rest[m.end():]:
        rest = f"{rest[m.end():]} ({m.group(1).lower()})"
    return rest[:1].upper() + rest[1:]


def _year(slot):
    m = re.match(r"((?:19|20)\d\d)(?!\d)", slot or "")
    return m.group(1) if m else None


def file_slots(title, series_name):
    """(rest, number, year, date): the title with a file name's leading slots removed, the episode number a slot held
    (or None), a four-digit year a slot held (or None) and the ISO date a valid date code held (or None). A title with
    no such slots comes back unchanged."""
    t = (title or "").strip()
    if FILE_DURATION.search(t):
        return t, None, None, None   # a ripper's running time inside: the whole string is a file name (composed or withheld)
    m = LEAD_SLOT.match(t)
    if m:
        lead, num = m.group(1), m.group(2) or m.group(4)
        year = _year(lead) if lead and len(lead) == 4 else None
        return _rest(t[m.end():].strip()), int(num) if num and num.isdigit() else None, year, code_date(lead)
    pos, year, lead_x, date = 0, None, False, None
    m = SLOT_XDATE.match(t)
    if m and "x" in m.group(0).lower():
        lead_x, year, pos = True, _year(m.group(0)), m.end()
        pos = SLOT_SEP.match(t, pos).end()
    spans = [w for w in re.finditer(r"[^\s,]+", t[pos:])][:9]
    for k in range(len(spans), 0, -1):
        end = pos + spans[k - 1].end()
        kind = _name_run(list(_tokens(t[pos:end])), series_name)
        if not kind:
            continue
        p = SLOT_SEP.match(t, end).end()
        d = SLOT_DATE.match(t, p)
        whole = None   # "49-03-13" after the series' name: a date to keep, spelled, after the title
        if d and re.fullmatch(r"\d{2,4}[-.]\d\d[-.]\d\d", d.group(0)):
            w = SHORT_DATE.match(d.group(0))
            if w and not re.search(r"\d\d", series_name or "") and OP.valid_date("19" + w.group(1), w.group(2), w.group(3)):
                whole, p = f"19{w.group(1)}-{w.group(2)}-{w.group(3)}", SLOT_SEP.match(t, d.end()).end()
            d = None   # a four-digit year stays: spell_iso_dates spells it or drops it against the air date
        strong_date = bool(whole) or bool(d) and (bool(re.search(r"x|mm", d.group(0), re.I))
                                                  or bool(re.fullmatch(r"19\d{6}|\d{6}|\d\d-\d{4}", d.group(0))))
        if whole and DOUBT_NOTE.match(t[p:]):
            whole = None   # the uploader doubts it: not a fact
        if d:
            year = year or _year(d.group(0))
            date = code_date(d.group(0))
            p = SLOT_SEP.match(t, d.end()).end()
        n = SLOT_NUM.match(t, p)
        number = None
        if n:
            bare = n.group(3)
            after = SLOT_DATE.match(t, SLOT_SEP.match(t, n.end()).end())   # "1194 46xxxx": a number, then its date
            if bare and not (bare.startswith("0") or strong_date or lead_x
                             or (after and re.search(r"x|mm", after.group(0), re.I))):
                n = None
            else:
                v = n.group(1) or n.group(2) or bare
                number = int(v) if v.isdigit() else None
                p = n.end()
                d2 = SLOT_DATE.match(t, SLOT_SEP.match(t, p).end())   # "#001 390508", "011 4xxxxx": a date code after
                if d2 and (re.search(r"x|mm", d2.group(0), re.I) or re.fullmatch(r"\d{6}", d2.group(0))):
                    p = d2.end()
                    date = date or code_date(d2.group(0))
        if not (strong_date or lead_x or (n and kind == "run")):
            continue
        rest = t[SLOT_SEP.match(t, p).end():].lstrip(")").strip()
        rest = re.sub(r"^\((?:poss|prob|approx(?:imate)?|question)\.?(?:\s*date)?\)\s*", "", rest, flags=re.I)   # a doubt about the date code, gone with it
        version = VERSION_LEAD.match(rest)
        if version:
            rest = f"{rest[version.end():]} {version.group(1)}"
        if rest.startswith("(") or re.match(r"\d\d?[-/]\d\d?[-/]\d\d", rest):
            # a note where the title should start ("(damaged disc) incomplete"), or a date the slots would leave in
            # front ("#087 02-13-49 VALENTINE"): not a title, so the slots stay
            return t, None, None, None
        if whole and rest:
            rest = re.sub(r"\s*\(R\)$", "", rest)   # "(R)", a repeat's mark beside the date, is the file's
            rest, date = f"{rest} ({whole})", date or whole
        return _rest(rest), number, year, date
    if lead_x:
        rest, number, y, date = file_slots(t[pos:], series_name)   # "87-xx-xx (11) The Outsider": the lead number after it
        return rest, number, year or y, date
    return t, None, None, None


# Round 3 (owner 2026-11-20, "the individual item perspective"): classes of residue an upload left in a title.
# The record has no field for a repeat, and the source's "(Repeat of 1931-08-03)" or "(Repeat of # 122)" is a
# note about another file, so it goes (one that names the original's date stays: that is a fact); "#84 on list" is a position in an uploader's list, not the program's words.
REPEAT_NOTE = re.compile(r"\s*[(\[]\s*(?:(?:first|second|third|fourth)\s+)?(?:a\s+)?re-?(?:peat|run|broadcast)(?:\s+of\s*(?:#\s*|no\.?\s*)?"
                         r"(?![\w#.\-/ ]*(?:\b(?:19|20)\d\d\b|\b\d\d[-/ ]\d\d[-/ ]\d\d\b|[A-Z][a-z]{2,8}\s+\d))[\w#.\-/ ]{1,14})?\s*[)\]]", re.I)
LIST_POSITION = re.compile(r"\s*[-–,]?\s*[(\[]?\s*#\d{1,4}\s+on\s+(?:the\s+)?list\s*[)\]]?\s*$", re.I)
ECHO_SEPARATOR = re.compile(r"^(?:(?:\d{3,4}|[Xx]{3,6})\s*[-\u2013]\s*)?(.{2,60}?)\s*(?:\s[-–]\s|-|:|–)\s*(?=\S)")
# An apostrophe an upload lost, set back only where the word cannot be anything else: "whos" before a word that
# only a verb or article follows ("Whos on First"), and a given name and s before a thing a person owns
# ("Princess Elizabeths Wedding"). A surname, or any name outside the list, is never touched.
WHOS_BEFORE = {"on", "in", "at", "there", "here", "afraid", "next", "got", "going", "coming", "the", "a", "an", "that", "this"}
GIVEN_NAMES = {"elizabeth", "mary", "margaret", "victoria", "alice", "helen", "anne", "annie", "jane", "susan", "betty", "lucy",
               "emily", "sarah", "tom", "bob", "jack", "joe", "harry"}   # never one that is also a surname (Roberts, Peters, Edwards)
OWNED_THINGS = {"wedding", "birthday", "coronation", "funeral", "christmas", "honeymoon", "diary", "secret", "wish", "dream",
                "baby", "mother", "father", "wife", "husband", "ghost", "gift", "party", "adventure", "adventures",
                "story", "return", "courtship", "engagement", "confession", "promise", "lesson"}


def restore_apostrophe(title):
    t = re.sub(r"\b(Who)s (?=(\w+))", lambda m: "Who's " if m.group(2).casefold() in WHOS_BEFORE else m.group(0), title or "")
    return re.sub(r"\b([A-Z][a-z]+)s (?=([A-Z][a-z]+))",
                  lambda m: f"{m.group(1)}'s " if m.group(1).casefold() in GIVEN_NAMES and m.group(2).casefold() in OWNED_THINGS
                  else m.group(0), t)


def strip_upload_notes(title):
    """A repeat note ("Earned Reward (Repeat of # 122)") or a list position ("... #84 on list") taken off a title,
    when words are left."""
    t = (title or "").strip()
    rest = DURATION_TOKEN.sub(" ", t).strip()
    if rest != t and readable_title(rest):
        t = rest
    for pat in (REPEAT_NOTE, LIST_POSITION):
        rest = re.sub(r"\s{2,}", " ", pat.sub("", t)).strip(" -–,")
        if rest != t and readable_title(rest):
            t = rest
    return t


def strip_series_echo(title, series_name):
    """"Suspense - The Lodger" in Suspense is "The Lodger": the series' name, then a dash or colon, then words that
    stand alone. The series is already named on the page, so the echo is removed; never when the words left are
    a number, a generic stub or an identifier (readable_title refuses those)."""
    t = (title or "").strip()
    want = name_tokens(series_name or "")
    m = ECHO_SEPARATOR.match(t)
    if want and m and name_tokens(m.group(1)) == want:
        rest = t[m.end():].strip()
        if re.match(r"[A-Za-z]", rest) and len(rest.split()) >= 2 and readable_title(rest) and _fold_words(rest).split()[-1] not in DANGLING:
            return rest[0].upper() + rest[1:]
    return t


def series_possessive(title, series_name):
    """"Tarzans First Birthday" in Tarzan is "Tarzan's First Birthday": a word that is the series' own one-word name
    and an s, before a capitalized word, is that name's possessive; the series' name is the witness to the spelling."""
    t = name_tokens(series_name or "")
    words = re.findall(r"[A-Za-z]+", series_name or "")
    if len(t) != 1 or len(t[0]) < 4:
        return title
    name = next((w for w in words if w.casefold() == t[0]), None)
    if not name or not name[0].isupper():
        return title
    return re.sub(rf"\b{name}s(?= [A-Z])", f"{name}'s", title)


def recurring_tags(titles):
    """The trailing "(DM)", "(JR)" codes a series' titles carry three times or more: a source's or uploader's shelf
    mark, not the program's words. A broadcaster's call letters or a network ("(NBC)", "(WOR)") is a fact, and stays."""
    seen = {}
    for t in titles:
        m = TAIL_TAG.search(copy_notes(t))   # "(FH) (iPod Audiobook)": the code is last once the file note goes
        if m and not BROADCASTERS.match(m.group(1)):
            seen[m.group(1)] = seen.get(m.group(1), 0) + 1
    return {c for c, n in seen.items() if n >= 3}


# Initials, then what an upload put after them: a date (the record's air date shows it), a six-digit date code, a
# "#" or zero-padded episode number, an SxxEyy code. A bare number stays ("MLM 100 Shares of Stock").
SERIES_CODE = re.compile(r"^([A-Z]{2,5})\b\s*(?:(?:19|20)?\d\d[-./]\d{1,2}[-./]\d{1,2}\b\s*)?(?:\d{6}\b\s*)?"
                         r"(?:(?:#\d{1,4}|0\d{1,3})[a-z]?\b\s*)?(?:[-\u2013:]\s*)?(?:S\d{1,2}E\d{1,3}\b\s*(?:[-\u2013:]\s*)?)?")


def strip_series_code(title, series_name):
    """A title led by its series' initials and a number ("OMB #001 1st Show" in Our Miss Brooks, "CGS #055 ..." in
    the Charlotte Greenwood Show, "STSA - S01E04 - ...") is the title after them: the initials restate the series."""
    t, whole = name_tokens(series_name or ""), tuple(_tokens(series_name or ""))
    inits = {i.upper() for i in _initials(t) | _initials(whole) if len(i) >= 2} if len(t) >= 2 else set()
    m = SERIES_CODE.match(title or "")
    if m and m.group(1) in inits and not BROADCASTERS.match(m.group(1)) and m.end() < len(title):
        return title[m.end():].strip()
    return title


SMALL_JOIN = {"a", "an", "and", "at", "by", "for", "in", "of", "on", "the", "to", "with"}
LABEL_NUMBER = re.compile(r"^([A-Za-z]{2,8})\s*(?:#\d{1,4}[a-z]?|Season\s*\d{1,2})\b[\s,.:\u2013-]*")
LABEL_DATE_CODE = re.compile(r"^([A-Za-z]{1,8})\s?(?:\d{8}|\d{6})\b(?:\s*\(\d{1,3}\)|\s+\d{1,3}\b(?=\s+[A-Za-z]))?[\s,.:\u2013-]*")
BARE_NUMBER = re.compile(r"^#\d{1,4}\b[\s,.:\u2013-]*")
RUN_ON_NUMBER = re.compile(r"(?<=[a-z]{3})\d{3}$")
AUDITION_FRAME = re.compile(r"^([A-Za-z]{2,5}\s+[A-Za-z]+)\s*-\s*([^-]{3,}?)\s*-\s*([A-Za-z ]+?)\s+audition$", re.I)


def _label_of(series_name):
    """What an upload may call its series in front of a number: the initials, with a small word either spelled or
    abbreviated ("AbyM" for Adventures by Morse, "AwtL" for Abroad with the Lockharts), one word of the name
    ("Gildersleeve", "AFRS"), compared without case."""
    words = re.findall(r"[A-Za-z]+", re.sub(r"['\u2019]", "", series_name or ""))
    words = [w for w in words if w]
    if len(words) >= 2:
        shapes = [r"(?:%s|%s)" % (w.lower(), w[0].lower()) if w.lower() in SMALL_JOIN else w[0].lower() for w in words]
        if words[0].lower() in ("the", "a", "an"):
            shapes = shapes[1:] if len(shapes) > 1 else shapes
        full = re.compile("(?:%s)$" % "".join(shapes))
        big = [w[0].lower() for w in words if w.lower() not in SMALL_JOIN]
        short = {"".join(big[:k]) for k in range(2, len(big) + 1)}
    else:
        full, short = None, set()
    first = {w.lower() for w in words if len(w) >= 3 and w.lower() not in SMALL_JOIN}

    def is_label(tok):
        t = tok.lower()
        return bool((full and full.match(t)) or t in short or t in first)
    return is_label


def strip_upload_label(title, series_name):
    """An uploader's label in front of a title, removed by class: the series' initials, or a word of its name, then a
    "#" number ("AbyM #001 The City of the Dead", "AwtL #007 ...", "AFRS #76, Guest ..."), a "Season 05" tag, or a six
    or eight digit date code ("AC400320 - Lion Hunting", "AA 19431008 Andys New Wife", "Clock 461110 (02) The Actor");
    a bare "#35" number; a three-digit catalog number run onto the last word ("Whos on First288"). The words that
    are left are the title; when none are, the caller composes from the record's data."""
    t = (title or "").strip()
    is_label = _label_of(series_name)
    for pat in (LABEL_NUMBER, LABEL_DATE_CODE):
        m = pat.match(t)
        if m and is_label(m.group(1)) and readable_title(t[m.end():]) and re.match(r"[A-Za-z]", t[m.end():]):
            return strip_upload_label(t[m.end():], series_name) if pat is LABEL_NUMBER else t[m.end():].strip()
    m = BARE_NUMBER.match(t)
    if m and readable_title(t[m.end():]) and re.match(r"[A-Za-z]", t[m.end():]):
        return t[m.end():].strip()
    if len(t.split()) >= 2:
        t = RUN_ON_NUMBER.sub("", t)
    return t


def strip_audition_frame(title, series_name):
    """"CBS Forecast-The Lodger-Suspense audition" in Suspense: a network and program tag, the title, then the
    series and the word audition. The tags go; the title and the word the upload gave stay."""
    m = AUDITION_FRAME.match(title or "")
    if m and name_tokens(m.group(3)) == name_tokens(series_name or "") and BROADCASTERS.match(m.group(1).split()[0].upper()):
        return f"{m.group(2).strip()} (audition)"
    return title


# P-12 (DECISIONS 033): a shelf or date code an upload put in front of a title ("67073A-Billy Williams", "460507 249.5 A
# Day at Camp"), alone or behind the series' own name ("Crime Does Not Pay-500529-34-Imported Headaches", "The
# Brownstone Theater 45-02-21the Lion and the Mouse"); and a collector's credit where a title should be ("Tom C. Miller
# Collection"). Each is removed; a title with nothing left is composed or withheld.
STATION_ONLY = re.compile(r"^(?:[KW][A-Z]{2,3}|NBC|CBS|ABC|MBS|Mutual|Blue)(?:[-\s]?(?:AM|FM))?,?\s+[A-Z][A-Za-z.]*(?:,?\s+[A-Z]{2})?$")
LEAD_CATALOG_CODE = re.compile(r"^(?:\d{6,7}|\d{5}[A-Za-z])(?:[\s_-]+\d{1,4}(?:\.\d)?)?\s*[-–:]?\s*(?=[A-Za-z])")
LEAD_DATE_CODE = re.compile(r"^(?:\d{6,7}|\d\d[-.]\d\d[-.]\d\d)(?:[\s_-]+\d{1,4}(?:\.\d)?)?\s*[-–:]?\s*(?=[A-Za-z])")
COLLECTOR_CREDIT = re.compile(r"(?:^|\s*[-–]\s*|\s+)[A-Z][a-z]+\s+(?:[A-Z]\.\s*)?[A-Z][a-z]+\s+Collection$")


def strip_catalog_code(t, series_name):
    t = (t or "").strip()
    words = name_tokens(series_name or "")
    if words:
        m = re.match(r"^(?:the\s+)?" + r"[\W_]*".join(map(re.escape, words)) + r"[\s_\-–:]*(?=\d)", t, re.I)
        if m:
            rest = LEAD_DATE_CODE.sub("", t[m.end():], count=1)
            if rest != t[m.end():] and readable_title(rest):
                t = rest
    rest = LEAD_CATALOG_CODE.sub("", t, count=1)
    if rest != t and readable_title(rest):
        t = rest
    t = UPLOADER_TAIL.sub("", t).strip()   # "Silver Eagle Trouble Trail D.D.Teoli Jr. A.C"
    if BROADCASTERS.match(t) or STATION_ONLY.match(t):
        return ""   # "NBC", "WOR, NY": the network, not the title
    if re.fullmatch(r"\([^()]*\)", t.strip()):
        return ""   # "(Radio Comedy)": a note where a title should be
    return COLLECTOR_CREDIT.sub("", t).strip()


def _pre_slots(t):
    """The steps episode_text takes before the slots: notes about the file, a "1942-xx-xx" date, a lead xx."""
    t = copy_notes(t)
    m = XX_DATE.match(t)
    if m:
        t = f"{t[m.end():].strip()} ({m.group(1)})"
    return XX_LEAD.sub("", t)


def episode_text(shown, series_name, tags=(), slots=True):
    """The P-10 classes undone on one title (owner 2026-11-09): a reel track tail ("Six Shooter.Gunsmoke Reel.t01"
    is the reel's name, so no title is left), a date an upload wrote as "1942-xx-xx" (its year kept at the end),
    the series' initials and number in front, a recurring trailing shelf code. Removes; never adds a word."""
    t = (shown or "").strip()
    if TRACK_TAIL.search(t):
        t = TRACK_TAIL.sub("", t).strip()
        if REEL_WORD.search(t) or _norm(t) == _norm(series_name):
            # "Suspense-The Pit and the Pendulum Reel.t01": the reel names its series, then one title.
            parts = [p for p in re.split(r"\s*(?:\.|\s-\s|-)\s*", REEL_WORD.sub("", t).strip(" -.")) if p.strip()]
            rest = [p for p in parts if name_tokens(p) != name_tokens(series_name or "")]
            return rest[0].strip() if len(parts) == 2 and len(rest) == 1 and len(rest[0].split()) >= 2 else ""
    t = _pre_slots(t)
    rest, _num, year, _date = file_slots(t, series_name) if slots else (t, None, None, None)
    if rest != t:
        t = f"{rest} ({year})" if rest and year else rest
    t = strip_catalog_code(t, series_name)
    t = strip_upload_label(t, series_name)
    coded = strip_series_code(t, series_name)
    if coded != t and slots:
        lead = LEAD_SLOT.match(coded)
        rest = coded[lead.end():].strip() if lead else SLOT_XDATE.sub("", coded, count=1).lstrip() if SLOT_XDATE.match(coded) else coded
        lead = LEAD_SLOT.match(rest)
        coded = _rest(rest[lead.end():].strip() if lead else rest) or coded
    t = coded
    t = strip_audition_frame(t, series_name)
    t = strip_upload_notes(t)
    t = strip_series_echo(t, series_name)
    t = series_possessive(t, series_name)
    t = restore_apostrophe(t)
    m = TAIL_TAG.search(t)
    if m and m.group(1) in tags and m.start() > 0:
        t = t[:m.start()].strip()
    return t


DANGLING = {"a", "an", "the", "of", "and", "to", "with", "for", "from", "in", "on", "at", "by"}
LEAD_CODE_WORD = re.compile(r"^([A-Z][a-z])\s+(?=[A-Z])")
TWO_LETTER_WORDS = {"mr", "dr", "st", "ms", "ma", "pa", "al", "ed", "jo", "bo", "oz", "my", "no", "on", "in", "to", "of",
                    "at", "by", "go", "up", "us", "we", "be", "do", "he", "it", "me", "so", "an", "as", "is", "or", "am",
                    "ox", "ye", "la", "le", "el", "de", "di", "du", "da", "yo", "hi", "oh", "ah", "ok", "ty", "vi", "xi"}


def _fold_words(t):
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]+", " ", (t or "").casefold())).strip()


def restore_cut(title, witnesses):
    """P-12 (DECISIONS 033): a title an upload cut off ("The Silver Clippe", "Surprise Awaits the Mayor a") restored
    from a witness title of the same episode (OTRR, GOLDINdex, Haendiges, Wikipedia logs already harvested) that
    begins with every letter of it and goes on, mid-word or past a dangling small word. Returns the witness or None."""
    t = _fold_words(title)
    if len(t.replace(" ", "")) < 4:
        return None
    for w in sorted(witnesses or (), key=lambda x: (len(x), x)):
        f = _fold_words(w)
        if len(f) > len(t) and f.startswith(t) and (f[len(t)] != " " or t.rsplit(" ", 1)[-1] in DANGLING):
            return w.strip()
    return None


def restore_cut_from_copy(title, series_name, copies, words):
    """N13: a title cut mid-word ("The Silver Clippe") restored from another copy of the same broadcast: `copies` are
    the (title, series name) of the other episodes aired the same day; one counts when its show shares a name word
    with this one and its title holds every letter of this one from a word's start and goes on inside the last word.
    The cut word must be one the catalog never uses (`words`: the words its titles use more than once), so a whole
    word ("The Shadow" in "The Shadows of Doubt") is never taken for a cut. Returns the copy's title or None."""
    t = _fold_words(title)
    if len(t.replace(" ", "")) < 8 or len(t.split()) < 2 or t.split()[-1] in words:
        return None
    own = set(name_tokens(series_name or "")) - GENERIC_WORDS - SMALL_INITIAL
    for w, other in sorted(copies or ()):
        if not own & (set(name_tokens(other or "")) - GENERIC_WORDS - SMALL_INITIAL):
            continue
        f = _fold_words(w)
        i = f.find(t)
        while i >= 0:
            if (i == 0 or f[i - 1] == " ") and i + len(t) < len(f) and f[i + len(t)] != " ":
                return w.strip()
            i = f.find(t, i + 1)
    return None


ZERO_TAIL = re.compile(r"(?<=[A-Za-z)])-0$")


def strip_file_zero(title, files):
    """B12 (catalog DECISIONS 042): a "-0" a file's name ends with ("... BEAU GESTE-0.mp3"), carried into the title, goes
    when one of the episode's own files ends with the title's last word and "-0"; a "-0" no file carries stays."""
    m = ZERO_TAIL.search(title or "")
    if not m:
        return title
    last = _fold_words(title[:m.start()]).split()[-1:]
    for f in files or ():
        stem = re.sub(r"\.[A-Za-z0-9]{2,4}$", "", f or "")
        if last and ZERO_TAIL.search(stem) and _fold_words(stem[:-2]).split()[-1:] == last:
            return title[:m.start()].rstrip()
    return title


ROMAN_VALUES = {"I": 1, "V": 5, "X": 10, "L": 50}
NUMERAL_SLOT = re.compile(r"\b([A-Z][a-z]+)\s+((?:[IVXL]\s){1,5}[IVXL]|[1-9]|[IVXL][ivxl]+)(?=\s|$|[,:;)])")


def _roman_value(s):
    s = s.upper()
    if not re.fullmatch(r"(?:XL|L?X{0,3})(?:IX|IV|V?I{0,3})", s) or not s:
        return None
    v = [ROMAN_VALUES[c] for c in s]
    return sum(-x if i + 1 < len(v) and x < v[i + 1] else x for i, x in enumerate(v))


def numeral_from_files(title, files):
    """B12 (catalog DECISIONS 042): a numeral after a name, spelled as the episode's own file name spells it: "Mary 1"
    is "Mary I" when a file of it says "Mary I", "Henry V I I I" (a glued file name split letter by letter) is "Henry
    VIII" when a file says "Henry VIII". The value must match; with no file that spells it, the title stays."""
    if not title or not files:
        return title

    def fix(m):
        name, num = m.group(1), m.group(2)
        if name.casefold() not in PL.REGNAL:
            return m.group(0)
        value = int(num) if num.isdigit() else _roman_value(num.replace(" ", ""))
        if not value:
            return m.group(0)
        for f in files:
            for got in re.findall(r"(?<![A-Za-z])" + re.escape(name) + r"[\s_]?([IVXL]{1,6})(?![A-Za-z])", f or ""):
                if _roman_value(got) == value and got != num:
                    return f"{name} {got}"
        return m.group(0)

    return NUMERAL_SLOT.sub(fix, title)


def cut_off(title):
    """True when a title ends on a dangling small word after three words or more ("... Awaits the Mayor a"): an
    upload cut it, and with no witness its words are not the title (025)."""
    w = _fold_words(title).split()
    return len(w) >= 4 and w[-1] in DANGLING and w[-1] != w[-2]


def lead_code(name):
    """A two-letter code an upload put in front of a name ("Rc Superman"): not a word, so not the name."""
    m = LEAD_CODE_WORD.match(name or "")
    return bool(m) and m.group(1).casefold() not in TWO_LETTER_WORDS


ORDINAL_LEAD = re.compile(r"^\d+(?:st|nd|rd|th)?\s+[a-z]")
WARNING_ONLY = re.compile(r"^\(?((?:partial|incomplete|(?:1st|2nd|first|second) half)(?: only)?)\)?$", re.I)


def fragment(title, numbered):
    """True when what the slots left is not a title: a lone number or ordinal, a clause an ordinal or number starts
    ("1st song is It's So Nice to Be Your Neighbor"), or one word of four letters or fewer ("Torr") unless a slot
    numbered the episode (then the word is that episode's name: "(44) Anne" in A Cavalcade of Kings)."""
    w = (title or "").split()
    if not w:
        return False
    if ORDINAL_LEAD.match(title) or (len(w) == 1 and re.fullmatch(r"\d+(?:st|nd|rd|th)?", w[0])):
        return True
    return len(w) == 1 and not numbered and len(re.sub(r"\W", "", w[0])) <= 4


QUOTED_ECHO = re.compile(r"^(.{2,60}?)\s+['\u2018\"\u201c](.+?)['\u2019\"\u201d]\s*[-\u2013]\s*([A-Z][a-z]{2,8})\.? (\d{1,2}),? (\d{4})$")


def quoted_echo(title, series_name, air_date):
    """"Lux Radio Theater 'Mr. Deeds Goes to Town' - Feb 1, 1936" in Lux Radio Theater, broadcast 1936-02-01, is the
    quoted words: the page already names the series and the date. A date that is not the air date is a fact and stays."""
    m = QUOTED_ECHO.match((title or "").strip())
    if not m or name_tokens(m.group(1)) != name_tokens(series_name or ""):
        return title
    month = next((i for i, n in enumerate(MONTHS, 1) if n.startswith(m.group(3))), None)
    if not month or air_date != f"{m.group(5)}-{month:02d}-{int(m.group(4)):02d}":
        return title
    return m.group(2).strip()


def decide_episode(shown, series_name, air_date, num, tags=(), run=None):
    """(title to show, source, fields, withheld reason): source is 'source' (the cleaned title) or 'composed'.
    A title that only repeats its series' name ("Louella Parsons" in Louella Parsons) is composed from the date or
    number when the record has one; with neither, the name is the work's own title and stays. A valid date code in
    the file name's slots ("Fred Allen - 391025"), inside the series' run (first, last) when one is known, composes
    the title when the record has no air date; when the slots leave a fragment, the title is composed, else the
    slots stay."""
    shown = quoted_echo(shown, series_name, air_date)
    pre = _pre_slots(shown or "")
    left, slot_num, _y, slot_date = file_slots(pre, series_name)
    if slot_date and run and run[0] and run[1] and not _in_run([slot_date], run):
        slot_date = None
    if not num:
        num = slot_num   # the number a file name's slot held
    when = air_date or slot_date

    def compose(series, w, n):
        got = compose_title(series, w, n)
        if got and w and not air_date:
            got = (got[0], [f if f != "episodes.air_date" else "episodes.title (date code)" for f in got[1]])
        return got
    clean = lambda t: spell_iso_dates(strip_archive_code(strip_uploader_note(strip_log_notes(t))), air_date)
    shown = clean(episode_text(shown, series_name, tags))
    warn = WARNING_ONLY.match(shown or "") if left != pre else None
    if warn:   # "Fred Allen - 360115 1st half": the warning is all the slots left, so it rides on the composed title
        got = compose(series_name, when, num)
        if got:
            return f"{got[0]} ({warn.group(1).lower()})", "composed", got[1] + ["episodes.title (warning)"], None
    if left != pre and fragment(shown, slot_num is not None):
        got = compose(series_name, when, num)
        if got:
            return got[0], "composed", got[1], None
        shown = clean(episode_text(pre, series_name, tags, slots=False))
    restates = bool(shown) and bool(series_name) and _norm(shown) == _norm(series_name)
    if lead_code(shown) and _norm(series_name).startswith(shown[:2].casefold()):
        shown = LEAD_CODE_WORD.sub("", shown)   # "Rc Super Two" in "Rcsupptwo": the series' own code
    if readable_title(shown) and not cut_off(shown) and not placeholder_title(shown, series_name) \
            and not (restates and compose(series_name, when, num)):
        return shown, "source", ["episodes.title"], None
    got = compose(series_name, when, num)
    if got:
        return got[0], "composed", got[1], None
    return None, None, [], "no_readable_title_and_no_date_or_number"


def recover_name(shown, known, words=None):
    """A name spelled with its spaces lost ("annsothern"), set back from evidence: `known` maps the letters of a
    name a source spells properly (a person, another series, a registry program) to that spelling; else a split
    the catalog's own titles spell out (titles.Words.split). None when nothing matches, so the series stays withheld."""
    letters = re.sub(r"[^a-z0-9]", "", (shown or "").casefold())
    got = known.get(letters)
    if got and got != shown and not TD.series_defects(got):
        return got
    if words is not None and " " not in (shown or "") and len(letters) >= 10 and letters.isalpha():
        parts = words.split(letters)
        if parts:
            name = " ".join(p[:1].upper() + p[1:] for p in parts)
            if not TD.series_defects(name):
                return name
    return None


# ---- P-9: names an upload cut, numbered or strung together (owner ruling 2026-10-31; catalog DECISIONS 026) ----
# A class is undone only by removing words the uploader added (a cut-off tail, a page or episode code, a reel
# word, a track number, an uploader's initials), never by adding any: the residue is what the source spelled.
# A residue with no program behind it is withheld, with a reason, and counted.
UPLOADER_TAIL = re.compile(r"\s+D\.?\s?D\.?\s?Teoli\s+Jr\.?\s+A\.?\s?C\.?$", re.I)
CODE_TAIL = re.compile(r"\s*[-–]?\s*(?:s\d{1,2}\s?e\d{1,3}|ep\.?\s?\d{1,4}|deel\s?\d{1,3})$", re.I)
MONTH_TAIL = re.compile(r"\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\d{1,4}$", re.I)
GLUED_TAIL = re.compile(r"(?<=[a-z]{4})\d{2,3}$")
PAGE_TAIL = re.compile(r"\s+page\s?\d{1,3}$", re.I)
# P-12 (DECISIONS 033): a collection's note on a program's name ("Tarzan (all runs)") names the program.
COLLECTION_NOTE = re.compile(r"\s*\((?:all runs?|all episodes|all shows|complete(?: series| runs?)?|singles(?: collection)?|"
                             r"combines all dates)\)\s*$", re.I)
SORT_LETTER = re.compile(r"^[b-df-hj-z](?=[A-Z][a-z])")         # "zSherlock Holmes": a letter that sorts a folder
DATE_CODE_TAIL = re.compile(r"\s+\d\d\s(?:0[1-9]|1[0-2])\s(?:0[1-9]|[12]\d|3[01])$")   # "Big City Nights 30 10 13"
CUT_WORD = re.compile(r"(?:\s*[-–,]\s*|\s+)(part|side|vol|volume|disc|reel|episode|ep|chapter)\.?$", re.I)
# "On the Sunny Side" is whole: the word before Side is an adjective or a direction.
SIDE_OWNERS = {"sunny", "other", "dark", "bright", "wild", "west", "east", "north", "south", "flip", "seamy", "right",
               "wrong", "far", "near", "b", "a", "lighter", "brighter", "upper", "lower", "left", "blind"}
REEL_WORD = re.compile(r"\breels?\b", re.I)
DOT_JOIN = re.compile(r"(?<=[A-Za-z]{3})\.(?=[A-Za-z0-9])")
LOOSE_JOIN = re.compile(r"(?<=[A-Za-z])\.\s?(?=[A-Z0-9])")
ABBREVIATIONS = {"capt", "prof", "gen", "col", "sgt", "lieut", "dept", "gov", "rev", "mrs", "assn", "bros", "corp", "ltd", "inc"}
FRAGMENT_ONLY = re.compile(r"^(?:side|page|part|disc|reel|track|tape|cd)\s?[\d.\-]*[a-d]?$", re.I)
NUMBERED_STUB = re.compile(r"^(?:\w+\s+){0,2}no\.?\s?\d+$", re.I)
TRACK_NUMBER = re.compile(r"^(\d{1,3})([. ])\s*(?=\S)")
QUANTITY_WORDS = {"years", "year", "best", "minutes", "ways", "things", "reasons", "thousand", "hundred", "days", "men",
                  "women", "great", "greatest", "top", "most", "steps", "nights", "hours", "stories", "tales", "questions"}
P9_REASONS = {"fragment": "series_name_is_a_fragment", "reel": "series_is_a_reel_compilation",
              "programs": "series_name_joins_programs", "context": "series_name_has_no_context"}


def _letters(s):
    return len(re.sub(r"[^A-Za-z]", "", s))


def cut_residue(name):
    """The name with an upload's cut-off tail taken off (an unclosed bracket, a bare Part or Side), or the name."""
    n = (name or "").strip()
    if n.count("(") > n.count(")"):
        n = n[:n.rindex("(")]
    elif n.count("[") > n.count("]"):
        n = n[:n.rindex("[")]
    n = n.rstrip(" -–,;:").strip()
    m = CUT_WORD.search(n)
    if m and len(n[:m.start()].split()) >= 2:
        before = n[:m.start()].split()[-1].casefold().strip("'")
        if not (m.group(1).casefold() == "side" and before in SIDE_OWNERS):
            n = n[:m.start()].rstrip(" -–,;:").strip()
    return n


def cut_title(t):
    """An episode title an upload cut mid-bracket, with the unclosed bracket and what follows it taken off."""
    t = (t or "").strip()
    while t and (t.count("(") > t.count(")") or t.count("[") > t.count("]")):
        nxt = cut_residue(t)
        if nxt == t:
            break
        t = nxt
    return t


def _joined_parts(n):
    """The programs an upload joined with dots ("Boston Blackie.Shadow.Mystery Reel"), or [n]."""
    join = LOOSE_JOIN if REEL_WORD.search(n) else DOT_JOIN
    if "..." in n or not join.search(n):
        return [n]
    parts, last = [], 0
    for m in join.finditer(n):
        left = re.findall(r"[A-Za-z]+$", n[:m.start()])
        if (left and left[0].casefold() in ABBREVIATIONS) or n[:m.start()].count("(") > n[:m.start()].count(")"):
            continue
        parts.append(n[last:m.start()].strip())
        last = m.end()
    parts.append(n[last:].strip())
    return [p for p in parts if p]


def clean_series_name(name, key=None):
    """(shown name, reason): the name with this pass's classes undone, or (None, reason) when what is left has
    no program behind it. Classes: page or side fragment, cut-off tail, episode code, uploader's initials,
    a glued count or month, a reel compilation. A name no class touches comes back unchanged."""
    orig = strip_uploader_note(name)
    if not orig or (key or "").startswith("librivox"):
        return orig, None
    if FRAGMENT_ONLY.match(orig):
        return None, P9_REASONS["fragment"]
    if lead_code(orig):
        return None, P9_REASONS["context"]   # "Rc Superman": an upload's code and a word (DECISIONS 033)
    n = UPLOADER_TAIL.sub("", orig)
    parts = _joined_parts(n)
    reel = [p for p in parts if REEL_WORD.search(p)]
    solid = [p for p in parts if not REEL_WORD.search(p)]
    if reel:
        if len(parts) == 1:
            n = re.sub(r"\s*\bmystery\s*$", "", REEL_WORD.sub("", n).strip(" -–,"), flags=re.I).strip()
            if len(n.split()) < 2:
                return None, P9_REASONS["reel"]
        elif len(solid) == 1:
            n = solid[0]
        else:
            return None, P9_REASONS["reel"]
    elif len(parts) > 1:
        return None, P9_REASONS["programs"]
    n = cut_residue(PAGE_TAIL.sub("", DATE_CODE_TAIL.sub("", COLLECTION_NOTE.sub("", SORT_LETTER.sub("", n)))))
    if " " in n:
        n = MONTH_TAIL.sub("", CODE_TAIL.sub("", n)).strip()
        n = GLUED_TAIL.sub("", n)
    n = n.rstrip(" -–,;:").strip()
    if n == orig:
        return n, None
    if not n or FRAGMENT_ONLY.match(n) or _letters(n) < 4 or NUMBERED_STUB.match(n):
        return None, P9_REASONS["context"]
    return n, None


def track_numbered(names, own_keys):
    """Keys whose leading number is a track number: an upload-named series (never a registry program, which may
    really be numbered) whose number sits in a run of three upload-named names within two of it that write the
    number the same way ("12 Title" or "12.Title"), and whose next word is not a quantity ("100 Years")."""
    fam = {}
    for k in sorted(names):
        m = TRACK_NUMBER.match(names[k] or "")
        if k in own_keys and m:
            fam.setdefault((m.group(2), len(m.group(1))), {}).setdefault(int(m.group(1)), []).append(k)
    out = set()
    for nums in fam.values():
        for v, ks in nums.items():
            if sum(1 for u in nums if abs(u - v) <= 2) >= 3:
                out.update(ks)
    keep = set()
    for k in out:
        rest = names[k][TRACK_NUMBER.match(names[k]).end():]
        if rest[:1].isupper() and rest.split()[0].casefold() not in QUANTITY_WORDS:
            keep.add(k)
    return keep


def strip_track_number(name):
    m = TRACK_NUMBER.match(name or "")
    return name[m.end():].strip() if m else name


def _norm(n):
    n = re.sub(r"[\"“”'’]", "", (n or "").casefold()).replace("&", "and")
    n = re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]", " ", n)).strip()
    return re.sub(r"^(?:the|a|an) ", "", n)


def _key_stem(k):
    return re.sub(r"^\d+(?=[a-z])", "", k)


def merge_into(series):
    """{old key: surviving key} for series that are one show. `series`: key -> dict(name, cleaned, librivox, own,
    eps, first, last, aliases). Merged only on evidence in the data, never on a guess:
      - an upload's fragments (page, side, episode code) whose cleaned name is another fragment's, or a registry
        program's name or alias: one show cut into pieces by an upload;
      - names that differ only in quotes or "&" for "and", whose keys differ only by a leading track number,
        or that carry the same single air date: one show written several ways;
      - two upload-named series of one name, neither dated (catalog 037): nothing tells them apart.
    A LibriVox reading and a broadcast are distinct productions and are never merged; a pair that differs in
    dates or key stems (The Hobbit, Henry V) is left for a person."""
    by_norm, registry = {}, {}
    for k in sorted(series):
        v = series[k]
        if v["librivox"]:
            continue
        by_norm.setdefault(_norm(v["name"]), []).append(k)
        if not v["own"]:
            for a in [v["name"]] + list(v.get("aliases") or ()):
                registry.setdefault(_norm(a), set()).add(k)

    def pick(keys):
        return sorted(keys, key=lambda k: (series[k]["own"], -series[k]["eps"], k))[0]
    out = {}
    for nm, keys in sorted(by_norm.items()):
        frag = [k for k in keys if series[k]["cleaned"]]
        # The registry program may share the cleaned name ("The Whistler reel" beside "The Whistler").
        reg = registry.get(nm, set()) - set(frag)
        if frag and len(reg) == 1:
            out.update({k: next(iter(reg)) for k in frag})
            keys = [k for k in keys if k not in frag]
        elif len(frag) > 1 and len(frag) == len(keys):
            tgt = pick(frag)
            out.update({k: tgt for k in frag})
            continue
        if len(keys) < 2:
            continue
        tgt = pick(keys)
        for k in keys:
            a, b = series[k], series[tgt]
            quoted = lambda x: x["name"] != re.sub(r"[\"“”]", "", x["name"])
            amp = ("&" in a["name"]) != ("&" in b["name"])
            same_text = _norm(a["name"]) == _norm(b["name"]) and (quoted(a) or quoted(b) or amp)
            track = _key_stem(k) == _key_stem(tgt) and k != tgt and (k != _key_stem(k) or tgt != _key_stem(tgt))
            same_day = bool(a["first"]) and a["first"] == a["last"] == b["first"] == b["last"]
            # 037: two uploads' series of one name with no date between them have nothing a list could tell apart
            undated = a["own"] and b["own"] and not (a["first"] or a["last"] or b["first"] or b["last"])
            if k != tgt and (same_text or track or same_day or undated):
                out[k] = tgt
    return {k: v for k, v in out.items() if k != v}


def merged_span(merged, rows):
    """{surviving key: (first, last, networks)} widened across every series folded into it. `rows`: key ->
    (first, last, networks as a JSON list or None). Only keys that absorbed another appear."""
    import json
    out = {}
    for old, new in sorted(merged.items()):
        for k in (new, old):
            f, l, n = rows.get(k, (None, None, None))
            cf, cl, cn = out.get(new, (None, None, []))
            fs = [x for x in (cf, f) if x]
            ls = [x for x in (cl, l) if x]
            try:
                nets = json.loads(n) if n else []
            except ValueError:
                nets = []
            out[new] = (min(fs) if fs else None, max(ls) if ls else None,
                        cn + [x for x in nets if x not in cn])
    return {k: (f, l, json.dumps(n) if n else None) for k, (f, l, n) in out.items()}


# ---- P-10: one broadcast in one place, one show under one name (owner 2026-11-09; catalog DECISIONS 031) ----
# "I see a lot of things that seem disconnected from their shows": the same broadcast filed under a real show and
# under a series named for a sponsor, a collection, a season or a reel. Every fold below is read from the data
# (an air date and a title the two records share, an archive.org item title, a registry alias, a run), never
# from a likeness of names alone, and each one is listed in display_text.json for review.
GENERIC_WORDS = {"the", "a", "an", "show", "program", "programme", "radio", "series", "hour"}
COLLECTION_WORDS = {"single", "singles", "episode", "episodes", "show", "shows", "program", "programs", "season",
                    "seasons", "series", "vol", "volume", "volumes", "disc", "discs", "reel", "reels", "set", "part",
                    "parts", "final", "collection", "complete", "otr", "old", "time", "radio", "summer", "winter",
                    "spring", "fall", "and", "to", "of", "the", "lost", "all", "available", "eps", "ep", "a", "b"}
RANGE_TOKEN = re.compile(r"^(?:\d[\d\-/.]*[a-z]?|[ivx]+)$")
SMALL_INITIAL = {"and", "of", "the", "a", "an", "to", "in", "on", "for"}
MIN_SHARED = 3           # a pair of series that repeat each other's broadcasts this often is one source copying another
DISSOLVE_SHARE = 1 / 2   # an upload-named series more than half of whose dated broadcasts are one show's is that show


def _tokens(s):
    s = (s or "").casefold().replace("&", " and ").replace("theatre", "theater")
    s = re.sub(r"['’\"“”]", "", s)
    return re.findall(r"[a-z]+|\d[\d\-/.]*[a-z]?", s)


def name_tokens(n):
    t = _tokens(n)
    while t and t[0] in ("the", "a", "an"):
        t = t[1:]
    while t and t[-1] == "the":   # "Springbok Library of the Air - The"
        t = t[:-1]
    return tuple(t)


def program_namer(names_of):
    """DECISIONS 035's witness test as an index: `names_of` {series key: [its names]} -> a function from a program
    name to the series keys whose names' shared words (generic and small words aside) it carries every one of.
    DECISIONS 036's GOLDINdex origination reading uses it to find the series a record's program names."""
    small = GENERIC_WORDS | SMALL_INITIAL
    common = {}
    for k in sorted(names_of):
        ns = [n for n in names_of[k] if n]
        c = set.intersection(*[set(name_tokens(n)) - small for n in ns]) if ns else set()
        if c:
            common[k] = c
    by_word = {}
    for k, c in common.items():
        for w in c:
            by_word.setdefault(w, set()).add(k)

    def named_by(program):
        toks = set(name_tokens(program))
        cand = set().union(*[by_word.get(w, set()) for w in toks]) if toks else set()
        return {k for k in cand if common[k] <= toks}
    return named_by


def _core(n):
    return tuple(w for w in name_tokens(n) if w not in GENERIC_WORDS)


def _collection_only(tokens):
    return all(w in COLLECTION_WORDS or RANGE_TOKEN.match(w) for w in tokens)


def _strong_name(t):
    return len(t) >= 2 or (len(t) == 1 and len(t[0]) >= 6 and t[0].isalpha())


def _framed(text, name):
    """True when `text` (tokens) is `name` (tokens) with only collection words and numbers around it:
    "Jack Benny - Single Episodes - 1932-1934", "The Shadow Season 11 (9-7-47 to 5-30-48)"."""
    n = len(name)
    for i in range(len(text) - n + 1):
        if tuple(text[i:i + n]) == name and _collection_only(list(text[:i]) + list(text[i + n:])):
            return True
    return False


def _initials(t):
    return {"".join(w[0] for w in t if w.isalpha()), "".join(w[0] for w in t if w.isalpha() and w not in SMALL_INITIAL)}


def _in_run(dates, run, years=1):
    lo, hi = run
    if not lo or not hi:
        return False
    lo, hi = f"{int(lo[:4]) - years}{lo[4:]}", f"{int(hi[:4]) + years}{hi[4:]}"
    return all(lo <= d <= hi for d in dates)


def same_program(series, shared=None):
    """{old key: (surviving key, rule)} for upload- and sponsor-named series that are one program. `series`: key ->
    dict(name, own, librivox, eps, aliases, dates (served air dates), run (first, last), items {item title: episodes},
    titles [display titles]); `shared`: {(a, b): broadcasts the two series both carry}, either order. Rules, each
    needing every dated episode inside the program's run (a year either side) and the program to be the larger:
      alias     the name spells the letters of exactly one registry program's name or alias ("FM&M", alias "FMM");
      variant   the names differ only by the, show, program, radio or hour ("Red Skelton", "The Red Skelton Show");
      item      half its episodes come from archive.org items titled with one registry program's name and collection
                words only ("Jack Benny - Single Episodes - 1932-1934" for "Grape Nuts Program"), items that feed no
                third series; three dated episodes or more; its own name not that program's name plus a qualifier
                ("High Adventure (South Africa)"); and its name is a season or volume, or the two share a broadcast;
      initials  the name is a program's initials and collection words ("GG Season 05"), and the two share a broadcast;
      prefix    the name is a program's name and more ("Escape the Birds"), dated, and the rest is a number or an
                episode's own title, or the two share a broadcast.
    A LibriVox project is never folded either way; a series named by a registry is folded only by `item`."""
    shared = shared or {}
    pair = lambda a, b: shared.get((a, b), 0) + shared.get((b, a), 0)
    names, letters, inits, cores = {}, {}, {}, {}
    for k in sorted(series):
        v = series[k]
        if v["librivox"] or not v["eps"]:
            continue
        for n in [v["name"]] + ([] if v["own"] else list(v.get("aliases") or ())):
            t = name_tokens(n)
            if _strong_name(t) and not re.search(r"\d", " ".join(t)):
                names.setdefault(t, set()).add(k)
            if not v["own"]:
                lt = re.sub(r"[^a-z0-9]", "", n.casefold())
                if len(lt) >= 3:
                    letters.setdefault(lt, set()).add(k)
        t = name_tokens(v["name"])
        if len(t) >= 2:
            for i in _initials(t):
                if len(i) >= 2:
                    inits.setdefault(i, set()).add(k)
        if _core(v["name"]):
            cores.setdefault(_core(v["name"]), set()).add(k)

    out = {}
    for k in sorted(series):
        v = series[k]
        if v["librivox"] or not v["eps"]:
            continue
        dates = v.get("dates") or []

        def ok(r):
            w = series[r]
            return (r != k and not w["librivox"] and w["eps"] > v["eps"] and _in_run(dates, w["run"])
                    if dates else r != k and not w["librivox"] and w["eps"] > v["eps"])

        def one(cands):
            c = {r for r in cands if ok(r)}
            return next(iter(c)) if len(c) == 1 else None
        tok = name_tokens(v["name"])
        got = None
        if v["own"]:
            lt = re.sub(r"[^a-z0-9]", "", v["name"].replace("&", "").casefold())
            if len(lt) >= 3 and (r := one(letters.get(lt, ()))):
                got = (r, "alias")
            elif len(_core(v["name"])) and len("".join(_core(v["name"]))) >= 5 and (r := one(cores.get(_core(v["name"]), ()))):
                got = (r, "variant")
        if not got and len(dates) >= MIN_SHARED:
            held = {}
            for title, n in sorted((v.get("items") or {}).items()):
                tt = _tokens(title)
                found = {(r, name_tokens(series[r]["name"]) == t) for t, rs in names.items() for r in rs
                         if not series[r]["own"] and _framed(tt, t) and ok(r)}
                hits = {r for r, _p in found}
                if len(hits) > 1:   # one program's own name beats another's alias ("The Shadow")
                    hits = {r for r, primary in found if primary} or hits
                if len(hits) == 1:
                    r = next(iter(hits))
                    if (v.get("feeds") or {}).get(title, {k}) <= {k, r}:   # an item feeding other series is a compilation
                        held[r] = held.get(r, 0) + n
            best = [r for r, n in held.items() if 2 * n >= v["eps"]]
            if len(best) == 1:
                r = best[0]
                rt = name_tokens(series[r]["name"])
                qualified = len(tok) > len(rt) and any(tuple(tok[i:i + len(rt)]) == rt for i in range(len(tok)))
                if not qualified and (_collection_only(tok) or pair(k, r) >= 1):
                    got = (r, "item")
        if not got and v["own"]:
            head = [w for w in tok]
            while head and (head[-1] in COLLECTION_WORDS or RANGE_TOKEN.match(head[-1])):
                head.pop()
            hl = "".join(w for w in head if w != "and")
            if head and len(hl) >= 2 and head != list(tok) and len(head) <= 2 and hl.isalpha():
                r = one(x for x in inits.get(hl, ()) if pair(k, x) >= 1)
                if r:
                    got = (r, "initials")
        if not got and v["own"] and dates:
            for t in sorted(names, key=len, reverse=True):
                if len(t) < len(tok) and tok[:len(t)] == t:
                    rest = tok[len(t):]
                    for r in sorted(names[t]):
                        if not ok(r):
                            continue
                        titled = any(name_tokens(x) and set(name_tokens(x)) <= set(rest) for x in v.get("titles") or ())
                        if _collection_only(rest) or titled or pair(k, r) >= 1:
                            got = (r, "prefix")
                            break
                    if got:
                        break
        if got:
            out[k] = got
    return out


def _title_key(title):
    t = name_tokens(title)
    return " ".join(t) if len("".join(w for w in t if w.isalpha())) >= 6 else None


def _rights_allow(keep, gone):
    """A copy the rights audit served as unclaimed never joins an episode served as clean: the clean-only (public web)
    projection would carry it under the clean line. Element 5 of an episode row is True for keep_clean (absent: clean)."""
    clean = lambda row: row[5] if len(row) > 5 else True
    return not clean(keep) or clean(gone)


WITNESS_TITLE_MIN = 6   # letters a witness's title needs to name one broadcast (same_broadcasts' six)
WITNESS_EDGE_MIN = 8    # letters it needs to name one at the start or end of a longer text (reattribute's eight)


def witness_key(text):
    """A title as a witness record and an upload are compared: lower case, letters and digits, no leading article."""
    t = re.sub(r"^(the|a|an)\s+", "", (text or "").lower())
    return re.sub(r"[^a-z0-9]", "", t)


def witnessed_singles(singles, witnesses, program_names=None):
    """DECISIONS 053: {single series key: (program key, witness source)} for an upload-named series of one dated
    broadcast that a program source's record of the same night names. `singles`: key -> (full air date, [its own
    texts: title, raw title, series name]); `witnesses`: air date -> [(program key, witness title, source)], from
    RadioGOLDINdex and the logs (episode_witnesses); `program_names`: program key -> its shown name. The witness's
    title must be one of the single's texts, or begin or end one (eight letters or more) when the single's texts also
    share a word with the program's name ("June Lux Radio Jane Eyre"; never "Halloween Party - Side 1", a home
    disc), and exactly one program may be witnessed so. A name alone never folds."""
    out = {}
    for k in sorted(singles):
        air, texts = singles[k]
        keys = [witness_key(t) for t in texts if t]
        words = {w for t in texts if t for w in _tokens(t)} - GENERIC_WORDS - SMALL_INITIAL
        hits = {}
        for prog, title, src in witnesses.get(air, ()):
            w = witness_key(title)
            if len(w) < WITNESS_TITLE_MIN:
                continue
            named = bool(words & (set(_tokens((program_names or {}).get(prog) or "")) - GENERIC_WORDS - SMALL_INITIAL))
            if any(t == w or (named and len(w) >= WITNESS_EDGE_MIN and (t.startswith(w) or t.endswith(w)))
                   for t in keys if t):
                hits.setdefault(prog, src)
        if len(hits) == 1 and k not in hits:   # a record filed under the single itself says it is its own program
            out[k] = next(iter(hits.items()))
    return out


def bag_pieces(rows, first_item, programs, feeds_min):
    """DECISIONS 053: the series a build serves that are an undated piece of a grab bag (032). `rows`: [(episode id,
    series key, air date)]; `first_item`: episode id -> the archive.org item of its default copy; `programs`: series
    keys a program source names (a registry, LibriVox, OTRRpedia, RadioGOLDINdex, Wikidata). A piece is a series of
    one undated recording no program source names whose item the build filed under `feeds_min` or more served
    series. A dated one stays (a name and a date are context); one from an item of its own stays."""
    count, only, feeds = {}, {}, {}
    for eid, k, air in rows:
        count[k] = count.get(k, 0) + 1
        only[k] = (eid, air)
        if first_item.get(eid):
            feeds.setdefault(first_item[eid], set()).add(k)
    out = set()
    for k in sorted(count):
        eid, air = only[k]
        if count[k] == 1 and k not in programs and not air and len(feeds.get(first_item.get(eid), ())) >= feeds_min:
            out.add(k)
    return out


COMPILATION_SHARE = 0.3          # of a series' titles that open with another show's name
COMPILATION_PROGRAMS = 3         # how many different shows those titles name


def compilations(titles_of, shown, show_min=5):
    """DECISIONS 054: the series that are a compilation of other shows (CT-12), not a production (035). `titles_of`:
    series key -> its served episodes' display titles; `shown`: key -> the name shown. A show of `show_min` episodes or
    more whose titles open with another served show's name (a whole word, six letters or more) in COMPILATION_SHARE of
    them, across COMPILATION_PROGRAMS shows or more, is a collection of broadcasts of those shows. A series named for
    the program its titles open with ("Othello" and its acts) and a LibriVox volume (its readers' own collections) are
    not. Returns {key: {program key: titles opening with it}}."""
    def norm(t):
        return " ".join(re.sub(r"[^a-z0-9]+", " ", (t or "").lower()).split())
    programs = {}
    for k, titles in titles_of.items():
        n = norm(shown.get(k))
        if len(titles) >= show_min and len(n) >= 6 and not k.startswith("librivox"):
            programs.setdefault(n, []).append(k)
    out = {}
    for k in sorted(titles_of):
        titles = titles_of[k]
        own = norm(shown.get(k))
        if len(titles) < show_min or k.startswith("librivox"):
            continue
        hits = {}
        for t in titles:
            nt = norm(t)
            for name, keys in programs.items():
                if k in keys or own.startswith(name) or name.startswith(own):
                    continue
                if nt == name or nt.startswith(name + " "):
                    hits[keys[0]] = hits.get(keys[0], 0) + 1
                    break
        if len(hits) >= COMPILATION_PROGRAMS and sum(hits.values()) >= COMPILATION_SHARE * len(titles):
            out[k] = dict(sorted(hits.items()))
    return out


def same_broadcasts(eps, series):
    """Episodes of different series that are one broadcast: ({old id: surviving id}, {(a, b): shared count}).
    `eps`: id -> (series key, air date, display title, composed?, items {archive.org item}[, clean?]). Two episodes are one
    broadcast when they carry the same full air date and the same title (six letters or more, not the series'
    own name, not a title composed from the date) and either a series is upload-named, they share an archive.org
    item, or their two series repeat each other at least MIN_SHARED times (one source copying another; a single
    coincidence such as two "A Christmas Carol" on December 24 is two productions). Within one series after a
    fold, the same date and a title one contains is one broadcast (the catalog's identity for a dated episode).
    The survivor is never a grab bag's (DECISIONS 032), then the episode of the series with fewer partner series
    (a compilation repeats many shows), then a registry program, then the larger series."""
    groups = {}
    for eid in sorted(eps):
        sk, air, title, composed = eps[eid][:4]
        if not air or len(air) != 10 or composed:
            continue
        key = _title_key(title)
        if not key or key == " ".join(name_tokens(series[sk]["name"])):
            continue
        groups.setdefault((air, key), []).append(eid)
    shared, partners = {}, {}
    for ids in groups.values():
        sks = sorted({eps[e][0] for e in ids})
        for i, a in enumerate(sks):
            for b in sks[i + 1:]:
                shared[(a, b)] = shared.get((a, b), 0) + 1
                partners.setdefault(a, set()).add(b)
                partners.setdefault(b, set()).add(a)
    rank = lambda sk: (bool(series[sk].get("bag")), len(partners.get(sk, ())), series[sk]["own"], -series[sk]["eps"], sk)
    out = {}
    for (air, key), ids in sorted(groups.items()):
        if len({eps[e][0] for e in ids}) < 2:
            continue
        ids = sorted(ids, key=lambda e: (rank(eps[e][0]), e))
        keep = ids[0]
        ka = eps[keep][0]
        for e in ids[1:]:
            b = eps[e][0]
            if b == ka:
                continue
            n = shared.get((min(ka, b), max(ka, b)), 0)
            if not _rights_allow(eps[keep], eps[e]):
                continue
            if series[ka]["own"] or series[b]["own"] or n >= MIN_SHARED or eps[keep][4] & eps[e][4]:
                out[e] = keep
    out.update(contained_broadcasts(eps, series, out))
    return out, shared


MIN_CONTAINED = 8        # letters of the shorter title in a same-day containment


def _letter_key(title):
    return "".join(w for w in name_tokens(title) if w.isalpha())


def contained_broadcasts(eps, series, done=()):
    """P-12 (DECISIONS 033): a piece of one broadcast filed as a single. {old id: surviving id} for an episode of an
    upload-named series that carries the same full air date as exactly one registry program's episode, when one
    title's letters (MIN_CONTAINED or more) hold the other's: "Orson Welles - War of the Worlds" on 1938-10-30 is
    the Mercury Theatre's "War of the Worlds"; "The Silver Clippe", an upload's cut, is "Menace to the Silver
    Clipper" of the same day. A title composed from the series' name is read as that name, the file's own words
    ("AFRS-88-Duffys Tavern-Finnegan the Millionaire"). Never into an upload-named series, never a registry
    program's composed title, never an unclaimed copy into a clean episode (_rights_allow)."""
    def text(e):
        sk, _air, title, composed = eps[e][:4]
        if composed:
            return _letter_key(series[sk]["name"]) if series[sk]["own"] else ""
        return _letter_key(title)
    by_day, key = {}, {}
    for eid in sorted(eps):
        air = eps[eid][1]
        key[eid] = text(eid)
        if air and len(air) == 10 and key[eid]:
            by_day.setdefault(air, []).append(eid)
    out = {}
    for air, ids in sorted(by_day.items()):
        for e in ids:
            sk = eps[e][0]
            if e in done or not series[sk]["own"] or series[sk].get("librivox"):
                continue
            le = key[e]
            hits = {}
            for t in ids:
                tk = eps[t][0]
                if tk == sk or series[tk]["own"] or series[tk].get("librivox") or t in done:
                    continue
                lt = key[t]
                short, long_ = sorted((le, lt), key=len)
                if len(short) >= MIN_CONTAINED and short in long_:
                    hits.setdefault(tk, []).append(t)
            if len(hits) == 1:
                t = sorted(next(iter(hits.values())))[0]
                if _rights_allow(eps[t], eps[e]):
                    out[e] = t
    return out


def same_day_in_series(eps, moved, one_show=()):
    """{old id: surviving id} for episodes a series fold brought onto a date their new series already holds, when
    one title contains the other's words or one was composed from the date. `eps`: id -> (series key, air date,
    display title, composed?, original series key[, clean?]); `moved`: ids whose series changed. Never an unclaimed
    copy into a clean episode (_rights_allow). An episode moved from a series in `one_show` (same_show: one show a
    night under two names) is the broadcast its new series holds that night whatever its title says: the catalog's
    identity for a dated episode is the series and the night."""
    by = {}
    for eid in sorted(eps):
        sk, air = eps[eid][:2]
        if air and len(air) == 10:
            by.setdefault((sk, air), []).append(eid)
    out = {}
    for ids in by.values():
        stay = [e for e in ids if e not in moved] or ids[:1]
        keep = stay[0]
        for e in ids:
            if e == keep or e not in moved:
                continue
            a, b = set(name_tokens(eps[keep][2])), set(name_tokens(eps[e][2]))
            if not _rights_allow(eps[keep], eps[e]):
                continue
            if eps[keep][3] or eps[e][3] or (a and b and (a <= b or b <= a)) or eps[e][4] in one_show:
                out[e] = keep
    return out


def same_numbered_broadcasts(rows):
    """CT-03 (audit 2026-12): {old id: surviving id} for episodes of one series on one air date that carry the same
    episode number: one broadcast listed twice under two titles (a copy's own file name against the log's title),
    whatever the titles say. `rows`: {id: (series key, air date, num, served as clean)}. A clean copy survives
    an unclaimed one; an unclaimed copy never joins a clean episode (_rights_allow)."""
    by = {}
    for eid in sorted(rows):
        sk, air, num, _clean = rows[eid]
        if air and len(air) == 10 and num:
            by.setdefault((sk, air, num), []).append(eid)
    out = {}
    for ids in by.values():
        ids = sorted(ids, key=lambda e: (not rows[e][3], e))
        for e in ids[1:]:
            if _rights_allow((0, 0, 0, 0, 0, rows[ids[0]][3]), (0, 0, 0, 0, 0, rows[e][3])):
                out[e] = ids[0]
    return out


def same_show(series):
    """P-12 (DECISIONS 033): {old key: (surviving key, rule)} for two registry programs that are one star's continuing
    show under a sponsor- or title-era name ("Town Hall Tonight" is The Fred Allen Show 1934-39; "Chase and Sanborn
    Program" is Edgar Bergen and Charlie McCarthy 1937-48), by the registry's own evidence. `series`: key -> dict(own,
    librivox, eps, dates, run, idps (OTRRpedia program ids the build mapped to it)). The smaller series joins the
    larger, every dated episode inside its run (a year either side), when:
      registry_alias  both map to the same OTRRpedia programs and nothing else (OTRR files one program under both names);
      same_nights     they share an OTRRpedia program and more than half of the smaller one's dated episodes (MIN_SHARED
                      at least) aired on nights the larger holds: one show a night, filed under two names.
    An upload-named series and a LibriVox project are never read here (031's rules take them)."""
    reg = {k: v for k, v in series.items() if not v["own"] and not v["librivox"] and v.get("idps") and v["eps"]}
    by_idp = {}
    for k in sorted(reg):
        for i in reg[k]["idps"]:
            by_idp.setdefault(i, set()).add(k)
    out = {}
    for k in sorted(reg):
        v = reg[k]
        dates = v.get("dates") or []
        cands = set()
        for i in v["idps"]:
            cands |= by_idp.get(i, set())
        best = []
        for r in sorted(cands - {k}):
            w = reg[r]
            if w["eps"] <= v["eps"] or (dates and not _in_run(dates, w["run"])):
                continue
            if set(v["idps"]) == set(w["idps"]):
                best.append((r, "registry_alias"))
                continue
            held = set(w.get("dates") or [])
            on = sum(1 for d in dates if d in held)
            if len(dates) >= MIN_SHARED and on >= MIN_SHARED and on > DISSOLVE_SHARE * len(dates):
                best.append((r, "same_nights"))
        nights = [b for b in best if b[1] == "same_nights"]
        best = nights or best   # the nights a show aired are the stronger evidence
        if len({r for r, _rule in best}) == 1:
            out[k] = best[0]
    return out


def dissolve(series, shared):
    """{old key: surviving key} for an upload-named series more than DISSOLVE_SHARE of whose dated broadcasts (and at
    least MIN_SHARED) are one larger series' broadcasts, with every dated episode inside that series' run."""
    out = {}
    for k in sorted(series):
        v = series[k]
        if not v["own"] or v["librivox"] or not v.get("dates"):
            continue
        best = {}
        for (a, b), n in shared.items():
            if k in (a, b):
                best[b if a == k else a] = n
        cands = sorted(((n, r) for r, n in best.items()
                        if n >= MIN_SHARED and n > DISSOLVE_SHARE * len(v["dates"]) and series[r]["eps"] > v["eps"]
                        and not series[r]["librivox"] and _in_run(v["dates"], series[r]["run"])), reverse=True)
        if cands and (len(cands) == 1 or cands[0][0] > cands[1][0]):
            out[k] = cands[0][1]
    return out


def resolve_chains(m):
    out = {}
    for k in sorted(m):
        seen, t = {k}, m[k]
        while t in m and t not in seen:
            seen.add(t)
            t = m[t]
        if t != k:
            out[k] = t
    return out


# ---- 034: a fold keeps the program's own title, by evidence (catalog DECISIONS 034) ----
# When series folded, the larger one's key and name survived: "The New Adventures of Sherlock Holmes" showed as
# "The Newly Discovered Casebook of Sherlock Holmes", and "Adventures of Babe Ruth" as "Babe Ruth Collection". A
# display name is the source's own words (025) and a series is the program it spells (026), so the surviving name is
# the one program sources write, else the one that is not an upload's, else the larger's; the key follows it.
UPLOAD_SHAPED = re.compile(
    r"\b(?:collections?|singles|project$|reels?|misc(?:ellaneous)?|compilations?|complete|otr|"
    r"(?:season|series|vol(?:ume)?|disc|cd|set|part)\.?\s*#?\d+|\d+\s*(?:eps?|episodes?|shows?)|"
    r"single\s+episodes?|episodes)\b", re.I)
INVERTED_ARTICLE = re.compile(r"^(.*),\s*(the|a|an)$", re.I)
WIKI_QUALIFIER = re.compile(r"\s*\((?:[^()]*\b(?:radio|series|program|programme|show|serial|drama)\b[^()]*)\)$", re.I)
SPONSOR_FRAME = GENERIC_WORDS | {"presents", "programs", "time"}


def witness_tokens(name):
    """A program source's name as `name_tokens`: "Fred Allen Show, The" and "The Fred Allen Show (radio program)" are
    one name."""
    n = (name or "").strip()
    m = INVERTED_ARTICLE.match(n)
    if m:
        n = f"{m.group(2)} {m.group(1)}"
    return name_tokens(WIKI_QUALIFIER.sub("", n))


def upload_shaped(name):
    """A series name an upload wrote, not a program's: a collection, singles, a project, a reel, a season or volume
    number, an episode count ("Babe Ruth Collection", "Adventures of Babe Ruth 08 Eps", "GG Season 05")."""
    return bool(UPLOAD_SHAPED.search(name or ""))


def sponsor_only(name, sponsors):
    """True when the name is a sponsor's name and frame words ("Chase and Sanborn Program") for one of `sponsors`
    (the names the registry gives the show's sponsors)."""
    core = [w for w in name_tokens(name) if w not in SPONSOR_FRAME]
    return bool(core) and any(set(core) <= set(name_tokens(sp)) for sp in sponsors or ())


def witness_text(name):
    """A program source's name as it reads: "Fred Allen Show, The" is "The Fred Allen Show"."""
    n = (name or "").strip()
    m = INVERTED_ARTICLE.match(n)
    return WIKI_QUALIFIER.sub("", f"{m.group(2).capitalize()} {m.group(1)}" if m else n).strip()


def program_witnesses(con, texts=None):
    """{series key: {source: {name tokens}}}: the program names OTRRpedia, RadioGOLDINdex and Wikipedia/Wikidata (one
    encyclopedia, counted once) write for the program the build mapped to each series (research database tables
    series_map, goldin_records, series_wikidata). Each is a source's own words for a program, never an uploader's.
    `texts`, when given, receives {series key: {name tokens: the name as the source writes it}}."""
    tables = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type IN ('table', 'view')")}
    out = {}

    def add(k, src, n):
        t = witness_tokens(n)
        if k and t:
            out.setdefault(k, {}).setdefault(src, set()).add(t)
            if texts is not None:
                texts.setdefault(k, {}).setdefault(t, witness_text(n))
    if "series_map" in tables:
        for k, src, prog in con.execute("SELECT series_key, source, program FROM series_map WHERE program IS NOT NULL"):
            add(k, src, prog)
    if "goldin_records" in tables:
        for k, prog in con.execute("SELECT DISTINCT series_key, program FROM goldin_records WHERE program IS NOT NULL"):
            add(k, "goldin", prog)
    if "series_wikidata" in tables:
        for k, label, enwiki in con.execute("SELECT series_key, label, enwiki FROM series_wikidata"):
            for n in (label, enwiki):
                if n:
                    add(k, "wiki", n)
    return out


def name_survivors(merged, series, witnesses, sponsors=None):
    """Re-key folds so the surviving key is the one whose name is the program's own title (DECISIONS 034).
    `merged`: {old key: surviving key} (chains resolved); `series`: key -> dict(name, eps, own[, bag]); `witnesses`:
    program_witnesses(); `sponsors`: key -> sponsor names. In each group (a survivor and every key folded into it) the
    name kept is, in order: the one the most program sources write (every source's names for every key in the group
    are pooled: one show, one set of witnesses); then one that is not upload-shaped (a name `upload_shaped` reads, or a
    sponsor's name when another is not); then a registry program's over an upload-named series'; then the larger; then
    the key. A grab bag never survives. Returns ({old: new}, {former survivor: (new survivor, reason)}), reason
    "witness", "not_upload", "registry" or "larger"."""
    groups = {}
    for old, new in sorted(merged.items()):
        groups.setdefault(new, set()).add(old)
    out, renamed = {}, {}
    for tgt in sorted(groups):
        members = sorted(groups[tgt] | {tgt})
        pool, spons = {}, set()
        for m in members:
            for src, names in (witnesses.get(m) or {}).items():
                pool.setdefault(src, set()).update(names)
            spons |= set((sponsors or {}).get(m) or ())
        cand = [m for m in members if m in series and not series[m].get("bag")] or [tgt]
        name = lambda m: series[m]["name"] if m in series else m
        score = {m: sum(1 for names in pool.values() if name_tokens(name(m)) in names) for m in cand}
        sp = {m: sponsor_only(name(m), spons) for m in cand}
        shaped = {m: m not in series or upload_shaped(name(m)) or (sp[m] and not all(sp.values())) for m in cand}
        own = {m: m not in series or bool(series[m].get("own")) for m in cand}
        eps = lambda m: series[m]["eps"] if m in series else 0
        best = sorted(cand, key=lambda m: (-score[m], shaped[m], own[m], -eps(m), m))[0]
        if tgt in cand and name_tokens(name(best)) == name_tokens(name(tgt)):
            best = tgt   # the same name either way: the key is the name's, and the survivor keeps it
        if best != tgt:
            reason = ("witness" if score[best] > score.get(tgt, 0) else "not_upload" if shaped.get(tgt, True)
                      else "registry" if own.get(tgt, True) else "larger")
            renamed[tgt] = (best, reason)
        for m in members:
            if m != best:
                out[m] = best
    return out, renamed


def witness_name(keys, series_name, texts):
    """The name a series shown under an upload-shaped name ("Boris Karloff Collection") takes: the one program name
    the sources write for it and every key folded into it (`texts`: program_witnesses' texts), when there is exactly
    one that is not upload-shaped; else None, and the name stands."""
    if not upload_shaped(series_name):
        return None
    names = {}
    for k in keys:
        for t, text in (texts.get(k) or {}).items():
            if not upload_shaped(text):
                names.setdefault(t, text)
    return next(iter(names.values())) if len(names) == 1 else None


# ---- 035: a series is one production (catalog DECISIONS 035) ----
# OTRRpedia files several productions of one character under one program ("Sherlock Holmes", 8101: Richard Gordon on
# NBC in the 1930s, Rathbone and Bruce 1939-47, John Stanley on Mutual 1947-49, Gielgud and Richardson 1955, the BBC's
# Hobbs and Shelley), and the folds trusted it. 026: an adaptation of the same character by another producer, network,
# run or cast is another program. A series is split only where the evidence separates its broadcasts: the casts its
# credits name, the silences in the registry's broadcast runs, the networks, and the program names a source writes.
MIN_PRINCIPAL = 3     # a cast member credited on this many of a series' episodes is one of its principals
SILENCE_DAYS = 730    # two years in which no registry run and no broadcast of the series falls: a run ended
MIN_RUN = 3           # dated broadcasts an uncredited run needs to stand as a production of its own
MIN_TOGETHER = 2      # broadcasts two principals must share to be one cast: one shared credit may be a slip


def _day(d, end=False):
    """A registry date ("1931-00-00", "1936-09-00") as a full date, or None."""
    m = re.match(r"^(19\d\d|20\d\d)-(\d\d)-(\d\d)$", d or "")
    if not m:
        return None
    y, mo, dd = m.groups()
    mo = mo if mo != "00" else ("12" if end else "01")
    dd = dd if dd != "00" else ("28" if end else "01")
    return f"{y}-{mo}-{dd}"


def _days(a, b):
    import datetime
    try:
        return (datetime.date.fromisoformat(b) - datetime.date.fromisoformat(a)).days
    except ValueError:
        return 0


def silence(lo, hi, runs):
    """True when, between the broadcasts `lo` and `hi`, SILENCE_DAYS pass that no registry run covers. With no runs
    the registry says nothing about the gap, and a gap in the surviving recordings is not a silence on the air."""
    spans = []
    for b, e in runs or ():
        b, e = _day(b), _day(e, end=True) or _day(b, end=True)
        if b and e and e >= b:
            spans.append((b, e))
    if not spans:
        return False
    cur = lo
    for b, e in sorted(spans):
        if e <= cur:
            continue
        if b >= hi:
            break
        if _days(cur, min(b, hi)) >= SILENCE_DAYS:
            return True
        cur = max(cur, e)
    return _days(cur, hi) >= SILENCE_DAYS


def goldin_cast(artists):
    """The performers a RadioGOLDINdex record names: its `artists` entries without a role in brackets, or with a
    character ("Louis Hector (as "Sherlock Holmes")"); "Edith Meiser (writer)" and an uncertain "(?)" are not cast."""
    out = []
    for part in re.split(r"[;,]", artists or ""):
        part = part.strip()
        m = re.match(r"^([^()]+?)\s*(?:\((.*)\))?\s*$", part)
        if not m or not re.search(r"[A-Za-z]{2,}\s+[A-Za-z]", m.group(1)):
            continue
        role = (m.group(2) or "").strip().casefold()
        if not role or role.startswith("as "):
            out.append(m.group(1).strip())
    return out


def _major(names):
    """The program name most broadcasts of a run carry, as name tokens, or None."""
    if not names:
        return None
    best = sorted(names.items(), key=lambda kv: (-kv[1], kv[0]))[0][0]
    return name_tokens(best)


def _undated_key(title):
    """A title's letters, a trailing date note dropped ("The Viennese Strangler (04-09-45)"), when eight or more."""
    t = re.sub(r"\s*[(\[][\d\s./-]+[)\]]\s*$", "", title or "")
    k = _letter_key(t)
    return k if len(k) >= MIN_CONTAINED else None


def productions(eps, cast, witnesses=None, runs=(), nights=None):
    """DECISIONS 035: the productions one series holds, by evidence. `eps`: id -> (air date or None, network or None,
    title or None); `cast`: id -> person ids its credits name as cast; `witnesses`: id -> program names a source
    (RadioGOLDINdex) writes for that broadcast; `runs`: the registry's broadcast runs [(begin, end)] for the
    program(s) the series is; `nights`: title letters (_undated_key) -> the nights a source gives that title for the
    program. Returns (productions, remainder): productions in air order, each {"eps", "first",
    "last", "names" {name: broadcasts}, "cast"}; ([], set()) when the evidence finds one production.

    A principal is a cast member credited on MIN_PRINCIPAL episodes; principals credited together are one cast
    (Nigel Bruce joins Rathbone's seasons to Tom Conway's). Each cast's dated broadcasts are a block, and so is each
    run of MIN_RUN uncredited dated broadcasts outside every cast's span that carries a program name. In air order, a block starts another
    production when
      silence:  SILENCE_DAYS pass between them that no registry run covers, and both have a cast (none shared) or
                the program names they carry differ (Richard Gordon's 1936 to Rathbone's 1939); or
      boundary: with no silence, the network changes where they meet and the names differ (Rathbone and Conway's
                "The New Adventures of Sherlock Holmes" on ABC to John Stanley's "Sherlock Holmes" on Mutual).
    A recast on one name and network is one program (Mr. Keen, Johnny Dollar). An episode is then placed by its
    cast, else its date inside exactly one production's span (or, outside every span, less than SILENCE_DAYS from
    exactly one: 037), else (undated) its title's nights (this series' dated
    broadcasts of that title, a source's records of it) inside exactly one production's span; the rest is the remainder: broadcasts the evidence does not place."""
    witnesses = witnesses or {}
    full = lambda e: bool(eps[e][0]) and bool(FULL_DATE.match(eps[e][0]))
    count = {}
    for e in eps:
        for p in cast.get(e) or ():
            count[p] = count.get(p, 0) + 1
    principal = {p for p, n in count.items() if n >= MIN_PRINCIPAL}
    root = {p: p for p in principal}

    def find(x):
        while root[x] != x:
            root[x] = root[root[x]]
            x = root[x]
        return x
    together = {}
    for e in sorted(eps):
        ps = sorted(set(cast.get(e) or ()) & principal)
        for i, a in enumerate(ps):
            for b in ps[i + 1:]:
                together[(a, b)] = together.get((a, b), 0) + 1
    for (a, b), n in sorted(together.items()):
        if n >= MIN_TOGETHER:
            a, b = find(a), find(b)
            if a != b:
                root[max(a, b)] = min(a, b)
    comp = {}
    for e in sorted(eps):
        ps = set(cast.get(e) or ()) & principal
        if ps:
            comp[e] = find(min(ps))

    def block(es, people):
        ds = sorted((eps[e][0], eps[e][1] or "") for e in es if full(e))
        names = {}
        for e in es:
            for n in witnesses.get(e) or ():
                if not upload_shaped(n):
                    names[n] = names.get(n, 0) + 1
        nets = [n for _d, n in ds if n]
        return {"eps": set(es), "first": ds[0][0], "last": ds[-1][0], "names": names, "cast": set(people),
                "net_first": nets[0] if nets else None, "net_last": nets[-1] if nets else None}
    blocks = []
    by_comp = {}
    for e, r in comp.items():
        by_comp.setdefault(r, set()).add(e)
    for r in sorted(by_comp):   # a cast's broadcasts two years apart are two blocks; a stray date is no block
        people = {p for p in principal if find(p) == r}
        ds = sorted((eps[e][0], e) for e in by_comp[r] if full(e))
        run = []
        for i, (d, e) in enumerate(ds + [(None, None)]):
            if run and (e is None or _days(ds[i - 1][0], d) >= SILENCE_DAYS):
                if len(run) >= MIN_RUN:
                    blocks.append(block(run, people))
                run = []
            if e is not None:
                run.append(e)
    inside = lambda d: any(b["first"] <= d <= b["last"] for b in blocks)
    loose = sorted((eps[e][0], e) for e in eps if e not in comp and full(e) and not inside(eps[e][0]))
    run = []
    for i, (d, e) in enumerate(loose + [(None, None)]):
        if run and (e is None or _days(loose[i - 1][0], d) >= SILENCE_DAYS):
            b = block(run, ())
            if len(run) >= MIN_RUN and b["names"]:   # an uncredited run stands only under a name a source writes
                blocks.append(b)
            run = []
        if e is not None:
            run.append(e)
    blocks.sort(key=lambda b: (b["first"], b["last"], min(b["eps"])))
    prods = []
    for b in blocks:
        if prods:
            p = prods[-1]
            mp, mb = _major(p["names"]), _major(b["names"])
            differ = bool(mp and mb and mp != mb)
            if b["first"] <= p["last"] or p["cast"] & b["cast"]:   # overlapping, or one cast: one production
                apart = False
            elif silence(p["last"], b["first"], runs):
                apart = bool(p["cast"] and b["cast"] and not p["cast"] & b["cast"]) or differ
            else:
                apart = bool(p["net_last"] and b["net_first"] and p["net_last"] != b["net_first"]) and differ
            if not apart:
                p["eps"] |= b["eps"]
                p["cast"] |= b["cast"]
                for n, c in b["names"].items():
                    p["names"][n] = p["names"].get(n, 0) + c
                if b["last"] >= p["last"]:
                    p["last"] = b["last"]
                    p["net_last"] = b["net_last"] or p["net_last"]
                continue
        prods.append(dict(b, eps=set(b["eps"]), cast=set(b["cast"]), names=dict(b["names"])))
    if len(prods) < 2:
        return [], set()
    of_comp = {}
    for i, p in enumerate(prods):
        for e in p["eps"]:
            if e in comp:
                of_comp.setdefault(comp[e], set()).add(i)
    remainder = set()
    own_nights = {}
    for x in eps:
        if full(x) and _undated_key(eps[x][2]):
            own_nights.setdefault(_undated_key(eps[x][2]), set()).add(eps[x][0])
    for e in sorted(eps):
        if any(e in p["eps"] for p in prods):
            continue
        reach = lambda d, p: (_days(d, p["first"]) if d < p["first"] else max(0, _days(p["last"], d))) < SILENCE_DAYS
        home = set(of_comp.get(comp[e], ())) if e in comp else set()
        if home and full(e):   # 037: a cast's stray date a silence from its production is placed as any date is
            home = {i for i in home if reach(eps[e][0], prods[i])}
        if not home and full(e):
            home = {i for i, p in enumerate(prods) if p["first"] <= eps[e][0] <= p["last"]}
        if not home and full(e):   # 037: outside every span, but less than a silence from exactly one production
            home = {i for i, p in enumerate(prods) if reach(eps[e][0], p)}
        if not home and not full(e) and eps[e][2]:   # undated: the nights its title aired, by this series or a source
            t = _undated_key(eps[e][2])
            days = set((nights or {}).get(t, ())) | own_nights.get(t, set())
            home = {i for i, p in enumerate(prods) if t and any(p["first"] <= d <= p["last"] for d in days)}
        if len(home) == 1:
            prods[next(iter(home))]["eps"].add(e)
        else:
            remainder.add(e)
    for p in prods:
        p.pop("net_first", None)
        p.pop("net_last", None)
    return prods, remainder
