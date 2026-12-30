(() => {
  'use strict';

  // Speculative downloads stop on constrained connections. The actual links
  // and visible content remain usable without hints, storage or an online API.
  function canWarm() {
    const net = navigator.connection;
    return !document.hidden && navigator.onLine !== false && !net?.saveData &&
      !/^(slow-2g|2g|3g)$/.test(net?.effectiveType) &&
      !(net?.downlink > 0 && net.downlink < 2) && !(net?.rtt > 450) &&
      !(navigator.deviceMemory && navigator.deviceMemory <= 2) &&
      !matchMedia('(prefers-reduced-data: reduce)').matches;
  }

  let lastScrollAt = -Infinity;
  addEventListener('scroll', () => { lastScrollAt = performance.now(); }, { passive: true });
  const idle = action => {
    // Background decoding/prefetch must not start in the middle of a scroll
    // sequence. Real pointer/tap intent still bypasses the background queue.
    const run = () => {
      const remaining = 160 - (performance.now() - lastScrollAt);
      if (remaining > 0) { setTimeout(run, remaining); return; }
      if ('requestIdleCallback' in window) requestIdleCallback(deadline => {
        if (performance.now() - lastScrollAt < 160 || deadline.timeRemaining() < 3) setTimeout(run, 50);
        else action();
      });
      else setTimeout(action, 50);
    };
    run();
  };

  // Warm just the shared project shell near Work. A sustained pointer or
  // keyboard focus selects the document. Never speculate on video or PDFs.
  function prepareLinks() {
    if (!document.createElement('link').relList.supports?.('prefetch')) return;
    const grid = document.querySelector('[data-project-grid]');
    const next = document.querySelector('a.next');
    const seen = new Set();
    const queue = [];
    let busy = false;
    let documents = 0;
    function run() {
      if (busy || !queue.length || !canWarm()) return;
      busy = true;
      const hint = document.createElement('link');
      hint.rel = 'prefetch';
      hint.fetchPriority = 'low';
      hint.href = queue.shift();
      hint.onload = hint.onerror = () => {
        busy = false;
        idle(run);
      };
      document.head.append(hint);
    }
    function enqueue(url, page = false) {
      if (!canWarm() || seen.has(url) || (page && documents >= 2)) return;
      seen.add(url);
      if (page) {
        documents++;
        queue.unshift(url);
      } else queue.push(url);
      idle(run);
    }
    if (grid && !window.portfolioHome?.returning && 'IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        observer.disconnect();
        for (const url of [
          'assets/css/cases.css?v=795c71251dff',
          'assets/css/exhibits.css?v=9e24ede4f994',
          'assets/js/portfolio/case-runtime.js?v=d8e0e08a98b7',
          'assets/js/portfolio/project-motion.js?v=b84e58b9aef0',
          'assets/js/portfolio/exhibits.3e3896df0e12.js?v=69afaf150815',
          'assets/js/portfolio/cases.200900fa272c.js?v=133dcfc25bd7',
        ]) enqueue(url);
      }, { rootMargin: '600px 0px' });
      observer.observe(grid);
    }
    for (const target of document.querySelectorAll('[data-work], a.next')) {
      const link = target === next ? next : target.querySelector('a.work-link');
      let timer;
      const intent = () => { clearTimeout(timer); timer = setTimeout(() => enqueue(link.href, true), 160); };
      const cancel = () => clearTimeout(timer);
      target.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') intent(); });
      target.addEventListener('pointerleave', cancel);
      target.addEventListener('focusin', intent);
      target.addEventListener('focusout', cancel);
      target.addEventListener('pointerdown', cancel);
    }
    if (next && 'IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        observer.disconnect();
        enqueue(next.href, true);
      }, { rootMargin: '220px 0px' });
      observer.observe(next);
    }
    addEventListener('pageshow', run);
  }

  // One speculative decode across all Home groups. The browser remains
  // responsible for actual visible lazy images; skip far-away groups and
  // never start a background texture decode while the user is scrolling.
  const groupState = new WeakMap(), groupQueue = new Set();
  let groupBusy = false, groupScheduled = false;
  function scheduleGroups() {
    if (groupBusy || groupScheduled || !groupQueue.size) return;
    groupScheduled = true;
    idle(() => { groupScheduled = false; stepGroup(); });
  }
  function stepGroup() {
    if (groupBusy || !canWarm()) return;
    const candidates = [];
    for (const group of groupQueue) {
      const rect = group.getBoundingClientRect();
      if (rect.bottom >= -800 && rect.top <= innerHeight + 800)
        candidates.push({group,distance:Math.max(0,rect.top-innerHeight,-rect.bottom)});
    }
    if (!candidates.length) return;
    const group = candidates.sort((a,b)=>a.distance-b.distance)[0].group;
    const state = groupState.get(group);
    const image = state.images[state.index++];
    if (!image) {
      group.dataset.photosReady = 'true'; groupQueue.delete(group); scheduleGroups(); return;
    }
    groupBusy = true;
    image.loading = 'eager';
    image.decoding = 'async';
    image.removeAttribute('fetchpriority');
    const done = () => {
      groupBusy = false;
      if (state.index >= state.images.length) {
        group.dataset.photosReady = 'true'; groupQueue.delete(group);
      }
      scheduleGroups();
    };
    if (image.decode) image.decode().then(done,done); else done();
  }
  function warmImages(group) {
    if (!group || group.dataset.photosReady) return;
    const images = () => Array.from(group.querySelectorAll('img')).filter(img=>!img.closest('.project-card-detail'));
    if (group.matches('[data-navigation-drawer]')) {
      // Actual desktop menu intent is never blocked by speculative jobs.
      group.dataset.photosReady = 'true';
      const queue = images(); let i=0;
      function next() {
        const image=queue[i++];if(!image)return;
        image.loading='eager';image.decoding='async';image.removeAttribute('fetchpriority');
        const later=()=>{if('requestIdleCallback' in window)requestIdleCallback(next,{timeout:250});else setTimeout(next,32);};
        if(image.decode)image.decode().then(later,later);else later();
      }
      next();return;
    }
    if (!groupState.has(group)) groupState.set(group,{images:images(),index:0});
    groupQueue.add(group);
    scheduleGroups();
  }

  // A clipped lazy image can be decoded long after its transition has
  // started. Hold the curtain at its first frame until the detail is drawable.
  function prepareWork() {
    const cards = document.querySelectorAll('[data-work]');
    if (!cards.length) return;
    const hoverInput = matchMedia('(any-hover: hover) and (any-pointer: fine)');
    const pending = new WeakMap();
    function warm(card) {
      if (!hoverInput.matches) return Promise.resolve();
      if (pending.has(card)) return pending.get(card);
      const image = card.querySelector('img.project-card-detail, .project-card-detail img');
      const result = (async () => {
        if (!image) return;
        image.loading = 'eager';
        if (image.dataset.srcset) image.srcset = image.dataset.srcset;
        if (image.dataset.src) image.src = image.dataset.src;
        // A responsive source can be replaced while decode() is pending.
        // Do not expose an undecoded or broken image after a rejected decode.
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            if (image.decode) await image.decode();
            else if (!image.complete) await new Promise(resolve => {
              image.addEventListener('load', resolve, {once: true});
              image.addEventListener('error', resolve, {once: true});
            });
            if (!image.naturalWidth) break;
            const decodedSource = image.currentSrc;
            // Let the browser commit the decoded texture before unmasking it.
            await new Promise(resolve => requestAnimationFrame(resolve));
            if (decodedSource === image.currentSrc && image.complete && image.naturalWidth) {
              delete card.dataset.previewPending;
              return;
            }
          } catch {
            if (!image.naturalWidth && image.complete) break;
          }
        }
        pending.delete(card);
      })();
      pending.set(card, result);
      return result;
    }

    // One extra decode at a time. Intent always bypasses this background queue.
    const waiting = new Set();
    let decoding = false;
    async function step() {
      if (decoding || !hoverInput.matches || !canWarm() || !waiting.size) return;
      decoding = true;
      const card = waiting.values().next().value;
      waiting.delete(card);
      await warm(card);
      decoding = false;
      if (waiting.size) idle(step);
    }
    const near = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) waiting.add(entry.target);
        else waiting.delete(entry.target);
      }
      window.portfolioMotion.afterTransition(() => idle(step));
    }, { rootMargin: '900px 0px' });
    function syncHover() {
      if (!hoverInput.matches) {
        if (near) near.disconnect();
        waiting.clear();
        return;
      }
      if (near) for (const card of cards) near.observe(card);
    }
    syncHover();
    if (hoverInput.addEventListener) hoverInput.addEventListener('change', syncHover);
    else hoverInput.addListener?.(syncHover);
    for (const card of cards) {
      card.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse') warm(card);
      }, { passive: true });
      card.addEventListener('focusin', event => {
        if (event.target.matches(':focus-visible')) warm(card);
      }, { passive: true });
    }
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) window.portfolioMotion.afterTransition(() => idle(step));
    });
  }

  function mountPhotoLoading() {
    prepareWork();
    prepareLinks();
    const groups = document.querySelectorAll('section.photo-journal, section.featured-work, section.portfolio-is-callout-socials');
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) { groupQueue.delete(entry.target); return; }
          if (canWarm()) warmImages(entry.target);
        });
      }, { rootMargin: '800px 0px' });
      groups.forEach((group) => observer.observe(group));
    } else {
      groups.forEach(warmImages);
    }

    const toggle = document.querySelector('[data-navigation-toggle]');
    const drawer = document.querySelector('[data-navigation-drawer]');
    if (toggle && drawer) {
      // The drawer's image columns are display:none below 992px. Do not
      // consume decode bandwidth for invisible photos during a mobile menu
      // animation. Desktop intent still warms them, including rotation with
      // an already-open drawer.
      const desktopImages=matchMedia('(min-width: 992px)');
      const warmMenu=()=>{if(desktopImages.matches)warmImages(drawer);};
      toggle.addEventListener('pointerenter',warmMenu,{passive:true});
      toggle.addEventListener('focusin',warmMenu);
      toggle.addEventListener('pointerdown',warmMenu,{passive:true});
      toggle.addEventListener('click',warmMenu);
      const onDesktop=()=>{if(desktopImages.matches&&(toggle.getAttribute('aria-expanded')==='true'||toggle.matches(':hover,:focus-visible')))warmMenu();};
      if(desktopImages.addEventListener)desktopImages.addEventListener('change',onDesktop);
      else desktopImages.addListener?.(onDesktop);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountPhotoLoading, { once: true });
  } else {
    mountPhotoLoading();
  }
})();
