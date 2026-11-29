/**
 * Radio mode's chrome and screen (RADIOS-DESIGN §4.2, WEB-DESIGN §5.11, Decision 094). Loaded with the radios, never
 * with the shell. Nothing here draws the radio or touches audio.
 *   RadioMode.chrome({ idleMs, held(), show(), hide(), timers? }) -> { start(), stop(), wake(), check(), hidden, on }
 *     Shown on start; hidden after idleMs without a wake, unless held() (focus or a menu inside it, a screen reader,
 *     loading, error, offline, a guest), when it waits another idleMs and asks again.
 *   RadioMode.bind(root, ctl) -> unbind(): a pointer move, a tap or a key wakes the chrome; an input the radio's own
 *     controls consumed (a knob's press, drag, wheel or key: they preventDefault or stop it) does not.
 *   RadioMode.holds(facts) -> bool: whether the chrome must stay (rule 3), from { door, guest, phase, online,
 *     focusInChrome, menuOpen, sheetOpen }; `forGood` asks only for what holds it for the whole session.
 *   RadioMode.wakeLock(navigator) -> { sync(want), held }: holds a screen wake lock while want is true.
 */
const RadioMode = (() => {
  'use strict';

  function chrome(o) {
    const T = o.timers || { set: (f, ms) => setTimeout(f, ms), clear: (id) => clearTimeout(id) };
    let timer = null, on = false, hidden = false;
    const clear = () => { if (timer !== null) T.clear(timer); timer = null; };
    function arm() {
      clear();
      if (!on) return;
      timer = T.set(() => {
        timer = null;
        if (!on) return;
        if (o.held()) { arm(); return; }
        hidden = true;
        o.hide();
      }, o.idleMs);
    }
    function reveal() { if (hidden) { hidden = false; o.show(); } }
    return {
      start() { on = true; hidden = false; o.show(); arm(); },
      stop() { on = false; clear(); reveal(); },
      wake() { if (!on) return; reveal(); arm(); },
      check() { if (on && hidden && o.held()) { reveal(); arm(); } },
      get hidden() { return hidden; },
      get on() { return on; },
    };
  }

  function bind(root, ctl) {
    let consumed = false, at = null;
    const down = (e) => { consumed = e.defaultPrevented; if (!consumed) ctl.wake(); };
    // A browser sends a move without moving after a layout change under a resting pointer: only a real move wakes.
    const move = (e) => {
      const p = `${e.screenX},${e.screenY}`;
      const still = p === at;
      at = p;
      if (!still && !consumed && !e.defaultPrevented) ctl.wake();
    };
    const up = () => { consumed = false; };
    const other = (e) => { if (!e.defaultPrevented) ctl.wake(); };
    const focus = () => ctl.check();
    const on = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up],
      ['keydown', other], ['wheel', other], ['focusin', focus], ['toggle', focus]];
    for (const [k, f] of on) root.addEventListener(k, f, k === 'toggle');
    return () => { for (const [k, f] of on) root.removeEventListener(k, f, k === 'toggle'); };
  }

  function holds(f, forGood) {
    if (f.door || f.guest) return true;
    if (forGood) return false;
    return f.phase === 'loading' || f.phase === 'buffering' || f.phase === 'error' || f.online === false
      || !!f.focusInChrome || !!f.menuOpen || !!f.sheetOpen;
  }

  function wakeLock(nav) {
    let sentinel = null, pending = false, want = false;
    async function sync(w) {
      want = !!w;
      if (want && !sentinel && !pending && nav && nav.wakeLock) {
        pending = true;
        let s = null;
        try { s = await nav.wakeLock.request('screen'); } catch { /* refused: a hidden page, a battery saver */ }
        pending = false;
        if (!s) return;
        if (!want) { s.release().catch(() => {}); return; }
        sentinel = s;
        if (s.addEventListener) s.addEventListener('release', () => { if (sentinel === s) sentinel = null; });
      } else if (!want && sentinel) {
        const s = sentinel;
        sentinel = null;
        try { await s.release(); } catch { /* already let go */ }
      }
    }
    return { sync, get held() { return !!sentinel; } };
  }

  return { chrome, bind, holds, wakeLock };
})();
if (typeof module !== 'undefined') module.exports = RadioMode;
