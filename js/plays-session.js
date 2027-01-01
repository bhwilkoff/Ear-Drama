/**
 * One performer recording one part (PLAYS-DESIGN §2.3-2.4) in one of the three modes
 * of owner ruling 4 (Run through, Line by line, Step), the web's mirror of apple/Core/Plays/RecordingSession.swift: the microphone
 * check once a page load (js/mic-check.js, §4.3), then for each line the cue before it (an earlier performer's take
 * where one exists, the device voice live where not; shown and not played without headphones), then the microphone
 * until the line ends or the performer presses Stop. Only that window is kept, and a
 * capture with no onset keeps nothing (`notice`: "silent"). An input that dies ends the
 * take, keeps what it heard, and fails the session ("stopped"); nothing reopens by itself.
 *
 * Every device is passed in (store, audio, voice, sleep, announce), so the
 * tests run the shipped session against fakes that play and record nothing.
 */
const RecordingSession = (() => {
  'use strict';
  const C = PlaysCore;

  /* One microphone a device (PLAYS-DESIGN §2.13 rule 3): one session a tab, and one tab at a time through
     a Web Lock. A second lock, named for the part, is how another tab learns which part holds it. */
  const MIC = 'ed-microphone';
  let holder = null;
  const lockManager = () => (typeof navigator !== 'undefined' && navigator.locks) || null;
  let letGo = Promise.resolve();
  /** Resolves to `{ free, gone }` once the lock is held (`gone` settles when it is released), or null when another holds it. */
  const heldLock = (locks, name) => new Promise((resolve) => {
    let free;
    const gone = locks.request(name, { ifAvailable: true }, (lock) => {
      if (!lock) { resolve(null); return undefined; }
      return new Promise((f) => { free = f; resolve({ free: () => free(), gone: () => gone }); });
    }).catch(() => resolve(null));
  });
  /** Null when `s` now holds the microphone; else the part that does ('' when another tab's part is unknown). */
  async function claim(s) {
    if (holder && holder.session !== s) return holder.session.part;
    if (holder) return null;
    const mine = holder = { session: s, locks: [] };
    const locks = lockManager();
    if (!locks) return null;
    await letGo;
    const got = await heldLock(locks, MIC);
    if (!got) {
      if (holder === mine) holder = null;
      const q = await locks.query().catch(() => null);
      const named = ((q && q.held) || []).find(l => l.name.startsWith(`${MIC}:`));
      return named ? named.name.slice(MIC.length + 1) : '';
    }
    mine.locks.push(got);
    const name = await heldLock(locks, `${MIC}:${s.part}`);
    if (name) mine.locks.push(name);
    if (holder !== mine) unlock(mine);
    return null;
  }
  function unlock(mine) {
    const all = mine.locks.splice(0);
    all.forEach(l => l.free());
    letGo = Promise.all([letGo, ...all.map(l => l.gone())]).then(() => {}, () => {});
  }
  function release(s) {
    if (!holder || holder.session !== s) return;
    const mine = holder;
    holder = null;
    unlock(mine);
  }

  function create({ production, script, part, store, audio, voice, check = MicCheck,
                    sleep = (ms) => new Promise(r => setTimeout(r, ms)),
                    announce = async () => {}, onChange = () => {} }) {
    let detector = null;
    let checking = false;
    let finishListening = null;
    let ended = false;
    let runToken = 0;
    let cancelled = false;
    let lost = false;
    let overrunAt = Infinity;

    const s = {
      phase: { kind: 'idle' },
      production,
      script,
      part,
      lines: C.linesFor(script, part),
      /** The device voice's speed, adjustable (§7). */
      standInRate: 1,
      started: false,
      lastTakeBleed: false,
      /** Run through, Line by line, or Step (owner ruling 4); only what follows a take differs. */
      mode: 'step',
      /** The run on screen (Run through): its first line and the takes it made. */
      run: null,
      /** The microphone's recent loudness (0..1), newest last, for the level meter while a line records. */
      levels: [],
      onLevel: null,
      /** Why the last take ended with nothing, or ended early: "silent", "stopped", "hidden" (C.micRefusal), or null. */
      notice: null,
      /** True once the open line has run past twice its expected length: the surface points at Stop. */
      overrun: false,
      /** Without headphones: the cue lines of the line being recorded, shown and not played (§4.3 rule 7). */
      cue: [],
      /** A second observer of every phase (the reader's studio follows the line heard, PLAYS-DESIGN §2.9). */
      onPhase: null,
    };

    const set = (phase) => { if (phase.kind !== 'cue') cancelled = false; s.phase = phase; if (s.onPhase) s.onPhase(s); onChange(s); };
    s.isBusy = () => ['check', 'cue', 'listening'].includes(s.phase.kind);

    /** Changes the store's current record, never a stale copy. */
    function mutate(change) {
      const latest = store.production(s.production.id) || s.production;
      s.production = change(latest);
      store.update(s.production);
      s.production = store.production(s.production.id) || s.production;
    }

    function level(chunk) {
      s.levels.push(Math.min(1, C.rms(chunk) * 12));
      if (s.levels.length > 48) s.levels.splice(0, s.levels.length - 48);
      if (s.onLevel) s.onLevel(s.levels);
    }

    function hear(chunk) {
      if (!finishListening || !detector) return;
      level(chunk);
      const event = detector.feed(chunk);
      const rate = detector.sampleRate;
      if ((event && event.type === 'end') || detector.position >= C.TAKE_MAX_SECONDS * rate) { stop(); return; }
      if (!s.overrun && detector.onset !== null && detector.position - detector.onset >= overrunAt * rate) {
        s.overrun = true;
        announce('Press Stop when you finish.');
        onChange(s);
      }
    }

    function stop() {
      const done = finishListening;
      finishListening = null;
      if (done) done();
    }

    /** The session without its microphone: failed, and begun again only by the performer. */
    function drop() {
      lost = false;
      if (checking) check.cancel();
      voice.cancel();
      audio.stop();
      s.started = false;
      s.run = null;
      release(s);
      set({ kind: 'failed', reason: 'stopped' });
    }

    /** The input died (its track ended or was muted): an open take ends and keeps what it heard, then the session fails. */
    function lose() {
      if (ended || !s.started || lost) return;
      lost = true;
      runToken += 1;
      if (finishListening) stop(); else drop();
    }

    /** The check in the dock (§4.3): resolves true when it was answered. */
    async function runCheck(ask) {
      checking = true;
      set({ kind: 'check' });
      const done = await check.run(audio, { ask });
      checking = false;
      if (ended || !s.started) return false;
      set({ kind: 'idle' });
      return done;
    }

    /** Opens the microphone; the first time in a page load the check follows. Resolves true when the check ran. */
    s.begin = async ({ ask = true } = {}) => {
      if (s.started || ended) return false;
      s.notice = null;
      const busy = await claim(s);
      if (busy !== null) { set({ kind: 'failed', reason: 'busy', part: busy }); return false; }
      audio.onLost = (why) => {
        if (why === 'ended') check.reset();
        if (why !== 'mute' || s.phase.kind === 'listening') lose();
      };
      try {
        await audio.start(check.inputId);
      } catch (e) {
        audio.stop();
        release(s);
        check.reset();
        set({ kind: 'failed', reason: (e && e.name) || 'Error' });
        return false;
      }
      if (ended) { audio.stop(); release(s); return false; }
      s.started = true;
      s.levels = [];
      if (!check.needed(ask, audio)) { set({ kind: 'idle' }); return false; }
      return runCheck(ask);
    };

    /** The studio's Microphone row: the check again, on request (§4.3 rule 4). */
    s.checkAgain = async () => {
      if (ended || s.isBusy() || s.run) return;
      check.reset();
      if (!s.started) await s.begin();
      else await runCheck(true);
    };

    /** Plays cue lines (a human take where one exists, the device voice live where not); what each was. */
    async function playCues(cues, threshold, live = () => !ended && !cancelled && s.started) {
      const heard = {};
      let bleed = false;
      for (const cue of cues) {
        if (!live()) break;
        const t = C.usableTake(s.production, cue.id);
        if (t) {
          set({ kind: 'cue', run: !!s.run, lineID: cue.id, deviceVoice: false });
          await audio.playTake(await store.readTake(s.production.id, t.file));
          heard[cue.id] = t.id;
        } else {
          set({ kind: 'cue', run: !!s.run, lineID: cue.id, deviceVoice: true });
          audio.startMeter(threshold);
          const read = await voice.speak(C.spokenText(cue), C.linePart(cue), s.standInRate);
          const loud = audio.stopMeter();
          if (read) {
            heard[cue.id] = C.STANDIN;
            if (loud >= C.BLEED_LOUD_FRACTION) bleed = true;
          }
        }
      }
      return { heard, bleed };
    }

    /** Opens the microphone on a line until it ends (or Stop), and keeps the line window as a new take. */
    async function listenAndKeep(lineID, heard, bleed, over = {}) {
      await announce();
      if (ended || !s.started) return null;
      if (audio.live && !audio.live()) { lose(); return null; }
      s.levels = [];
      s.notice = null;
      s.overrun = false;
      overrunAt = (over.part || part) === C.SOUND ? Infinity : C.lineOverrunSeconds(script.lines.find(l => l.id === lineID));
      set({ kind: 'listening', run: !!s.run, lineID });
      detector = new C.LineEndDetector(audio.sampleRate, check.floor);
      await new Promise((resolve) => {
        finishListening = resolve;
        audio.beginCapture(hear);
      });
      const cap = audio.endCapture();
      const onset = detector.onset;
      const [from, to] = C.lineWindow(onset, detector.end, cap.samples.length, cap.sampleRate);
      detector = null;
      s.overrun = false;
      if (ended) return null;
      // A dead input is never a take; sound with no onset is kept whole (§4.7 rule 2).
      const dead = onset === null && C.rms(cap.samples) < C.DEAD_INPUT_RMS;
      const kept = { samples: dead ? cap.samples.subarray(0, 0) : cap.samples.subarray(from, to), sampleRate: cap.sampleRate };
      if (!kept.samples.length) {
        if (!s.notice) s.notice = lost ? 'stopped' : 'silent';
        if (lost) drop();
        return null;
      }
      let fault = null;
      const work = (async () => {
        const atRate = await audio.toTakeRate(kept);
        const file = await store.writeTake(atRate, s.production, lineID);
        let take = {
          id: C.uuid(), lineID, part: over.part || part, file, created: C.now(), frames: atRate.samples.length,
          sampleRate: atRate.sampleRate, capture: over.capture || audio.capture, heard,
          peak: C.samplePeak(atRate.samples), bleed,
        };
        const loudness = C.integratedLoudness(atRate.samples, atRate.sampleRate);
        if (loudness !== null) take.loudness = loudness;
        // A performed cue may be soft on purpose (§4.7 rule 8). Clipping is counted on what was captured.
        if (take.part !== C.SOUND) fault = C.takeFault(loudness, C.clippedRuns(kept.samples));
        const onto = over.onto;
        if (onto) {
          // Another voice laid on the line's take (§2.9 rule 11a): the sum is the take, each voice's file stays.
          take = await summed([...C.voicesIn(onto), { file, bleed }], {
            ...take, part: onto.part, heard: { ...onto.heard, ...heard }, capture: onto.capture === 'room' ? 'room' : take.capture,
          }, atRate.samples);
        }
        mutate(p => (over.keep ? over.keep(p, take) : onto ? C.replaceTake(p, onto.id, take) : C.addTake(p, take)));
        if (onto && onto.layers) await store.removeTakeFiles(s.production.id, [onto.file]);
        s.lastTakeBleed = bleed;
        return take;
      })();
      if (store.trackTake) store.trackTake(s.production.id, work);
      try {
        const take = await work;
        if (lost) drop();
        else if (fault && !s.notice) s.notice = fault;
        return take;
      } catch (e) {
        console.error('take', e);
        if (lost) drop(); else set({ kind: 'failed', reason: 'save' });
        return null;
      }
    }

    async function samplesOf(file) { return C.decodeWav(await store.readTake(s.production.id, file)).samples; }

    /** `voices` as one take on `base`: written as a new file, or the one voice left, under `base`'s fields. */
    async function summed(voices, base, last = null) {
      const arrays = [];
      for (const [i, v] of voices.entries()) arrays.push(last && i === voices.length - 1 ? last : await samplesOf(v.file));
      const mix = voices.length > 1 ? C.sumVoices(arrays) : arrays[0];
      const file = voices.length > 1 ? await store.writeTake({ samples: mix, sampleRate: base.sampleRate }, s.production, base.lineID) : voices[0].file;
      const take = { ...base, file, frames: mix.length, peak: C.samplePeak(mix), bleed: voices.some(v => v.bleed) };
      const loudness = C.integratedLoudness(mix, base.sampleRate);
      if (loudness === null) delete take.loudness; else take.loudness = loudness;
      if (voices.length > 1) take.layers = voices; else delete take.layers;
      return take;
    }

    /** The line's chosen take when a voice may be laid on it or taken off: a group part's, with the studio at rest. */
    function crowdTake(lineID) {
      const t = C.chosenTake(s.production, lineID);
      return t && C.isGroupPart(t.part) && !s.run && !s.isBusy() && !adding && !ended ? t : null;
    }
    let adding = false;

    /**
     * Add a voice (§2.9 rule 11a): the line recorded again, as Record does it, and laid on the chosen take.
     * A cancelled cue or a silent microphone changes nothing.
     */
    s.addVoice = async (lineID) => {
      const onto = crowdTake(lineID);
      if (!onto || !s.started || C.voicesIn(onto).length >= C.MAX_VOICES) return;
      adding = true;
      cancelled = false;
      try {
        const cues = C.cueLines(script, lineID);
        if (check.headphones) {
          const { heard, bleed } = await playCues(cues, C.thresholdFor(check.floor));
          if (ended || !s.started) return;
          if (cancelled) { set({ kind: 'idle' }); return; }
          await listenAndKeep(lineID, heard, bleed, { onto });
        } else await listenShown(lineID, cues, { onto });
        if (!ended && s.phase.kind !== 'failed') set({ kind: 'idle', lineID });
      } finally { adding = false; onChange(s); }
    };

    /** Remove last voice: the take as it was before that voice, and the voice's file gone. */
    s.removeVoice = async (lineID) => {
      const onto = crowdTake(lineID);
      if (!onto || !onto.layers) return;
      adding = true;
      try {
        const voices = onto.layers.slice(0, -1);
        const take = await summed(voices, { ...onto, id: C.uuid(), created: C.now() });
        mutate(p => C.replaceTake(p, onto.id, take));
        await store.removeTakeFiles(s.production.id, [onto.file, onto.layers[onto.layers.length - 1].file]);
      } catch (e) {
        console.error('voice', e);
        set({ kind: 'failed', reason: 'save' });
      } finally { adding = false; onChange(s); }
    };

    /** Without headphones (§4.3 rule 7): the cue is lit, nothing sounds, and the take is `capture: "room"`. */
    async function listenShown(lineID, cues, over = {}) {
      s.cue = cues.map(c => c.id);
      const t = await listenAndKeep(lineID, {}, false, { ...over, capture: 'room' });
      s.cue = [];
      return t;
    }

    /** Remembers a take the run made, with the take its line had before, for Discard the run. */
    function noteRun(lineID, take, prior) {
      const entry = s.run.takes.find(e => e.lineID === lineID);
      if (entry) entry.takes.push(take.id);
      else s.run.takes.push({ lineID, prior, takes: [take.id] });
    }

    /**
     * Step and Line by line: plays the cue, then listens for the line and keeps it as a new
     * take (the line's chosen one). Step ends on the take's review, Line by line on the line,
     * ready; Again in a run's review returns to the review.
     */
    s.record = async (lineID, runUp = false) => {
      if (!s.started || s.isBusy() || ended) return;
      const prior = s.production.chosen[lineID] || null;
      cancelled = false;
      const cues = C.cueLines(script, lineID, runUp);
      let t;
      if (check.headphones) {
        const { heard, bleed } = await playCues(cues, C.thresholdFor(check.floor));
        if (ended || !s.started) return;
        if (cancelled) { set({ kind: s.run ? 'runReview' : 'idle' }); return; }
        t = await listenAndKeep(lineID, heard, bleed);
      } else t = await listenShown(lineID, cues);
      if (ended || s.phase.kind === 'failed') return;
      if (s.run) {
        if (t) noteRun(lineID, t, prior);
        set({ kind: 'runReview' });
      } else if (!t) set({ kind: 'idle' });
      else set({ kind: s.mode === 'step' ? 'review' : 'idle', lineID });
    };

    /**
     * Run through (owner ruling 4): the play runs straight through from the line's cue, other
     * parts in their human takes or the device voice live, and the microphone opens on each of
     * this part's lines as it comes; the line-end detector closes it and the play goes on. The
     * run ends after the part's last line or at Pause, and opens its review.
     */
    s.runThrough = async (fromLineID) => {
      if (!s.started || s.isBusy() || ended || s.run) return;
      const my = ++runToken;
      s.run = { from: fromLineID, takes: [] };
      const live = () => !ended && s.started && my === runToken;
      const threshold = C.thresholdFor(check.floor);
      let heard = {}, bleed = false;
      for (const entry of C.runPlan(s.production, script, part, fromLineID)) {
        if (!live()) break;
        const line = script.lines.find(l => l.id === entry.lineID);
        if (entry.source === 'mine') {
          const prior = s.production.chosen[line.id] || null;
          const t = check.headphones ? await listenAndKeep(line.id, heard, bleed)
            : await listenShown(line.id, C.cueLines(script, line.id));
          if (ended || s.phase.kind === 'failed') return;
          if (t) noteRun(line.id, t, prior);
          heard = {}; bleed = false;
        } else if (check.headphones) {
          const got = await playCues([line], threshold, live);
          heard = got.heard; bleed = got.bleed;
        }
      }
      if (ended || !s.started) return;
      if (s.run.takes.length) set({ kind: 'runReview' });
      else { s.run = null; set({ kind: 'idle' }); }
    };

    /**
     * Record in the room (PLAYS-DESIGN §12.10 item 1): no cue plays, since the cue is the last reader's
     * voice in the room. The microphone opens on the line until it ends or Stop and the window is kept
     * as `part`'s take, `capture: "room"`. Resolves to the take, or null when nothing was kept.
     */
    s.recordInRoom = async (lineID, part, capture = 'room') => {
      if (!s.started || s.isBusy() || ended) return null;
      const t = await listenAndKeep(lineID, {}, false, { part, capture });
      if (!ended && s.phase.kind !== 'failed') set({ kind: 'idle' });
      return t;
    };

    /**
     * A performed cue (B32 §3.1 item 6): the slot's line is the cue (a speech heard as it sits in the play; for a
     * printed cue, the line before it), then the microphone, and `keep(production, take)` puts the take in its slot,
     * never in a line's chosen takes. Resolves to the take, or null.
     */
    s.recordCue = async (lineID, keep) => {
      if (!s.started || s.isBusy() || ended) return null;
      cancelled = false;
      const line = script.lines.find(l => l.id === lineID);
      const cue = line && line.kind === 'speech' ? [line] : C.cueLines(script, lineID);
      let t;
      if (check.headphones) {
        const { heard, bleed } = await playCues(cue, C.thresholdFor(check.floor));
        if (ended || !s.started) return null;
        if (cancelled) { set({ kind: 'idle' }); return null; }
        t = await listenAndKeep(lineID, heard, bleed, { part: C.SOUND, keep });
      } else t = await listenShown(lineID, cue, { part: C.SOUND, keep });
      if (!ended && s.phase.kind !== 'failed') set({ kind: 'idle' });
      return t;
    };

    /** Pause ends a run; a line being recorded is kept as far as it went. */
    s.pause = () => {
      if (!s.run || s.phase.kind === 'runReview') return;
      runToken += 1;
      if (s.phase.kind === 'listening') stop();
      else { voice.cancel(); audio.stopPlayback(); }
    };

    /** Cancel while a cue plays outside a run: the cue stops and nothing is recorded. */
    s.cancel = () => {
      if (s.phase.kind !== 'cue' || s.run) return;
      cancelled = true;
      voice.cancel();
      audio.stopPlayback();
    };

    /** Keep N takes: the run's takes stay their lines' chosen ones. */
    s.keepRun = () => {
      if (!s.run || s.phase.kind !== 'runReview') return;
      s.run = null;
      set({ kind: 'idle' });
    };

    /** Discard the run: its takes are deleted and each line goes back to the take it had. */
    s.discardRun = async () => {
      if (!s.run || s.phase.kind !== 'runReview') return;
      const run = s.run.takes;
      s.run = null;
      await store.discardRun(s.production.id, run);
      s.production = store.production(s.production.id) || s.production;
      set({ kind: 'idle' });
    };

    /** The takes the run on screen made, in script order, each its line's latest. */
    s.runTakes = () => (s.run ? s.run.takes.map(e => C.takeById(s.production, e.takes[e.takes.length - 1])).filter(Boolean) : []);

    /** After a playback, back to where it started from (a cue phase is never the place to return to). */
    const settle = (back) => { if (!ended && s.started) set(back.kind === 'cue' || back.kind === 'listening' ? { kind: 'idle' } : back); };

    /** The cue alone, heard before recording a line (Line by line's Cue). */
    s.playCue = async (lineID) => {
      if (!s.started || s.isBusy()) return;
      const back = s.phase;
      await playCues(C.cueLines(script, lineID), C.thresholdFor(check.floor));
      settle(back);
    };

    /** A take heard after its cue, as it will sit in the play (Step's With cue, the run's review). */
    s.playWithCue = async (t) => {
      if (!s.started || s.isBusy()) return;
      const back = s.phase;
      await playCues(C.cueLines(script, t.lineID), C.thresholdFor(check.floor));
      if (ended || !s.started) return;
      if (cancelled) { settle(back); return; }
      set({ kind: 'cue', run: !!s.run, lineID: t.lineID, deviceVoice: false });
      await audio.playTake(await store.readTake(s.production.id, t.file));
      settle(back);
    };

    /** The mode control: refused while the microphone is armed or open, and during a run. */
    s.setMode = (mode) => {
      if (!C.MODES.includes(mode) || s.isBusy() || s.run) return false;
      s.mode = mode;
      if (s.phase.kind === 'review') s.phase = { kind: 'idle' };
      onChange(s);
      return true;
    };

    /** The one control's second press: stop listening now. */
    s.stopListening = () => { if (s.phase.kind === 'listening') stop(); };

    /**
     * The page was left (hidden, closed) or the surface must stop now: an open take ends and keeps what it
     * heard, a run ends, and `notice` says why. Nothing starts again until the performer presses.
     */
    s.interrupt = (reason) => {
      if (s.phase.kind === 'listening') {
        s.notice = reason;
        if (s.run) runToken += 1;
        stop();
      } else if (s.run && s.phase.kind === 'cue') s.pause();
    };

    /** "Hear it read": the device voice reads the performer's own line once, on request. Never kept. */
    s.hearItRead = async (lineID) => {
      const line = script.lines.find(l => l.id === lineID);
      if (!s.started || s.isBusy() || !line) return;
      set({ kind: 'cue', lineID, deviceVoice: true });
      await voice.speak(C.spokenText(line), C.linePart(line), s.standInRate);
      if (!ended && s.started) set({ kind: 'idle' });
    };

    s.playTake = async (t) => {
      if (!s.started || s.isBusy()) return;
      const back = s.phase;
      set({ kind: 'cue', run: !!s.run, lineID: t.lineID, deviceVoice: false });
      await audio.playTake(await store.readTake(s.production.id, t.file));
      settle(back);
    };

    s.choose = (t) => {
      mutate(p => C.choose(p, t.id));
      onChange(s);
    };

    s.end = () => {
      ended = true;
      runToken += 1;
      if (checking) check.cancel();
      stop();
      voice.cancel();
      audio.stop();
      release(s);
      s.started = false;
      s.phase = { kind: 'idle' };
    };

    return s;
  }

  return { create };
})();

