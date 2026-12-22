"""The audio rights audit, one case per bucket, each with an unflagged control.

    python3 tests/test_audio_rights.py
Broken-control record (2026-10-17): see catalog/README.md "Tests".
"""
import datetime
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "tools"))
import audit_audio_rights as A

TODAY = datetime.date(2026, 10, 17)


def rec(**kw):
    r = {"archive_id": "item1", "file": "f.mp3", "item_text": "", "producer_text": "",
         "collections": ["oldtimeradio"], "variant": None, "is_dark": False, "creator": ""}
    r.update(kw)
    return r


def ep(**kw):
    e = {"id": "suspense|1942-06-17", "series_key": "suspense", "series_name": "Suspense",
         "date": "1942-06-17", "num": 1, "title": "The Burning Court", "recordings": [rec()]}
    e.update(kw)
    return e


def ctx(**kw):
    c = {"takedowns": [], "schedule_match": lambda e: [], "claims": {}, "series_post_1972": {},
         "series_foreign": {}, "gov_series": {}, "licence_evidence": {}, "published_records": {},
         "film_renewals": {}, "today": TODAY}
    c.update(kw)
    return c


CASES = []


def case(fn):
    CASES.append(fn)
    return fn


@case
def unclaimed_is_kept_not_called_public_domain():
    j = A.judge(ep(), ctx())
    assert (j["state"], j["rec_bucket"]) == ("keep_unclaimed", "rec_orphan_unclaimed"), j


@case
def takedown_by_series_hides():
    c = ctx(takedowns=[{"scope": "series", "key": "suspense", "claimant": "X"}])
    assert A.judge(ep(), c)["rec_bucket"] == "rec_takedown"
    assert A.judge(ep(series_key="escape"), c)["rec_bucket"] == "rec_orphan_unclaimed"


@case
def dark_item_hides():
    assert A.judge(ep(recordings=[rec(is_dark=True)]), ctx())["rec_bucket"] == "rec_takedown"


@case
def schedule_filing_hides():
    c = ctx(schedule_match=lambda e: [{"rights_owner": "Sony"}] if e["series_key"] == "cbsnews" else [])
    assert A.judge(ep(series_key="cbsnews"), c)["state"] == "hide_claim"
    assert A.judge(ep(), c)["state"] == "keep_unclaimed"


@case
def claimant_on_recording_hides():
    c = ctx(claims={"shadow": {"layer": "recording", "series": "The Shadow"}})
    assert A.judge(ep(series_key="shadow"), c)["rec_bucket"] == "rec_rights_holder_claim"


@case
def script_claim_hides_through_work_layer():
    c = ctx(claims={"loneranger": {"layer": "work", "series": "The Lone Ranger"}})
    j = A.judge(ep(series_key="loneranger"), c)
    assert (j["state"], j["work_bucket"]) == ("hide_claim", "work_script_claim"), j


@case
def post_1972_hides_by_date_and_by_series():
    assert A.judge(ep(date="1974-01-06"), ctx())["rec_bucket"] == "rec_post_1972"
    assert A.judge(ep(date="1972-02-14"), ctx())["rec_bucket"] == "rec_orphan_unclaimed"
    c = ctx(series_post_1972={"cbsrmt": {"earliest": "1974-01-06"}})
    assert A.judge(ep(series_key="cbsrmt", date=None), c)["rec_bucket"] == "rec_post_1972"


@case
def foreign_origin_hides():
    c = ctx(series_foreign={"paultemple": {"term": "BBC"}})
    assert A.judge(ep(series_key="paultemple"), c)["state"] == "hide_claim"


@case
def foreign_regex_does_not_take_bare_abc():
    assert not A.FOREIGN.search("ABC Radio Network, Hollywood")
    assert A.FOREIGN.search("CBC Radio: Rex Stout's Nero Wolfe")


@case
def government_series_is_clean():
    c = ctx(gov_series={"commandperformance": {"agency": "AFRS"}})
    assert A.judge(ep(series_key="commandperformance"), c)["state"] == "keep_clean"


