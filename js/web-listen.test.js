/**
 * Listening-surface fixes of the December 2026 audit that a browser would show and a suite must hold:
 * the take-down form's refusals move focus (GL-15), a failed radio says so (GL-05), one alert per page (GL-09),
 * Reduce Motion keeps the spinner alive (GL-13), 44 px Reload and Try again (GL-14), Support's words (GL-16),
 * the 404 page is a styled page with a way home (GL-10).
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

  const app = read('js/app.js');
  const css = read('css/styles.css');
  /* GL-05 */
  ok(/function radioFailed\(\)/.test(app) && /radioUnmount\(\); if \(radioPrefs\(\)\.on && Player\.current === cur\) radioFailed\(\)/.test(app),
    'a radio that cannot load says so and offers Try again');
  ok(/The radio did not load\./.test(app) && /onclick: \(\) => radioResolve\(\)/.test(app), 'the sentence and its Try again call radioResolve');
  /* GL-09 */
  ok(/kind === 'offline' \|\| document\.querySelector\('\.view:not\(\[hidden\]\) \.state-problem\[role="alert"\]'\)/.test(app), 'only the first failed block of a page is an alert');
  /* GL-13 */
  ok(/@media \(prefers-reduced-motion: reduce\) \{ \.spinner \{ animation: spinner-pulse/.test(css), 'Reduce Motion pulses the spinner');
  /* GL-14 */
  ok(/\.np-fail \.btn \{ min-height: var\(--tap\)/.test(css) && /\.update-note \.btn \{ min-height: var\(--tap\)/.test(css), 'Reload and Try again are 44 px');
  /* GL-16 */
  const support = read('support/index.html');
  ok(/choose Read together/.test(support) && /then Make a class,/.test(support) && /then Delete account,/.test(support), 'Support names the controls as the app does');
  /* GL-10 */
  const nf = read('404.html');
  ok(/css\/styles\.css/.test(nf) && /<h1[^>]*>Not found<\/h1>/.test(nf) && /href="\/"/.test(nf), 'the 404 page is styled and leads home');

  /* Unit 3: listening (WK-11, WK-12, WK-13, WK-15, WK-20, GL-08, WL-07, WL-17, WL-20, WL-32). */
  const index = read('index.html');
  for (const w of ['Speed', 'Sleep', 'Levels', 'Together']) ok(new RegExp(`class="np-cap"[^>]*>${w}<`).test(index), `the player's options row says ${w}`);
  ok(/<details id="browse-filters" class="filters-box">/.test(index) && /<summary>[\s\S]*Filters/.test(index), 'Search has one Filters disclosure');
  ok(/Type two letters or more\./.test(app) && /drawBrowse\(f, q\.trim\(\) \? /.test(app), 'one letter is refused in words, not ignored');
  ok(!/\u2019\$\{String\(d % 100\)/.test(app), 'decade headers carry no apostrophe to run together');
  ok(/function bindPlayButton/.test(app) && /Player\.onChange\(paintPlayButtons\)/.test(app) && /'Pause'/.test(app), 'a page Play button follows the player');
  ok(/FindCore\.FORM_LABEL\[script\.form\]/.test(app), 'a play shows its form from the catalog row');
  ok(/#view-reader:not\(\[hidden\]\)[^{]*\.site-footer \{ display: none/.test(css), 'the footer leaves the working screens');
  ok(/t\.closest\('button, a, summary, label, \[role="radio"\]/.test(app), 'Space on a disclosure or a year does not pause');
  ok(!/id="search-body" aria-live/.test(index), 'the search results are not a live region');
  ok(!/id="mini-open"[^>]*aria-label/.test(index), "the mini player's name is what is playing");


  /* P12 (December 2026 audit): the listening remainder. */
  const radioCss = (css.match(/\.radio-mode\.chrome-off \.np-chrome \{[^}]*\}/) || [''])[0];
  ok(/opacity: 0/.test(radioCss) && !/visibility: hidden/.test(radioCss), 'radio mode fades its chrome without removing it from the accessibility tree (WL-18)');
  ok(!/f\.matches\(':focus-visible'\)/.test(app), 'any focus inside the radio chrome brings it back (WL-18)');
  ok(/if \(!t\.closest\('#player, #now-playing'\)\) return;/.test(app), 'the single-letter player keys act only inside the player (WL-36)');
  ok(!/role: 'gridcell'|role: 'columnheader'|role: 'grid'/.test(app), 'the decade chart is links, not a broken grid (WL-35)');
  ok(!/\\25BE|\\25B4/.test(css), "Stations' disclosure arrows are drawn, not text glyphs (GL-17)");
  ok(/MutationObserver[\s\S]{0,160}attributeFilter: \['data-theme'\]/.test(app), 'the radio is drawn again when the theme changes (GL-18)');
  ok(/nearest\(ev, true\)/.test(read('js/radio.js')) && /ev\.timeStamp - wheeledAt < 150/.test(read('js/radio.js')), 'the knobs take the wheel only inside the drawn knob, one step per burst (GL-19)');
  ok(/'No recording of this broadcast is in the catalog\.'/.test(app) && /heard \? \[playBtn, queueBtn, shareBtn\]/.test(app), 'an episode with no recording opens without Play (WL-27)');
  ok(/API\.searchPeople\(q, Infinity\)/.test(app) && /pagedRows\('rpe-h'/.test(app) && /pagedRows\(`\$\{ids\}-p-h`/.test(app), 'People and Plays page with Show more (WL-25)');
  ok(/API\.searchPeople\(q, Infinity\)\.then/.test(app) && !/all\.filter\(p => \{ const t = API\.tokens/.test(app), 'the Voices search covers every person, not the 300 most heard (WL-26)');
  ok(/href: `\?view=stations&evening=/.test(app) && /'Play the first show'/.test(app), "Surprise's evening opens that evening on Stations (WL-29)");
  ok(/This room has ended\./.test(read('js/together-ui.js')) && /room\.notice === 'room_ended'/.test(app), 'a guest whose room ended is told outside the sheet (WL-31)');
  ok(!/Volume leveling/.test(app), 'one name for Level volume (WL-34)');
  for (const page of ['credits', 'delete-account', 'privacy', 'schools', 'security', 'support', 'takedown']) {
    ok(/theme-color" content="#0F0F11"/.test(read(`${page}/index.html`)), `${page}'s dark browser bar is the app's (WL-39)`);
  }
  ok(!/iconColor": "#E3384B"/.test(read('tv/webos/appinfo.json')), 'the webOS icon color is not the recording red (GL-20)');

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
  ok(doorsOn('127.0.0.1', '?mute=1').length === 0, 'control: the doors stay on this machine');
  ok(doorsOn('eardrama.org', '?mute=1', '1').length === 0, 'control: a bench sets ed.doors and keeps them');

  process.exit(failures ? 1 : 0);
})();
