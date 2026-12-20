/**
 * Home persisted (H10, docs/audit/2026-12/H10-NOTES.md part b): the last on-air evening and genre stations
 * kept on this device, so a cold start and an offline start draw the hero and the dial at once and the
 * network refreshes behind them. Only the inputs are kept (slots with episode ids), never copy, and only the
 * slots near the clock; the clock still decides what is on now. Continue and Resume are the person's own
 * state in `Store` and were always drawn from disk. localStorage, every access guarded.
 */
const HomeSnapshot = (() => {
  'use strict';

  const KEY = 'ed.home.v1';
  const MAX_AGE_MS = 3 * 24 * 3600 * 1000;
  const BEHIND_MS = 2 * 3600 * 1000;
  const AHEAD_MS = 36 * 3600 * 1000;

  const near = (s, now) => Date.parse(s.utc_end) > now - BEHIND_MS && Date.parse(s.utc_start) < now + AHEAD_MS;

  /** The snapshot of what Home was built from, trimmed to the clock's neighborhood; null when there is nothing to keep. */
  function build({ day, stations }, now) {
    const keepDay = day && Array.isArray(day.slots) && day.slots.length ? day : null;
    const keepStations = (stations || []).map(st => ({ ...st, slots: (st.slots || []).filter(s => near(s, now)) }))
      .filter(st => st.slots.length);
    if (!keepDay && !keepStations.length) return null;
    return { v: 1, at: now, day: keepDay, stations: keepStations };
  }

  function save(snap) {
    if (!snap) return false;
    try { localStorage.setItem(KEY, JSON.stringify(snap)); return true; } catch { return false; }
  }

  /** The kept snapshot, or null: none kept, unreadable, another version, or older than three days. */
  function load(now) {
    let snap = null;
    try { snap = JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
    if (!snap || snap.v !== 1 || !Number.isFinite(snap.at) || now - snap.at > MAX_AGE_MS || now < snap.at - 3600 * 1000) return null;
    return { day: snap.day || null, stations: Array.isArray(snap.stations) ? snap.stations : [] };
  }

  function clear() { try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ } }

  return { KEY, build, save, load, clear };
})();
if (typeof module !== 'undefined') module.exports = HomeSnapshot;
