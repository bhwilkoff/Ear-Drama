/**
 * The library's castable manifest (R4-0, docs/WORKER.md "Castable only"): the rows the Worker reads,
 * built from the library being published (worker/tools/castable-manifest.mjs), and the check that
 * says so when they lag it. Fixture libraries in a temporary folder; nothing here reads the live
 * catalog or the network.
 *
 *   node tools/test_castable_manifest.mjs
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOOL = path.join(ROOT, 'worker', 'tools', 'castable-manifest.mjs');
const { CASTABLE_BUCKETS, validRow } = await import(path.join(ROOT, 'worker', 'src', 'plays-manifest.js'));
const { castHash } = await import(path.join(ROOT, 'worker', 'src', 'plays-manifest.js'));

let passes = 0, failures = 0;
const ok = (cond, name) => { if (cond) passes++; else { failures++; console.log(`FAIL ${name}`); } };
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), `${name}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'castable-'));
process.on('exit', () => fs.rmSync(work, { recursive: true, force: true }));
let n = 0;
const play = (id, revision = 'abcdef012345', over = {}) => ({
  id, revision, title: `Play ${id}`, source: { name: 'Fixture', url: 'https://example.org/1' },
  rights: { bucket: 'script_source_cleared', evidence: [{ claim: 'Public domain in the USA.', src: 'https://example.org/1.rdf' }] },
  lines: [{ id: 'L0001', kind: 'direction', source: 'A room.' }, { id: 'L0002', kind: 'speech', role: 'ANNA' }, { id: 'L0003', kind: 'block', source: 'a bell' }],
  ...over,
});
/** A library folder as the site serves it: index.json and scripts/<id>.json. */
function library(plays) {
  const dir = path.join(work, `lib${n++}`);
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  writePlays(dir, plays);
  return dir;
}
function writePlays(dir, plays) {
  fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify({ format: 1, count: plays.length, plays: plays.map(s => ({ id: s.id, revision: s.revision, path: `scripts/${s.id}.json` })) }));
  for (const s of plays) fs.writeFileSync(path.join(dir, 'scripts', `${s.id}.json`), JSON.stringify({ format: 1, scripts: [s] }));
}
function run(...args) {
  try { return { code: 0, out: execFileSync('node', [TOOL, ...args], { encoding: 'utf8', stdio: 'pipe' }) }; }
  catch (e) { return { code: e.status, out: e.stdout + e.stderr }; }
}
const row = (dir, id) => JSON.parse(fs.readFileSync(path.join(dir, 'castable', `${id}.json`), 'utf8'));

// The rows: one a play, whole, and the Worker's own check takes each.
{
  const dir = library([play('gut-1'), play('gut-4269-18', '0123456789ab'), play('grw-A1')]);
  const r = run('--library', dir);
  eq(r.code, 0, `the build passes: ${r.out}`);
  eq(fs.readdirSync(path.join(dir, 'castable')).sort(), ['grw-A1.json', 'gut-1.json', 'gut-4269-18.json'], 'one row a play');
  const got = row(dir, 'gut-1');
  eq(got, validRow(got, 'gut-1'), 'a row is exactly what the Worker keeps of it');
  eq(got.cast, await castHash([['L0001', 'directions'], ['L0002', 'role:ANNA'], ['L0003', 'sound']]), 'its cast sheet is the script\'s');
  eq([got.revision, got.lines, got.publishable], ['abcdef012345', 3, true], 'revision, lines, publishable');
  eq(run('--check', dir).code, 0, 'the check passes on a fresh build');

  // A refresh: one play re-parsed, one added, one gone. The old manifest is caught, by name, in one line.
  writePlays(dir, [play('gut-1', 'fedcba543210', { lines: [{ id: 'L0001', kind: 'speech', role: 'BEN' }] }), play('gut-4269-18', '0123456789ab'), play('gut-9')]);
  const lag = run('--check', dir);
  eq(lag.code, 1, 'a lagging manifest fails the check');
  ok(/^the castable manifest lags the play library: of 3 plays, 1 without a row \(gut-9\); 1 whose row is not the script's \(gut-1\); 1 rows for plays the library does not hold \(grw-A1\)\./.test(lag.out), `the line names them: ${lag.out}`);
  eq(run('--library', dir).code, 0, 'the rebuild');
  eq(fs.readdirSync(path.join(dir, 'castable')).sort(), ['gut-1.json', 'gut-4269-18.json', 'gut-9.json'], 'a play that left leaves no row');

  // The same revision with another cast sheet is the difference that matters most.
  const good = row(dir, 'gut-9');
  fs.writeFileSync(path.join(dir, 'castable', 'gut-9.json'), JSON.stringify({ ...good, cast: '0'.repeat(64) }));
  const b = run('--check', dir);
  ok(b.code === 1 && b.out.includes('(gut-9)'), 'a cast hash that differs is caught');
  fs.writeFileSync(path.join(dir, 'castable', 'gut-9.json'), '{');
  eq(run('--check', dir).code, 1, 'a row that is not JSON is caught');
  fs.rmSync(path.join(dir, 'castable'), { recursive: true });
  ok(/3 without a row/.test(run('--check', dir).out), 'no manifest at all is caught');
}

// A library the Worker could not serve stops the build, and names the play.
for (const [what, plays, says] of [
  ['an own script\'s id', [play('own-1')], 'own-1'],
  ['a row without evidence', [play('gut-1', 'abcdef012345', { rights: { bucket: 'script_source_cleared', evidence: [{ claim: 'x', src: null }] } })], 'gut-1'],
]) {
  const r = run('--library', library(plays));
  ok(r.code === 1 && r.out.includes(says), `${what} stops the build: ${r.out}`);
}
{
  const dir = library([play('gut-1')]);
  fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify({ plays: [{ id: 'gut-1', revision: '999999999999' }] }));
  ok(/gut-1: the index says 999999999999, its script abcdef012345/.test(run('--library', dir).out), 'an index that disagrees with its script stops the build');
}

