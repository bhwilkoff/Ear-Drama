#!/usr/bin/env python3
"""Build the sound pack (B32 §5.2; docs/audit/2026-12/H12-NOTES.md) from catalog/editorial/sound_sources.json.

    python3 tools/build_sound_pack.py [--out build/sound-pack] [--cache build/sound-pack-cache] [--only ID,ID]

For each hand-picked row: read its license where the source states it (the OpenGameArt page's license field, the
Wikimedia Commons file's license metadata, the archive.org item's `licenseurl`), refuse the row unless that still says
the row's license; fetch the file (one request at a time, a 1 s pause, a plain User-Agent); cut it with ffmpeg to
mono 48 kHz, trim silence, fade, cut a seamless loop for a bed; set its loudness to the lane's target (effects -19
LUFS, music -20, js/plays-core.js SOUND_DEFAULTS) under a -3 dBFS limit (AAC adds about a decibel back); encode AAC-LC 64 kbps `.m4a`; and
write `sounds.json` (read by js/sound-core.js readManifest, SoundBoard.readManifest, SoundCore.readManifest) and
LICENSES.md beside the files. Every network answer is cached under --cache, so a re-run reads nothing twice.

A row is refused, never shipped, when its license is not CC0-1.0 / PDM-1.0 / US-pre-1926, it has no evidence URL,
any of its URLs is on a refused host, its credit names a refused source, or its source no longer states the license.
A source that cannot be read (403, 429, 5xx, timeout) is a could-not-read: the row is left out, named, and the run
exits 1, because absence is not evidence. Stdlib only, plus ffmpeg/ffprobe on PATH.
"""
import argparse
import datetime
import hashlib
import html
import json
import math
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from array import array

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCES = os.path.join(ROOT, "catalog", "editorial", "sound_sources.json")
USER_AGENT = "EarDramaSoundPack/1.0 (+https://eardrama.org)"
PAUSE_S = 1.0

LICENSES = {"CC0-1.0": "https://creativecommons.org/publicdomain/zero/1.0/",
            "PDM-1.0": "https://creativecommons.org/publicdomain/mark/1.0/",
            "US-pre-1926": None}
REFUSED_HOSTS = ["freesound.org", "sonniss.com", "bbcrewind.co.uk", "sound-effects.bbcrewind.co.uk"]
REFUSED_CREDITS = ["freesound", "soundsnap", "sonniss", "bbc", "pixabay", "mixkit", "zapsplat", "bigsoundbank",
                   "sound-effect-libraries-red-gold-sunset-editorial", "sse_library"]
SOURCE_NAMES = {"opengameart": "OpenGameArt", "commons": "Wikimedia Commons", "archive": "Internet Archive"}

RATE = 48000
BITRATE = "64k"
TARGET_LUFS = {"effect": -19.0, "ambience": -19.0, "music": -20.0}
PEAK_CEILING_DB = -3.0
MAX_LIMIT_DB = 10.0
DECODED_PEAK_DB = -1.0
MIN_S, MAX_S = 0.1, 20.0
LOOP_XFADE_S = 0.5
PACK_BUDGET_BYTES = 15 * 1024 * 1024


class CouldNotRead(Exception):
    pass


def host(u):
    try:
        return (urllib.parse.urlparse(u).hostname or "").lower()
    except ValueError:
        return ""


def http_url(u):
    return isinstance(u, str) and re.match(r"^https?://", u, re.I) is not None and bool(host(u))


def refused_host(u):
    h = host(u)
    return any(h == r or h.endswith("." + r) for r in REFUSED_HOSTS)


def row_refusal(row):
    """Why a source row may not ship, before any fetch; None when it may be checked."""
    if not isinstance(row, dict):
        return "not a row"
    if row.get("license") not in LICENSES:
        return f"license {row.get('license') or 'none'}"
    if not http_url(row.get("evidence")):
        return "no evidence"
    if not http_url(row.get("page")):
        return "no source page"
    if row.get("source") not in SOURCE_NAMES:
        return f"source {row.get('source') or 'none'}"
    for u in (row.get("page"), row.get("evidence"), row.get("url")):
        if u and refused_host(u):
            return f"refused host {host(u)}"
    if row.get("kind") not in ("effect", "ambience", "music"):
        return "no kind"
    return None


# ---- polite fetching, cached ----

_last = [0.0]


