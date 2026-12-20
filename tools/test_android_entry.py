#!/usr/bin/env python3
"""Android's launcher shortcuts (ANDROID-DESIGN 4.24): the release and debug copies of shortcuts.xml differ only in
the package, the manifest names the file, every shortcut opens a link DeepLink.parse routes, and every label and
feature array it names exists. Run by tools/prepush.sh."""
import re, sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent / "android/app/src"
main = (root / "main/res/xml/shortcuts.xml").read_text()
debug = (root / "debug/res/xml/shortcuts.xml").read_text()
fail = []
if main.replace("app.eardrama", "app.eardrama.debug") != debug:
    fail.append("src/debug shortcuts.xml differs from main beyond the package")
if '@xml/shortcuts' not in (root / "main/AndroidManifest.xml").read_text():
    fail.append("the manifest does not name @xml/shortcuts")
parse = (root / "main/java/com/example/appname/navigation/DeepLink.kt").read_text()
strings = (root / "main/res/values/strings.xml").read_text()
arrays = (root / "main/res/values/arrays.xml").read_text()
links = re.findall(r'android:data="eardrama://([a-z]+)', main)
if sorted(links) != ["radio", "record", "resume"]:
    fail.append(f"shortcut links are {links}")
for link in links:
    if f'"{link}" ->' not in parse:
        fail.append(f"DeepLink.parse has no case for {link}")
for name in re.findall(r"@string/(\w+)", main):
    if f'name="{name}"' not in strings:
        fail.append(f"missing string {name}")
for name in re.findall(r"@array/(\w+)", main):
    if f'name="{name}"' not in arrays:
        fail.append(f"missing array {name}")
for name in re.findall(r"@drawable/(\w+)", main):
    if not (root / f"main/res/drawable/{name}.xml").exists():
        fail.append(f"missing drawable {name}")
print("\n".join(fail) or "ok")
sys.exit(1 if fail else 0)
