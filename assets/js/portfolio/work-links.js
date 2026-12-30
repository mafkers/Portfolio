(() => {
  const grid = document.querySelector('[data-project-grid]');
  if (!grid) return;

  const work = grid.closest('#ik-works');
  const home = window.portfolioHome;
  const entries = Array.from(grid.children);
  const compact = matchMedia('(max-width: 991px)');
  // A native view timeline replaces the six scroll-driven DOM writes on
  // modern desktop browsers. Activate only as Work approaches, not at home
  // startup. Compact layouts retain their original dynamic-height calculation.
  const nativeProgress = typeof CSS !== 'undefined' &&
    CSS.supports('animation-timeline', '--work-card-progress') &&
    CSS.supports('view-timeline-name', '--work-card-progress') &&
    CSS.supports('animation-range', 'cover 0% cover 100%');
  let nativeActive = false;
  function activateNativeProgress() {
    nativeActive = true;
    document.documentElement.classList.add('native-work-timeline');
  }
  const journal = document.querySelector('[data-photo-journal]');
  const track = journal.querySelector('.photo-journal-track');
  let layout;
  let lastY = home.returning || home.y ? scrollY : 0;
  let lastOffset;
  let frame;
  let rem, cardLayout, trackReady=false;
  // This script runs at the render marker, before the anchor is captured.
  // Use the same position calculation on first paint, scroll and restoration.
  function measureCards() {
    const box = (compact.matches ? work : grid).getBoundingClientRect();
    let top = box.top + scrollY;
    // The Work-entry wipe translates the whole grid independently. Use its
    // layout position, not a transient entrance translation, for card depth.
    if (!compact.matches && grid.style.animationName === 'settle-work') {
      const matrix = getComputedStyle(grid).transform;
      if (matrix !== 'none') {
        const values = matrix.slice(matrix.indexOf('(') + 1, -1).split(',').map(Number);
        top -= (values.length === 16 ? values[13] : values[5]) || 0;
      }
    }
    const next = { top, height: box.height };
    const changed = !cardLayout || cardLayout.top !== next.top || cardLayout.height !== next.height;
    cardLayout = next;
    return changed;
  }
  function refreshCards() {
    // A preceding section can settle after a restored Work anchor without
    // moving the scroll position. Update the fallback transform before paint.
    if (!measureCards() || nativeActive || rem === undefined) return;
    const top = cardLayout.top - scrollY;
    if (top > innerHeight + 250 || top + cardLayout.height < -250) return;
    if (frame) cancelAnimationFrame(frame);
    positionCards();
  }
  function positionCards() {
    frame = 0;
    if(!trackReady||rem===undefined){sizeTrack();measure();return;}
    const h = innerHeight;
    if (layout?.width === innerWidth) lastY = scrollY;
    if (nativeActive) {
      if (!compact.matches) return;
      nativeActive = false;
      lastOffset = undefined;
      document.documentElement.classList.remove('native-work-timeline');
    }
    if (!cardLayout) measureCards();
    const top = cardLayout.top - scrollY;
    // Warm the native animation before any card enters the viewport. On a
    // direct restore the normal transform still seeds the first layout.
    const activate = nativeProgress && !compact.matches && top < h * 2 && top + cardLayout.height > -h * 2;
    // No card transforms change visibly outside this area. Preserve the
    // original equation inside and immediately around the viewport.
    if (top > h + 250 || top + cardLayout.height < -250) {
      if (activate) activateNativeProgress();
      return;
    }
    const progress = (h - top) / (h + cardLayout.height);
    const offset = compact.matches
      ? Math.max(0, 1 - progress * 1.7) * Math.min(59, h * 0.068)
      : (1 - Math.max(0, Math.min(1, progress))) * rem;
    if (offset === lastOffset && !activate) return;
    lastOffset = offset;
    entries.forEach((entry, i) => {
      const weight = compact.matches ? (i % 2 ? 1 : 0.24) : (i % 3 === 1 ? 20 : 5);
      const y = (offset * weight).toFixed(2);
      entry.style.transform = 'translate3d(0,' + y + 'px,0)';
    });
    if (activate) activateNativeProgress();
  }
  function measure() {
    rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    lastOffset = undefined;
    measureCards();
    positionCards();
  }
  function sizeTrack() {
    trackReady=true;
    const distance = compact.matches ? 0 : track.offsetWidth - innerWidth;
    const height = distance > 0 ? distance + 'px' : '';
    if (height !== journal.style.height) journal.style.height = height;
  }

  // Only measure the full page on layout changes. Scroll frames need just
  // the current Y, so a long journal never forces a section scan on scroll.
  function rememberLayout() {
    const sections = Array.from(document.querySelectorAll('main section:not(.portfolio-home-marquee)'), el => {
      const box = el.getBoundingClientRect();
      return { el, top: box.top + scrollY, height: box.height };
    });
    layout = { width: innerWidth, height: innerHeight, end: document.documentElement.scrollHeight - innerHeight, sections };
    lastY = scrollY;
    refreshCards();
  }

  function reflow() {
    const prev = layout;
    const y = lastY;
    sizeTrack();
    if (prev && prev.width !== innerWidth) {
      // Preserve a reading point within the current section. Keep exact
      // section starts (including the Notable Work link) and both page ends.
      const start = prev.sections.find(s => Math.abs(s.top - y) < 2);
      const focus = start ? 0 : 0.36;
      const point = y + prev.height * focus;
      const section = start || prev.sections.find(s => s.top <= point && s.top + s.height > point);
      let target;
      if (y <= 1) target = 0;
      else if (y >= prev.end - 1) target = document.documentElement.scrollHeight - innerHeight;
      else if (section?.height) {
        const box = section.el.getBoundingClientRect();
        const fraction = start ? 0 : (point - section.top) / section.height;
        target = scrollY + box.top + box.height * fraction - innerHeight * focus;
      }
      if (Number.isFinite(target)) {
        if (window.lenis) {
          window.lenis.resize();
          window.lenis.scrollTo(target, { immediate: true, force: true });
        } else scrollTo({ top: target, behavior: 'instant' });
      }
    }
    rememberLayout();
    measure();
  }
  function place(atWork) {
    const target = atWork ? scrollY + work.getBoundingClientRect().top : home.y;
    if (window.lenis) {
      window.lenis.resize();
      window.lenis.scrollTo(target, { immediate: true, force: true });
    } else scrollTo({ top: target, behavior: 'instant' });
    measure();
  }
  // A return/deep restore must be placed before paint. A fresh top entry
  // does not need to lay out a half-parsed journal and offscreen Work grid.
  if (home.returning || home.y) {
    sizeTrack();
    place(home.returning);
  }

  // Save after scrolling settles or on departure, never on each frame. A refresh belongs
  // to this history entry and must never replay the Notable Work button.
  function savePosition() {
    const portfolio = { y: scrollY, inset: document.documentElement.classList.contains('to-works') };
    try {
      sessionStorage.setItem(home.positionKey, JSON.stringify(portfolio));
    } catch {
      try { history.replaceState({ ...history.state, portfolio }, ''); } catch {}
    }
  }
  addEventListener('pagehide', savePosition);
  addEventListener('scrollend', savePosition, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) savePosition(); });
  addEventListener('pageshow', event => {
    if (event.persisted) {
      const returning = home.requestedWork();
      const root = document.documentElement;
      root.classList.toggle('return-work', returning);
      if (returning) {
        root.classList.add('to-works');
        place(true);
      }
      rememberLayout();
    }
  });

  addEventListener('scroll', () => {
    if (!frame) frame = requestAnimationFrame(positionCards);
  }, { passive: true });
  addEventListener('resize', reflow, { passive: true });
  document.addEventListener('DOMContentLoaded', () => {
    if(!trackReady){sizeTrack();measure();}
    rememberLayout();
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(() => {
        if (layout.width === innerWidth) rememberLayout();
      });
      for (const { el } of layout.sections) observer.observe(el);
    }
  }, { once: true });
  document.addEventListener('DOMContentLoaded', () => {
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(work);
    document.fonts?.ready.then(measure);
  }, {once:true});
  window.addEventListener('load', measure, { once: true });
  window.addEventListener('portfolio:homeTextReady', refreshCards, { once: true });
  document.addEventListener('DOMContentLoaded', () => {
    window.ScrollTrigger?.addEventListener('refresh', refreshCards);
  }, { once: true });

  // Use real pointer capability, never a viewport-width guess. A hybrid
  // touchscreen may also have a mouse; touching it must not leave a simulated
  // hover or require a second tap.
  const hoverInput = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const root = document.documentElement;
  const setInput = event => {
    if (!event.pointerType) return;
    const input = event.pointerType === 'mouse' && hoverInput.matches ? 'mouse' : 'touch';
    if (root.dataset.workInput !== input) root.dataset.workInput = input;
  };
  grid.addEventListener('pointerover', setInput, { passive: true });
  grid.addEventListener('pointermove', setInput, { passive: true });
  grid.addEventListener('pointerdown', setInput, { passive: true });
  function canHover() { return hoverInput.matches && root.dataset.workInput !== 'touch'; }

  // Keep the actual reveal surface composited throughout its desktop
  // transition; no extra layer promotion when merely tapping a card.
  for (const entry of entries) {
    const card = entry.querySelector('.work-frame');
    if (!card) continue;
    let release;
    function keepLayer(event) {
      if (event.pointerType && event.pointerType !== 'mouse') return;
      if (!canHover()) return;
      clearTimeout(release);
      card.dataset.revealActive = '';
    }
    function releaseLayer() {
      clearTimeout(release);
      release = setTimeout(() => {
        if (!canHover() || !card.matches(':hover, :has(.work-link:focus-visible)')) delete card.dataset.revealActive;
      }, 1400);
    }
    card.addEventListener('pointerenter', event => { setInput(event); keepLayer(event); }, { passive: true });
    card.addEventListener('focusin', keepLayer, { passive: true });
    for (const event of ['pointerleave', 'focusout', 'pointercancel']) card.addEventListener(event, releaseLayer, { passive: true });
  }

  grid.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.target.closest('a')) return;
    const link = event.target.closest('.work-frame')?.querySelector('.work-link');
    if (!link || window.getSelection()?.toString()) return;
    if (event.ctrlKey || event.metaKey) window.open(link.href, '_blank', 'noopener');
    else link.click();
  });

  // Keyboard, scrollbar and touch input all own the position once the user moves.
  if (home.returning || home.y) {
    let navigating = true;
    const cancel = () => { navigating = false; };
    for (const event of ['wheel', 'pointerdown', 'touchstart', 'keydown', 'pagehide']) {
      window.addEventListener(event, cancel, { passive: true, once: true });
    }
    document.addEventListener('DOMContentLoaded', () => document.fonts?.ready.then(() => {
      if (!navigating) return;
      sizeTrack();
      const error = home.returning ? work.getBoundingClientRect().top : scrollY - home.y;
      if (Math.abs(error) > 1) place(home.returning);
    }), { once: true });
  }
})();
