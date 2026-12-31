/**
 * Ear Drama on the web: the views, the router, and the player's face.
 *
 * Routes (every view has a URL; the https twins of the apps' links). Four sections,
 * Home, Search, Record, Library (Decisions 075 and 092, WEB-DESIGN §4.1):
 *   ?view=home&start=&length=         Home (also the bare site): On the air, the doors, rule rows
 *   ?view=search&q=&scope=&script=1&genre=&decade=&network=&sort=   Search: the field, the scope, the filters (Browse is its empty field)
 *   ?view=record&voices=&length=&kind=&sort=   Record: yours, today's play, the plays
 *   ?view=stations                    Stations (opened from Home): Tonight in 19xx on the one clock
 *   ?view=surprise                    Surprise (Home's button): three random picks
 *   ?series={key}&season={1948-49|undated}       a series page
 *   ?series={key}&run={n}                        a series page narrowed to one broadcast run
 *   ?item={episode id}                episode Detail
 *   ?view=library&side=listen|make&list=upnext|history|marks&productions=&section=voices    Library (this device; Decision 087; the old &tab= still opens)
 *   ?cast={episode id}                casting an episode by ear (js/ear-ui.js; this browser only)
 *   ?play={script id}, ?production={id}, ?production={id}&part={part id}
 *                                     an ear drama (js/plays-ui.js; this browser only)
 * Older names are rewritten in place: listen, radio; series and browse open Search; plays and browse&kind=plays open Record.
 *   ?room={CODE}                      Listen Together's join sheet, over the view (§4.12)
 *   /invite#{TOKEN}, #invite={TOKEN}  an ear drama invite, its own page (?view=invite; §4.10a)
 *   ?drama={id}                       a finished ear drama (/drama/{id})
 *   ?read-room={CODE}&screen=1        reading together (/read/{CODE}; WEB-DESIGN §4.17, §4.18); with no code, the Join field (/read);
 *                                     #class={CLASS CODE} on it or on ?read-room=parts is held for the tab and cleared
 *   ?class={id}&cast={production id}  the teacher's class page and casting board (§4.19)
 * Path twins (/series/{key}, /episode/{id}) are static pages with link previews that hand
 * a person to these (catalog/tools/build_share_pages.py); the router also reads the path
 * form itself and the web shares it. Other twins (/search?q=) are forwarded by 404.html. Harness doors: ?mute=1, ?door_seconds=n.
 *
 * Every list has loading, empty, error, and offline states (stateBox).
 * Lists and shelves come from the catalog's data only; no copy is written here
 * beyond labels, headings, and refusals.
 */

(function () {
  const saved = (() => { try { return localStorage.getItem('app_theme'); } catch { return null; } })();
  if (saved === 'dark' || saved === 'light') document.documentElement.setAttribute('data-theme', saved);
})();