@case
def government_producer_in_item_metadata_is_clean_but_not_an_afrs_copy():
    e = ep(recordings=[rec(producer_text="Office of War Information")])
    assert A.judge(e, ctx())["rec_bucket"] == "rec_gov_work"
    e = ep(recordings=[rec(producer_text="U.S. Army", variant="AFRS")])
    assert A.judge(e, ctx())["rec_bucket"] == "rec_orphan_unclaimed"


@case
def librivox_is_clean():
    assert A.judge(ep(recordings=[rec(collections=["librivoxaudio"])]), ctx())["state"] == "keep_clean"


@case
def corroborated_licence_is_clean_uploader_licence_is_not():
    c = ctx(licence_evidence={"item1": {"licence": "CC BY", "statement_url": "https://x"}})
    assert A.judge(ep(), c)["rec_bucket"] == "rec_cc_corroborated"
    assert A.judge(ep(recordings=[rec(item_text="licenseurl creativecommons by-nc-nd")]), ctx())["rec_bucket"] == "rec_orphan_unclaimed"


@case
def published_by_age_follows_the_calendar():
    assert A.pd_published_year(TODAY) == 1925
    c = ctx(published_records={"item1": {"year": 1925}})
    assert A.judge(ep(), c)["rec_bucket"] == "rec_pd_published_age"
    c = ctx(published_records={"item1": {"year": 1926}})
    assert A.judge(ep(), c)["rec_bucket"] == "rec_orphan_unclaimed"
    c = ctx(published_records={"item1": {"year": 1926}}, today=datetime.date(2027, 1, 1))
    assert A.judge(ep(), c)["rec_bucket"] == "rec_pd_published_age"


@case
def unidentified_is_hidden():
    j = A.judge(ep(series_key=None, date=None, num=None, title=None), ctx())
    assert j["state"] == "hide_unidentified", j


@case
def adapted_renewed_film_hides_lux_episode():
    ren = {A.norm_title("The Maltese Falcon"): [{"t": "THE MALTESE FALCON", "y": 1941, "r": "R1", "reg": "L1", "vol": "v"}]}
    e = ep(series_key="luxradiotheater", date="1943-02-08", title="The Maltese Falcon")
    assert A.judge(e, ctx(film_renewals=ren))["work_bucket"] == "work_adapted_renewed"
    e = ep(series_key="suspense", date="1943-02-08", title="The Maltese Falcon")
    assert A.judge(e, ctx(film_renewals=ren))["work_bucket"] == "work_none_found"
    e = ep(series_key="luxradiotheater", date="1938-02-08", title="The Maltese Falcon")
    assert A.judge(e, ctx(film_renewals=ren))["work_bucket"] == "work_none_found"


def ren(**kw):
    r = {"orig_year": 1938, "orig_date": "1938-03-01", "title": "THE GREEN HORNET", "episode": None,
         "src": "https://archive.org/details/v", "reg": "D1", "r": "R1", "r_date": "1965-01-01", "claimant": "X"}
    r.update(kw)
    return r


@case
def renewed_script_hides_its_broadcast_by_date():
    c = ctx(script_renewals={"greenhornet": [ren()]})
    e = ep(series_key="greenhornet", date="1938-03-10", title="Anything")
    j = A.judge(e, c)
    assert (j["work_bucket"], j["state"]) == ("work_script_renewed", "hide_claim"), j
    e = ep(series_key="greenhornet", date="1938-07-10", title="Anything")
    assert A.judge(e, c)["work_bucket"] == "work_none_found"


@case
def renewed_script_hides_its_broadcast_by_title():
    c = ctx(script_renewals={"vicandsade": [ren(title="Vic and Sade", episode="Uncle Fletcher's Meals", orig_date="1939-01-01", orig_year=1939)]})
    e = ep(series_key="vicandsade", date="1939-11-20", title="Uncle Fletcher's Meals")
    assert A.judge(e, c)["work_bucket"] == "work_script_renewed"


