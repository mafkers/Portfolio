(() => {
  const stage = document.querySelector('.showcase-film');
  const media = stage.querySelector('.stage-media');
  const key = document.body.classList[0];
  const reduced = portfolioMotion.reduced;
  const animate = !reduced.matches && window.gsap && window.ScrollTrigger;
  const peel = stage.querySelector('.peel');
  if (peel) {
    const layer = media.querySelector('.circuit-peek, .pitch-reveal');
    const isBot = key === 'autonav';
    const extents = { x: 50, y: 50 };
    let locked = false;
    const set = (x, y, r) => {
      media.classList.toggle('inspecting', r > 0.01);
      layer.style.setProperty('--x', x + '%');
      layer.style.setProperty('--y', y + '%');
      layer.style.setProperty('--lens', r + '%');
    };
    const paint = () => {
      if (!animate) {
        set(50, 50, locked ? 160 : 0);
        return;
      }
      gsap.to(extents, {
        radius: locked ? 158 : 0,
        duration: 0.94,
        ease: 'power3.inOut',
        overwrite: 'auto',
        onUpdate: () => set(extents.x, extents.y, extents.radius),
      });
    };
    extents.radius = 0;
    peel.addEventListener('click', () => {
      locked = !locked;
      peel.setAttribute('aria-pressed', locked);
      peel.setAttribute(
        'aria-label',
        locked ? (isBot ? 'Show robot' : 'Show cover') : isBot ? 'Show diagram' : 'Show presentation',
      );
      paint();
    });

  }
  if (!animate) return;
  if ('IntersectionObserver' in window)
    new IntersectionObserver(([entry]) => {
      stage.classList.toggle('away', !entry.isIntersecting);
    }).observe(stage);
  // Keep the material moving on both scroll directions, after the initial reveal.
  const story = document.querySelector('#story');
  gsap.fromTo(
    story.querySelector('h1'),
    { yPercent: 13 },
    {
      yPercent: 0,
      ease: 'none',
      scrollTrigger: { trigger: story, start: 'top bottom', end: 'top 35%', scrub: 0.38 },
    },
  );
  const detail = document.querySelector('main section:nth-of-type(3)');
  const heading = detail.querySelector('h2');
  if (heading)
    gsap.fromTo(
      heading,
      { '--drift': key === 'flofanesia' ? '3%' : '-3%' },
      {
        '--drift': '0%',
        ease: 'none',
        scrollTrigger: { trigger: detail, start: 'top bottom', end: 'top 28%', scrub: 0.44 },
      },
    );

  const offset = 5;
  // The still recedes inside the notched frame as the story reaches the viewport.
  const cut = (x, y) =>
    'polygon(' +
    [
      [x, y],
      [100 - x, y],
      [100 - x, 100 - y * 1.5],
      [100 - x * 1.8, 100 - y * 1.5],
      [100 - x * 2.4, 100 - y],
      [x, 100 - y],
    ]
      .map((p) => p.join('% ') + '%')
      .join(',') +
    ')';
  const masks = {
    autonav: [cut(0, 0), cut(offset, offset * 1.35)],
    flofanesia: ['ellipse(89% 86% at 50% 50%)', 'ellipse(48% 42% at 50% 50%)'],
    'class-facilitator': ['inset(0% 0% 0% round 0%)', 'inset(7% 6% 9% round 0% 0% 12% 0%)'],
    'cybersecurity-intern': ['ellipse(95% 90% at 50% 50%)', 'ellipse(52% 16% at 50% 50%)'],
    'penetration-tester': ['inset(0% 0% round 0px)', 'inset(8% 0% round 42px 42px 0 0)'],
    'virtual-reality': ['inset(0% 0%)', 'inset(21% 0%)'],
  };
  const mask = masks[key];
  if (mask)
    gsap.fromTo(
      media,
      { clipPath: mask[0] },
      {
        clipPath: mask[1],
        ease: 'none',
        scrollTrigger: { trigger: stage, start: 'top top', end: 'bottom 42%', scrub: 0.46 },
      },
    );
  if (peel)
    gsap.to('.stage-tools', {
      y: 20,
      opacity: 0,
      ease: 'none',
      scrollTrigger: { trigger: stage, start: 'top top', end: 'bottom 84%', scrub: true },
      onUpdate: function () {
        this.targets()[0].style.visibility = this.progress() > 0.98 ? 'hidden' : 'visible';
      },
    });
  const scene = gsap.timeline({ defaults: { duration: 1.5, ease: 'power4.inOut' } });
  if (key === 'penetration-tester') {
    // Leave the sheet’s translate and scale free for the hover transition.
    scene.fromTo(
      '.sheet',
      { '--turn': (i) => (3 - i) * 9.4 + 'deg', '--lift': '110%', opacity: 0 },
      { '--turn': '0deg', '--lift': '0%', opacity: 1, stagger: { each: 0.065, from: 'center' } },
      0,
    );
    gsap.to('.paper-fan', {
      '--spread': '-5.8deg',
      ease: 'none',
      scrollTrigger: { trigger: stage, start: 'top top', end: 'bottom 30%', scrub: 0.48 },
    });
    const fan = stage.querySelector('.paper-fan');
    const shift = gsap.quickTo(fan, 'xPercent', { duration: 0.85, ease: 'power3.out' });
    media.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') shift((0.5 - e.clientX / innerWidth) * 12);
    }, { passive: true });
    media.addEventListener('pointerleave', () => shift(0));
  }
  if (key === 'class-facilitator') {
    scene.from('.lecture figure', { clipPath: 'inset(49.9% 42% 49.9% 42% round 42px)', duration: 1.6 }, 0);
    gsap.fromTo(
      '.lecture img',
      { scale: 1.12 },
      {
        scale: 1.015,
        ease: 'none',
        scrollTrigger: { trigger: stage, start: 'top top', end: 'bottom 25%', scrub: 0.5 },
      },
    );
  }
  if (peel)
    scene.from(
      '.stage-tools>*',
      { y: 42, opacity: 0, stagger: 0.08, duration: 0.64, ease: 'power3.out' },
      0.66,
    );
  portfolioSections.mountRepeatingHeadlines();
})();
