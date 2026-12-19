/**
 * What a route() call does to scroll and focus (WEB-DESIGN §3.3), as plain functions: no DOM, no history,
 * so js/route.test.js runs this file as shipped.
 *
 * Focus and scroll move only on a real navigation to another view or URL. A redraw of the same view keeps
 * both; Back puts the place back.
 */
const RouteCore = (() => {
  'use strict';

  /** mode: 'nav' (a link or a replaced page), 'update' (same view, new state), 'pop' (Back or Forward). */
  function plan({ mode = 'nav', first = false } = {}) {
    if (first) return { scroll: 'keep', focus: 'none' };
    if (mode === 'update') return { scroll: 'hold', focus: 'same' };
    if (mode === 'pop') return { scroll: 'restore', focus: 'heading' };
    return { scroll: 'top', focus: 'heading' };
  }

  /** history.state with the place this entry was left at. */
  function stamp(state, y, shown) {
    return { ...(state || {}), y: Math.max(0, Math.round(y) || 0), shown: Math.max(0, Math.round(shown) || 0) };
  }

  /** The place a Back lands on, or null for an entry that never recorded one. */
  function restoreOf(state) {
    if (!state || typeof state.y !== 'number') return null;
    return { y: state.y, shown: typeof state.shown === 'number' ? state.shown : 0 };
  }

  /** A timer-driven repaint is skipped when nothing it would draw changed, or while a menu is open under the finger. */
  function shouldPaint(prevSig, sig, menuOpen) {
    return !menuOpen && prevSig !== sig;
  }

  /** How many pages a restored list draws to reach what it showed. */
  function pagesFor(shown, perPage) {
    return perPage > 0 ? Math.max(1, Math.ceil((shown || 0) / perPage)) : 1;
  }

  return { plan, stamp, restoreOf, shouldPaint, pagesFor };
})();
