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

  // A deep arrival should only pay for the section on screen and its edges.
  // Keep the original start sequence for a normal Hero visit.
  function whenNear(selector, mount, margin = 320) {
    if (!window.portfolioHome?.away || !('IntersectionObserver' in window)) return mount();
    const targets = document.querySelectorAll(selector);
    if (!targets.length) return;
    // The sticky technology panel ends exactly at the Work boundary.
    // Do not start its scroll timelines while returning to the grid.
    const above = window.portfolioHome.returning ? -2 : margin;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      mount();
    }, { rootMargin: above + 'px 0px ' + margin + 'px 0px' });
    targets.forEach(el => observer.observe(el));
  }

  return { whenNear, desktopWidth, afterResizeSettles, whenFontsAreReady, whenDocumentIsReady };
})();
