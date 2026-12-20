/**
 * The period radios drawn (Decision 093, RADIOS-DESIGN §2, §5, §7): an SVG per radio from design-radios.json, the
 * body drawn once, the live parts moved by radioSpec. Every control is a real element over the aria-hidden drawing
 * and does one verb the host (js/app.js) already has. Nothing here touches audio or starts playback.
 *   Radio.view(data, id, { tiles, dark, contrast, reduce, sprites, act({ verb, value }), preview(seconds|null) })
 *     -> { el, update(spec, state), destroy() }
 * `sprites` ({ base, width, layout }, Decision 094, §2.9): the radio's published renders, stacked in the layout's
 * order with the knobs turning about their controls and the dial's lit ground and the glow faded by the lamp; only
 * the scale and needle are drawn. Without it the radio is drawn from its vector layers.
 */
const Radio = (() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  let serial = 0;

  function mk(n, attrs, kids) {
    for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined) n.setAttribute(k, String(v));
    for (const k of kids || []) if (k) n.append(k);
    return n;
  }
  const E = (tag, attrs, ...kids) => mk(document.createElementNS(NS, tag), attrs, kids);
  const H = (tag, attrs) => mk(document.createElement(tag), attrs);
  const hex = (c) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const alpha = (c) => (c.length === 9 ? parseInt(c.slice(7, 9), 16) / 255 : 1);
  const rgb = (a) => `rgb(${a.map(v => Math.round(v)).join(',')})`;
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const clampDeg = (v, a, b) => Math.max(a, Math.min(b, v));

  /** The dial's faces (§2.6: League Gothic and Jost, OFL, subset), added once a radio is first drawn, never with the
      shell; the service worker keeps them after that. */
  let fontsAdded = false;
  function dialFonts() {
    if (fontsAdded || typeof FontFace === 'undefined' || !document.fonts) return;
    fontsAdded = true;
    for (const [family, file, weight] of [['Dial Gothic', 'league-gothic-dial', '400'], ['Dial Geometric', 'jost-dial', '500']]) {
      const f = new FontFace(family, `url(${new URL(`fonts/${file}.woff2`, document.baseURI)})`, { weight, display: 'block' });
      document.fonts.add(f);
      f.load().catch(() => {});
    }
  }

  /** The drawing: static body, live parts, and the references `update` moves. */
  function view(data, id, opt) {
    dialFonts();
    const R = data.radios[id];
    const [W, Hh] = R.viewBox;
    const pre = `rd${++serial}-`;
    const plain = !!opt.contrast;
    const defs = E('defs');
    const svg = E('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'radio-art', 'aria-hidden': 'true', focusable: 'false' }, defs);
    const live = { knobs: {}, buttons: {} };
    const shapes = {};
    let nDef = 0;
    const def = (node) => { node.setAttribute('id', `${pre}${++nDef}`); defs.append(node); return `url(#${pre}${nDef})`; };
    const blurs = {};
    const blur = (s) => blurs[s] || (blurs[s] = def(E('filter', { x: '-30%', y: '-30%', width: '160%', height: '160%' }, E('feGaussianBlur', { stdDeviation: s }))));

    const tint = (c, ag) => (ag && ag.amount ? mix(hex(c), hex(ag.tint), ag.amount) : hex(c));
    const stops = (list, ag) => list.map(([o, c]) => E('stop', { offset: o, 'stop-color': rgb(tint(c, ag)), 'stop-opacity': alpha(c) }));
    function lin(angle, list, aging) {
      const a = (angle * Math.PI) / 180, dx = Math.sin(a) / 2, dy = -Math.cos(a) / 2;
      return def(E('linearGradient', { x1: 0.5 - dx, y1: 0.5 - dy, x2: 0.5 + dx, y2: 0.5 + dy }, ...stops(list, aging)));
    }
    const radial = (c, r, list, aging) => def(E('radialGradient', { cx: c[0], cy: c[1], r }, ...stops(list, aging)));
    function fillOf(m) {
      if (!m) return '#000';
      // A light overlay (every stop translucent, as light-falloff) is lighting, not a surface: Increase Contrast drops it.
      if (plain && m.gradient && m.gradient.stops.every(([, c]) => alpha(c) < 1)) return 'none';
      const g = plain ? null : m.gradient;
      if (!g) return rgb(tint(m.base, m.aging));
      return g.kind === 'radial' ? radial(g.center, g.r, g.stops, m.aging) : lin(g.angleDeg, g.stops, m.aging);
    }
    function sheenFill(s) {
      if (s.kind === 'spot') return radial(s.center, s.r, [[0, '#ffffff'], [1, '#ffffff00']]);
      return lin(s.angleDeg, [[Math.max(0, s.at - s.width), '#ffffff00'], [s.at, '#ffffff'], [Math.min(1, s.at + s.width), '#ffffff00']]);
    }
    const list = (x) => (x ? (Array.isArray(x) ? x : [x]) : []);
    /** A sheen: a band or spot, or a crescent (the shape less a copy moved by `offset`, a curved reflection). */
    function gloss(l, s) {
      if (s.kind !== 'crescent') return shape(l, { fill: sheenFill(s), opacity: s.opacity });
      const [x, y, w, h] = bbox(l);
      const m = def(E('mask', { maskUnits: 'userSpaceOnUse', x: x - w, y: y - h, width: 3 * w, height: 3 * h },
        shape(l, { fill: '#fff' }), shape(l, { fill: '#000', transform: `translate(${s.offset[0] * w} ${s.offset[1] * h})`, filter: s.soft ? blur(s.soft) : null })));
      return shape(l, { fill: lin(s.angleDeg, [[0, '#ffffff'], [s.at, '#ffffff00']]), opacity: s.opacity, mask: m });
    }
    const pats = {};
    function pattern(t, grain) {
      const g = grain || {};
      const sh = g.shift || [0, 0];
      const key = `${t.tile}|${t.scale}|${g.angleDeg || 0}|${g.mirror ? 1 : 0}|${sh}`;
      if (pats[key]) return pats[key];
      const tx = data.textures[t.tile];
      const w = tx.w * t.scale, h = tx.h * t.scale;
      const tr = `translate(${sh[0]} ${sh[1]}) rotate(${g.angleDeg || 0})${g.mirror ? ` scale(-1 1)` : ''}`;
      return (pats[key] = def(E('pattern', { patternUnits: 'userSpaceOnUse', width: w, height: h, patternTransform: tr },
        E('image', { href: `${opt.tiles}${t.tile}.png`, width: w, height: h, preserveAspectRatio: 'none' }))));
    }
    /** The bare geometry of a layer as a fresh element. */
    function shape(l, attrs) {
      const a = { ...(attrs || {}) };
      if (l.d) return E('path', { d: l.d, 'fill-rule': l.kind === 'fretwork' ? 'evenodd' : null, ...a });
      if (l.rx !== undefined && l.cx !== undefined) return E('ellipse', { cx: l.cx, cy: l.cy, rx: l.rx, ry: l.ry, ...a });
      return E('rect', { x: l.x, y: l.y, width: l.w, height: l.h, rx: l.rx || 0, ...a });
    }
    const clips = {};
    const clipOf = (l, key) => clips[key] || (clips[key] = def(E('clipPath', {}, shape(l, { 'clip-rule': 'evenodd' }))));
    function bevel(g, l, b, key) {
      const clip = clipOf(l, key);
      const s = b.inset ? -1 : 1;
      const cw = Math.max(1.5, b.w * 0.3);
      // A soft roll of light, then the molding's crisp edges: a light line where it turns to the light, a dark
      // line where it turns away, and an optional thin specular line just inside the lit edge.
      const line = (col, op, w, off, bl) => shape(l, { fill: 'none', stroke: col, 'stroke-width': w, 'stroke-opacity': op, transform: `translate(${off} ${off})`, filter: bl ? blur(bl) : null });
      g.append(E('g', { 'clip-path': clip },
        line('#fff', b.hi * 0.75, b.w, s * b.w * 0.55, b.w / 3), line('#000', b.lo * 0.75, b.w, -s * b.w * 0.55, b.w / 3),
        line('#fff', Math.min(1, b.hi * 1.3), cw, s * cw / 2), line('#000', Math.min(1, b.lo * 1.2), cw, -s * cw / 2),
        b.spec ? line('#fff', b.spec, Math.max(1, cw * 0.5), s * (cw + b.w * 0.25)) : null));
    }
    function bbox(l) {
      if (l.cx !== undefined) return [l.cx - l.rx, l.cy - l.ry, 2 * l.rx, 2 * l.ry];
      if (l.d) {
        const n = l.d.match(/-?\d+(\.\d+)?/g).map(Number);
        const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
        return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
      }
      return [l.x, l.y, l.w, l.h];
    }
    /** A painted surface: gradient, texture, sheen, wear, bevel, and the dim of a dark room. */
    function surface(l, key, ctx) {
      const g = E('g', { opacity: l.opacity !== undefined ? l.opacity : null });
      const m = data.materials[l.material];
      g.append(shape(l, { fill: fillOf(m) }));
      for (const tx of plain || !m ? [] : list(m.texture)) {
        const t = shape(l, { fill: pattern(tx, l.grain), opacity: tx.opacity });
        t.style.mixBlendMode = tx.blend;
        g.append(t);
      }
      for (const s of plain || !m ? [] : list(m.sheen)) g.append(gloss(l, s));
      for (const w of (!plain && l.wear) || []) {
        if (w.kind === 'edge') {
          g.append(E('g', { 'clip-path': clipOf(l, key) }, shape(l, { fill: 'none', stroke: '#f6dcae', 'stroke-width': w.width * 2, 'stroke-opacity': w.strength, filter: blur(w.width / 2) })));
        } else if (w.kind === 'fade') {
          g.append(shape(l, { fill: lin(180, [[0, '#f0dcb4'], [w.from, '#f0dcb400']]), opacity: w.strength }));
        } else if (w.kind === 'ring' && ctx && ctx[w.around]) {
          const c = ctx[w.around];
          const rr = c.r + w.width;
          g.append(E('circle', { cx: c.at[0], cy: c.at[1], r: rr, 'clip-path': clipOf(l, key), opacity: w.strength,
            fill: radial([0.5, 0.5], 0.5, [[c.r / rr * 0.9, '#f6dcae00'], [c.r / rr * 1.05, '#f6dcae'], [1, '#f6dcae00']]) }));
        }
      }
      if (l.bevel) bevel(g, l, l.bevel, key);
      const amb = l.dark && l.dark.ambient;
      if (opt.dark && amb && amb < 1) g.append(shape(l, { fill: l.dark.tint || '#000', opacity: 1 - amb }));
      return g;
    }

    const ctlById = Object.fromEntries(R.controls.map(c => [c.id, c]));
    function layer(l, i, parent, ctx) {
      const el = layer0(l, i, parent, ctx);
      return l.clip && shapes[l.clip] ? E('g', { 'clip-path': clipOf(shapes[l.clip], `c-${l.clip}`) }, el) : el;
    }
    function layer0(l, i, parent, ctx) {
      const key = `${parent}-${l.id}-${i}`;
      if (l.kind === 'shadow') {
        const [dx, dy] = l.offset || [0, 0];
        return E('path', { d: l.d, fill: '#000', opacity: l.opacity, filter: blur(l.blur), transform: `translate(${dx} ${dy})` });
      }
      if (l.kind === 'group') return E('g', { opacity: l.opacity }, ...l.layers.map((x, j) => layer(x, j, key, ctx)));
      if (l.kind === 'glass') {
        const g = E('g');
        if (l.material && !plain) g.append(shape(l, { fill: fillOf(data.materials[l.material]) }));
        for (const s of plain ? [] : list(l.highlight)) g.append(gloss(l, s));
        if (l.bevel) bevel(g, l, l.bevel, key);
        return g;
      }
      if (l.kind === 'fretwork') {
        const g = E('g');
        const cloth = R.layers.find(x => x.id === l.cloth);
        g.append(E('g', { 'clip-path': clipOf(cloth, `cloth-${key}`) },
          E('path', { d: l.d, 'fill-rule': 'evenodd', fill: '#000', opacity: 0.6, filter: blur(5), transform: 'translate(5 9)' })));
        g.append(surface(l, key, ctx));
        return g;
      }
      if (l.kind === 'lamp') return lamp(l);
      if (l.kind === 'part') { const pg = partGroup(data.parts[l.part], l.r / 100, l.r / 100); (pg.rots || []).forEach(g => g.setAttribute('transform', `rotate(${l.deg || 0})`)); return E('g', { transform: `translate(${l.at[0]} ${l.at[1]})` }, pg); }
      if (l.kind === 'scale') return scale(l);
      const s = surface(l, key, ctx);
      shapes[l.id] = l;
      return s;
    }

    function lamp(l) {
      const m = data.materials['lamp-warm'];
      const glow = opt.dark ? data.numbers.darkGlow : 1;
      const g = E('g', { class: 'rx-lamp', opacity: 0 });
      const spill = shapes[l.spill];
      if (spill) {
        const [x, y, w, h] = bbox(spill);
        const cx = (l.at[0] - x) / w, cy = (l.at[1] - y) / h;
        g.append(shape(spill, { fill: def(E('radialGradient', { cx, cy, r: Math.max(0.6, (l.r * 2.4) / Math.max(w, h)) },
          ...stops([[0, '#fff4c8'], [0.3, '#ffd57e'], [0.75, '#f0a040a0'], [1, '#9a5418c0']]))), opacity: 0.85 }));
      }
      if (!plain) {
        const hc = shapes[l.halo.clip];
        const halo = E('circle', { cx: l.at[0], cy: l.at[1], r: l.halo.r, opacity: Math.min(1, 0.5 * glow), 'clip-path': hc ? clipOf(hc, 'halo') : null,
          fill: radial([0.5, 0.5], 0.5, [[0, m.base], [0.35, m.base + '66'], [1, m.base + '00']]) });
        halo.style.mixBlendMode = 'screen';
        g.append(halo);
      }
      live.lamp = g;
      return g;
    }

    function scale(l) {
      const g = E('g', { class: 'rx-scale' });
      live.scaleL = l;
      live.marks = E('g', { class: 'rx-print' });
      // §2.6 rule 4: on a rendered ground the ink is multiplied in, softened and flaked like aged print; never under
      // Increase Contrast (rule 8)
      if (opt.sprites && !plain) {
        live.marks.setAttribute('filter', def(E('filter', { x: '-5%', y: '-5%', width: '110%', height: '110%' },
          E('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 0.4, result: 'soft' }),
          E('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.6, numOctaves: 2, seed: 1931, result: 'n' }),
          E('feComponentTransfer', { in: 'n', result: 'flakes' }, E('feFuncA', { type: 'linear', slope: -14, intercept: 9.6 })),
          E('feComposite', { in: 'soft', in2: 'flakes', operator: 'in' }))));
        // Multiply only darkens: cream fill engraved into a black panel (the battery set, the transistor) would vanish,
        // so a light ink on a dark face is laid on as it is (§2.6 rule 6).
        const sum = (m) => hex(data.materials[m].base).reduce((a, v) => a + v, 0);
        if (sum(l.ink) < sum(l.face || 'dial-face')) live.marks.style.mixBlendMode = 'multiply';
      }
      const faceL = hex(data.materials[l.face || 'dial-face'].base).reduce((a, v) => a + v, 0);
      const ink = plain ? (faceL < 383 ? '#fff' : '#000') : rgb(hex(data.materials[l.ink].base));
      live.ink = ink;
      g.append(live.marks);
      const nd = l.needle;
      const nm = nd.material && data.materials[nd.material];
      const ncol = plain ? ink : rgb(hex(nm ? nm.base : data.materials[l.ink].base));
      let needle;
      if (l.shape === 'arc') {
        needle = E('g', { class: 'rx-needle' },
          E('rect', { x: nd.pivot[0] - nd.width / 2, y: nd.pivot[1] - nd.len, width: nd.width, height: nd.len, rx: nd.width / 2, fill: ncol }),
          nd.hub ? E('circle', { cx: nd.pivot[0], cy: nd.pivot[1], r: nd.hub, fill: ncol }) : null);
      } else {
        needle = E('g', { class: 'rx-needle' },
          E('rect', { x: l.from[0] - nd.width / 2, y: nd.y - nd.len / 2, width: nd.width, height: nd.len, rx: nd.width / 2, fill: ncol }));
      }
      live.needle = needle;
      g.append(needle);
      return g;
    }
    function scalePoint(l, t, rr) {
      if (l.shape === 'line') return [l.from[0] + (l.to[0] - l.from[0]) * t, l.from[1] + (l.to[1] - l.from[1]) * t];
      const a = ((l.fromDeg + (l.toDeg - l.fromDeg) * t) * Math.PI) / 180;
      return [l.c[0] + rr * Math.sin(a), l.c[1] - rr * Math.cos(a)];
    }
    function drawMarks(marks) {
      const l = live.scaleL;
      const key = JSON.stringify(marks);
      if (key === live.marksKey) return;
      live.marksKey = key;
      const kids = [];
      const printed = typeof RadioCore !== 'undefined' && RadioCore.dialLabels ? RadioCore.dialLabels(data, id, marks) : null;
      if (printed) {
        for (const m of marks) {
          if (l.shape === 'line') { const [x, y] = scalePoint(l, m.at); kids.push(E('rect', { x: x - 1.5, y: y - l.tick, width: 3, height: l.tick, fill: live.ink })); continue; }
          const [x0, y0] = scalePoint(l, m.at, l.r);
          const [x1, y1] = scalePoint(l, m.at, l.r + l.tick);
          kids.push(E('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: live.ink, 'stroke-width': 3, 'stroke-linecap': 'round' }));
        }
        // §2.6: numerals upright on their ticks, dial names along the arc, tracked wide, sized in the radio's units
        for (const t of printed) {
          const track = /^\d+$/.test(t.text) ? 0.06 : 0.12;
          kids.push(E('text', { x: t.x, y: t.y + t.h / 2, dx: (track * l.size) / 2, 'text-anchor': 'middle', 'font-size': l.size,
            'letter-spacing': `${track}em`, fill: live.ink, class: t.font === 'dial-geo' ? 'rx-dial-geo' : 'rx-dial',
            transform: t.rot ? `rotate(${t.rot} ${t.x} ${t.y})` : null }, document.createTextNode(t.text)));
        }
        live.marks.replaceChildren(...kids);
        return;
      }
      for (const m of marks) {
        if (l.shape === 'line') {
          const [x, y] = scalePoint(l, m.at);
          kids.push(E('rect', { x: x - 1.5, y: y - l.tick, width: 3, height: l.tick, fill: live.ink }));
          if (m.text) kids.push(E('text', { x, y: y + l.textDy, 'text-anchor': 'middle', 'font-size': l.size, fill: live.ink, class: `rx-t rx-${l.font}` }, document.createTextNode(m.text)));
        } else {
          const [x0, y0] = scalePoint(l, m.at, l.r);
          const [x1, y1] = scalePoint(l, m.at, l.r + l.tick);
          kids.push(E('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: live.ink, 'stroke-width': 3, 'stroke-linecap': 'round' }));
          if (m.text) {
            const [x, y] = scalePoint(l, m.at, l.textR);
            kids.push(E('text', { x, y: y + l.size * 0.36, 'text-anchor': 'middle', 'font-size': l.size, fill: live.ink, class: `rx-t rx-${l.font}` }, document.createTextNode(m.text)));
          }
        }
      }
      live.marks.replaceChildren(...kids);
    }

    function partGroup(p, scaleX, scaleY) {
      const g = E('g');
      let rot = null;
      p.layers.forEach((l, i) => {
        const el = layer(l, i, `part-${p === data.parts ? '' : i}`, null);
        if (l.fixed) { g.append(el); rot = null; return; }
        if (!rot) { rot = E('g', { class: 'rx-rot' }); g.append(rot); (g.rots || (g.rots = [])).push(rot); }
        rot.append(el);
      });
      g.setAttribute('transform', `scale(${scaleX} ${scaleY})`);
      return g;
    }
    /** A control drawn over the drawing. Over a rendered body (§2.9, radios-art-v3) the fixed parts are already in the
        render: a button draws only its press (no button-down sprite exists), the eye only its green sector, the clock
        only its hands. */
    function control(c) {
      const at = E('g', { transform: `translate(${c.at[0]} ${c.at[1]})` });
      const p = data.parts[c.part];
      const onBody = !!art;
      if (c.kind === 'knob' || c.kind === 'thumbwheel' || c.kind === 'toggle') {
        const pg = c.r ? partGroup(p, c.r / 100, c.r / 100) : partGroup(p, c.w / 200, c.h / 200);
        at.append(pg);
        live.knobs[c.id] = pg.rots || [];
      } else if (c.kind === 'button') {
        const inner = E('g', { class: 'rx-btn' });
        if (!onBody) inner.append(partGroup(p, c.w / 100, c.h / 100));
        const shade = E('rect', { x: -c.w / 2, y: -c.h / 2, width: c.w, height: c.h, rx: 8, fill: '#000', opacity: 0 });
        inner.append(shade);
        at.append(inner);
        live.buttons[c.id] = { inner, shade, onBody };
      } else if (c.kind === 'eye') {
        const s = c.r / 100;
        if (!onBody) at.append(partGroup(p, s, s));
        const fan = E('g', { transform: `scale(${s})` });
        const green = data.materials['eye-green'];
        const glowC = E('circle', { r: 72, fill: fillOf(green) });
        const wedge = E('path', { fill: '#03160a' });
        fan.append(...[glowC, wedge, E('circle', { r: 24, fill: '#0b0a08' }),
          onBody ? null : E('circle', { r: 72, fill: radial([0.35, 0.3], 0.4, [[0, '#ffffff'], [1, '#ffffff00']]), opacity: 0.25 })].filter(Boolean));
        at.append(fan);
        live.eye = { glowC, wedge };
      } else if (c.kind === 'clock') {
        const s = c.r / 100;
        if (!onBody) at.append(partGroup(p, s, s));
        const hm = c.hands;
        const col = rgb(hex(data.materials[hm.material].base));
        const hand = (h) => E('g', { class: 'rx-hand' }, E('rect', { x: -h.w / 2, y: -h.len, width: h.w, height: h.len + h.w * 1.5, rx: h.w / 2, fill: col, filter: blur(1) }));
        const hh = hand(hm.hour), mm = hand(hm.minute), sh = hand(hm.hour), sm = hand(hm.minute);
        at.append(...[E('g', { transform: 'translate(3 5)', opacity: 0.25 }, sh, sm), hh, mm,
          E('circle', { r: 10, fill: col }),
          onBody ? null : E('circle', { r: 90 * s, fill: radial([0.32, 0.26], 0.45, [[0, '#ffffff'], [1, '#ffffff00']]), opacity: 0.45 })].filter(Boolean));
        live.hands = [[hh, sh], [mm, sm]];
      }
      return at;
    }

    const art = opt.sprites || null;
    if (art) drawSprites();
    else {
      R.layers.forEach((l, i) => svg.append(layer(l, i, 'r', ctlById)));
      for (const c of R.controls) svg.append(control(c));
    }

    /** The rendered layers (§2.9): body, dial ground unlit and lit, the printed scale and needle, glass, escutcheon,
        glow, knobs. In dark mode every layer but the lamp's light is dimmed as the room is (§7.3). */
    function drawSprites() {
      for (const l of R.layers) if (l.d) shapes[l.id] = l;
      const dim = opt.dark && !plain ? def(E('filter', { 'color-interpolation-filters': 'sRGB' },
        E('feComponentTransfer', {}, ...['R', 'G', 'B'].map(ch => E(`feFunc${ch}`, { type: 'linear', slope: 0.82 }))))) : null;
      const img = (L, x, y, filter) => E('image', { href: `${art.base}${art.width}/${L.file}.webp`, x, y, width: L.box[2], height: L.box[3],
        preserveAspectRatio: 'none', decoding: 'async', filter });
      const sc = R.layers.find(l => l.kind === 'scale');
      live.lamps = [];
      // A set with no glow layer has no lamp (the battery set, the transistor): its dial-lit is the unlit ground again,
      // so it is not stacked and nothing on it is lit.
      const lampless = !art.layout.layers.some(l => l.id === 'glow');
      for (const L of art.layout.layers) {
        const [bx, by] = L.box;
        if (lampless && L.id === 'dial-lit') { /* the scale still goes on here, below */ }
        else if (L.role === 'knob') {
          const c = R.controls.find(x => x.id === L.control);
          if (!c) continue;
          const rot = E('g', { class: 'rx-rot' }, img(L, bx - c.at[0], by - c.at[1], dim));
          svg.append(E('g', { transform: `translate(${c.at[0]} ${c.at[1]})` }, rot));
          live.knobs[c.id] = [rot];
        } else if (L.id === 'dial-lit' || L.id === 'glow') {
          const g = E('g', { class: 'rx-lamp', opacity: 0 }, img(L, bx, by, null));
          if (L.blend === 'screen') g.style.mixBlendMode = 'screen';
          g.dataset.gain = L.id === 'glow' && opt.dark ? data.numbers.darkGlow : 1;
          live.lamps.push(g);
          svg.append(g);
        } else {
          const el = img(L, bx, by, L.blend === 'screen' ? null : dim);
          if (L.blend === 'screen') el.style.mixBlendMode = 'screen';
          svg.append(el);
        }
        // §2.6 rule 5: ground, scale, needle, then the glass and escutcheon over them
        if (L.id === 'dial-lit' && sc) svg.append(layer(sc, 0, 'r', ctlById));
      }
      for (const c of R.controls) if (!live.knobs[c.id]) svg.append(control(c));
    }

    // The real controls, laid over the drawing in `controls` order (§5.1).
    const box = H('div', { class: 'radio-set', 'data-radio': id });
    box.style.setProperty('--ar', `${W} / ${Hh}`);
    box.append(svg);
    const overlay = H('div', { class: 'radio-controls' });
    box.append(overlay);
    const els = {};
    let spec = null, state = null;
    for (const c of R.controls) {
      const n = H(c.kind === 'button' ? 'button' : 'div', { class: `rx-ctl rx-${c.kind}`, 'data-id': c.id });
      if (c.kind === 'button') n.type = 'button';
      const hw = c.w || 2 * (c.hitR || c.r);
      for (const [k, v] of [['x', c.at[0] / W * 100 + '%'], ['y', c.at[1] / Hh * 100 + '%'], ['w', hw / W * 100 + 'cqw'], ['h', (c.h || hw) / W * 100 + 'cqw']]) n.style.setProperty(`--${k}`, v);
      overlay.append(n);
      els[c.id] = n;
    }

    function setRole(c, o) {
      const n = els[c.id];
      if ((n.hidden = o.role === 'trim')) return;
      const volSlider = c.verb === 'power-volume' && o.label === 'Power and volume' && o.role === 'control';
      if (c.kind === 'eye' || c.kind === 'clock' || o.role === 'readout') {
        n.setAttribute('role', 'img');
        n.removeAttribute('tabindex');
        let vt = o.valueText;
        if (c.kind === 'clock' && state && state.clock) vt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(2000, 0, 1, state.clock.h, state.clock.m));
        n.setAttribute('aria-label', vt ? `${o.label}: ${vt}` : o.label);
        ['aria-valuenow', 'aria-valuemin', 'aria-valuemax', 'aria-valuetext', 'aria-pressed', 'aria-checked'].forEach(a => n.removeAttribute(a));
        return;
      }
      n.tabIndex = 0;
      n.setAttribute('aria-label', o.label);
      if ((c.verb === 'power-volume' && !volSlider) || c.verb === 'power') {
        n.setAttribute('role', 'button');
        n.setAttribute('aria-pressed', String(o.detent === 'on'));
        n.removeAttribute('aria-valuetext');
        return;
      }
      if (c.verb === 'band' || c.verb === 'tone') {
        n.setAttribute('role', 'radiogroup');
        if (!n.firstChild) for (const d of c.detents) {
          const r = H('span', { role: 'radio', class: 'sr-only', 'data-value': d.value });
          r.textContent = d.value[0].toUpperCase() + d.value.slice(1);
          n.append(r);
        }
        n.removeAttribute('tabindex');
        [...n.children].forEach(r => { const on = r.dataset.value === o.detent; r.setAttribute('aria-checked', String(on)); r.tabIndex = on ? 0 : -1; });
        return;
      }
      n.setAttribute('role', 'slider');
      let min = 0, max = 100, now = 0;
      if (c.verb === 'power-volume') now = o.detent === 'off' ? 0 : Math.round((o.value ?? 1) * 100);
      else if (c.verb === 'tune' && o.label === 'Station') { max = state.stations.length - 1; now = o.value ?? 0; }
      else if (c.verb === 'tune') { max = Math.round(state.duration || 0); now = Math.round(o.value || 0); }
      else if (c.verb === 'sleep') { max = c.detents.length - 1; now = Math.max(0, c.detents.findIndex(d => d.value === o.detent)); }
      n.setAttribute('aria-valuemin', min);
      n.setAttribute('aria-valuemax', max);
      n.setAttribute('aria-valuenow', now);
      n.setAttribute('aria-valuetext', o.valueText || '');
    }

    let dragging = null;
    function update(sp, st) {
      spec = sp; state = st;
      const fade = opt.reduce ? 0 : sp.lamp.fadeMs;
      for (const g of live.lamps || (live.lamp ? [live.lamp] : [])) {
        g.style.transition = `opacity ${fade}ms ease-out`;
        g.style.opacity = Math.min(1, sp.lamp.level * Number(g.dataset.gain || 1));
      }
      drawMarks(sp.scale.marks);
      if (!(dragging && dragging.c.verb === 'tune')) moveNeedle(sp.needle);
      for (const c of R.controls) {
        if (c.kind === 'button') {
          const b = sp.buttons[c.id];
          const n = els[c.id];
          n.hidden = b.role === 'trim';
          n.setAttribute('aria-label', c.index === 0 && b.text === 'Dial' ? 'This episode' : b.text || '');
          n.setAttribute('aria-pressed', String(b.down));
          n.disabled = b.role === 'readout';
          const lb = live.buttons[c.id];
          lb.inner.setAttribute('transform', b.down && !lb.onBody ? 'translate(0 7)' : '');
          lb.shade.setAttribute('opacity', b.down ? (lb.onBody ? 0.38 : 0.16) : 0);
          continue;
        }
        const o = sp.controls[c.id];
        setRole(c, o);
        if (c.kind !== 'eye' && c.kind !== 'clock' && !(dragging && dragging.c === c)) turn(c, o.deg);
      }
      if (live.eye && sp.eye) {
        const w = sp.eye.wedgeDeg / 2, r = 72;
        const p = (d) => [r * Math.sin((d * Math.PI) / 180), -r * Math.cos((d * Math.PI) / 180)].map(v => v.toFixed(1)).join(' ');
        live.eye.wedge.setAttribute('d', `M 0 0 L ${p(-w)} Q ${p(0).replace(/(\S+) (\S+)/, (_, x, y) => `${x * 1.3} ${y * 1.3}`)} ${p(w)} Z`);
        live.eye.glowC.setAttribute('opacity', sp.eye.on ? 1 : 0.14);
      }
      if (live.hands) {
        for (const g of live.hands[0]) g.setAttribute('transform', `rotate(${sp.clockHands.hourDeg})`);
        for (const g of live.hands[1]) g.setAttribute('transform', `rotate(${sp.clockHands.minuteDeg})`);
      }
    }
    function turn(c, deg) { for (const g of live.knobs[c.id] || []) g.setAttribute('transform', `rotate(${deg})`); }
    function moveNeedle(t) {
      const l = live.scaleL;
      if (l.shape === 'arc') live.needle.setAttribute('transform', `rotate(${l.fromDeg + (l.toDeg - l.fromDeg) * t} ${l.needle.pivot[0]} ${l.needle.pivot[1]})`);
      else live.needle.setAttribute('transform', `translate(${(l.to[0] - l.from[0]) * t} 0)`);
    }

    // ---- Input (§5.1): rotary or vertical drag with detents, taps, keys, the wheel.
    const act = (verb, value) => opt.act({ verb, value });
    const ctlOf = (n) => n && R.controls.find(c => c.id === n.dataset.id);
    function nearest(ev, drawn = false) {
      const rect = svg.getBoundingClientRect();
      const k = rect.width / W;
      const x = (ev.clientX - rect.left) / k, y = (ev.clientY - rect.top) / k;
      let best = null;
      for (const c of R.controls) {
        const n = els[c.id];
        if (n.hidden || n.getAttribute('role') === 'img') continue;
        const hit = Math.max((c.kind === 'button' ? Math.max(c.w, c.h) / 2 : c.hitR || c.r), drawn ? 0 : 22 / k);
        const d = Math.hypot(x - c.at[0], y - c.at[1]);
        if (c.kind === 'button' ? (Math.abs(x - c.at[0]) <= Math.max(c.w / 2, 22 / k) && Math.abs(y - c.at[1]) <= Math.max(c.h / 2, 22 / k)) : d <= hit) {
          if (!best || d < best.d) best = { c, d };
        }
      }
      return { c: best && best.c, x, y, k };
    }
    function scaleAt(x, y) {
      const l = live.scaleL;
      if (l.shape === 'line') {
        if (Math.abs(y - l.from[1]) > 70 || x < l.from[0] - 30 || x > l.to[0] + 30) return null;
        return Math.max(0, Math.min(1, (x - l.from[0]) / (l.to[0] - l.from[0])));
      }
      const d = Math.hypot(x - l.c[0], y - l.c[1]);
      if (Math.abs(d - l.r) > 80) return null;
      const a = (Math.atan2(x - l.c[0], -(y - l.c[1])) * 180) / Math.PI;
      if (a < l.fromDeg - 8 || a > l.toDeg + 8) return null;
      return Math.max(0, Math.min(1, (a - l.fromDeg) / (l.toDeg - l.fromDeg)));
    }
    function tuneTo(t, commit, slow) {
      if (spec.scale.band === 'stations') {
        const marks = spec.scale.marks;
        let i = 0;
        marks.forEach((m, j) => { if (Math.abs(m.at - t) < Math.abs(marks[i].at - t)) i = j; });
        if (commit) act('station', i); else moveNeedle(marks[i].at);
        return marks[i].at;
      }
      const dur = state.duration || 0;
      let s = t * dur;
      if (!slow) s = Math.round(s / 60) * 60;
      s = Math.max(0, Math.min(dur, s));
      moveNeedle(dur ? s / dur : 0);
      if (commit) { opt.preview(null); act('seek', s); } else opt.preview(s);
      return dur ? s / dur : 0;
    }
    const detentNear = (c, deg) => c.detents.reduce((b, d) => (Math.abs(d.deg - deg) < Math.abs(b.deg - deg) ? d : b));
    function setDeg(c, deg, commit, slow) {
      const o = spec.controls[c.id];
      if (c.verb === 'tune') {
        const turns = 360 * (c.turns || 1);
        const t = Math.max(0, Math.min(1, deg / turns));
        tuneTo(t, commit, slow);
        turn(c, clampDeg(deg, 0, turns));
        return clampDeg(deg, 0, turns);
      }
      if (c.verb === 'power') {
        const off = c.detents.find(d => d.value === 'off').deg, on = c.detents.find(d => d.value === 'on').deg;
        const nowOn = Math.abs(deg - on) < Math.abs(deg - off);
        turn(c, nowOn ? on : off);
        if (commit && nowOn !== (o.detent === 'on')) act('toggle');
        return deg;
      }
      if (c.verb === 'power-volume') {
        const off = c.detents.find(d => d.value === 'off').deg;
        const on = c.detents.find(d => d.value === 'on').deg;
        const d = clampDeg(deg, off, c.range.toDeg);
        const wasOn = o.detent === 'on';
        const nowOn = d > (off + on) / 2;
        if (o.label !== 'Power and volume') { turn(c, nowOn ? on : off); if (commit && nowOn !== wasOn) act('toggle'); return d; }
        turn(c, d);
        if (nowOn !== (dragging ? dragging.on : wasOn)) { if (dragging) dragging.on = nowOn; act('toggle'); }
        if (nowOn && d >= c.range.fromDeg) act('volume', (d - c.range.fromDeg) / (c.range.toDeg - c.range.fromDeg));
        return d;
      }
      const lo = Math.min(...c.detents.map(x => x.deg)), hi = Math.max(...c.detents.map(x => x.deg));
      const d = clampDeg(deg, lo, hi);
      const near = detentNear(c, d);
      turn(c, commit ? near.deg : d);
      if (commit && near.value !== o.detent) commitDetent(c, near.value);
      return d;
    }
    function commitDetent(c, v) {
      if (c.verb === 'band') act('band', v);
      else if (c.verb === 'tone') act('level', v === 'on');
      else if (c.verb === 'sleep') act('sleep', v);
    }
    function step(c, dir, big) {
      const o = spec.controls[c.id];
      if (c.verb === 'power') { if ((dir > 0) !== (o.detent === 'on')) act('toggle'); return; }
      if (c.verb === 'power-volume') {
        if (o.label !== 'Power and volume') return;
        if (o.detent === 'off') { if (dir > 0) act('toggle'); return; }
        const v = (o.value ?? 1) + dir * data.numbers.volumeStep;
        if (v < 0.001 && dir < 0 && (o.value ?? 1) <= data.numbers.volumeStep + 1e-9) { act('toggle'); return; }
        act('volume', Math.max(0, Math.min(1, v)));
      } else if (c.verb === 'tune') {
        if (spec.scale.band === 'stations') act('station', Math.max(0, Math.min(state.stations.length - 1, (o.value ?? -1) + dir)));
        else act('seek', Math.max(0, Math.min(state.duration || 0, (state.position || 0) + dir * (big ? 60 : 30))));
      } else if (c.detents) {
        const i = c.detents.findIndex(d => d.value === o.detent);
        const j = Math.max(0, Math.min(c.detents.length - 1, i + dir));
        if (j !== i) commitDetent(c, c.detents[j].value);
      }
    }
    function tap(c) {
      const o = spec.controls[c.id];
      if (c.kind === 'button') { act('preset', c.index); return; }
      if (c.verb === 'power-volume' || c.verb === 'power') act('toggle');
      else if (c.verb === 'band' || c.verb === 'tone') commitDetent(c, c.detents.find(d => d.value !== o.detent).value);
      else if (c.verb === 'sleep') step(c, 1);
    }

    box.addEventListener('pointerdown', (ev) => {
      if (!spec || ev.button > 0) return;
      const hit = nearest(ev);
      if (!hit.c) {
        const t = scaleAt(hit.x, hit.y);
        const tc = R.controls.find(c => c.verb === 'tune');
        if (t !== null && spec.controls[tc.id].role === 'control') { ev.preventDefault(); tuneTo(t, true, true); }
        return;
      }
      ev.preventDefault();
      const c = hit.c;
      if (els[c.id].tabIndex === 0) els[c.id].focus({ preventScroll: true });
      box.setPointerCapture(ev.pointerId);
      const o = c.kind === 'button' ? null : spec.controls[c.id];
      dragging = { c, x0: ev.clientX, y0: ev.clientY, t0: ev.timeStamp, deg: o ? o.deg : 0, mode: null, moved: false,
                   a0: null, k: hit.k, on: o && o.detent === 'on', last: ev.timeStamp, lastY: ev.clientY, lastX: ev.clientX };
    });
    box.addEventListener('pointermove', (ev) => {
      const d = dragging;
      if (!d || d.c.kind === 'button') return;
      const dx = ev.clientX - d.x0, dy = ev.clientY - d.y0;
      if (!d.moved && Math.hypot(dx, dy) < 5) return;
      const c = d.c;
      const rect = svg.getBoundingClientRect();
      const cx = rect.left + c.at[0] * d.k, cy = rect.top + c.at[1] * d.k;
      const ang = (Math.atan2(ev.clientX - cx, -(ev.clientY - cy)) * 180) / Math.PI;
      if (!d.moved) {
        d.moved = true;
        const far = Math.hypot(ev.clientX - cx, ev.clientY - cy) > c.r * d.k * 0.3;
        d.mode = c.kind === 'knob' && far && Math.abs(dx) > Math.abs(dy) * 0.6 ? 'rotary' : 'vertical';
        d.a0 = ang; d.base = d.deg;
      }
      let deg;
      if (d.mode === 'rotary') {
        let delta = ang - d.a0;
        if (delta > 180) delta -= 360; else if (delta < -180) delta += 360;
        d.base += delta; d.a0 = ang; deg = d.base;
      } else deg = d.deg - dy * (360 / 200);
      const dt = Math.max(1, ev.timeStamp - d.last);
      const speed = (Math.hypot(ev.clientX - d.lastX, ev.clientY - d.lastY) / dt) * 1000;
      d.last = ev.timeStamp; d.lastX = ev.clientX; d.lastY = ev.clientY;
      d.cur = setDeg(c, deg, false, speed < data.numbers.slowDragPtS);
      d.slow = speed < data.numbers.slowDragPtS;
    });
    const end = (ev) => {
      const d = dragging;
      if (!d) return;
      dragging = null;
      try { box.releasePointerCapture(ev.pointerId); } catch { /* already released */ }
      if (ev.type === 'pointercancel') { opt.preview(null); if (spec && state) update(spec, state); return; }
      if (!d.moved) tap(d.c);
      else setDeg(d.c, d.cur ?? d.deg, true, d.slow);
    };
    box.addEventListener('pointerup', end);
    box.addEventListener('pointercancel', end);
    box.addEventListener('keydown', (ev) => {
      const c = ctlOf(ev.target.closest('.rx-ctl'));
      if (!c || !spec || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const k = ev.key;
      let done = true;
      if (c.kind === 'button') done = false;
      else if (k === 'ArrowRight' || k === 'ArrowUp') step(c, 1);
      else if (k === 'ArrowLeft' || k === 'ArrowDown') step(c, -1);
      else if (k === 'PageUp') step(c, 1, true);
      else if (k === 'PageDown') step(c, -1, true);
      else if (k === 'Home') step(c, -1e6);
      else if (k === 'End') step(c, 1e6);
      else if ((k === ' ' || k === 'Enter') && /^power/.test(c.verb)) act('toggle');
      else if (k === ' ' || k === 'Enter') { /* nothing on other controls (§5.1) */ }
      else done = false;
      if (done) { ev.preventDefault(); ev.stopPropagation(); }
    });
    box.addEventListener('click', (ev) => {
      const n = ev.target.closest('button.rx-ctl');
      if (n && ev.detail === 0) { const c = ctlOf(n); if (c) act('preset', c.index); }
    });
    let wheeledAt = 0;
    box.addEventListener('wheel', (ev) => {
      const hit = nearest(ev, true);
      const c = hit.c;
      if (!c || c.kind === 'button' || !spec) return;
      ev.preventDefault();
      if (Math.abs(ev.deltaY) < 1) return;
      if (ev.timeStamp - wheeledAt < 150) return;
      wheeledAt = ev.timeStamp;
      step(c, ev.deltaY < 0 ? 1 : -1);
    }, { passive: false });

    return { el: box, update, destroy: () => box.remove() };
  }

  return { view };
})();
if (typeof module !== 'undefined') module.exports = Radio;
