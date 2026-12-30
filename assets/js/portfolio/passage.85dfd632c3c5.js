// Match the original Home motion on first visit, including new tabs and domains.
// A reader may explicitly select reduced motion or opt into the system preference.
window.portfolioMotion = (() => {
  const root = document.documentElement;
  // Cross-document snapshots stall on WPE and can crash WebKitGTK,
  // even with two plain documents. Use the same per-page CSS wipes there.
  const linuxWebKit = navigator.platform.startsWith('Linux') &&
    /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Android/.test(navigator.userAgent);
  const snapshots = document.getElementById('page-transitions');
  if (snapshots && linuxWebKit) snapshots.disabled = true;
  const query = new URLSearchParams(location.search).get('motion');
  const key = 'ikmal:work-motion';
  const modes = ['full', 'reduce', 'auto'];
  let mode = modes.includes(query) ? query : 'full';
  try {
    if (modes.includes(query)) sessionStorage.setItem(key, mode);
    else mode = sessionStorage.getItem(key) || 'full';
  } catch {
    if (mode !== 'full') {
      for (const link of document.querySelectorAll('a.work-return,a.work-link,a.next')) {
        const url = new URL(link.href);
        url.searchParams.set('motion', mode);
        link.href = url.href;
      }
    }
  }
  const reduced = matchMedia(mode === 'auto' ? '(prefers-reduced-motion: reduce)' :
    mode === 'reduce' ? 'all' : 'not all');
  root.classList.toggle('motion-reduced', reduced.matches);
  const stage = document.querySelector('.stage-pin');
  const grid = document.querySelector('[data-project-grid]');
  const names = {
    autonav: 'wiring-shutter',
    flofanesia: 'leaf-turn',
    'virtual-reality': 'projector-open',
    'class-facilitator': 'page-lift',
    'cybersecurity-intern': 'aperture-open',
    'penetration-tester': 'proof-turn',
  };
  // Traverse only a contiguous chain of our own projects. An unrelated tab,
  // a direct visit or an evicted document always has a normal link to Home.
  function previousHome() {
    const nav = window.navigation;
    if (!nav?.traverseTo || !nav.currentEntry) return;
    const entries = nav.entries();
    const base = new URL('./', location.href);
    for (let i = nav.currentEntry.index - 1; i >= 0; i--) {
      const entry = entries[i];
      if (!entry?.url || !entry.url.startsWith(base.href)) return;
      const url = new URL(entry.url);
      const page = url.pathname.slice(base.pathname.length).replace(/\.html$/, '');
      if (!page || page === 'index') return url.hash ? undefined : entry.key;
      if (!Object.hasOwn(names, page)) return;
    }
  }
  function goToWork(event, link) {
    const entry = previousHome();
    try {
      sessionStorage.setItem('ikmal:return-to-work', JSON.stringify({ entry, time: Date.now() }));
    } catch {
      // Storage can be disabled. Home consumes this fragment in its head.
      link.hash = 'ik-works';
      return;
    }
    if (!entry) return;
    event.preventDefault();
    window.navigation.traverseTo(entry).finished.catch(error => {
      if (error.name === 'AbortError') return;
      try {
        sessionStorage.setItem('ikmal:return-to-work', JSON.stringify({ time: Date.now() }));
      } catch {}
      location.assign(link.href);
    });
  }

  // Use the incoming silhouette even in browsers without cross-document transitions.
  const entrance = () => {
    if (reduced.matches || document.hidden) return;
    const el = stage || (root.classList.contains('return-work') && grid);
    if (!el) return;
    // On pagereveal, a geometry read synchronously flushed the entire page's
    // first layout while the browser was preparing its transition snapshot.
    // The stage is the first viewport; skip the entrance on deep restorations
    // using scroll position instead. A return-work flag already identifies
    // the visible anchor, so it needs no geometry read either.
    if (stage) {
      // Ordinary link navigation starts at the top; reading scrollY before
      // first paint forces a document layout in Chrome. Only restored/deep
      // arrivals need the scroll check.
      const navType = performance.getEntriesByType('navigation')[0]?.type;
      if ((navType === 'back_forward' || navType === 'reload' || location.hash) &&
          scrollY >= innerHeight * 1.25) return;
    }
    el.style.animation =
      (stage ? names[document.body.classList[0]] : 'settle-work') + ' .82s cubic-bezier(.65,.05,0,1) both';
    el.addEventListener('animationend', function done(e) {
      if (e.target !== el) return;
      el.style.removeProperty('animation');
      el.removeEventListener('animationend', done);
    });
  };
  let arrived = false;
  let transition = null;
  function reveal(event) {
    if (arrived) return;
    arrived = true;
    const vt = event?.viewTransition;
    if (vt) {
      transition = vt;
      vt.ready.catch(entrance);
      const clear = () => { if (transition === vt) transition = null; };
      vt.finished.then(clear, clear);
    } else entrance();
  }
  if (window.__portfolioReveal) {
    reveal(window.__portfolioReveal);
    delete window.__portfolioReveal;
  }
  else if (!('onpagereveal' in window)) requestAnimationFrame(() => reveal());
  window.addEventListener('pagereveal', (e) => { reveal(e); delete window.__portfolioReveal; });
  function reset() {
    document.querySelector('.opening-project')?.classList.remove('opening-project');
  }
  addEventListener('pageshow', () => {
    reset();
    if (!('onpagereveal' in window)) requestAnimationFrame(() => reveal());
  });
  addEventListener('pagehide', () => {
    reset();
    transition = null;
    arrived = false;
  });
  document.addEventListener('click', (e) => {
    if (
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      e.shiftKey ||
      e.button !== 0
    )
      return;
    const link = e.target.closest('a.next,a.work-link,a.work-return');
    if (!link || link.target === '_blank') return;
    if (link.matches('.work-return')) goToWork(e, link);
    if (reduced.matches) return;
    reset();
    const node = link.closest('.work-frame') || link;
    node.classList.add('opening-project');
    setTimeout(() => node.classList.remove('opening-project'), 2300);
  });
  return {
    // Leave GPU bandwidth to the wipe. Explicit hover and taps never wait.
    get transitionActive() { return !!transition; },
    afterTransition(action) {
      if (transition) transition.finished.then(action, action);
      else action();
    },
    reduced,
    full: {
      get matches() {
        return !reduced.matches;
      },
    },
  };
})();
