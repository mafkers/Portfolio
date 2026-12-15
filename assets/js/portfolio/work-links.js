(() => {
  const grid = document.querySelector('[data-project-grid]');
  if (!grid) return;

  const work = grid.closest('#ik-works');
  const home = window.portfolioHome;
  const entries = Array.from(grid.children);
  const compact = matchMedia('(max-width: 991px)');
  const journal = document.querySelector('[data-photo-journal]');
  const track = journal.querySelector('.photo-journal-track');
  let layout;
  let lastY = scrollY;
  let lastOffset;
  let frame;
  let rem;
  // This script runs at the render marker, before the anchor is captured.
  // Use the same position calculation on first paint, scroll and restoration.
  function positionCards() {
    frame = 0;
    const h = innerHeight;
    if (layout?.width === innerWidth) lastY = scrollY;
    const box = (compact.matches ? work : grid).getBoundingClientRect();
    const progress = (h - box.top) / (h + box.height);
    const offset = compact.matches
      ? Math.max(0, 1 - progress * 1.7) * Math.min(59, h * 0.068)
      : (1 - Math.max(0, Math.min(1, progress))) * rem;
    if (offset === lastOffset) return;
    lastOffset = offset;
    entries.forEach((entry, i) => {
      const weight = compact.matches ? (i % 2 ? 1 : 0.24) : (i % 3 === 1 ? 20 : 5);
      const y = (offset * weight).toFixed(2);
      entry.style.transform = 'translate3d(0,' + y + 'px,0)';
    });
  }
  function measure() {
    rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    lastOffset = undefined;
    positionCards();
  }
  function sizeTrack() {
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
  sizeTrack();
  if (home.returning || home.y) place(home.returning);
  else measure();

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
    rememberLayout();
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(() => {
        if (layout.width === innerWidth) rememberLayout();
      });
      for (const { el } of layout.sections) observer.observe(el);
    }
  }, { once: true });
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(work);

  // Touching a photo previews the second shot. The caption opens the project.
  grid.addEventListener('click', (event) => {
    if (
      event.target.closest('a') ||
      (event.pointerType && event.pointerType !== 'mouse') ||
      !matchMedia('(hover: hover) and (pointer: fine)').matches
    )
      return;
    const link = event.target.closest('.work-frame')?.querySelector('.work-link');
    if (!link || window.getSelection()?.toString()) return;
    if (event.ctrlKey || event.metaKey) window.open(link.href, '_blank', 'noopener');
    else link.click();
  });

  // An offline animation dependency must not turn the photo into a dead tap target.
  document.addEventListener(
    'DOMContentLoaded',
    () => {
      if (grid.dataset.portfolioIkTouchInit) return;
      portfolioSections.mountProjectCards();
    },
    { once: true },
  );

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
