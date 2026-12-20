#!/usr/bin/env python3
"""The packaged smart-TV art, rendered from branding/icon-master.svg (WL GL-20): webOS icon, large icon and splash,
and the Tizen icon. Headless Chrome (its own temporary profile, which exits when the shot is taken) and Pillow.

    python3 tools/render-tv-icons.py
"""
import importlib.util
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("web_icons", ROOT / "tools/render-web-icons.py")
web = importlib.util.module_from_spec(spec)
spec.loader.exec_module(web)

GROUND = (0x0F, 0x0F, 0x11)  # color.brand.background.dark


def main():
    with tempfile.TemporaryDirectory() as tmp:
        big = Path(tmp) / "big.png"
        web.shoot(web.MASTER, big, 512)
        mark = Image.open(big).convert("RGB")
        for path, size in (("tv/webos/icon.png", 80), ("tv/webos/largeIcon.png", 130)):
            mark.resize((size, size), Image.LANCZOS).save(ROOT / path)
        tizen = Image.new("RGB", (512, 423), GROUND)
        tizen.paste(mark.resize((423, 423), Image.LANCZOS), (44, 0))
        tizen.save(ROOT / "tv/tizen/icon.png")
        splash = Image.new("RGB", (1920, 1080), GROUND)
        splash.paste(mark.resize((384, 384), Image.LANCZOS), (768, 348))
        splash.save(ROOT / "tv/webos/splash.png")
    print("wrote tv/webos/{icon,largeIcon,splash}.png, tv/tizen/icon.png")


if __name__ == "__main__":
    main()