def fetch(url, cache, headers=None, binary=True):
    key = hashlib.sha256((url + json.dumps(headers or {}, sort_keys=True)).encode()).hexdigest()[:32]
    path = os.path.join(cache, key)
    # A license page is read again after a day, so a cue's `checked` date is the day its license was last seen.
    if os.path.exists(path) and (binary or time.time() - os.path.getmtime(path) < 86400):
        with open(path, "rb") as f:
            data = f.read()
        return data if binary else data.decode("utf-8", "replace")
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, **(headers or {})})
    data = None
    for attempt in range(3):
        wait = PAUSE_S - (time.time() - _last[0])
        if wait > 0:
            time.sleep(wait)
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            _last[0] = time.time()
            break
        except urllib.error.HTTPError as e:
            _last[0] = time.time()
            if e.code in (404, 410) or attempt == 2:
                raise CouldNotRead(f"{e.code} {url}") from None
            time.sleep(5 * (attempt + 1))
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            _last[0] = time.time()
            if attempt == 2:
                raise CouldNotRead(f"{e} {url}") from None
            time.sleep(5 * (attempt + 1))
    os.makedirs(cache, exist_ok=True)
    with open(path + ".part", "wb") as f:
        f.write(data)
    os.replace(path + ".part", path)
    return data if binary else data.decode("utf-8", "replace")


# ---- where each source states its license ----

def check_opengameart(row, cache):
    page = fetch(row["page"], cache, binary=False)
    block = re.search(r"field-name-field-art-licenses(.*?)</div></div></div>", page, re.S)
    names = [n.strip() for n in re.findall(r"license-name'>([^<]+)<", block.group(1) if block else "")]
    if "CC0" not in names:
        return None, f"page states {names or 'no license'}"
    if urllib.parse.unquote(row["url"].rsplit("/", 1)[-1]) not in urllib.parse.unquote(page):
        return None, "the file is not on the page"
    maker = re.search(r'field-name-author-submitter.*?href="/users/[^"]*"[^>]*>([^<]+)<', page, re.S)
    return {"maker": html.unescape(maker.group(1)).strip() if maker else None, "file": row["url"]}, None


def check_commons(row, cache):
    q = urllib.parse.urlencode({"action": "query", "titles": "File:" + row["commons_file"], "prop": "imageinfo|categories",
                                "iiprop": "url|extmetadata", "cllimit": "50", "format": "json", "formatversion": "2",
                                "iiextmetadatafilter": "License|LicenseShortName|Artist|Credit"})
    d = json.loads(fetch("https://commons.wikimedia.org/w/api.php?" + q, cache, binary=False))
    pages = d.get("query", {}).get("pages", [])
    if not pages or pages[0].get("missing"):
        return None, "no such file on Commons"
    p = pages[0]
    ii = (p.get("imageinfo") or [{}])[0]
    em = ii.get("extmetadata", {})
    lic = em.get("License", {}).get("value", "")
    want = {"CC0-1.0": "cc0", "PDM-1.0": "pd"}.get(row["license"])
    if lic != want:
        return None, f"Commons states {lic or 'no license'}"

    def strip(s):
        return " ".join(html.unescape(re.sub("<[^>]+>", " ", s or "")).split())
    credit, artist = strip(em.get("Credit", {}).get("value")), strip(em.get("Artist", {}).get("value"))
    cats = " ".join(c["title"] for c in p.get("categories", []))
    said = f"{credit} {artist} {cats} {row['commons_file']}".lower()
    bad = next((r for r in REFUSED_CREDITS if r in said), None)
    if bad:
        return None, f"credit names {bad}"
    if row["commons_file"].startswith("LL-"):
        return None, "a spoken word recording"
    maker = artist or None
    if "pdsounds" in said:
        maker = f"{artist} (PDSounds)" if artist else "PDSounds"
    return {"maker": maker, "file": ii.get("url"), "license_url": None if want == "pd" else LICENSES["CC0-1.0"]}, None


def check_archive(row, cache):
    d = json.loads(fetch(f"https://archive.org/metadata/{row['item']}", cache, binary=False))
    m = d.get("metadata") or {}
    if not m:
        return None, "no such item"
    lic = (m.get("licenseurl") or "").replace("https://", "http://").rstrip("/") + "/"
    want = {"CC0-1.0": "http://creativecommons.org/publicdomain/zero/1.0/",
            "PDM-1.0": "http://creativecommons.org/publicdomain/mark/1.0/"}.get(row["license"])
    if lic != want:
        return None, f"item states {m.get('licenseurl') or 'no license'}"
    if any(c in str(m.get("description", "")).lower() for c in REFUSED_CREDITS):
        return None, "the item names a refused source"
    if not any(f["name"] == row["name"] and not f.get("private") for f in d.get("files", [])):
        return None, "the file is not in the item"
    url = f"https://archive.org/download/{row['item']}/{urllib.parse.quote(row['name'])}"
    creator = m.get("creator")
    return {"maker": creator if isinstance(creator, str) else None, "file": url}, None


