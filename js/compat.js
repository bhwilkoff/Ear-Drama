/* Platform gaps on older TV browsers.
 *
 * Samsung's 2022 TVs (Tizen 6.5) run Chromium 85, and the app supports them
 * (Archive Watch owner, 2026-10-03: "everything from 2022 onward"). This file loads before
 * every other script and fills only what Chromium 85 lacks; on a current
 * browser every branch is skipped. Checked by rendering the TV layer in a real
 * Chromium 85 build (docs/store/tizen-submission.md, "Older Samsung TVs").
 */
(function () {
  'use strict';

  // AbortSignal.timeout - Chromium 103.
  if (typeof AbortSignal !== 'undefined' && !AbortSignal.timeout) {
    AbortSignal.timeout = function (ms) {
      var c = new AbortController();
      setTimeout(function () { c.abort(); }, ms);
      return c.signal;
    };
  }

  // replaceChildren - Chromium 86.
  [Element, Document, DocumentFragment].forEach(function (C) {
    if (C && C.prototype && !C.prototype.replaceChildren) {
      C.prototype.replaceChildren = function () {
        while (this.lastChild) this.removeChild(this.lastChild);
        this.append.apply(this, arguments);
      };
    }
  });
  // Harness doors (?mute, ?door_seconds, ?radio, ?a11y, ?offline, ?diag, ?kokoro_manifest) are no-ops on the live
  // site: a shared link carrying one would otherwise silence or redirect whoever opens it (WL-37). They work on this
  // machine, on a private network address, and where localStorage 'ed.doors' is '1' (a device bench).
  try {
    var loc = window.location;
    var here = /^https?:$/.test(loc.protocol)
      && !/^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[^.]+\.local)$/.test(loc.hostname)
      && window.localStorage.getItem('ed.doors') !== '1';
    if (here && loc.search) {
      var doors = ['mute', 'door_seconds', 'radio', 'a11y', 'offline', 'diag', 'kokoro_manifest'];
      var q = new URLSearchParams(loc.search);
      var had = false;
      doors.forEach(function (k) { if (q.has(k)) { q.delete(k); had = true; } });
      if (had) {
        var rest = q.toString();
        window.history.replaceState(window.history.state, '', loc.pathname + (rest ? '?' + rest : '') + loc.hash);
      }
    }
  } catch (e) { /* a blocked store or history: the doors stay as they were */ }
})();
