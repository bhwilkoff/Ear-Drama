/**
 * Listening and page fixes, run against the shipped files. The take-down form's refusals move focus (GL-15), a
 * shared link on the live site loses its harness doors (WL-37), and the functions of js/app.js and the page
 * scripts that a browser would show are cut out of their files and run over small fakes.
 *   node js/web-listen.test.js
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let failures = 0;
function ok(cond, name) { if (cond) console.log(`ok ${name}`); else { failures++; console.log(`FAIL ${name}`); } }

(async () => {
  /* GL-15: run the SHIPPED js/takedown.js against a stub form. */
  const focused = [];
  const mk = (name) => { const e = { name, attrs: {}, focus() { focused.push(name); }, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; } }; return e; };
  const fields = { signature: mk('signature'), links: mk('links') };
  const status = { textContent: '', tabIndex: -2, focus() { focused.push('status'); } };
  const button = { disabled: false };
  let submit;
  const form = {
    elements: fields,
    querySelector: () => button,
    querySelectorAll: () => [],
    addEventListener: (t, fn) => { if (t === 'submit') submit = fn; },
    reset() {},
  };
  let reply = { ok: false, json: async () => ({ error: 'missing', field: 'signature' }) };
  const ctx = {
    document: { getElementById: (id) => (id === 'takedown-form' ? form : status) },
    FormData: class { entries() { return []; } has() { return false; } },
    fetch: async () => reply,
    AbortSignal: { timeout: () => undefined },
    JSON, Object,
  };
  vm.runInNewContext(read('js/takedown.js'), ctx);
  await submit({ preventDefault() {} });
  ok(focused.join() === 'signature' && fields.signature.attrs['aria-invalid'] === 'true', 'a missing field moves focus to that field and marks it');
  ok(/signature/.test(status.textContent), 'the refusal names the field');
  focused.length = 0;
  reply = { ok: false, json: async () => ({}) };
  await submit({ preventDefault() {} });
  ok(focused.join() === 'status' && status.tabIndex === -1, 'a refusal that names no field lands on its own line');

  /* WL-37: run the SHIPPED js/compat.js as a page on the live site, then on this machine. */
  const doorsOn = (hostname, search, flag) => {
    const kept = [];
    const win = { location: { protocol: 'https:', hostname, search, pathname: '/', hash: '' },
      localStorage: { getItem: () => flag || null }, history: { state: null, replaceState: (_s, _t, url) => kept.push(url) } };
    win.window = win;
    vm.runInNewContext(read('js/compat.js'), { ...win, AbortSignal: { timeout: () => 0 }, Element: null, Document: null, DocumentFragment: null, URLSearchParams, setTimeout });
    return kept;
  };
  ok(doorsOn('eardrama.org', '?item=x&mute=1&door_seconds=5')[0] === '/?item=x', 'a shared link carrying a harness door loses it on the live site');
  ok(doorsOn('127.0.0.1', '?mute=1').length === 0, 'the doors stay on this machine');
  ok(doorsOn('eardrama.org', '?mute=1', '1').length === 0, 'a bench sets ed.doors and keeps them');

  await appRouter();
  await radioAndPlayer();
  await earAndPlays();

  process.exit(failures ? 1 : 0);
})();