CHECKS = {"opengameart": check_opengameart, "commons": check_commons, "archive": check_archive}


# ---- names composed from the source's own data ----

def title_of(row):
    if row.get("title"):
        return row["title"]
    name = row.get("member") or row.get("commons_file") or row.get("name") or urllib.parse.unquote(str(row.get("url", "")).rsplit("/", 1)[-1])
    stem = re.sub(r"\.[A-Za-z0-9]+$", "", name)
    stem = re.sub(r"^(sfx100v2|bfh1)_", "", stem)
    if row.get("source") == "opengameart":
        stem = re.sub(r"_0$", "", stem)
    stem = re.sub(r"(?<=[a-z])(?=\d)", " ", re.sub(r"[_-]+", " ", stem))
    words = [str(int(w)) if re.fullmatch(r"0\d", w) else w for w in stem.split()]
    t = " ".join(words)
    return (row.get("title_prefix") or "") + t[:1].upper() + t[1:]


def slug(s):
    s = s.lower().replace("&", " and ")
    s = re.sub(r"[^a-z0-9]+", "-", s.encode("ascii", "ignore").decode())
    return s.strip("-")


def cue_id_of(row):
    return row.get("id") or f"{row.get('category')}-{slug(title_of(row))}"


# ---- audio ----

def need(tool):
    if not shutil.which(tool):
        sys.exit(f"build_sound_pack: {tool} is not on PATH; install ffmpeg (it includes ffprobe)")


def run(cmd, data=None):
    p = subprocess.run(cmd, input=data, capture_output=True)
    if p.returncode:
        raise RuntimeError(f"{cmd[0]} failed: {p.stderr.decode('utf-8', 'replace')[-400:]}")
    return p


def decode(path, start=0.0, length=None, trim_silence=False):
    cmd = ["ffmpeg", "-nostdin", "-v", "error"]
    if start:
        cmd += ["-ss", f"{start:.3f}"]
    if length:
        cmd += ["-t", f"{length:.3f}"]
    cmd += ["-i", path, "-ac", "1", "-ar", str(RATE)]
    if trim_silence:
        edge = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.02"
        cmd += ["-af", f"{edge},areverse,{edge},areverse"]
    cmd += ["-f", "f32le", "-"]
    a = array("f")
    a.frombytes(run(cmd).stdout)
    if sys.byteorder != "little":
        a.byteswap()
    return a


def loudness(samples):
    """Integrated loudness (BS.1770, ffmpeg's ebur128) of mono float samples at RATE. BS.1770 gates in 400 ms blocks,
    so a shorter sound (a footstep, a tick) is measured repeated to 3 s: the same loudness, with blocks to gate."""
    if 0 < len(samples) < 3 * RATE:
        samples = samples * (3 * RATE // len(samples) + 1)
    p = run(["ffmpeg", "-nostdin", "-v", "info", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
             "-af", "ebur128", "-f", "null", "-"], data=samples.tobytes())
    found = re.findall(r"I:\s+(-?[\d.]+|-inf) LUFS", p.stderr.decode("utf-8", "replace"))
    v = found[-1] if found else "-inf"
    return None if v == "-inf" else float(v)


def peak_of(samples):
    return max((abs(x) for x in samples), default=0.0)


def fade(samples, fin_s, fout_s):
    n = len(samples)
    fi, fo = min(int(fin_s * RATE), n // 2), min(int(fout_s * RATE), n // 2)
    for i in range(fi):
        samples[i] *= i / fi
    for i in range(fo):
        samples[n - 1 - i] *= i / fo
    return samples


def loop_cut(samples, xfade_s=LOOP_XFADE_S):
    """A bed that loops without a seam: the samples past the loop's end are crossfaded into its head."""
    x = int(xfade_s * RATE)
    n = len(samples) - x
    out = samples[:n]
    for i in range(x):
        w = i / x
        out[i] = samples[i] * w + samples[n + i] * (1 - w)
    return out


def encode(samples, gain_db, limit, out_path):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    chain = f"volume={gain_db:.3f}dB"
    if limit:
        chain += f",alimiter=limit={10 ** (PEAK_CEILING_DB / 20):.4f}:attack=5:release=50:level=disabled"
    run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
         "-af", chain, "-c:a", "aac", "-b:a", BITRATE, "-ar", str(RATE), "-ac", "1",
         "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", "-movflags", "+faststart", out_path],
        data=samples.tobytes())


