/**
 * The site pages (credits, privacy, take-down requests): the one place the
 * take-down address is written. Every element with data-takedown-email gets it
 * as its text and a mailto link.
 */

// The one address for take-down requests, support, and privacy (owner, 2026-12-17: one address per app on its own domain).
const TAKEDOWN_EMAIL = 'support@eardrama.org';

(function () {
  'use strict';
  const saved = (() => { try { return localStorage.getItem('app_theme'); } catch { return null; } })();
  if (saved === 'dark' || saved === 'light') document.documentElement.setAttribute('data-theme', saved);

  document.querySelectorAll('[data-takedown-email]').forEach((a) => {
    a.textContent = TAKEDOWN_EMAIL;
    a.setAttribute('href', `mailto:${TAKEDOWN_EMAIL}?subject=${encodeURIComponent('Take-down request')}`);
  });
})();

// A button that prints one part of its page (the craft page's script): the class holds while the print sheet is open.
document.querySelectorAll('[data-print]').forEach((button) => {
  button.addEventListener('click', () => {
    const only = `print-${button.getAttribute('data-print')}`;
    document.body.classList.add(only);
    window.addEventListener('afterprint', () => document.body.classList.remove(only), { once: true });
    window.print();
  });
});
