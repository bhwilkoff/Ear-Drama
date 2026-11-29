/**
 * The period radios' rules (Decision 093, RADIOS-DESIGN §3, §6), pure: no DOM, clock or chance. js/radio.js draws
 * what they decide; catalog/tests/golden/radio_spec.json holds JS, Swift and Kotlin to them. `data` is
 * design-radios.json, parsed.
 * pairRadio(data, item { year?, date?, held? { radio, year } }, prefs { on, pin, last }) -> { radio, year }: the pin,
 *   else a live session's held set, else the air year's row, else last, else the fallback; year is null unless the
 *   table chose, so no era is claimed.
 * radioSpec(data, radioId, state) -> what the drawing needs (§6.1), or null for a radio not in `set`.
 */
const RadioCore = (() => {
  'use strict';

  const DEAD = ['idle', 'paused', 'error'];
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const r2 = (v) => Math.round(v * 100) / 100;

  function yearOf(item) {
    if (item && Number.isInteger(item.year)) return item.year;
    const m = item && typeof item.date === 'string' && /^(\d{4})/.exec(item.date);
    return m ? Number(m[1]) : null;
  }

  function pairRadio(data, item, prefs) {
    const set = data.set;
    const p = prefs || {};
    if (p.pin && set.includes(p.pin)) return { radio: p.pin, year: null };
    if (item && item.held && set.includes(item.held.radio)) return { radio: item.held.radio, year: item.held.year ?? null };
    const y = yearOf(item);
    if (y !== null) {
      const row = data.pairing.rows.find(r => r.to === null || y <= r.to);
      if (row && set.includes(row.radio)) return { radio: row.radio, year: y };
    }
    if (p.last && set.includes(p.last)) return { radio: p.last, year: null };
    return { radio: data.pairing.fallback, year: null };
  }

  const detentDeg = (c, value) => { const d = (c.detents || []).find(x => x.value === value); return d ? d.deg : null; };
  const minutes = (n) => `${n} ${n === 1 ? 'minute' : 'minutes'}`;

  /** Units along a scale between two points (arc or line). */
  function scaleSpan(sc, a, b) {
    if (sc.shape === 'line') return Math.hypot(sc.to[0] - sc.from[0], sc.to[1] - sc.from[1]) * Math.abs(b - a);
    return sc.r * Math.abs(b - a) * Math.abs(sc.toDeg - sc.fromDeg) * Math.PI / 180;
  }

  /** Drops the text of a middle mark that would crowd its kept neighbors at the drawn size (§2.6). */
  function fitMarks(sc, marks, N) {
    const half = (t) => (t ? t.length * sc.size * N.charEm / 2 : 0);
    const pad = sc.size * N.labelGapEm;
    const out = marks.map(m => ({ at: r2(m.at), text: m.text }));
    if (out.length < 3) return out;
    const last = out[out.length - 1];
    let prev = out[0];
    for (let i = 1; i < out.length - 1; i++) {
      const m = out[i];
      const fitsPrev = scaleSpan(sc, prev.at, m.at) >= half(prev.text) + half(m.text) + pad;
      const fitsLast = scaleSpan(sc, m.at, last.at) >= half(m.text) + half(last.text) + pad;
      if (fitsPrev && fitsLast) prev = m; else m.text = null;
    }
    return out;
  }

  function episodeMarks(sc, duration, N) {
    if (!duration || duration <= 0) return [];
    const total = duration / 60;
    const step = N.minuteSteps.find(s => Math.floor(total / s) <= sc.maxMarks - 1) || N.minuteSteps[N.minuteSteps.length - 1];
    const marks = [];
    for (let k = 0; k * step <= total + 1e-9; k++) marks.push({ at: (k * step * 60) / duration, text: String(k * step) });
    return marks;
  }

  function stationMarks(stations) {
    const n = stations.length;
    return stations.map((name, i) => ({ at: n > 1 ? i / (n - 1) : 0, text: name }));
  }

  function radioSpec(data, radioId, state) {
    if (!data.set.includes(radioId)) return null;
    const R = data.radios[radioId];
    const N = data.numbers;
    const s = state;
    const caps = s.caps || {};
    const dead = DEAD.includes(s.phase);
    const hasBand = R.controls.some(c => c.verb === 'band');
    const stationsOK = Array.isArray(s.stations) && s.stations.length > 0;
    const sc = R.layers.find(l => l.kind === 'scale');

    // Live shows Stations (§4.3) unless a set with a switch is on Episode.
    let band = 'episode';
    if (stationsOK && (s.live ? !(hasBand && s.band === 'episode') : (hasBand && s.band === 'stations'))) band = 'stations';
    const marks = band === 'stations' ? stationMarks(s.stations) : episodeMarks(sc, s.duration, N);
    const fitted = fitMarks(sc, marks, N);
    let needle = 0;
    if (band === 'stations') needle = s.live && Number.isInteger(s.station) && fitted[s.station] ? fitted[s.station].at : 0;
    else if (s.duration > 0) needle = r2(clamp01((s.position || 0) / s.duration));

    // The lamp follows the real load and the sleep fade (§6.2).
    let lamp = 0;
    let fadeMs = N.lampFadeOffMs;
    if (s.phase === 'loading') { lamp = 0.15 + 0.85 * Math.min(1, (s.ahead || 0) / N.lampReadyS); fadeMs = N.lampFadeOnMs; }
    else if (s.phase === 'playing' || s.phase === 'buffering') { lamp = 1; fadeMs = N.lampFadeOnMs; }
    if (!dead && s.sleep && typeof s.sleep.fade === 'number') lamp *= s.sleep.fade;

    const eyeC = R.controls.find(c => c.kind === 'eye');
    let eye = null;
    let signal = 'None';
    if (eyeC) {
      if (dead) eye = { on: false, wedgeDeg: eyeC.maxDeg };
      else {
        let q;
        if (caps.remote) q = 1;
        else if (s.ahead === null || s.ahead === undefined || (s.phase === 'buffering' && !s.ahead)) q = 0;
        else q = Math.round(Math.min(1, s.ahead / N.eyeFullS) * (N.eyeSteps - 1)) / (N.eyeSteps - 1);
        eye = { on: true, wedgeDeg: r2(eyeC.minDeg + (eyeC.maxDeg - eyeC.minDeg) * (1 - q)) };
        signal = q >= 0.6 ? 'Strong' : q > 0 ? 'Weak' : 'None';
      }
    }

    const controls = {};
    const buttons = {};
    for (const c of R.controls) {
      const out = { deg: 0, detent: null, role: 'control', value: null, valueText: null, label: null };
      if (c.verb === 'power-volume' || c.verb === 'power') {
        const settable = c.verb === 'power-volume' && !!caps.volumeSettable && !caps.remote;
        out.label = settable ? 'Power and volume' : 'Power';
        if (dead) { out.deg = detentDeg(c, 'off'); out.detent = 'off'; out.value = 0; out.valueText = 'Off'; }
        else {
          out.detent = 'on';
          if (typeof s.volume === 'number' && c.range) {
            out.deg = r2(c.range.fromDeg + clamp01(s.volume) * (c.range.toDeg - c.range.fromDeg));
            out.value = r2(clamp01(s.volume));
            out.valueText = `On, volume ${Math.round(clamp01(s.volume) * 100)} percent`;
          } else { out.deg = detentDeg(c, 'on'); out.valueText = 'On'; }
        }
        if (caps.guest) out.role = 'readout';
      } else if (c.verb === 'tune') {
        const turn = 360 * (c.turns || 1);
        out.deg = r2(needle * turn);
        if (band === 'stations') {
          out.label = 'Station';
          out.value = s.live && Number.isInteger(s.station) ? s.station : null;
          out.valueText = out.value !== null ? s.stations[out.value] : 'No station';
          if (caps.guest) out.role = 'readout';
        } else {
          out.label = 'Position';
          if (s.live) { out.role = 'readout'; out.valueText = 'Live: follows the clock'; out.value = r2(s.position || 0); }
          else if (!(s.duration > 0)) out.role = 'trim';
          else {
            out.value = r2(s.position || 0);
            out.valueText = `${minutes(Math.floor((s.position || 0) / 60))} of ${Math.round(s.duration / 60)}`;
            if (caps.guest) out.role = 'readout';
          }
        }
      } else if (c.verb === 'band') {
        out.label = 'Band';
        out.detent = band;
        out.deg = detentDeg(c, band);
        out.value = band;
        out.valueText = band === 'stations' ? 'Stations' : 'Episode';
        if (!stationsOK) out.role = 'trim';
      } else if (c.verb === 'tone') {
        out.label = 'Level volume';
        if (s.level === null || s.level === undefined) { out.role = 'trim'; out.deg = detentDeg(c, 'off'); out.detent = 'off'; }
        else { out.detent = s.level ? 'on' : 'off'; out.deg = detentDeg(c, out.detent); out.value = !!s.level; out.valueText = s.level ? 'On' : 'Off'; }
      } else if (c.verb === 'sleep') {
        out.label = 'Sleep timer';
        const sl = s.sleep || { choice: 'off' };
        const choice = sl.choice === undefined ? 'off' : String(sl.choice);
        const off = detentDeg(c, 'off');
        out.detent = detentDeg(c, choice) === null ? 'off' : choice;
        out.value = out.detent;
        out.deg = detentDeg(c, out.detent);
        if (out.detent === 'off') out.valueText = 'Off';
        else if (out.detent === 'end') out.valueText = 'End of this episode';
        else {
          const total = Number(out.detent) * 60;
          const left = typeof sl.remaining === 'number' ? Math.max(0, Math.min(total, sl.remaining)) : total;
          out.deg = r2(off + (out.deg - off) * (left / total));
          out.valueText = `${minutes(Math.ceil(left / 60))} left`;
        }
        if (caps.guest) out.role = 'readout';
      } else if (c.kind === 'eye') {
        out.label = 'Signal';
        out.role = 'readout';
        out.deg = eye.wedgeDeg;
        out.value = signal;
        out.valueText = signal;
      } else if (c.kind === 'clock') {
        out.label = 'Clock';
        out.role = 'readout';
      } else if (c.kind === 'button') {
        const name = c.index === 0 ? 'Dial' : (stationsOK ? s.stations[c.index - 1] : undefined);
        const down = c.index === 0 ? !s.live : (s.live && s.station === c.index - 1);
        buttons[c.id] = { text: name === undefined ? null : name, down: !!down,
                          role: name === undefined ? 'trim' : caps.guest ? 'readout' : 'control' };
        continue;
      }
      controls[c.id] = out;
    }

    const clk = s.clock || { h: 0, m: 0 };
    const name = R.name;
    const base = / radio$/i.test(name) ? name : `${name} radio`;
    return {
      radio: radioId,
      label: Number.isInteger(s.year) ? `${base}, a set like those of ${s.year}` : base,
      lamp: { level: r2(lamp), fadeMs },
      eye,
      scale: { band, marks: fitted },
      needle,
      controls,
      buttons,
      clockHands: { hourDeg: r2((clk.h % 12) * 30 + clk.m * 0.5), minuteDeg: r2(clk.m * 6) },
    };
  }

  /** The menu (§8.1) and the stored keys' reading (§8.3). */
  function menu(data) {
    return [{ value: 'off', text: 'Off' }, { value: 'match', text: 'Match the air date' },
      ...data.set.map(id => ({ value: id, text: data.radios[id].name }))];
  }
  function choiceOf(prefs, data) {
    if (!prefs || !prefs.on) return 'off';
    return prefs.pin && (!data || data.set.includes(prefs.pin)) ? prefs.pin : 'match';
  }

  /* The dial's printing (§2.6), pure so tools/test_radio_scale_fit.mjs measures what js/radio.js draws. Advance
     widths in em of the glyphs a dial carries: League Gothic (`dial`) and Jost 500 (`dial-geo`), read from the
     subset fonts in fonts/. */
  const GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ &\'-.';
  const ADV = {
    dial: [354, 240, 363, 352, 351, 342, 342, 307, 340, 342, 389, 364, 358, 372, 327, 301, 363, 380, 188, 212, 375, 295, 484,
      395, 358, 352, 358, 357, 338, 332, 368, 362, 512, 374, 358, 316, 154, 423, 151, 217, 157],
    'dial-geo': [625, 474, 604, 576, 629, 597, 614, 556, 579, 614, 690, 601, 691, 701, 571, 521, 791, 744, 275, 276, 619, 481,
      843, 783, 803, 578, 820, 595, 579, 504, 656, 690, 1020, 608, 601, 575, 300, 706, 294, 215, 309],
  };
  const CAP = { dial: 0.735, 'dial-geo': 0.7 };
  const fontOf = (sc) => (sc.font === 'dial-geo' ? 'dial-geo' : 'dial');
  const isNumeral = (t) => /^\d+$/.test(t);
  /** A station's dial name: its first word in capitals ("Tonight in 1943" -> TONIGHT); numerals stay numerals. */
  function dialName(text) {
    const t = String(text ?? '').trim();
    if (isNumeral(t)) return t;
    return (t.split(/\s+/)[0] || '').toUpperCase().replace(/[^A-Z&'.-]/g, '');
  }
  const tracking = (t) => (isNumeral(t) ? 0.06 : 0.12);
  function labelWidth(t, font, size) {
    let em = 0;
    for (const ch of t) { const i = GLYPHS.indexOf(ch); em += i < 0 ? 0.5 : ADV[font][i] / 1000; }
    return (em + tracking(t) * Math.max(0, t.length - 1)) * size;
  }
  function pathPoints(d) {
    const tk = d.replace(/,/g, ' ').trim().split(/\s+/);
    const pts = [];
    let i = 0, p = [0, 0];
    const n = (k) => Number(tk[k]);
    while (i < tk.length) {
      const c = tk[i];
      if (c === 'M' || c === 'L') { p = [n(i + 1), n(i + 2)]; pts.push(p); i += 3; }
      else if (c === 'C') {
        const [a, b, e] = [[n(i + 1), n(i + 2)], [n(i + 3), n(i + 4)], [n(i + 5), n(i + 6)]];
        for (let k = 1; k <= 12; k++) { const t = k / 12, u = 1 - t; pts.push([0, 1].map(j => u * u * u * p[j] + 3 * u * u * t * a[j] + 3 * u * t * t * b[j] + t * t * t * e[j])); }
        p = e; i += 7;
      } else if (c === 'Q') {
        const [a, e] = [[n(i + 1), n(i + 2)], [n(i + 3), n(i + 4)]];
        for (let k = 1; k <= 12; k++) { const t = k / 12, u = 1 - t; pts.push([0, 1].map(j => u * u * p[j] + 2 * u * t * a[j] + t * t * e[j])); }
        p = e; i += 5;
      } else if (c === 'Z') { i += 1; if (i < tk.length) break; }
      else throw new Error(`path token ${c}`);
    }
    return pts;
  }
  /** The ground a scale is printed on: the last layer before it in the scale's `face` material (§2.6). */
  function bezelOf(R, sc) {
    const face = sc.face || 'dial-face';
    const i = R.layers.indexOf(sc);
    const l = R.layers.slice(0, i).reverse().find(x => x.material === face && (x.d || x.kind === 'ellipse'));
    if (!l) return null;
    if (l.kind === 'ellipse') return Array.from({ length: 72 }, (_, k) => [l.cx + l.rx * Math.cos(k * Math.PI / 36), l.cy + l.ry * Math.sin(k * Math.PI / 36)]);
    return pathPoints(l.d);
  }
  function scalePt(sc, t, rr) {
    if (sc.shape === 'line') return [sc.from[0] + (sc.to[0] - sc.from[0]) * t, sc.from[1] + (sc.to[1] - sc.from[1]) * t];
    const a = ((sc.fromDeg + (sc.toDeg - sc.fromDeg) * t) * Math.PI) / 180;
    return [sc.c[0] + rr * Math.sin(a), sc.c[1] - rr * Math.cos(a)];
  }
  /** A label's four corners in viewBox units. */
  function labelBox(l) {
    const a = (l.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), hw = l.w / 2, hh = l.h / 2;
    return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => [l.x + x * c - y * s, l.y + x * s + y * c]);
  }
  /** The quads a label covers: one box, or for a word set along an arc, short boxes each on its own tangent. */
  function labelQuads(l, inset = 0) {
    if (!l.arc) return [labelBox({ ...l, w: l.w + 2 * inset, h: l.h + 2 * inset })];
    const { c, r, a0, flip } = l.arc;
    const n = Math.max(2, Math.ceil(l.w / (l.h * 0.8)));
    const span = ((l.w + 2 * inset) / r) * (180 / Math.PI);
    return Array.from({ length: n }, (_, i) => {
      const a = a0 + ((i + 0.5) / n - 0.5) * span, rad = (a * Math.PI) / 180;
      return labelBox({ x: c[0] + r * Math.sin(rad), y: c[1] - r * Math.cos(rad), rot: flip ? a + 180 : a,
        w: (l.w + 2 * inset) / n + 0.01, h: l.h + 2 * inset });
    });
  }
  function inside(pt, poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  function segsMeet(p, q, r, s) {
    const d1 = cross(r, s, p), d2 = cross(r, s, q), d3 = cross(p, q, r), d4 = cross(p, q, s);
    return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0));
  }
  function boxesMeet(a, b) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (segsMeet(a[i], a[(i + 1) % 4], b[j], b[(j + 1) % 4])) return true;
    return inside(a[0], b) || inside(b[0], a);
  }
  /** A tick as a thin box (3 units wide, as drawn). */
  function tickOf(sc, at) {
    const [p, q] = sc.shape === 'line' ? (([x, y]) => [[x, y - sc.tick], [x, y]])(scalePt(sc, at)) : [scalePt(sc, at, sc.r), scalePt(sc, at, sc.r + sc.tick)];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = ((q[1] - p[1]) / L) * 1.5, ny = (-(q[0] - p[0]) / L) * 1.5;
    return [[p[0] + nx, p[1] + ny], [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny], [p[0] - nx, p[1] - ny]];
  }
  /** Where a label sits: numerals upright on their tick, words along an arc's tangent, upright on a line. */
  function placeLabel(sc, m, text) {
    const font = fontOf(sc);
    const w = labelWidth(text, font, sc.size), h = CAP[font] * sc.size;
    if (sc.shape === 'line') { const [x, y] = scalePt(sc, m.at); return { x, y: y + sc.textDy, rot: 0, w, h }; }
    const [x, y] = scalePt(sc, m.at, sc.textR);
    if (isNumeral(text)) return { x, y, rot: 0, w, h };
    const a0 = sc.fromDeg + (sc.toDeg - sc.fromDeg) * m.at;
    // a word on the lower half of a round dial reads the right way up, its tops toward the center
    const flip = Math.abs(a0) > 90;
    return { x, y, rot: flip ? a0 + 180 : a0, w, h, arc: { c: sc.c, r: sc.textR, a0, flip } };
  }
  /** Whether a placed label prints: inside its ground by `inset` and clear of every tick (rule 7). */
  function labelFits(sc, bezel, marks, l, inset) {
    if (bezel && !labelQuads(l, inset).every(q => q.every(p => inside(p, bezel)))) return false;
    const quads = labelQuads(l);
    return !marks.some(mk => { const t = tickOf(sc, mk.at); return quads.some(q => boxesMeet(q, t)); });
  }
  /** The labels a scale prints at its drawn size (§2.6): dial names, placed, dropped when they cross the ground's
      edge, a tick, or a kept neighbor. The first and last always print where they can: one that would cross the
      ground's edge slides along the scale toward the center until it fits; the last wins over its neighbor. */
  function dialLabels(data, radioId, marks) {
    const R = data.radios[radioId];
    const sc = R.layers.find(l => l.kind === 'scale');
    const bezel = bezelOf(R, sc);
    const out = [];
    const gap = sc.size * 0.3;
    marks.forEach((m, i) => {
      if (!m.text) return;
      const text = dialName(m.text);
      if (!text) return;
      let l = { at: m.at, text, ...placeLabel(sc, m, text), font: fontOf(sc) };
      const end = i === 0 || i === marks.length - 1;
      for (let k = 1; end && !labelFits(sc, bezel, marks, l, 2) && k <= 50; k++) {
        const at = m.at + (m.at < 0.5 ? 1 : -1) * k * 0.01;
        l = { at: m.at, text, ...placeLabel(sc, { at }, text), font: fontOf(sc) };
      }
      if (!labelFits(sc, bezel, marks, l, 2)) return;
      const prev = out[out.length - 1];
      if (prev && labelQuads(prev, gap / 2).some(a => labelQuads(l).some(b => boxesMeet(a, b)))) {
        if (i === marks.length - 1 && out.length > 1) out.pop(); else return;
      }
      out.push(l);
    });
    return out;
  }

  return { pairRadio, radioSpec, menu, choiceOf, yearOf, dialName, dialLabels, labelQuads, bezelOf, tickOf,
    KEYS: { on: 'ed.radio.on', pin: 'ed.radio.pin', last: 'ed.radio.last' } };
})();
if (typeof module !== 'undefined') module.exports = RadioCore;
