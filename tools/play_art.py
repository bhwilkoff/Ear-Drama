#!/usr/bin/env python3
"""
play_art.py: Ear Drama's Google Play images, from real Pixel 8a captures.

    /usr/bin/python3 tools/play_art.py [--raw docs/store/play/en-US/graphics/raw]
                                        [--out docs/store/play/en-US/graphics]

Reuses tools/store_art.py's composition (On Air dark page, one caption, LISTEN
over MAKE pairs) without changing it, so the Apple outputs are untouched.
Phone frames are 1080x1920 (9:16; Play allows each side 320 to 3840 px and a
long side of at most twice the short side); tablet frames are 2560x1440 (16:9),
from raw/tablet/. The real capture is composited,
never redrawn; the Android status bar (it showed this bench's other apps'
notification icons) is painted out row by row, leaving a clean band.

Feature graphics are 1024x500 and are designed, not UI mockups: the icon
(branding/icon-master.svg geometry, drawn here at 4x) and On Air tokens
(design-tokens.json color.brand), with the store line that gives listening and
making equal weight (docs/store/play/en-US/short_description.txt).
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import store_art as S  # noqa: E402
from PIL import Image, ImageDraw  # noqa: E402

ROOT = S.ROOT
W, H = 1080, 1920
# Looser caption lines: the descenders of line one touched line two in this process only (Apple unchanged).
S.caption_block.__defaults__ = (1.1, "center")
BAND = 120  # Android status bar, device pixels on the 1080x2400 capture

# The App Store touch set (store_art.TOUCH_SET), frame for frame: the same seven compositions, captions and counts
# (owner, 2026-12-22, of the App Store set: "incredibly well designed"). Phone frames are 1080x1920; tablet frames are
# 2560x1440 landscape like the iPad set, captured on the Pixel 8a at a 2560x1600, 320 dpi display size (one set serves
# 7-inch and 10-inch). Every screen exists on Android, so nothing is substituted.
PLAY_SET = [(f"phone-{i}", caption, panes) for i, (_, caption, panes) in enumerate(S.TOUCH_SET, 1)]
TABLET_SET = [(f"tablet-{i}", caption, panes) for i, (_, caption, panes) in enumerate(S.TOUCH_SET, 1)]
TW, TH = 2560, 1440
TABLET_BAND = 72  # the status bar at 320 dpi, device pixels on the 2560x1600 capture
TABLET_RAIL = 160  # the navigation rail: a pair shows the content column, as the iPad pairs drop the sidebar
TABLET_HAS_RAIL = {"home", "record", "series", "stations"}
# Now Playing in a pair keeps the player and drops the empty Up next pane of a new listener's device (as the iPad).
TABLET_KEEP_LEFT = {"playing": 0.49}
# Android TV frames: whole 1920x1080 Google TV captures, never cropped. Now Playing is left out: on the TV it
# scrolls its artwork half away beside an empty Up next pane.
TV_PLAY_SET = [
    ("tv-1", "Old-Time Radio, On the Air Tonight", "tv-home"),
    ("tv-2", "68,000 Episodes to Hear", "tv-series"),
    ("tv-3", "Find a Show by Genre and Decade", "tv-search"),
]


def clean_status(img, band=BAND, full=2400):
    """Crop the status bar away: it carries this bench's other apps' icons. The committed raws are stored already cropped
    (no notification icons in the public repo), so only a full-height capture is cropped, never twice."""
    img = img.convert("RGB")
    return img.crop((0, band, img.width, img.height)) if img.height == full else img


def verify(path, w, h):
    """store_art.verify, with getdata() so it also runs on older Pillow; plus Play's byte caps."""
    im = Image.open(path)
    if im.size != (w, h) or im.mode != "RGB":
        sys.exit(f"FAIL {path}: {im.size} {im.mode}")
    px = list(im.resize((48, 48)).getdata())
    if max(px.count(p) for p in set(px)) / len(px) > 0.97:
        sys.exit(f"FAIL {path}: one flat color")
    if os.path.getsize(path) > 8 * 1024 * 1024:
        sys.exit(f"FAIL {path}: over 8 MB")


def load(raw, name):
    p = os.path.join(raw, f"{name}.png")
    return clean_status(Image.open(p)) if os.path.exists(p) else None


