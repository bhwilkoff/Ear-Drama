/**
 * Two listening-surface fixes of the December 2026 audit, run against the shipped files: the take-down
 * form's refusals move focus (GL-15), and a shared link on the live site loses its harness doors (WL-37).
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

  process.exit(failures ? 1 : 0);
})();
