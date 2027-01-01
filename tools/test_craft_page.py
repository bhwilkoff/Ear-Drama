#!/usr/bin/env python3
"""The craft page teaches only in quotations (bible B15; WEB-DESIGN §4.8a).

Measures: every quotation on craft/index.html is its row in catalog/plays/craft-words.json, word for word, with
that row's author, book, year, page, and page image, and every row is on the page; the printed script lines are
the file's; every date has a source to open; no other block of words runs past 20 words (that would be prose
someone wrote for the page). If it fails: do not deploy; fix the page or the row against the page image.

    python3 tools/test_craft_page.py
"""
import json
import os
import sys
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIMIT = 20
BLOCKS = {"p", "li", "td", "th", "h1", "h2", "h3", "h4", "caption", "footer", "div", "section", "article", "nav",
          "blockquote", "main", "body", "head", "header", "tr", "table", "tbody", "thead", "ol", "ul", "title", "button"}
VOID = {"meta", "link", "br", "img", "input", "hr"}


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack = []
        self.texts = []          # [tag, words, quote id, in a script table]
        self.quotes = {}         # id -> {text, author, cite, href}
        self.dates = []          # {time, src}
        self.script = None       # id of the printed script
        self.rows = []
        self.meta = ""
        self.hrefs = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta" and a.get("name") == "description":
            self.meta = a.get("content", "")
        if tag in VOID:
            return
        parent = self.stack[-1] if self.stack else {}
        node = {"tag": tag, "quote": parent.get("quote"), "script": parent.get("script"), "date": parent.get("date"),
                "cell": a.get("class", "")}
        if tag == "blockquote":
            node["quote"] = a.get("data-id") or "?"
            if node["quote"] in self.quotes:
                node["quote"] += " again"
            self.quotes[node["quote"]] = {"text": "", "author": "", "cite": "", "href": ""}
        if tag == "table" and a.get("data-script"):
            node["script"] = self.script = a["data-script"]
        if tag == "tr" and node["script"]:
            self.rows.append([])
        if tag in ("td",) and node["script"] and self.rows:
            self.rows[-1].append("")
        if tag == "li" and "craft-dates" in parent.get("cell", ""):
            self.dates.append({"time": "", "src": ""})
            node["date"] = len(self.dates) - 1
        if tag == "time" and node["date"] is not None:
            self.dates[node["date"]]["time"] = a.get("datetime", "")
        if tag == "a":
            self.hrefs.append(a.get("href", ""))
            if node["date"] is not None and "craft-src" in a.get("class", ""):
                self.dates[node["date"]]["src"] = a.get("href", "")
            if node["quote"]:
                self.quotes[node["quote"]]["href"] = a.get("href", "")
                node["inlink"] = True
        if tag in BLOCKS:
            node["block"] = len(self.texts)
            self.texts.append([tag, [], node["quote"], node["script"]])
        else:
            node["block"] = parent.get("block")
        node["inlink"] = node.get("inlink") or parent.get("inlink")
        self.stack.append(node)

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i]["tag"] == tag:
                del self.stack[i:]
                return

    def handle_data(self, data):
        if not self.stack or self.stack[-1]["tag"] in ("script", "style"):
            return
        node = self.stack[-1]
        if node.get("block") is not None:
            self.texts[node["block"]][1].append(data)
        q = node["quote"]
        if q:
            tags = [n["tag"] for n in self.stack]
            if "cite" in tags:
                self.quotes[q]["author"] += data
            elif node.get("inlink"):
                self.quotes[q]["cite"] += data
            elif "p" in tags:
                self.quotes[q]["text"] += data
        if node["script"] and "td" in [n["tag"] for n in self.stack] and self.rows and self.rows[-1]:
            self.rows[-1][-1] += data


def faults(html, doc):
    page = Page()
    page.feed(html)
    out = []
    books = {b["key"]: b for b in doc["books"]}
    rows = {r["id"]: r for r in doc["passages"] + doc["quotes"]}
    for qid, got in page.quotes.items():
        row = rows.get(qid)
        if not row:
            out.append(f"{qid}: a quotation with no row")
            continue
        b = books[row["book"]]
        pages = "pp." if any(c in row["page"] for c in "–-") else "p."
        want = {"text": row["text"], "author": b["author"], "cite": f"{b['title']}, {b['year']}, {pages} {row['page']}",
                "href": row["image"]}
        for k, v in want.items():
            if got[k].strip() != v:
                out.append(f"{qid}: {k} is {got[k].strip()!r}, the row says {v!r}")
    for qid in rows:
        if qid not in page.quotes:
            out.append(f"{qid}: the row is not on the page")
    script = doc["script"]
    printed = [r for r in page.rows if len(r) == 2 and any(c.strip() for c in r)]
    want = [[x["who"], x["text"]] for x in script["lines"]]
    if page.script != script["id"] or printed != want:
        out.append("the printed script is not the file's lines")
    if not page.dates:
        out.append("no dates")
    for d in page.dates:
        if not (d["time"] and d["src"].startswith("https://")):
            out.append(f"date {d['time'] or '?'}: no date or no source to open")
    lines = {x["text"] for x in script["lines"]}
    for tag, parts, quote, in_script in page.texts:
        text = " ".join("".join(parts).split())
        if len(text.split()) <= LIMIT:
            continue
        if quote and tag == "p":
            continue  # compared with its row above
        if in_script and text in lines:
            continue
        out.append(f"<{tag}> prose over {LIMIT} words: {text[:60]!r}")
    if len(page.meta.split()) > LIMIT:
        out.append("the description runs past 20 words")
    return out


def main():
    html = open(os.path.join(ROOT, "craft", "index.html"), encoding="utf-8").read()
    doc = json.load(open(os.path.join(ROOT, "catalog", "plays", "craft-words.json"), encoding="utf-8"))
    bad = faults(html, doc)
    # The check's own controls: each planted change must be caught.
    first = doc["quotes"][0]
    for name, broken, needle in [
        ("a changed word", html.replace(first["text"], first["text"].replace("relax", "rest"), 1), "the row says"),
        ("a wrong page link", html.replace(f'href="{first["image"]}"', 'href="https://archive.org/details/x/page/n1"'), "href is"),
        ("written prose", html.replace("</h1>", "</h1><p>" + "word " * 21 + "</p>", 1), "prose over"),
        ("a date with no source", html.replace('class="craft-src" href="https:', 'class="craft-src" href="', 1), "no source"),
        ("a changed script line", html.replace("It&#x27;s sprinkling.", "It rains.").replace("It's sprinkling.", "It rains."), "printed script"),
    ]:
        if broken == html or not any(needle in f for f in faults(broken, doc)):
            bad.append(f"control: {name} was let through")
    for f in bad:
        print("FAIL", f)
    print(f"craft page: {len(doc['quotes']) + len(doc['passages'])} quotations, {len(bad)} failures")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
