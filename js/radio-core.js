/**
 * The period radios' rules (Decision 093, docs/RADIOS-DESIGN.md §3 and §6), pure: no DOM, no clock, no chance.
 * js/radio.js draws what these decide; js/radio.test.js runs this file as shipped against
 * catalog/tests/golden/radio_spec.json, which Swift and Kotlin read too. `data` is design-radios.json, parsed.
 *
 * pairRadio(data, item, prefs) -> { radio, year }
 *   item  { year?, date?, held? }   year: an evening's or slot's year; date: 'YYYY[-MM[-DD]]'; held: { radio, year }
 *                                   while a live session holds its set (§3.3)
 *   prefs { on, pin, last }         pin wins; then a held live set; then the air year's row; then last; then fallback
 *   year is null whenever the set was not chosen by the table, so no era is claimed (§3.2).
 *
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

  /** The arc length (or straight length) between two points of a scale, in viewBox units. */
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

    // Which scale the dial shows: live is the Stations band's business (§4.3), unless a set with a switch has it on Episode.
    let band = 'episode';
    if (stationsOK && (s.live ? !(hasBand && s.band === 'episode') : (hasBand && s.band === 'stations'))) band = 'stations';
    const marks = band === 'stations' ? stationMarks(s.stations) : episodeMarks(sc, s.duration, N);
    const fitted = fitMarks(sc, marks, N);
    let needle = 0;
    if (band === 'stations') needle = s.live && Number.isInteger(s.station) && fitted[s.station] ? fitted[s.station].at : 0;
    else if (s.duration > 0) needle = r2(clamp01((s.position || 0) / s.duration));

    // The lamp follows the real load and the sleep fade; a paused set shows no glow (§6.2).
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
        const settable = !!caps.volumeSettable && !caps.remote;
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

  /** The Radio menu's choices in order (§8.1), and what the three stored keys mean for it (§8.3). */
  function menu(data) {
    return [{ value: 'off', text: 'Off' }, { value: 'match', text: 'Match the air date' },
      ...data.set.map(id => ({ value: id, text: data.radios[id].name }))];
  }
  function choiceOf(prefs, data) {
    if (!prefs || !prefs.on) return 'off';
    return prefs.pin && (!data || data.set.includes(prefs.pin)) ? prefs.pin : 'match';
  }

  return { pairRadio, radioSpec, menu, choiceOf, yearOf, KEYS: { on: 'ed.radio.on', pin: 'ed.radio.pin', last: 'ed.radio.last' } };
})();
if (typeof module !== 'undefined') module.exports = RadioCore;
