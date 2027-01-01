"""Static share pages: a real page at every served series and episode path.

    python3 build_share_pages.py <web projection dir> <site dir> [--origin https://eardrama.org]

`/series/{key}` and `/episode/{id}` are the links every app shares. GitHub Pages
answers a path it does not hold with a 404, which no preview bot reads, so each
served series and episode gets `series/{key}/index.html` / `episode/{id}/index.html`
carrying its card (title, description, Open Graph, Twitter, canonical) from the
web projection's data only, and a script that hands a person to the web app.
An aliased id (contract section 3.5) forwards to its successor; a tombstoned id
says it is no longer served. A path this does not write stays with 404.html. The served pages
and the hand-written ones go into sitemap.xml, beside robots.txt.

An og:image is written only when the portrait's own record carries no credit
line (a license that needs credit sets `credit`, contract section 3.3a): the
card would show the picture without it.
"""
import argparse
import datetime
import html
import json
import os
import sys
import urllib.parse

IMAGE_WIDTH = 1200
SITE_PAGES = ("press", "support", "schools", "privacy", "security", "takedown", "credits")


def load(web, rel, default=None):
    p = os.path.join(web, rel)
    if not os.path.exists(p):
        return default
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def path_safe(name):
    """An id that can be a directory name on the host; the rest stay with 404.html."""
    return bool(name) and name not in (".", "..") and not any(c in name for c in '/\\?#') \
        and all(ord(c) >= 32 for c in name)


def years(first, last):
    a, b = (first or "")[:4], (last or "")[:4]
    if a and b and a != b:
        return f"{a}–{b}"
    return a or b or None


def long_date(date):
    """A full YYYY-MM-DD as "Sunday, November 7, 1948"; a partial or impossible date stays as it is."""
    try:
        d = datetime.date.fromisoformat(date) if len(date or "") == 10 else None
    except ValueError:
        d = None
    return f"{d:%A}, {d:%B} {d.day}, {d.year}" if d else date


def hour_et(t):
    """The published "20:00" (always Eastern, contract section 3.1a) as "8:00 PM ET", else None."""
    try:
        h, m = (t or "").split(":")
        h, mins = int(h), int(m)
    except ValueError:
        return None
    return f"{h % 12 or 12}:{m} {'AM' if h < 12 else 'PM'} ET" if 0 <= h < 24 and 0 <= mins < 60 and len(m) == 2 else None


def free_image(art):
    """The portrait's URL at card size, or None when it is absent or owes a credit."""
    if not art or not art[0] or art[3]:
        return None
    return f"{art[0]}{'&' if '?' in art[0] else '?'}width={IMAGE_WIDTH}"


def page(title, description, canonical, image, to, body):
    """One document. `to` is the web app URL a script hands a person to, or None."""
    e = lambda s: html.escape(s, quote=True)
    tags = [
        f'<link rel="canonical" href="{e(canonical)}">',
        '<meta property="og:site_name" content="Ear Drama">',
        '<meta property="og:type" content="website">',
        f'<meta property="og:title" content="{e(title)}">',
        f'<meta property="og:url" content="{e(canonical)}">',
        f'<meta name="twitter:card" content="{"summary_large_image" if image else "summary"}">',
        f'<meta name="twitter:title" content="{e(title)}">',
    ]
    if description:
        tags += [f'<meta name="description" content="{e(description)}">',
                 f'<meta property="og:description" content="{e(description)}">',
                 f'<meta name="twitter:description" content="{e(description)}">']
    if image:
        tags += [f'<meta property="og:image" content="{e(image)}">', f'<meta name="twitter:image" content="{e(image)}">']
    script = f"<script>location.replace({json.dumps(to)})</script>" if to else ""
    robots = "" if to else '<meta name="robots" content="noindex">'
    return ('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width, initial-scale=1">'
            f"<title>{e(title)}</title>{robots}{''.join(tags)}{script}</head><body>{body}</body></html>\n")


def write(site, kind, name, text):
    d = os.path.join(site, kind, name)
    os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
        f.write(text)


