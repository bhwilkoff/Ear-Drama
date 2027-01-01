/* Ear Drama — smart-TV layer (Samsung Tizen · LG webOS · VIDAA · aggregators).
 *
 * Ported from Archive Watch (the smarttv-web-app skill); the section numbers
 * cite docs/templates/TV-DESIGN-template.md. Strategy: DECISIONS 028 (two
 * builds, never six apps) and 056 (a 1.0 stub that grows from shared code).
 *
 * This is an ADDITIVE layer over the existing vanilla web app — same app.js,
 * same styles.css, no build step, no framework. It is NOT a
 * fork of the web app (§7.1), and it is deliberately dependency-free: every
 * mature spatial-navigation library (Norigin and friends) is React-based, which
 * this codebase is not.
 *
 * It works by observing the DOM the viewer already produces — cards are real
 * <a> elements, so they are focusable without touching a line of view code.
 * The per-platform differences are ONLY key codes, lifecycle events and
 * packaging (§7.3); no logic below branches on platform beyond that table.
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   * Platform detection + the per-platform shim table (§7.3)
   * ------------------------------------------------------------------ */

  const UA = navigator.userAgent || '';
  const PLATFORM =
    /Tizen/i.test(UA) ? 'tizen' :
    /Web0S|webOS/i.test(UA) ? 'webos' :
    /VIDAA/i.test(UA) ? 'vidaa' :
    // ?tv=1 lets the TV surface be developed and screenshotted in a desktop
    // browser. Without it a TV build could only ever be tested on a TV.
    (new URLSearchParams(location.search).get('tv') === '1' ? 'debug' : null);

  if (!PLATFORM) return;   // ordinary phone/desktop web — do nothing at all.

  // Back is the one key every platform spells differently, and getting it wrong
  // is a certification failure on all of them (§1.7).
  const BACK_KEYS = new Set([
    461,    // webOS
    10009,  // Tizen
    27,     // Escape — desktop debug + some aggregator remotes
    8,      // Backspace — VIDAA and several white-label remotes
  ]);

  const KEY = {
    LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40,
    ENTER: 13,
    PLAY: 415, PAUSE: 19, PLAY_PAUSE: 10252, STOP: 413,
    FF: 417, REWIND: 412,
  };

  const SEEK_STEP = 10;   // seconds per FF/REW press — the TV convention.

  /* ------------------------------------------------------------------ *
   * Focus engine (§3, §7.2)
   * ------------------------------------------------------------------ */

  // tabindex="-1" is honoured on EVERY row, not just [tabindex]: it is the
  // author's declaration "not keyboard-reachable" (e.g. off-screen carousel
  // slides). Carried only on the last row, an <a href tabindex=-1> stayed in the
  // spatial pool and the D-pad could land on a slide that was not in view.
  const FOCUSABLE = [
    'a[href]:not([tabindex="-1"])',
    'button:not([disabled]):not([tabindex="-1"])',
    'input:not([disabled]):not([tabindex="-1"])',
    'select:not([disabled]):not([tabindex="-1"])',
    'summary',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',');

  /** Visible, laid-out, and inside a view that is not `hidden`. A hidden view's
   *  cards stay in the DOM, so without this the D-pad would walk into the
   *  previous screen. */
  function isReachable(el) {
    if (el.closest('[hidden]')) return false;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    const style = getComputedStyle(el);
    return style.visibility !== 'hidden' && style.display !== 'none';
  }

  /** An open modal <dialog> (Now Playing, the exit question) makes the page
   *  behind it inert: focus() on an inert element silently fails, so a pool
   *  that reached behind the dialog stranded the D-pad. */
  function candidates() {
    const modal = document.querySelector('dialog[open]');
    return Array.prototype.filter.call(
      (modal || document).querySelectorAll(FOCUSABLE), isReachable);
  }

  function centreOf(r) {
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  /**
   * Pick the best element in `dir` from `fromRect`.
   *
   * Scoring = distance along the axis of travel + a weighted penalty for
   * misalignment across it. The weight is what makes a grid feel like a grid:
   * pressing Down from a card should land on the card *below* it, not on a
   * nearer one three columns over (§3.5 — directional intent is preserved).
   */
  function bestInDirection(fromRect, dir, pool) {
    const from = centreOf(fromRect);
    const MISALIGN_WEIGHT = 3;
    let best = null;
    let bestScore = Infinity;

    for (const el of pool) {
      const r = el.getBoundingClientRect();
      const to = centreOf(r);

      // Must lie genuinely in the direction of travel. Compare EDGES, not
      // centres: a tall neighbour whose centre is behind us can still be the
      // correct target.
      let along, across;
      if (dir === 'right') {
        if (r.left < fromRect.right - 1) continue;
        along = r.left - fromRect.right; across = Math.abs(to.y - from.y);
      } else if (dir === 'left') {
        if (r.right > fromRect.left + 1) continue;
        along = fromRect.left - r.right; across = Math.abs(to.y - from.y);
      } else if (dir === 'down') {
        if (r.top < fromRect.bottom - 1) continue;
        along = r.top - fromRect.bottom; across = Math.abs(to.x - from.x);
      } else {
        if (r.bottom > fromRect.top + 1) continue;
        along = fromRect.top - r.bottom; across = Math.abs(to.x - from.x);
      }

      const score = Math.max(along, 0) + across * MISALIGN_WEIGHT;
      if (score < bestScore) { bestScore = score; best = el; }
    }
    return best;
  }

  /** §3.3 — a focused element must never sit under the overscan margin or
   *  off-screen; the D-pad has no other way to reveal it. */
  function reveal(el) {
    el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }

  function focusEl(el) {
    if (!el) return false;
    el.focus({ preventScroll: true });
    reveal(el);
    return true;
  }

  function sidebarOf(el) {
    return typeof el.closest === 'function' && el.closest('.sidebar') != null;
  }

  function move(dir) {
    const pool = candidates();
    if (!pool.length) return false;

    const active = document.activeElement;
    if (!active || active === document.body || !isReachable(active)) {
      return focusEl(pool[0]);
    }
    // Up and Down stay in their column: the sidebar is a column, the content
    // another. Down from a series page's Follow button landed on the sidebar's
    // Search, which was nearer than the first episode row only because that
    // row's center sits far to the right. Left and Right cross between them.
    const vertical = dir === 'up' || dir === 'down';
    const region = sidebarOf(active);
    const lane = vertical ? pool.filter(function (el) { return sidebarOf(el) === region; }) : pool;
    const next = bestInDirection(active.getBoundingClientRect(), dir, lane);
    // §3.4 — no dead ends. If nothing lies that way we simply stay put, which
    // is a deliberate stop, not a strand: Back always still works.
    return next ? focusEl(next) : false;
  }

  /**
   * Chrome that is NOT a destination. Landing initial focus here is technically
   * "something is focused" while being useless to a listener — the skip link,
   * the sidebar and the footer are not what anyone came for. The sidebar stays
   * reachable (Left from the first card); it is only never the landing spot.
   */
  const CHROME_SEL = '.skip-link, .sidebar, .tabbar, .site-footer';

  function isChrome(el) {
    return typeof el.closest === 'function' && el.closest(CHROME_SEL) != null;
  }

  /**
   * §3.1 — something is ALWAYS focused. Called on every view change, and
   * retried because views render asynchronously after the route changes.
   *
   * Prefers real CONTENT over page chrome: focus landing on the logo was the
   * first thing a real browser showed (the shim has no notion of "useful"),
   * and it reads as broken because the first Right/Down goes somewhere
   * unrelated to what the viewer is looking at.
   */
  /** The active element is a real D-pad stop. A view heading the app focuses
   *  after a route change (tabindex="-1", for screen readers) is not: from it
   *  the first press would have to guess, so focus moves on to content. */
  function holdsFocus(el) {
    if (!el || el === document.body || !isReachable(el)) return false;
    return typeof el.matches === 'function' ? el.matches(FOCUSABLE) : true;
  }

  // Content renders after its catalog fetch; wait up to this long for it before
  // settling for the sidebar, so the first screen opens on its first row.
  const CLAIM_TRIES = 50;

  /** H10 (c): Home's landing is the Resume card's Play, else the hero's Listen live, before any other card.
   *  The hero is drawn from the kept evening (js/home-snapshot.js), so it is normally there at once. Focus is
   *  never held back for it (the 2 s budget): the first content takes focus now, and for LANDING_TRIES
   *  further beats focus moves to the landing target if it arrives and the person has not pressed a key. */
  const HOME_LANDING_SEL = '.home-resume .home-resume-play, .btn-live-home';
  const LANDING_TRIES = 8;

  function landingOn(pool) {
    if (!atRoot()) return null;
    return pool.find(function (el) { return typeof el.matches === 'function' && el.matches(HOME_LANDING_SEL); }) || null;
  }

  let claimTimer = null;
  let upgradeTimer = null;
  /** Until the first key, an automatic first focus on Home may still move up to the landing target. */
  function upgradeToLanding(from, tries) {
    clearTimeout(upgradeTimer);
    if (!from || document.activeElement !== from || tries >= LANDING_TRIES) return;
    const landing = landingOn(candidates());
    if (landing) { if (landing !== from) focusEl(landing); return; }
    upgradeTimer = setTimeout(function () { upgradeToLanding(from, tries + 1); }, 100);
  }
  function claimFocus() {
    clearTimeout(claimTimer);
    let tries = 0;
    (function attempt() {
      if (holdsFocus(document.activeElement)) return;
      const pool = candidates();
      const landing = landingOn(pool);
      if (landing) { focusEl(landing); return; }
      // A show or an episode opens on its Play, not on the genre link above its name (TVOS-PLAYBOOK).
      const content = pool.find(function (el) { return typeof el.matches === 'function' && el.matches('.btn-play') && !isChrome(el); })
        || pool.find(function (el) { return !isChrome(el); });
      if (content) { focusEl(content); if (atRoot()) upgradeToLanding(content, 0); return; }
      if (++tries < CLAIM_TRIES) { claimTimer = setTimeout(attempt, 100); return; }
      if (pool.length) focusEl(pool[0]);
    })();
  }

  /* ------------------------------------------------------------------ *
   * Playback keys (§5.2)
   * ------------------------------------------------------------------ */

  function activeVideo() {
    const v = document.querySelector('video');
    return v && isReachable(v) ? v : null;
  }

  /** Ear Drama plays audio through js/player.js (one <audio>, never drawn), so
   *  the remote's media keys drive that module. Arrows and OK stay navigation:
   *  the player bar's own buttons are reachable with the D-pad. */
  function appPlayer() {
    return (typeof Player !== 'undefined' && Player && Player.current) ? Player : null;
  }

  function togglePlay(v) { if (v.paused) v.play(); else v.pause(); }
  function seekBy(v, delta) {
    const end = isFinite(v.duration) ? v.duration : Infinity;
    v.currentTime = Math.min(Math.max(v.currentTime + delta, 0), end);
  }

  /* ------------------------------------------------------------------ *
   * Key handling
   * ------------------------------------------------------------------ */

  let lastBack = { at: 0, via: '' };

  function goBack(via) {
    // Tizen firmware can deliver ONE Return press as both a keydown and a
    // tizenhwkey event; handled twice, it skipped a layer or answered the exit
    // question it had just asked. Only the OTHER channel's echo is dropped, so
    // two quick presses on the remote still go back twice.
    const now = Date.now();
    if (via && lastBack.via && via !== lastBack.via && now - lastBack.at < 300) return;
    lastBack = { at: now, via: via || '' };

    // §1.7 — Back is layered, and the layers matter.
    //
    // An OPEN OVERLAY IS THE TOP LAYER. Backing out of the player used to run
    // history.back(), which changed the hash to home while leaving the <dialog>
    // open and the video PLAYING — a film over the home page with no way out,
    // and an automatic fail on LG's and Samsung's Back-behaviour tests.
    // Verified in Chrome; close the overlay and stop playback first.
    // A popover menu (the sleep timer) sits above the dialog that opened it.
    // :popover-open is an invalid selector before Chromium 114, hence the try.
    let openPopover = null;
    try { openPopover = document.querySelector(':popover-open'); } catch (e) { /* no Popover API */ }
    if (openPopover && typeof openPopover.hidePopover === 'function') {
      openPopover.hidePopover();
      claimFocus();
      return;
    }

    // Closing Now Playing leaves the audio playing in the player bar, as it
    // does on every other platform; only a video overlay stops its playback.
    const openDialog = document.querySelector('dialog[open]');
    if (openDialog) {
      const vid = openDialog.querySelector('video');
      if (vid) { try { vid.pause(); } catch (e) { /* ignore */ } }
      if (typeof openDialog.close === 'function') openDialog.close();
      else openDialog.removeAttribute('open');
      claimFocus();
      return;
    }

    // Otherwise navigate back, and exit from the root. Never swallowed.
    // Samsung's Terminating Applications policy requires the app to ask first.
    if (atRoot()) {
      if (PLATFORM === 'tizen') askToExit(); else exitApp();
    } else if (history.length > 1) {
      history.back();
    } else {
      // Launched straight onto an inner screen: there is no history to go back
      // through, so Back goes to Home rather than leaving the app.
      const home = document.querySelector('a[data-nav="home"]');
      if (home) home.click();
    }
  }

  /** Every query key js/app.js parseRoute() reads before it looks at ?view=; a page opened by one of them is
   *  never the root (tools/test_tv_focus.mjs fails when the router grows a key this list lacks). */
  const ROUTE_KEYS = ['item', 'series', 'person', 'drama', 'read-room', 'class', 'read', 'production', 'play', 'cast', 'script'];

  /** The root is Home, the screen the app opens on (js/app.js parseRoute:
   *  no item, no series, and no view other than home; listen is its old name). */
  function atRoot() {
    const p = new URLSearchParams(location.search || '');
    const view = p.get('view');
    if (ROUTE_KEYS.some(function (k) { return p.has(k); })) return false;
    return !view || view === 'home' || view === 'listen';
  }

  function askToExit() {
    let dlg = document.getElementById('tv-exit');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'tv-exit';
      dlg.className = 'tv-exit';
      const q = document.createElement('p');
      q.textContent = 'Exit ' + document.title + '?';
      const exit = document.createElement('button');
      exit.type = 'button';
      exit.textContent = 'Exit';
      exit.addEventListener('click', exitApp);
      const stay = document.createElement('button');
      stay.type = 'button';
      stay.textContent = 'Stay';
      stay.addEventListener('click', function () { dlg.close(); claimFocus(); });
      dlg.append(q, exit, stay);
      document.body.appendChild(dlg);
    }
    dlg.showModal();
    dlg.querySelector('button:last-of-type').focus();
  }

  function exitApp() {
    if (PLATFORM === 'tizen' && window.tizen && tizen.application) {
      try { tizen.application.getCurrentApplication().exit(); return; } catch (e) { /* fall through */ }
    }
    if (PLATFORM === 'webos' && window.webOS && webOS.platformBack) {
      try { webOS.platformBack(); return; } catch (e) { /* fall through */ }
    }
    window.close();
  }

  function onKeyDown(ev) {
    const code = ev.keyCode;
    clearTimeout(upgradeTimer);

    if (BACK_KEYS.has(code)) { ev.preventDefault(); goBack('key'); return; }

    // A focused <select> OWNS Up/Down: spatial navigation on every arrow walked
    // off the control, so its value could never change — filters that were
    // reachable, looked right, and were dead on every TV. Left/Right still
    // navigate, so nobody is trapped in the control.
    const focused = document.activeElement;
    if (focused && focused.tagName === 'SELECT' && !focused.disabled
        && (code === KEY.UP || code === KEY.DOWN)) {
      return;                       // let the browser change the value
    }

    // A slider owns the arrows along its axis: a range input seeks, a radio knob steps once, and the
    // handler that ran first used to cancel the key and move focus instead.
    if (focused && (code === KEY.LEFT || code === KEY.RIGHT)
        && ((focused.tagName === 'INPUT' && focused.type === 'range') || focused.getAttribute('role') === 'slider')) {
      return;
    }

    const player = activeVideo() ? null : appPlayer();
    if (player) {
      switch (code) {
        case KEY.PLAY_PAUSE: ev.preventDefault(); player.toggle(); return;
        case KEY.PLAY: ev.preventDefault(); player.play(); return;
        case KEY.PAUSE: case KEY.STOP: ev.preventDefault(); player.pause(); return;
        case KEY.REWIND: ev.preventDefault(); player.back(); return;
        case KEY.FF: ev.preventDefault(); player.forward(); return;
        default: break;
      }
    }

    const video = activeVideo();
    if (video) {
      switch (code) {
        case KEY.PLAY_PAUSE: case KEY.ENTER:
          ev.preventDefault(); togglePlay(video); return;
        case KEY.PLAY: ev.preventDefault(); video.play(); return;
        case KEY.PAUSE: ev.preventDefault(); video.pause(); return;
        case KEY.STOP: ev.preventDefault(); video.pause(); goBack(); return;
        case KEY.REWIND: case KEY.LEFT:
          ev.preventDefault(); seekBy(video, -SEEK_STEP); return;
        case KEY.FF: case KEY.RIGHT:
          ev.preventDefault(); seekBy(video, SEEK_STEP); return;
        default: break;
      }
    }

    switch (code) {
      case KEY.LEFT:  ev.preventDefault(); move('left');  break;
      case KEY.UP:    ev.preventDefault(); move('up');    break;
      case KEY.RIGHT: ev.preventDefault(); move('right'); break;
      case KEY.DOWN:  ev.preventDefault(); move('down');  break;
      case KEY.ENTER: {
        // Activate EXPLICITLY rather than relying on native behaviour.
        // Chrome does activate a focused <a> on a real Enter (verified), but TV
        // browsers are inconsistent about it, and "it works in Chrome" is not
        // the bar — the app has to work on the panel. preventDefault() first so
        // a browser that WOULD have activated natively cannot double-fire.
        const a = document.activeElement;
        if (a && a !== document.body && typeof a.click === 'function') {
          ev.preventDefault();
          a.click();
        }
        break;
      }
      default: break;
    }
  }

  /* ------------------------------------------------------------------ *
   * Lifecycle (§7.3) — pause on suspend, resume focus on return
   * ------------------------------------------------------------------ */

  // Samsung CO-MT-01: media the app paused on going to the background resumes
  // when it returns. Media the person paused stays paused.
  let pausedByHide = null;

  function onHidden() {
    const v = document.querySelector('video') || document.querySelector('audio');
    if (v && !v.paused) { v.pause(); pausedByHide = v; }
  }

  function onShown() {
    const v = pausedByHide;
    pausedByHide = null;
    if (v && v.isConnected) v.play().catch(function () { /* autoplay refused; leave paused */ });
    claimFocus();
  }

  function installLifecycle() {
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) onHidden(); else onShown();
    });

    if (PLATFORM === 'webos') {
      // webOS relaunch delivers a fresh launch params payload rather than a
      // new document — treat it as a re-entry and re-claim focus.
      document.addEventListener('webOSRelaunch', claimFocus);
      document.addEventListener('webOSLaunch', claimFocus);
    }
    if (PLATFORM === 'tizen') {
      // The hardware Back/Exit key arrives as its own event on Tizen in
      // addition to keydown, depending on firmware.
      document.addEventListener('tizenhwkey', function (e) {
        if (e.keyName === 'back') { e.preventDefault(); goBack('hwkey'); }
      });
    }
  }

  /** Tizen only delivers the media/colour keys after they are registered. */
  function registerTizenKeys() {
    if (PLATFORM !== 'tizen' || !window.tizen || !tizen.tvinputdevice) return;
    ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop',
     'MediaRewind', 'MediaFastForward'].forEach(function (name) {
      try { tizen.tvinputdevice.registerKey(name); } catch (e) { /* not all models expose all keys */ }
    });
  }

  /* ------------------------------------------------------------------ *
   * Magic Remote coexistence (§7.4) — pointer and D-pad share one focus state
   * ------------------------------------------------------------------ */

  function installPointerBridge() {
    // LG's pointer mode is not optional to support. Hovering moves focus so
    // that when the user puts the pointer down, the D-pad continues from where
    // they were looking — two input models, ONE focus state.
    document.addEventListener('mouseover', function (ev) {
      const el = ev.target && ev.target.closest ? ev.target.closest(FOCUSABLE) : null;
      if (el && isReachable(el) && el !== document.activeElement) {
        el.focus({ preventScroll: true });
      }
    });
  }

  /* ------------------------------------------------------------------ *
   * Boot
   * ------------------------------------------------------------------ */

  function boot() {
    // Activates the TV breakpoint in tv.css. Additive: the mobile-first
    // stylesheet is untouched (§7.5).
    document.documentElement.classList.add('tv', 'tv-' + PLATFORM);
    // §4.4 dark-first: the web app's own dark palette, whatever the TV's
    // browser reports for prefers-color-scheme.
    if (typeof document.documentElement.setAttribute === 'function') {
      document.documentElement.setAttribute('data-theme', 'dark');
    }

    registerTizenKeys();
    installLifecycle();
    installPointerBridge();
    window.addEventListener('keydown', onKeyDown, true);

    // Re-claim focus whenever the app swaps views. Its router pushes query
    // URLs (no event) and then focuses the new view's heading; the observer
    // below sees that render, and popstate covers Back (§7.1: no view code
    // changes).
    window.addEventListener('popstate', claimFocus);

    // The first render is asynchronous (catalog index fetch), so watch for the
    // DOM filling in rather than guessing a delay.
    const mo = new MutationObserver(function () {
      if (!holdsFocus(document.activeElement)) claimFocus();
    });
    mo.observe(document.body, { childList: true, subtree: true });

    claimFocus();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