@case
def many_renewals_claim_the_series():
    c = ctx(script_renewals={"nickcarter": [ren(orig_date=f"1944-01-{d:02d}", orig_year=1944) for d in range(1, 11)]})
    e = ep(series_key="nickcarter", date="1947-06-01")
    j = A.judge(e, c)
    assert (j["work_bucket"], j["state"]) == ("work_series_renewals", "hide_claim"), j
    c = ctx(script_renewals={"nickcarter": [ren(orig_date=f"1944-01-{d:02d}", orig_year=1944) for d in range(1, 10)]})
    assert A.judge(e, c)["work_bucket"] == "work_none_found"


@case
def an_expired_renewal_claims_nothing():
    c = ctx(script_renewals={"greenhornet": [ren(orig_year=1930, orig_date="1930-03-01")]})
    e = ep(series_key="greenhornet", date="1930-03-10")
    assert A.judge(e, c)["work_bucket"] == "work_none_found"
    c = ctx(script_renewals={"greenhornet": [ren(orig_year=1931, orig_date="1931-03-01")]})
    assert A.judge(ep(series_key="greenhornet", date="1931-03-10"), c)["work_bucket"] == "work_script_renewed"


@case
def non_radio_content_is_out_of_scope_and_broadcasts_are_not():
    for kind in ("music", "podcast", "scripture", "aircheck", "shortwave"):
        assert A.judge(ep(content_kind=kind), ctx())["state"] == "hide_out_of_scope", kind
    for kind in ("radio", "commercial", "lecture", None):
        assert A.judge(ep(content_kind=kind), ctx())["state"] == "keep_unclaimed", kind


@case
def hides_run_before_rescues():
    c = ctx(gov_series={"x": {}}, series_foreign={"x": {"term": "BBC"}})
    assert A.judge(ep(series_key="x"), c)["rec_bucket"] == "rec_foreign_origin"


@case
def music_led_series_hides_comedy_with_songs_stays():
    hide = {"bingcrosby": ["Music", "Songs", "Variety"],
            "goodnewsof1937to1940": ["Variety", "Music"]}
    keep = {"jackbenny": ["Comedy", "Variety", "Music"],
            "suspense": ["Mystery", "Suspense", "Anthology"],
            "quizkids": ["Game Show"]}
    c = ctx(series_genres={**hide, **keep})
    for k in hide:
        j = A.judge(ep(series_key=k), c)
        assert (j["work_bucket"], j["state"]) == ("work_music_led", "hide_claim"), (k, j)
    for k in keep:
        assert A.judge(ep(series_key=k), c)["state"] == "keep_unclaimed", k
    assert A.judge(ep(series_key="nogenres"), c)["state"] == "keep_unclaimed"


@case
def afrs_original_with_credited_star_is_not_government_work():
    afrs = {"commandperformance": {"series": "Command Performance",
                                   "agency": "Armed Forces Radio Service (War Department)"},
            "owiseries": {"series": "OWI", "agency": "Office of War Information"}}
    gp = rec(producer_text="Armed Forces Radio Service, United States Army")
    star = [{"name": "Bob Hope", "role": "m.c."}, {"name": "Ken Carpenter", "role": "announcer"}]
    crew = [{"name": "Ken Carpenter", "role": "Announcer"}]
    c = ctx(gov_series=afrs)
    j = A.judge(ep(series_key="commandperformance", people=star, recordings=[gp]), c)
    assert (j["rec_bucket"], j["state"]) == ("rec_orphan_unclaimed", "keep_unclaimed"), j
    for people in (crew, [], None):
        j = A.judge(ep(series_key="commandperformance", people=people), c)
        assert j["rec_bucket"] == "rec_gov_work", (people, j)
    assert A.judge(ep(series_key="owiseries", people=star), c)["rec_bucket"] == "rec_gov_work"


@case
def foreign_series_needs_its_items_to_name_the_broadcaster():
    assert A.foreign_series(["BBC Radio 3 drama"])["term"] == "BBC"
    assert A.foreign_series(["CBC Stage", "CBC Stage", "NBC"])["share"] == 0.67
    assert A.foreign_series(["NBC", "NBC", "BBC rebroadcast"]) is None   # one mention of three is not the series
    assert A.foreign_series(["ABC Radio"]) is None and A.foreign_series([]) is None


