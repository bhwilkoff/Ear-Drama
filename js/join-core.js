/**
 * The one Join field's rule (PLAYS-DESIGN §12.1 rule 2, WEB-DESIGN §4.17): what a typed code or a pasted
 * link opens, and the links a share card carries. No DOM. A reading's code is six characters and a
 * class's eight, both in the Worker's alphabet (worker/src/read-protocol.js `normalizeCode`,
 * worker/src/plays.js `normalizeClassCode`): case, spaces and dashes are forgiven, O reads as 0 and
 * I or L as 1. A class code rides a link's fragment, so no server log holds it.
 */
const JoinCore = (() => {
  'use strict';
  const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const ROOM_LENGTH = 6;
  const CLASS_LENGTH = 8;
  const SITE = 'eardrama.org';

  /** The code as the Worker keeps it, or null when a character is none of the alphabet's. */
  function clean(typed) {
    if (typeof typed !== 'string') return null;
    let out = '';
    for (const ch of typed.toUpperCase()) {
      if (ch === ' ' || ch === '-' || ch === '_') continue;
      if (ch === 'I' || ch === 'L') { out += '1'; continue; }
      if (ch === 'O') { out += '0'; continue; }
      if (!ALPHABET.includes(ch)) return null;
      out += ch;
    }
    return out;
  }
  const roomCode = (typed) => { const c = clean(typed); return c && c.length === ROOM_LENGTH ? c : null; };
  const classCode = (typed) => { const c = clean(typed); return c && c.length === CLASS_LENGTH ? c : null; };
  /** The class code a link's fragment carries (`#class=CODE`), or null. */
  const classOfHash = (hash) => classCode(new URLSearchParams(String(hash || '').replace(/^#/, '')).get('class') || '');

  /**
   * What the field opens: `{ kind: 'room', code, classCode }`, `{ kind: 'class', code }`,
   * `{ kind: 'link', href }` (another page of this site, as its path), or null for anything else.
   * `host` is the page's own host, so a link copied from a local page reads as the site's does.
   */
  function target(typed, host = SITE) {
    const text = String(typed || '').trim();
    if (!text) return null;
    if (!/[/.?#:]/.test(text)) {
      const c = clean(text);
      if (c && c.length === ROOM_LENGTH) return { kind: 'room', code: c, classCode: null };
      if (c && c.length === CLASS_LENGTH) return { kind: 'class', code: c };
      return null;
    }
    let u;
    try { u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`); } catch { return null; }
    if (!/^https?:$/.test(u.protocol) || ![SITE, `www.${SITE}`, host].includes(u.host)) return null;
    const segs = u.pathname.split('/').filter(Boolean);
    const inRoom = segs[0] === 'read' ? (segs[1] || '') : u.searchParams.get('read-room');
    if (segs[0] === 'parts' || inRoom === 'parts') {
      const c = classOfHash(u.hash);
      return c ? { kind: 'class', code: c } : { kind: 'link', href: '/parts' };
    }
    const room = roomCode(inRoom || '');
    if (room && !u.searchParams.has('screen')) return { kind: 'room', code: room, classCode: classOfHash(u.hash) };
    return { kind: 'link', href: `${u.pathname}${u.search}${u.hash}` };
  }

  /** A code in groups a person can read aloud: 3 + 3 for a reading, 4 + 4 for a class. */
  function grouped(code) {
    const half = Math.ceil(code.length / 2);
    return `${code.slice(0, half)} ${code.slice(half)}`;
  }
  const spoken = (code) => `Code ${code.split('').join(' ')}`;

  /** A reading's link; a class's reading carries its class code, so a device with no seat goes straight to the names. */
  const roomLink = (origin, code, klass = null) => `${origin}/read/${code}${klass ? `#class=${klass}` : ''}`;
  /** A class's link to Your parts. */
  const partsLink = (origin, klass) => `${origin}/parts#class=${klass}`;
  /** The address a person types, with no scheme: `eardrama.org/read`. */
  const address = (host, path) => `${host}/${path}`;

  return { ROOM_LENGTH, CLASS_LENGTH, clean, roomCode, classCode, classOfHash, target, grouped, spoken, roomLink, partsLink, address };
})();
if (typeof module !== 'undefined') module.exports = JoinCore;
