/**
 * The share card (PLAYS-DESIGN §12.1 rule 2a, WEB-DESIGN §4.17 item 9): how anyone else gets in. The
 * address to type, the code set large, a QR code of the link, and Share link. One component for a
 * reading (the room's People sheet, the shared screen) and a class (Show code, the casting board).
 * The QR code is black on white in both themes, with its quiet zone, because a camera reads nothing else.
 */
const ShareCard = (() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';

  function qr(url, label) {
    const code = QRCore.encode(url);
    if (!code) return null;
    const { d, box } = QRCore.path(code);
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${box} ${box}`);
    svg.setAttribute('class', 'qr');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.dataset.link = url;
    const ground = document.createElementNS(NS, 'rect');
    ground.setAttribute('width', box);
    ground.setAttribute('height', box);
    ground.setAttribute('fill', '#fff');
    const dark = document.createElementNS(NS, 'path');
    dark.setAttribute('d', d);
    dark.setAttribute('fill', '#000');
    svg.append(ground, dark);
    return svg;
  }

  /**
   * `address` is what a person types (no scheme), `code` what they type there, `url` the link the QR code
   * and Share link carry. `row` lays it beside the code for a screen's corner, with no button; `big` sets
   * the code for a room to read from the back.
   */
  function make(el, { address, code, url, title, announce = null, row = false, big = false }) {
    const fallback = el('input', { class: 'field-input sc-link', type: 'text', readonly: true, hidden: true, value: url, 'aria-label': 'Link' });
    const share = el('button', { type: 'button', class: 'btn', onclick: async () => {
      try {
        if ((await shareTarget({ title, url })) !== 'copied') return;
        if (announce) announce('Link copied');
        share.textContent = 'Link copied';
        setTimeout(() => { share.textContent = 'Share link'; }, 2000);
      } catch { fallback.hidden = false; fallback.select(); }
    } }, 'Share link');
    // The projector view: the card alone, as large as the window (WK-09). Absent where the browser has no full screen.
    const screen = row || !(typeof document !== 'undefined' && document.fullscreenEnabled) ? null
      : el('button', { type: 'button', class: 'btn btn-ghost sc-screen', onclick: () => { card.requestFullscreen().catch(() => {}); } }, 'Show on screen');
    const card = el('div', { class: `share-card${row ? ' sc-row' : ''}${big ? ' sc-big' : ''}`, onclick: () => { if (document.fullscreenElement === card) document.exitFullscreen().catch(() => {}); } },
      qr(url, `QR code for ${address}`),
      el('div', { class: 'sc-text' },
        el('p', { class: 'body-strong sc-address' }, address),
        el('p', { class: 'sc-code tabular', 'aria-label': JoinCore.spoken(code) }, JoinCore.grouped(code)),
        row ? null : share, screen, row ? null : fallback));
    return card;
  }

  return { make, qr };
})();
