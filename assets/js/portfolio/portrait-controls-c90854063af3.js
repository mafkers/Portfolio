const portfolioPortraitControls = (() => {
  'use strict';

  function mountPortraitScroll() {
    var gsap = window.gsap;
    var scrollTrack = document.querySelector('[data-portrait-scroll="track"]');
    if (!scrollTrack) return;

    var tracker = scrollTrack.querySelector('.intro-eyebrow-tracker');
    var imgs = scrollTrack.querySelectorAll('[data-portfolio-hero-anim="img"]');
    var mob1 = scrollTrack.querySelector('[data-portfolio-hero-anim="mob1"]');
    if (!tracker || !imgs.length) return;

    var dur = 0.8;
    gsap.set(imgs, { autoAlpha: 0, y: '1rem' });
    if (mob1) gsap.set(mob1, { clipPath: 'ellipse(110% 110% at 50% 0%)' });

    var tlMob = gsap.timeline({
      scrollTrigger: { trigger: tracker, start: 'top bottom', end: 'center bottom', scrub: true }
    });
    if (mob1) tlMob.to(mob1, { clipPath: 'ellipse(100% 0% at 50% 0%)', duration: dur, ease: 'power3.out' });

    var entrance = gsap.timeline({
      scrollTrigger: { trigger: tracker, start: 'top bottom', end: 'bottom bottom', scrub: true }
    });
    entrance.to(imgs, { autoAlpha: 1, y: 0, duration: dur, ease: 'power3.out' }, 0.3);
  }

  function mountPortraitTouchControl() {
    const control = document.querySelector('[data-portfolio-home-swipe-toggle]');
    if (!control) return;
    const wrap = control.closest('[data-portfolio-home-swipe-wrap]');
    const desktop = matchMedia('(min-width: 992px)');
    let locked = false;
    function setLocked(next) {
      locked = next;
      control.setAttribute('aria-pressed', String(locked));
      wrap.dataset.portfolioIkLocked = String(locked);
      document.documentElement.style.overflow = document.body.style.overflow = locked ? 'hidden' : '';
      if (locked) {
        window.scrollTo(0, 0);
        window.lenisStop?.();
      } else if (!document.querySelector('[data-navigation-toggle][aria-expanded="true"]')) {
        window.lenisStart?.();
      }
    }
    control.setAttribute('aria-pressed', 'false');
    control.addEventListener('click', () => setLocked(!locked));
    document.addEventListener('portfolio:portrait-unavailable', () => { if (locked) setLocked(false); });
    desktop.addEventListener('change', () => { if (desktop.matches && locked) setLocked(false); });
  }

  return {
    mountPortraitScroll,
    mountPortraitTouchControl,
  };
})();
