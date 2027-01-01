/**
 * One recording session's audio on the web (PLAYS-DESIGN §4.1, WEB-DESIGN
 * §4.10): one AudioContext, the microphone through an AudioWorklet tap
 * (js/plays-worklet.js), the earlier performers' takes played into the
 * headphones, and an OfflineAudioContext to bring a capture to 48 kHz.
 *
 * Nothing here stores anything: a capture is handed to the session as
 * { samples, sampleRate }, and only js/plays-store.js writes it. The device
 * voice never passes through here; it plays on its own (js/plays-voice.js).
 */
const LiveAudio = (() => {
  'use strict';
  const C = PlaysCore;

  function supported() {
    return typeof navigator !== 'undefined' && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
      && typeof AudioContext !== 'undefined' && typeof AudioWorkletNode !== 'undefined'
      && typeof OfflineAudioContext !== 'undefined';
  }

  function concat(chunks) {
    const n = chunks.reduce((s, c) => s + c.length, 0);
    const out = new Float32Array(n);
    let o = 0;
    for (const c of chunks) { out.set(c, o); o += c.length; }
    return out;
  }

  function create({ muted = false } = {}) {
    let ctx = null;
    let stream = null;
    let node = null;
    let capturing = null;
    let meter = null;
    let playing = null;
    let capture = 'aec';
    let track = null;
    let watch = null;
    let source = null;

    const ask = (inputId) => navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, autoGainControl: false, noiseSuppression: false, channelCount: 1,
               ...(inputId ? { deviceId: { ideal: inputId } } : {}) },
    });
    const unwatch = () => {
      if (watch && navigator.mediaDevices.removeEventListener) navigator.mediaDevices.removeEventListener('devicechange', watch);
      watch = null;
    };
    function attach(s) {
      unwatch();
      stream = s;
      track = stream.getAudioTracks()[0];
      if (track && track.addEventListener) {
        const mine = track;
        const lost = (why) => { if (track === mine && audio.onLost) audio.onLost(why); };
        track.addEventListener('ended', () => lost('ended'));
        track.addEventListener('mute', () => lost('mute'));
        // An unplugged input does not always end its track at once: ask again when the device list changes.
        watch = () => { if (mine.readyState === 'ended') lost('ended'); };
        if (navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', watch);
      }
      const settings = track && track.getSettings ? track.getSettings() : {};
      capture = settings.echoCancellation === false ? 'direct' : 'aec';
      inputId = settings.deviceId || '';
    }
    let inputId = '';

    const audio = {
      /** Called when the input dies: 'ended' (unplugged, revoked, taken) or 'mute' (the system silenced it). */
      onLost: null,
      /** False once the input has ended or is muted by the system. */
      live() { return !!track && track.readyState === 'live' && !track.muted; },

      get sampleRate() { return ctx ? ctx.sampleRate : C.TAKE_RATE; },
      /** "aec" when the browser's echo canceller processed the microphone, "direct" when it did not. */
      get capture() { return capture; },

      /** Asks for the microphone now, at the moment of recording (§2.3). The context is made
       *  before the first await so the press that started recording still counts as a gesture. */
      async start(wanted = null) {
        ctx = new AudioContext({ latencyHint: 'interactive' });
        const resumed = ctx.resume();
        attach(await ask(wanted));
        await resumed;
        await ctx.audioWorklet.addModule('js/plays-worklet.js');
        node = new AudioWorkletNode(ctx, 'ed-capture', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
        node.port.onmessage = (e) => {
          const chunk = e.data;
          if (capturing) { if (capturing.keep) capturing.chunks.push(chunk); capturing.onChunk(chunk); }
          if (meter) meter.feed(chunk);
        };
        source = ctx.createMediaStreamSource(stream);
        source.connect(node);
        node.connect(ctx.destination);
      },

      /** The input's name as the system gives it, and what tells one input from another (§4.3 rules 3 and 4). */
      get label() { return (track && track.label) || ''; },
      get inputKey() { return `${inputId}|${this.label}`; },
      get inputId() { return inputId; },
      /** The inputs the browser lists, once the microphone is allowed. */
      async inputs() {
        if (!navigator.mediaDevices.enumerateDevices) return [];
        const all = await navigator.mediaDevices.enumerateDevices();
        return all.filter(d => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications')
          .map(d => ({ id: d.deviceId, label: d.label }));
      },
      /** Another input, chosen in the check: the old one is let go only once the new one is open. */
      async useInput(id) {
        if (!ctx || !node) return;
        const next = await ask(id);
        const old = stream;
        if (source) source.disconnect();
        attach(next);
        source = ctx.createMediaStreamSource(stream);
        source.connect(node);
        if (old) old.getTracks().forEach(t => t.stop());
      },

      /** The speaker only, for a listen-through: no microphone is asked for. */
      async startPlayback() {
        if (!ctx) ctx = new AudioContext();
        await ctx.resume();
      },

      /** `keep` false hears without holding the samples (the microphone check keeps none). */
      beginCapture(onChunk, keep = true) { capturing = { chunks: [], onChunk, keep }; },
      endCapture() {
        const c = capturing;
        capturing = null;
        return { samples: concat(c ? c.chunks : []), sampleRate: this.sampleRate };
      },

      /** The bleed meter while the device voice reads: a count of loud frames, never the samples. */
      startMeter(threshold) { meter = new C.CueMeter(this.sampleRate, threshold); },
      stopMeter() { const m = meter; meter = null; return m ? m.fraction() : 0; },

      /** Plays an earlier performer's take (WAV bytes) into the headphones and waits for its end. */
      /* `gain` is linear: a listen-through gives the export's own (PlaysCore.gain). */
      playTake(bytes, gain = 1) {
        const { samples, sampleRate } = C.decodeWav(bytes);
        if (!ctx || !samples.length) return Promise.resolve();
        const buffer = ctx.createBuffer(1, samples.length, sampleRate);
        buffer.getChannelData(0).set(samples);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const g = ctx.createGain();
        g.gain.value = muted ? 0 : gain;
        src.connect(g);
        g.connect(ctx.destination);
        return new Promise((resolve) => {
          playing = { src, resolve };
          src.onended = () => { if (playing && playing.src === src) playing = null; resolve(); };
          src.start();
        });
      },

      stopPlayback() {
        if (!playing) return;
        const p = playing;
        playing = null;
        try { p.src.stop(); } catch { /* already stopped */ }
        p.resolve();
      },

      /** A capture at the take rate, 48 kHz (§4.2), resampled in memory. */
      async toTakeRate(cap) {
        if (cap.sampleRate === C.TAKE_RATE || !cap.samples.length) return cap;
        const frames = Math.max(1, Math.round(cap.samples.length * C.TAKE_RATE / cap.sampleRate));
        const off = new OfflineAudioContext(1, frames, C.TAKE_RATE);
        const buffer = off.createBuffer(1, cap.samples.length, cap.sampleRate);
        buffer.getChannelData(0).set(cap.samples);
        const src = off.createBufferSource();
        src.buffer = buffer;
        src.connect(off.destination);
        src.start();
        const out = await off.startRendering();
        return { samples: out.getChannelData(0).slice(), sampleRate: C.TAKE_RATE };
      },

      stop() {
        this.stopPlayback();
        capturing = null;
        meter = null;
        unwatch();
        track = null;
        if (source) source.disconnect();
        source = null;
        if (stream) stream.getTracks().forEach(t => t.stop());
        stream = null;
        if (node) { node.port.onmessage = null; node.disconnect(); }
        node = null;
        if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {});
        ctx = null;
      },
    };
    return audio;
  }

  /** The page's polite live region (index.html): what a screen reader is told while recording. */
  const ANNOUNCER = 'announcer';
  function announce(text, doc = document) {
    const live = doc.getElementById(ANNOUNCER);
    if (!live) return false;
    live.textContent = '';
    live.textContent = text;
    return true;
  }

  /**
   * What a recording surface owes the page around it (PLAYS-DESIGN §4.7 rules 4 and 5): the screen stays awake while
   * `active()`, leaving the page while `open()` (the microphone on a take) calls `leave()` so the capture so
   * far is written, and the browser asks before the tab closes on an open microphone. `sync()` after each change.
   */
  function guard({ active, open, leave }, win = window, doc = document, nav = navigator) {
    let lock = null;
    let asking = false;
    let off = false;
    async function sync() {
      const want = !off && active() && doc.visibilityState === 'visible';
      if (want && !lock && !asking && nav.wakeLock && nav.wakeLock.request) {
        asking = true;
        try {
          const l = await nav.wakeLock.request('screen');
          l.addEventListener('release', () => { if (lock === l) lock = null; });
          lock = l;
        } catch { /* refused (battery saver, policy): the screen may dim */ }
        asking = false;
        if (off || !active()) sync();
      } else if (!want && lock) {
        const l = lock;
        lock = null;
        l.release().catch(() => {});
      }
    }
    const away = () => { if (open()) leave(); };
    const seen = () => { if (doc.visibilityState === 'hidden') away(); sync(); };
    const ask = (e) => { if (open()) { e.preventDefault(); e.returnValue = ''; } };
    win.addEventListener('pagehide', away);
    doc.addEventListener('visibilitychange', seen);
    win.addEventListener('beforeunload', ask);
    return {
      sync,
      release() {
        off = true;
        win.removeEventListener('pagehide', away);
        doc.removeEventListener('visibilitychange', seen);
        win.removeEventListener('beforeunload', ask);
        sync();
      },
    };
  }

  /** The browser's mix renderer for PlaysCore.renderMix. */
  const offlineContext = (channels, frames, rate) => new OfflineAudioContext(channels, frames, rate);

  return { supported, create, offlineContext, ANNOUNCER, announce, guard };
})();
