const portfolioPortraitControls = (() => {
  'use strict';

  function mountPortraitScroll() {
    var gsap = window.gsap;
    var scrollTrack = document.querySelector('[data-portrait-scroll="track"]');
    if (!scrollTrack) return;

    var tracker = scrollTrack.querySelector('.intro-eyebrow-tracker');
    var msgChars = scrollTrack.querySelector('[data-portfolio-hero-anim="msg"]');
    msgChars = msgChars ? msgChars.querySelectorAll('.text-split-letter') : null;
    var imgs = scrollTrack.querySelectorAll('[data-portfolio-hero-anim="img"]');
    var mob1 = scrollTrack.querySelector('[data-portfolio-hero-anim="mob1"]');
    var mob2 = scrollTrack.querySelector('[data-portfolio-hero-anim="mob2"]');
    var mob2Chars = mob2 ? mob2.querySelectorAll('.text-split-letter') : null;
    if (!tracker || !msgChars || !imgs.length) return;

    var dur = 0.8;
    gsap.set(msgChars, { y: '100%' });
    gsap.set(imgs, { autoAlpha: 0, y: '1rem' });
    if (mob1) gsap.set(mob1, { clipPath: 'ellipse(110% 110% at 50% 0%)' });
    if (mob2Chars && mob2Chars.length) gsap.set(mob2Chars, { y: '0%' });

    var tlMob = gsap.timeline({
      scrollTrigger: { trigger: tracker, start: 'top bottom', end: 'center bottom', scrub: true }
    });
    if (mob1) tlMob.to(mob1, { clipPath: 'ellipse(100% 0% at 50% 0%)', duration: dur, ease: 'power3.out' });
    if (mob2Chars && mob2Chars.length) {
      tlMob.to(mob2Chars, { y: '-100%', duration: dur, stagger: 0.02, ease: 'power3.out' }, '<');
    }

    gsap.timeline({
      scrollTrigger: { trigger: tracker, start: 'top bottom', end: 'bottom bottom', scrub: true }
    })
      .to(msgChars, { y: '0%', duration: dur, stagger: 0.02, ease: 'power3.out' })
      .to(imgs, { autoAlpha: 1, y: 0, duration: dur, ease: 'power3.out' }, '<0.3');
  }

  function mountPortraitTouchControl() {
    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;

    var controlElement = document.querySelector('[data-portfolio-home-swipe-toggle]');
    if (!controlElement || controlElement.dataset.portfolioIkLockBound) return;
    controlElement.dataset.portfolioIkLockBound = '1';

    var containerElement = document.querySelector('[data-portfolio-home-swipe-wrap]');
    // Only bind click handler if inline mobile lock fallback isn't already managing it
    if (!controlElement.dataset.portfolioIkLockFixed) {
      var iconUnlocked = controlElement.querySelector('.action-motion-wrap.portfolio-is-unlocked');
      var iconLocked = controlElement.querySelector('.action-motion-wrap.portfolio-is-locked');
      var descUnlocked = document.querySelector('[data-portfolio-home-swipe-desc="unlocked"]');
      var descLocked = document.querySelector('[data-portfolio-home-swipe-desc="locked"]');
      var txtUnlocked = descUnlocked ? descUnlocked.querySelector('.portfolio-text-eyebrow') : null;
      var txtLocked = descLocked ? descLocked.querySelector('.portfolio-text-eyebrow') : null;
      var locked = false;

      controlElement.setAttribute('role', 'switch');
      controlElement.setAttribute('aria-pressed', 'false');
      controlElement.setAttribute('data-portfolio-scroll-disabled', 'false');
      if (containerElement) containerElement.setAttribute('data-portfolio-ik-locked', 'false');
      if (iconUnlocked) iconUnlocked.style.display = 'flex';
      if (iconLocked) iconLocked.style.display = 'none';
      if (txtUnlocked) gsap.set(txtUnlocked, { y: '0%' });
      if (txtLocked) gsap.set(txtLocked, { y: '100%' });

      function setLocked(next) {
        locked = next;
        if (locked) {
          if (window.lenisStop) window.lenisStop();
          if (window.lenis && window.lenis.scrollTo) window.lenis.scrollTo(0, { duration: 0 });
          controlElement.setAttribute('aria-pressed', 'true');
          controlElement.setAttribute('data-portfolio-scroll-disabled', 'true');
          if (containerElement) containerElement.setAttribute('data-portfolio-ik-locked', 'true');
          if (iconUnlocked) iconUnlocked.style.display = 'none';
          if (iconLocked) iconLocked.style.display = 'flex';
          if (txtUnlocked) gsap.to(txtUnlocked, { y: '100%', duration: 0.3, ease: 'power2.out' });
          if (txtLocked) gsap.to(txtLocked, { y: '0%', duration: 0.3, ease: 'power2.out' });
        } else {
          if (window.lenisStart) window.lenisStart();
          controlElement.setAttribute('aria-pressed', 'false');
          controlElement.setAttribute('data-portfolio-scroll-disabled', 'false');
          if (containerElement) containerElement.setAttribute('data-portfolio-ik-locked', 'false');
          if (iconUnlocked) iconUnlocked.style.display = 'flex';
          if (iconLocked) iconLocked.style.display = 'none';
          if (txtLocked) gsap.to(txtLocked, { y: '100%', duration: 0.3, ease: 'power2.out' });
          if (txtUnlocked) gsap.to(txtUnlocked, { y: '0%', duration: 0.3, ease: 'power2.out' });
        }
      }

      controlElement.addEventListener('click', function (e) {
        e.preventDefault();
        setLocked(!locked);
      });
      document.addEventListener('portfolio:portrait-unavailable', function () {
        if (locked) setLocked(false);
      });
    }

    // Visibility toggling on scroll is synced with COLLEGE card in initNavScaleAndCollegeCard()
  }

  return {
    mountPortraitScroll,
    mountPortraitTouchControl,
  };
})();
