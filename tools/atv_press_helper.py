#!/usr/bin/env python3
"""A Companion remote held open for a whole run (runs under ~/.pyatv-venv; apple_device.ATV starts it).

Reads one key name per line on stdin ("select", "menu", "up", ...) and answers "ok" or "err <why>" per line. One
connection for every press: the one-shot `atvremote ... select` opens a fresh connection per press, and on the
2026-12-20 release pass 11 of 30 of those presses reached the app with a phase missing or not at all (the app
played every press it got whole, 14 of 14), while this connection delivered 30 of 30.

    atv_press_helper.py <address> <pyatv_id>
"""
import asyncio
import sys

import pyatv
from pyatv.const import Protocol
from pyatv.storage.file_storage import FileStorage


async def main(address, ident):
    loop = asyncio.get_event_loop()
    storage = FileStorage.default_storage(loop)
    await storage.load()
    confs = await pyatv.scan(loop, identifier=ident, hosts=[address], timeout=8, storage=storage)
    if not confs:
        print("err no device", flush=True)
        return 1
    atv = await pyatv.connect(confs[0], loop, protocol=Protocol.Companion, storage=storage)
    print("ready", flush=True)
    reader = asyncio.StreamReader()
    await loop.connect_read_pipe(lambda: asyncio.StreamReaderProtocol(reader), sys.stdin)
    try:
        while True:
            line = (await reader.readline()).decode().strip()
            if not line:
                break
            try:
                await getattr(atv.remote_control, line)()
                print("ok", flush=True)
            except Exception as e:  # noqa: BLE001 - reported to the caller, never raised
                print(f"err {e}", flush=True)
    finally:
        atv.close()
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main(sys.argv[1], sys.argv[2])))