def phones(raw, out):
    done = []
    for name, caption, panes in PLAY_SET:
        imgs = [(lab, load(raw, scr)) for lab, scr in panes]
        if any(im is None for _, im in imgs):
            print("SKIP", name, "missing raw frame")
            continue
        img = S.compose_touch(W, H, "phone", caption, imgs, "android")
        path = os.path.join(out, f"{name}.png")
        img.save(path, "PNG")
        verify(path, W, H)
        print("OK  ", path, os.path.getsize(path))
        done.append(path)
    return done


def load_tablet(raw, screen, paired):
    p = os.path.join(raw, "tablet", f"{screen}.png")
    if not os.path.exists(p):
        return None
    img = Image.open(p).convert("RGB")
    if screen in TABLET_KEEP_LEFT:
        img = img.crop((0, 0, round(img.width * TABLET_KEEP_LEFT[screen]), img.height))
    x0 = TABLET_RAIL if paired and screen in TABLET_HAS_RAIL else 0
    img = clean_status(img, TABLET_BAND, 1600)
    return img.crop((x0, 0, img.width, img.height))


def tablets(raw, out):
    for name, caption, panes in TABLET_SET:
        imgs = [(lab, load_tablet(raw, scr, len(panes) > 1)) for lab, scr in panes]
        if any(im is None for _, im in imgs):
            print("SKIP", name, "missing raw frame")
            continue
        img = S.compose_touch(TW, TH, "ipad", caption, imgs, "android")
        path = os.path.join(out, f"{name}.png")
        img.save(path, "PNG")
        verify(path, TW, TH)
        print("OK  ", path, os.path.getsize(path))


def tvs(raw, out):
    for name, caption, screen in TV_PLAY_SET:
        p = os.path.join(raw, f"{screen}.png")
        if not os.path.exists(p):
            print("SKIP", name, "missing raw frame")
            continue
        img = S.compose_wide(1920, 1080, caption, [(None, Image.open(p).convert("RGB"))], "wide")
        path = os.path.join(out, f"{name}.png")
        img.save(path, "PNG")
        verify(path, 1920, 1080)
        print("OK  ", path, os.path.getsize(path))


# ── feature graphics ─────────────────────────────────────────────────────────

def mic_icon(size, bg, fg, grille):
    """branding/icon-master.svg, geometry copied at 1024 units, drawn at 4x."""
    k = 4
    s = size * k
    u = s / 1024
    im = Image.new("RGB", (s, s), bg)
    d = ImageDraw.Draw(im)

    def line(pts, w, col):
        d.line([(x * u, y * u) for x, y in pts], fill=col, width=round(w * u))
        for x, y in pts:
            r = w * u / 2
            d.ellipse([x * u - r, y * u - r, x * u + r, y * u + r], fill=col)

    cx, cy, r, w = 512, 448, 292, 60
    d.ellipse([(cx - r - w / 2) * u, (cy - r - w / 2) * u, (cx + r + w / 2) * u, (cy + r + w / 2) * u], fill=fg)
    d.ellipse([(cx - r + w / 2) * u, (cy - r + w / 2) * u, (cx + r - w / 2) * u, (cy + r - w / 2) * u], fill=bg)
    for a, b in [((318, 254), (436, 352)), ((706, 254), (588, 352)), ((318, 642), (436, 544)), ((706, 642), (588, 544))]:
        line([a, b], 20, fg)
    d.rounded_rectangle([422 * u, 322 * u, 602 * u, 574 * u], radius=90 * u, fill=fg)
    d.rounded_rectangle([484 * u, 734 * u, 540 * u, 864 * u], radius=10 * u, fill=fg)
    d.rounded_rectangle([332 * u, 852 * u, 692 * u, 908 * u], radius=28 * u, fill=fg)
    for y in (404, 448, 492):
        line([(462, y), (562, y)], 16, grille)
    return im.resize((size, size), Image.LANCZOS)


def fonts_fit(d, lines, font_fn, size, max_w):
    f = font_fn(size)
    while max(d.textlength(l, font=f) for l in lines) > max_w and size > 12:
        size -= 2
        f = font_fn(size)
    return f


RECORD_RED = (176, 21, 47)  # brand.record.light #B0152F, the icon's own field
RECORD_RED_DARK = (227, 56, 75)  # brand.record.dark #E3384B