@case
def an_armed_forces_radio_item_is_a_us_service_and_its_bbc_history_names_no_producer():
    assert A.us_service_item(["oldtimeradio", "armedforcesradioservice", "radioprograms"])   # DECISIONS 053
    assert not A.us_service_item(["oldtimeradio"]) and not A.us_service_item(None)   # control: any other item is read


@case
def a_modern_date_in_its_own_name_is_post_1972_and_a_bracketed_note_is_not():
    j = A.judge(ep(date=None, title="A Slow Air", recordings=[rec(file="BBC R4 SD - A Slow Air 20121201.mp3")]), ctx())
    assert (j["rec_bucket"], j["evidence"][0]["date_in_name"]) == ("rec_post_1972", "2012-12-01"), j
    assert A.modern_date("The-Big-Broadcast-2003-05-04") == "2003-05-04"
    assert A.modern_date("July 10, 2004 sd_02") == "July 10, 2004"
    assert A.modern_date("Navy Lark - s08e07 1966-10-16 - The Army Lark [2019-05-29] [b007k108]") is None
    assert A.modern_date("Red Macaw (Recreation 4-22-2016)") is None and A.modern_date("Suspense 1949-01-06") is None
    j = A.judge(ep(recordings=[rec(file="Suspense 1942-06-17 [Rpt 2019-01-07].mp3")]), ctx())
    assert j["rec_bucket"] == "rec_orphan_unclaimed", j    # its own air date decides


@case
def a_bbc_programme_id_names_a_bbc_broadcast():
    assert A.foreign_series(["x Navy Lark - s08e07 [b007k108].m4a"])["term"] == "[b007k108]"
    assert A.foreign_series(["x Jack Benny [m000rml7].m4a"] + ["x Jack Benny.mp3"] * 9) is None


import json

ED = os.path.join(os.path.dirname(__file__), "..", "editorial")
SIGNALS = json.load(open(os.path.join(ED, "modern_signals.json")))
HELD = {k: v for k, v in json.load(open(os.path.join(ED, "held_series.json"))).items() if not k.startswith("_")}


def undated(**kw):
    return ep(id="x|n1", series_key="x", series_name="X", date=None, num=1, **kw)


@case
def an_undated_series_with_a_modern_sign_is_held():
    for names, descr in ((["Skios by Michael Frayn"], []), (["Afternoon Drama: Brother John"], []),
                         (["Suspense Project 2025"], []), (["Jimmy Craine and the Brain Covid"], []),
                         (["Fantastic 4 (1975)"], []), (["Some Play"], ["BBC Radio 4 Afternoon Play"])):
        hit = A.modern_signal(names, descr, SIGNALS)
        assert hit, (names, descr)
        j = A.judge(undated(), ctx(series_modern={"x": hit}))
        assert (j["rec_bucket"], j["state"]) == ("rec_held_modern", "hide_unidentified"), j


@case
def an_undated_series_without_a_modern_sign_stays_unclaimed():
    for names, descr in ((["The Burning Court", "Suspense"], ["Digitized in 2010 from a 1942 transcription disc"]),
                         (["Lights Out [Rpt 2019-01-07]"], []), (["Gang Busters 1938"], [])):
        assert A.modern_signal(names, descr, SIGNALS) is None, (names, descr)
    j = A.judge(undated(), ctx())
    assert (j["rec_bucket"], j["state"]) == ("rec_orphan_unclaimed", "keep_unclaimed"), j


@case
def a_dated_episode_is_not_held_for_a_sign_the_series_carries():
    j = A.judge(ep(), ctx(series_modern={"suspense": {"signal": "x"}}))
    assert j["rec_bucket"] == "rec_orphan_unclaimed", j


def held_case(key):
    def run():
        assert HELD[key]["series"] and HELD[key]["reason"], key
        for e in (ep(series_key=key, id=key + "|1942-06-17"), ep(series_key=key, id=key + "|n1", date=None)):
            j = A.judge(e, ctx(held_series=HELD))
            assert (j["rec_bucket"], j["state"]) == ("rec_held_rights", "hide_unidentified"), (key, j)
        assert A.judge(ep(series_key="suspense"), ctx(held_series=HELD))["rec_bucket"] == "rec_orphan_unclaimed"
    run.__name__ = "held_by_name_" + key
    return run


