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
    // All case-page geometry is observed below. On a deferred script, the
    // default DOMContentLoaded and load refreshes otherwise repeat nearly
    // identical full-page measurements while the hero entrance is painting.
    ScrollTrigger.config({autoRefreshEvents:'visibilitychange,resize'});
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
  document.fonts?.ready.then(() => queueRefresh(true));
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


  // Keep the existing GSAP stagger and quintic ease, but let the browser
  // animate the actual glyph transforms without JS DOM writes on each frame.
  function animateCaseTitleNative(split, name, header, preset) {
    if (typeof Element.prototype.animate !== 'function' ||
        typeof CSS === 'undefined' || !CSS.supports('animation-timing-function','linear(0, 1)')) return false;
    // The compact VR and report clips perform better on their existing GSAP
    // route; keep that route rather than promote every glyph unconditionally.
    const compact = innerWidth < 992;
    if (name !== 'autonav' && name !== 'class-facilitator' &&
        !(name === 'flofanesia' && compact) &&
        !(name === 'cybersecurity-intern' && !compact)) return false;
    const pairs = {
      autonav: [{transform:'translateY(108%) rotateX(-84deg)', transformOrigin:'50% 90%', opacity:0}, {transform:'translateY(0%) rotateX(0deg)', transformOrigin:'50% 90%', opacity:1}],
      flofanesia: [{transform:'translateY(82%) rotate(11deg)', transformOrigin:'0 120%', opacity:0}, {transform:'translateY(0%) rotate(0deg)', transformOrigin:'0 120%', opacity:1}],
      'class-facilitator': [{transform:'translateY(66%) rotate(-4deg)', opacity:0}, {transform:'translateY(0%) rotate(0deg)', opacity:1}],
      'cybersecurity-intern': [{transform:'translateX(56%) skewX(-21deg)', opacity:0}, {transform:'translateX(0%) skewX(0deg)', opacity:1}],
    };
    const pair = pairs[name];
    if (!pair) return false;
    const chars = Array.from(split.chars);
    const start = pair[0];
    // Prepare offscreen glyphs through one inherited style, not one tween
    // per glyph at startup. Native animation objects only exist on entry.
    header.style.setProperty('--case-title-enter-transform', start.transform);
    header.style.setProperty('--case-title-enter-origin', start.transformOrigin || '50% 50%');
    header.style.setProperty('--case-title-enter-opacity', start.opacity ?? 1);
    header.classList.add('case-title-native-wait');
    const clean = () => {
      header.classList.remove('case-title-native-wait');
      for (const name of ['transform', 'origin', 'opacity']) header.style.removeProperty('--case-title-enter-' + name);
    };
    let started = false;
    function play() {
      if (started) return;
      started = true;
      const animations = [];
      try {
        const ease = gsap.parseEase('power4.out');
        const curve = 'linear(' + Array.from({length:241}, (_,step) => ease(step / 240).toFixed(8)).join(',') + ')';
        const stagger = gsap.utils.distribute({amount:.38,from:'start'});
        const startTime = document.timeline?.currentTime;
        chars.forEach((char,i)=>{
          const animation=char.animate(pair,{duration:1080,delay:70+stagger(i,char,chars)*1000,fill:'both',easing:curve});
          animations.push(animation);
          if (typeof startTime === 'number') animation.startTime = startTime;
        });
        clean();
        Promise.all(animations.map(a=>a.finished)).then(() => {
          split.revert();
          animations.forEach(a=>a.cancel());
        }, () => {
          split.revert();
          animations.forEach(a=>a.cancel());
        });
      } catch {
        animations.forEach(a=>a.cancel());
        clean();
        gsap.from(chars,{...preset,duration:1.08,delay:.07,stagger:{amount:.38,from:'start'},ease:'power4.out',onComplete:()=>split.revert()});
      }
    }
    try {
      ScrollTrigger.create({trigger:header,start:'top 96%',once:true,onEnter:play});
      return true;
    } catch {
      clean();
      return false;
    }
  }

  // Split the title only for the entrance. Revert to native kerning afterwards.
  gsap.set(header, { visibility: 'hidden' });
  const safety = setTimeout(() => gsap.set(header, { visibility: 'visible' }), 1600);
  portfolioTiming.whenFontsAreReady(() => portfolioMotion.afterTransition(() => {
    clearTimeout(safety);
    gsap.set(header, { visibility: 'visible' });
    const name = document.body.classList[0];
    const split = portfolioTypeMotion.splitCaseTitle(header) || (window.SplitText && SplitText.create(header, {
      type: 'words,chars', tag: 'span', wordsClass: 'motion-word', charsClass: 'motion-char',
    }));
    if (split) {
      const presets = {
        autonav: { yPercent: 108, rotateX: -84, transformOrigin: '50% 90%', opacity: 0 },
        flofanesia: { yPercent: 82, rotate: 11, opacity: 0, transformOrigin: '0 120%' },
        'virtual-reality': { xPercent: -22, scaleY: 0, opacity: 0 },
        'class-facilitator': { yPercent: 66, opacity: 0, rotation: -4 },
        'cybersecurity-intern': { opacity: 0, xPercent: 56, skewX: -21 },
        'penetration-tester': { clipPath: 'inset(0 0 100% 0)', yPercent: 16 },
      };
      if (!animateCaseTitleNative(split, name, header, presets[name])) gsap.from(split.chars, {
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
    // One post-font geometry refresh; resize observer still handles real
    // gallery/report height changes independently.
    queueRefresh(true);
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
  }));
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
