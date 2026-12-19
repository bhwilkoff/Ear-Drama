/**
 * What a route() call does to scroll and focus (WEB-DESIGN §3.3, WL-01, WL-02, WL-11, WL-12), run against the
 * SHIPPED js/route-core.js, plus the wiring in js/app.js that the core cannot show.
 *   node js/route.test.js
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

vm.runInThisContext(fs.readFileSync(path.join(__dirname, 'route-core.js'), 'utf8'), { filename: 'route-core.js' });
const RouteCore = vm.runInThisContext('RouteCore');
const APP = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');

let failures = 0;
function ok(cond, name) { if (cond) console.log(`ok ${name}`); else { failures++; console.log(`FAIL ${name}`); } }
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) === JSON.stringify(b) ? name : `${name}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);

eq(RouteCore.plan({ mode: 'update' }), { scroll: 'hold', focus: 'same' }, 'a redraw of the same view holds scroll and focus');
eq(RouteCore.plan({ mode: 'nav' }), { scroll: 'top', focus: 'heading' }, 'a navigation goes to the top and the heading');
eq(RouteCore.plan({ mode: 'pop' }), { scroll: 'restore', focus: 'heading' }, 'Back restores the place');
eq(RouteCore.plan({ mode: 'nav', first: true }), { scroll: 'keep', focus: 'none' }, 'the first route moves nothing');

const st = RouteCore.stamp({ i: 3 }, 812.6, 120);
eq(RouteCore.restoreOf(st), { y: 813, shown: 120 }, 'a stamped entry gives its place back');
eq(st.i, 3, 'the stamp keeps the entry index');
eq(RouteCore.restoreOf({ i: 1 }), null, 'an entry that never recorded a place restores none');
eq(RouteCore.pagesFor(120, 60), 2, 'two pages reach 120 shown');
eq(RouteCore.pagesFor(0, 60), 1, 'never fewer than one page');

ok(RouteCore.shouldPaint('a', 'b', false), 'a changed signature repaints');
ok(!RouteCore.shouldPaint('a', 'a', false), 'an unchanged signature does not repaint');
ok(!RouteCore.shouldPaint('a', 'b', true), 'an open menu is not repainted under the finger');

/* The wiring: the old route() reset scroll and focused the h1 for every call. */
const routeFn = APP.slice(APP.indexOf('function route('), APP.indexOf('/** `?room=CODE`'));
ok(/RouteCore\.plan\(/.test(APP), 'route() asks RouteCore.plan what to move');
ok(/plan\.scroll === 'top'\) main\.scrollTop = 0/.test(APP), 'scroll is reset only when the plan says top');
ok(!/\$\('main-content'\)\.scrollTop = 0/.test(APP), 'no route sets scroll to the top unconditionally');
ok(/addEventListener\('popstate', \(\) => \{[\s\S]{0,200}route\('pop'\)/.test(APP), 'popstate runs route in pop mode');
for (const [name, re] of [
  ['the Search filters update, not navigate', /\$\('browse-filters'\)\.addEventListener\('change', \(\) => update\(/],
  ['the scope buttons update', /if \(scope !== k\) update\(hrefOf\(k\)\)/],
  ['the Library side updates', /update\(`\?view=library&side=/],
  ['a queue move updates', /Store\.moveInQueue\(ep\.id, -1\); update\(\)/],
  ['Clear history updates', /Store\.clearHistory\(\); update\(\)/],
  ['a landed load hands focus to the heading (WL-12)', /render\(data, box\);\s*landed\(box\)/],
  ['a view whose heading has not landed waits for it', /else pendingHeading = view/],
  ['Browse draws the pages Back left (WL-02)', /RouteCore\.pagesFor\(pendingPlace && pendingPlace\.shown, PAGE\)/],
  ['an entry is stamped with its place before a push', /if \(!replace\) stampPlace\(\)/],
]) ok(re.test(APP), name);
ok(/function paintInto\(/.test(APP) && (APP.match(/paintInto\(/g) || []).length >= 5, 'Home and Stations repaint through paintInto');
ok(!/box\.replaceChildren\(el\('section', \{ class: 'home-live'/.test(APP), 'the hero is not replaced outright');

console.log(failures ? `${failures} FAIL` : 'all ok');
process.exit(failures ? 1 : 0);