/** The shipped text from `head` to the first line that closes it at the same indent. */
function cut(file, head) {
  const src = read(file);
  const at = src.indexOf(head);
  if (at < 0) throw new Error(`${file}: no ${head}`);
  const start = src.lastIndexOf('\n', at) + 1;
  const pad = src.slice(start, at).match(/^ */)[0];
  const first = src.slice(start, src.indexOf('\n', at));
  if (/;\s*$/.test(first) && !/[{(]\s*$/.test(first)) return first;
  const end = new RegExp(`\\n${pad}\\}[^\\n]*`, 'g');
  end.lastIndex = at;
  const m = end.exec(src);
  if (!m) throw new Error(`${file}: ${head} does not close`);
  return src.slice(start, m.index + m[0].length);
}
const run = (ctx, pieces, result = '') => vm.runInContext(`${pieces.join('\n')}\n${result}`, ctx);
const tick = () => new Promise(r => setTimeout(r, 0));
/** A node as far as these functions use one. */
function node(tag, attrs = {}, ...kids) {
  const n = { tag, attrs, children: [], hidden: !!attrs.hidden, disabled: false, textContent: '', dataset: {},
    append(...c) { this.children.push(...c.flat().filter(x => x !== null && x !== undefined && x !== false)); },
    replaceChildren(...c) { this.children = []; this.append(...c); } };
  n.append(...kids);
  return n;
}
const all = (n, match) => [...(match(n) ? [n] : []), ...(n.children || []).flatMap(c => all(c, match))];
const text = (n) => (typeof n === 'string' ? n : (n.children || []).map(text).join(''));

async function appRouter() {
  /* Back and Forward put the place back. */
  const main = { scrollTop: 0, addEventListener(t, fn) { this.onscroll = fn; } };
  const heading = { focus() {} };
  const entries = [{ state: null }];
  let at = 0, onPop = null;
  const history = {
    get state() { return entries[at].state; },
    pushState(state) { entries.splice(++at, Infinity, { state }); },
    replaceState(state) { entries[at] = { state }; },
  };
  const ctx = vm.createContext({ history, location: { href: 'x' }, setTimeout, clearTimeout, requestAnimationFrame: (f) => f(),
    window: { addEventListener: (t, fn) => { if (t === 'popstate') onPop = fn; } },
    $: (id) => (id === 'main-content' ? main : { querySelector: () => heading }) });
  run(ctx, [read('js/route-core.js'),
    'let firstRoute = false, litTab = "home", pendingHeading = null, pendingFocus = null, pendingPlace = null, pagedShown = 0, placeToken = 0, stampTimer = null;',
    'const route = (mode = "nav") => moveAfterRoute("search", mode);',
    cut('js/app.js', 'function holdScroll('), cut('js/app.js', 'function moveAfterRoute('), cut('js/app.js', 'function stampPlace('),
    cut('js/app.js', "$('main-content').addEventListener('scroll'"), cut('js/app.js', 'function navigate('),
    cut('js/app.js', "window.addEventListener('popstate'")], 'globalThis.go = navigate;');
  main.scrollTop = 800;
  ctx.go('?item=1');
  ok(main.scrollTop === 0, 'a new page starts at the top');
  main.scrollTop = 300;
  main.onscroll();
  await new Promise(r => setTimeout(r, 200));
  at = 0; onPop();
  ok(main.scrollTop === 800, 'Back returns to the place the page was left at');
  at = 1; onPop();
  ok(main.scrollTop === 300, 'Forward returns to its place too');

  /* Old links open the section that replaced theirs. */
  const opened = (search) => {
    let address = search;
    const c = vm.createContext({ URLSearchParams, API: { pathQuery: () => null }, location: { pathname: '/', search, hash: '' },
      history: { state: null, replaceState: (_s, _t, url) => { address = url; } } });
    const r = run(c, [cut('js/app.js', 'const VIEW_OF = {').replace(/\n\s*\/\*[\s\S]*$/, ''), cut('js/app.js', 'const RENAMED ='), cut('js/app.js', 'function parseRoute(')], 'parseRoute()');
    return `${r.view} ${address}`;
  };
  for (const old of ['browse', 'series']) ok(opened(`?view=${old}`) === 'search ?view=search', `an old ?view=${old} link opens Search`);
}

async function radioAndPlayer() {
  /* The screen wake lock is held only while radio mode plays on screen. */
  let held = 0;
  const on = {};
  const audio = { paused: false };
  const np = { open: true, classList: { remove() {} }, addEventListener: (t, fn) => { on[t] = fn; } };
  const ctx = vm.createContext({ np, Player: { audio }, document: { hidden: false }, clearInterval, radioFullscreen() {},
    navigator: { wakeLock: { request: async () => { held++; return { release: async () => { held--; } }; } } } });
  run(ctx, [read('js/radio-mode.js'), 'const radioSet = { mode: true };', cut('js/app.js', 'function radioWake('),
    cut('js/app.js', 'function radioPaint('), cut('js/app.js', "np.addEventListener('close'")], 'globalThis.paint = radioPaint;');
  const after = async () => { ctx.paint('state'); await tick(); return held; };
  ok(await after() === 1, 'playing in radio mode holds the screen awake');
  audio.paused = true;
  ok(await after() === 0, 'pause releases the wake lock');
  audio.paused = false;
  await after();
  np.open = false; on.close(); await tick();
  ok(held === 0, 'closing Now Playing releases the wake lock');

  /* k, j and l act only inside the player. */
  const did = [];
  let onKey;
  const keys = vm.createContext({ Player: { current: {}, back: () => did.push('j'), forward: () => did.push('l') }, togglePressed: () => did.push('k'),
    document: { addEventListener: (t, fn) => { onKey = fn; } } });
  run(keys, [cut('js/app.js', "document.addEventListener('keydown', (e) => {\n    if (e.metaKey")]);
  const press = (inPlayer) => {
    for (const key of ['k', 'j', 'l']) onKey({ key, preventDefault() {}, target: { closest: (s) => (s === '#player, #now-playing' && inPlayer ? {} : null) } });
    return did.splice(0).join('');
  };
  ok(press(false) === '', 'single letters elsewhere on the page do nothing to the player');
  ok(press(true) === 'kjl', 'inside the player k, j and l work');

  /* A radio that cannot load says so, with Try again. */
  const box = node('span');
  let tries = 0;
  const radio = vm.createContext({ Player: { current: { id: 'e' } }, radioPrefs: () => ({ on: true }), announce() {}, el: node, clearInterval,
    radioSet: {}, radioMode() {}, loadRadios: async () => { tries++; return null; },
    $: (id) => (id === 'np-radio-set' ? box : { classList: { remove() {} } }) });
  run(radio, [cut('js/app.js', 'function radioResolve('), cut('js/app.js', 'function radioFailed('), cut('js/app.js', 'function radioUnmount(')], 'globalThis.resolve = radioResolve;');
  await radio.resolve();
  const again = all(box, n => n.tag === 'button')[0];
  ok(!box.hidden && /The radio did not load\./.test(text(box)) && !!again && text(again) === 'Try again', 'a radio that cannot load says so and offers Try again');
  if (again) again.attrs.onclick();
  await tick();
  ok(tries === 2, 'Try again loads the radio again');

  /* A source check standing in for a browser gate (GL-13): Reduce Motion must not freeze the spinner. */
  ok(/@media \(prefers-reduced-motion: reduce\) \{ \.spinner \{ animation: spinner-pulse/.test(read('css/styles.css')), 'Reduce Motion still shows the spinner working');
}

async function earAndPlays() {
  /* Cast by Ear: a refusal is held 8 seconds, or until the next change (G14). */
  const refusal = { hidden: true, textContent: '' };
  const timers = new Map();
  let id = 0;
  const ear = vm.createContext({ refusal, P: {}, sync() {}, paint() {}, save() {}, h: { announce() {} }, kit: { say: (w) => w },
    setTimeout: (f, ms) => { timers.set(++id, { f, ms }); return id; }, clearTimeout: (n) => timers.delete(n) });
  run(ear, ['let refusing = null;', ...['function press(', 'const REFUSAL_MS', 'function clearRefusal(', 'function refuse('].map(h => cut('js/ear-ui.js', h))], 'globalThis.press = press;');
  ear.press(() => 'Not that one.');
  const [timer] = [...timers.values()];
  ok(!refusal.hidden && refusal.textContent === 'Not that one.' && timers.size === 1 && timer.ms === 8000, 'a refusal stays on screen for 8 seconds');
  if (timer) timer.f();
  ok(refusal.hidden, 'and then goes');
  ear.press(() => 'Not that one.');
  ear.press(() => null);
  ok(refusal.hidden && timers.size === 0, 'the next change clears it at once');

  /* Search, ear dramas: a failed Show more says so (G19). */
  let calls = 0;
  const h = { el: node, stateBox: () => node('p') };
  const body = node('div');
  const plays = vm.createContext({ console: { error() {} }, num: new Intl.NumberFormat('en-US'), failBox() {}, dramaTile: () => node('li'),
    API: { plays: { available: () => true, finished: async () => { if (calls++) throw new Error('offline'); return { productions: [{ id: 'd' }], next_cursor: 'c' }; } }, playLibrary: async () => [] } });
  run(plays, ['let h = null, token = 0;', cut('js/plays-ui.js', 'function finishedPage('), cut('js/plays-ui.js', 'function renderDramas(')], 'globalThis.draw = renderDramas;');
  await plays.draw(body, node('p'), h);
  const [button] = all(body, n => n.tag === 'button');
  const [said] = all(body, n => n.attrs && n.attrs.role === 'alert');
  ok(!!button && !!said && said.hidden, 'a first page offers Show more');
  if (!button || !said) return;
  await button.attrs.onclick();
  ok(calls === 2 && !said.hidden && text(said) === 'Could not load more.' && !button.disabled, 'a failed Show more says so and can be pressed again');

  /* The class page's picker lists the library the whole app casts from. */
  const made = [];
  const el = (...a) => { const n = node(...a); n.addEventListener = () => {}; made.push(n); return n; };
  const cls = vm.createContext({ console, h: { el }, net: (b) => b, productions: [], line: {}, say: String,
    API: { playLibrary: async () => [{ id: 'gut-1' }, { id: 'gut-2' }] }, C: { pickList: (rows) => rows.map(r => ({ id: r.id, label: r.id })) },
    OwnScripts: { shared: () => ({ list: async () => [] }) } });
  const page = read('js/class-ui.js');
  const picker = page.slice(page.indexOf("const sel = h.el('select'"), page.indexOf('const readers = h.el('));
  run(cls, [picker]);
  await tick(); await tick();
  const options = all(made.find(n => n.tag === 'select'), n => n.tag === 'option').map(n => n.attrs.value);
  ok(options.join() === ',gut-1,gut-2', 'the class page picks from the play library');

  /* An own script's Read together shares it first, and a library play's does not. */
  const carried = [], shared = [];
  const script = (idOf, kind) => ({ id: idOf, kind, title: 'T', revision: 1 });
  let current;
  const page2 = vm.createContext({ console, num: new Intl.NumberFormat('en-US'), confirm: () => true, AgeGate: { ask: async () => true }, signIn() {},
    API: { playScript: async () => current, playLead: () => null, account: { signedIn: () => true, state: () => ({ user_id: 'me' }) }, plays: {} },
    OwnScripts: { shared: () => ({ frozen: async () => false }) }, OwnUI: { foot: () => null }, $: () => ({}),
    C: { voicesOf: () => 2, minutesOf: () => 5, authorFacts: () => null, authorLine: () => null, castParts: () => [] },
    S: { share: async ({ script: s }) => { shared.push(s.id); return { id: 'p1' }; } },
    ReadUI: { startButton: (s, _h, carry) => { carried.push(carry); return null; } },
    speakingParts: () => [], kickerOf: () => '', playBoard: () => node('div'), startButton: () => null, readLink: () => null, partCard: () => null,
    rightsLine: () => null, boardHeading() {}, playNeighbors: async () => {}, failBox() {}, openStore: async () => {},
    store: { productions: [], create: async () => ({ id: 'local' }), discardIfAbandoned: async () => {} } });
  run(page2, ['let token = 1; const h = { el: null, setTitle() {}, stateBox() {} }; h.el = (t, a, ...c) => ({ tag: t, attrs: a, children: c });',
    cut('js/plays-ui.js', 'const isOwn ='), cut('js/plays-ui.js', 'function renderScript('), cut('js/plays-ui.js', 'function roomFor(')],
    'globalThis.draw = renderScript;');
  current = script('own-1', 'own');
  await page2.draw(node('div'), 1, 'own-1');
  const carry = carried[0];
  const got = carry ? await carry() : null;
  ok(shared.join() === 'own-1' && got && got.production_id === 'p1', 'Read together on your own script shares it first');
  current = script('gut-1', 'radio');
  await page2.draw(node('div'), 1, 'gut-1');
  ok(carried[1] === null, 'a library play has nothing to share first');
}