/**
 * The listen-through of a play not yet fully voiced (PLAYS-DESIGN §2.6; C5, owner
 * 2026-10-23): C.listenPlan in order, each human take from the store, each open
 * speaking line read live by the device voice. It holds a store only to read takes;
 * it writes nothing, and a voice entry is words, so no device voice can reach a
 * take, the mix, an export, or an upload (§5).
 */
const ListenThrough = (() => {
  'use strict';
  const C = PlaysCore;

  /**
   * `cues(plan)` (B32 §4.4, the Sound part's live cues; js/sound-studio.js) gives `{ at(index), start(item), stopAll() }`:
   * the sounds before, under and after each entry, started as the entry comes, ducked while it sounds. `until`
   * stops after that entry (Hear it in place).
   */
  function create({ production, script, store, audio, voice, onChange = () => {}, cues = null, until = null,
                    wait = (ms) => new Promise(r => setTimeout(r, ms)) }) {
    const plan = C.listenPlan(production, script, voice.reads ? (part) => !C.isSpeaking(part) && voice.reads(part) : null);
    const sounds = cues ? cues(plan) : null;
    let run = 0;
    const s = { plan, index: 0, playing: false, rate: 1, until };
    const running = new Set();
    const begin = async (item) => {
      const h = await sounds.start(item);
      if (h) { running.add(h); h.done.then(() => running.delete(h)); }
      return h;
    };

    s.current = () => plan[s.index] || null;

    s.play = async () => {
      if (s.playing || !plan.length) return;
      const my = ++run;
      s.playing = true;
      if (s.index >= plan.length) s.index = 0;
      onChange(s);
      try {
        await audio.startPlayback();
        while (my === run && s.index < plan.length && (s.until === null || s.index <= s.until)) {
          const entry = plan[s.index];
          const at = sounds ? sounds.at(s.index) : null;
          if (at) {
            for (const item of at.before) { const h = await begin(item); if (h) await h.done; if (my !== run) return; }
            // An establishing bed is heard alone first (PLAYS-DESIGN §4.2): it starts, the line and its other sounds wait.
            const alone = at.under.filter(x => x.sound.establishMs > 0);
            for (const item of alone) await begin(item);
            if (alone.length) {
              await wait(Math.max(...alone.map(x => x.sound.establishMs)));
              if (my !== run) return;
            }
            for (const item of at.under) if (!alone.includes(item)) await begin(item);
          }
          onChange(s);
          for (const h of running) h.duck(true);
          if (entry.source === 'take') await audio.playTake(await store.readTake(production.id, entry.take.file), C.gain(entry.take.loudness, entry.take.peak || 0));
          else await voice.speak(entry.text, entry.part, s.rate);
          if (my !== run) return;
          for (const h of running) h.duck(false);
          if (at) {
            for (const item of at.after) { const h = await begin(item); if (h) await h.done; if (my !== run) return; }
            for (const id of at.stop) for (const h of running) if (h.soundID === id) h.stop();
          }
          s.index += 1;
        }
        if (sounds && my === run) { for (const h of [...running]) if (!h.bed) await h.done; if (my === run) sounds.stopAll(); }
      } catch (e) {
        console.error('listen-through', e);
      }
      if (my === run) {
        s.playing = false;
        if (s.index >= plan.length) s.index = 0;
        onChange(s);
      }
    };

    s.stop = () => {
      run += 1;
      s.playing = false;
      voice.cancel();
      audio.stopPlayback();
      if (sounds) sounds.stopAll();
      onChange(s);
    };

    s.end = () => {
      run += 1;
      s.playing = false;
      voice.cancel();
      audio.stop();
      if (sounds) sounds.stopAll();
    };

    return s;
  }

  return { create };
})();

