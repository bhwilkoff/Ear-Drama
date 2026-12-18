/* The service worker's routing, read out of the SHIPPED sw.js (WEB-DESIGN §7, §10.1).
 *
 * Runs sw.js in a VM with a stub `self`, then hands its fetch handler fake requests
 * and records which ones it answers. Also checks that every shell file exists (one
 * missing file fails install, and then no service worker ever runs) and that every
 * script and stylesheet the pages load is in the shell (or offline opens half an app).
 *
 *   node tools/test_sw.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCOPE = 'https://eardrama.org/';
let failures = 0, passes = 0;
const ok = (name, cond, detail = '') => {
  if (cond) passes++; else { failures++; console.log(`FAIL ${name}${detail ? `: ${detail}` : ''}`); }
};

const src = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const handlers = {};
const ctx = {
  self: { addEventListener: (t, fn) => { handlers[t] = fn; }, registration: { scope: SCOPE },
          location: new URL(SCOPE), clients: { claim: () => Promise.resolve() }, skipWaiting: () => Promise.resolve() },
  caches: { open: async () => ({ match: async () => undefined, put: async () => {}, addAll: async () => {} }),
            keys: async () => [], delete: async () => true },
  fetch: async () => new Response('{}'), URL, Request, Response, Promise, setTimeout, console,
};
vm.runInNewContext(`${src}\n;globalThis.__sw = { SHELL, BYPASS, SHELL_VERSION, DATA_VERSION };`, ctx);
const { SHELL, BYPASS, SHELL_VERSION, DATA_VERSION } = ctx.__sw;

ok('cache names are versioned', /^ed-shell-v\d+$/.test(SHELL_VERSION) && /^ed-data-v\d+$/.test(DATA_VERSION));
ok('the ops pages are bypassed', BYPASS.includes('/pulse/') && BYPASS.includes('/cast/'));

for (const p of SHELL) {
  const f = p === './' ? 'index.html' : p.endsWith('/') ? `${p}index.html` : p;
  ok(`shell file exists: ${p}`, fs.existsSync(path.join(ROOT, f)));
}

const shellPaths = new Set(SHELL.map((p) => new URL(p, SCOPE).pathname));
for (const page of ['index.html', 'credits/index.html', 'privacy/index.html', 'support/index.html', 'schools/index.html', 'security/index.html', 'takedown/index.html']) {
  const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
  const refs = [...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+\.(?:js|css))"/g)].map((m) => m[1]);
  for (const r of refs) {
    const pathname = new URL(r, new URL(page, SCOPE)).pathname;
    ok(`${page} loads ${r} from the shell`, shellPaths.has(pathname));
  }
}

// The self-hosted faces work offline only if the shell carries them.
const css = fs.readFileSync(path.join(ROOT, 'css/styles.css'), 'utf8');
const faces = [...css.matchAll(/@font-face\s*{[^}]*url\("([^"]+)"/g)].map((m) => m[1]);
ok('styles.css declares its fonts', faces.length > 0);
for (const f of faces) {
  const pathname = new URL(f, new URL('css/styles.css', SCOPE)).pathname;
  ok(`the shell carries the font ${f}`, shellPaths.has(pathname));
}

// The deploy stamps SHELL_VERSION from the shell's own bytes (tools/stamp_shell_version.mjs), so a web
// change can never ship under the old cache name (9 commits did, 2026-11-16).
{
  const { stamp, shellVersion } = await import('./stamp_shell_version.mjs');
  const os = await import('node:os');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ed-stamp-'));
  fs.writeFileSync(path.join(tmp, 'sw.js'), src);
  for (const p of SHELL) {
    const rel = p === './' ? 'index.html' : p.endsWith('/') ? `${p}index.html` : p;
    fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true });
    if (!fs.existsSync(path.join(tmp, rel))) fs.writeFileSync(path.join(tmp, rel), `copy of ${rel}`);
  }
  const before = shellVersion(tmp);
  ok('the stamp is a versioned cache name', /^ed-shell-[0-9a-f]{12}$/.test(before), before);
  ok('the stamp is stable for the same shell', shellVersion(tmp) === before);
  fs.mkdirSync(path.join(tmp, 'data'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'data/manifest.json'), '{"new":"catalog"}');
  ok('catalog data does not change the stamp', shellVersion(tmp) === before);
  fs.appendFileSync(path.join(tmp, 'js/app.js'), '\n// edit');
  const after = shellVersion(tmp);
  ok('a changed shell script changes the stamp', after !== before);
  const written = stamp(tmp);
  const stamped = fs.readFileSync(path.join(tmp, 'sw.js'), 'utf8');
  ok('stamp() writes the version into sw.js', stamped.includes(`const SHELL_VERSION = '${written}';`));
  ok('a stamped sw.js keeps its stamp', shellVersion(tmp) === written);
  fs.rmSync(tmp, { recursive: true, force: true });
}

// Activate deletes older shell caches but never a download the person asked for: the sound pack's and the Kokoro
// voices' (js/voices.js CACHE). Until 2026-11-27 the voices' cache was not kept, so every deploy deleted the
// downloaded model and Library > Voices offered the download again.
{
  const voicesSrc = fs.readFileSync(path.join(ROOT, 'js/voices.js'), 'utf8');
  const voicesCache = /const CACHE = '([^']+)'/.exec(voicesSrc)[1];
  const oldCaches = [...(/const OLD = \[([^\]]*)\]/.exec(voicesSrc) || ['', ''])[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const deleted = [];
  ctx.caches.keys = async () => ['ed-shell-v1', 'ed-data-v0', SHELL_VERSION, DATA_VERSION, 'ed-sounds-1', voicesCache, ...oldCaches];
  ctx.caches.delete = async (k) => { deleted.push(k); return true; };
  let done = null;
  handlers.activate({ waitUntil: (p) => { done = p; } });
  await done;
  ok('activate deletes older shell and data caches', deleted.includes('ed-shell-v1') && deleted.includes('ed-data-v0'), deleted.join());
  ok(`activate keeps the downloaded voices (${voicesCache})`, !deleted.includes(voicesCache), deleted.join());
  ok('activate keeps the sound pack', !deleted.includes('ed-sounds-1'), deleted.join());
  // A replaced model (js/voices.js OLD) stays until the new one is checked; the page deletes it, never a deploy.
  ok(`activate keeps a replaced model for the page to delete (${oldCaches.join()})`, oldCaches.length > 0 && !oldCaches.some((c) => deleted.includes(c)), deleted.join());
}

function answered(url, { destination = '', mode = 'no-cors', method = 'GET', headers = {} } = {}) {
  let responded = false;
  handlers.fetch({
    request: { url, destination, mode, method, headers: new Headers(headers) },
    respondWith: () => { responded = true; },
  });
  return responded;
}

ok('audio passes through', !answered('https://archive.org/download/x/y.mp3', { destination: 'audio' }));
ok('a ranged request passes through', !answered(`${SCOPE}data/x.json`, { headers: { range: 'bytes=0-' } }));
ok('/pulse/ passes through', !answered(`${SCOPE}pulse/data.json`));
ok('/pulse/ navigation passes through', !answered(`${SCOPE}pulse/`, { destination: 'document', mode: 'navigate' }));
ok('a POST passes through', !answered(`${SCOPE}data/manifest.json`, { method: 'POST' }));
ok('another origin\'s page passes through', !answered('https://archive.org/details/x', { destination: 'document', mode: 'navigate' }));
ok('catalog data is answered', answered(`${SCOPE}data/series/suspense.json`));
ok('catalog data on another host is answered', answered('https://data.example.org/web/manifest.json'));
ok('a navigation is answered', answered(`${SCOPE}?item=x`, { destination: 'document', mode: 'navigate' }));
ok('a site page is answered', answered(`${SCOPE}credits/`, { destination: 'document', mode: 'navigate' }));
ok('a shell script is answered', answered(`${SCOPE}js/app.js`, { destination: 'script' }));
ok('an unlisted same-origin file passes through', !answered(`${SCOPE}assets/unknown.png`, { destination: 'image' }));

console.log(`${failures ? 'FAIL' : 'ok'}: ${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
