/**
 * The microphone check (PLAYS-DESIGN §4.3, Decision 097): once a page load, at the first press that opens
 * the microphone, for every production, the studio, a reading's Record mode and the sound board. It shows
 * the input's name, a moving level, and the way on; the room's floor is taken from what it hears.
 *
 * Nothing here is stored: the answer and the floor are numbers in memory until the page is left, and the
 * samples are never held. It comes back when the input changed, when the microphone was refused, or when
 * the performer asks (the studio's Microphone row).
 */
const MicCheck = (() => {
  'use strict';
  const C = PlaysCore;
  const FRAME_SECONDS = 0.02;
  const READY_FRAMES = 50;
  const SILENT_FRAMES = 150;

  function create() {
    let live = null;
    let key = null;
    const k = {
      checked: false,
      /** True, false, or null while nobody has been asked (the room and the sound board do not ask). */
      headphones: null,
      floor: 0,
      /** The input chosen in the check, for the next time the microphone opens. */
      inputId: null,
      levels: [], ready: false, silent: false, ask: true, label: '', inputs: [], current: '',
      onView: null,
      hear: () => {},
    };
    const keyOf = (audio) => (audio && audio.inputKey) || null;
    const show = () => { if (k.onView) k.onView(); };

    k.needed = (ask = true, audio = null) => !k.checked || (ask && k.headphones === null) || (!!audio && keyOf(audio) !== key);
    k.reset = () => { k.checked = false; k.headphones = null; k.floor = 0; key = null; };

    function listen(run) {
      const audio = run.audio;
      const size = Math.max(1, Math.round(audio.sampleRate * FRAME_SECONDS));
      let sum = 0, n = 0, count = 0, moved = false;
      run.frames = [];
      k.levels = [];
      k.ready = false;
      k.silent = false;
      k.label = audio.label || '';
      k.current = audio.inputId || '';
      k.hear = (chunk) => {
        if (live !== run || run.frames.length === undefined) return;
        const before = count;
        for (let i = 0; i < chunk.length; i++) {
          sum += chunk[i] * chunk[i];
          if (++n < size) continue;
          const rms = Math.sqrt(sum / size);
          sum = 0; n = 0; count += 1;
          run.frames.push(rms);
          if (run.frames.length > C.ROOM_FLOOR_FRAMES) run.frames.shift();
          if (rms > C.MIN_THRESHOLD) moved = true;
          k.levels.push(Math.min(1, rms * 12));
          if (k.levels.length > 48) k.levels.shift();
        }
        if (count === before) return;
        k.ready = moved && count >= READY_FRAMES;
        k.silent = !moved && count >= SILENT_FRAMES;
        show();
      };
      const hear = k.hear;
      audio.beginCapture((chunk) => hear(chunk), false);
    }

    /** Takes the dock until it is answered (true) or the session ends (false). */
    k.run = (audio, { ask = true } = {}) => {
      k.cancel();
      return new Promise((resolve) => {
        const run = live = { audio, resolve, frames: [] };
        k.ask = ask;
        k.inputs = [];
        listen(run);
        if (audio.inputs) audio.inputs().then((list) => { if (live === run) { k.inputs = list; show(); } }).catch(() => {});
        show();
      });
    };

    function finish(done) {
      const run = live;
      live = null;
      if (!run) return;
      run.audio.endCapture();
      run.resolve(done);
    }

    /** The way on: refused until the meter has moved. `headphones` is null where nobody is asked. */
    k.answer = (headphones = null) => {
      if (!live || !k.ready) return false;
      k.floor = C.roomFloor(live.frames);
      if (headphones !== null) k.headphones = headphones;
      key = keyOf(live.audio);
      k.checked = true;
      finish(true);
      return true;
    };
    k.cancel = () => finish(false);

    /** Another input from the browser's list: the check starts over on it. */
    k.choose = async (id) => {
      const run = live;
      if (!run || !run.audio.useInput) return;
      try {
        await run.audio.useInput(id);
        k.inputId = id;
      } catch (e) {
        console.error('microphone', e);
      }
      if (live === run) { listen(run); show(); }
    };

    k.view = () => view(k);
    return k;
  }

  function view(k) {
    const h = (tag, cls, text) => {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    };
    const box = h('div', 'st-gate mc');
    const name = h('div', 'mc-in');
    const bars = Array.from({ length: 40 }, () => h('i'));
    const meter = h('div', 'pl-meter st-meter mc-meter');
    meter.setAttribute('aria-hidden', 'true');
    meter.append(...bars);
    const way = (text, cls, answer) => {
      const b = h('button', `btn ${cls}`.trim(), text);
      b.type = 'button';
      b.onclick = () => k.answer(answer);
      return b;
    };
    const askWays = () => [way('Headphones on', 'mc-way', true), way('No headphones', 'mc-way', false)];
    const onlyWay = () => [way('Start recording', 'btn-record mc-way', null)];
    let ways = [];
    let asked = null;
    const go = h('div', 'mc-go');
    const none = h('p', 'caption refusal', 'No sound from this microphone.');
    none.setAttribute('role', 'alert');
    // Why the way on waits (PLAYS-DESIGN §2.16 rule 5): said until the meter has moved, unless the silence refusal stands.
    const wait = h('p', 'caption mc-wait', 'Say a few words.');
    box.append(name, meter, wait, none, go);

    let drawn = null;
    function paintName() {
      const sig = JSON.stringify([k.label, k.inputs, k.current]);
      if (sig === drawn) return;
      drawn = sig;
      if (k.inputs.length < 2) { name.replaceChildren(h('span', 'body-strong mc-name', k.label || 'Microphone')); return; }
      const pick = h('select', 'mc-pick');
      pick.setAttribute('aria-label', 'Microphone');
      const listed = k.inputs.some(d => d.id === k.current);
      const options = listed ? k.inputs : [{ id: '', label: k.label || 'Microphone' }, ...k.inputs];
      for (const d of options) {
        const o = h('option', '', d.label || 'Microphone');
        o.value = d.id;
        o.selected = d.id === (listed ? k.current : '');
        pick.append(o);
      }
      pick.onchange = () => { if (pick.value) k.choose(pick.value); };
      name.replaceChildren(pick);
    }
    function paint() {
      paintName();
      if (asked !== k.ask) { asked = k.ask; ways = k.ask ? askWays() : onlyWay(); go.replaceChildren(...ways); }
      for (const b of ways) b.disabled = !k.ready;
      none.hidden = !k.silent;
      wait.hidden = !!k.ready || !!k.silent;
      const shown = k.levels.slice(-bars.length);
      bars.forEach((b, i) => { const v = shown[i - (bars.length - shown.length)]; b.style.height = `${Math.max(3, Math.round(22 * (v || 0)))}px`; });
    }
    k.onView = paint;
    paint();
    return box;
  }

  return Object.assign(create(), { create });
})();
