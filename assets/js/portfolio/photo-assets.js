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

  const idle = action => {
    if ('requestIdleCallback' in window) requestIdleCallback(action);
    else setTimeout(action, 100);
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
          'assets/css/cases.css?v=8ab9037b862e',
          'assets/css/exhibits.css?v=5eda7b931219',
          'assets/js/portfolio/project-motion.js?v=9dd9e69be68b',
          'assets/js/portfolio/exhibits.3e3896df0e12.js?v=d5da9e4c1274',
          'assets/js/portfolio/cases.200900fa272c.js?v=fc7b6b39ede9',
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

  // Reveal animations move some photos in from outside the viewport. Warm the
  // complete group before it arrives so native lazy loading doesn't leave gaps.
  function warmImages(group) {
    if (!group || group.dataset.photosReady) return;
    group.dataset.photosReady = 'true';
    const queue = Array.from(group.querySelectorAll('img')).filter(
      (img) => !img.closest('.project-card-detail'),
    );
    const isMenu = group.matches('[data-navigation-drawer]');
    let i = 0;
    const step = () => {
      if (i >= queue.length || (!isMenu && !canWarm())) return;
      const image = queue[i++];
      image.loading = 'eager';
      image.decoding = 'async';
      image.removeAttribute('fetchpriority');
      const next = () => {
        if ('requestIdleCallback' in window) requestIdleCallback(step, { timeout: 250 });
        else setTimeout(step, 32);
      };
      if (image.decode) image.decode().then(next, next);
      else next();
    };
    step();
  }

  // A clipped lazy image can be decoded long after its transition has
  // started. Hold the curtain at its first frame until the detail is drawable.
  function prepareWork() {
    const cards = document.querySelectorAll('[data-work]');
    if (!cards.length) return;
    const pending = new WeakMap();
    function warm(card) {
      if (pending.has(card)) return pending.get(card);
      const image = card.querySelector('img.project-card-detail, .project-card-detail img');
      const result = (async () => {
        image.loading = 'eager';
        if (image.dataset.srcset) image.srcset = image.dataset.srcset;
        if (image.dataset.src) image.src = image.dataset.src;
        if (!image.complete) {
          await new Promise(resolve => {
            const finish = () => {
              image.removeEventListener('load', finish);
              image.removeEventListener('error', finish);
              resolve();
            };
            image.addEventListener('load', finish);
            image.addEventListener('error', finish);
          });
        }
        try { await image.decode?.(); } catch { /* Rotation may replace a responsive source. */ }
        if (image.naturalWidth) delete card.dataset.previewPending;
        else pending.delete(card);
      })();
      pending.set(card, result);
      return result;
    }

    // One extra decode at a time. Intent always bypasses this background queue.
    const waiting = new Set();
    let decoding = false;
    async function step() {
      if (decoding || !canWarm() || !waiting.size) return;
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
    }, { rootMargin: '420px 0px' });
    for (const card of cards) {
      if (near) near.observe(card);
      for (const event of ['pointerenter', 'pointerdown', 'focusin']) {
        card.addEventListener(event, () => warm(card), { passive: true });
      }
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
          if (!entry.isIntersecting) return;
          if (canWarm()) warmImages(entry.target);
          observer.unobserve(entry.target);
        });
      }, { rootMargin: '800px 0px' });
      groups.forEach((group) => observer.observe(group));
    } else {
      groups.forEach(warmImages);
    }

    const toggle = document.querySelector('[data-navigation-toggle]');
    const drawer = document.querySelector('[data-navigation-drawer]');
    if (toggle && drawer) {
      const warmMenu = () => warmImages(drawer);
      toggle.addEventListener('pointerenter', warmMenu, { once: true });
      toggle.addEventListener('focusin', warmMenu, { once: true });
      toggle.addEventListener('pointerdown', warmMenu, { once: true, passive: true });
      toggle.addEventListener('click', warmMenu, { once: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountPhotoLoading, { once: true });
  } else {
    mountPhotoLoading();
  }
})();
