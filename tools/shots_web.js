// Ear Drama's web pictures read the frozen catalog the web gates use (tools/fixtures/web-data), not the published one, so a
// picture changes when the code does. The catalog is public radio drama; no account and nobody's library is in it.
(() => {
  const real = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    if (url.origin === location.origin && url.pathname.startsWith('/data/')) {
      return real('/tools/fixtures/web-data/' + url.pathname.slice('/data/'.length) + url.search, init);
    }
    return real(input, init);
  };
})();
