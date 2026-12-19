/**
 * The finished file (Decision 100, PLAYS-DESIGN §2.14 item 6, WEB-DESIGN §4.10d item 8). One function, so the
 * encoder is one file to replace: `encode(samples, rate, title)` resolves to `{ blob, name, type, ext }`.
 * Today it writes the 16-bit WAV the mix already is; M4A (AudioEncoder, then Ogg Opus) replaces the body.
 */
const PlaysEncode = (() => {
  'use strict';

  async function encode(samples, rate, title) {
    const blob = new Blob([PlaysCore.wavHeader(samples.length, rate, 16), PlaysCore.pcmBytes(samples, 16)], { type: 'audio/wav' });
    return { blob, name: PlaysCore.mixFileName(title, 'wav'), type: 'audio/wav', ext: 'wav' };
  }

  return { encode };
})();
