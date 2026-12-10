const portfolioTiming = (() => {
  'use strict';

  const desktopWidth = 992;

  function afterResizeSettles(action, delay) {
    let timeout;
    return (...args) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => action.apply(null, args), delay);
    };
  }

  function whenFontsAreReady(action) {
    if (!document.fonts?.ready) {
      action();
      return;
    }
    let called = false;
    const complete = () => {
      if (called) return;
      called = true;
      action();
    };
    document.fonts.ready.then(complete, complete);
    setTimeout(complete, 1400);
  }

  function whenDocumentIsReady(action) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', action);
    else action();
  }

  return { desktopWidth, afterResizeSettles, whenFontsAreReady, whenDocumentIsReady };
})();
