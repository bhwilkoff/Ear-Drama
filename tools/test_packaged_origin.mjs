/* A packaged TV app (webOS .ipk / Tizen .wgt) runs its document from file://, not https://. That single
 * difference silently broke an entire data plane once: PAGES_ROOT was `new URL('.', location.href)`, which
 * under file:// resolves every catalog fetch to a local path that isn't in the package, so the app would have
 * launched to an empty catalog on every LG and Samsung TV.
 *
 * These run the REAL expression out of js/api.js (not a copy) so they follow the source if it is edited.
 * What the packages carry is tools/test_tv_package.py.
 *
 * Usage: node tools/test_packaged_origin.mjs      (from any directory)
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appSrc = fs.readFileSync(path.join(ROOT, 'js/api.js'), 'utf8');

let pass = 0, fail = 0;
const ok = (name, got, want) => {
  const good = String(got) === String(want);
  console.log(`${good ? 'PASS' : 'FAIL'}  ${name}  (got ${got}, want ${want})`);
  good ? pass++ : fail++;
};
const truthy = (name, got, why = '') => {
  console.log(`${got ? 'PASS' : 'FAIL'}  ${name}${!got && why ? `  (${why})` : ''}`);
  got ? pass++ : fail++;
};

/* ---- 1. PAGES_ROOT resolution, from the real source ---- */

const m = appSrc.match(/const CANONICAL_ROOT = [\s\S]*?const PAGES_ROOT = [\s\S]*?;\n/);
if (!m) {
  truthy('js/api.js has the CANONICAL_ROOT / PAGES_ROOT block', false);
} else {
  const block = m[0];
  const resolveRootFor = (href) => {
    const location = { href, protocol: new URL(href).protocol };
    // eslint-disable-next-line no-new-func
    return Function('location', 'URL', `${block}; return PAGES_ROOT.href;`)(location, URL);
  };
  const canonical = resolveRootFor('file:///opt/usr/apps/App/res/wgt/index.html');
  ok('localhost dev server stays same-origin',
     resolveRootFor('http://localhost:8123/index.html'), 'http://localhost:8123/');
  ok('an https deep path keeps its directory',
     resolveRootFor('https://example.com/index.html?tv=1'), 'https://example.com/');
  ok('webOS package (file://) falls back to the canonical root',
     resolveRootFor('file:///media/developer/apps/usr/palm/applications/com.example.app/index.html'),
     canonical);
  /* A file:// root that did NOT fall back produces a local path — the exact
     failure the fallback exists to prevent. */
  truthy('packaged data URL is remote, not a local file',
         new URL('data.json', canonical).protocol === 'https:');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
