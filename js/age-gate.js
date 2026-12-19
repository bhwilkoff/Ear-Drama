/**
 * The neutral age question (Decision 084, PLAYS-DESIGN §12.12; owner 2026-11-21): before a first
 * share, invite, joining by invite, or publish outside a class, a birth year with no default. Only
 * "under 13 or not" is kept, on this device, never sent; an under-13 answer keeps sharing off here.
 *
 * A year alone cannot tell a 12-year-old from a 13-year-old born the same year, so that year counts
 * as under 13 (the safer reading of a year-only answer).
 */
const AgeGate = (() => {
  'use strict';
  const KEY = 'ed.over13';
  const OLDEST = 120;
  // The answer is the person's, never the device's (Decision 099): kept under the signed-in account's id, the session's when signed out.
  const who = () => { try { const s = typeof API !== 'undefined' && API.account.signedIn() ? API.account.state() : null; return s && s.user_id ? s.user_id : null; } catch { return null; } };
  const slot = () => { const id = who(); return id ? { area: 'localStorage', key: `${KEY}.${id}` } : { area: 'sessionStorage', key: `${KEY}.session` }; };
  try { localStorage.removeItem(KEY); } catch { /* the old device-wide answer is never read */ }

  /** True when someone born in `birthYear` may be under 13 in `year`. */
  const isUnder13 = (birthYear, year) => year - birthYear <= 13;

  function stored() {
    try { const s = slot(); const v = window[s.area].getItem(s.key); return v === '1' ? true : v === '0' ? false : null; } catch { return null; }
  }
  function keep(over13) { try { const s = slot(); window[s.area].setItem(s.key, over13 ? '1' : '0'); } catch { /* asked again next time */ } }
  /** Sign-out and account deletion take the answer with them. */
  function forget(id) {
    try { if (id) localStorage.removeItem(`${KEY}.${id}`); sessionStorage.removeItem(`${KEY}.session`); } catch { /* nothing kept */ }
  }

  /** A typed birth year, or null: four digits, from this year back OLDEST years (PLAYS-DESIGN §2.16 rule 8). */
  const yearOf = (text, year) => {
    const t = String(text || '').trim();
    if (!/^[0-9]{4}$/.test(t)) return null;
    const y = Number(t);
    return y <= year && y > year - OLDEST ? y : null;
  };

  /** Resolves true when sharing may go on; asks once per device. `h` is the app's helpers (el). */
  function ask(h) {
    const known = stored();
    if (known === true) return Promise.resolve(true);
    if (known === false) { refuse(h); return Promise.resolve(false); }
    return new Promise((resolve) => {
      const year = new Date().getFullYear();
      // A year field with the number keypad and nothing filled in: no default (Decision 084), no list to scroll.
      const sel = h.el('input', { class: 'field-input age-year', id: 'age-year', type: 'text', inputmode: 'numeric', autocomplete: 'bday-year',
                                  maxlength: '4', pattern: '[0-9]{4}', placeholder: 'YYYY', enterkeyhint: 'done', 'aria-label': 'Year you were born' });
      const go = h.el('button', { type: 'submit', class: 'btn btn-primary', disabled: true }, 'Continue');
      sel.addEventListener('input', () => { go.disabled = yearOf(sel.value, year) === null; });
      let done = false;
      const d = h.el('dialog', { class: 'account-sheet age-sheet', 'aria-labelledby': 'age-h' });
      const finish = (v) => { if (done) return; done = true; resolve(v); };
      d.addEventListener('close', () => { d.remove(); finish(false); });
      d.append(h.el('form', { method: 'dialog', onsubmit: (e) => {
        e.preventDefault();
        const born = yearOf(sel.value, year);
        if (born === null) return;
        const over = !isUnder13(born, year);
        keep(over);
        finish(over);
        d.close();
        if (!over) refuse(h);
      } },
      h.el('h2', { id: 'age-h', class: 'section-header' }, 'What year were you born?'),
      sel,
      h.el('div', { class: 'actions' }, go),
      h.el('div', { class: 'actions' }, h.el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => d.close() }, 'Cancel'))));
      document.body.append(d);
      d.showModal();
      sel.focus();
    });
  }

  function refuse(h) {
    const d = h.el('dialog', { class: 'account-sheet age-sheet', role: 'alertdialog', 'aria-labelledby': 'age-no' });
    d.addEventListener('close', () => d.remove());
    d.append(h.el('p', { id: 'age-no', class: 'body-strong' }, 'Sharing is for 13 and over. Your teacher can add you to a class.'),
      h.el('div', { class: 'actions' }, h.el('button', { type: 'button', class: 'btn', onclick: () => d.close() }, 'OK')));
    document.body.append(d);
    d.showModal();
  }

  return { isUnder13, ask, stored, yearOf, forget, KEY };
})();
if (typeof module !== 'undefined') module.exports = AgeGate;