/**
 * Hear the cast (WEB-DESIGN §4.16 item 13, PLAYS-DESIGN §2.8): the reader's table read, from
 * a line to the end, each speaking part in its cast voice, directions and sound only when the
 * cast gives them one. `onLine(line)` follows each line as it is read (null when it ends).
 * Words only, live: it holds no takes and writes nothing (§5).
 */
const TableRead = (() => {
  'use strict';
  const C = PlaysCore;

  function create({ script, voice, onLine = () => {}, onChange = () => {} }) {
    let run = 0;
    const s = { playing: false, line: null };

    s.play = async (from = 0) => {
      const my = ++run;
      s.playing = true;
      onChange(s);
      for (let i = Math.max(0, from); i < script.lines.length && my === run; i++) {
        const line = script.lines[i];
        const part = C.linePart(line);
        if (line.kind !== 'speech' && !voice.reads(part)) continue;
        s.line = line;
        onLine(line);
        onChange(s);
        await voice.speak(C.spokenText(line), part);
      }
      if (my === run) { s.playing = false; s.line = null; onLine(null); onChange(s); }
    };

    s.stop = () => {
      run += 1;
      s.playing = false;
      s.line = null;
      voice.cancel();
      onChange(s);
    };

    return s;
  }

  return { create };
})();