for _k in ("twilightzone", "drwho", "gunsmoke", "dragnet", "adventuresofsuperman", "avengers", "havegunwilltravel", "thunderbirds", "goldenageofcomedy"):
    case(held_case(_k))


@case
def the_named_programs_are_the_whole_hold_list():
    named = {"Twilight Zone", "Dr Who", "Gunsmoke", "Dragnet", "Superman", "The Adventures of Superman", "The Avengers",
             "Have Gun Will Travel", "Thunderbirds", "Golden Age of Comedy"}
    names = {v["series"] for v in HELD.values()}
    assert names <= named, sorted(names - named)
    for program in ("twilightzone", "drwho", "gunsmoke", "dragnet", "adventuresofsuperman", "avengers", "havegunwilltravel",
                    "thunderbirds", "goldenageofcomedy"):
        assert program in HELD, program
    for v in HELD.values():
        assert v.get("reason"), v


@case
def the_thunderbirds_albums_are_held_under_each_key_and_johnny_dollar_is_not():
    for k in ("thunderbirds", "thunderbirdsminialbumma107", "thunderbirdsminialbumma129"):
        j = A.judge(ep(series_key=k), ctx(held_series=HELD))
        assert (j["rec_bucket"], j["state"]) == ("rec_held_rights", "hide_unidentified"), (k, j)
    j = A.judge(ep(series_key="yourstrulyjohnnydollar"), ctx(held_series=HELD))
    assert j["rec_bucket"] == "rec_orphan_unclaimed", j


@case
def a_series_name_that_ends_with_a_non_us_broadcaster_is_that_broadcasts_production():
    for name in ("Agatha Christie's Hercule Poirot - BBC", "Mystery Theatre (CBC)", "Jerry at Fair Oaks [Springbok]", "Dad's Army BBC"):
        assert A.broadcaster_label(name), name
    for name in ("BBC Radio 4 Extra Presents", "Suspense", "The Cobweb Club", "NBC Presents", "Abbc"):
        assert A.broadcaster_label(name) is None, name


@case
def a_held_program_is_held_under_every_page_key_it_has():
    for k in ("supermanpage01", "supermanpage02", "supermanpage17"):
        j = A.judge(ep(series_key=k), ctx(held_series=HELD))
        assert (j["rec_bucket"], j["state"]) == ("rec_held_rights", "hide_unidentified"), (k, j)
    assert A.judge(ep(series_key="supermanbooks"), ctx(held_series=HELD))["rec_bucket"] != "rec_held_rights"


@case
def no_client_page_calls_a_recording_public_domain():
    root = os.path.join(os.path.dirname(__file__), "..", "..")
    for rel in ("cast/index.html",):
        text = open(os.path.join(root, rel), encoding="utf-8").read().lower()
        assert "public domain" not in text, rel


@case
def one_episode_with_a_year_does_not_hold_a_whole_series():
    eps = [([f"Story {i}"], []) for i in range(9)] + [(["Bisquick (1987)"], [])]
    assert A.series_modern_signal("Grandpa Stories", eps, SIGNALS) is None
    assert A.series_modern_signal("Michael Frayn Skios", eps, SIGNALS)["signal"] == "a living author's recent play"
    half = [(["Story"], ["BBC Radio 4"]) if i % 2 else (["Story"], []) for i in range(10)]
    assert A.series_modern_signal("Plays", half, SIGNALS)["share"] == 0.5
    assert A.modern_signal(["Relic"], ["from the podcast"], SIGNALS) is None   # a description's "podcast" is not a name's
    assert A.modern_signal(["Relic Radio podcast"], [], SIGNALS)


def main():
    failed = 0
    for fn in CASES:
        try:
            fn()
        except AssertionError as e:
            failed += 1
            print(f"FAIL {fn.__name__}: {e}")
    print(f"{len(CASES) - failed}/{len(CASES)} passed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