(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  /* Views are named by their section ids in index.html (view-listen is Home, view-radio Stations);
     the URL and the nav use the section names. */
  const CATALOG_VIEWS = ['listen', 'show', 'episode', 'person', 'radio', 'surprise', 'search'];
  const VIEWS = ['listen', 'show', 'episode', 'person', 'radio', 'surprise', 'record', 'own', 'plays', 'reader', 'readroom', 'class', 'invite', 'drama', 'search', 'library'];
  const VIEW_OF = { home: 'listen', stations: 'radio', surprise: 'surprise', record: 'record', search: 'search',
                    library: 'library', invite: 'invite' };
  /* Decisions 075 and 092: four sections. Stations and Surprise are pages Home opens, so they light Home;
     a play and a production light Record. */
  const TAB_OF = { listen: 'home', show: 'search', episode: 'search', person: 'search', radio: 'home',
                   surprise: 'home', record: 'record', own: 'record', plays: 'record', reader: 'record', readroom: 'record', class: 'library', invite: 'record', drama: 'search', search: 'search', library: 'library' };
  /** Older names (Decisions 068, 075): an old ?view= opens the new section, and the address is rewritten. */
  const RENAMED = { listen: 'home', series: 'search', browse: 'search', radio: 'stations', plays: 'record' };
  const PAGE = 60;

  /* ================================================================
     HELPERS
  ================================================================ */

  /** el('a', { href, class }, ...children): a DOM node; strings become text, never HTML. */
  function el(tag, attrs, ...children) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'dataset') Object.assign(n.dataset, v);
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) {
      if (c === null || c === undefined || c === false) continue;
      n.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return n;
  }

  const ICONS = {
    play: 'M8 5v14l11-7z',
    pause: 'M7 5h4v14H7zm6 0h4v14h-4z',
    chev: 'M9 6l6 6-6 6-1.4-1.4 4.6-4.6-4.6-4.6z',
    back: 'M15.4 7.4 14 6l-6 6 6 6 1.4-1.4-4.6-4.6z',
    download: 'M5 20h14v-2H5zm7-16-5 5h3v6h4V9h3z',
    live: 'M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM7.8 7.8 6.4 6.4a8 8 0 0 0 0 11.2l1.4-1.4a6 6 0 0 1 0-8.4zm8.4 0a6 6 0 0 1 0 8.4l1.4 1.4a8 8 0 0 0 0-11.2z',
    queue: 'M4 6h12v2H4zm0 5h12v2H4zm0 5h8v2H4zm14-1v-3h2v3h3v2h-3v3h-2v-3h-3v-2z',
    queued: 'M4 6h12v2H4zm0 5h12v2H4zm0 5h8v2H4zm11.6 1.4 1.4-1.4 2 2 4-4 1.4 1.4-5.4 5.4z',
    share: 'M18 16a3 3 0 0 0-2.4 1.2l-7-3.5a3 3 0 0 0 0-1.4l7-3.5A3 3 0 1 0 15 7l-7 3.5a3 3 0 1 0 0 3l7 3.5A3 3 0 1 0 18 16z',
    up: 'M12 8l-6 6 1.4 1.4 4.6-4.6 4.6 4.6L18 14z',
    down: 'M12 16l6-6-1.4-1.4-4.6 4.6-4.6-4.6L6 10z',
    remove: 'M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6L19 6.4 17.6 5 12 10.6z',
    radio: 'M20 6H8.3l8.3-3.4L15.9 1 3.2 6.2C2.5 6.4 2 7.2 2 8v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2zm0 2v3h-2V9h-2v2H4V8zM7 19a3 3 0 1 1 0-6 3 3 0 0 1 0 6z',
    find: 'M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z',
    search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
    down: 'M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6z',
    trash: 'M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6zM19 4h-3.5l-1-1h-5l-1 1H5v2h14z',
    mic: 'M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1a7 7 0 0 0 6-6.9z',
    shuffle: 'M10.6 9.2 5.4 4 4 5.4l5.2 5.2zM14.5 4l2 2L4 18.6 5.4 20 18 7.5l2 2V4zm.3 9.4-1.4 1.4 3.1 3.1-2 2H20v-5.5l-2 2z',
  };
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', ICONS[name]);
    svg.append(p);
    return svg;
  }

  const longDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeZone: 'UTC' });
  const monthDay = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric' });
  const num = new Intl.NumberFormat('en-US');

  function fmtLongDate(iso) {
    if (!iso || iso.length !== 10) return iso || '';
    return longDate.format(new Date(`${iso}T00:00:00Z`));
  }
  function fmtLength(s) {
    if (!s) return null;
    const m = Math.round(s / 60);
    return m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m} min`;
  }
  function fmtClock(s) {
    if (!isFinite(s) || s < 0) s = 0;
    s = Math.floor(s);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
  }
  function years(first, last) {
    const a = first && first.slice(0, 4);
    const b = last && last.slice(0, 4);
    if (!a) return null;
    return !b || a === b ? a : `${a}–${b}`;
  }
  /** An episode's name: its title, else its number in the series, else "Untitled"; never its id. */
  function epTitle(ep) {
    if (ep.title) return API.titleDates(ep.title);
    return ep.num !== null && ep.num !== undefined ? `No. ${ep.num}` : 'Untitled';
  }
  function plural(n, one, many) { return `${num.format(n)} ${n === 1 ? one : many}`; }
  /** The smart-TV layer (tv.js) is on: TVs play back only, so nothing here starts an ear drama. */
  const onTV = () => document.documentElement.classList.contains('tv');
  function seriesMeta(s) {
    return [s.network, years(s.first, s.last), s.episodes ? plural(s.episodes, 'episode', 'episodes') : null]
      .filter(Boolean).join(' · ');
  }
  function announce(text, seen = false) {
    const a = $('announcer');
    a.textContent = '';
    setTimeout(() => { a.textContent = text; }, 30);
    if (seen) showStatus(text);
  }
  /** An outcome or a refusal a sighted person must see too (WEB-DESIGN §7.1): a line in the flow, in Now Playing's panel while that is open. */
  let statusTimer = null;
  function showStatus(text) {
    const lines = [$('status-note'), $('np-status')];
    lines.forEach(n => { n.textContent = text; n.hidden = false; });
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => lines.forEach(n => { n.hidden = true; n.textContent = ''; }), 4000);
  }

  let manifest = null;
  async function genreName(g) {
    if (!g) return null;
    if (!manifest) manifest = await API.manifest();
    return (manifest.genreNames && manifest.genreNames[g]) || g;
  }

  /* ---- The four states every list has ---- */

  function stateBox(kind, opts = {}) {
    if (kind === 'loading') {
      return el('div', { class: 'state', role: 'status' }, el('div', { class: 'spinner', 'aria-hidden': 'true' }),
        el('span', { class: 'sr-only' }, 'Loading'));
    }
    // The empty state (WEB-DESIGN §7.1a): the fact, and at most one way on, a link.
    if (kind === 'empty') {
      if (!opts.action) return el('p', { class: 'state caption' }, opts.text);
      return el('div', { class: 'state' }, el('p', { class: 'caption' }, opts.text),
        el('a', { class: 'btn', href: opts.action.href }, opts.action.label));
    }
    const text = opts.text || (kind === 'offline' ? 'You are offline.' : kind === 'missing' ? 'Not in the catalog.'
      : 'This did not load.');
    /* One alert for the page: #offline-note already speaks for offline, and the first failed block speaks for the rest. */
    const spoken = kind === 'offline' || document.querySelector('.view:not([hidden]) .state-problem[role="alert"]');
    return el('div', { class: kind === 'offline' ? 'state state-problem state-offline' : 'state state-problem', role: spoken ? 'status' : 'alert' },
      el('p', { class: 'body' }, text),
      opts.retry && kind !== 'missing' ? el('button', { type: 'button', class: 'btn', onclick: opts.retry }, 'Try again')
        : null,
      opts.action ? el('a', { class: 'btn', href: opts.action.href }, opts.action.label) : null);
  }
  function problem(err) {
    if (err && err.kind === 'missing') return 'missing';
    if ((err && err.kind === 'offline') || API.isOffline()) return 'offline';
    return 'error';
  }
  /** Fill `box` from an async loader, showing loading, then the result or the right problem state. */
  /** A timer repaint of a live box (WL-11): skipped when what it would draw is what is there, or a menu is open in it; focus goes back to the control that had it. */
  const paintSigs = new WeakMap();
  function paintInto(box, ...nodes) {
    const kept = nodes.filter(Boolean);
    const sig = kept.map(n => (n.outerHTML !== undefined ? n.outerHTML : n.textContent)).join('');
    const a = document.activeElement;
    const inside = a && box.contains(a);
    if (!RouteCore.shouldPaint(paintSigs.get(box), sig, inside && a.tagName === 'SELECT')) return;
    const key = inside ? focusKeyOf(a) : null;
    box.replaceChildren(...kept);
    paintSigs.set(box, sig);
    if (key) refocus(key, box);
  }
  async function load(box, loader, render) {
    paintSigs.delete(box);
    box.replaceChildren(stateBox('loading'));
    try {
      const data = await loader();
      box.replaceChildren();
      render(data, box);
      landed(box);
    } catch (err) {
      console.error(err);
      const kind = problem(err);
      box.replaceChildren(stateBox(kind, { retry: () => load(box, loader, render) }));
      // A show, episode, or person page draws its own heading; a missing one still has a heading and a way on.
      if (kind === 'missing' && box.closest('#view-show, #view-episode, #view-person')) {
        box.prepend(el('h1', { class: 'view-heading', tabindex: '-1' }, 'Not found'));
        box.lastElementChild.append(el('a', { class: 'btn', href: '?view=search' }, 'Search'));
        landed(box);
      }
    }
  }

  /* ---- Art (§6.4, Decision 069): a served portrait, else a card drawn from data ---- */

  function initialOf(name) {
    const w = String(name || '').replace(/^[^\p{L}\p{N}]+/u, '').replace(/^(the|a|an)\s+/i, '');
    const m = w.match(/[\p{L}\p{N}]/u);
    return m ? m[0].toUpperCase() : '';
  }
  /** A small square crop (§6.4): the square `API.cropRect` picks around the published face,
      the image scaled so that square fills the box, at the smallest Commons step that covers
      it on this screen. A wide picture with no face is not cropped; an unknown size keeps the
      stylesheet's plain fill crop; a failed load leaves the box as it was: the tile's letter,
      or nothing. */
  function putImage(box, art, px, alt) {
    const r = API.cropRect(art);
    if (!r && API.artAspect(art) !== null) return null;
    const dpr = typeof devicePixelRatio === 'number' && devicePixelRatio > 1 ? 2 : 1;
    const pct = (v) => `${+(v * 100).toFixed(2)}%`;
    const img = el('img', { src: API.artURL(art, (r ? px / r.w : px) * dpr), alt, loading: 'lazy', decoding: 'async',
                            style: r ? `object-fit: fill; max-width: none; width: ${pct(1 / r.w)}; height: ${pct(1 / r.h)}; `
                              + `left: ${pct(-r.x / r.w)}; top: ${pct(-r.y / r.h)}` : null });
    img.addEventListener('error', () => { img.remove(); box.classList.remove('has-img'); });
    box.classList.add('has-img');
    box.append(img);
    return img;
  }
  /** A row's 40 px tile: the series' star, else its first letter on its genre. Filled from the
      series index by paintArt when the row knows only the series key. */
  function artTile(s) {
    const t = el('span', { class: 'art-tile', 'aria-hidden': 'true', dataset: { genre: (s && s.genre) || '' } },
      el('span', { class: 'art-letter' }, initialOf(s && s.name)));
    if (s && s.art) { t.dataset.done = '1'; putImage(t, s.art, 40, ''); } else if (s && s.key) t.dataset.series = s.key;
    return t;
  }
  let artPending = false;
  function paintArt() {
    if (artPending) return;
    artPending = true;
    queueMicrotask(() => {
      artPending = false;
      const tiles = [...document.querySelectorAll('.art-tile[data-series]:not([data-done])')];
      if (!tiles.length) return;
      tiles.forEach(t => { t.dataset.done = '1'; });
      API.seriesIndex().then(({ byKey }) => tiles.forEach(t => {
        const s = byKey.get(t.dataset.series);
        if (!s) return;
        t.dataset.genre = s.genre || '';
        t.querySelector('.art-letter').textContent = initialOf(s.name);
        if (s.art) putImage(t, s.art, 40, '');
      })).catch(() => tiles.forEach(t => { delete t.dataset.done; }));
    });
  }
  new MutationObserver(paintArt).observe(document.body, { childList: true, subtree: true });

  /** A picture in a box of its own shape (§6.4a, `artwork-presentation-design`): never a wash,
      bars, or a filter behind it. `--a` carries the aspect to the stylesheet; an unknown size is
      drawn at 4:5 until the image decodes, then takes its own (and a wide one becomes a plate,
      via `onShape`). A failed image removes its box. */
  function shapedImage(art, px, alt, onShape) {
    const dpr = typeof devicePixelRatio === 'number' && devicePixelRatio > 1 ? 2 : 1;
    const a = API.artAspect(art);
    const frame = el('span', { class: `art-frame${a ? '' : ' no-size'}`, style: `--a: ${(a || 0.8).toFixed(3)}` });
    const img = el('img', { src: API.artURL(art, px * dpr), alt, decoding: 'async',
                            width: art.width || null, height: art.height || null });
    img.addEventListener('error', () => frame.remove());
    if (!a) {
      img.addEventListener('load', () => {
        if (!img.naturalWidth || !img.naturalHeight) return;
        const own = img.naturalWidth / img.naturalHeight;
        frame.style.setProperty('--a', own.toFixed(3));
        frame.classList.remove('no-size');
        if (onShape) onShape(own > API.wideAspect ? 'wide' : 'upright');
      });
    }
    frame.append(img);
    return frame;
  }
  /** A page's face (§6.4a): the print beside an upright one's heading, the plate above a wide
      one's, captioned with whose it is (when the heading does not already say) and, when its
      license asks, the credit, linked to the file page. `head` takes the shape's class. */
  function faceFigure(head, art, name) {
    const setShape = (shape) => {
      head.classList.toggle('face-print', shape !== 'wide');
      head.classList.toggle('face-plate', shape === 'wide');
    };
    const wide = API.artShape(art) === 'wide';
    const desk = typeof matchMedia === 'function' && matchMedia('(min-width: 768px)').matches;
    const px = wide ? (desk ? 720 : 375) : Math.round((desk ? 240 : 168) * Math.min(API.artAspect(art) || 0.8, 1.15));
    setShape(wide ? 'wide' : 'upright');
    const credit = art.credit ? el('a', { class: 'face-credit', href: art.evidence, rel: 'noopener', target: '_blank' }, art.credit) : null;
    const fig = el('figure', { class: 'face-fig' }, shapedImage(art, px, name || '', setShape),
      name || credit ? el('figcaption', { class: 'caption' }, name || null, name && credit ? ' · ' : null, credit) : null);
    fig.querySelector('img').addEventListener('error', () => { fig.remove(); head.classList.remove('has-face', 'face-print', 'face-plate'); });
    return fig;
  }
  /* ---- The grammar (WEB-DESIGN §6.4b): one skeleton per object, whatever it carries ---- */

  const SVG_NS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs, ...kids) {
    const n = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined) n.setAttribute(k, v);
    kids.forEach(c => n.append(c instanceof Node ? c : document.createTextNode(String(c))));
    return n;
  }
  /** The picture's grade as one SVG filter per distinct grade: monochrome, then k * v + o in sRGB. */
  const gradeIds = new Map();
  function gradeFilter(art) {
    const { k, o } = API.gradeOf(art);
    const key = `${k}_${o}`;
    if (gradeIds.has(key)) return gradeIds.get(key);
    const id = `grade-${gradeIds.size}`;
    let defs = document.getElementById('grade-defs');
    if (!defs) {
      defs = svgEl('svg', { id: 'grade-defs', width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' }, svgEl('defs'));
      document.body.append(defs);
    }
    const lin = (ch) => svgEl(ch, { type: 'linear', slope: k, intercept: o });
    defs.firstChild.append(svgEl('filter', { id, 'color-interpolation-filters': 'sRGB' },
      svgEl('feColorMatrix', { type: 'saturate', values: '0' }),
      svgEl('feComponentTransfer', {}, lin('feFuncR'), lin('feFuncG'), lin('feFuncB'))));
    gradeIds.set(key, id);
    return id;
  }
  /** What the label (WEB-DESIGN §6.4r) draws for a window: an item that names its own kind (an ear
      drama, a play), a person in a round window, an episode of the show, or the show. */
  function labelItem(s, round, ep) {
    const o = s || {};
    if (o.kind) return o;
    if (round) return { kind: 'person', name: o.name, genre: o.genre };
    const show = { name: o.name, genre: o.genre, first: o.first, last: o.last, network: o.network, tickYear: o.tickYear };
    return ep ? { kind: 'episode', ...show, date: ep.date, num: ep.num } : { kind: 'series', ...show };
  }
  /** Fills a window with the series' picture (crop or whole, graded) or, with none that passes the
      size floor, the label: drawn from the item's own data, an episode's with its own date. */
  function fillWindow(win, s, slot, round = false, ep = null) {
    const pic = s && (s.picture !== undefined ? s.picture : s.art);
    const fill = API.windowFill(pic, slot);
    win.replaceChildren();
    win.dataset.genre = (s && s.genre) || '';
    const block = () => {
      win.dataset.fill = 'block';
      win.dataset.art = 'label';
      win.replaceChildren(Label.svg(LabelCore.labelSpec(labelItem(s, round, ep), slot)));
    };
    if (fill.kind === 'block') return block();
    const dpr = typeof devicePixelRatio === 'number' && devicePixelRatio > 1 ? 2 : 1;
    const r = fill.kind === 'crop' ? fill.rect : null;
    const pct = (v) => `${+(v * 100).toFixed(2)}%`;
    const img = el('img', { src: API.artURL(pic, (r ? slot / r.w : slot) * dpr), alt: '', loading: 'lazy', decoding: 'async',
      style: `filter: url(#${gradeFilter(pic)})${r ? `; width: ${pct(1 / r.w)}; height: ${pct(1 / r.h)}; left: ${pct(-r.x / r.w)}; top: ${pct(-r.y / r.h)}` : ''}` });
    img.addEventListener('error', block);
    win.dataset.fill = fill.kind;
    delete win.dataset.art;
    win.append(img);
  }
  /** The window (one square slot): from the series when it is in hand, else from the index by key.
      `ep` (an episode of the show: its date and number) gives the label the episode's own date. */
  function pictureWindow(s, slot, round = false, ep = null) {
    const win = el('span', { class: 'g-window', 'aria-hidden': 'true', dataset: { slot: String(slot) } });
    if (ep) {
      if (ep.date) win.dataset.epDate = ep.date;
      if (ep.num !== null && ep.num !== undefined) win.dataset.epNum = String(ep.num);
    }
    if (s && (s.picture !== undefined || !s.key)) fillWindow(win, s, slot, round, ep);
    else {
      fillWindow(win, { name: s && s.name, genre: s && s.genre }, slot, round, ep);
      if (s && s.key) win.dataset.series = s.key;
    }
    return win;
  }
  /** The run strip: the years from the first to the last broadcast on the fixed 1930 to 1962 axis. */
  function runStrip(first, last, cls = 'g-strip', h = 18, years = null, markYear = null) {
    const bars = API.runBars(years), span = bars ? null : API.runSpan(first, last);
    // An episode's page marks its own year on its show's strip (§6.4g): that year's bar at full ink, the rest quieter.
    const at = markYear ? API.runSpan(String(markYear), String(markYear)) : null;
    const on = (b) => (at && Math.abs(b.from - at.from) < 1e-9 ? 'on' : null);
    return svgEl('svg', { class: `${cls}${at ? ' has-mark' : ''}`, viewBox: `0 0 100 ${h}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' },
      svgEl('line', { class: 'g-axis', x1: 0, y1: h - 0.5, x2: 100, y2: h - 0.5 }),
      ...(bars || []).map(b => svgEl('rect', { class: on(b), x: (b.from * 100).toFixed(2), y: (h - 1 - (h - 3) * b.h).toFixed(2),
        width: ((b.to - b.from) * 100).toFixed(2), height: ((h - 3) * b.h + 0.5).toFixed(2) })),
      span ? svgEl('rect', { x: (span.from * 100).toFixed(2), y: h - 15, width: ((span.to - span.from) * 100).toFixed(2), height: 15 }) : null,
      at && !(bars || []).some(on) ? svgEl('rect', { class: 'on', x: (at.from * 100).toFixed(2), y: 1, width: ((at.to - at.from) * 100).toFixed(2), height: h - 1.5 }) : null);
  }
  /** An event line: the facts joined by " · ", each separator kept with the fact before it. */
  function eventLine(facts, cls = 'caption') {
    const parts = API.eventParts(facts);
    if (!parts.length) return null;
    return el('span', { class: `g-event ${cls}` }, ...parts.flatMap((p, i) => [i ? ' ' : null, el('span', {}, p.replace(/ \u00b7$/, '\u00a0\u00b7').replace(/(\d)-(?=\d)/g, '$1\u2011'))]));
  }
  /** The show tile: window, name, run strip, facts, on the genre's board. `facts` replaces the two
      default facts (Home's night tiles say the episode, not the run); `href` replaces the series link. */
  function showTile(s, { href = null, facts = null, mark = null, ep = null } = {}) {
    const eps = typeof s.episodes === 'number' ? s.episodes : null;
    const lines = facts || [years(s.first, s.last) || 'Undated', eps !== null ? plural(eps, 'episode', 'episodes') : null];
    return el('li', { class: 'g-tile-li' },
      el('a', { class: 'g-tile', href: href || `?series=${encodeURIComponent(s.key)}`, dataset: { genre: s.genre || '' } },
        pictureWindow(s, 200, false, ep),
        el('span', { class: 'g-name', dataset: { step: String(API.nameStep(s.name)) } }, s.name),
        mark || runStrip(s.first, s.last, 'g-strip', 18, s.years),
        el('span', { class: 'g-facts caption' }, ...lines.filter(Boolean).map(t => el('span', {}, t)))));
  }
  /** The head board (series, episode, ear drama): the window, the kicker, the name, the facts, and
      the run strip full width under both. `picture` replaces the series' own (an episode leads with
      its star); `href` makes the whole board the link to the show, its name a paragraph under the
      page's own h1. */
  function headSlot() {
    return typeof matchMedia === 'function' && matchMedia('(min-width: 1024px)').matches ? 176
      : typeof matchMedia === 'function' && matchMedia('(min-width: 600px)').matches ? 128 : 96;
  }
  /** The head board's strip: taller where there is room to read the histogram. */
  function headStripH() {
    return typeof matchMedia === 'function' && matchMedia('(min-width: 600px)').matches ? 40 : 32;
  }
  /** An item page's head window (§6.4g): a picture at its own shape, never cropped (a wide one a plate
      over the words, an upright or square one beside them), graded as everywhere; else the label at
      tier L, an episode's with its own date. A picture that fails to load gives way to the label. */
  function heroArt(s, ep, pic) {
    const label = () => {
      const w = pictureWindow({ ...(s || {}), picture: null }, 320, false, ep);
      if (s && s.kind === 'person') w.classList.add('g-round');
      return w;
    };
    const a = pic && pic.url ? API.artAspect(pic) : null;
    if (!a || Math.min(pic.width, pic.height) < 160) return { node: label(), shape: 'label' };
    const shape = a > API.wideAspect ? 'wide' : 'upright';
    const dpr = typeof devicePixelRatio === 'number' && devicePixelRatio > 1 ? 2 : 1;
    const desk = typeof matchMedia === 'function' && matchMedia('(min-width: 600px)').matches;
    const px = shape === 'wide' ? (desk ? 880 : 400) : Math.min(320, 400 * a);
    const win = el('span', { class: 'g-window g-shaped', 'aria-hidden': 'true', style: `--a: ${a.toFixed(3)}`, dataset: { fill: 'shaped', shape } });
    const img = el('img', { src: API.artURL(pic, px * dpr), alt: '', decoding: 'async', width: pic.width, height: pic.height,
                            style: `filter: url(#${gradeFilter(pic)})` });
    // The label holds the window until the picture has loaded, so a head never opens on an empty square (PLAYS-DESIGN §2.16 rule 9).
    const under = label();
    under.classList.add('g-under');
    img.addEventListener('load', () => { under.remove(); win.dataset.loaded = '1'; });
    img.addEventListener('error', () => {
      const head = win.closest('.g-head');
      if (head) head.dataset.shape = 'label';
      win.replaceWith(label());
    });
    // A phone's portrait fills the card, cropped toward the face (§6.4g rule 2); the CSS applies it under 600 px.
    const top = API.headCrop(pic);
    if (top !== null) { win.dataset.crop = '1'; img.style.objectPosition = `50% ${(top * 100).toFixed(1)}%`; }
    win.append(under, img);
    return { node: win, shape };
  }
  function headBoard({ series, kicker, name, facts, first, last, picture, href = null, years = null, mark = null, ep = null, win = null, hero = false, markYear = null, id = null }) {
    if (hero) {
      const pic = picture !== undefined ? picture : series && (series.picture !== undefined ? series.picture : series.art);
      const art = win ? { node: win, shape: 'label' } : heroArt(series, ep, pic);
      return el('header', { class: 'g-head g-head-hero', dataset: { genre: (series && series.genre) || '', shape: art.shape } },
        el('div', { class: 'g-head-art' }, art.node),
        el('div', { class: 'g-head-text' },
          kicker ? el('span', { class: 'g-kicker caption' }, ...[].concat(kicker)) : null,
          el('h1', { class: 'g-head-name', ...(id ? { id } : {}), tabindex: '-1', dataset: { step: String(API.headNameStep(name)) } }, name),
          eventLine(facts || [], 'caption g-head-facts')),
        mark || (first || last || (years && years.length) ? runStrip(first, last, 'g-strip g-head-strip', headStripH(), years, markYear) : null));
    }
    const slot = headSlot();
    const lead = picture === undefined ? series : { ...series, picture };
    const nm = { class: 'g-head-name', dataset: { step: String(API.headNameStep(name)) } };
    return el(href ? 'a' : 'header', { class: `g-head${href ? ' g-head-link' : ''}`, ...(href ? { href } : {}),
                                       dataset: { genre: (series && series.genre) || '' } },
      win || pictureWindow(lead, slot, false, ep),
      el('div', { class: 'g-head-text' },
        kicker ? el('span', { class: 'g-kicker caption' }, ...[].concat(kicker)) : null,
        href ? el('p', nm, name) : el('h1', { ...nm, tabindex: '-1' }, name),
        eventLine(facts || [], 'caption g-head-facts')),
      mark || (first || last || (years && years.length) ? runStrip(first, last, 'g-strip g-head-strip', headStripH(), years) : null));
  }
  /** A date as an event line's fact: abbreviated month, at the catalog's precision (R1, the same on every
      platform), never an ISO string, and never broken across lines. */
  function factDate(iso) { return iso ? API.mediumDate(iso).replace(/ /g, '\u00a0') : null; }
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  /** The date block: the month and year in small caps over the day, on the series' board; an undated
      numbered episode says "No." over its number. */
  function dateBlock(ep, genre, key) {
    const d = ep.date || '';
    const [y, mo, day] = [d.slice(0, 4), +d.slice(5, 7) || 0, +d.slice(8, 10) || 0];
    let small = '', big = '';
    if (day && mo) { small = `${MON[mo - 1]} \u2019${y.slice(2)}`; big = String(day); }
    else if (mo) { small = `\u2019${y.slice(2)}`; big = MON[mo - 1]; }
    else if (y) { big = y; }
    else if (ep.num !== null && ep.num !== undefined) { small = 'No.'; big = String(ep.num); }
    const b = el('span', { class: 'g-date', 'aria-hidden': 'true', dataset: { genre: genre || '' } },
      el('span', { class: 'g-date-small' }, small), el('span', { class: 'g-date-big', dataset: { len: String(big.length) } }, big));
    if (!genre && key) b.dataset.series = key;
    return b;
  }
  /** The hour where the date block stands, for a schedule: "8:30" large over "PM ET". */
  function hourBlock(hour, key) {
    const [big, ...small] = hour.split(' ');
    const b = el('span', { class: 'g-date', 'aria-hidden': 'true', dataset: { genre: '', series: key } },
      el('span', { class: 'g-date-big', dataset: { len: String(big.length) } }, big), el('span', { class: 'g-date-small' }, small.join(' ')));
    return b;
  }
  /** The episode a window was drawn for (its date and number), or null for the show. */
  const windowEp = (n) => (n.dataset.epDate || n.dataset.epNum ? { date: n.dataset.epDate || null, num: n.dataset.epNum ?? null } : null);
  /** Fills windows and date blocks that know only their series key, from the series index. */
  let gPending = false;
  function paintGrammar() {
    if (gPending) return;
    gPending = true;
    queueMicrotask(() => {
      gPending = false;
      const nodes = [...document.querySelectorAll('.g-window[data-series]:not([data-done]), .g-date[data-series]:not([data-done])')];
      if (!nodes.length) return;
      nodes.forEach(n => { n.dataset.done = '1'; });
      API.seriesIndex().then(({ byKey }) => nodes.forEach(n => {
        const s = byKey.get(n.dataset.series);
        if (!s) return;
        if (n.classList.contains('g-window')) fillWindow(n, s, +n.dataset.slot || 48, false, windowEp(n));
        else n.dataset.genre = s.genre || '';
      })).catch(() => nodes.forEach(n => { delete n.dataset.done; }));
    });
  }
  new MutationObserver(paintGrammar).observe(document.body, { childList: true, subtree: true });

  /* ---- Rows and cards ---- */

  /** An episode row (§6.4b): the visual (the date block in one series' list, the series' window where
      series mix; R1, the date leads), the title, the sub line, the length, Play. */
  function episodeRow(ep, { showSeries = false, note = null, genre = null, dated = true } = {}) {
    const progress = Store.progress(ep.id);
    const dateText = ep.date && (ep.date.length === 10 ? fmtLongDate(ep.date) : API.mediumDate(ep.date));
    const sub = eventLine(showSeries ? [ep.seriesName, dated ? factDate(ep.date) || 'Undated' : null, note] : [note]);
    const len = fmtLength(ep.length);
    const link = el('a', { class: 'ep-link g-link', href: `?item=${encodeURIComponent(ep.id)}`,
                           'aria-label': [epTitle(ep), showSeries ? ep.seriesName : null, dateText || 'Undated', note, len].filter(Boolean).join(', ') },
      showSeries || API.undatedBare(ep) ? pictureWindow({ key: ep.series, name: ep.seriesName, ...(genre ? { genre } : {}) }, 48, false, ep) : dateBlock(ep, genre, ep.series),
      el('span', { class: 'g-text' },
        el('span', { class: 'ep-title body-strong' }, epTitle(ep)),
        sub ? el('span', { class: 'ep-sub' }, sub) : null,
        progress > 0 ? el('span', { class: 'ep-progress', 'aria-hidden': 'true' },
          el('span', { style: null, dataset: { p: String(Math.round(progress * 100)) } })) : null));
    const row = el('li', { class: 'ep-row g-row' }, link,
      len ? el('span', { class: 'g-len tabular', 'aria-hidden': 'true' }, len) : null,
      ep.url ? el('button', {
        type: 'button', class: 'icon-btn g-play', 'aria-label': `Play ${epTitle(ep)}, ${API.mediumDate(ep.date) || 'undated'}`,
        onclick: () => Player.load({ ...ep, title: epTitle(ep) }),
      }, icon('play')) : null);
    return row;
  }
  function episodeList(eps, opts) {
    const ul = el('ul', { class: 'ep-list' });
    eps.forEach(e => ul.append(episodeRow(e, opts)));
    paintProgress(ul);
    return ul;
  }
  /** Progress widths are set from data-p so the stylesheet keeps no inline styles. */
  function paintProgress(root) {
    root.querySelectorAll('.ep-progress > span[data-p]').forEach(s => { s.style.width = `${s.dataset.p}%`; });
  }

  /** One line of that night's schedule (§6.4f): the hour, the show, the episode and its network. The
      episode the page is about is marked in its place and is not a link to itself. */
  function nightRow(ep, here) {
    const hour = API.hourET(ep.airTime);
    const name = ep.title && !API.uploadTagged(ep.title) ? API.titleDates(ep.title) : null;
    const len = fmtLength(ep.length);
    const label = [hour, ep.seriesName, name, ep.network, len].filter(Boolean).join(', ');
    const sub = eventLine([name, ep.network]);
    const words = [hour ? hourBlock(hour, ep.series) : pictureWindow({ key: ep.series, name: ep.seriesName }, 48, false, ep),
      el('span', { class: 'g-text' }, el('span', { class: 'ep-title body-strong' }, ep.seriesName),
        sub ? el('span', { class: 'ep-sub' }, sub) : null)];
    if (here) {
      return el('li', { class: 'ep-row g-row night-here', 'aria-current': 'true' },
        el('div', { class: 'ep-link g-link' }, el('span', { class: 'sr-only' }, `This episode: ${label}`), ...words),
        len ? el('span', { class: 'g-len tabular', 'aria-hidden': 'true' }, len) : null);
    }
    return el('li', { class: 'ep-row g-row' },
      el('a', { class: 'ep-link g-link', href: `?item=${encodeURIComponent(ep.id)}`, 'aria-label': label }, ...words),
      len ? el('span', { class: 'g-len tabular', 'aria-hidden': 'true' }, len) : null,
      ep.url ? el('button', {
        type: 'button', class: 'icon-btn g-play', 'aria-label': `Play ${name || ep.seriesName}`,
        onclick: () => Player.load({ ...ep, title: epTitle(ep) }),
      }, icon('play')) : null);
  }
  /** "That night on the radio" (contract §3.3b) into `box`, which stays hidden when there is no
      schedule: 12 rows, then "All of that night". `live` says the box still shows this episode. */
  async function paintNight(box, date, id, headingId, live) {
    const all = await API.sameDay(date, id);
    if (!all.length || !live()) return;
    // The length and Play come from each episode's shard; a row the shard cannot fill still shows and opens.
    const read = async (part) => {
      const found = await API.episodesByIds(part.map(r => r.id)).catch(() => []);
      const got = new Map(found.map(e => [e.id, e]));
      return part.map(r => ({ ...r, ...got.get(r.id), airTime: r.airTime }));
    };
    const first = API.nightWindow(all, id);
    const ul = el('ul', { class: 'ep-list night-list' });
    const fill = (rows) => { ul.replaceChildren(...rows.map(r => nightRow(r, r.id === id))); paintGrammar(); };
    const shown = await read(first.shown);
    if (!live()) return;
    const more = first.more ? el('button', { type: 'button', class: 'btn btn-ghost night-all' }, 'All of that night') : null;
    if (more) {
      more.addEventListener('click', async () => {
        more.disabled = true;
        const rows = await read(all);
        if (!live()) return;
        const added = rows.findIndex((r, i) => (i < first.from || i >= first.from + first.shown.length) && r.id !== id);
        fill(rows);
        more.remove();
        ul.children[added]?.querySelector('a')?.focus();
      });
    }
    box.replaceChildren(el('h2', { class: 'section-header', id: headingId }, 'That night on the radio'), ul, ...(more ? [more] : []));
    fill(shown);
    box.setAttribute('aria-labelledby', headingId);
    box.hidden = false;
  }

  function shelf(title, items, idBase) {
    const h = el('h2', { class: 'section-header', id: `${idBase}-h` }, title);
    const ul = el('ul', { class: 'rail g-rail', 'aria-labelledby': `${idBase}-h` });
    items.forEach(s => ul.append(showTile(s)));
    return el('section', { class: 'shelf' }, h, ul);
  }
  /** A series in a list (§6.4b's row): its window, the name, an event line of its facts. */
  function seriesRow(s) {
    const sub = eventLine([s.network, years(s.first, s.last) || 'Undated',
      s.episodes ? plural(s.episodes, 'episode', 'episodes') : null]);
    return el('li', { class: 'series-row g-row' },
      el('a', { class: 'g-link', href: `?series=${encodeURIComponent(s.key)}` },
        pictureWindow(s, 48),
        el('span', { class: 'g-text' }, el('span', { class: 'ep-title body-strong' }, s.name),
          sub ? el('span', { class: 'ep-sub' }, sub) : null)));
  }

  /* ================================================================
     ROUTER
  ================================================================ */

  function parseRoute() {
    const p = API.pathQuery(location.pathname) || new URLSearchParams(location.search);
    if (p.get('item')) return { view: 'episode', id: p.get('item'), p };
    if (p.get('series')) return { view: 'show', key: p.get('series'), p };
    if (p.get('person')) return { view: 'person', id: p.get('person'), p };
    if (p.get('drama')) return { view: 'drama', id: p.get('drama'), p };
    if (p.get('read-room') !== null) return { view: 'readroom', p };
    if (p.get('class')) return { view: 'class', p };
    if (p.get('read')) return { view: 'reader', id: p.get('read'), p };
    if (p.get('production') || p.get('play')) return { view: 'plays', p };
    if (p.get('cast') || (p.get('script') || '').startsWith('own-') || (p.get('view') === 'record' && p.get('add'))) return { view: 'own', p };
    const old = p.get('view');
    const playsInBrowse = old === 'browse' && p.get('kind') === 'plays';
    if (RENAMED[old] || playsInBrowse) {
      p.set('view', playsInBrowse ? 'record' : RENAMED[old]);
      if (p.get('view') === 'record') { p.delete('kind'); p.delete('script'); }
      history.replaceState(history.state, '', `?${p}${location.hash}`);
    }
    return { view: VIEW_OF[p.get('view')] || 'listen', p };
  }

  let firstRoute = true;
  let litTab = 'home';
  /** Entries the app itself pushed in this tab (history.state.i): 0 for a link opened cold, where back could leave the site. */
  const inApp = () => !!(history.state && history.state.i > 0);
  function route(mode = 'nav') {
    takeRoomLink();
    takeInviteLink();
    ReadUI.takeClassLink();
    const r = parseRoute();
    stopScene();
    // The reader (WEB-DESIGN §4.16) takes the whole height: the tab bar and sidebar step aside.
    document.body.classList.toggle('reading', r.view === 'reader');
    // Adding and correcting a script (§4.21) are full-height too; the sidebar stays.
    document.body.classList.toggle('scripting', r.view === 'own');
    if (r.view !== 'own' || r.p.get('cast')) OwnUI.leave();
    if (r.view !== 'own' || !r.p.get('cast')) EarUI.leave();
    if (r.view !== 'reader' && r.view !== 'readroom') Reader.close();
    if (r.view !== 'readroom') ReadUI.pause();
    if (r.view !== 'class') ClassUI.leave();
    if (r.view !== 'library') { VoiceSettings.leave(); libraryShown = false; }
    VIEWS.forEach(v => { $(`view-${v}`).hidden = v !== r.view; });
    // A show, episode, or person page lights the tab it was opened from; a direct link lights Search (§4.1).
    const tab = (['show', 'episode', 'person'].includes(r.view) && history.state && history.state.from) || TAB_OF[r.view];
    litTab = tab;
    document.querySelectorAll('[data-nav]').forEach(a => {
      const on = a.dataset.nav === tab;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (r.view !== 'plays' && r.view !== 'invite' && r.view !== 'drama') PlaysUI.leave();
    ({ listen: renderListen, show: renderShow, episode: renderEpisode, person: renderPerson,
       radio: renderRadio, surprise: renderSurprise, record: renderRecord, own: (r) => (r.p.get('cast') ? EarUI : OwnUI).render(r, playsHelpers), plays: renderPlays, reader: renderReader, readroom: (r) => ReadUI.render(r, playsHelpers), class: (r) => ClassUI.render(r, playsHelpers), invite: renderInvite, drama: renderDrama, search: renderSearch,
       library: renderLibrary })[r.view](r);
    if (r.view === 'reader' || r.view === 'plays' || (r.view === 'own' && r.p.get('cast'))) VoicesStep.shared().firstUse();
    moveAfterRoute(r.view, mode);
    firstRoute = false;
  }

  /* Scroll and focus move only on a real navigation (WEB-DESIGN §3.3). A redraw of the same view holds both and
     gives focus back to the control the person used; Back puts the place back, paging included. */
  let pendingHeading = null;   // a view whose h1 has not landed yet
  let pendingFocus = null;     // { view, key }: the control to hand focus back to once the redraw lands
  let pendingPlace = null;     // { y, shown } a Back is restoring
  let pagedShown = 0;          // how many tiles the paged grid on screen has drawn
  let placeToken = 0;
  let stampTimer = null;
  const labelOf = (x) => x.getAttribute('aria-label') || (x.textContent || '').trim().slice(0, 60);
  function focusKeyOf(a) {
    const main = $('main-content');
    if (!a || a === document.body || !main.contains(a) || !a.matches('button, a[href], select, input, summary, [tabindex]')) return null;
    const holder = a.closest('[id^="view-"]');
    const label = labelOf(a);
    const same = holder ? [...holder.querySelectorAll(a.tagName)].filter(x => labelOf(x) === label) : [];
    return { id: a.id || '', tag: a.tagName, label, view: holder ? holder.id : '', n: Math.max(0, same.indexOf(a)) };
  }
  function refocus(key, root) {
    if (!key) return false;
    const now = document.activeElement;
    if (now && now !== document.body && document.contains(now) && !now.closest('[hidden]')) return true;
    const scope = (key.view && document.getElementById(key.view)) || root || $('main-content');
    let t = key.id ? document.getElementById(key.id) : null;
    if (!t) {
      const c = [...scope.querySelectorAll(key.tag)].filter(x => labelOf(x) === key.label);
      t = c[Math.min(key.n, c.length - 1)] || null;
    }
    if (t && t.disabled) t = (t.closest('li') || scope).querySelector('button:not(:disabled), a[href]');
    if (!t) return false;
    t.focus({ preventScroll: true });
    return true;
  }
  function holdScroll(y) {
    const main = $('main-content');
    const mine = ++placeToken;
    let n = 0;
    const step = () => {
      if (mine !== placeToken) return;
      main.scrollTop = y;
      if (Math.abs(main.scrollTop - y) > 1 && ++n < 60) requestAnimationFrame(step);
    };
    step();
  }
  function moveAfterRoute(view, mode) {
    const plan = RouteCore.plan({ mode, first: firstRoute });
    const main = $('main-content');
    placeToken++;
    pendingHeading = null;
    if (plan.focus === 'same') { if (pendingFocus) refocus(pendingFocus.key); }
    else pendingFocus = null;
    if (plan.scroll === 'top') main.scrollTop = 0;
    if (plan.scroll === 'restore') { if (pendingPlace) holdScroll(pendingPlace.y); else main.scrollTop = 0; }
    if (plan.focus === 'heading') {
      const h = $(`view-${view}`).querySelector('h1');
      if (h) h.focus({ preventScroll: true }); else pendingHeading = view;
    }
  }
  /** A box that was filling has landed: hand focus to the heading that just arrived, or back to the control the person used. */
  function landed(box) {
    const lost = () => { const a = document.activeElement; return !a || a === document.body || !document.contains(a) || !!a.closest('[hidden]'); };
    if (pendingHeading && box.closest(`#view-${pendingHeading}`) && lost()) {
      const h = $(`view-${pendingHeading}`).querySelector('h1');
      if (h) { h.focus({ preventScroll: true }); pendingHeading = null; }
    }
    if (pendingFocus && box.closest(`#${pendingFocus.view}`) && refocus(pendingFocus.key)) pendingFocus = null;
  }
  /** Same view, new state: filters, scopes, sides, queue moves. The address is replaced, nothing else moves. */
  function update(href) {
    const main = $('main-content');
    const y = main.scrollTop;
    pendingPlace = null;
    pendingFocus = (() => { const key = focusKeyOf(document.activeElement); return key && { view: key.view, key }; })();
    if (href) history.replaceState(history.state, '', href);
    route('update');
    holdScroll(y);
  }
  /** Where this entry was left, kept in its history state so Back can return to it. */
  function stampPlace() {
    clearTimeout(stampTimer);
    stampTimer = null;
    history.replaceState(RouteCore.stamp(history.state, $('main-content').scrollTop, pagedShown), '');
  }
  $('main-content').addEventListener('scroll', () => {
    if (stampTimer) clearTimeout(stampTimer);
    const at = location.href;
    stampTimer = setTimeout(() => { stampTimer = null; if (location.href === at) stampPlace(); }, 150);
  }, { passive: true });
  /** `?room=CODE` (DEEP_LINKS.md): opens the join sheet with the code filled in, then leaves the address. */
  function takeRoomLink() {
    const p = new URLSearchParams(location.search);
    const code = p.get('room');
    if (code === null) return;
    p.delete('room');
    const q = p.toString();
    history.replaceState(history.state, '', q ? `?${q}` : location.pathname);
    TogetherUI.open(code);
  }

  /** An ear drama invite (DEEP_LINKS.md, PLAYS-DESIGN §11.7 rule 3): held for this tab, cleared from the address, shown on its own page. */
  function takeInviteLink() {
    const tok = PlaysShare.inviteToken(location);
    if (!tok) return;
    PlaysShare.holdInvite(tok);
    history.replaceState(history.state, '', '?view=invite');
  }

  function setTitle(...parts) { document.title = [...parts.filter(Boolean), 'Ear Drama'].join(' · '); }

  function navigate(href, replace = false) {
    if (!replace) stampPlace();
    pendingPlace = null;
    pagedShown = 0;
    if (replace) history.replaceState(history.state, '', href); else history.pushState({ i: ((history.state && history.state.i) || 0) + 1, from: litTab }, '', href);
    route();
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="?"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (a.closest('dialog[open]')) a.closest('dialog').close();
    navigate(a.getAttribute('href'));
  });
  window.addEventListener('popstate', () => {
    clearTimeout(stampTimer);
    stampTimer = null;
    pendingPlace = RouteCore.restoreOf(history.state);
    route('pop');
  });

  /* ================================================================
     LISTEN
  ================================================================ */

  /* Home (WEB-DESIGN §4.2, Decision 075): what is on the air, then rows each filled
     by one published rule. Every row is its own box with its own four states, so one file that
     fails never blanks the page; a row whose rule yields nothing is absent. */
  function renderListen(r) {
    setTitle();
    const body = $('listen-body');
    const liveBox = el('div', { class: 'home-live-box' });
    const resumeBox = el('div');
    const dialBox = el('div');
    const startBox = el('div');
    const recordBox = el('div', { class: 'ear-drama-only' });
    const dayBox = el('div');
    const voicesBox = el('div');
    const madeBox = el('div', { class: 'ear-drama-only' });
    const leadBox = el('div', { class: 'ear-drama-only' });
    // §4.2r rhythm (Decision 105): the hero (L), Resume (S), the dial (S), Start a show (M), Today's scene (L),
    // This day in radio (L), voices (S), Made here (M).
    body.replaceChildren(liveBox, resumeBox, dialBox, leadBox, startBox, recordBox, dayBox, voicesBox, madeBox);

    // §4.2r rule 5: rows that show shows wait for the rows above them, then skip any show already drawn.
    const started = API.homeStarted(Store.history(), Store.positions(), 2);
    const wide = onTV() || (body.clientWidth || innerWidth) >= 700;
    const above = homeOrder(started.slice(0, wide ? 2 : 1)
      .flatMap(({ episode: e }) => [e.series, e.id.split('|')[0]]));
    const heroStage = above.stage();
    const startStage = above.stage();
    const dayStage = above.stage();
    renderLiveBlock(liveBox, dialBox, heroStage);
    if (started.length) resumeBox.append(resumeSection(started));
    const shelves = API.homeShelves();
    homeChipRow(startBox, 'Start a show', r.p, async () => {
      const [s, m] = await Promise.all([shelves, API.manifest()]);
      manifest = m;
      const start = s.start.map(x => ({ ...x, param: 'start', label: x.rule === 'mostDownloaded' ? 'Most downloaded' : genreLabel(x.genre) }));
      const length = s.length.map(x => ({ ...x, param: 'length', label: BAND_LABEL[x.key] }));
      return [...start.slice(0, 1), ...length, ...start.slice(1)];
    }, startStage);
    if (!onTV()) renderTodaysPlay(recordBox);
    homeRow(dayBox, null, async () => {
      const today = new Date();
      try {
        const [rows, idx, m, seen] = await Promise.all([API.thisDay(today, undefined, Infinity), API.seriesIndex(), API.manifest(), dayStage.above]);
        manifest = m;
        return { rows, idx, today, seen };
      } finally { dayStage.done(); }
    }, ({ rows, idx, today, seen }, box) => {
      if (!rows.length) return false;
      box.append(dayAndNight(rows, idx, today, seen));
      return true;
    });
    homeRow(voicesBox, ['Most heard voices', el('a', { class: 'caption', href: '?view=search&scope=voices' }, 'All voices')],
      () => API.voices(12), (voices, box) => {
        if (!voices.length) return false;
        box.append(el('ul', { class: 'g-faces-rail' }, ...voices.slice(0, 12).map(p => voiceFace(p))),
          ...[pictureCredit(voices.slice(0, 12).map(p => p.art))].filter(Boolean));
        return true;
      });
    if (!onTV()) {
      PlaysUI.newDramas(playsHelpers).then((sec) => { if (sec) (sec.dataset.lead ? leadBox : madeBox).replaceChildren(sec); })
        .catch((e) => console.error(e));
    }
  }

  const BAND_LABEL = { under15: 'Under 15 min', about30: 'About 30 min', hour: 'An hour' };

  /** A Home row: its heading (or none, for the day board's own), then the loader's result, or the
      row's own problem state with Try again. `render` returns false when the rule yields nothing,
      and the row is removed. */
  let homeRowSeq = 0;
  function homeRow(box, head, loader, render) {
    const id = `home-row-${++homeRowSeq}`;
    const content = el('div');
    const [title, ...right] = [].concat(head || []);
    const sec = el('section', { class: 'shelf', 'aria-labelledby': title ? id : null },
      title ? el('div', { class: 'block-head' }, el('h2', { class: 'section-header', id }, title), ...right) : null, content);
    box.replaceChildren(sec);
    load(content, loader, (data, c) => { if (render(data, c) === false) box.replaceChildren(); });
  }

  /** Home's draw order for shows (§4.2r rule 5): each stage's `above` resolves to the shows drawn higher
      up once every stage before it is done; a stage adds its own (API.homeShows) and calls `done`, on
      failure too, so one row that fails never holds the rows under it. */
  function homeOrder(first = []) {
    const seen = new Set(first.filter(Boolean));
    let chain = Promise.resolve();
    return {
      stage() {
        let release;
        const mine = new Promise((r) => { release = r; });
        const above = chain.then(() => seen);
        chain = above.then(() => mine);
        return { above, done: () => release() };
      },
    };
  }

  /** Home's Resume row (§4.2 item 3): one card under 700 wide, two from 700 and on a TV; it never wraps or grows.
      A card plays from where it stopped; its show's name opens the episode; History stands at the heading's right. */
  function resumeSection(cards) {
    const ul = el('ul', { class: 'home-resume-list' }, ...cards.map(({ episode: ep, left }) => {
      const href = `?item=${encodeURIComponent(ep.id)}`;
      const name = ep.seriesName || epTitle(ep);
      const progress = Store.progress(ep.id);
      return el('li', { class: 'home-resume' },
        pictureWindow({ key: ep.series, name: ep.seriesName }, 76, false, ep),
        el('span', { class: 'g-text' },
          el('a', { class: 'home-resume-name body-strong', href }, name),
          el('span', { class: 'ep-sub home-resume-title' }, epTitle(ep)),
          el('span', { class: 'home-resume-state' },
            progress > 0 ? el('span', { class: 'ep-progress', 'aria-hidden': 'true' },
              el('span', { dataset: { p: String(Math.round(progress * 100)) } })) : null,
            left === null ? null : el('span', { class: 'caption tabular' }, API.resumeLeft(left)))),
        ep.url ? el('button', { type: 'button', class: 'icon-btn icon-btn-primary home-resume-play',
          'aria-label': ['Resume', name, epTitle(ep), left === null ? null : API.resumeLeft(left)].filter(Boolean).join(', '),
          onclick: () => Player.load({ ...ep, title: epTitle(ep) }) }, icon('play')) : null);
    }));
    paintProgress(ul);
    return el('section', { class: 'block home-resume-block', 'aria-labelledby': 'resume-h' },
      el('div', { class: 'block-head' }, el('h2', { class: 'section-header', id: 'resume-h' }, 'Resume'),
        el('a', { class: 'caption home-history', href: '?view=library&side=listen&list=history' }, 'History')),
      ul);
  }

  /** An episode as a show tile with Play on it: its series' window and name, the title and length. */
  function episodeTile(ep, idx) {
    const s = (idx && idx.byKey.get(ep.series)) || { key: ep.series, name: ep.seriesName || '' };
    const li = showTile(s, { href: `?item=${encodeURIComponent(ep.id)}`, facts: [epTitle(ep), fmtLength(ep.length)], ep });
    li.classList.add('g-tile-playable');
    if (ep.url) {
      li.append(el('button', { type: 'button', class: 'icon-btn icon-btn-primary g-tile-play',
        'aria-label': `Play ${epTitle(ep)}, ${s.name}`, onclick: () => Player.load({ ...ep, title: epTitle(ep) }) }, icon('play')));
    }
    return li;
  }

  /** Start a show: chips over a rail of first episodes, one chosen at a time, each a published shelf
      (`start=`/`length=` in the URL). */
  function homeChipRow(box, title, params, loader, stage) {
    let higher = null;   // the shows drawn above this row, as they were when it first drew
    const guarded = async () => {
      try { return await loader(); } catch (e) { stage.done(); throw e; }
    };
    homeRow(box, title, guarded, (shelves, content) => {
      if (!shelves.length) { stage.done(); return false; }
      let on = shelves.find(s => params.get(s.param) === s.key) || shelves[0];
      const railBox = el('div');
      const chips = shelves.length > 1 ? el('div', { class: 'segmented segmented-scroll home-chips', role: 'group', 'aria-label': title },
        ...shelves.map(s => el('button', { type: 'button', 'aria-pressed': String(s === on), onclick: (e) => {
          if (s === on) return;
          on = s;
          chips.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
          const p = new URLSearchParams(location.search);
          p.set('view', 'home');
          p.delete('start');
          p.delete('length');
          if (s !== shelves[0]) p.set(s.param, s.key);
          history.replaceState(history.state, '', `?${p}`);
          fill();
        } }, s.label))) : null;
      const fill = () => load(railBox, async () => {
        try {
          const [all, idx, seen] = await Promise.all([API.episodesByIds(on.episodes), API.seriesIndex(), stage.above]);
          // The first draw adds this row's shows for the rows below; a chip changed later skips only the rows above.
          if (higher) return [API.homeShows(all, new Set(higher)), idx];
          higher = new Set(seen);
          return [API.homeShows(all, seen), idx];
        } finally { stage.done(); }
      }, ([eps, idx], b) => {
        if (!eps.length) { b.append(stateBox('empty', { text: 'Nothing here yet.' })); return; }
        b.append(el('ul', { class: 'rail g-rail', 'aria-label': on.label }, ...eps.map(ep => episodeTile(ep, idx))));
      });
      if (!chips) content.previousElementSibling.querySelector('h2').textContent = `${title}: ${on.label}`;
      content.append(...[chips, railBox].filter(Boolean));
      fill();
      return true;
    });
  }

  /* On the air (§4.2 item 2): tonight's slot on now, else the first genre station with a playable
     slot; Listen live is Stations' own tune-in. Repainted on the clock and on the player. */
  let homeLive = null;        // { box, day, stations, idx }
  let homeLiveTimer = null;
  let homeLiveSeq = 0;
  function renderLiveBlock(box, dialBox, stage) {
    clearInterval(homeLiveTimer);
    homeLive = null;
    const mine = ++homeLiveSeq;
    const gather = async () => {
      const [day, stations, idx, seen] = await Promise.all([API.tonight(API.localDate(new Date(clockNow()))),
        API.stations().catch((e) => { console.error(e); return []; }),
        API.seriesIndex().catch((e) => { console.error(e); return null; }), stage.above]);
      const on = onAirNow(day, stations, clockNow());
      if (on) seen.add(on.slot.episode.id.split('|')[0]);
      return { day, stations, idx };
    };
    const start = (data) => {
      if (mine !== homeLiveSeq) return;
      clearInterval(homeLiveTimer);
      homeLive = { box, dialBox, ...data };
      paintLiveBlock();
      homeLiveTimer = setInterval(() => {
        if ($('view-listen').hidden || !homeLive) { clearInterval(homeLiveTimer); return; }
        paintLiveBlock();
      }, 15000);
    };
    // H10 (b): the last Home's evening and stations are drawn at once from this device; the fetch refreshes behind
    // them and is kept for the next start. With none kept, the first start is the loading state it always was.
    const snap = HomeSnapshot.load(clockNow());
    if (!snap) {
      load(box, async () => {
        try { return await gather(); } finally { stage.done(); }
      }, (data) => { start(data); HomeSnapshot.save(HomeSnapshot.build(data, clockNow())); });
      return;
    }
    start({ day: snap.day, stations: snap.stations, idx: null });
    const first = onAirNow(snap.day, snap.stations, clockNow());
    stage.above.then((seen) => { if (first) seen.add(first.slot.episode.id.split('|')[0]); stage.done(); });
    gather().then((data) => {
      start(data);
      HomeSnapshot.save(HomeSnapshot.build(data, clockNow()));
    }).catch((e) => console.error(e)).finally(() => stage.done());
  }
  function onAirNow(day, stations, now) {
    const year = day ? day.evening.slice(0, 4) : null;
    if (day) {
      const w = API.onAir(day.slots, now);
      const s = w.index >= 0 ? day.slots[w.index] : null;
      if (s && s.episode && !s.withheld) return { kicker: `Tonight in ${year}`, slot: s, day };
    }
    let note = null;
    if (day && API.onAir(day.slots, now).phase === 'before') {
      note = `Tonight in ${year} · Starts at ${localClock.format(new Date(day.slots[0].utc_start))}`;
    }
    for (const st of stations) {
      const on = API.onNow(st.slots, now);
      if (on && !on.slot.withheld && on.slot.episode) return { kicker: st.name, slot: on.slot, station: st, note };
    }
    return null;
  }
  /* The hero (§4.2r rule 1): the board of the show on the air, its window at tier L (the show's picture,
     else its label with the evening's year ticked), the kicker, the show's name in page-title type, the
     event line, Listen live and All stations; then the dial (rule 2). */
  function paintLiveBlock() {
    if (!homeLive) return;
    const { box, dialBox, day, stations, idx } = homeLive;
    const now = clockNow();
    const on = onAirNow(day, stations, now);
    const dial = homeDial(stations, now);
    paintInto(dialBox, dial);
    if (!on) { paintInto(box); return; }
    const ep = on.slot.episode;
    const key = ep.id.split('|')[0];
    const show = (idx && idx.byKey.get(key)) || { key, name: ep.series };
    const year = (on.day ? on.day.evening : ep.id.split('|')[1] || '').slice(0, 4);
    const mins = Math.max(0, Math.floor((now - Date.parse(on.slot.utc_start)) / 60000));
    const tuned = Boolean(live && (on.station ? live.station === on.station.genre : live.day === on.day));
    const name = on.kicker;
    const kicker = [el('span', { class: 'home-live-dot', 'aria-hidden': 'true' }), `On the air · ${name}`];
    // Raw upload text never shows (AGENTS.md): a title still carrying an upload's tag gives way to the
    // broadcast's date, composed from the record's own data.
    const date = ep.id.split('|')[1];
    const title = ep.title && !API.uploadTagged(ep.title) ? epTitle(ep) : factDate(date && /^\d{4}/.test(date) ? date : null);
    const go = el('button', { type: 'button', class: 'btn btn-primary btn-live-home', 'aria-pressed': tuned ? 'true' : null,
      'aria-label': tuned ? `Listening live to ${name}, stop` : `Listen live to ${name}` }, icon('live'),
      el('span', {}, tuned ? 'Listening live' : 'Listen live'));
    go.addEventListener('click', async () => {
      if (tuned) { Player.pause(); stopLive(); paintLiveBlock(); return; }
      go.disabled = true;
      try {
        if (on.station) await tuneInStation(on.station);
        else tuneIn(on.day, await eveningDetails(on.day));
      } catch (err) {
        console.error(err);
        go.disabled = false;
        announce('This did not load.', true);
      }
      paintLiveBlock();
    });
    const href = `?item=${encodeURIComponent(ep.id)}`;
    paintInto(box, el('section', { class: 'home-live', 'aria-labelledby': 'live-h', dataset: { genre: show.genre || '' } },
      el('a', { class: 'home-live-win', href, tabindex: '-1', 'aria-hidden': 'true' },
        heroWindow(/^\d{4}$/.test(year) ? { ...show, tickYear: +year } : show)),
      el('div', { class: 'home-live-text' },
        el('p', { class: 'g-kicker caption', id: 'live-h' }, ...kicker),
        el('a', { class: 'home-live-name', href, dataset: { step: String(API.headNameStep(show.name || ep.series)) } }, show.name || ep.series),
        eventLine([title, `${mins} min in`], 'caption home-live-event'),
        on.note ? el('p', { class: 'caption home-live-note' }, on.note) : null,
        el('div', { class: 'actions home-live-actions' }, go,
          el('a', { class: 'btn btn-ghost', href: '?view=stations' }, 'All stations')))));
  }
  /** The hero's window. On a phone it is the board's full width and short (styles.css), so the picture is cropped
      toward the published face box. */
  function heroWindow(show) {
    const win = pictureWindow(show, 320);
    const face = show.picture && show.picture.face;
    const img = win.querySelector('img');
    if (img && face) img.style.objectPosition = `50% ${Math.round(API.faceFocus(show.picture, 1.5) * 100)}%`;
    return win;
  }
  /** The dial (§4.2r rule 2): every genre station as a small label on its board, its genre's name and
      the show it has on now; the label's one tick is that broadcast's year. A press tunes in. */
  function homeDial(stations, now) {
    if (!stations || !stations.length) return null;
    const items = stations.map((st) => {
      const at = API.onNow(st.slots, now);
      const ep = at && !at.slot.withheld && at.slot.episode;
      const yr = ep ? +String(ep.id.split('|')[1] || '').slice(0, 4) : 0;
      const tuned = Boolean(live && live.station === st.genre);
      const b = el('button', { type: 'button', class: 'home-dial-st', disabled: ep ? null : true, 'aria-pressed': tuned ? 'true' : null,
        dataset: { genre: st.genre },
        'aria-label': ep ? `${tuned ? 'Listening live to' : 'Listen live to'} ${st.name}: ${ep.series}` : `${st.name}: nothing on` },
        pictureWindow({ kind: 'station', name: st.name, genre: st.genre, tickYear: yr >= 1900 ? yr : undefined, picture: null }, 56),
        el('span', { class: 'home-dial-name caption' }, st.name),
        el('span', { class: 'home-dial-on caption' }, ep ? ep.series : ''));
      b.addEventListener('click', async () => {
        if (tuned) { Player.pause(); stopLive(); paintLiveBlock(); return; }
        b.disabled = true;
        try { await tuneInStation(st); } catch (err) { console.error(err); announce('This did not load.', true); }
        b.disabled = false;
        paintLiveBlock();
      });
      return el('li', {}, b);
    });
    return el('nav', { class: 'home-dial', 'aria-label': 'Stations' }, el('ul', { class: 'home-dial-list' }, ...items));
  }
  Player.onChange(() => { if (homeLive && !$('view-listen').hidden) paintLiveBlock(); });

  /* Record a play on Home (§4.2 item 5): today's scene, then the open parts of shared productions. */
  function renderTodaysPlay(box) {
    homeRow(box, 'Record a play', async () => {
      const [scene, open] = await Promise.all([loadScene(),
        PlaysUI.openParts(playsHelpers).catch((e) => { console.error(e); return null; })]);
      return { scene, open };
    }, ({ scene, open }, content) => {
      if (!scene) return false;
      content.append(sceneCard(scene, { wide: true }));
      if (open) content.append(open);
      return true;
    });
  }

  /** Today's scene: its library row, and the whole script when it loads (the card falls back to the row's opening). */
  async function loadScene() {
    const row = PlaysCore.todaysScene(await API.playLibrary(), API.localDate(new Date(clockNow())));
    if (!row) return null;
    const whole = Array.isArray(row.lines) ? row : await API.playScript(row.id).catch((e) => { console.error(e); return null; });
    return { row, whole };
  }

  /* Today's scene (§4.2 item 5, §4.15 item 2): a short play for two on the drama board, its opening
     speeches set as a page in the play's own words, then Try a line (the studio on the second voice's
     first line, the first voice read by the cast), Hear it (the opening read aloud live by the cast's
     device voices, never kept) and Read. */
  let sceneVoice = null;
  function sceneCard({ row, whole }, { wide = false } = {}) {
    const script = whole || row;
    const id = row.id;
    const lines = PlaysCore.openingOf(script, 4, ReaderCore);
    const v = PlaysCore.voicesOf(row);
    const facts = [PlaysCore.authorLine(row), FindCore.FORM_LABEL[row.form] || null, `${num.format(v)} ${v === 1 ? 'voice' : 'voices'}`, `About ${num.format(PlaysCore.minutesOf(row))} min`].filter(Boolean);
    const hueOf = (part) => (whole ? PlaysCore.partHue(whole, part) : '') || 'none';
    const page = el('ol', { class: 'pl-scene-page', 'aria-label': 'The opening' },
      ...lines.map(l => el('li', { class: 'pl-scene-sp', dataset: { hue: hueOf(l.part) } },
        el('span', { class: 'pl-scene-who' }, l.name), saidNode('pl-scene-said', l))));
    // The voice you take is the one that answers: the second speaker in the opening, else the second part.
    const speakers = [...new Set(lines.map(l => l.part))];
    const parts = whole ? PlaysCore.castParts(whole).map(p => p.id).filter(p => p.startsWith('role:')) : speakers;
    const mine = speakers[1] || parts.find(p => p !== speakers[0]) || speakers[0] || parts[0];
    const myLine = lines.find(l => l.part === mine);
    const err = el('span', { class: 'caption refusal', role: 'alert' });
    const tryBtn = el('button', { type: 'button', class: 'btn btn-primary' }, icon('mic'), el('span', {}, 'Try a line'));
    tryBtn.addEventListener('click', async () => {
      tryBtn.disabled = true;
      stopScene();
      try {
        const full = whole || await API.playScript(id);
        if (!full) throw new Error('script not found');
        const pid = await Studio.begin(full, mine);
        const at = myLine && myLine.id ? `&line=${encodeURIComponent(myLine.id)}` : '';
        navigate(`?read=${encodeURIComponent(id)}&production=${encodeURIComponent(pid)}&part=${encodeURIComponent(mine)}${at}`);
      } catch (e) {
        tryBtn.disabled = false;
        if (Studio.askAccount(e, () => tryBtn.click())) return;
        console.error(e);
        err.textContent = 'This browser could not save an ear drama.';
      }
    });
    const hear = el('button', { type: 'button', class: 'btn btn-ghost pl-scene-hear', hidden: true }, 'Hear it');
    const items = [...page.children];
    hear.addEventListener('click', async () => {
      if (sceneVoice) { stopScene(); return; }
      const cast = CastUI.castFor({ script: whole });
      const voice = StandInVoice.create({ muted: r0Muted(), cast });
      const run = sceneVoice = { voice, hear, items };
      if (typeof Player !== 'undefined' && Player.pause) Player.pause();
      hear.textContent = 'Stop';
      hear.setAttribute('aria-pressed', 'true');
      for (let i = 0; i < lines.length && sceneVoice === run; i++) {
        items.forEach((li, k) => li.classList.toggle('pl-scene-now', k === i));
        await voice.speak(lines[i].text, lines[i].part);
      }
      if (sceneVoice === run) stopScene();
    });
    // Hear it needs the whole script (the cast) and a voice on this device; Chrome lists voices late.
    const showHear = () => { hear.hidden = !(whole && lines.length && StandInVoice.voices().length); };
    showHear();
    if (whole) StandInVoice.onVoices(showHear);
    const head = el('a', { class: 'pl-scene-head', href: `?play=${encodeURIComponent(id)}` },
      el('p', { class: 'g-kicker caption' }, 'Today’s scene'),
      el('h3', { class: 'pl-scene-title', id: `scene-${id}` }, row.title),
      eventLine(facts.filter(Boolean)));
    const actions = el('div', { class: 'actions actions-one pl-scene-actions' }, tryBtn, hear, PlaysUI.readLink(id));
    // On Home (§4.2r rule 6) the scene is a wide card at the grammar's size: the drama board is the
    // window, holding the script page, and the words beside it stand on the page ground.
    if (wide) {
      return el('section', { class: 'pl-scene pl-scene-wide', 'aria-labelledby': `scene-${id}` },
        head, el('div', { class: 'pl-scene-win', dataset: { genre: PlaysUI.BOARD } }, lines.length ? page : null), actions, err);
    }
    return el('section', { class: 'pl-scene', dataset: { genre: PlaysUI.BOARD }, 'aria-labelledby': `scene-${id}` },
      head, lines.length ? page : null, actions, err);
  }
  function stopScene() {
    const run = sceneVoice;
    if (!run) return;
    sceneVoice = null;
    run.voice.cancel();
    run.items.forEach(li => li.classList.remove('pl-scene-now'));
    run.hear.textContent = 'Hear it';
    run.hear.removeAttribute('aria-pressed');
  }
  const r0Muted = () => new URLSearchParams(location.search).get('mute') === '1';
  function playFacts(script) {
    const v = PlaysCore.voicesOf(script);
    return [PlaysCore.authorLine(script), `${num.format(v)} ${v === 1 ? 'voice' : 'voices'}`,
      `About ${num.format(PlaysCore.minutesOf(script))} min`];
  }


  /* ================================================================
     RECORD (WEB-DESIGN §4.15, Decision 075): yours, today's play, the plays by facet, made here
  ================================================================ */


  /** A play's window (B31 §1.4, §2.1; WEB-DESIGN §6.4r): a picture of the play itself where the row has one (its
      own page also takes a title page or the author's portrait), else the play's label, drawn from the row. */
  const firstAuthor = (script) => { const a = (script.authors || [])[0]; return a ? PlaysCore.authorName(a) : ''; };
  const playArt = (script, page = false) => ({ kind: 'play', name: script.title, author: firstAuthor(script), hue: script.hue, era: script.era,
    life: script.life, voices: PlaysCore.voicesOf(script), cast: PlaysCore.castOf(script), genre: script.hue || '',
    picture: page ? API.playLead(script) : API.playWindowPicture(script) });
  function castWindow(script, slot = 200) {
    const win = pictureWindow(playArt(script), slot);
    win.classList.add('pl-cast');
    return win;
  }
  /** An opening speech's words: a verse speech keeps its printed lines, a turned-over one indented (§4.2 item 7). */
  const saidNode = (cls, l) => (l.verse
    ? el('span', { class: `${cls} pl-verse` }, ...l.verse.map(row => el('span', { class: 'pl-verse-row' }, row)))
    : el('span', { class: cls }, l.text));
  function playTile(script) {
    const v = PlaysCore.voicesOf(script);
    return el('li', { class: 'g-tile-li pl-tile-li' },
      el('a', { class: 'g-tile', href: `?play=${encodeURIComponent(script.id)}`, dataset: { genre: script.hue || '' },
                'aria-label': [script.title, ...playFacts(script)].filter(Boolean).join(', ') },
        castWindow(script),
        el('span', { class: 'g-name', dataset: { step: String(API.nameStep(script.title)) } }, script.title),
        PlaysUI.fingerprint(script),
        el('span', { class: 'g-facts caption' }, FindCore.FORM_LABEL[script.form] ? el('span', {}, FindCore.FORM_LABEL[script.form]) : null,
          el('span', {}, `${num.format(v)} ${v === 1 ? 'voice' : 'voices'}`),
          el('span', {}, `About ${num.format(PlaysCore.minutesOf(script))} min`))),
      PlaysUI.readLink(script.id, { icon: true }));
  }

  /** A grid of play tiles drawn in batches (§4.15): the first PLAY_BATCH, then the next each time the end nears. */
  const PLAY_BATCH = 60;
  function playGrid(list, label) {
    const ul = el('ul', { class: 'g-grid', 'aria-label': label });
    let shown = 0;
    const more = el('div', { class: 'pl-more', 'aria-hidden': 'true' });
    const add = () => {
      const next = list.slice(shown, shown + PLAY_BATCH);
      ul.append(...next.map(playTile));
      shown += next.length;
      if (shown >= list.length) { obs && obs.disconnect(); more.remove(); }
    };
    const obs = typeof IntersectionObserver === 'function' && list.length > PLAY_BATCH
      ? new IntersectionObserver((es) => { if (es.some(e => e.isIntersecting)) add(); }, { root: $('main-content'), rootMargin: '800px 0px' })
      : null;
    add();
    if (obs && shown < list.length) { obs.observe(more); return el('div', {}, ul, more); }
    if (!obs) while (shown < list.length) add();
    return ul;
  }

  /* ---- Finding a play (B31 §3, WEB-DESIGN §4.15 item 3): search, facets, the ways in, the grid ---- */

  /** The library's rows with its index (facets) and collections; a library built before B31 has neither. */
  async function loadFinder() {
    const [index, rows] = await Promise.all([API.playIndex().catch((e) => { console.error(e); return null; }), API.playLibrary()]);
    const collections = index ? await API.playCollections().catch((e) => { console.error(e); return null; }) : null;
    return { index, rows, collections };
  }
  const voicesWord = (n) => (n === 1 ? 'voice' : 'voices');
  /** A block heading: the rule as the title, its count small beside it, and All at the right when there is more. */
  function railHead(id, title, count, href) {
    return el('div', { class: 'block-head' },
      el('h2', { class: 'section-header', id }, title, count !== null && count !== undefined ? el('span', { class: 'pl-count caption tabular' }, num.format(count)) : null),
      href ? el('a', { class: 'caption pl-all', href }, 'All') : null);
  }
  /** A scene for N voices (B31 §3.4): its heading as printed and its minutes, the play (not on its own page), its parts' names; it opens
      the reader at the scene's first line. */
  function sceneTile({ row, scene }, { inPlay = false } = {}) {
    const parts = (scene.parts || []).map(p => titleCase(p));
    const names = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts.join('');
    const label = [row.title, scene.heading, `${scene.minutes} min`, names].filter(Boolean).join(', ');
    const kids = [
      el('span', { class: 'pl-scard-kick caption' }, [scene.heading, `${num.format(scene.minutes)} min`].filter(Boolean).join(' · ')),
      inPlay ? null : el('span', { class: 'pl-scard-title' }, row.title),
      names ? el('span', { class: 'pl-scard-parts caption' }, names) : null];
    const readAt = `?read=${encodeURIComponent(row.id)}&line=${encodeURIComponent(scene.line)}`;
    // A library built before `to` has no range to record: the card opens the reader at the scene, as it did.
    if (!scene.to || document.documentElement.classList.contains('tv')) {
      return el('li', { class: 'pl-scard-li' }, el('a', { class: 'pl-scard', href: readAt, 'aria-label': label }, ...kids));
    }
    // The card records this scene (PLAYS-DESIGN §2.12): its production's cast sheet; Read on the corner opens the reader there.
    const card = el('button', { type: 'button', class: 'pl-scard pl-scard-rec', 'aria-label': `Record ${label}` },
      ...kids);
    kids[0].prepend(el('span', { class: 'pl-scard-mic' }, icon('mic')));
    card.addEventListener('click', async () => {
      card.disabled = true;
      try {
        const id = await PlaysUI.recordScene(row, scene);
        navigate(`?production=${encodeURIComponent(id)}`);
      } catch (err) {
        card.disabled = false;
        if (Studio.askAccount(err, () => card.click())) return;
        console.error(err);
        announce('This browser could not save an ear drama.', true);
      }
    });
    return el('li', { class: 'pl-scard-li' }, card, PlaysUI.readLink(row.id, { icon: true, line: scene.line }));
  }
  /** A role's printed name in capitals read as a name: "LADY BRACKNELL" is "Lady Bracknell". */
  const titleCase = (name) => (String(name || '') === String(name || '').toUpperCase()
    ? String(name).toLowerCase().replace(/(^|[\s\-'’(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : String(name || ''));
  /** A play in a list (Search, Characters, Lines): the row, and Read beside it. `sub` and `said` replace the facts. */
  function playListRow(script, { sub = null, said = null, href = null } = {}) {
    const v = PlaysCore.voicesOf(script);
    const line = sub || eventLine([firstAuthor(script), `${num.format(v)} ${voicesWord(v)}`, `About ${num.format(PlaysCore.minutesOf(script))} min`]);
    return el('li', { class: 'series-row g-row pl-row ear-drama-only' },
      el('a', { class: 'g-link', href: href || `?play=${encodeURIComponent(script.id)}` },
        pictureWindow(playArt(script), 48),
        el('span', { class: 'g-text' }, el('span', { class: 'ep-title body-strong' }, script.title),
          line, said ? el('span', { class: 'pl-said caption' }, said) : null)),
      PlaysUI.readLink(script.id, { icon: true }));
  }

  /** The bytes one press of a line search may read in scripts (about 2 MB over the wire with the shards). */
  const LINE_BUDGET = 1600000;
  let playSearchSeq = 0;
  /** Plays searched by title and author, character, and spoken line (B31 §3.3), each its own section, in that
      order, appended to `box`. Returns whether any section found something. */
  async function playSearch(box, q, rows, { current = () => true, ids = 'fs' } = {}) {
    const section = (id, title, count, list) => el('section', { class: 'block', 'aria-labelledby': `${ids}-${id}-h` },
      el('div', { class: 'block-head' }, el('h2', { class: 'section-header', id: `${ids}-${id}-h` }, title),
        count ? el('span', { class: 'caption' }, count) : null), list);
    const titled = FindCore.titleHits(rows, q);
    const [names, lined] = await Promise.all([API.playCharacters().catch((e) => { console.error(e); return null; }),
      FindCore.lineCandidates(q, (f) => API.playLines(f)).catch((e) => { console.error(e); return null; })]);
    if (!current()) return false;
    const chars = FindCore.characterHits(rows, names && names.names, q);
    if (titled.length) box.append(pagedRows(`${ids}-p-h`, 'Plays', plural(titled.length, 'play', 'plays'), titled, s => playListRow(s), 30));
    if (chars.length) {
      box.append(section('c', 'Characters', null, el('ul', { class: 'series-list' }, chars.map(({ row, role, lines }) =>
        playListRow(row, { sub: eventLine([titleCase(role), plural(lines, 'line', 'lines'), firstAuthor(row)]) })))));
    }
    // The line shards (contract §4.1 search/lines) name the plays with one line holding every word, rarest word
    // first; a library built before them falls back to the plays that say every word (search/said).
    const said = lined ? null : await FindCore.saidPlays(q, (f) => API.playSaid(f)).catch((e) => { console.error(e); return { all: [], exact: [] }; });
    if (!current()) return false;
    const cands = lined ? lined.cands : (said.exact.length ? said.exact : said.all).map(play => ({ play, lines: null }));
    const prefix = lined ? lined.prefix : new Set();
    const ordered = FindCore.orderCandidates(cands, rows, q);
    if (!ordered.length) return titled.length > 0 || chars.length > 0;
    const list = el('ul', { class: 'series-list' });
    const more = el('button', { type: 'button', class: 'btn btn-ghost pl-more-lines' });
    const sec = section('l', 'Lines', null, list);
    sec.append(el('div', { class: 'actions' }, more));
    box.append(sec);
    // Scripts are read once and not kept, a batch at a time within LINE_BUDGET bytes; More lines reads the next.
    const hits = [];
    let from = 0;
    const paint = () => {
      const shown = FindCore.shownHits(hits);
      list.replaceChildren(...shown.map(h => playListRow(h.row, { sub: eventLine([h.role, firstAuthor(h.row)]), said: FindCore.snippet(h.text, q),
        href: `?read=${encodeURIComponent(h.row.id)}&line=${encodeURIComponent(h.line)}` })));
      const left = ordered.length - from;
      more.hidden = left <= 0;
      more.textContent = `More lines (${plural(left, 'play', 'plays')})`;
    };
    const read = async () => {
      more.disabled = true;
      list.append(el('li', { class: 'pl-lines-busy' }, stateBox('loading')));
      const { to } = FindCore.nextBatch(ordered, from, LINE_BUDGET);
      const got = await Promise.all(ordered.slice(from, to).map(c => API.playScriptOnce(c.row).then((script) => {
        const hit = script && FindCore.lineHit(script, q, c.lines, PlaysCore.spokenText, (l) => titleCase(l.role || ''), prefix);
        return hit ? { row: c.row, ...hit } : null;
      }).catch((e) => { console.error(e); return null; })));
      if (!current()) return;
      from = to;
      hits.push(...got.filter(Boolean));
      more.disabled = false;
      if (!hits.length && from >= ordered.length) { sec.remove(); if (!box.childElementCount) box.append(stateBox('empty', { text: `No plays match “${q.trim()}”.` })); return; }
      paint();
    };
    more.addEventListener('click', read);
    read();
    return true;
  }

  /** The chips' facets: the four a performer asks first (B31 §3.1); the rest live in Filters. */
  const CHIP_FACETS = ['voices', 'length', 'form', 'era'];
  function renderFinder(c, { index, rows, collections }, r) {
    const facets = FindCore.facetsOf(index);
    const st = FindCore.stateFrom(r.p, facets);
    const go = (over) => update(FindCore.urlOf(st, facets, over));
    const counted = FindCore.counts(rows, facets, st.picks);
    const optLabel = (f, x) => (f.key === 'voices' ? `${x.label} ${voicesWord(x.label === '1' ? 1 : 2)}` : x.label);
    const chips = el('div', { class: 'pl-facets', role: 'group', 'aria-label': 'Facets' },
      ...counted.filter(f => CHIP_FACETS.includes(f.key)).map(f => el('label', { class: `pl-facet${st.picks[f.key] ? ' on' : ''}` },
        el('span', { class: 'sr-only' }, f.label),
        el('select', { name: f.key, onchange: (e) => go({ picks: { [f.key]: e.target.value } }) },
          el('option', { value: '' }, f.label),
          ...f.values.map(x => el('option', { value: x.value, selected: st.picks[f.key] === x.value }, `${optLabel(f, x)} (${num.format(x.count)})`))))),
      el('label', { class: `pl-facet${st.sort !== 'voices' ? ' on' : ''}` }, el('span', { class: 'sr-only' }, 'Sort'),
        el('select', { name: 'sort', onchange: (e) => go({ sort: e.target.value }) },
          ...Object.entries(FindCore.SORTS).map(([x, l]) => el('option', { value: x, selected: st.sort === x }, l)))));
    const more = counted.filter(f => f.filter);
    if (more.length) {
      const n = more.filter(f => st.picks[f.key]).length;
      chips.append(el('button', { type: 'button', class: `pl-facet pl-facet-btn${n ? ' on' : ''}`, onclick: () => openFilters(rows, facets, st) },
        n ? `Filters · ${n}` : 'Filters'));
    }

    let timer = 0;
    const results = el('div', { class: 'pl-results' });
    const input = el('input', { type: 'search', class: 'field-input pl-search', name: 'q', value: st.q, autocomplete: 'off',
      placeholder: 'Titles, authors, characters, lines', 'aria-label': 'Search plays' });
    const run = (q) => {
      st.q = q.trim();
      history.replaceState(history.state, '', FindCore.urlOf(st, facets));
      drawResults();
    };
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => run(input.value), 180); });
    const form = el('form', { class: 'pl-search-form', role: 'search', onsubmit: (e) => { e.preventDefault(); clearTimeout(timer); run(input.value); } },
      icon('search'), input);
    c.append(el('h2', { class: 'section-header', id: 'plays-list-h' }, 'Plays'), form, chips, results);

    const empty = () => stateBox('empty', { text: 'Nothing matches these filters.', action: { label: 'Clear filters', href: '?view=record' } });
    const grid = (list, title) => el('section', { class: 'block', 'aria-labelledby': 'pl-grid-h' }, railHead('pl-grid-h', title, list.length, null),
      list.length ? playGrid(list, title) : empty());
    function drawResults() {
      const my = ++playSearchSeq;
      results.replaceChildren();
      if (st.q.length >= 2) {
        results.append(stateBox('loading'));
        const box = el('div');
        playSearch(box, st.q, rows, { current: () => my === playSearchSeq }).then((found) => {
          if (my !== playSearchSeq) return;
          results.replaceChildren(box);
          if (!found) results.append(stateBox('empty', { text: `No plays match “${st.q}”.` }), el('div', { class: 'actions' }, OwnUI.addLink(playsHelpers, 'btn')));
        }).catch((e) => { console.error(e); if (my === playSearchSeq) results.replaceChildren(stateBox(problem(e), { retry: drawResults })); });
        return;
      }
      if (st.scenes) {
        const all = FindCore.sceneRows(FindCore.filter(rows, facets, st.picks), st.scenes);
        results.append(el('section', { class: 'block', 'aria-labelledby': 'pl-scenes-h' },
          railHead('pl-scenes-h', `Scenes for ${['', '', 'two', 'three', 'four'][st.scenes]} voices`, all.length, null),
          all.length ? el('ul', { class: 'pl-scard-grid' }, ...all.map(sceneTile)) : empty()));
        return;
      }
      if (st.collection) {
        const col = FindCore.collection(rows, collections, st.collection);
        if (!col) { results.append(stateBox('missing')); return; }
        const sec = grid(FindCore.filter(col.plays, facets, st.picks), col.title);
        const head = sec.querySelector('.block-head');
        if (col.note) head.after(el('p', { class: 'body pl-note' }, col.note));
        if (col.by) head.after(el('p', { class: 'caption pl-by' }, col.by));
        results.append(sec);
        return;
      }
      const list = FindCore.sorted(FindCore.filter(rows, facets, st.picks), st.sort);
      if (!FindCore.active(st)) {
        const bare = { picks: {}, sort: 'voices' };
        for (const rail of FindCore.rails(rows, collections, { today: new Date() })) {
          const id = `pl-rail-${rail.id}`;
          const href = FindCore.urlOf(bare, facets, rail.kind === 'scenes' ? { scenes: rail.voices } : { collection: rail.id });
          const items = rail.kind === 'scenes' ? rail.scenes.map(sceneTile) : rail.plays.map(playTile);
          results.append(el('section', { class: 'shelf', 'aria-labelledby': id }, railHead(id, rail.title, rail.count, href),
            rail.by ? el('p', { class: 'caption pl-by' }, rail.by) : null,
            el('ul', { class: `rail ${rail.kind === 'scenes' ? 'pl-scard-rail' : 'g-rail'}`, 'aria-labelledby': id }, ...items)));
        }
      }
      results.append(grid(list, FindCore.SORTS[st.sort]));
    }
    drawResults();
  }

  /** Filters (B31 §3.1): every facet as chips, counted against the others, applied with "Show N plays". */
  function openFilters(rows, facets, st) {
    const pending = { ...st.picks };
    const body = el('div', { class: 'pl-filter-groups' });
    const apply = () => { d.close(); update(FindCore.urlOf(st, facets, { picks: Object.fromEntries(facets.map(f => [f.key, pending[f.key] || ''])) })); };
    const show = el('button', { type: 'button', class: 'btn btn-primary', onclick: apply });
    const paint = () => {
      const counted = FindCore.counts(rows, facets, pending);
      const n = FindCore.filter(rows, facets, pending).length;
      show.textContent = `Show ${num.format(n)} ${n === 1 ? 'play' : 'plays'}`;
      body.replaceChildren(...counted.filter(f => f.values.length).map(f => el('fieldset', { class: 'pl-filter-group' },
        el('legend', { class: 'caption pl-filter-legend' }, f.key === 'era' ? 'Era of the playwright' : f.label),
        el('div', { class: 'pl-chips' }, ...f.values.map(x => el('button', { type: 'button', class: 'pl-chip', 'aria-pressed': String(pending[f.key] === x.value),
          onclick: () => { pending[f.key] = pending[f.key] === x.value ? '' : x.value; paint(); } },
          el('span', {}, x.label), el('span', { class: 'pl-chip-n tabular' }, num.format(x.count))))))));
    };
    const d = el('dialog', { class: 'rd-sheet pl-filters', 'aria-labelledby': 'pl-filters-h' },
      el('div', { class: 'rd-sheet-head' }, el('h2', { class: 'section-header', id: 'pl-filters-h' }, 'Filters'), show),
      body,
      el('div', { class: 'actions' },
        el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => { for (const k in pending) pending[k] = ''; paint(); } }, 'Clear filters'),
        el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => d.close() }, 'Close')));
    d.addEventListener('close', () => d.remove());
    paint();
    document.body.append(d);
    d.showModal();
  }

  function renderRecord(r) {
    const body = $('record-body');
    const yoursList = el('div');
    const yours = el('section', { class: 'block', 'aria-labelledby': 'yours-h' },
      el('h2', { class: 'section-header', id: 'yours-h' }, 'Yours'), yoursList);
    const ownBox = el('div');
    // Add a script is rare (docs/SCREENS.md): a phone has it under Today's Scene, a wider page in the heading.
    const addSlot = el('div', { class: 'record-acts' });
    const add = (renderRecord.add ||= $('record-add'));
    const narrow = window.matchMedia('(max-width: 719px)');
    const placeAdd = () => (narrow.matches ? addSlot : document.querySelector('#view-record .record-acts')).append(add);
    narrow.onchange = placeAdd;
    placeAdd();
    OwnUI.yours(playsHelpers).then((sec) => { if (sec) ownBox.replaceChildren(sec); }).catch((e) => console.error(e));
    const todayBox = el('div');
    const playsBox = el('div');
    const madeBox = el('div');
    const classBox = el('div');
    const whole = r.p.get('yours') === 'all';
    // The whole list is its own page: titled Yours, with nothing to start from in its head.
    const name = whole ? 'Yours' : 'Record';
    setTitle(name);
    $('record-h').textContent = name;
    document.querySelector('#view-record .record-acts').hidden = whole;
    yours.firstChild.classList.toggle('sr-only', whole);
    body.replaceChildren(...(whole ? [yours] : [yours, classBox, todayBox, ownBox, addSlot, madeBox, playsBox]));
    const make = $('record-class');
    make.hidden = !API.plays.available();
    make.onclick = () => PlaysUI.makeClass(playsHelpers, () => PlaysUI.classDoor(classBox, playsHelpers).catch((e) => console.error('class door', e)));
    PlaysUI.renderMine(yoursList, playsHelpers, { parts: true, two: !whole, onEmpty: () => yours.remove() });
    if (whole) return;
    PlaysUI.classDoor(classBox, playsHelpers).catch(e => console.error('class door', e));

    homeRow(todayBox, null, loadScene, (scene, c) => {
      if (!scene) return false;
      c.append(sceneCard(scene));
      return true;
    });
    homeRow(playsBox, null, loadFinder, (data, c) => {
      if (!data.rows.length) { c.append(stateBox('empty', { text: 'No plays yet.' })); return true; }
      renderFinder(c, data, r);
      return true;
    });
    PlaysUI.newDramas(playsHelpers).then((sec) => { if (sec) madeBox.replaceChildren(sec); }).catch((e) => console.error(e));
  }

  /** The day board (the years this date was on the air, stacked by genre) and the night picked on it. */
  function dayAndNight(rows, idx, today, seen = null) {
    const dy = API.dayYears(rows, (r) => (idx.byKey.get(r.series) || {}).genre);
    const box = el('div');
    if (!dy.years.length) return box;
    const first = Math.min(1930, dy.years[0].year), last = Math.max(dy.years[dy.years.length - 1].year, first + 1);
    const W = (last - first + 1) * 10, H = 64, top = Math.max(...dy.years.map(y => y.total));
    const byYear = new Map(dy.years.map(y => [y.year, y]));
    const night = el('section', { class: 'block g-night' });
    const axisSel = el('span', {}, '');
    const svg = svgEl('svg', { class: 'g-years', viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'radiogroup',
      'aria-label': `Surviving broadcasts on ${monthDay.format(today)} by year` });
    const bars = new Map();
    for (let y = first; y <= last; y++) {
      const x = (y - first) * 10, o = byYear.get(y);
      if (!o) { svg.append(svgEl('rect', { class: 'g-yr-zero', x, y: H - 1, width: 8, height: 1 })); continue; }
      const g = svgEl('g', { class: 'g-yr', role: 'radio', 'aria-checked': 'false', tabindex: '-1', 'data-year': y,
        'aria-label': `${y}, ${plural(o.total, 'broadcast', 'broadcasts')}` });
      g.append(svgEl('rect', { class: 'g-yr-hit', x: x - 1, y: 0, width: 10, height: H }));
      let t = H;
      for (const k of [...API.genreOrder, '']) {
        const n = o.genres[k]; if (!n) continue;
        const h = (n / top) * (H - 4);
        t -= h;
        g.append(svgEl('rect', { class: 'g-yr-bar', 'data-genre': k, x, y: t.toFixed(1), width: 8, height: h.toFixed(1) }));
      }
      g.append(svgEl('rect', { class: 'g-yr-sel', x: x - 1.5, y: (t - 1.5).toFixed(1), width: 11, height: (H - t + 1.5).toFixed(1), rx: 1 }));
      bars.set(y, g);
      svg.append(g);
    }
    const select = (y, focus) => {
      bars.forEach((g, k) => { g.setAttribute('aria-checked', String(k === y)); g.setAttribute('tabindex', k === y ? '0' : '-1'); });
      axisSel.textContent = String(y);
      paintNight(y);
      if (focus) bars.get(y).focus();
    };
    const ys = [...bars.keys()];
    // A tap or click anywhere on the chart takes the nearest year with a broadcast: one bar is about 10 px wide.
    svg.addEventListener('click', (e) => {
      const r = svg.getBoundingClientRect();
      if (!r.width) return;
      const at = first + ((e.clientX - r.left) / r.width) * (last - first + 1) - 0.5;
      select(ys.reduce((best, y) => (Math.abs(y - at) < Math.abs(best - at) ? y : best), ys[0]));
    });
    svg.addEventListener('keydown', (e) => {
      const g = e.target.closest('.g-yr');
      if (!g) return;
      const i = ys.indexOf(+g.dataset.year);
      const next = { ArrowRight: ys[i + 1], ArrowDown: ys[i + 1], ArrowLeft: ys[i - 1], ArrowUp: ys[i - 1], Home: ys[0], End: ys[ys.length - 1] }[e.key];
      if (next !== undefined) { e.preventDefault(); select(next, true); }
      else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); select(ys[i]); }
    });
    const step = (d) => {
      const i = ys.indexOf(Number(axisSel.textContent));
      const next = ys[Math.max(0, Math.min(ys.length - 1, i + d))];
      if (next !== undefined) select(next);
    };
    const facts = [plural(dy.count, 'surviving broadcast', 'surviving broadcasts'), plural(dy.years.length, 'year', 'years')];
    const board = el('section', { class: 'g-day', 'aria-labelledby': 'day-h' },
      el('p', { class: 'g-kicker caption' }, 'This day in radio'),
      el('h2', { class: 'view-heading g-day-date', id: 'day-h' }, monthDay.format(today)),
      el('p', { class: 'caption' }, el('span', { class: 'nw' }, `${facts[0]} ·`), ' ', el('span', { class: 'nw' }, facts[1])),
      el('div', { class: 'g-years-wrap' }, svg,
        el('div', { class: 'g-axis-labels caption tabular', 'aria-hidden': 'true' }, el('span', {}, String(first)), axisSel, el('span', {}, String(last))),
        el('div', { class: 'g-year-steps' },
          el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Earlier year', onclick: () => step(-1) }, icon('back')),
          el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Later year', onclick: () => step(1) }, icon('chev')))));
    // §4.2r rule 6: the chart draws in one ink, so it carries no genre key; the night's tiles carry the genres.
    const paintNight = (y) => {
      const ofYear = rows.filter(r => r.date && r.date.startsWith(String(y)));
      const nt = API.nightShows(ofYear, (r) => idx.byKey.get(r.series));
      const all = seen ? nt.shows.filter(r => !seen.has(r.series)) : nt.shows;
      const draw = (n) => {
        const ul = el('ul', { class: 'g-grid' });
        all.slice(0, n).forEach(r => {
          const s = idx.byKey.get(r.series);
          ul.append(showTile(s, { href: `?item=${encodeURIComponent(r.id)}`, facts: [epTitle(r), fmtLength(r.length)], ep: r }));
        });
        return ul;
      };
      const h = el('h2', { class: 'section-header', id: 'night-h' }, `${monthDay.format(today)}, ${y}`);
      night.replaceChildren(el('div', { class: 'block-head' }, h,
        nt.singles ? el('span', { class: 'caption' }, plural(nt.singles, 'single recording', 'single recordings')) : null));
      if (!all.length) return;
      let list = draw(6);
      night.append(list);
      if (all.length > 6) {
        const more = el('button', { type: 'button', class: 'btn btn-ghost' }, `All ${num.format(all.length)} shows that night`);
        more.addEventListener('click', () => { const next = draw(all.length); list.replaceWith(next); list = next; more.remove(); });
        night.append(more);
      }
    };
    box.append(board, night);
    select(dy.peak);
    return box;
  }

  function genreLabel(g) { return (manifest && manifest.genreNames && manifest.genreNames[g]) || g; }

  /* ================================================================
     RADIO: Tonight in 19xx on the one clock (R9, R10, R14; contract §8)
  ================================================================ */

  /* Harness door, local servers only: ?now=ISO runs the clock from that instant, so a
     screenshot can show an evening on the air whatever the hour. */
  const NOW_DOOR = (() => {
    const v = new URLSearchParams(location.search).get('now');
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    const t = v && local ? Date.parse(v) : NaN;
    return isFinite(t) ? { at: t, set: Date.now() } : null;
  })();
  const clockNow = () => (NOW_DOOR ? NOW_DOOR.at + (Date.now() - NOW_DOOR.set) : Date.now());

  const localClock = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
  /** "19:30" as printed in the paper's Eastern clock, drawn "7:30 PM". */
  function fmtEt(hhmm) {
    const [h, m] = hhmm.split(':').map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  }
  /** True when this device's clock reads the same as the evening's zone at that instant. */
  function sameAsZone(iso, zone) {
    const z = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: zone });
    return z.format(new Date(iso)) === localClock.format(new Date(iso));
  }

  /* Listening live: the slot on the air plays from where the clock stands; when its recording
     ends, the next surviving slot plays when its own time comes. A pause, another episode, or
     the sleep timer ends it, and so does the evening's last slot: nothing plays after (R14). */
  // { slots, day (an evening) or station (a genre), details, playing: utc_start of the slot loaded, waiting }
  let live = null;
  let liveTimer = null;

  /** The other copies of an episode in rank order: what the player tries when the chosen one will not load. */
  const altsOf = (d, chosen = 0) => d.recordings.filter((_, i) => i !== chosen).map(r => r.url);
  function cardOf(d, seriesName) {
    return { id: d.id, title: epTitle(d), series: d.series, seriesName, date: d.date, network: d.network || null,
             alts: altsOf(d), url: d.recordings[0].url, length: d.recordings[0].length || d.length, li: d.li, ltp: d.ltp };
  }

  function stopLive() {
    live = null;
    clearInterval(liveTimer);
    liveTimer = null;
    if (!$('view-radio').hidden) paintRadio();
  }

  function liveTick() {
    if (!live) return;
    const where = API.onAir(live.slots, clockNow());
    if (where.phase === 'after') { stopLive(); return; }
    const s = where.index >= 0 ? live.slots[where.index] : null;
    const d = s && s.episode && live.details.get(s.episode.id);
    if (!d || live.playing === s.utc_start) return;
    if (live.playing && !live.waiting) return;   // the listener took the player elsewhere
    const at = (clockNow() - Date.parse(s.utc_start)) / 1000;
    const length = (d.recordings[0] && d.recordings[0].length) || d.length || s.length_s || s.length_min * 60;
    if (at >= length - 5) return;                 // its recording ended inside its slot
    live.playing = s.utc_start;
    live.waiting = false;
    live.id = d.id;
    Player.load(cardOf(d, s.episode.series), { at: Math.max(0, at), arc: false });
    if (!$('view-radio').hidden) paintRadio();
  }

  function tuneIn(day, details, station = null, slots = day && day.slots) {
    live = { slots, day, station, details,
             playing: null, waiting: true, id: null };
    clearInterval(liveTimer);
    liveTimer = setInterval(liveTick, 1000);
    liveTick();
    announce('Listening live');
  }

  Player.onChange((kind) => {
    if (!live || !live.playing) return;
    const cur = Player.current;
    if (!cur || cur.id !== live.id || Player.fired) { stopLive(); return; }
    if (kind === 'ended') live.waiting = true;
    else if (kind === 'pause' && !Player.audio.ended) stopLive();
  });

  let radioState = null;      // { day, base, details, stations } for the view's repaint
  let radioTimer = null;

  function renderRadio() {
    setTitle('Stations');
    const body = $('radio-body');
    clearInterval(radioTimer);
    load(body, async () => {
      // A missing or unreachable stations file leaves Tonight alone, as before any station existed.
      const stations = API.stations().catch((e) => { console.error(e); return []; });
      const asked = new URLSearchParams(location.search).get('evening');
      const found = asked ? await eveningFor(asked).catch(() => null) : null;
      const base = found ? found.base : await API.tonight(API.localDate(new Date(clockNow())));
      if (!base) return { day: null, stations: await stations };
      const day = found ? found.day : base;
      return { day, base, details: await eveningDetails(day), stations: await stations };
    }, (data) => {
      radioState = data;
      if (!data.day && !data.stations.length) {
        body.append(stateBox('empty', { text: 'No evening is published for today.' }));
        return;
      }
      paintRadio();
      radioTimer = setInterval(() => {
        if ($('view-radio').hidden) { clearInterval(radioTimer); return; }
        paintRadio();
      }, 15000);
    });
  }

  /** A published evening by its date, whether it heads a day or is another year of one: { base, day }. */
  async function eveningFor(evening) {
    const file = await API.tonightFile();
    for (const base of Object.values((file && file.days) || {})) {
      if (base.evening === evening) return { base: { ...base, zone: file.zone }, day: { ...base, zone: file.zone } };
      const y = (base.years || []).find(e => e.evening === evening);
      if (y) return { base: { ...base, zone: file.zone }, day: { ...y, zone: file.zone, years: base.years } };
    }
    return null;
  }

  async function eveningDetails(day) {
    const ids = day.slots.filter(s => s.episode).map(s => s.episode.id);
    const got = await Promise.all(ids.map(id => API.episodeDetail(id)));
    return new Map(got.filter(Boolean).map(d => [d.id, d]));
  }

  /** Decision 067: the same date in another published year, a whole evening of its own on tonight's clock. */
  function yearChoices(base) {
    const all = [base, ...(base.years || []).map(y => ({ ...y, zone: base.zone, years: base.years }))];
    return all.sort((a, b) => byText(a.evening, b.evening));
  }
  function byText(a, b) { return a < b ? -1 : a > b ? 1 : 0; }

  async function pickYear(evening) {
    const base = radioState.base;
    const day = evening === base.evening ? base : yearChoices(base).find(e => e.evening === evening);
    if (!day) return;
    if (live) stopLive();
    const sec = document.querySelector('#radio-body section[aria-labelledby="tonight-h"]');
    if (sec) sec.replaceChildren(stateBox('loading'));
    let details;
    try { details = await eveningDetails(day); } catch (err) {
      console.error(err);
      paintRadio();
      const again = document.querySelector('#radio-body section[aria-labelledby="tonight-h"]');
      if (again) again.replaceChildren(stateBox(problem(err), { retry: () => pickYear(evening) }));
      return;
    }
    radioState = { ...radioState, day, base, details };
    paintRadio();
    announce(`Tonight in ${evening.slice(0, 4)}`);
  }

  /* The stations row (WEB-DESIGN §4.9): Tonight first, then each genre station, each with what is
     on now and one Listen live. A station's episodes are fetched only when someone tunes in. */
  function liveButton(isLive, canListen, name, start, startOver = false) {
    if (isLive) {
      return el('button', { type: 'button', class: 'station-go station-go-on', 'aria-pressed': 'true',
                            'aria-label': `Listening live to ${name}, stop`,
                            onclick: (e) => { e.stopPropagation(); Player.pause(); stopLive(); } },
        icon('live'), el('span', { class: 'station-go-lab' }, 'Listening live'));
    }
    return canListen ? el('button', { type: 'button', class: 'station-go',
                                      'aria-label': startOver ? `Replay ${name} from the start` : `Listen live to ${name}`,
                                      onclick: (e) => { e.stopPropagation(); start(); } }, icon('play')) : null;
  }

  /** A station is a grammar row: its show's window (the picture, else the star, else the title
      block), the station's name, an event line of what is on, and Listen live. */
  function stationRow(name, slot, note, button, { genre = '', live: tuned = false } = {}) {
    const ep = slot && !slot.withheld && slot.episode;
    const win = ep ? pictureWindow({ key: ep.id.split('|')[0], name: ep.series }, 48, false, ep)
      : pictureWindow({ kind: 'station', name, picture: null, genre }, 48);
    const text = [el('span', { class: 'ep-title body-strong' }, name),
      eventLine(ep ? [ep.series, ep.title, note] : [note])];
    const li = el('li', { class: `station g-row${tuned ? ' station-live' : ''}${button ? ' station-tap' : ''}` },
      el('div', { class: 'g-link' }, win, el('span', { class: 'g-text' }, ...text)),
      button);
    if (button) li.addEventListener('click', () => button.click());
    return li;
  }

  async function tuneInStation(st) {
    const slots = API.ahead(st.slots, clockNow());
    const ids = slots.filter(s => s.episode && !s.withheld).map(s => s.episode.id);
    const got = await Promise.all(ids.map(id => API.episodeDetail(id).catch(() => null)));
    tuneIn(null, new Map(got.filter(Boolean).map(d => [d.id, d])), st.genre, slots);
    paintRadio();
  }

  function stationsList(day, details, stations) {
    const rows = [];
    if (day) {
      const where = API.onAir(day.slots, clockNow());
      const slot = where.index >= 0 ? day.slots[where.index] : null;
      const d = slot && slot.episode && details.get(slot.episode.id);
      const last = day.slots[day.slots.length - 1];
      const note = where.phase === 'before' ? `Starts at ${localClock.format(new Date(day.slots[0].utc_start))}`
        : where.phase === 'after' ? `Ended at ${localClock.format(new Date(last.utc_end))}`
        : slot && !d ? (slot.withheld || slot.episode ? 'Not in the catalog' : 'Not surviving') : null;
      const name = `Tonight in ${day.evening.slice(0, 4)}`;
      const ended = where.phase === 'after';
      const first = ended ? day.slots.find(s => s.episode && !s.withheld && details.get(s.episode.id)) : null;
      const start = ended ? () => { if (live) stopLive(); Player.load(cardOf(details.get(first.episode.id), first.episode.series)); }
        : () => { tuneIn(day, details); paintRadio(); };
      // Before the evening the row leads to tonight's schedule, further down the page (§4.9).
      const toSchedule = where.phase === 'before' ? el('button', { type: 'button', class: 'station-go station-go-down',
        'aria-label': `${name} schedule`, onclick: (e) => { e.stopPropagation(); const h = $('tonight-h'); if (h) { h.scrollIntoView({ block: 'start' }); h.focus({ preventScroll: true }); } } }, icon('down')) : null;
      rows.push(stationRow(name, d ? slot : null, note,
        toSchedule || liveButton(live && live.day === day, ended ? Boolean(first) : Boolean(d), name, start, ended),
        { live: Boolean(live && live.day === day) }));
    }
    for (const st of stations) {
      const on = API.onNow(st.slots, clockNow());
      const playable = on && !on.slot.withheld && on.slot.episode;
      // A gap in a station is only this slot: say when it is next on (§4.9).
      const next = playable ? null : st.slots.find(s => Date.parse(s.utc_start) > clockNow() && s.episode && !s.withheld);
      const gap = playable ? null
        : next ? `Next at ${localClock.format(new Date(next.utc_start))} \u00b7 ${next.episode.series}` : 'Off the air';
      rows.push(stationRow(st.name, on && on.slot, gap,
        liveButton(live && live.station === st.genre, Boolean(playable), st.name, () => tuneInStation(st)),
        { genre: st.genre, live: Boolean(live && live.station === st.genre) }));
    }
    return el('ul', { class: 'stations', 'aria-label': 'Stations' }, ...rows);
  }

  const openRuns = new Set();
  function paintRadio() {
    if (!radioState) return;
    const { day, details, base } = radioState;
    const stations = radioState.stations || [];
    const body = $('radio-body');
    if (!day) {
      paintInto(body, stationsList(null, null, stations));
      return;
    }
    const where = API.onAir(day.slots, clockNow());
    const zone = day.zone;

    const rowFor = (s, i) => {
      const d = s.episode && details.get(s.episode.id);
      const now = i === where.index;
      const local = localClock.format(new Date(s.utc_start));
      const same = sameAsZone(s.utc_start, zone);
      const time = same ? `${local} ET` : local;
      const et = same ? null : `${fmtEt(s.et_start)} ET`;
      const len = `${s.length_min} min`;
      const lead = now ? el('span', { class: 'g-now', 'aria-hidden': 'true' }, 'Now')
        : el('span', { class: 'g-len tabular', 'aria-hidden': 'true' }, len);
      let link;
      if (d) {
        link = el('a', { class: 'g-link', href: `?item=${encodeURIComponent(d.id)}` },
          pictureWindow({ key: d.series, name: s.episode.series }, 48, false, d),
          el('span', { class: 'g-text' }, el('span', { class: 'ep-title body-strong' }, s.episode.series),
            eventLine([time, et, epTitle(d), now ? len : null])));
      } else {
        // A gap is stated, never filled (R9). The paper's printed text stays in the file as
        // witness and is not drawn until the owner rules on it (WEB-DESIGN §4.9).
        const why = s.withheld || s.episode ? 'Not in the catalog' : 'Not surviving';
        link = el('div', { class: 'g-link' },
          pictureWindow({ name: s.known_series || '', picture: null }, 48),
          el('span', { class: 'g-text' }, el('span', { class: 'ep-title body-strong' }, s.known_series || why),
            eventLine([time, et, s.known_series ? why : null, now ? len : null])));
      }
      const play = d ? el('button', {
        type: 'button', class: 'icon-btn g-play', 'aria-label': `Play ${epTitle(d)}, ${s.episode.series}`,
        onclick: () => { if (live) stopLive(); Player.load(cardOf(d, s.episode.series)); },
      }, icon('play')) : null;
      return el('li', { class: `slot g-row${d ? '' : ' slot-gap'}${now ? ' slot-now' : ''}`,
                             'aria-current': now ? 'time' : null }, link, lead, play);
    };

    // Consecutive slots with no recording are one quiet line that opens to the lines (a run of two or more).
    const dead = (s) => !(s.episode && details.get(s.episode.id));
    const list = el('ol', { class: 'slots' });
    for (let i = 0; i < day.slots.length;) {
      let j = i;
      while (j < day.slots.length && dead(day.slots[j])) j++;
      if (j - i < 2) { list.append(rowFor(day.slots[i], i)); i++; continue; }
      const run = day.slots.slice(i, j);
      const key = run[0].utc_start;
      const notes = new Set(run.map(s => (s.withheld || s.episode ? 'not in the catalog' : 'not surviving')));
      const start = localClock.format(new Date(run[0].utc_start));
      const end = localClock.format(new Date(run[run.length - 1].utc_end));
      const period = (t) => t.replace(/[\d:]/g, '').trim();
      const head = period(start) && period(start) === period(end) ? start.replace(/\s*[AP]M$/i, '') : start;
      const sum = el('summary', { class: 'run-line caption' },
        `${head}\u2013${end} \u00b7 ${run.length} programs ${notes.size === 1 ? [...notes][0] : 'not available'}`,
        run.some((_, k) => i + k === where.index) ? el('span', { class: 'g-now' }, 'Now') : null);
      const inner = el('ol', { class: 'slots' }, ...run.map((s, k) => rowFor(s, i + k)));
      const det = el('details', { class: 'slot-run-details', ontoggle: (e) => { if (e.target.open) openRuns.add(key); else openRuns.delete(key); } }, sum, inner);
      if (openRuns.has(key)) det.open = true;
      list.append(el('li', { class: 'slot-run' }, det));
      i = j;
    }

    const w = day.witness || {};
    const choices = base && base.years && base.years.length ? yearChoices(base) : null;
    const years = choices ? el('label', { class: 'filter radio-year' }, el('span', { class: 'caption' }, 'Year'),
      el('select', { 'aria-label': 'Year', onchange: (e) => pickYear(e.target.value) },
        ...choices.map(c => el('option', { value: c.evening, selected: c.evening === day.evening ? '' : null },
          c.evening.slice(0, 4))))) : null;
    paintInto(body,
      stationsList(day, details, stations),
      el('header', { class: 'radio-head' },
        el('h2', { class: 'section-header', id: 'tonight-h', tabindex: '-1' }, `Tonight in ${day.evening.slice(0, 4)}`),
        years,
        el('p', { class: 'body' }, fmtLongDate(day.evening)),
        el('p', { class: 'caption' }, [day.network, day.station].filter(Boolean).join(' · '))),
      el('section', { 'aria-labelledby': 'tonight-h' }, list),
      w.url ? el('p', { class: 'caption witness' }, 'Schedule: ',
        el('a', { href: w.url, rel: 'noopener', target: '_blank' }, w.paper || 'newspaper listing'),
        w.via ? `, via ${w.via.replace(/\s*\(.*\)$/, '')}` : '') : null);
  }

  /* ================================================================
     SERIES BROWSE
  ================================================================ */

  const { decadesOf, networksOf, browseFilter } = API;

  /* The faceted list of every show (WEB-DESIGN §4.3): Search with the field empty. */

  /** A castable script as a Browse row (contract: castable-scripts.json, read through API). */
  function playItem(script) {
    return { kind: 'plays', hasScript: true, key: script.id, name: script.title, sortName: script.sort_name, script,
             author: PlaysCore.authorLine(script), episodes: 0, first: null, genre: null, networks: null };
  }
  function playMeta(script) {
    const parts = PlaysCore.partCountOf(script);
    return [PlaysCore.authorLine(script), plural(parts, 'part', 'parts')].filter(Boolean).join(' · ');
  }
  /** The plays, or none when the file does not load: Browse and Search still list the series. */
  const castable = () => API.playLibrary().catch((err) => { console.error(err); return []; });

  function fillSelect(sel, allLabel, counts, current, label = (k) => k) {
    sel.replaceChildren(el('option', { value: '' }, allLabel));
    const keys = [...counts.keys()];
    keys.forEach(k => sel.append(el('option', { value: k, selected: k === current }, `${label(k)} (${num.format(counts.get(k))})`)));
    if (current && !counts.has(current)) sel.append(el('option', { value: current, selected: true }, `${label(current)} (0)`));
    sel.parentElement.hidden = !counts.size && !current;
  }

  /** A voice: the person's round face (portrait, else monogram), the name, the episodes they are heard in. */
  function voiceFace(p, genre = '') {
    return el('li', { class: 'g-face-li' },
      el('a', { class: 'g-face', href: `?person=${encodeURIComponent(p.id)}` },
        pictureWindow({ name: p.name, genre, picture: p.art }, 84, true),
        el('span', { class: 'g-face-name caption' }, p.name),
        el('span', { class: 'g-face-count caption tabular' }, plural(p.episodes, 'episode', 'episodes'))));
  }
  /** Browse's Voices scope: the published most-heard list (contract §3.3 `voices`), most credited episodes first. */
  function renderVoices(body, countLine, q = '') {
    countLine.replaceChildren();
    const words = API.tokens(q).filter(w => w.length >= 2);
    const refusal = q.trim() && !words.length ? el('span', { class: 'caption nw' }, 'Type two letters or more.') : null;
    load(body, () => (words.length ? API.searchPeople(q, Infinity).then(r => r.rows) : API.voices()), (rows) => {
      if (!rows.length && words.length) { body.append(stateBox('empty', { text: `No voices match “${q.trim()}”.` })); return; }
      if (!rows.length) { body.append(stateBox('empty', { text: 'No voices listed yet.' })); return; }
      countLine.replaceChildren(...[refusal, el('span', { class: 'g-count nw' }, plural(rows.length, 'voice', 'voices'))].filter(Boolean));
      body.append(el('ul', { class: 'g-faces g-faces-voices', 'aria-label': 'Most heard voices' }, ...rows.map(p => voiceFace(p))));
      const owed = pictureCredit(rows.map(p => p.art).filter(a => a && API.windowFill(a, 84).kind !== 'block'));
      if (owed) body.append(owed);
    });
  }

  /** Count what `fn` names across `list`, most first (ties by name). */
  const facetCount = (list, fn) => {
    const c = new Map();
    list.forEach(s => [].concat(fn(s)).forEach(k => { if (k) c.set(k, (c.get(k) || 0) + 1); }));
    return c;
  };
  const byCount = (c) => new Map([...c].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(b[0])));
  /** Fill Genre, Decade, Network and Has a script from `rows`, each counted against the other three. */
  function fillFacets(rows, f) {
    const scripted = browseFilter(rows, f, 'script').filter(s => s.hasScript).length;
    $('f-script-label').textContent = `Has a script (${num.format(scripted)})`;
    $('f-script-label').parentElement.hidden = !scripted && !f.script;
    fillSelect($('f-genre'), 'All genres', byCount(facetCount(browseFilter(rows, f, 'genre'), s => s.genre)), f.genre,
      k => manifest.genreNames[k] || k);
    const dec = facetCount(browseFilter(rows, f, 'decade'), decadesOf);
    fillSelect($('f-decade'), 'All decades', new Map([...dec].sort()), f.decade, k => `${k}s`);
    const nets = byCount(facetCount(browseFilter(rows, f, 'network'), networksOf));
    const topNets = new Map([...nets].slice(0, 40));
    if (f.network && !topNets.has(f.network) && nets.has(f.network)) topNets.set(f.network, nets.get(f.network));
    fillSelect($('f-network'), 'All networks', topNets, f.network);
  }
  const indexRow = (s) => ({ ...s, kind: 'series', hasScript: !onTV() && s.scripts > 0 });
  const filtersOf = (p) => ({ kind: '', script: p.get('script') === '1', genre: p.get('genre') || '', decade: p.get('decade') || '',
    network: p.get('network') || '', sort: p.get('sort') || 'popular', singles: p.get('singles') === '1' });

  /** The address of the page as the field and the filters now stand (one address, Decision 092). */
  function searchAddress() {
    const p = new URLSearchParams({ view: 'search' });
    const q = $('search-q').value;
    if (q) p.set('q', q);
    const scope = new URLSearchParams(location.search).get('scope');
    if (['voices', 'dramas'].includes(scope)) p.set('scope', scope);
    for (const k of ['genre', 'decade', 'network', 'sort']) {
      const v = $(`f-${k}`).value;
      if (v && !(k === 'sort' && v === 'popular')) p.set(k, v);
    }
    if ($('f-script').checked) p.set('script', '1');
    if (new URLSearchParams(location.search).get('singles') === '1') p.set('singles', '1');
    return p;
  }

  /** Search: the field, the scope bar, the filters, then the faceted list (field empty) or the results. */
  function renderSearch(r) {
    setTitle('Search');
    const q = r.p.get('q') || '';
    const input = $('search-q');
    if (input.value !== q) input.value = q;
    drawSearch(r.p);
  }

  function drawSearch(p) {
    const q = p.get('q') || '';
    const scope = ['dramas', 'voices'].includes(p.get('scope')) ? p.get('scope') : 'shows';
    const scopeBar = $('browse-scope');
    const hrefOf = (k) => { const x = new URLSearchParams({ view: 'search' }); if (q) x.set('q', q); if (k !== 'shows') x.set('scope', k); return `?${x}`; };
    scopeBar.replaceChildren(...[['shows', 'Shows'], ['voices', 'Voices'], ['dramas', 'Ear dramas']].map(([k, label]) =>
      el('button', { type: 'button', class: k === 'dramas' ? 'ear-drama-only' : null, 'aria-pressed': String(scope === k), onclick: () => { if (scope !== k) update(hrefOf(k)); } }, label)));
    $('browse-filters').hidden = scope !== 'shows';
    ++searchSeq;
    $('search-body').replaceChildren();
    const body = $('browse-body');
    if (scope === 'voices') {
      renderVoices(body, $('browse-count'), q);
      return;
    }
    if (scope === 'dramas') {
      PlaysUI.renderDramas(body, $('browse-count'), playsHelpers, q);
      return;
    }
    const f = filtersOf(p);
    $('f-sort').value = f.sort;
    $('f-script').checked = f.script;
    /* One Filters control on a phone (WL-07): shut until a filter is in use, always open from 768 px. */
    const active = ['genre', 'decade', 'network'].filter(k => f[k]).length + (f.sort !== 'popular' ? 1 : 0) + (f.script ? 1 : 0);
    $('filters-count').textContent = active ? String(active) : '';
    const box = $('browse-filters');
    if (!box.dataset.set) { box.dataset.set = '1'; box.open = active > 0 || prefersMedia('(min-width: 768px)'); }
    else if (active && !box.open) box.open = true;
    if (API.tokens(q).some(w => w.length >= 2)) {
      body.replaceChildren();
      $('browse-count').replaceChildren();
      runSearch(q, f);
      return;
    }
    drawBrowse(f, q.trim() ? 'Type two letters or more.' : null);
  }

  function drawBrowse(f, refusal) {
    const body = $('browse-body');
    load(body, async () => {
      const [idx, m] = await Promise.all([API.seriesIndex(), API.manifest()]);
      manifest = m;
      return { rows: idx.rows.map(indexRow) };
    }, ({ rows }) => {
      fillFacets(rows, f);

      const list = browseFilter(rows, f);
      const key = s => s.sortName || s.name;
      API.sortSeries(list, f.sort);
      const plays = list.filter(s => s.kind === 'plays').length;
      const series = list.length - plays;
      const here = (over) => {
        const p = new URLSearchParams({ view: 'search' });
        const v = { ...f, ...over };
        for (const k of ['genre', 'decade', 'network', 'sort']) if (v[k] && !(k === 'sort' && v[k] === 'popular')) p.set(k, v[k]);
        if (v.script) p.set('script', '1');
        if (v.singles) p.set('singles', '1');
        return `?${p}`;
      };
      const other = browseFilter(rows, { ...f, singles: !f.singles }).filter(s => s.kind === 'series').length;
      const countLine = $('browse-count');
      countLine.replaceChildren(...[
        refusal ? el('span', { class: 'caption nw' }, refusal) : null,
        el('span', { class: 'g-count nw' }, plural(series, f.singles ? 'single recording' : 'show', f.singles ? 'single recordings' : 'shows')),
        plays ? el('span', { class: 'caption nw' }, plural(plays, 'play', 'plays')) : null,
        other ? el('a', { class: 'caption nw', href: here({ singles: !f.singles }) },
          f.singles ? plural(other, 'show', 'shows') : plural(other, 'single recording', 'single recordings')) : null].filter(Boolean));

      const fld = API.decadeField(browseFilter(rows, f, 'genre', 'decade').filter(s => s.kind === 'series'));
      const sectionHead = (title, right) => el('div', { class: 'block-head' }, el('h2', { class: 'section-header' }, title), right);
      const fieldBox = fld.genres.length ? el('section', { class: 'g-field-sec', 'aria-label': 'Shows by decade and genre' },
        sectionHead('By decade and genre', fld.none ? el('span', { class: 'caption' }, `${num.format(fld.none)} with no genre or date`) : null),
        el('div', { class: 'g-field', style: `--n: ${fld.decades.length}` },
          el('span', { class: 'g-field-corner' }),
          ...fld.decades.map(d => el('span', { class: 'g-field-head caption tabular', 'aria-hidden': 'true' }, `${String(d % 100).padStart(2, '0')}s`)),
          ...fld.genres.flatMap(g => [
            el('span', { class: 'g-field-label caption', dataset: { genre: g } }, el('i', { 'aria-hidden': 'true' }), el('span', {}, genreLabel(g))),
            ...fld.decades.map(d => {
              const n = fld.count(g, d), side = API.fieldSide(n, fld.max);
              if (!n) return el('span', { class: 'g-field-cell', 'aria-hidden': 'true' });
              const on = f.genre === g && f.decade === String(d);
              return el('a', { class: 'g-field-cell', dataset: { genre: g }, href: here({ genre: g, decade: String(d) }),
                'aria-label': `${genreLabel(g)}, ${d}s: ${plural(n, 'show', 'shows')}`, 'aria-current': on ? 'true' : null },
                el('span', { class: 'g-field-mark', style: `width: ${side}px; height: ${side}px` }), el('span', { class: 'caption tabular' }, String(n)));
            })]))) : null;

      if (!list.length) {
        const clear = f.sort === 'popular' ? '?view=search' : `?view=search&sort=${encodeURIComponent(f.sort)}`;
        body.append(stateBox('empty', { text: 'Nothing matches these filters.', action: { label: 'Clear filters', href: clear } }));
        return;
      }
      const SORT_TITLE = { popular: 'Most downloaded first', name: 'A to Z', count: 'Most episodes', first: 'Oldest first' };
      const grid = el('ul', { class: 'g-grid', 'aria-label': SORT_TITLE[f.sort] || SORT_TITLE.popular });
      let shown = 0;
      const more = el('button', { type: 'button', class: 'btn btn-ghost' }, 'Show more');
      const tileOf = (s) => (s.kind === 'plays'
        ? showTile({ key: s.key, name: s.name, genre: PlaysUI.BOARD, first: null, picture: null }, { href: `?play=${encodeURIComponent(s.key)}`, facts: [s.author, plural(PlaysCore.partCountOf(s.script), 'part', 'parts')], mark: PlaysUI.fingerprint(s.script) })
        : showTile(s));
      const az = f.sort === 'name';
      const letters = az ? API.azLetters(list.map(key)) : [];
      const seenLetter = new Set();
      const page = () => {
        list.slice(shown, shown + PAGE).forEach(s => {
          const li = tileOf(s);
          if (az) {
            const l = API.azLetter(key(s));
            if (!seenLetter.has(l)) { seenLetter.add(l); li.id = `az-${l === '#' ? 'num' : l}`; }
          }
          grid.append(li);
        });
        shown += PAGE;
        pagedShown = Math.min(shown, list.length);
        if (shown >= list.length) more.remove();
      };
      more.addEventListener('click', page);
      page();
      for (let n = RouteCore.pagesFor(pendingPlace && pendingPlace.shown, PAGE) - 1; n > 0 && shown < list.length; n--) page();
      const letterBar = letters.length > 1 ? el('nav', { class: 'g-az', 'aria-label': 'Jump to a letter' },
        ...letters.map(l => {
          const id = `az-${l === '#' ? 'num' : l}`;
          const a = el('a', { class: 'g-az-link tabular', href: `#${id}`, 'aria-label': l === '#' ? 'Numbers and symbols' : `Shows starting with ${l}` }, l);
          a.addEventListener('click', (e) => {
            e.preventDefault();
            while (!document.getElementById(id) && shown < list.length) page();
            const t = document.getElementById(id);
            if (t) { t.scrollIntoView({ block: 'start' }); const k = t.querySelector('a'); if (k) k.focus({ preventScroll: true }); }
          });
          return a;
        })) : null;
      const results = el('section', { class: 'g-results' }, sectionHead(SORT_TITLE[f.sort] || SORT_TITLE.popular), letterBar, grid, shown < list.length ? more : null);
      body.append(el('div', { class: `g-browse${fieldBox ? ' has-field' : ''}` }, fieldBox, results));
    });
  }

  $('browse-filters').addEventListener('change', () => update(`?${searchAddress()}`));

  /* ================================================================
     SERIES PAGE
  ================================================================ */

  /** A button whose label gives way to its icon on a narrow row; the label is always its accessible name. */
  function iconBtn(cls, ic, label, extra = {}) {
    return el('button', { type: 'button', class: `btn btn-fold ${cls}`, 'aria-label': label, ...extra },
      icon(ic), el('span', { class: 'btn-lab' }, label));
  }
  /** The credit a license asks for, linked to the file page, for each picture shown. */
  function pictureCredit(arts) {
    const owed = [...new Map(arts.filter(a => a && a.credit && API.windowFill(a, headSlot()).kind !== 'block')
      .map(a => [a.evidence, a])).values()];
    return owed.length ? el('p', { class: 'caption photo-credits' }, 'Picture: ',
      ...owed.flatMap((a, i) => [i ? ' \u00b7 ' : '', el('a', { href: a.evidence, rel: 'noopener', target: '_blank' }, a.credit)])) : null;
  }

  /** The credit line for a picture an item page shows at its own shape (§6.4g): the credit its license asks
      for, linked to its file page; nothing when it asks for none. */
  function heroCredit(head, art) {
    if (!art || !art.credit || !art.evidence || !head.querySelector('.g-shaped')) return null;
    return el('p', { class: 'caption photo-credits' }, 'Picture: ', el('a', { href: art.evidence, rel: 'noopener', target: '_blank' }, art.credit));
  }
  /** Where a picture's evidence lives, named from its own address (a fact, not copy). */
  function sourceName(url) {
    try {
      const host = new URL(url).hostname.replace(/^www\./, '');
      return host === 'commons.wikimedia.org' ? 'Wikimedia Commons' : host === 'loc.gov' ? 'Library of Congress' : host;
    } catch { return null; }
  }
  /** A series' further pictures (§6.4g): two or more, each whole at its own shape at one height, graded as one
      set, each captioned with its credit (or where it is from) linked to its evidence. Nothing under two. */
  function galleryStrip(series, lead) {
    const pics = API.galleryOf(series, lead);
    if (!pics.length) return null;
    const dpr = typeof devicePixelRatio === 'number' && devicePixelRatio > 1 ? 2 : 1;
    return el('section', { class: 'block g-gallery', 'aria-label': 'Pictures' },
      el('ul', { class: 'g-gallery-list' }, ...pics.map(a => {
        const r = API.artAspect(a);
        const img = el('img', { src: API.artURL(a, 200 * r * dpr), alt: '', loading: 'lazy', decoding: 'async', width: a.width, height: a.height,
                                style: `filter: url(#${gradeFilter(a)})` });
        const li = el('li', {}, el('figure', { class: 'g-gallery-fig' },
          el('span', { class: 'g-window g-shaped', style: `--a: ${r.toFixed(3)}`, dataset: { fill: 'shaped' } }, img),
          el('figcaption', { class: 'caption' }, el('a', { href: a.evidence, rel: 'noopener', target: '_blank' }, a.credit || sourceName(a.evidence) || 'Source'))));
        img.addEventListener('error', () => li.remove());
        return li;
      })));
  }

  /** The show's About (WEB-DESIGN §4.5): the encyclopedia's paragraphs, four lines until opened, with the
      attribution its license asks for. Nothing when the series carries none. */
  function aboutBlock(about) {
    const paras = API.aboutParagraphs(about), url = API.aboutLink(about);
    if (!paras.length || !url) return null;
    const text = el('div', { class: 'about-text body', id: 'about-text', dataset: { clamped: 'true' } },
      ...paras.map(t => el('p', {}, t)));
    const more = el('button', { type: 'button', class: 'btn btn-ghost about-more', 'aria-expanded': 'false', 'aria-controls': 'about-text', hidden: true }, 'Read more');
    more.addEventListener('click', () => {
      const open = text.dataset.clamped === 'true';
      text.dataset.clamped = open ? 'false' : 'true';
      more.setAttribute('aria-expanded', String(open));
      more.textContent = open ? 'Show less' : 'Read more';
    });
    requestAnimationFrame(() => { more.hidden = text.scrollHeight <= text.clientHeight + 1; });
    return el('section', { class: 'block about', 'aria-label': 'About' }, text, more,
      el('p', { class: 'caption about-source' }, 'From ',
        el('a', { href: url, rel: 'noopener', target: '_blank' }, about.source || 'Wikipedia'),
        about.license ? `, ${about.license}` : null));
  }

  /** Broadcast history (WEB-DESIGN §6.4d): one closed disclosure after About; nothing when the series has no run.
      A run with broadcasts is a button that narrows the show's list to them (§6.4d3). `rowsOf[i]` is that list. */
  function historyBlock(runs, rowsOf, onOpen) {
    if (!Array.isArray(runs) || !runs.length) return null;
    return el('details', { class: 'booklet history' }, el('summary', {}, 'Broadcast history'),
      el('ul', { class: 'history-rows' }, ...runs.map((r, i) => {
        const [when, ...rest] = API.runLine(r).split(' \u00b7 ');
        const words = [el('span', { class: 'tabular history-when' }, when), ' ', el('span', { class: 'history-words' }, rest.join(' \u00b7 '))];
        if (!rowsOf[i].length) return el('li', { class: 'body' }, el('div', { class: 'history-row' }, ...words));
        const button = el('button', { type: 'button', class: 'history-row history-open', 'aria-pressed': 'false', 'data-run': String(i) },
          ...words, ' ', el('span', { class: 'caption history-count' }, plural(r.count, 'episode', 'episodes')));
        button.addEventListener('click', () => onOpen(i));
        return el('li', { class: 'body' }, button);
      })));
  }

  function renderShow(r) {
    const body = $('show-body');
    const scope = r.p.get('season');
    load(body, async () => {
      const s = await API.seriesPage(r.key);
      return { s, genre: await genreName(s.genre).catch(() => null) };
    }, ({ s, genre }) => {
      if (s.key !== r.key) {   // a moved series key (contract §3.5): the address names the series it now is
        const p = new URLSearchParams(r.p);
        p.set('series', s.key);
        history.replaceState(history.state, '', `?${p}${location.hash}`);
      }
      setTitle(s.name);
      const following = Store.isFollowing(s.key);
      const followBtn = el('button', { type: 'button', class: 'btn btn-follow', 'aria-pressed': String(following) },
        following ? 'Following' : 'Follow');
      followBtn.addEventListener('click', () => {
        const on = Store.toggleFollow({ ...s, episodes: s.episodes.length });
        followBtn.setAttribute('aria-pressed', String(on));
        followBtn.textContent = on ? 'Following' : 'Follow';
        announce(on ? `Following ${s.name}` : `Stopped following ${s.name}`);
      });
      const shareBtn = iconBtn('btn-ghost', 'share', 'Share', { 'aria-label': `Share ${s.name}` });
      shareBtn.addEventListener('click', () => share(s.name, API.shareLink('series', s.key)));
      const target = API.showPlayTarget(s.episodes, Store.history(), Store.resumeAt);
      const playLabel = target && { resume: 'Resume', next: 'Play next', first: 'Play' }[target.kind];
      const playBtn = target ? bindPlayButton(el('button', { type: 'button', class: 'btn btn-primary btn-play',
        onclick: () => { if (Player.current && Player.current.id === target.ep.id) Player.toggle(); else Player.load({ ...target.ep, title: epTitle(target.ep) }); } }),
        target.ep.id, playLabel, `${playLabel}: ${epTitle(target.ep)}, ${API.mediumDate(target.ep.date) || 'undated'}`) : null;

      const undated = s.episodes.some(e => !e.date);
      const scopes = [['', 'All'], ...s.seasons.map(x => [x, x]), ...(undated ? [['undated', 'Undated']] : [])];
      const seg = el('div', { class: 'segmented segmented-scroll', role: 'group', 'aria-label': 'Season' });
      scopes.forEach(([v, label]) => {
        const b = el('button', { type: 'button', 'aria-pressed': String((scope || '') === v) }, label);
        b.addEventListener('click', () => {
          const p = new URLSearchParams({ series: s.key });
          if (v) p.set('season', v);
          history.replaceState(history.state, '', `?${p}`);
          seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          drawEpisodes(v);
        });
        seg.append(b);
      });

      const countLine = el('p', { class: 'caption', 'aria-live': 'polite' });
      const listBox = el('div');
      const drawList = (eps, empty) => {
        countLine.textContent = plural(eps.length, 'episode', 'episodes');
        listBox.replaceChildren(eps.length ? episodeList(eps, { genre: s.genre }) : stateBox('empty', { text: empty }));
      };
      const drawEpisodes = (v) => drawList(v === 'undated' ? s.episodes.filter(e => !e.date)
        : v ? s.episodes.filter(e => e.season === v) : s.episodes, 'No episodes in this season.');

      // A run opened from the history (§6.4d3): its broadcasts in place of the seasons, under the row's words.
      const runRows = (s.runs || []).map(x => API.runEpisodes(x, s.episodes));
      const runTitle = el('h2', { class: 'section-header', tabindex: '-1' });
      const allBtn = el('button', { type: 'button', class: 'btn btn-ghost' }, 'All episodes');
      const runHead = el('div', { class: 'run-head', hidden: true }, runTitle, allBtn);
      let open = null;
      const setAddress = (extra) => history.replaceState(history.state, '', `?${new URLSearchParams({ series: s.key, ...extra })}`);
      const pressed = () => details && details.querySelectorAll('.history-open')
        .forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.run) === open)));
      const showRun = (i, move) => {
        open = i;
        setAddress({ run: String(i) });
        runTitle.textContent = API.runLine(s.runs[i]);
        runHead.hidden = false;
        seg.hidden = true;
        pressed();
        drawList(runRows[i], '');
        if (!move) return;
        const target = onTV() ? listBox.querySelector('a[href]') : runTitle;
        runHead.scrollIntoView({ block: 'start' });
        if (target) target.focus({ preventScroll: true });
      };
      const details = historyBlock(s.runs, runRows, (i) => showRun(i, true));
      allBtn.addEventListener('click', () => {
        const from = details && details.querySelector(`[data-run="${open}"]`);
        open = null;
        setAddress({});
        runHead.hidden = true;
        seg.hidden = false;
        seg.querySelectorAll('button').forEach((x, n) => x.setAttribute('aria-pressed', String(n === 0)));
        pressed();
        drawEpisodes('');
        if (from) { details.open = true; from.focus(); }
      });

      const genreLink = genre && s.genre ? el('a', { class: 'g-kicker-link', href: `?view=search&genre=${encodeURIComponent(s.genre)}`,
        'aria-label': `Search ${genre}` }, genre) : genre;
      const lead = API.seriesLead(s);
      const head = headBoard({ series: s, hero: true, picture: lead, kicker: genreLink ? [genreLink] : null, name: s.name,
        facts: API.showFacts(s, years(s.first, s.last), plural(s.episodes.length, 'episode', 'episodes')), first: s.first, last: s.last, years: s.years });
      body.append(...[head, heroCredit(head, lead), el('div', { class: 'actions actions-one' }, playBtn, followBtn, shareBtn), aboutBlock(s.about), details, galleryStrip(s, lead)].filter(Boolean));
      if (scopes.length > 2) body.append(seg);
      body.append(runHead, countLine, listBox);
      const asked = Number(r.p.get('run') ?? NaN);
      if (runRows[asked] && runRows[asked].length) { details.open = true; showRun(asked, false); }
      else drawEpisodes(scope || '');
    });
  }

  /* ================================================================
     EPISODE DETAIL
  ================================================================ */

  /** "On the air": the credited performers as round faces (portrait, else monogram), each opening the
      person's page; the credit line a portrait's license asks for follows. Shared by Detail and Now Playing. */
  function airSection(air, genre, id) {
    const sec = el('section', { class: 'block', 'aria-labelledby': id },
      el('h2', { class: 'section-header', id }, 'On the air'),
      el('ul', { class: 'g-faces' }, ...air.map(c => el('li', { class: 'g-face-li' },
        el(c.person ? 'a' : 'span', { class: 'g-face', ...(c.person ? { href: `?person=${encodeURIComponent(c.person)}` } : {}) },
          pictureWindow({ name: c.name, genre, picture: c.art }, 72, true),
          el('span', { class: 'g-face-name caption' }, c.name),
          c.character ? el('span', { class: 'g-face-role caption' }, `as ${c.character}`) : null)))));
    const owed = pictureCredit(air.map(c => c.art).filter(a => a && API.windowFill(a, 72).kind !== 'block'));
    return owed ? [sec, owed] : [sec];
  }

  /** "Read the script" (WEB-DESIGN §4.6): the script's own page, in a new tab, naming its source. */
  function scriptLink(d) {
    const url = API.safeLink(d.scriptUrl);
    if (!url) return null;
    return el('p', { class: 'caption ep-script' },
      el('a', { class: 'eyebrow-link', href: url, rel: 'noopener', target: '_blank' }, 'Read the script'),
      d.scriptSource ? ` \u00b7 ${d.scriptSource}` : null);
  }

  /**
   * An episode's title on its own page. Raw upload text never shows (AGENTS.md): a title still carrying an upload's catalog
   * number or identifier gives way to one composed from the record, its date, else its number, else its show.
   */
  const shownTitle = (d, seriesName) => (d.title && API.uploadTagged(d.title)
    ? (d.date ? fmtLongDate(d.date) : d.num !== null && d.num !== undefined ? `No. ${d.num}` : seriesName) : epTitle(d));

  function renderEpisode(r) {
    const body = $('episode-body');
    load(body, async () => {
      const d = await API.episodeDetail(r.id);
      if (!d) throw new API.DataError('missing', r.id);
      const s = await API.seriesPage(d.series).catch(() => null);
      const lines = await Promise.all([API.rightsLine(d.rights, d.rightsBasis), API.manifest()]);
      const genre = s && s.genre ? await genreName(s.genre).catch(() => null) : null;
      // Decision 068: an episode whose row links a castable script can become an ear drama,
      // when this browser's copy of the castable file holds that script (contract §3.1).
      const script = d.script && !onTV() ? (await castable()).find(x => x.id === d.script) || null : null;
      return { d, s, genre, rightsLine: lines[0], m: lines[1], script };
    }, ({ d, s, genre, rightsLine, m, script }) => {
      if (d.id !== r.id) history.replaceState(history.state, '', `?item=${encodeURIComponent(d.id)}`);
      const seriesName = s ? s.name : d.series;
      const title = shownTitle(d, seriesName);
      setTitle(title, API.mediumDate(d.date), seriesName);
      let chosen = 0;
      const card = () => ({ id: d.id, title, series: d.series, seriesName, date: d.date, network: d.network || null,
                            alts: altsOf(d, chosen), url: d.recordings[chosen].url, length: d.recordings[chosen].length || d.length,
                            // The measurement belongs to the default copy only.
                            li: chosen === 0 ? d.li : null, ltp: chosen === 0 ? d.ltp : null });

      const heard = d.recordings.length > 0;
      const resume = heard ? Store.resumeAt(d.id, d.recordings[0].length || d.length) : 0;
      const playBtn = bindPlayButton(el('button', { type: 'button', class: 'btn btn-primary btn-play' }), d.id,
        resume ? `Resume at ${fmtClock(resume)}` : 'Play');
      playBtn.addEventListener('click', () => { if (Player.current && Player.current.id === d.id) Player.toggle(); else Player.load(card()); });
      const queued = Store.inQueue(d.id);
      const queueLabel = (on) => [icon(on ? 'queued' : 'queue'), el('span', { class: 'btn-lab' }, on ? 'In queue' : 'Add to queue')];
      const queueBtn = el('button', { type: 'button', class: 'btn btn-fold', 'aria-pressed': String(queued),
                                      'aria-label': queued ? 'In queue' : 'Add to queue' }, ...queueLabel(queued));
      queueBtn.addEventListener('click', () => {
        const on = !Store.inQueue(d.id);
        if (on) Store.enqueue(card()); else Store.dequeue(d.id);
        queueBtn.replaceChildren(...queueLabel(on));
        queueBtn.setAttribute('aria-label', on ? 'In queue' : 'Add to queue');
        queueBtn.setAttribute('aria-pressed', String(on));
        announce(on ? 'Added to queue' : 'Removed from queue');
      });
      const shareBtn = iconBtn('btn-ghost', 'share', 'Share', { 'aria-label': `Share ${title}` });
      shareBtn.addEventListener('click', () => share(`${title} (${API.mediumDate(d.date) || 'undated'})`, API.shareLink('episode', d.id)));

      // An undated episode with no network or credits is most of the catalog: its event line says
      // "Undated" and nothing more, in the same structure as a rich one. The head is the episode's own
      // (§6.4g): its dated label, its title, its facts, its year marked on the show's strip.
      const show = { key: d.series, name: seriesName, genre: (s && s.genre) || '', picture: null,
                     first: s && s.first, last: s && s.last, network: s && s.network };
      const showLink = el('a', { class: 'g-kicker-link', href: `?series=${encodeURIComponent(d.series)}` }, seriesName);
      const yr = d.date && /^\d{4}/.test(d.date) ? +d.date.slice(0, 4) : null;
      const head = headBoard({ series: show, hero: true, ep: d, id: 'episode-h', kicker: [showLink], name: title,
        facts: API.episodeFacts(d, d.date ? fmtLongDate(d.date) : null, fmtLength(d.length)),
        first: s && s.first, last: s && s.last, years: s && s.years, markYear: yr });
      // The show's picture, when it has one, is the show's own row under the actions: never beside the
      // episode's label as if it were the broadcast's.
      const showPic = s ? API.seriesLead(s) : null;
      const showRow = s && showPic ? el('div', { class: 'g-row ep-show' },
        el('a', { class: 'g-link', href: `?series=${encodeURIComponent(d.series)}` },
          pictureWindow({ ...s, picture: showPic }, 48),
          el('span', { class: 'g-text' }, el('span', { class: 'ep-title body-strong' }, seriesName),
            eventLine(API.showFacts(s, years(s.first, s.last), plural(s.episodes.length, 'episode', 'episodes')))))) : null;
      const startBtn = script ? PlaysUI.startButton(script, playsHelpers) : null;
      // §4.22's door: filled only once the transcript's times were read.
      const castBox = script || onTV() ? null : el('div', { class: 'actions actions-one actions-start', hidden: true });
      body.append(...[head,
        d.aka ? el('p', { class: 'caption ep-aka' }, `Also titled ${d.aka}`) : null,
        scriptLink(d),
        el('div', { class: 'actions actions-one' }, ...(heard ? [playBtn, queueBtn, shareBtn] : [shareBtn])),
        heard ? null : el('p', { class: 'caption' }, 'No recording of this broadcast is in the catalog.'),
        startBtn ? el('div', { class: 'actions actions-one actions-start' }, startBtn) : castBox,
        showRow, showRow ? pictureCredit([showPic]) : null].filter(Boolean));

      // R16: the automatic transcript, only where the gate passed (the row's `transcript`
      // is null otherwise), fetched from archive.org the first time it is opened.
      if (d.transcript) body.append(transcriptBlock(d.transcript, d.id, heard ? (at) => Player.load({ ...card(),
        alts: altsOf(d, 0), url: d.recordings[0].url, length: d.recordings[0].length || d.length, li: d.li, ltp: d.ltp }, { at }) : null));
      if (castBox) EarUI.door(castBox, d, playsHelpers);

      if (d.credits.length) {
        const air = API.onAirOf(d.credits);
        if (air.length) body.append(...airSection(air, (s && s.genre) || '', 'air-h'));
        const groups = new Map();
        d.credits.forEach(c => {
          const role = c.role || 'cast';
          if (!groups.has(role)) groups.set(role, []);
          groups.get(role).push(c);
        });
        const order = [...groups.keys()].sort((a, b) => (b === 'cast') - (a === 'cast'));
        const dl = el('dl', { class: 'credits' });
        order.forEach(role => {
          dl.append(el('div', { class: 'credit' },
            el('dt', { class: 'caption' }, role.charAt(0).toUpperCase() + role.slice(1)),
            groups.get(role).map(c => {
              // withPerson: a credited name opens the person's page (§4.14).
              const name = c.person ? el('a', { class: 'eyebrow-link', href: `?person=${encodeURIComponent(c.person)}` }, c.name) : c.name;
              return el('dd', { class: 'body' }, el('span', {}, name, c.character ? el('span', { class: 'caption' }, ` as ${c.character}`) : null));
            })));
        });
        body.append(el('details', { class: 'booklet' },
          el('summary', {}, 'Cast and credits', el('span', { class: 'caption' }, String(d.credits.length))), dl));
      }

      // The copies are file plumbing (R3a §2.2): one closed disclosure, the default copy chosen inside it.
      const recWord = d.recordings.length > 1 ? 'Recordings' : 'Recording';
      const fs = el('fieldset', { class: 'versions' }, el('legend', { class: 'sr-only' }, recWord));
      d.recordings.forEach((rec, i) => {
        // A copy is named from data (rec.label, when the catalog publishes one), else by position;
        // the archive.org identifier is never text, only the link target.
        const label = API.recordingLabel(rec, i, fmtLength(rec.length));
        const facts2 = API.recordingFacts(rec, i === 0, fmtLength(rec.length), m.variantLines, m.partialLine, !!API.recordingNamed(rec), d.recordingKind);
        const input = el('input', { type: 'radio', name: 'version', value: String(i), checked: i === 0,
                                    id: `ver-${i}` });
        input.addEventListener('change', () => {
          chosen = i;
          const at = Store.resumeAt(d.id, rec.length || d.length);
          playBtn.dataset.idle = at ? `Resume at ${fmtClock(at)}` : 'Play';
          Player.load(card());
          announce(`Playing ${label}`);
        });
        const alone = d.recordings.length === 1;
        fs.append(el('div', { class: 'version' }, alone ? null : input,
          el('label', alone ? {} : { for: `ver-${i}` }, el('span', { class: 'body-strong' }, label),
            facts2 ? el('span', { class: 'caption' }, facts2) : null),
          rec.archiveId ? el('a', { class: 'caption', href: `https://archive.org/details/${encodeURIComponent(rec.archiveId)}`,
                    rel: 'noopener', target: '_blank', 'aria-label': `${label} on archive.org` },
          'View on archive.org') : null));
      });
      // Its evening, in the order it aired (§6.4f), above the file copies.
      const night = el('section', { class: 'block', hidden: true });
      body.append(night);
      paintNight(night, d.date, d.id, 'ep-night-h', () => night.isConnected).catch(() => {});

      if (heard) body.append(el('details', { class: 'booklet recordings' },
        el('summary', {}, recWord, el('span', { class: 'caption' }, String(d.recordings.length))), fs));
      if (rightsLine) body.append(el('p', { class: 'caption rights' }, rightsLine));
    });
  }

  /* ================================================================
     A PERSON (withPerson, §4.14): every served episode crediting them, by series
  ================================================================ */

  const roleWord = (r) => { const w = r || 'cast'; return w.charAt(0).toUpperCase() + w.slice(1); };
  function rolesLine(roles) {
    return roles.filter(r => r.character || (r.role || 'cast') !== 'cast')
      .map(r => r.character ? `${roleWord(r.role)} as ${r.character}` : roleWord(r.role)).join(', ');
  }

  function renderPerson(r) {
    const body = $('person-body');
    load(body, async () => {
      const p = await API.personPage(r.id);
      if (!p) throw new API.DataError('missing', r.id);
      return { p, index: await API.seriesIndex() };
    }, ({ p, index }) => {
      setTitle(p.name);
      const count = new Set(p.credits.map(c => c.id)).size;
      const groups = API.personGroups(p.credits);
      const yearList = (eps) => eps.map(e => e.date && +e.date.slice(0, 4)).filter(Boolean);
      const yearsOf = (eps) => {
        const ys = yearList(eps);
        return ys.length ? [Math.min(...ys), Math.max(...ys)] : null;
      };
      const stripOf = (eps) => {
        const ys = yearList(eps);
        if (!ys.length) return null;
        const lo = Math.min(...ys), hist = new Array(Math.max(...ys) - lo + 1).fill(0);
        ys.forEach(y => { hist[y - lo] += 1; });
        return [lo, ...hist];
      };
      const all = groups.flatMap(g => g.episodes);
      const span = yearsOf(all);
      const head = headBoard({ series: { kind: 'person', name: p.name, genre: '', picture: p.art || null, first: span && String(span[0]), last: span && String(span[1]) }, hero: true, name: p.name,
        facts: [API.lifeYears(p.birth, p.death), plural(count, 'episode', 'episodes'),
          groups.length > 1 ? plural(groups.length, 'show', 'shows') : null],
        first: span && String(span[0]), last: span && String(span[1]), years: stripOf(all) });
      body.append(...[head, heroCredit(head, p.art || null)].filter(Boolean));
      if (groups.length > 1) {
        const tiles = el('ul', { class: 'rail g-rail g-rail-small', 'aria-label': 'Shows' });
        groups.forEach(g => {
          const s = index.byKey.get(g.series);
          const yr = yearsOf(g.episodes);
          tiles.append(showTile({ key: g.series, name: s ? s.name : g.series, genre: s ? s.genre : '',
            picture: s ? s.picture : null, art: s ? s.art : null, first: yr && String(yr[0]), last: yr && String(yr[1]),
            episodes: new Set(g.episodes.map(e => e.id)).size, years: stripOf(g.episodes) }));
        });
        body.append(el('section', { class: 'shelf shelf-after-head' }, tiles));
      }

      const seg = el('div', { class: 'segmented', role: 'group', 'aria-label': 'Order' });
      const listBox = el('div');
      const draw = (newest) => {
        listBox.replaceChildren();
        API.personGroups(p.credits, newest).forEach((g, i) => {
          const s = index.byKey.get(g.series);
          const name = s ? s.name : g.series;
          listBox.append(el('section', { class: 'block', 'aria-labelledby': `pg-${i}` },
            el('div', { class: 'block-head' },
              el('h2', { class: 'section-header', id: `pg-${i}` },
                el('a', { class: 'eyebrow-link', href: `?series=${encodeURIComponent(g.series)}` }, name)),
              el('span', { class: 'caption' }, plural(g.episodes.length, 'episode', 'episodes'))),
            (() => {
              const ul = el('ul', { class: 'ep-list' });
              g.episodes.forEach(e => ul.append(episodeRow({ ...e, seriesName: name }, { note: rolesLine(e.roles), genre: s ? s.genre : null })));
              paintProgress(ul);
              return ul;
            })()));
        });
      };
      [['oldest', 'Oldest first'], ['newest', 'Newest first']].forEach(([v, label]) => {
        const b = el('button', { type: 'button', 'aria-pressed': String((r.p.get('order') === 'newest') === (v === 'newest')) },
          label);
        b.addEventListener('click', () => {
          const q = new URLSearchParams({ person: p.id });
          if (v === 'newest') q.set('order', 'newest');
          history.replaceState(history.state, '', `?${q}`);
          seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          draw(v === 'newest');
        });
        seg.append(b);
      });
      if (count > 1) body.append(seg);
      body.append(listBox);
      draw(r.p.get('order') === 'newest');
    });
  }

  /** A person in a list: their portrait in a round window, else their monogram; the episodes they are in. */
  function personRow(p) {
    const win = pictureWindow({ name: p.name, picture: p.art || null }, 48, true);
    win.classList.add('g-round');
    return el('li', { class: 'series-row g-row' },
      el('a', { class: 'g-link', href: `?person=${encodeURIComponent(p.id)}` }, win,
        el('span', { class: 'g-text' }, el('span', { class: 'ep-title body-strong' }, p.name),
          eventLine([plural(p.episodes, 'episode', 'episodes')]))));
  }

  /**
   * A disclosure that loads the text on first open; `#transcript` in the URL opens it. With times
   * the lines follow the voice (§4.5a); without them, or when they cannot be had, the plain text.
   */
  function transcriptBlock(url, id, playFrom) {
    const box = el('div', { class: 'transcript-body' });
    const details = el('details', { class: 'block transcript', id: 'transcript' },
      el('summary', { class: 'section-header' }, API.transcriptLabel), box);
    let loaded = false;
    details.addEventListener('toggle', () => {
      if (!details.open || loaded) return;
      loaded = true;
      load(box, async () => {
        const cues = playFrom ? await API.transcriptCues(url).catch(() => null) : null;
        return cues ? { cues } : { text: await API.transcript(url) };
      }, ({ cues, text }) => {
        box.append(cues ? TranscriptFollow.view({ cues, url, id, tv: onTV(), playFrom })
          : el('div', { class: 'transcript-text body' }, API.transcriptLines(text).join('\n')));
      });
    });
    if (location.hash === '#transcript') {
      details.open = true;
      requestAnimationFrame(() => details.scrollIntoView({ block: 'start' }));
    }
    return details;
  }

  async function share(title, query) {
    const url = new URL(query, location.href).href;
    try {
      const how = await shareTarget({ title, url });
      if (how === 'copied') announce('Link copied', true);
    } catch { announce('Could not share', true); }
  }

  /* ================================================================
     SEARCH (word-prefix, two phases: series from the index, then episodes)
  ================================================================ */

  let searchSeq = 0;
  let searchTimer = null;

  /** Word-prefix, as everywhere (WEB-DESIGN §4.6): every query word begins a word of the title or author. */
  async function runSearch(q, f = filtersOf(new URLSearchParams())) {
    const seq = ++searchSeq;
    const body = $('search-body');
    const words = API.tokens(q).filter(w => w.length >= 2);
    if (!words.length) { body.replaceChildren(); return; }
    body.replaceChildren(stateBox('loading'));
    try {
      const narrowed = API.filterActive(f);
      const none = { total: 0, rows: [] };
      const [idx, hits, numbers, scripts, people, aired, saidAll, mine] = await Promise.all([API.seriesIndex(), API.searchSeries(q, Infinity),
        API.searchEpisodeNumbers(q), onTV() || narrowed ? [] : castable(), narrowed ? none : API.searchPeople(q, Infinity), API.searchAired(q),
        API.searchSaidNumbers(q), onTV() || narrowed ? [] : OwnUI.matching(words).catch((e) => { console.error(e); return []; })]);
      if (seq !== searchSeq) return;
      const { byKey } = idx;
      const qf = { ...f, singles: null };
      const matches = hits.rows.map(indexRow);
      manifest = await API.manifest();
      fillFacets(matches, qf);
      const kept = API.sortSeries(API.browseFilter(matches, qf), f.sort);
      const { shows, singles } = API.partitionShows(kept);
      const series = { total: shows.length, rows: shows };
      const keep = narrowed ? (d) => API.episodeKept(byKey.has(d.series) ? indexRow(byKey.get(d.series)) : null, d, f) : null;
      const playBox = el('div');
      const playsFound = !onTV() && scripts.length ? await playSearch(playBox, q, scripts, { current: () => seq === searchSeq, ids: 'rs' }) : false;
      if (seq !== searchSeq) return;
      const titled = new Set(numbers);
      const said = saidAll.filter(n => !titled.has(n));
      body.replaceChildren();
      const addOwn = !playsFound && !mine.length && !onTV() && !narrowed ? el('div', { class: 'actions' }, OwnUI.addLink(playsHelpers, 'btn')) : null;
      if (!series.total && !singles.length && !people.total && !numbers.length && !playsFound && !(aired && aired.rows.length)
          && !said.length && !mine.length) {
        body.append(stateBox('empty', narrowed ? { text: `No matches for “${q.trim()}” with these filters.`, action: { label: 'Clear filters', href: `?view=search&q=${encodeURIComponent(q.trim())}` } }
          : { text: `No matches for “${q.trim()}”.` }), ...[addOwn].filter(Boolean));
        announce('No matches');
        return;
      }
      const settle = () => {
        if (seq === searchSeq && !body.querySelector('section')) body.prepend(stateBox('empty', { text: `No matches for “${q.trim()}” with these filters.`, action: { label: 'Clear filters', href: `?view=search&q=${encodeURIComponent(q.trim())}` } }));
      };
      if (series.total) {
        const list = el('ul', { class: 'series-list' }, series.rows.slice(0, 8).map(seriesRow));
        const sec = el('section', { class: 'block', 'aria-labelledby': 'rs-h' },
          el('div', { class: 'block-head' }, el('h2', { class: 'section-header', id: 'rs-h' }, 'Shows'),
            el('span', { class: 'caption' }, plural(series.total, 'show', 'shows'))), list);
        if (series.total > 8) {
          let shown = 8;
          const more = el('button', { type: 'button', class: 'btn btn-ghost' }, 'Show more');
          more.addEventListener('click', () => {
            series.rows.slice(shown, shown + 30).forEach(r => list.append(seriesRow(r)));
            shown += 30;
            if (shown >= series.total) more.remove();
          });
          sec.append(more);
        }
        body.append(sec);
      }
      if (singles.length) {
        body.append(pagedRows('rs1-h', 'Single recordings', plural(singles.length, 'single recording', 'single recordings'), singles, seriesRow, series.total ? 3 : 8));
      }
      if (people.total) {
        body.append(pagedRows('rpe-h', 'People', plural(people.total, 'person', 'people'), people.rows, personRow, 8));
      }
      if (playsFound) body.append(playBox);
      if (mine.length) {
        body.append(el('section', { class: 'block', 'aria-labelledby': 'ro-h' },
          el('div', { class: 'block-head' }, el('h2', { class: 'section-header', id: 'ro-h' }, 'Your scripts'),
            el('span', { class: 'caption' }, plural(mine.length, 'script', 'scripts'))),
          el('ul', { class: 'series-list' }, mine.map(row => OwnUI.scriptRow(row, playsHelpers)))));
      }
      if (aired && aired.rows.length) {
        body.append(pagedEpisodes('ra-h', `Aired ${API.dateLabel(aired.prefix)}`, aired.rows.length,
          async (from, to) => aired.rows.slice(from, to), byKey, seq, q, 30, null, keep, f, settle));
      }
      if (numbers.length) {
        body.append(pagedEpisodes('re-h', 'Episodes', numbers.length,
          (from, to) => API.searchDocs(numbers.slice(from, to)), byKey, seq, q, 30, null, keep, f, settle));
      }
      if (said.length) {
        const heard = API.saidWords(q);
        body.append(pagedEpisodes('rt-h', API.transcriptLabel, said.length,
          (from, to) => API.searchDocs(said.slice(from, to)), byKey, seq, q, 10, (ep, row) => quoteInto(ep, row, heard), keep, f, settle));
      }
      if (addOwn) body.append(addOwn);
      if (narrowed) body.append(el('p', { class: 'caption search-withheld' }, 'Filters hide people, plays and your scripts. ',
        el('a', { href: `?view=search&q=${encodeURIComponent(q.trim())}` }, 'Clear filters')));
      announce([series.total ? plural(series.total, 'show', 'shows') : null, singles.length ? plural(singles.length, 'single recording', 'single recordings') : null, people.total ? plural(people.total, 'person', 'people') : null,
        mine.length ? plural(mine.length, 'script', 'scripts') : null].filter(Boolean).join(', ') || 'Results');
    } catch (err) {
      if (seq !== searchSeq) return;
      console.error(err);
      body.replaceChildren(stateBox(problem(err), { retry: () => runSearch(q, f) }));
    }
  }

  /** A titled section of rows already in hand, `first` of them and then 30 at a time behind Show more. */
  function pagedRows(id, title, count, rows, make, first) {
    const list = el('ul', { class: 'series-list' }, rows.slice(0, first).map(make));
    const sec = el('section', { class: 'block', 'aria-labelledby': id },
      el('div', { class: 'block-head' }, el('h2', { class: 'section-header', id }, title), el('span', { class: 'caption' }, count)), list);
    if (rows.length > first) {
      let shown = first;
      const more = el('button', { type: 'button', class: 'btn btn-ghost' }, 'Show more');
      more.addEventListener('click', () => {
        rows.slice(shown, shown + 30).forEach(r => list.append(make(r)));
        shown += 30;
        if (shown >= rows.length) more.remove();
      });
      sec.append(more);
    }
    return sec;
  }

  /** A titled section of episode rows, `size` at a time behind Show more; `decorate` adds to each row. `keep`
      (Decision 092) drops matched episodes the filters rule out: the raw list is read on until `size` rows are kept,
      the count is the kept so far (with a plus while more is unread), and a section that keeps none is removed. */
  function pagedEpisodes(id, title, total, fetchRows, byKey, seq, q, size = 30, decorate = null, keep = null, f = undefined, settle = null) {
    const list = el('ul', { class: 'ep-list' });
    const countEl = el('span', { class: 'caption' }, plural(total, 'episode', 'episodes'));
    const sec = el('section', { class: 'block', 'aria-labelledby': id },
      el('div', { class: 'block-head' }, el('h2', { class: 'section-header', id }, title), countEl), list);
    let read = 0, kept = 0;
    const more = el('button', { type: 'button', class: 'btn btn-ghost' }, 'Show more');
    const page = async () => {
      more.disabled = true;
      try {
        let got = 0;
        while (read < total && got < size) {
          const docs = await fetchRows(read, Math.min(read + size, total));
          if (seq !== searchSeq) return;
          if (!docs.length) { read = total; break; }
          read += docs.length;
          docs.filter(d => !keep || keep(d)).forEach(d => {
            const ep = { ...d, seriesName: byKey.get(d.series)?.name || null };
            const row = episodeRow(ep, { showSeries: true });
            if (decorate) decorate(ep, row);
            list.append(row);
            got++; kept++;
          });
        }
        paintProgress(list);
        if (keep) countEl.textContent = read < total ? `${num.format(kept)}+ ${kept === 1 ? 'episode' : 'episodes'}` : plural(kept, 'episode', 'episodes');
        if (read >= total) more.remove();
        else if (!more.isConnected) sec.append(more);
        if (keep && !kept && read >= total) { sec.remove(); if (settle) settle(); }
      } catch (err) {
        console.error(err);
        more.replaceWith(stateBox(problem(err), { retry: () => runSearch(q, f) }));
      }
      more.disabled = false;
    };
    more.addEventListener('click', page);
    page();
    return sec;
  }

  /** The line where the words are said, verbatim from the automatic transcript; nothing when it does not load. */
  async function quoteInto(ep, row, words) {
    const quote = el('span', { class: 'ep-quote caption' });
    row.querySelector('.g-text').append(quote);
    try {
      const d = await API.episodeDetail(ep.id);
      const text = d && d.transcript ? await API.transcript(d.transcript) : null;
      const line = text && API.transcriptSnippet(text, words);
      if (line) quote.textContent = line;
      else quote.remove();
    } catch (err) {
      quote.remove();
    }
  }

  const redraw = () => {
    const p = searchAddress();
    history.replaceState(history.state, '', `?${p}`);
    drawSearch(p);
  };
  $('search-q').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(redraw, 180);
  });
  $('search-form').addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(searchTimer); redraw(); });

  /* ================================================================
     PLAYS (js/plays-ui.js draws them with these helpers)
  ================================================================ */

  const playsHelpers = { inApp, playWindow: (s) => pictureWindow(playArt(s), 48), playArt, playTile, sceneTile, railHead, loadFinder, el, icon, stateBox, problem, setTitle, navigate, announce, headBoard, eventLine, showTile, share, heroCredit, shownTitle };
  function renderPlays(r) {
    PlaysUI.render(r, playsHelpers);
  }
  /**
   * The script reader (WEB-DESIGN §4.16): `?read={id}`, optionally `&line={line id}`; with
   * `&production={id}&part={part}` the studio is attached (§4.16 item 14), on the production's own
   * copy of the script.
   */
  let readerSeq = 0;
  function renderReader(r) {
    const body = $('reader-body');
    const my = ++readerSeq;
    const prod = r.p.get('production');
    const part = r.p.get('part');
    const studio = !!(prod && part);
    const fin = r.p.get('finished');
    const along = !!((prod || fin) && !part && r.p.get('along'));
    const key = studio ? `${r.id} ${prod} ${part}` : along ? `${r.id} ${prod || fin} along` : r.id;
    if (Reader.openKey() === key && body.firstChild) return;
    setTitle('Read');
    body.replaceChildren(stateBox('loading'));
    const close = () => {
      const to = fin && along ? (inApp() ? 'back' : `?drama=${encodeURIComponent(fin)}`) : ReaderCore.closeTo(inApp(), studio || along, prod, r.id);
      if (to === 'back') history.back(); else navigate(to, true);
    };
    /** The reader's Record (§4.16 item 14): the production this part records in, then the studio. Not on a TV. */
    const onRecord = document.documentElement.classList.contains('tv') ? null : async (script, p) => {
      try {
        const id = await Studio.begin(script, p);
        navigate(`?read=${encodeURIComponent(script.id)}&production=${encodeURIComponent(id)}&part=${encodeURIComponent(p)}`, true);
      } catch (err) {
        if (Studio.askAccount(err, () => onRecord(script, p))) return;
        console.error(err);
        announce('This browser could not save an ear drama.', true);
      }
    };
    const load = fin && along
      ? API.playScript(r.id).then(async (script) => ({ script, dramaPlan: script ? await PlaysUI.dramaAlongFor(fin, script) : null }))
      : studio || along
      ? PlaysUI.openStore().then(async (store) => {
        const p = store.production(prod);
        return p ? { script: await store.script(p), store } : { script: null };
      })
      : API.playScript(r.id).then(script => ({ script }));
    load.then(({ script, store, dramaPlan }) => {
      if (my !== readerSeq || $('view-reader').hidden) return;
      if (fin && along && !dramaPlan) { body.replaceChildren(stateBox('missing')); return; }
      if (!script) { body.replaceChildren(stateBox('missing')); return; }
      setTitle(script.title);
      Reader.open(body, script, {
        line: r.p.get('line'), onClose: close, navigate,
        onRecord: onRecord ? (p) => onRecord(script, p) : null,
        studio: studio ? { production: prod, part, store, line: r.p.get('line') } : null,
        along: along ? (fin ? { dramaPlan } : { production: prod, store }) : null,
      });
    }).catch((err) => {
      if (my !== readerSeq) return;
      console.error(err);
      body.replaceChildren(stateBox(problem(err), { retry: () => renderReader(r) }));
    });
  }
  OwnUI.dropOn($('view-record'), playsHelpers);
  function renderInvite() {
    setTitle('Invitation');
    PlaysUI.renderInvite($('invite-body'), playsHelpers);
  }
  function renderDrama(r) {
    setTitle('Ear drama');
    PlaysUI.renderDrama($('drama-body'), playsHelpers, r.id);
  }

  /* ================================================================
     SURPRISE (WEB-DESIGN §4.13): an episode, an evening, a play, drawn at random
  ================================================================ */

  const pickOf = (list) => list[Math.floor(Math.random() * list.length)];

  /** A recommendable episode with a recording: a random day file (recommendAnd applied at build). */
  async function randomEpisode() {
    for (let tries = 0; tries < 6; tries++) {
      const d = new Date(2024, 0, 1 + Math.floor(Math.random() * 366));
      const rows = (await API.thisDay(d)).filter(e => e.url);
      if (rows.length) return pickOf(rows);
    }
    return null;
  }

  /** A published evening and its first surviving slot the catalog serves: drawn until one has something to play (§4.13). */
  async function randomEvening() {
    const file = await API.tonightFile();
    const days = file ? Object.values(file.days || {}) : [];
    if (!days.length) return null;
    let day = null;
    const left = [...days];
    while (left.length) {
      day = left.splice(Math.floor(Math.random() * left.length), 1)[0];
      for (const s of day.slots) {
        if (!s.episode) continue;
        const d = await API.episodeDetail(s.episode.id).catch(() => null);
        if (d && d.recordings.length) return { day, first: cardOf(d, s.episode.series) };
      }
    }
    return { day, first: null };
  }

  function pickBox(title, ...children) {
    return el('section', { class: 'pick' }, el('h2', { class: 'section-header' }, title), ...children);
  }

  function renderSurprise() {
    setTitle('Surprise');
    const body = $('surprise-body');
    load(body, () => Promise.all([
      randomEpisode().catch((err) => { console.error(err); return null; }),
      randomEvening().catch((err) => { console.error(err); return null; }),
      onTV() ? [] : castable(),
      API.seriesIndex().catch(() => ({ byKey: new Map() })),
    ]), ([ep, evening, scripts, index]) => {
      const picks = el('div', { class: 'picks' });
      const playBtn = (label, onclick) => el('div', { class: 'actions' },
        el('button', { type: 'button', class: 'btn btn-primary', onclick }, icon('play'), label));
      if (ep) {
        const card = { ...ep, title: epTitle(ep) };
        const sr = index.byKey.get(ep.series) || { key: ep.series, name: ep.seriesName };
        picks.append(pickBox('An episode', headBoard({ series: sr, name: sr.name, href: `?item=${encodeURIComponent(ep.id)}`,
          facts: [epTitle(ep), factDate(ep.date)], first: sr.first, last: sr.last, years: sr.years, ep }),
          playBtn('Play', () => Player.load(card))));
      }
      if (evening) {
        const { day, first } = evening;
        const sr = (first && index.byKey.get(first.series)) || { name: first ? first.seriesName : '' };
        picks.append(pickBox('An evening', headBoard({ series: { ...sr, tickYear: day.evening }, name: fmtLongDate(day.evening),
          href: `?view=stations&evening=${encodeURIComponent(day.evening)}`,
          facts: [day.network, day.station, first && first.seriesName], first: null, last: null }),
          first ? playBtn('Play the first show', () => { if (live) stopLive(); Player.load(first); }) : null));
      }
      if (scripts.length) {
        const script = pickOf(scripts);
        // A TV cannot record, and tv.js marks the page a TV only after a deep link has started to draw.
        const play = pickBox('A play', headBoard({ series: playArt(script),
          name: script.title, href: `?play=${encodeURIComponent(script.id)}`,
          facts: [PlaysCore.authorLine(script),
            plural(PlaysCore.partCountOf(script), 'part', 'parts')],
          first: null, last: null }),
          el('div', { class: 'actions' }, PlaysUI.startButton(script, playsHelpers)));
        play.classList.add('ear-drama-only');
        picks.append(play);
      }
      if (!picks.children.length) { body.append(stateBox('empty', { text: 'Nothing to pick from yet.' })); return; }
      body.append(picks);
    });
  }
  $('surprise-again').addEventListener('click', () => { renderSurprise(); announce('Shuffled'); });

  /* ================================================================
     LIBRARY (this device)
  ================================================================ */

  const BROWSE = { label: 'Search', href: '?view=search' };
  /* Library (WEB-DESIGN §4.7, Decision 087): Listening | Making over one foot; an empty section is absent. */
  const SIDE_KEY = 'ed.library.side';
  const UP_NEXT_ROWS = 5;
  /** The tabs before Decision 087, read as the side or list each became. */
  const OLD_TAB = { continue: { side: 'listen', list: 'upnext' }, queue: { side: 'listen', list: 'upnext' },
                    following: { side: 'listen' }, history: { side: 'listen', list: 'history' }, dramas: { side: 'make' } };
  function storedSide() { try { return localStorage.getItem(SIDE_KEY) === 'make' ? 'make' : 'listen'; } catch { return 'listen'; } }
  function keepSide(side) { try { localStorage.setItem(SIDE_KEY, side); } catch { /* a blocked store: Listening next time */ } }
  let libraryShown = false;
  let libToken = 0;

  /** What this browser keeps of the making: the stores My work on this device lists and erases (H7). */
  async function deviceStores() {
    const plays = await PlaysUI.openStore();
    let sounds = null;
    try { sounds = SoundStore.create({ backend: plays.backend, api: null }); } catch { /* none */ }
    return { plays, own: OwnScripts.shared(), sounds, storage: localStorage, session: sessionStorage };
  }
  async function deviceWork(sizes = true) {
    const st = await deviceStores();
    let name = '';
    try { name = localStorage.getItem('ed.readName') || ''; } catch { /* none */ }
    return { st, ...(await DeviceWork.inventory({ plays: st.plays, own: st.own, sounds: st.sounds, name, sizes })) };
  }
  AccountUI.setEraser(async () => { await DeviceWork.eraseAll({ ...(await deviceStores()), listening: Store }); location.reload(); });
  /** Clear this device: one confirmation naming the counts, then everything goes and the page starts over. */
  async function clearDevice() {
    const { st, counts } = await deviceWork();
    const marked = typeof MarksCore !== 'undefined' ? MarksCore.scripts(localStorage).length : 0;
    const named = [DeviceWork.countsLine({ ...counts, ...DeviceWork.heard(Store) }), marked ? plural(marked, 'marked script', 'marked scripts') : null].filter(Boolean).join(', ');
    if (!confirm(`Clear this device?${named ? ` ${named} will be deleted.` : ''}`)) return false;
    await DeviceWork.eraseAll({ ...st, listening: Store });
    location.reload();
    return true;
  }

  /** Export (Human-Shaped principle 11): the person's own data as files they keep; nothing is sent. */
  function paintExportRow(row) {
    const stamp = new Date().toISOString().slice(0, 10);
    const gather = async () => {
      let productions = [];
      let ownSounds = [];
      try {
        const s = PlayStore.open();
        await s.load();
        productions = s.productions;
        // Own sounds live only on this device (B32 §3.4 item 4): the export carries each one whole.
        if (typeof SoundStore !== 'undefined') ownSounds = await SoundStore.create({ backend: s.backend, api: null }).exportRows();
      } catch (e) { if (productions.length) console.error(e); }
      const marks = typeof MarksCore !== 'undefined' ? (() => { try { return MarksCore.exportRows(localStorage); } catch { return []; } })() : [];
      let scripts = [];
      try { scripts = await OwnScripts.shared().exportRows(); } catch (e) { console.error(e); }
      let radio = null;
      try { radio = { on: localStorage.getItem('ed.radio.on') === 'true', pin: localStorage.getItem('ed.radio.pin') || '', last: localStorage.getItem('ed.radio.last') || '' }; } catch { /* a blocked store: Off */ }
      return DataExport.build(Store, productions, Date.now(), marks, scripts, ownSounds, radio);
    };
    const said = el('p', { class: 'caption refusal', role: 'alert', hidden: true });
    // A button that works says so and cannot be pressed twice; a failure says so in view (G04).
    const working = (btn, fn) => async () => {
      said.hidden = true;
      btn.disabled = true; btn.setAttribute('aria-busy', 'true');
      const kids = btn.childNodes.length ? [...btn.childNodes] : null;
      btn.textContent = 'Preparing';
      await new Promise((r) => setTimeout(r, 0));
      try { await fn(); } catch (e) { console.error(e); said.textContent = 'Ear Drama could not make the file.'; said.hidden = false; }
      btn.removeAttribute('aria-busy'); btn.disabled = false;
      btn.replaceChildren(...kids);
    };
    const json = el('button', { type: 'button', class: 'btn btn-ghost' }, 'Everything');
    const csv = el('button', { type: 'button', class: 'btn btn-ghost' }, 'History (CSV)');
    json.addEventListener('click', working(json, async () => {
      DataExport.save(`ear-drama-${stamp}.json`, 'application/json', JSON.stringify(await gather()));
    }));
    csv.addEventListener('click', working(csv, async () => {
      DataExport.save(`ear-drama-history-${stamp}.csv`, 'text/csv', DataExport.historyCsv(DataExport.build(Store)));
    }));
    const wipe = el('button', { type: 'button', class: 'btn btn-ghost btn-danger' }, icon('trash'), 'Clear this device');
    wipe.addEventListener('click', working(wipe, () => clearDevice()));
    const open = !!(row.querySelector('details') || {}).open;
    const choices = el('details', { class: 'lib-more lib-export' },
      el('summary', {}, icon('download'), el('span', { class: 'lib-label' }, 'Export my data')),
      el('div', { class: 'lib-export-ways' }, json, csv));
    choices.open = open;
    row.replaceChildren(choices, el('div', { class: 'lib-clear' }, wipe), said);
  }

  /** A section of a side: its heading, an optional "All N" link, its contents. */
  function libSection(id, title, more, ...kids) {
    return el('section', { class: 'block lib-section', 'aria-labelledby': `${id}-h` },
      el('div', { class: 'block-head' }, el('h2', { class: 'section-header', id: `${id}-h` }, title),
        more ? el('a', { class: 'btn btn-ghost', href: more.href }, more.label) : null),
      ...kids);
  }
  /** One line that opens a place: its name, its count or state, a chevron. */
  function libLine(label, value, href, warn = false) {
    return el('a', { class: warn ? 'lib-line lib-line-warn' : 'lib-line', href },
      el('span', { class: 'body-strong lib-label' }, label),
      value ? el('span', { class: 'caption lib-value tabular' }, value) : null,
      icon('chev'));
  }
  /** A whole list's page inside Library: the way back, its heading, then its rows. */
  function libPage(body, side, title, ...kids) {
    body.replaceChildren(
      el('a', { class: 'btn btn-ghost lib-back', href: `?view=library&side=${side}` }, icon('back'), 'Library'),
      el('h2', { class: 'section-header lib-page-h', id: 'lib-page-h', tabindex: '-1' }, title),
      ...kids);
  }

  /** Up next: the started episodes, then the queue in the person's order (an episode already started shown once). */
  function upNextList(limit) {
    const started = Store.inProgress(100);
    const seen = new Set(started.map(e => e.id));
    const q = Store.listed(Store.queue());
    const all = [...started.map(ep => ({ ep })), ...q.filter(e => !seen.has(e.id)).map(ep => ({ ep, queued: true }))];
    const ul = el('ul', { class: 'ep-list' });
    for (const x of all.slice(0, limit)) {
      const row = episodeRow(x.ep, { showSeries: true });
      if (x.queued) {
        const ep = x.ep;
        const i = q.findIndex(e => e.id === ep.id);
        row.classList.add('ep-row-queue');
        row.append(el('div', { class: 'row-tools' },
          el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Move ${epTitle(ep)} up`, disabled: i === 0,
                         onclick: () => { Store.moveInQueue(ep.id, -1); update(); } }, icon('up')),
          el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Move ${epTitle(ep)} down`,
                         disabled: i === q.length - 1, onclick: () => { Store.moveInQueue(ep.id, 1); update(); } }, icon('down')),
          el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove ${epTitle(ep)} from queue`,
                         onclick: () => { Store.dequeue(ep.id); announce('Removed from queue'); update(); } }, icon('remove'))));
      }
      ul.append(row);
    }
    paintProgress(ul);
    return { ul, total: all.length };
  }

  /** History's rows, each with its own Remove. */
  function historyList(eps) {
    const ul = episodeList(eps, { showSeries: true });
    [...ul.children].forEach((row, i) => {
      const ep = eps[i];
      row.append(el('div', { class: 'row-tools' },
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove ${epTitle(ep)} from history`,
                       onclick: () => { Store.removeHistory(ep.id); announce('Removed from history'); update(); } }, icon('remove'))));
    });
    return ul;
  }

  function renderListening(body) {
    const up = upNextList(UP_NEXT_ROWS);
    const follows = Store.follows();
    const hist = Store.listed(Store.history());
    const out = [];
    if (up.total) {
      out.push(libSection('lib-upnext', 'Up next',
        up.total > UP_NEXT_ROWS ? { label: `All ${num.format(up.total)}`, href: '?view=library&side=listen&list=upnext' } : null, up.ul));
    }
    if (follows.length) out.push(shelf('Shows you follow', follows, 'lib-follow'));
    if (hist.length) {
      out.push(el('div', { class: 'lib-lines' },
        libLine('History', plural(hist.length, 'episode', 'episodes'), '?view=library&side=listen&list=history')));
    }
    if (!out.length) out.push(stateBox('empty', { text: 'Episodes you start, queue or follow wait here.', action: BROWSE }));
    body.replaceChildren(...out);
  }

  async function renderMaking(body, my) {
    body.replaceChildren(stateBox('loading'));
    let d;
    try {
      d = await PlaysUI.making(playsHelpers);
    } catch (err) {
      if (my !== libToken) return;
      body.replaceChildren(stateBox(problem(err), { retry: () => renderMaking(body, my) }));
      console.error(err);
      return;
    }
    if (my !== libToken) return;
    const out = [];
    if (d.seats.length) {
      out.push(libSection('lib-waiting', 'Waiting on you', null,
        el('div', { class: 'lib-lines' }, ...d.seats.map(s => libLine('Your parts', s.label || null, '?read-room=parts')))));
    }
    if (d.plays.length) {
      const ul = el('ul', { class: 'play-list' });
      for (const p of d.plays) {
        const text = [el('span', { class: 'body-strong' }, p.title), el('span', { class: 'caption' }, p.state)];
        if (p.href) { ul.append(el('li', { class: 'play-row' }, el('a', { class: 'play-link', href: p.href }, ...text))); continue; }
        const status = el('span', { class: 'caption refusal', role: 'alert' });
        ul.append(el('li', { class: 'play-row' },
          el('button', { type: 'button', class: 'play-link play-remote', onclick: () => PlaysUI.openShared(p.remote, status) }, ...text), status));
      }
      out.push(libSection('lib-productions', 'Ear dramas', null, ul));
    }
    const marked = typeof MarksCore !== 'undefined' ? MarksCore.scripts(localStorage) : [];
    const lines = [];
    if (marked.length) lines.push(libLine('Marks', `In ${plural(marked.length, 'script', 'scripts')}`, '?view=library&side=make&list=marks'));
    try {
      const here = await deviceWork(false);
      if (my !== libToken) return;
      if (here.items.length) lines.push(libLine('On this device', DeviceWork.countsLine(here.counts), '?view=library&side=make&list=device'));
    } catch (err) { console.error(err); }
    if (lines.length) out.push(el('div', { class: 'lib-lines' }, ...lines));
    const cls = d.classes ? [...(d.classes.teaching || []).map(c => ({ c, teach: true })), ...(d.classes.member_of || []).map(c => ({ c }))] : [];
    if (cls.length) {
      out.push(libSection('lib-classes', 'Classes', null, el('div', { class: 'lib-lines' }, ...cls.map(({ c, teach }) =>
        teach && c.under13 && !c.school_consent
          ? libLine(c.name, 'Waits for the school’s consent', `?class=${encodeURIComponent(c.id)}`, true)
          : libLine(c.name, teach && c.code ? `${c.code.slice(0, 4)} ${c.code.slice(4)}` : null,
            teach ? `?class=${encodeURIComponent(c.id)}` : '?read-room=parts')))));
    }
    if (!out.length) {
      out.push(stateBox('empty', { text: 'Plays you record, parts you take and classes you join wait here.',
                                   action: { label: 'Record a play', href: '?view=record' } }));
    }
    body.replaceChildren(...out);
  }

  /** My work on this device: each ear drama, reading, script and sound kept here, who made it and its size. */
  async function paintDevicePage(body, my) {
    let here;
    try { here = await deviceWork(); } catch (err) {
      if (my === libToken) libPage(body, 'make', 'On this device', stateBox(problem(err), { retry: () => paintDevicePage(body, my) }));
      console.error(err);
      return;
    }
    if (my !== libToken) return;
    const said = el('p', { class: 'caption refusal', role: 'alert', hidden: true });
    const ul = el('ul', { class: 'play-list device-list' });
    const draw = () => {
      if (!here.items.length) { libPage(body, 'make', 'On this device', stateBox('empty', { text: 'Nothing is kept on this device.' })); return; }
      ul.replaceChildren(...here.items.map(it => el('li', { class: 'play-row device-row' },
        el('span', { class: 'play-link' },
          el('span', { class: 'body-strong' }, it.title),
          el('span', { class: 'caption' }, [DeviceWork.KINDS[it.kind][0].toUpperCase() + DeviceWork.KINDS[it.kind].slice(1), it.maker,
            it.takes ? plural(it.takes, 'take', 'takes') : null, DeviceWork.sizeText(it.bytes)].filter(Boolean).join(' · '))),
        el('button', { type: 'button', class: 'btn btn-ghost', 'aria-label': `Delete ${it.title}`, onclick: async () => {
          if (!confirm(`Delete ${it.title}?`)) return;
          try {
            await DeviceWork.eraseOne(here.st, it);
            here.items = here.items.filter(x => x !== it);
            announce('Deleted');
            draw();
          } catch (err) { console.error(err); said.textContent = 'Ear Drama could not delete it.'; said.hidden = false; }
        } }, 'Delete'))));
    };
    libPage(body, 'make', 'On this device', ul, said,
      el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => clearDevice().catch(err => { console.error(err); said.textContent = 'Ear Drama could not clear this device.'; said.hidden = false; }) }, 'Clear this device'));
    draw();
  }

  /** The foot (§4.7): Account, Voices (disclosed in place, §4.11a), Listen together, Export, About. */
  const voicesMore = $('voices-more');
  voicesMore.addEventListener('toggle', () => {
    if (voicesMore.open) { if (!$('voices').firstChild) VoiceSettings.mount($('voices')); return; }
    VoiceSettings.leave();
    $('voices').replaceChildren();
    $('voices-state').textContent = VoiceSettings.summary();
  });
  function paintFoot(r, arriving) {
    AccountUI.paintRow($('account-row'));
    TogetherUI.paintRow($('together-row'));
    paintExportRow($('export-row'));
    $('voices-state').textContent = VoiceSettings.summary();
    paintRadioPickers();
    const ask = r.p.get('section') === 'voices';
    if (ask || (voicesMore.open && !arriving)) {
      voicesMore.open = true;
      VoiceSettings.mount($('voices'));
    } else if (voicesMore.open) {
      voicesMore.open = false;
    }
    if (ask) requestAnimationFrame(() => {
      voicesMore.scrollIntoView();
      const h = $('voices-h');
      if (h) h.focus({ preventScroll: true });
    });
  }

  function renderLibrary(r) {
    setTitle('Library');
    const my = ++libToken;
    const arriving = !libraryShown;
    libraryShown = true;
    const old = OLD_TAB[r.p.get('tab')] || {};
    const asked = r.p.get('side');
    const list = r.p.get('list') || old.list || null;
    const play = r.p.get('productions');
    if (asked === 'listen' || asked === 'make') keepSide(asked);
    const side = onTV() ? 'listen'
      : asked === 'listen' || asked === 'make' ? asked
      : old.side || (play || list === 'marks' ? 'make' : storedSide());
    document.querySelectorAll('#library-sides [data-side]').forEach(b =>
      b.setAttribute('aria-pressed', String(b.dataset.side === side)));
    const whole = !!(list || play);
    $('library-sides').hidden = whole;
    $('library-foot').hidden = whole;
    if (!whole) paintFoot(r, arriving);
    const body = $('library-body');
    body.replaceChildren();
    if (play) {
      const rows = el('div');
      libPage(body, 'make', 'Ear dramas', rows);
      PlaysUI.renderMine(rows, playsHelpers, { play }).then(() => {
        const t = rows.querySelector('.play-link .body-strong');
        if (my === libToken && t) $('lib-page-h').textContent = t.textContent;
      });
    } else if (list === 'upnext') {
      const up = upNextList(Infinity);
      libPage(body, 'listen', 'Up next', up.total ? up.ul : stateBox('empty', { text: 'Nothing started or queued.', action: BROWSE }));
    } else if (list === 'history') {
      const h = Store.listed(Store.history());
      libPage(body, 'listen', 'History', ...(h.length ? [historyList(h),
        el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => {
          const where = API.account.signedIn() ? 'on every device signed in to your account' : 'from this browser';
          if (confirm(`Clear history? Every played episode and saved place is removed ${where}.`)) { Store.clearHistory(); update(); }
        } }, 'Clear history')] : [stateBox('empty', { text: 'Nothing played yet.', action: BROWSE })]));
    } else if (list === 'device') {
      libPage(body, 'make', 'On this device', stateBox('loading'));
      paintDevicePage(body, my);
    } else if (list === 'marks') {
      const marked = typeof MarksCore !== 'undefined' ? MarksCore.scripts(localStorage) : [];
      libPage(body, 'make', 'Marks', marked.length ? el('ul', { class: 'play-list' }, ...marked.map(m =>
        el('li', { class: 'play-row' }, el('a', { class: 'play-link', href: `?read=${encodeURIComponent(m.script)}` },
          el('span', { class: 'body-strong' }, m.title || 'Untitled'),
          el('span', { class: 'caption' }, plural(m.count, 'mark', 'marks'))))))
        : stateBox('empty', { text: 'No marks yet.' }));
    } else if (side === 'make') {
      renderMaking(body, my);
    } else {
      renderListening(body);
    }
  }
  $('library-sides').addEventListener('click', (e) => {
    const b = e.target.closest('[data-side]');
    if (!b) return;
    keepSide(b.dataset.side);
    update(`?view=library&side=${b.dataset.side}`);
  });

  /* ================================================================
     THE PLAYER'S FACE
  ================================================================ */

  const np = $('now-playing');
  const seekEl = $('np-seek');
  let seeking = false;

  /* Listen Together (§4.12): the session, its card for a room's episode (the host's copy), and its face. */
  const together = Together.make({
    api: API.rooms, core: TogetherCore, player: Player,
    storage: (() => { try { return sessionStorage; } catch { return null; } })(),
    cardFor: async (st) => {
      const url = TogetherCore.urlOfCopy(st);
      const d = await API.episodeDetail(st.episode_id).catch(() => null);
      if (!d) return { id: st.episode_id, url };
      const s = await API.seriesPage(d.series).catch(() => null);
      const first = d.recordings[0];
      const same = !!first && first.url === url;
      // The loudness measurement belongs to the default copy only (as on Detail).
      return { id: d.id, title: epTitle(d), series: d.series, seriesName: s ? s.name : d.series, date: d.date, url,
               length: same ? (first.length || d.length) : null, li: same ? d.li : null, ltp: same ? d.ltp : null };
    },
  });
  TogetherUI.mount(together, {
    share: (code) => share(Player.current ? epTitle(Player.current) : 'Ear Drama', `?room=${code}`),
  });
  // A room that stops with a reason says so even while its sheet is closed (WL-31).
  let toldRoom = null;
  together.onChange(() => {
    const i = together.info();
    if (i.notice && !i.inRoom && toldRoom !== i.notice && !document.querySelector('.together-sheet[open]')) {
      toldRoom = i.notice;
      announce(TogetherUI.noticeText(i.notice));
    } else if (!i.notice) toldRoom = null;
    paintPlayer('state');
  });
  /** A guest's Play is the host's; it is offered only when the browser would not start the sound by itself. */
  /** A Listen Together guest's toggle is their own hold (Decision 067); it also answers a refused autoplay. */
  function togglePressed() { Player.toggle(); }

  function sleepText() {
    const s = Player.sleep;
    if (!s) return 'Sleep timer';
    if (s.kind === 'end') return 'Sleep: end of episode';
    return `Sleep: ${fmtClock(Player.sleepRemaining())}`;
  }

  /** A page's own Play button follows the player (WK-13): Pause while its episode plays, Resume while it is paused, its own words otherwise. */
  function bindPlayButton(btn, id, idle, ariaIdle) {
    btn.dataset.playEp = id;
    btn.dataset.idle = idle;
    if (ariaIdle) btn.dataset.ariaIdle = ariaIdle;
    paintPlayButton(btn);
    return btn;
  }
  function paintPlayButton(b) {
    const mine = Player.current && Player.current.id === b.dataset.playEp;
    const state = mine ? (Player.audio.paused ? 'paused' : 'playing') : 'idle';
    const label = state === 'playing' ? 'Pause' : state === 'paused' ? 'Resume' : b.dataset.idle;
    b.replaceChildren(icon(state === 'playing' ? 'pause' : 'play'), label);
    if (state === 'idle' && b.dataset.ariaIdle) b.setAttribute('aria-label', b.dataset.ariaIdle); else b.removeAttribute('aria-label');
    b.dataset.state = state;
  }
  const paintPlayButtons = () => document.querySelectorAll('button[data-play-ep]').forEach(paintPlayButton);

  function paintPlayer(kind) {
    const cur = Player.current;
    const a = Player.audio;
    $('player').hidden = !cur;
    if (!cur) return;
    const playing = !a.paused;
    const room = together.info();
    const guest = Player.following;
    document.querySelectorAll('[data-act="toggle"]').forEach(b => {
      b.setAttribute('aria-label', playing ? 'Pause' : 'Play');
      b.classList.toggle('is-playing', playing);

    });
    document.querySelectorAll('[data-act="back"], [data-act="fwd"]').forEach(b => { b.disabled = guest; });
    seekEl.disabled = guest;
    $('np-speed').disabled = guest;
    const d = isFinite(a.duration) ? a.duration : (cur.length || 0);
    const t = a.currentTime || 0;
    $('mini-progress').style.width = d ? `${Math.min(100, (t / d) * 100)}%` : '0';
    if (kind === 'load' || kind === 'error' || kind === 'state' || kind === 'sleep-fired') {
      $('mini-title').textContent = epTitle(cur);
      $('np-title').textContent = epTitle(cur);
      const b = broadcast && broadcast.id === cur.id ? broadcast.d : null;
      const line = eventLine([cur.seriesName, factDate(cur.date) || 'Undated', b && cur.date ? API.hourET(b.airTime) : null, cur.network,
                              b ? b.sponsor || (b.sustaining ? 'Sustaining' : null) : null], 'caption tabular');
      const first = line && line.firstChild;
      if (first && cur.seriesName) {
        first.replaceChildren(el('a', { class: 'np-series', href: `?series=${encodeURIComponent(cur.series || '')}` }, cur.seriesName), '\u00a0\u00b7');
      }
      const err = Player.error;
      const errText = API.isOffline() ? 'You are offline.' : 'This recording did not load.';
      $('np-meta').replaceChildren(...(err ? [el('span', { class: 'np-fail', role: 'alert' }, errText,
        el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => Player.play() }, 'Try again'))] : line ? [line] : []));
      const miniLine = err ? errText : room.inRoom ? `Listening together · ${room.members}` : room.notice === 'room_ended' ? TogetherUI.noticeText(room.notice) : null;
      const miniFacts = eventLine([cur.seriesName, factDate(cur.date) || 'Undated'], '');
      $('mini-meta').replaceChildren(...(miniLine ? [miniLine] : miniFacts ? [miniFacts] : []));
      $('mini-meta').classList.toggle('is-error', !!err);
      if (err && kind === 'error') announce(errText);
    }
    if (kind === 'load') { paintTranscriptLink(cur); paintPlayerArt(cur); paintMiniWindow(cur); paintPlayerPeople(cur); paintBroadcast(cur); }
    paintQueueVerb(cur);
    if (!seeking) {
      seekEl.max = String(Math.floor(d));
      seekEl.value = String(Math.floor(t));
    }
    seekEl.setAttribute('aria-valuetext', `${fmtClock(t)} of ${fmtClock(d)}`);
    $('np-pos').textContent = fmtClock(seeking ? Number(seekEl.value) : t);
    $('np-left').textContent = `-${fmtClock(Math.max(0, d - t))}`;
    $('np-speed').value = String(Player.nearestSpeed(a.playbackRate || 1));
    const lvOn = Player.canLevel && Player.leveling;
    $('np-level').classList.toggle('is-on', lvOn);
    $('np-level').setAttribute('aria-label', Player.canLevel ? `Level volume: ${lvOn ? 'on' : 'off'}` : 'Level volume: not in this browser');
    $('np-level-note').hidden = Player.canLevel;
    document.querySelectorAll('#level-menu [data-level]').forEach(b => {
      b.disabled = !Player.canLevel;
      b.setAttribute('aria-current', Player.canLevel && (b.dataset.level === 'on') === lvOn ? 'true' : 'false');
    });
    const st = sleepText();
    document.querySelectorAll('[data-act="sleep"], #np-sleep').forEach(b => b.setAttribute('aria-label', st));
    // The slot shows a moon, and the minutes left only while a timer runs (RADIOS-DESIGN §8.1).
    const left = Player.sleep && Player.sleep.kind === 'time' ? Player.sleepRemaining() : null;
    $('np-sleep').classList.toggle('is-on', !!Player.sleep);
    $('np-sleep-left').hidden = left === null;
    $('np-sleep-left').textContent = left === null ? '' : `${Math.max(1, Math.ceil(left / 60))}m`;
    $('sleep-off').hidden = !Player.sleep;
    document.querySelectorAll('#sleep-menu [data-sleep]').forEach(b => {
      const s = Player.sleep;
      const on = s && ((b.dataset.sleep === 'end' && s.kind === 'end') || (s.kind === 'time' && b.dataset.sleep === String(s.minutes)));
      b.setAttribute('aria-current', on ? 'true' : 'false');
    });
    const next = Player.upNext();
    $('np-next').textContent = !next ? '' : next.kind === 'part' ? `Next part: ${epTitle(next.card)}`
      : `Up next: ${epTitle(next.card)}`;
    const story = Player.nextStory();
    $('np-story').hidden = !story || guest;
    if (story) $('np-story').setAttribute('aria-label', `Next story: ${epTitle(story)}`);
    if (kind === 'sleep-fired') announce('Sleep timer ended.');
    if (kind === 'load') radioResolve(); else radioPaint(kind);
  }
  /** The hour and who paid, read once from the episode's own row, then the line is drawn again. */
  let broadcast = null;
  function paintBroadcast(cur) {
    API.episodeDetail(cur.id).then(d => {
      if (!d || !Player.current || Player.current.id !== cur.id) return;
      broadcast = { id: cur.id, d };
      paintPlayer('state');
    }).catch(() => {});
  }
  Player.onChange(paintPlayer);
  Player.onChange(paintPlayButtons);
  // Captions are a TV's. tv.js runs after this file, so whether this is one is asked when an episode loads.
  Player.onChange(TranscriptFollow.captions({ button: $('np-captions'), box: $('np-cc'), cuesFor: async (id) => {
    if (!onTV()) return null;
    const d = await API.episodeDetail(id);
    return d && d.transcript ? { url: d.transcript, cues: await API.transcriptCues(d.transcript) } : null;
  } }));

  /** Now Playing's queue verb, the Detail page's own: add, or take out, the episode that is playing. */
  function paintQueueVerb(cur) {
    const on = Store.inQueue(cur.id);
    const b = $('np-queue');
    b.replaceChildren(icon(on ? 'queued' : 'queue'), el('span', {}, on ? 'In queue' : 'Add to queue'));
    b.setAttribute('aria-pressed', String(on));
  }
  /** "On the air" and "That night on the radio" under the controls: the credited performers, and the
      other surviving broadcasts of the same air date (contract §3.3b); each hidden when it has nothing. */
  function paintPlayerPeople(cur) {
    const air = $('np-air'), night = $('np-night');
    air.hidden = night.hidden = true;
    air.replaceChildren();
    night.replaceChildren();
    const live = () => Player.current && Player.current.id === cur.id;
    Promise.all([API.episodeDetail(cur.id), API.seriesIndex()]).then(([d, idx]) => {
      if (!d || !live()) return;
      const cast = API.onAirOf(d.credits);
      if (!cast.length) return;
      const s = idx.byKey.get(d.series);
      air.append(...airSection(cast, (s && s.genre) || '', 'np-air-h'));
      air.hidden = false;
    }).catch(() => {});
    paintNight(night, cur.date, cur.id, 'np-night-h', live).catch(() => {});
  }
  /** The mini player's window: the show's own picture through the grammar's window fill. */
  function paintMiniWindow(cur) {
    $('mini-window').replaceChildren(pictureWindow({ key: cur.series, name: cur.seriesName }, 48, false, cur));
  }
  /** Now Playing's picture (D3-4): the show's picture, else its star's, else the title block,
      through the grammar's window fill at the size floor; the lock screen gets the same picture. */
  let lockArtURL = null;
  function paintPlayerArt(cur) {
    const box = $('np-art');
    box.replaceChildren();
    Player.setArtwork(null);
    API.seriesIndex().catch(() => null).then((idx) => {
      if (!Player.current || Player.current.id !== cur.id) return;
      const s = (idx && idx.byKey.get(cur.series)) || { key: cur.series, name: cur.seriesName, genre: '' };
      const win = el('span', { class: 'g-window np-window', 'aria-hidden': 'true', dataset: { slot: '360' } });
      fillWindow(win, s, 360, false, cur);
      box.append(win);
      const pic = s.picture !== undefined ? s.picture : s.art;
      if (win.dataset.fill !== 'block' && pic) {
        // Shown larger than a page's head, so a credited portrait carries its credit here too (Decision 069).
        if (pic.credit) box.append(el('a', { class: 'caption face-credit np-credit', href: pic.evidence, rel: 'noopener', target: '_blank' }, pic.credit));
        Player.setArtwork([{ src: API.artURL(pic, 500), sizes: '500x500', type: 'image/jpeg' }]);
        API.cropBlobURL(pic, 500).then(url => {
          if (!url) return;
          if (lockArtURL) URL.revokeObjectURL(lockArtURL);
          lockArtURL = url;
          if (Player.current && Player.current.id === cur.id) Player.setArtwork([{ src: url, sizes: '500x500', type: 'image/jpeg' }]);
        });
        return;
      }
      // The lock screen gets the label at L, the episode's own (Decision 081); the system sets the name beside it.
      const png = Label.png(LabelCore.labelSpec(labelItem(s, false, cur), 512), 512, win);
      if (png) {
        png.then(url => {
          if (!url) return;
          if (lockArtURL) URL.revokeObjectURL(lockArtURL);
          lockArtURL = url;
          if (Player.current && Player.current.id === cur.id) Player.setArtwork([{ src: url, sizes: '512x512', type: 'image/png' }]);
        });
      }
    });
  }

  /** The player's way to the transcript (R16): Detail with the transcript open. */
  function paintTranscriptLink(cur) {
    const a = $('np-transcript');
    a.hidden = true;
    API.episodeDetail(cur.id).then(d => {
      if (!d || !d.transcript || !Player.current || Player.current.id !== cur.id) return;
      a.setAttribute('href', `?item=${encodeURIComponent(d.id)}#transcript`);
      a.hidden = false;
    }).catch(() => {});
  }

  /* Period radios (Decision 093, WEB-DESIGN §5.11, docs/RADIOS-DESIGN.md). Off by default; one choice kept on the
     device (ed.radio.on, .pin, .last), shown as the np-radio menu and Library's Radio row. When on, the radio takes
     the picture window's place; js/radio-core.js, js/radio.js and design-radios.json load only then. Every knob does
     a verb this player already has (actOnRadio); the picture still goes to the lock screen (§5.6). ?radio=match or
     ?radio=<id> turns it on for this page without storing anything (frames). */
  const radioSet = { data: null, loading: null, view: null, id: null, year: null, band: 'episode', entries: null,
                     held: null, heldFor: null, lastTick: 0, clockTimer: null };
  const radioDoor = new URLSearchParams(location.search).get('radio');
  function radioPrefs() {
    let p;
    try { p = { on: localStorage.getItem('ed.radio.on') === 'true', pin: localStorage.getItem('ed.radio.pin') || '', last: localStorage.getItem('ed.radio.last') || '' }; }
    catch { p = { on: false, pin: '', last: '' }; }
    if (radioDoor) p = { ...p, on: radioDoor !== 'off', pin: radioDoor === 'match' || radioDoor === 'off' ? '' : radioDoor };
    return p;
  }
  function keepRadio(key, value) { if (radioDoor) return; try { localStorage.setItem(`ed.radio.${key}`, value); } catch { /* this page only */ } }
  const RADIO_NAMES = { off: 'Off', match: 'Match the air date', boxset: 'Battery set', cathedral: 'Cathedral', tombstone: 'Tombstone', console: 'Console',
    tabletop: 'Tabletop', clock: 'Clock radio', transistor: 'Transistor' };
  function radioChoice() { const p = radioPrefs(); return !p.on ? 'off' : p.pin && RADIO_NAMES[p.pin] ? p.pin : 'match'; }
  function paintRadioPickers() {
    const c = radioChoice();
    $('np-radio').value = c;
    $('np-radio').closest('.np-radio-pick').classList.toggle('is-on', c !== 'off');
    $('radio-state').textContent = RADIO_NAMES[c];
    $('np-radio-name').textContent = c === 'off' ? '' : RADIO_NAMES[c === 'match' ? radioSet.id : c] || RADIO_NAMES[c];
    document.querySelectorAll('input[name="radio-choice"]').forEach(i => { i.checked = i.value === c; });
  }
  function chooseRadio(c) {
    if (c !== 'off') radioFullscreen(true);
    if (radioDoor) return;
    keepRadio('on', String(c !== 'off'));
    keepRadio('pin', c === 'off' || c === 'match' ? '' : c);
    paintRadioPickers();
    announce(`Radio: ${RADIO_NAMES[c]}`);
    radioResolve();
  }
  $('np-radio').addEventListener('change', (e) => { chooseRadio(e.target.value); if (!e.target.matches(':focus-visible')) e.target.blur(); });
  $('radio-more').addEventListener('change', (e) => { if (e.target.name === 'radio-choice') chooseRadio(e.target.value); });
  paintRadioPickers();

  const loadScript = (src) => new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = src; sc.onload = ok; sc.onerror = no; document.head.append(sc); });
  function loadRadios() {
    if (!radioSet.loading) {
      radioSet.loading = Promise.all([loadScript('js/radio-core.js'), loadScript('js/radio.js'), loadScript('js/radio-mode.js'), API.radios(), radioEntries(), API.radioArt()])
        .then(([, , , d, , art]) => { radioSet.data = d; radioSet.art = art; return d; })
        .catch((e) => { console.error('radios', e); radioSet.loading = null; return null; });
    }
    return radioSet.loading;
  }
  /** The Stations band and the push buttons: Tonight first, then the genre stations, as stations.json orders them. */
  async function radioEntries() {
    const [day, stations] = await Promise.all([API.tonight(API.localDate(new Date(clockNow()))).catch(() => null),
      API.stations().catch(() => [])]);
    radioSet.entries = [...(day ? [{ name: `Tonight in ${day.evening.slice(0, 4)}`, day }] : []), ...stations.map(st => ({ name: st.name, station: st }))];
  }
  /** Which radio: decided when an item starts and when the menu changes, held for a live session (§3.3). */
  async function radioResolve() {
    const p = radioPrefs();
    const cur = Player.current;
    if (!p.on || !cur) { radioUnmount(); return; }
    const d = await loadRadios();
    if (!d || d.v !== 1) { radioUnmount(); if (radioPrefs().on && Player.current === cur) radioFailed(); return; }
    if (!radioPrefs().on || Player.current !== cur) return;
    const item = { date: cur.date || null };
    if (live && radioSet.heldFor === live && radioSet.held) item.held = radioSet.held;
    const got = RadioCore.pairRadio(d, item, p);
    if (live && radioSet.heldFor !== live) { radioSet.heldFor = live; radioSet.held = got; }
    keepRadio('last', got.radio);
    radioSet.year = got.year;
    if (radioSet.id !== got.radio || !radioSet.view) radioMount(got.radio);
    radioPaint('state');
  }
  const prefersMedia = (q) => typeof matchMedia === 'function' && matchMedia(q).matches;
  function radioMount(id) {
    radioUnmount();
    const theme = document.documentElement.dataset.theme;
    radioSet.view = Radio.view(radioSet.data, id, {
      tiles: 'art/radios/', sprites: radioSprites(id), reduce: prefersMedia('(prefers-reduced-motion: reduce)'), contrast: prefersMedia('(prefers-contrast: more)'),
      dark: theme === 'dark' || (theme !== 'light' && prefersMedia('(prefers-color-scheme: dark)')),
      act: actOnRadio,
      preview: (sec) => { if (sec === null) radioPaint('state'); else $('np-pos').textContent = fmtClock(sec); },
    });
    radioSet.id = id;
    paintRadioPickers();
    $('np-radio-set').replaceChildren(radioSet.view.el);
    radioFit();
  }
  /** The radio's published renders (Decision 094, §2.9), at the smallest width that covers its drawn size on this
      screen; null keeps it drawn. */
  function radioSprites(id) {
    const lay = radioSet.art && radioSet.art.radios && radioSet.art.radios[id];
    if (!lay || !Array.isArray(lay.widths)) return null;
    const [vw, vh] = radioRoom();
    const need = Math.min(vw, vh * lay.view[0] / lay.view[1]) * (window.devicePixelRatio || 1);
    const width = lay.widths.slice().sort((a, b) => a - b).find(w => w >= need) || Math.max(...lay.widths);
    return { base: `art/radios/render/${id}/`, width, layout: lay };
  }
  /** The radio could not load (offline, or a file missing): say so where the radio would be, with a way to try again; the pick stays. */
  function radioFailed() {
    const box = $('np-radio-set');
    box.replaceChildren(el('span', { class: 'np-fail', role: 'alert' }, 'The radio did not load.',
      el('button', { type: 'button', class: 'btn', onclick: () => radioResolve() }, 'Try again')));
    box.hidden = false;
    announce('The radio did not load.', true);
  }
  function radioUnmount() {
    if (radioSet.view) radioSet.view.destroy();
    radioSet.view = null;
    radioSet.id = null;
    $('np-radio-set').replaceChildren();
    $('np-radio-set').hidden = true;
    $('np-art').classList.remove('has-radio');
    clearInterval(radioSet.clockTimer);
    radioMode(false);
  }
  /** Radio mode (RADIOS-DESIGN §4.2): with the chrome faded, the set whole and centered on the screen less a 16 px
      gutter (8 in phone portrait), never upscaled past its largest sprite. With the chrome shown, nothing of it lies
      over the set: the set shrinks into the room the chrome leaves, either above a bottom block (stacked, top-aligned
      under the header) or beside a band at the right (side), whichever draws the set larger; stacked on a tie or when
      the band's contents do not fit its height. Under 240 px faded, or in forced colors, the picture returns (rule 7);
      under 240 px with the chrome shown, the set steps out until the chrome fades. */
  /** Now Playing's first screen ends with the options row (WEB-DESIGN §6.4a): the picture gives up the height the
      rest needs, so the row is never cut at the fold, whatever the title's lines or the window. Under 120 px it
      stops shrinking and the dialog scrolls. */
  function artFit() {
    if (!np.open || np.classList.contains('radio-mode')) return;
    const win = np.querySelector('#np-art .np-window');
    if (!win) return;
    win.style.width = '';
    const row = np.querySelector('.np-options').getBoundingClientRect();
    const box = np.getBoundingClientRect();
    const over = Math.ceil(row.bottom + np.scrollTop - (box.top + np.clientTop + np.clientHeight));
    const { width, height } = win.getBoundingClientRect();
    if (over > 0 && height) win.style.width = `${Math.max(120, Math.floor(width * (height - over) / height))}px`;
  }
  function radioRoom() { return [document.documentElement.clientWidth || window.innerWidth, window.innerHeight]; }
  function radioFit() {
    if (!radioSet.view) return;
    const [w, h] = radioSet.data.radios[radioSet.id].viewBox;
    const [vw, vh] = radioRoom();
    const g = vw < 600 && vh > vw ? 8 : 16;
    const lay = radioSet.art && radioSet.art.radios && radioSet.art.radios[radioSet.id];
    const capW = lay && Array.isArray(lay.widths) ? Math.max(...lay.widths) / (window.devicePixelRatio || 1) : Infinity;
    const tallIn = (rw, rh) => Math.max(0, Math.floor(Math.min(rh, rw * (h / w), capW * (h / w))));
    np.classList.add('radio-mode');
    const panel = np.querySelector('.np-panel');
    const topH = np.querySelector('.np-top').offsetHeight;
    np.classList.add('chrome-side');
    const bandW = panel.offsetWidth, bandFits = panel.scrollHeight <= vh;
    np.classList.remove('chrome-side');
    const stackH = panel.offsetHeight;
    const full = tallIn(vw - 2 * g, vh - 2 * g);
    const stacked = tallIn(vw - 2 * g, vh - topH - stackH - g);
    const side = bandFits ? tallIn(vw - bandW - 2 * g, vh - topH - 2 * g) : 0;
    const useSide = side > stacked;
    radioSet.geo = {
      off: { h: full, top: 0, right: 0, bottom: 0, align: 'center', pad: g },
      on: useSide ? { h: side, top: topH, right: bandW, bottom: 0, align: 'center', pad: g, side: true }
        : { h: stacked, top: topH, right: 0, bottom: stackH, align: 'flex-start', pad: 0 },
    };
    const fits = full >= 240 && !prefersMedia('(forced-colors: active)');
    $('np-radio-set').hidden = !fits;
    $('np-art').classList.toggle('has-radio', fits);
    radioMode(fits);
    radioPlace(false);
  }
  /** Puts the set where the chrome's state says (radioSet.geo), moving and scaling it there over 300 ms (FLIP) unless
      Reduce Motion is on; the layout itself is final at once, so hit boxes are never scaled. */
  function radioPlace(animate) {
    if (!radioSet.view || !radioSet.geo || !np.classList.contains('radio-mode')) return;
    const shown = !np.classList.contains('chrome-off');
    const gm = shown ? radioSet.geo.on : radioSet.geo.off;
    const el = radioSet.view.el;
    const before = animate ? el.getBoundingClientRect() : null;
    np.classList.toggle('chrome-side', !!radioSet.geo.on.side);
    np.classList.toggle('set-tucked', gm.h < 240);
    el.style.setProperty('--rh', `${Math.max(gm.h, 1)}px`);
    for (const [k, v] of [['--rtop', gm.top], ['--rright', gm.right], ['--rbottom', gm.bottom], ['--rpad', gm.pad]]) np.style.setProperty(k, `${v}px`);
    np.style.setProperty('--ralign', gm.align);
    const after = el.getBoundingClientRect();
    np.style.setProperty('--pool-y', `${Math.round(after.bottom)}px`);
    np.style.setProperty('--pool-x', `${Math.round((after.left + after.right) / 2)}px`);
    if (!before || !before.width || !after.width || !el.animate || prefersMedia('(prefers-reduced-motion: reduce)')) return;
    const k = before.width / after.width;
    el.animate([{ transformOrigin: '0 0', transform: `translate(${before.left - after.left}px, ${before.top - after.top}px) scale(${k})` },
      { transformOrigin: '0 0', transform: 'none' }], { duration: 300, easing: 'ease' });
  }
  /** The chrome fades after numbers.chromeIdleS (4 s) without input and never while it is needed (§4.2 rules 2, 3);
      the screen stays awake only while radio mode shows and audio plays (rule 5). */
  const a11yDoor = new URLSearchParams(location.search).get('a11y') === '1';
  function radioHeld(forGood) {
    const st = forGood === true ? {} : radioNow();
    const f = document.activeElement;
    let menu = false;
    try { menu = !!np.querySelector(':popover-open'); } catch { /* no Popover API: no menus to hold */ }
    return RadioMode.holds({ door: a11yDoor, guest: Player.following, phase: st.phase, online: st.online,
      focusInChrome: !!(f && f.closest && f.closest('#now-playing .np-chrome') && true),
      menuOpen: menu, sheetOpen: [...document.querySelectorAll('dialog[open]')].some(d => d !== np) }, forGood === true);
  }
  function radioChrome() {
    if (!radioSet.chrome && typeof RadioMode !== 'undefined') {
      radioSet.chrome = RadioMode.chrome({ idleMs: (radioSet.data.numbers.chromeIdleS ?? 4) * 1000, held: radioHeld,
        show: () => { np.classList.remove('chrome-off'); radioPlace(true); },
        hide: () => { np.classList.add('chrome-off'); radioPlace(true); } });
      RadioMode.bind(np, radioSet.chrome);
    }
    return radioSet.chrome;
  }
  function radioMode(on) {
    np.classList.toggle('radio-mode', on);
    if (on === !!radioSet.mode) return;
    radioSet.mode = on;
    const c = radioChrome();
    if (on && np.open) { if (c) c.start(); radioFullscreen(true); }
    if (!on) { if (c) c.stop(); np.classList.remove('chrome-off', 'chrome-side', 'set-tucked'); radioFullscreen(false); }
    radioWake();
  }
  function radioWake() {
    if (typeof RadioMode === 'undefined') return;
    radioSet.lock = radioSet.lock || RadioMode.wakeLock(navigator);
    radioSet.lock.sync(!!radioSet.mode && np.open && !document.hidden && !Player.audio.paused);
  }
  /** The Fullscreen API on the dialog where the browser has it; iPhone Safari has none, and the dialog already fills
      the viewport there. Called inside the tap that asks for radio mode, so the browser allows it. */
  function radioFullscreen(on) {
    const cur = document.fullscreenElement || document.webkitFullscreenElement;
    const f = on ? (!cur && np.open && (np.requestFullscreen || np.webkitRequestFullscreen))
      : (cur === np && (document.exitFullscreen || document.webkitExitFullscreen));
    if (!f) return;
    try { const p = f.call(on ? np : document); if (p && p.catch) p.catch(() => {}); } catch { /* refused without a tap */ }
  }
  window.addEventListener('resize', radioFit);
  window.addEventListener('resize', artFit);
  if (window.ResizeObserver) {
    const fitter = new ResizeObserver(() => requestAnimationFrame(artFit));
    for (const id of ['np-art', 'np-title', 'np-status', 'np-meta', 'np-cc']) fitter.observe($(id));
  }
  new MutationObserver(() => { if (radioSet.view) { radioMount(radioSet.id); radioPaint('state'); } })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  for (const q of ['(prefers-color-scheme: dark)', '(prefers-contrast: more)', '(prefers-reduced-motion: reduce)']) {
    if (typeof matchMedia === 'function') matchMedia(q).addEventListener('change', () => { if (radioSet.view) { radioMount(radioSet.id); radioPaint('state'); } });
  }
  function radioNow() {
    const a = Player.audio;
    const cur = Player.current;
    const t = a.currentTime || 0;
    let ahead = null;
    for (let i = 0; i < a.buffered.length; i++) if (a.buffered.start(i) <= t + 0.5 && a.buffered.end(i) >= t) ahead = Math.max(0, a.buffered.end(i) - t);
    const phase = !cur ? 'idle' : Player.error ? 'error' : a.paused ? 'paused'
      : (a.readyState < 3 || a.seeking) ? (a.played.length && t > 0.5 ? 'buffering' : 'loading') : 'playing';
    const entries = radioSet.entries || [];
    const isLive = Boolean(live && live.id && cur && live.id === cur.id);
    const station = isLive ? entries.findIndex(e => (live.day ? e.day === live.day : e.station && e.station.genre === live.station)) : -1;
    const sl = Player.sleep;
    const left = Player.sleepRemaining();
    const now = new Date(clockNow());
    let remote = false;
    try { remote = !!(a.remote && a.remote.state === 'connected'); } catch { /* no Remote Playback API */ }
    const fade = left !== null && left < Player.FADE_S ? left / Player.FADE_S : 1;
    return {
      phase, online: !API.isOffline(), position: t, duration: isFinite(a.duration) && a.duration > 0 ? a.duration : (cur && cur.length) || null,
      ahead, band: radioSet.band, live: isLive, stations: entries.length ? entries.map(e => e.name) : null, station: station >= 0 ? station : null,
      volume: Player.canSetVolume ? Player.volume : null,
      caps: { volumeSettable: Player.canSetVolume, levelAvailable: Player.canLevel, remote, guest: Player.following },
      level: Player.canLevel ? Player.leveling : null,
      sleep: !sl ? { choice: 'off', remaining: null, fade: 1 } : { choice: sl.kind === 'end' ? 'end' : sl.minutes, remaining: left, fade },
      clock: { h: now.getHours(), m: now.getMinutes() }, year: radioSet.year,
    };
  }
  /** On change only; the needle at most once a second, nothing while Now Playing is closed or the page hidden (§7.4). */
  function radioPaint(kind) {
    radioWake();
    if (radioSet.chrome) radioSet.chrome.check();
    if (!radioSet.view || !np.open || document.hidden) return;
    if (kind === 'time') { const n = Date.now(); if (n - radioSet.lastTick < 1000 / radioSet.data.numbers.needleHz) return; radioSet.lastTick = n; }
    const st = radioNow();
    radioSet.view.update(RadioCore.radioSpec(radioSet.data, radioSet.id, st), st);
    clearInterval(radioSet.clockTimer);
    if (radioSet.id === 'clock') radioSet.clockTimer = setInterval(() => radioPaint('clock'), 15000);
  }
  document.addEventListener('visibilitychange', () => { radioWake(); if (!document.hidden) radioPaint('state'); else clearInterval(radioSet.clockTimer); });
  np.addEventListener('close', () => {
    clearInterval(radioSet.clockTimer);
    // The close event is queued: a reopen that ran before it keeps its chrome timer.
    if (np.open) return;
    if (radioSet.chrome) radioSet.chrome.stop();
    np.classList.remove('chrome-off');
    radioFullscreen(false);
    radioWake();
  });
  async function joinRadioStation(i) {
    const e = (radioSet.entries || [])[i];
    if (!e) return;
    try {
      if (e.day) tuneIn(e.day, await eveningDetails(e.day)); else await tuneInStation(e.station);
    } catch (err) { console.error(err); announce('This did not load.', true); }
  }
  function actOnRadio({ verb, value }) {
    if (verb === 'toggle') togglePressed();
    else if (verb === 'volume') Player.setVolume(value);
    else if (verb === 'seek') Player.seek(value);
    else if (verb === 'station') joinRadioStation(value);
    else if (verb === 'preset') { if (value === 0) { radioSet.band = 'episode'; radioPaint('state'); } else joinRadioStation(value - 1); }
    else if (verb === 'band') { radioSet.band = value; radioPaint('state'); announce(value === 'stations' ? 'Stations' : 'Episode'); }
    else if (verb === 'level') { Player.setLeveling(value); announce(value ? 'Level volume on' : 'Level volume off'); }
    else if (verb === 'sleep') { Player.setSleep(value); announce(value === 'off' ? 'Sleep timer off' : value === 'end' ? 'Sleep timer: End of this episode' : `Sleep timer: ${value} minutes`); }
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'toggle') togglePressed();
    else if (act === 'back') Player.back();
    else if (act === 'fwd') Player.forward();
    else if (act === 'sleep') { if (!np.open) np.showModal(); $('sleep-menu').showPopover(); }
  });
  $('mini-open').addEventListener('click', () => {
    np.showModal();
    radioFit();
    artFit();
    if (radioSet.mode) { radioFullscreen(true); const c = radioChrome(); if (c) c.start(); }
    radioPaint('state');
  });
  $('np-close').addEventListener('click', () => np.close());
  seekEl.addEventListener('input', () => { seeking = true; $('np-pos').textContent = fmtClock(Number(seekEl.value)); });
  seekEl.addEventListener('change', () => { seeking = false; Player.seek(Number(seekEl.value)); });
  $('np-speed').addEventListener('change', (e) => { Player.setRate(e.target.value); announce(`Speed ${e.target.value}×`); });
  $('np-queue').addEventListener('click', () => {
    const cur = Player.current;
    if (!cur) return;
    const on = !Store.inQueue(cur.id);
    if (on) Store.enqueue(cur); else Store.dequeue(cur.id);
    paintQueueVerb(cur);
    announce(on ? 'Added to queue' : 'Removed from queue');
  });
  $('np-share').addEventListener('click', () => {
    const cur = Player.current;
    if (cur) share(`${epTitle(cur)} (${API.mediumDate(cur.date) || 'undated'})`, API.shareLink('episode', cur.id));
  });
  $('np-story').addEventListener('click', () => {
    const story = Player.nextStory();
    if (story) Player.load(story);
  });
  $('level-menu').addEventListener('click', (e) => {
    const b = e.target.closest('[data-level]');
    if (!b || b.disabled) return;
    const on = b.dataset.level === 'on';
    Player.setLeveling(on);
    $('level-menu').hidePopover();
    announce(on ? 'Level volume on' : 'Level volume off');
  });
  // Another speaker (WEB-DESIGN §5.10): the browser's own AirPlay or Cast picker, shown while a target is there.
  {
    const audio = $('audio');
    RemoteOutput.watch(audio, window, (kind) => {
      const b = $('np-remote');
      b.hidden = !kind || onTV();
      if (b.hidden) return;
      b.setAttribute('aria-label', RemoteOutput.LABELS[kind]);
      b.querySelectorAll('svg[data-kind]').forEach((s) => { s.hidden = s.dataset.kind !== kind; });
    });
    $('np-remote').addEventListener('click', () => RemoteOutput.prompt(audio, window));
  }
  $('sleep-menu').addEventListener('click', (e) => {
    const b = e.target.closest('[data-sleep]');
    if (!b) return;
    Player.setSleep(b.dataset.sleep);
    $('sleep-menu').hidePopover();
    announce(b.dataset.sleep === 'off' ? 'Sleep timer off' : `Sleep timer: ${b.textContent}`);
  });

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !Player.current) return;
    const t = e.target;
    if (t.closest('input, select, textarea, [contenteditable="true"]')) return;
    if (!t.closest('#player, #now-playing')) return;
    if (e.key === 'k' || (e.key === ' ' && !t.closest('button, a, summary, label, [role="radio"], [role="slider"], [role="button"], [tabindex]:not([tabindex="-1"])'))) { e.preventDefault(); togglePressed(); }
    else if (e.key === 'j') Player.back();
    else if (e.key === 'l') Player.forward();
  });

  Store.onChange(() => { if (np.open) paintPlayer('tick'); });

  /* Sync (M5, WEB-DESIGN §4.11): rows from the Worker arrive as ids, and become the same cards
     the Detail page queues. A Library on screen redraws when they land. */
  Sync.start({ card: (d, seriesName) => ({ id: d.id, title: epTitle(d), series: d.series, seriesName, date: d.date,
                                          url: d.recordings[0].url, length: d.recordings[0].length || d.length,
                                          li: d.li, ltp: d.ltp }) });
  Sync.onChange((kind) => {
    if (kind !== 'changed' && kind !== 'signed-out') return;
    const r = parseRoute();
    if (r.view === 'library') renderLibrary(r);
  });
  /* A tab left hidden for an hour or more reads the catalog again when it returns (WL-19). */
  let hiddenAt = 0;
  const STALE_AFTER = 3600 * 1000;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (!hiddenAt || Date.now() - hiddenAt < STALE_AFTER) return;
    hiddenAt = 0;
    API.dropCatalog();
    if (CATALOG_VIEWS.includes(parseRoute().view)) update();
  });
  // Contract §3.5: ids the catalog moved are rewritten once, and their cards drawn again.
  API.forwarding().then((f) => {
    if (Store.forward(f)) Sync.hydrate().catch(e => console.error('forwarded cards', e));
  }).catch(() => {});

  /* ================================================================
     BOOT
  ================================================================ */

  const params = new URLSearchParams(location.search);
  if (params.get('mute') === '1') Player.setMuted(true);
  Player.setRate(Store.rate());
  const doorSeconds = Number(params.get('door_seconds'));
  if (doorSeconds > 0) setTimeout(() => navigate('?view=home'), doorSeconds * 1000);
  /* The high-fidelity voices (Decision 086): the Kokoro engine loads only when its model is already
     downloaded (or when the person downloads it in Library > Voices); ?kokoro=0 switches it off in this
     browser for testing, ?kokoro=1 back on; ?kokoro_manifest= points it at another model manifest. */
  Voices.shared({ manifestURL: params.get('kokoro_manifest') || undefined, muted: params.get('mute') === '1' })
    .start().catch(e => console.error('kokoro voices', e));
  /* Better voices at first launch (WEB-DESIGN §4.11b, PLAYS-DESIGN §2.8 rule 13): once at page start, once more at the
     first read, cast or record; never on a TV, never after a download began. */
  VoicesStep.shared({ voices: Voices.shared(), tv: document.documentElement.classList.contains('tv') });
  VoiceSettings.configure({
    muted: params.get('mute') === '1',
    go: () => navigate('?view=library&section=voices'),
    // A Hear in Voices reads a line of today's scene (the play's own words, with published phonemes).
    sample: async () => {
      const sc = await loadScene();
      const script = sc && sc.whole;
      const line = script && Array.isArray(script.lines) ? script.lines.find(l => l.kind === 'speech' && PlaysCore.spokenText(l).trim()) : null;
      return line ? { text: PlaysCore.spokenText(line), script } : null;
    },
  });
  /* Offline (WEB-DESIGN §7.3): a status line while the browser reports no network; what was
     opened before still opens from the service worker's copies. */
  const paintOnline = () => { $('offline-note').hidden = !API.offlineLine(); };
  window.addEventListener('offline', paintOnline);
  window.addEventListener('online', () => { paintOnline(); if (document.querySelector('.state-problem')) update(); });
  paintOnline();
  together.restore();

  /* The service worker runs on the real site. On a local server it runs only with ?sw=1 and is
     removed otherwise, so a cache-first shell never hides an edit during development. */
  if ('serviceWorker' in navigator && window.isSecureContext && /^https?:$/.test(location.protocol)) {
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    if (!local || params.get('sw') === '1') {
      const hadShell = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadShell) $('update-note').hidden = false; });
      $('update-reload').addEventListener('click', () => location.reload());
      navigator.serviceWorker.register('sw.js').then(reg => {
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
      }).catch(err => console.error('service worker', err));
    } else {
      navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
    }
  }
  route();
  VoicesStep.shared().launch();
  // Relay across time (PLAYS-DESIGN §12.11): a device with takes waiting to pass through keeps trying while the app is open.
  if (RelayWatch.flagged()) {
    PlaysUI.openStore().then((store) => RelayWatch.shared({ api: API, store, me: () => (API.account.state() || {}).user_id || null }).start()).catch((err) => console.error('relay', err));
  }
})();