def probe_seconds(path):
    p = run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", path])
    try:
        return float(p.stdout.decode().strip())
    except ValueError:
        return 0.0


def local_source(row, info, cache):
    """The source file on disk: fetched once; a zip member read from the cached zip; music read as a prefix only."""
    url = info["file"]
    headers = None
    if row.get("source") == "archive" and row.get("kind") == "music":
        headers = {"Range": f"bytes=0-{int(((row.get('end') or MAX_S) + 5) * 40000)}"}
    data = fetch(url, cache, headers=headers)
    if row.get("member"):
        zpath = os.path.join(cache, hashlib.sha256(url.encode()).hexdigest()[:32] + ".zip")
        if not os.path.exists(zpath):
            with open(zpath, "wb") as f:
                f.write(data)
        with zipfile.ZipFile(zpath) as z:
            names = {os.path.basename(n): n for n in sorted(z.namelist())}
            if row["member"] not in names:
                raise CouldNotRead(f"{row['member']} not in {url}")
            data = z.read(names[row["member"]])
        ext = os.path.splitext(row["member"])[1]
    else:
        ext = os.path.splitext(urllib.parse.urlparse(url).path)[1] or ".bin"
    path = os.path.join(cache, "src-" + hashlib.sha256(data).hexdigest()[:24] + ext)
    if not os.path.exists(path):
        with open(path, "wb") as f:
            f.write(data)
    return path


def make_cue(row, src, out_dir, cue_id):
    kind, loop = row["kind"], bool(row.get("loop"))
    start = float(row.get("start") or 0)
    end = row.get("end")
    length = min((float(end) - start) if end is not None else MAX_S, MAX_S)
    whole = probe_seconds(src)
    cut_tail = whole - start > length + 0.05
    extra = LOOP_XFADE_S if loop else 0.0
    samples = decode(src, start, length + extra, trim_silence=(kind == "effect" and not cut_tail))
    if loop:
        if len(samples) <= int(LOOP_XFADE_S * RATE) * 4:
            return None, "too short to loop"
        samples = loop_cut(samples)
    elif kind == "music":
        samples = fade(samples, 0.02, 2.0 if cut_tail else 0.05)
    else:
        samples = fade(samples, 0.005, 0.5 if cut_tail else 0.02)
    secs = len(samples) / RATE
    if secs < MIN_S:
        return None, f"{secs:.2f} s, under {MIN_S} s"
    lufs = loudness(samples)
    if lufs is None or lufs < -60:
        return None, "silent"
    pk = peak_of(samples)
    gain = max(min(TARGET_LUFS[kind] - lufs, 24.0), -24.0)
    room = PEAK_CEILING_DB - 20 * math.log10(pk) if pk > 0 else gain
    # A peaky sound (a crackle, a knock) reaches the target through a limiter, never more than 10 dB of it, so its
    # character holds; past that it stays quieter than the target and its lufs says so.
    gain = min(gain, room + MAX_LIMIT_DB)
    rel = f"{row['category']}/{cue_id}.m4a"
    out = os.path.join(out_dir, rel)
    encode(samples, gain, gain > room, out)
    back = decode(out)
    for _ in range(3):
        # AAC at 64 kbps can push a noisy sound's peaks back over full scale; a 16-bit decoder (Android) would clip them.
        over = 20 * math.log10(max(peak_of(back), 1e-9)) - DECODED_PEAK_DB
        if over <= 0:
            break
        gain -= over + 0.2
        encode(samples, gain, gain > room, out)
        back = decode(out)
    with open(out, "rb") as f:
        body = f.read()
    return {"file": rel, "bytes": len(body), "sha256": hashlib.sha256(body).hexdigest(),
            "ms": int(round(len(back) * 1000 / RATE)), "lufs": round(loudness(back) or -70.0, 1),
            "peak": round(peak_of(back), 3)}, None


def tags_of(row, title):
    stop = {"a", "an", "and", "the", "of", "on", "in", "into", "with", "by", "at", "to", "or", "op", "no", "loop"}
    words = [w for w in re.findall(r"[a-z]+", title.lower()) if w not in stop and len(w) > 2]
    out = []
    for t in list(row.get("tags") or []) + words:
        if t.lower() not in out:
            out.append(t.lower())
    return out