def feature_a():
    """On Air dark page: the icon at left, the name and the two-sided line at right."""
    c = Image.new("RGB", (1024, 500), S.INK_BG)
    d = ImageDraw.Draw(c)
    icon = mic_icon(300, RECORD_RED, (255, 255, 255), RECORD_RED)
    mask = Image.new("L", (300, 300), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, 299, 299], radius=66, fill=255)
    c.paste(icon, (78, 100), mask)
    x = 440
    d.text((x, 118), "Ear Drama", font=S.display(120), fill=S.TEXT, anchor="lt")
    d.line([(x, 262), (x + 96, 262)], fill=RECORD_RED_DARK, width=6)
    f = S.body(36, 600)
    d.text((x, 292), "Old radio drama to hear,", font=f, fill=S.TEXT, anchor="lt")
    d.text((x, 340), "and new ones to make.", font=f, fill=S.TEXT, anchor="lt")
    d.text((x, 410), "Free, no ads.", font=S.body(28, 600), fill=S.MUTED, anchor="lt")
    return c


def feature_b():
    """Two halves of equal weight: a LISTEN panel and a MAKE panel, the icon as the seam."""
    c = Image.new("RGB", (1024, 500), S.INK_BG)
    d = ImageDraw.Draw(c)
    d.rectangle([0, 0, 511, 499], fill=S.SURFACE)
    d.line([(512, 0), (512, 499)], fill=S.BORDER, width=2)
    d.text((512, 34), "Ear Drama", font=S.display(72), fill=S.TEXT, anchor="mt")
    lab = S.body(22, 700)
    big = S.display(64)
    for cx, word, l1, l2 in ((240, "LISTEN", "Old radio drama", "to hear"), (784, "MAKE", "New ones", "to record")):
        d.text((cx, 190), " ".join(word), font=lab, fill=S.MUTED, anchor="mm")
        d.text((cx, 250), l1, font=big, fill=S.TEXT, anchor="mm")
        d.text((cx, 318), l2, font=big, fill=S.TEXT, anchor="mm")
    d.text((512, 452), "Free, no ads.", font=S.body(28, 600), fill=S.MUTED, anchor="mm")
    icon = mic_icon(110, RECORD_RED, (255, 255, 255), RECORD_RED)
    mask = Image.new("L", (110, 110), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, 109, 109], radius=25, fill=255)
    c.paste(icon, (457, 235), mask)
    return c


def tv_banner():
    """The Play TV listing asset, 1280x720: feature_b's family drawn natively at 1.25x plus height, never upscaled.
    Not the in-app leanback banner (320x180, drawable-xhdpi/tv_banner.png; tools/make_tv_banner.py)."""
    w, h = 1280, 720
    c = Image.new("RGB", (w, h), S.INK_BG)
    d = ImageDraw.Draw(c)
    mid = w // 2
    d.rectangle([0, 0, mid - 1, h - 1], fill=S.SURFACE)
    d.line([(mid, 0), (mid, h - 1)], fill=S.BORDER, width=2)
    d.text((mid, 70), "Ear Drama", font=S.display(112), fill=S.TEXT, anchor="mt")
    lab = S.body(30, 700)
    big = S.display(72)
    for cx, word, l1, l2 in ((290, "LISTEN", "Old radio drama", "to hear"), (990, "MAKE", "New ones", "to record")):
        d.text((cx, 310), " ".join(word), font=lab, fill=S.MUTED, anchor="mm")
        d.text((cx, 400), l1, font=big, fill=S.TEXT, anchor="mm")
        d.text((cx, 484), l2, font=big, fill=S.TEXT, anchor="mm")
    d.text((mid, 650), "Free, no ads.", font=S.body(34, 600), fill=S.MUTED, anchor="mm")
    icon = mic_icon(150, RECORD_RED, (255, 255, 255), RECORD_RED)
    mask = Image.new("L", (150, 150), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, 149, 149], radius=34, fill=255)
    c.paste(icon, (mid - 75, 345), mask)
    return c


def features(out):
    for name, fn, size in (("feature-graphic-a", feature_a, (1024, 500)), ("feature-graphic-b", feature_b, (1024, 500)),
                           ("tv-banner-1280x720", tv_banner, (1280, 720))):
        img = fn()
        path = os.path.join(out, f"{name}.png")
        img.save(path, "PNG")
        verify(path, *size)
        print("OK  ", path, os.path.getsize(path))


def main():
    ap = argparse.ArgumentParser()
    g = os.path.join(ROOT, "docs/store/play/en-US/graphics")
    ap.add_argument("--raw", default=os.path.join(g, "raw"))
    ap.add_argument("--out", default=g)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    phones(a.raw, a.out)
    tablets(a.raw, a.out)
    tvs(a.raw, a.out)
    features(a.out)


if __name__ == "__main__":
    main()