def build(web, site, origin, urls=None):
    """Writes the pages; `urls` collects the served ones (not forwards or tombstones) for the sitemap."""
    urls = [] if urls is None else urls
    origin = origin.rstrip("/")
    q = lambda s: urllib.parse.quote(s, safe="")
    genres = (load(web, "manifest.json", {}) or {}).get("genreNames", {})
    idx = load(web, "index/series.json")
    sf = idx["fields"]
    series = {r[sf.index("key")]: dict(zip(sf, r)) for r in idx["rows"]}
    s_alias = load(web, "index/series-aliases.json", {})
    s_tomb = load(web, "index/series-tombstones.json", [])
    e_alias = load(web, "index/aliases.json", {})
    e_tomb = load(web, "index/tombstones.json", [])
    counts = {"series": 0, "episodes": 0, "forwards": 0, "tombstones": 0, "skipped": 0}

    def url(kind, name):
        return f"{origin}/{kind}/{q(name)}"

    def gone(kind, name):
        if not path_safe(name):
            counts["skipped"] += 1
            return
        write(site, kind, name, page("No longer in Ear Drama", None, url(kind, name), None, None,
                                     '<p>This is no longer in Ear Drama. <a href="/">Ear Drama</a></p>'))
        counts["tombstones"] += 1

    def forward(kind, old, new, param):
        if not path_safe(old):
            counts["skipped"] += 1
            return
        write(site, kind, old, page("Ear Drama", None, url(kind, new), None, f"/?{param}={q(new)}",
                                    f'<p><a href="{html.escape(url(kind, new))}">Open in Ear Drama</a></p>'))
        counts["forwards"] += 1

    for key, s in series.items():
        if not path_safe(key):
            counts["skipped"] += 1
            continue
        n = s["episodes"]
        bits = [genres.get(s["genre"]), years(s["first"], s["last"]), s["networks"],
                f"{n} episode{'' if n == 1 else 's'}"]
        write(site, "series", key, page(
            f"{s['name']} | Ear Drama", ", ".join(b for b in bits if b), url("series", key), free_image(s["art"]),
            f"/?series={q(key)}",
            f'<p><a href="/?series={q(key)}">{html.escape(s["name"])} on Ear Drama</a></p>'))
        urls.append(url("series", key))
        counts["series"] += 1
    for old, new in sorted(s_alias.items()):
        forward("series", old, new, "series")
    for key in s_tomb:
        gone("series", key)
    for old, new in sorted(e_alias.items()):
        forward("episode", old, new, "item")
    for eid in e_tomb:
        gone("episode", eid)

    di = {n: i for i, n in enumerate(load(web, "manifest.json")["fields"]["detail"])}
    for fn in sorted(os.listdir(os.path.join(web, "episodes"))):
        for eid, d in load(web, f"episodes/{fn}").items():
            s = series.get(d[di["series"]])
            if not s or not path_safe(eid):
                counts["skipped"] += 1
                continue
            name, date, net = d[di["title"]], d[di["date"]], d[di["network"]]
            title = name or (f"{s['name']}, {date}" if date else s["name"])
            star = d[di["star"]] if len(d) > di["star"] else None
            art = next((c[4] for c in d[di["credits"]] if star and c[3] == star), None) or s["art"]
            field = lambda k: d[di[k]] if k in di and len(d) > di[k] else None
            backer = field("sponsor") or ("Sustaining" if field("sustaining") else None)
            aired = hour_et(field("airTime")) if len(date or "") == 10 else None
            desc = ", ".join(b for b in [s["name"], long_date(date), aired, net, backer, years(s["first"], s["last"])] if b)
            write(site, "episode", eid, page(
                f"{title} | Ear Drama", desc, url("episode", eid), free_image(art), f"/?item={q(eid)}",
                f'<p><a href="/?item={q(eid)}">{html.escape(title)} on Ear Drama</a></p>'))
            urls.append(url("episode", eid))
            counts["episodes"] += 1
    return counts


def performers(credits):
    """The chosen names of a finished drama's performers, once each, in credit order. A part with no
    name (a deleted account) is not a performer and is never replaced with a guess."""
    seen = []
    for c in credits or []:
        n = (c.get("name") or "").strip()
        if n and n not in seen:
            seen.append(n)
    return seen