def write_licenses(path, manifest):
    lines = ["# Ear Drama sound pack: licenses", "",
             f"Pack `{manifest['pack']}`, built {manifest['built']}. Every sound below is CC0 or public domain;",
             "the evidence link is the page that states it, read on the date given. A sound is removed on request",
             "by a new pack version (contact: https://eardrama.org).", "",
             "| Cue | Title | License | Source | Maker | Evidence | Checked |", "|---|---|---|---|---|---|---|"]

    def cell(s):
        return (s or "").replace("|", "/")
    for c in manifest["cues"]:
        lines.append(f"| `{c['id']}` | {cell(c['title'])} | {c['license']['id']} | [{c['source']['name']}]({c['source']['page']}) "
                     f"| {cell(c['source']['maker'])} | {c['license']['evidence']} | {c['license']['checked']} |")
    with open(path, "w") as f:
        f.write("\n".join(lines) + "\n")


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--sources", default=SOURCES)
    ap.add_argument("--out", default=os.path.join(ROOT, "build", "sound-pack"))
    ap.add_argument("--cache", default=os.path.join(ROOT, "build", "sound-pack-cache"))
    ap.add_argument("--only", default="")
    a = ap.parse_args(argv)
    need("ffmpeg")
    need("ffprobe")
    with open(a.sources) as f:
        spec = json.load(f)
    cats = {c["id"]: c["title"] for c in spec["categories"]}
    today = datetime.date.today().isoformat()
    only = set(filter(None, a.only.split(",")))
    if os.path.isdir(a.out) and not only:
        shutil.rmtree(a.out)
    os.makedirs(a.out, exist_ok=True)
    cues, refused, unread, seen = [], [], [], set()
    for row in spec["sources"]:
        why = row_refusal(row)
        cue_id = cue_id_of(row) if not why else (row.get("id") if isinstance(row, dict) else None)
        if only and cue_id not in only:
            continue
        if not why and row.get("category") not in cats:
            why = "no such category"
        if not why and cue_id in seen:
            why = "a second row with this id"
        if why:
            refused.append((cue_id, why))
            continue
        try:
            info, why = CHECKS[row["source"]](row, a.cache)
            if not why and refused_host(info["file"] or ""):
                why = f"refused host {host(info['file'])}"
            if not why:
                made, why = make_cue(row, local_source(row, info, a.cache), a.out, cue_id)
        except CouldNotRead as e:
            unread.append((cue_id, str(e)))
            continue
        if why:
            refused.append((cue_id, why))
            continue
        seen.add(cue_id)
        title = title_of(row)
        cues.append({
            "id": cue_id, "title": title, "category": row["category"], "tags": tags_of(row, title),
            "kind": row["kind"], "ms": made["ms"], "loop": bool(row.get("loop")), "file": made["file"],
            "bytes": made["bytes"], "sha256": made["sha256"], "lufs": made["lufs"], "peak": made["peak"],
            "source": {"name": SOURCE_NAMES[row["source"]], "page": row["page"], "file": info["file"], "maker": info.get("maker") or row.get("maker")},
            "license": {"id": row["license"], "url": info.get("license_url", LICENSES[row["license"]]),
                        "evidence": row["evidence"], "checked": today},
        })
        print(f"  {cue_id}: {made['ms'] / 1000:.1f} s, {made['bytes'] // 1024} KB, {made['lufs']} LUFS")
    sizes = {}
    for c in cues:
        sizes[c["category"]] = sizes.get(c["category"], 0) + c["bytes"]
    manifest = {"format": 1, "pack": spec["pack"], "built": today,
                "categories": [{"id": k, "title": v, "bytes": sizes[k]} for k, v in cats.items() if k in sizes],
                "cues": cues}
    with open(os.path.join(a.out, "sounds.json"), "w") as f:
        json.dump(manifest, f, indent=1, ensure_ascii=False)
        f.write("\n")
    write_licenses(os.path.join(a.out, "LICENSES.md"), manifest)
    total = sum(sizes.values())
    print(f"build_sound_pack: {len(cues)} cues in {len(sizes)} categories, {total / 1048576:.2f} MB; "
          f"{len(refused)} refused, {len(unread)} could not be read")
    for cid, why in refused:
        print(f"  refused {cid}: {why}")
    for cid, why in unread:
        print(f"  could not read {cid}: {why}")
    if total > PACK_BUDGET_BYTES:
        print(f"build_sound_pack: over the {PACK_BUDGET_BYTES // 1048576} MB budget")
        return 1
    return 1 if unread else 0


if __name__ == "__main__":
    sys.exit(main())
