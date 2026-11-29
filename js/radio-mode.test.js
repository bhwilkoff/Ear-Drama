/**
 * Radio mode's fade rules (RADIOS-DESIGN §4.2 rules 2, 3 and 5; WEB-DESIGN §5.11), run against the SHIPPED
 * js/radio-mode.js with a fake clock: the chrome fades after 4 s without input, never while focus is inside it or a
 * menu is open (or the other holds), a knob's turn does not wake it while a tap off the set does, and the screen
 * wake lock is let go on pause. Then the negative controls: three mutants of the file, each of which must fail.
 *   node js/radio-mode.test.js
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, 'radio-mode.js'), 'utf8');
const APP = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
const load = (src) => vm.runInContext(`${src}\nRadioMode`, vm.createContext({ EventTarget, Event }), { filename: 'radio-mode.js' });

function fakeClock() {
  let now = 0, id = 0;
  const q = new Map();
  return {
    set: (f, ms) => { q.set(++id, { f, at: now + ms }); return id; },
    clear: (i) => q.delete(i),
    advance(ms) {
      const end = now + ms;
      for (;;) {
        const next = [...q.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        q.delete(next[0]);
        now = next[1].at;
        next[1].f();
      }
      now = end;
    },
  };
}
function rig(M, facts = {}) {
  const clock = fakeClock();
  const f = { ...facts };
  const c = M.chrome({ idleMs: 4000, timers: clock, held: () => M.holds(f), show() {}, hide() {} });
  return { c, clock, f };
}
/** A root standing in for the dialog; `knob` is a listener added first, as the radio's own control handler runs
    before the dialog sees the event, and consumes it (preventDefault). */
function dom(M, c) {
  const root = new EventTarget();
  let onKnob = false;
  root.addEventListener('pointerdown', (e) => { if (onKnob) e.preventDefault(); });
  root.addEventListener('wheel', (e) => { if (onKnob) e.preventDefault(); });
  M.bind(root, c);
  let x = 0;
  const fire = (type, knob, still) => {
    onKnob = knob;
    const e = new Event(type, { cancelable: true });
    if (!still) x += 10;
    Object.assign(e, { screenX: x, screenY: 5 });
    root.dispatchEvent(e);
  };
  return { fire };
}

function suite(M) {
  const fails = [];
  const t = (name, fn) => { try { fn(); } catch (e) { fails.push(`${name}: ${e.message}`); } };
  const ok = (v, msg) => { if (!v) throw new Error(msg); };

  t('fades after 4 s without input, and is shown on entry', () => {
    const { c, clock } = rig(M);
    c.start();
    ok(!c.hidden, 'hidden on entry');
    clock.advance(3999);
    ok(!c.hidden, 'hidden before 4 s');
    clock.advance(1);
    ok(c.hidden, 'still shown at 4 s');
  });
  t('input restarts the 4 s', () => {
    const { c, clock } = rig(M);
    c.start();
    clock.advance(3000);
    c.wake();
    clock.advance(3000);
    ok(!c.hidden, 'faded 3 s after a wake');
    clock.advance(1000);
    ok(c.hidden, 'not faded 4 s after a wake');
  });
  for (const [name, fact] of [['keyboard focus inside the chrome', { focusInChrome: true }], ['a menu open', { menuOpen: true }],
    ['the screen-reader door', { door: true }], ['a Listen Together guest', { guest: true }], ['loading', { phase: 'loading' }],
    ['an error', { phase: 'error' }], ['offline', { online: false }], ['a sheet open over it', { sheetOpen: true }]]) {
    t(`does not fade with ${name}`, () => {
      const { c, clock, f } = rig(M, fact);
      c.start();
      clock.advance(60000);
      ok(!c.hidden, 'faded while held');
      for (const k of Object.keys(fact)) delete f[k];
      clock.advance(4000);
      ok(c.hidden, 'never faded once the hold let go');
    });
  }
  t('a hold that begins while hidden brings the chrome back', () => {
    const { c, clock, f } = rig(M);
    c.start();
    clock.advance(4000);
    f.phase = 'error';
    c.check();
    ok(!c.hidden, 'stayed hidden in error');
  });
  t('a knob turn does not wake it; a tap off a control, a pointer move or a key does', () => {
    const { c, clock } = rig(M);
    const d = dom(M, c);
    c.start();
    clock.advance(4000);
    d.fire('pointerdown', true);
    d.fire('pointermove', true);
    d.fire('pointermove', false);
    d.fire('wheel', true);
    ok(c.hidden, 'a knob press, drag or wheel woke the chrome');
    d.fire('pointerup', false);
    d.fire('pointermove', false);
    ok(!c.hidden, 'a pointer move after the knob was let go did not wake it');
    clock.advance(4000);
    d.fire('pointermove', false, true);
    ok(c.hidden, 'a move without moving (the browser\'s, after a layout change) woke it');
    clock.advance(4000);
    d.fire('pointerdown', false);
    ok(!c.hidden, 'a tap off the controls did not wake it');
    d.fire('pointerup', false);
    clock.advance(4000);
    d.fire('keydown', false);
    ok(!c.hidden, 'a key did not wake it');
  });
  t('stop shows the chrome and no timer fades it after', () => {
    const { c, clock } = rig(M);
    c.start();
    clock.advance(4000);
    c.stop();
    ok(!c.hidden, 'hidden after stop');
    clock.advance(10000);
    ok(!c.hidden, 'faded after stop');
  });
  return fails;
}