// A play whose rights bucket is not castable is never publishable.
{
  const dir = library([play('gut-1', 'abcdef012345', { rights: { bucket: 'script_no_evidence', evidence: [] } })]);
  eq(run('--library', dir).code, 0, 'built');
  eq(row(dir, 'gut-1').publishable, false, 'not publishable');
}

// Run through a symlinked path, as a CI checkout may be, the tool still does its work.
{
  const link = path.join(work, 'link');
  fs.symlinkSync(ROOT, link);
  const dir = library([play('gut-1')]);
  execFileSync('node', [path.join(link, 'worker', 'tools', 'castable-manifest.mjs'), '--library', dir], { stdio: 'pipe' });
  ok(fs.existsSync(path.join(dir, 'castable', 'gut-1.json')), 'built through a symlink');
}

// The castable buckets are script_rights.py's (one rule in two languages).
{
  const py = fs.readFileSync(path.join(ROOT, 'catalog', 'tools', 'script_rights.py'), 'utf8');
  const buckets = (src) => [...src.slice(src.indexOf('\nSTATE = {')).split('}')[0].matchAll(/"(\w+)":\s*"castable"/g)].map(m => m[1]).sort();
  eq(buckets(py), [...CASTABLE_BUCKETS].sort(), 'CASTABLE_BUCKETS is script_rights.py STATE\'s castable buckets');
}

// Nobody has to remember it: the site build makes the manifest from the library it is deploying. The real
// tools/assemble_site.sh runs over a throwaway checkout; python3 and curl are stand-ins, so nothing is fetched.
{
  const site = path.join(work, 'site');
  const put = (rel, text = 'x') => {
    fs.mkdirSync(path.dirname(path.join(site, rel)), { recursive: true });
    fs.writeFileSync(path.join(site, rel), text);
  };
  for (const f of ['index.html', '404.html', 'CNAME', 'manifest.json', 'css/styles.css', 'js/app.js', '.nojekyll',
    '.well-known/apple-app-site-association', '.well-known/assetlinks.json', '.well-known/security.txt',
    'privacy/index.html', 'support/index.html', 'schools/index.html', 'craft/index.html', 'security/index.html',
    'catalog/plays/castable-scripts.json', 'catalog/plays/craft-words.json', 'tools/stamp_shell_version.mjs']) put(f, f.endsWith('.mjs') ? '' : 'x');
  for (const f of ['manifest.json', 'index/series.json', 'kokoro/manifest.json']) put(`web/${f}`);
  fs.copyFileSync(path.join(ROOT, 'tools', 'assemble_site.sh'), path.join(site, 'tools', 'assemble_site.sh'));
  fs.symlinkSync(path.join(ROOT, 'worker'), path.join(site, 'worker'));
  const bin = path.join(work, 'bin');
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'python3'), '#!/bin/sh\ncase "$1" in *fetch_onnx_runtime.py) mkdir -p "$2"; echo x > "$2/ort.webgpu.min.js"; echo x > "$2/ort-wasm-simd-threaded.asyncify.wasm";; esac\n', { mode: 0o755 });
  fs.writeFileSync(path.join(bin, 'curl'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  const assemble = (plays) => {
    const lib = path.join(site, 'catalog', 'out', 'plays-library');
    fs.rmSync(lib, { recursive: true, force: true });
    fs.mkdirSync(path.join(lib, 'scripts'), { recursive: true });
    writePlays(lib, plays);
    put('catalog/out/plays-library/phonemes-report.json');
    try {
      execFileSync('bash', ['tools/assemble_site.sh', 'web', 'out'], { cwd: site, stdio: 'pipe', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } });
      return { code: 0, out: '' };
    } catch (e) { return { code: e.status, out: `${e.stdout}${e.stderr}` }; }
  };
  const built = assemble([play('gut-1')]);
  ok(built.code === 0 && fs.existsSync(path.join(site, 'out', 'data', 'plays', 'library', 'castable', 'gut-1.json')),
    `assemble_site.sh ships a row for each play it deploys: ${built.out}`);
  const refused = assemble([play('own-1')]);
  ok(refused.code !== 0 && refused.out.includes('own-1'), `a manifest that does not build stops the deploy: ${refused.out}`);
}

console.log(`${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
