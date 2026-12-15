(() => {
  const motion = portfolioMotion.full;
  const select = (selector) => document.querySelector(selector);
  const list = (selector) => Array.from(document.querySelectorAll(selector));
  const nav = select('.site-navigation');
  const header = select('h1');
  const app = select('main');
  const animated = !!(window.gsap && window.ScrollTrigger);
  // Keep the drawer usable even if the animation bundle is unavailable.
  if (animated) {
    gsap.registerPlugin(ScrollTrigger);
    if (window.SplitText) gsap.registerPlugin(SplitText);
    if (motion.matches) {
      portfolioScroll.mountScrollDriver();
      portfolioScroll.mountScrollProgress();
      portfolioNavigation.mountHeaderScrollFeedback();
    }
    portfolioNavigation.mountHeaderContrast();
  }
  portfolioNavigation.mountNavigationPanel();
  const toggle = select('[data-navigation-toggle]');
  const drawer = select('[data-navigation-drawer]');
  const lockContent = () => {
    const open = toggle.getAttribute('aria-expanded') === 'true';
    app.inert = open;
    select('.end').inert = open;
    drawer.inert = !open;
    if (open) select('video:not([hidden])')?.pause();
    if (!open && drawer.contains(document.activeElement)) toggle.focus();
  };
  new MutationObserver(lockContent).observe(toggle, { attributes: true, attributeFilter: ['aria-expanded'] });
  lockContent();
  // Re-measure after restoring a suspended page or changing the size of an open report.
  let refreshTimer;
  let lastHeight = app.offsetHeight;
  function queueRefresh(force) {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      const h = app.offsetHeight;
      if (!force && h === lastHeight) return;
      lastHeight = h;
      window.lenis?.resize();
      if (animated) ScrollTrigger.refresh();
    }, 150);
  }
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    if (!app.inert && !document.querySelector('dialog[open]')) window.lenisStart?.();
    queueRefresh(true);
  });
  for (const row of list('details')) row.addEventListener('toggle', () => queueRefresh(true));
  if ('ResizeObserver' in window) new ResizeObserver(() => queueRefresh(false)).observe(app);
  let prev = scrollY;
  addEventListener(
    'scroll',
    () => {
      const y = scrollY;
      nav.classList.toggle('scrolled', y > 82);
      if (Math.abs(prev - y) > 4) {
        nav.classList.toggle('lower', y > prev && y > 123);
        prev = y;
      }
    },
    { passive: true },
  );
  for (const el of list('[data-portfolio-btn-motion-hover]')) {
    if (!motion.matches) continue;
    el.addEventListener('focus', () => el.dispatchEvent(new MouseEvent('mouseenter')));
    el.addEventListener('blur', () => el.dispatchEvent(new MouseEvent('mouseleave')));
    el.addEventListener('pointerenter', (e) =>
      el.style.setProperty('--hot', e.clientX - el.getBoundingClientRect().left + 'px'),
    );
  }
  // Apply the site's own copy reveals and rolling labels once the type has settled.
  if (!animated || !motion.matches) return;
  document.body.classList.add('moving');
  const hero = select('#story');
  const paragraphs = list('#story p,.film-notes p,.book-copy>p,.archive-note');
  for (const p of paragraphs) {
    p.dataset.textSplit = 'lines';
    p.classList.add('intro-blurb');
    p.dataset.portfolioAnimHigh =
      'right, ' +
      (['virtual-reality', 'cybersecurity-intern'].includes(document.body.classList[0]) || p.closest('.folio')
        ? 'lime'
        : 'dark-green-tint-1') +
      ', 190';
  }

  // Split the title only for the entrance. Revert to native kerning afterwards.
  gsap.set(header, { visibility: 'hidden' });
  const safety = setTimeout(() => gsap.set(header, { visibility: 'visible' }), 1600);
  portfolioTiming.whenFontsAreReady(() => {
    clearTimeout(safety);
    gsap.set(header, { visibility: 'visible' });
    const name = document.body.classList[0];
    if (window.SplitText) {
      const split = SplitText.create(header, {
        type: 'words,chars',
        tag: 'span',
        wordsClass: 'motion-word',
        charsClass: 'motion-char',
      });
      const presets = {
        autonav: { yPercent: 108, rotateX: -84, transformOrigin: '50% 90%', opacity: 0 },
        flofanesia: { yPercent: 82, rotate: 11, opacity: 0, transformOrigin: '0 120%' },
        'virtual-reality': { xPercent: -22, scaleY: 0, opacity: 0 },
        'class-facilitator': { yPercent: 66, opacity: 0, rotation: -4 },
        'cybersecurity-intern': { opacity: 0, xPercent: 56, skewX: -21 },
        'penetration-tester': { clipPath: 'inset(0 0 100% 0)', yPercent: 16 },
      };
      gsap.from(split.chars, {
        scrollTrigger: { trigger: header, start: 'top 96%', once: true },
        ...presets[name],
        duration: 1.08,
        delay: 0.07,
        stagger: { amount: 0.38, from: name === 'virtual-reality' ? 'center' : 'start' },
        ease: 'power4.out',
        onComplete: () => split.revert(),
      });
    }
    portfolioTypeMotion.prepareSections();
    if (innerWidth < 992)
      gsap.from(
        paragraphs.filter((p) => hero.contains(p)),
        {
          y: 20,
          opacity: 0,
          duration: 0.75,
          delay: 0.26,
          scrollTrigger: { trigger: hero, start: 'top 92%', once: true },
        },
      );
  });
  for (const title of list('main h2')) {
    gsap.from(title, {
      clipPath: 'ellipse(16% 0% at 50% 100%)',
      y: 35,
      duration: 1.22,
      ease: 'power3.inOut',
      clearProps: 'clipPath,transform',
      scrollTrigger: { trigger: title, start: 'top 94%', once: true },
    });
  }
  for (const number of list('[data-count]')) {
    const value = Number(number.dataset.count);
    gsap.fromTo(
      number,
      { textContent: 0 },
      {
        textContent: value,
        snap: { textContent: 1 },
        duration: 1.42,
        ease: 'power3.out',
        scrollTrigger: { trigger: number, start: 'top 98%', once: true },
      },
    );
  }
  // The closing print settles as the title opens. Horizontal movement follows the pointer.
  const preview = select('.next-window'),
    next = select('.next');
  gsap.fromTo(
    preview,
    { yPercent: 16, rotation: 10 },
    {
      yPercent: -4,
      rotation: -8,
      ease: 'none',
      scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 10%', scrub: 0.55 },
    },
  );
  const goX = gsap.quickTo(preview, 'x', { duration: 0.62, ease: 'power3.out' });
  const tilt = gsap.quickTo(preview, 'rotationY', { duration: 0.7, ease: 'power3.out' });
  next.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const t = e.clientX / innerWidth - 0.5;
    goX(t * innerWidth * 0.28);
    tilt(t * -38);
  });
  next.addEventListener('pointerleave', () => {
    goX(0);
    tilt(0);
  });
  gsap.fromTo(
    '.credits',
    { '--rule': '0%' },
    {
      '--rule': '100%',
      duration: 1.2,
      ease: 'power3.inOut',
      scrollTrigger: { trigger: '.credits', start: 'top 98%', once: true },
    },
  );
})();

// Short project footers can finish below Home's signature trigger. Draw
// here as soon as the signature itself enters view, including on tall screens.
(() => {
  for (const signature of document.querySelectorAll('.case-ink')) {
    if (!portfolioMotion.full.matches) return;
    const pens = Array.from(signature.querySelectorAll('path'));
    const lengths = pens.map((p) => p.getTotalLength());
    const total = lengths.reduce((a, b) => a + b, 0);
    function write() {
      let elapsed = 0;
      pens.forEach((pen, i) => {
        const duration = (lengths[i] / total) * 1670;
        pen.getAnimations().forEach((a) => a.cancel());
        pen.style.strokeDasharray = lengths[i] + 1;
        pen.animate([{ strokeDashoffset: lengths[i] + 1 }, { strokeDashoffset: 0 }], {
          duration,
          delay: elapsed,
          fill: 'both',
          easing: 'ease-out',
        });
        elapsed += duration;
      });
    }
    new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) write();
      },
      { threshold: 0.24 },
    ).observe(signature);
  }
})();
