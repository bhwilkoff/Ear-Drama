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

  process.exit(failures ? 1 : 0);
})();
