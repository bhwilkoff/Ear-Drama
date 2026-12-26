/**
 * Print (PLAYS-DESIGN §2.17, WEB-DESIGN §4.16b): the whole script or one part's sides, from a play's page or the
 * reader. js/print-core.js lays the pages out; this draws them into #print-sheet, which only paper shows.
 */
const PrintUI = (() => {
  'use strict';

  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) n.append(k);
    return n;
  }

  function closeButton(onclick) {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z');
    s.append(path);
    const b = el('button', { type: 'button', class: 'icon-btn rd-icon', 'aria-label': 'Close', onclick });
    b.append(s);
    return b;
  }

  /** The names this device holds beside this script's parts: the latest ear drama of it that names anyone. */
  async function castFor(script) {
    try {
      const store = await PlaysUI.openStore();
      for (const p of [...store.productions].reverse()) {
        if (p.scriptID !== script.id) continue;
        const named = Object.entries(p.parts || {}).filter(([, s]) => s && s.performer).map(([id, s]) => [id, s.performer]);
        if (named.length) return Object.fromEntries(named);
      }
    } catch (e) { console.error(e); }
    return null;
  }

  function send(script, part, cast) {
    let sheet = document.getElementById('print-sheet');
    if (!sheet) { sheet = el('div', { id: 'print-sheet' }); document.body.append(sheet); }
    sheet.replaceChildren(...PrintCore.printPages(script, { part, cast }).map(p => el('pre', { class: 'pp' },
      `${p.lines.join('\n')}${'\n'.repeat(PrintCore.HEIGHT - p.lines.length + 2)}${p.foot}`)));
    document.body.classList.add('printing');
    window.addEventListener('afterprint', () => document.body.classList.remove('printing'), { once: true });
    window.print();
  }

  /** The one dialog: which part, then Print. `part` is the chosen one, offered first. */
  async function open(script, { part = null } = {}) {
    if (document.querySelector('dialog.print-dialog')) return;
    const parts = PlaysCore.castParts(script).filter(x => PlaysCore.isSpeaking(x.id));
    const select = el('select', { class: 'field-input', 'aria-label': 'Part' },
      el('option', { value: '' }, 'Whole script'),
      ...parts.map(p => el('option', { value: p.id }, p.title)));
    if (part && parts.some(p => p.id === part)) select.value = part;
    const can = typeof window.print === 'function';
    const go = el('button', { type: 'button', class: 'btn btn-primary', disabled: !can }, 'Print');
    let cast = null;
    const d = el('dialog', { class: 'rd-sheet print-dialog', 'aria-label': 'Print' },
      el('div', { class: 'rd-sheet-head' }, el('h2', { class: 'section-header' }, 'Print'),
        closeButton(() => d.close())),
      el('label', { class: 'print-part' }, el('span', { class: 'caption' }, 'Part'), select),
      can ? null : el('p', { class: 'caption refusal', role: 'alert' }, 'This browser can’t print.'),
      go);
    go.addEventListener('click', () => { const chosen = select.value || null; d.close(); send(script, chosen, cast); });
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    document.body.append(d);
    d.showModal();
    cast = await castFor(script);
  }

  return { open };
})();
