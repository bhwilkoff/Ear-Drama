"""The quoted craft passages the apps show (bible B7; PLAYS-DESIGN §3's rights test, applied to books).

A passage may ship only from a book published in 1930 or earlier, or registered with a dated renewal
search that found nothing, and only with a page image a person can open to compare the words. The words
themselves were compared with that image by eye when the row was added; no test can do that.
"""
import copy
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PATH = os.path.join(HERE, "..", "plays", "craft-words.json")


def faults(doc):
    out = []
    books = {b.get("key"): b for b in doc.get("books", [])}
    for key, b in books.items():
        if not (b.get("author") and b.get("title") and isinstance(b.get("year"), int)):
            out.append(f"{key}: author, title and year are needed")
            continue
        if b["year"] <= 1930:
            continue
        ev = b.get("evidence") or {}
        search = ev.get("renewal_search") or {}
        if not ev.get("registration"):
            out.append(f"{key}: published {b['year']} with no registration")
        if not (search.get("volumes") and re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(search.get("date", "")))):
            out.append(f"{key}: no dated renewal search")
        # A missing renewal row alone never clears a book: the search says what it found, and that must be nothing.
        if "found" not in search or search["found"] is not None:
            out.append(f"{key}: renewed, or the search does not say what it found")
    seen = set()
    for p in doc.get("passages", []):
        pid = p.get("id")
        if not pid or pid in seen:
            out.append(f"{pid}: a passage needs its own id")
        seen.add(pid)
        if p.get("book") not in books:
            out.append(f"{pid}: names no book")
        if not re.match(r"https://archive\.org/.+/page/n\d+", str(p.get("image", ""))):
            out.append(f"{pid}: no page image")
        if not (p.get("page") and str(p.get("text", "")).strip() and p.get("matches")):
            out.append(f"{pid}: page, text and matches are needed")
    if not doc.get("passages"):
        out.append("no passages")
    for w in doc.get("words", []):
        wid = w.get("id")
        if not wid or wid in seen:
            out.append(f"{wid}: a word needs its own id")
        seen.add(wid)
        if w.get("book") not in books:
            out.append(f"{wid}: names no book")
        if not re.match(r"https://archive\.org/.+/page/n\d+", str(w.get("image", ""))):
            out.append(f"{wid}: no page image")
        if not (w.get("page") and str(w.get("text", "")).strip() and w.get("term") and w.get("forms")):
            out.append(f"{wid}: term, forms, page and text are needed")
        if any(f != f.lower() for f in w.get("forms", [])):
            out.append(f"{wid}: forms are written in lower case, as the matcher compares them")
    for q in doc.get("quotes", []):
        qid = q.get("id")
        if not qid or qid in seen:
            out.append(f"{qid}: a quotation needs its own id")
        seen.add(qid)
        if q.get("book") not in books:
            out.append(f"{qid}: names no book")
        if not re.match(r"https://archive\.org/.+/page/n\d+", str(q.get("image", ""))):
            out.append(f"{qid}: no page image")
        if q.get("section") not in ("acting", "sound", "writing", "directing"):
            out.append(f"{qid}: in no section of the craft page")
        if not (q.get("page") and str(q.get("text", "")).strip()):
            out.append(f"{qid}: page and text are needed")
    terms = [w.get("term", "") for w in doc.get("words", [])]
    if not terms:
        out.append("no words")
    if terms != sorted(terms):
        out.append("words are not in term order, the order the list shows them")
    return out


def main():
    real = json.load(open(PATH, encoding="utf-8"))
    bad = faults(real)
    renewed = copy.deepcopy(real)
    renewed["books"].append({"key": "abbot", "author": "Waldo Abbot", "title": "Handbook of Broadcasting", "year": 1941,
                             "evidence": {"registration": "A0", "renewal_search": {"volumes": [1968], "date": "2026-12-25", "found": "R443718"}}})
    renewed["passages"].append({"id": "abbot-1", "book": "abbot", "page": "1", "text": "x", "matches": ["x"],
                                "image": "https://archive.org/details/x/page/n1"})
    if not any("renewed" in f for f in faults(renewed)):
        bad.append("the renewed-book fixture was let through")
    unsearched = copy.deepcopy(real)
    unsearched["books"][0]["evidence"]["renewal_search"].pop("date")
    if not faults(unsearched):
        bad.append("a book with no dated search was let through")
    unscanned = copy.deepcopy(real)
    unscanned["passages"][0]["image"] = ""
    if not faults(unscanned):
        bad.append("a passage with no page image was let through")
    unsourced = copy.deepcopy(real)
    unsourced["words"][0]["book"] = "nowhere"
    if not any("names no book" in f for f in faults(unsourced)):
        bad.append("a word with no book was let through")
    unplaced = copy.deepcopy(real)
    unplaced["quotes"][0]["image"] = ""
    if not any("no page image" in f for f in faults(unplaced)):
        bad.append("a quotation with no page image was let through")
    # The script lines the craft page prints are the library's own (checked where the library is built here).
    script = real.get("script") or {}
    built = os.path.join(HERE, "..", "out", "plays-library", "scripts", f"{script.get('id')}.json")
    if os.path.exists(built):
        lines = {l["id"]: l for l in json.load(open(built, encoding="utf-8"))["scripts"][0]["lines"]}
        for x in script.get("lines", []):
            row = lines.get(x["line"]) or {}
            said = [(row.get("role") if "say" in p else "SOUND", p.get("say", p.get("sound"))) for p in row.get("parts", [])]
            if (x["who"], x["text"]) not in said:
                bad.append(f"{x['line']}: the printed words are not the library's")
    for f in bad:
        print("FAIL", f)
    print(f"craft words: {len(real['passages'])} passages, {len(real['books'])} books, {len(real.get('words', []))} words, {len(real.get('quotes', []))} quotations, {len(bad)} failures")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