def build_plays(site, origin, finished, urls=None):
    """`/invite` and `/drama/{pid}`. An invite's token rides the fragment, which no bot is sent, so
    its card says only what every invitation is; a finished drama's card is its title and the names
    its performers chose, from the Worker's /finished answer."""
    origin = origin.rstrip("/")
    q = lambda s: urllib.parse.quote(s, safe="")
    d = os.path.join(site, "invite")
    os.makedirs(d, exist_ok=True)
    forward = '<script>var t=location.hash.slice(1);location.replace("/?view=invite"+(t?"#invite="+t:""))</script>'
    with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
        f.write(page("Ear drama invitation | Ear Drama", "The play, its parts, and the takes so far.",
                     f"{origin}/invite", None, None, '<p><a href="/">Ear Drama</a></p>').replace("</head>", forward + "</head>", 1))
    n = 0
    for p in (finished or {}).get("productions", []):
        pid = p.get("id")
        if not path_safe(pid) or not p.get("title"):
            continue
        names = performers(p.get("credits"))
        desc = ("Performed by " + ", ".join(names)) if names else None
        write(site, "drama", pid, page(f"{p['title']} | Ear Drama", desc, f"{origin}/drama/{q(pid)}", None,
                                       f"/?drama={q(pid)}",
                                       f'<p><a href="/?drama={q(pid)}">{html.escape(p["title"])} on Ear Drama</a></p>'))
        if urls is not None:
            urls.append(f"{origin}/drama/{q(pid)}")
        n += 1
    return n


SITEMAP_LIMIT = 50000  # the sitemap protocol's ceiling for one file


def write_discovery(site, origin, urls):
    """robots.txt, and sitemap.xml as the index of as many files as the URLs need."""
    origin = origin.rstrip("/")
    head = '<?xml version="1.0" encoding="UTF-8"?>\n'
    ns = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'
    names = []
    for n, start in enumerate(range(0, len(urls), SITEMAP_LIMIT), 1):
        body = "".join(f"<url><loc>{html.escape(u)}</loc></url>\n" for u in urls[start:start + SITEMAP_LIMIT])
        names.append(f"sitemap-{n}.xml")
        with open(os.path.join(site, names[-1]), "w", encoding="utf-8") as f:
            f.write(f"{head}<urlset {ns}>\n{body}</urlset>\n")
    index = "".join(f"<sitemap><loc>{origin}/{name}</loc></sitemap>\n" for name in names)
    with open(os.path.join(site, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write(f"{head}<sitemapindex {ns}>\n{index}</sitemapindex>\n")
    with open(os.path.join(site, "robots.txt"), "w", encoding="utf-8") as f:
        f.write(f"User-agent: *\nAllow: /\n\nSitemap: {origin}/sitemap.xml\n")


def site_pages(site, origin):
    """The home page and every hand-written page a search should find."""
    origin = origin.rstrip("/")
    return [f"{origin}/"] + [f"{origin}/{d}/" for d in SITE_PAGES
                             if os.path.isfile(os.path.join(site, d, "index.html"))]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("web")
    ap.add_argument("site")
    ap.add_argument("--origin", default=None)
    ap.add_argument("--finished", default=None, help="the Worker's /finished answer, saved as JSON")
    a = ap.parse_args()
    origin = a.origin
    if not origin:
        cname = os.path.join(os.path.dirname(__file__), "..", "..", "CNAME")
        origin = "https://" + open(cname).read().strip()
    urls = site_pages(a.site, origin)
    c = build(a.web, a.site, origin, urls)
    finished = None
    if a.finished and os.path.exists(a.finished):
        try:
            with open(a.finished, encoding="utf-8") as f:
                finished = json.load(f)
        except ValueError:
            print("::warning::the finished listing is not JSON; no drama pages", file=sys.stderr)
    dramas = build_plays(a.site, origin, finished, urls)
    write_discovery(a.site, origin, urls)
    files = nbytes = 0
    for kind in ("series", "episode", "drama", "invite"):
        for root, _, fs in os.walk(os.path.join(a.site, kind)):
            for f in fs:
                files += 1
                nbytes += os.path.getsize(os.path.join(root, f))
    print(f"share pages: {c['series']} series, {c['episodes']} episodes, {c['forwards']} forwards, "
          f"{c['tombstones']} tombstones, {dramas} finished dramas, {c['skipped']} left to 404.html; {files} files, {nbytes} bytes")
    if c["series"] == 0 or c["episodes"] == 0:
        print("::error::no share pages written", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