async function lockSuite(M) {
  const fails = [];
  const log = [];
  const nav = { wakeLock: { request: async (k) => { log.push(`request ${k}`); return { release: async () => { log.push('release'); } }; } } };
  const w = M.wakeLock(nav);
  await w.sync(true);
  if (!w.held) fails.push('no wake lock while radio mode shows and plays');
  await w.sync(true);
  if (log.filter(x => x.startsWith('request')).length !== 1) fails.push('asked twice for one lock');
  await w.sync(false);
  if (w.held || log[log.length - 1] !== 'release') fails.push('the wake lock was not released on pause');
  const w2 = M.wakeLock({});
  await w2.sync(true);
  if (w2.held) fails.push('claims a lock where the browser has none');
  return fails;
}

let failures = 0;
const report = (name, fails) => {
  if (fails.length) { failures += 1; console.log(`  FAIL  ${name}\n        ${fails.slice(0, 3).join('\n        ')}`); }
  else console.log(`  ok    ${name}`);
};

(async () => {
  const M = load(SRC);
  report('the fade rules (§4.2 rules 2 and 3) on the shipped js/radio-mode.js', suite(M));
  report('the wake lock (§4.2 rule 5): held while playing, released on pause', await lockSuite(M));
  report('js/app.js fades after numbers.chromeIdleS, 4 s when the data has none', /chromeIdleS \?\? 4\) \* 1000/.test(APP) ? [] : ['no chromeIdleS ?? 4']);
  report('js/app.js lets go of the wake lock when paused, closed or hidden',
    /lock\.sync\(!!radioSet\.mode && np\.open && !document\.hidden && !Player\.audio\.paused\)/.test(APP) ? [] : ['the wake condition changed']);

  // Negative controls: each mutant must be caught.
  const mutants = [
    ['the hold check dropped', SRC.replace('if (o.held()) { arm(); return; }', ''), suite],
    ['a consumed knob press wakes', SRC.replace('consumed = e.defaultPrevented;', 'consumed = false;'), suite],
    ['a 3 s fade', SRC.replace('}, o.idleMs);', '}, o.idleMs - 1000);'), suite],
    ['the lock never released', SRC.replace('try { await s.release(); }', 'try { void s; }'), lockSuite],
  ];
  for (const [name, src, s] of mutants) {
    if (src === SRC) { report(`negative control "${name}" applies`, ['the mutation did not apply']); continue; }
    const got = await s(load(src));
    report(`negative control "${name}" is caught`, got.length ? [] : ['the suite passed a broken file']);
  }
  console.log(failures ? `FAIL: ${failures}` : 'PASS: radio mode fade rules');
  process.exit(failures ? 1 : 0);
})();
