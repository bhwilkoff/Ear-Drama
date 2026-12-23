/**
 * What a route() call does to scroll and focus (WEB-DESIGN §3.3, WL-01, WL-02, WL-11, WL-12), run against the
 * SHIPPED js/route-core.js.
 *   node js/route.test.js
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

vm.runInThisContext(fs.readFileSync(path.join(__dirname, 'route-core.js'), 'utf8'), { filename: 'route-core.js' });
const RouteCore = vm.runInThisContext('RouteCore');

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

console.log(failures ? `${failures} FAIL` : 'all ok');
process.exit(failures ? 1 : 0);
