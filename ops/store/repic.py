"""repic.py SHOTS OUT: puts the new MAKE pane into the store pictures already on the App Store, at the same place."""
import os, sys
from PIL import Image, ImageDraw
PR = "/home/user/w/pr95"
sys.path.insert(0, PR + "/tools")
import store_art as sa
shots, out = sys.argv[1:]


def geometry(slot, name):
    device, W, H, kind, shotset = sa.SLOTS[slot]
    caption = next(c for n, c, _ in shotset if n == name)
    c = Image.new("RGB", (W, H), sa.INK_BG)
    if kind == "phone":
        y = sa.caption_block(c, caption, round(H * .045), round(W * .105), W * .9)
    else:
        y = sa.caption_block(c, caption.replace("\n", " "), round(H * .05), round(H * .075), W * .9)
    lab = round(W * (.03 if kind == "phone" else .022))
    top = round(y + H * .035) + round(lab * 1.6)
    margin, gutter = round(W * .035), round(W * .03)
    return margin, gutter, (W - 2 * margin - gutter) // 2, top, H - top - margin - round(lab * 1.6)


def touch(slot, raw):
    name = "01-hear-and-make"
    old = Image.open(f"{PR}/docs/store/app-store/{slot}/{name}.png").convert("RGB")
    W, H = old.size
    device, kind = sa.SLOTS[slot][0], sa.SLOTS[slot][3]
    margin, gutter, pw, top, ph = geometry(slot, name)
    img = Image.open(raw).convert("RGB")
    if device != "iphone" and img.height > img.width:  # the simulator hands over the panel as it is built
        img = img.rotate(90 if device == "ipad" else -90, expand=True)
    if device == "ipad":
        img = img.crop((round(img.width * sa.IPAD_SIDEBAR), sa.STATUS["ipad"]["band"], img.width, img.height))
    if device == "duo":
        img = img.crop((0, 0, round(img.width * (1 - sa.DUO_STRIP)), img.height))
    shot = sa.fit(img, pw, ph)
    x = margin + pw + gutter + (pw - shot.width) // 2
    y = top + round(max(0, ph - shot.height) * .92)
    if device == "iphone":  # the clock and the battery, as they stand in the live picture
        band = round(sa.STATUS["iphone"]["band"] * shot.height / img.height)
        shot.paste(old.crop((x, y, x + shot.width, y + band)), (0, 0))
    r = round(shot.width * (.045 if kind != "phone" else .09))
    rr = sa.rounded(shot, r)
    ImageDraw.Draw(old).rectangle([x, y, x + shot.width - 1, y + shot.height - 1], fill=sa.INK_BG)
    old.paste(rr, (x, y), rr)
    save(old, slot, name, (x, y, shot.size, img.size))


def mac(name, raw):
    old = Image.open(f"{PR}/docs/store/app-store/mac/{name}.png").convert("RGB")
    W, H = old.size
    margin, gutter = round(W * .04), round(W * .025)
    pw = (W - 2 * margin - gutter) // 2
    x = margin + pw + gutter
    def edges(cx):
        col = [y for y in range(round(H * .2), H) if sum(abs(a - b) for a, b in zip(old.getpixel((cx, y)), sa.INK_BG)) > 12]
        # the pane, below its label
        runs, start = [], col[0]
        for a, b in zip(col, col[1:] + [None]):
            if b is None or b - a > 40:
                runs.append((start, a)); start = b
        return max(runs, key=lambda r: r[1] - r[0])
    y0, y1 = edges(margin + pw // 5)
    old_make = edges(x + pw // 5)
    shot = sa.fit(Image.open(raw).convert("RGB"), pw, y1 - y0 + 1)
    ImageDraw.Draw(old).rectangle([x - 2, y0 - 2, x + pw + 2, old_make[1] + 3], fill=sa.INK_BG)
    rr = sa.rounded(shot, round(shot.width * .015))
    old.paste(rr, (x + (pw - shot.width) // 2, y0), rr)
    save(old, "mac", name, (x, y0, y1, old_make, shot.size))


def save(img, slot, name, note):
    d = os.path.join(out, slot); os.makedirs(d, exist_ok=True)
    p = os.path.join(d, name + ".png"); img.save(p); sa.verify(p, *img.size); print(slot, name, note)


for slot, f in (("iphone", "iphone"), ("iphone-large", "iphone"), ("iphone-duo", "duo"), ("ipad", "ipad")):
    raw = f"{shots}/store2/{f}-2.png"
    if os.path.exists(raw): touch(slot, raw)
    else: print("no", raw)
for name, f in (("01-hear-and-make", "store-record-dark"), ("04-play-and-record", "store-studio-dark")):
    raw = f"{shots}/mac/take/{f}.png"
    if os.path.exists(raw): mac(name, raw)
    else: print("no", raw)
