const portfolioScroll = (() => {
  'use strict';

  function mountScrollDriver() {
    if (typeof window.Lenis !== 'function') {
      window.lenisStart = function () {};
      window.lenisStop = function () {};
      return null;
    }

    // The input settings are identical across breakpoints. Recreating Lenis
    // during rotation used to lose the menu lock and replay stale scroll offsets.
    const lenis = window.lenis = new window.Lenis({
      wrapper: document.documentElement,
      content: document.body,
      lerp: 0.14,
      smoothWheel: true,
      touchMultiplier: 1.1,
      syncTouch: true
    });
    lenis.on('scroll', () => window.ScrollTrigger?.update());
    window.gsap.ticker.add(time => lenis.raf(time * 1000), false, true);
    window.gsap.ticker.lagSmoothing(0);
    window.lenisStart = () => lenis.start();
    window.lenisStop = () => lenis.stop();

    return lenis;
  }

  function mountScrollProgress() {
    var rail = document.querySelector('.portfolio-scroll-indicator');
    var thumb = document.querySelector('.portfolio-scroll-indicator-bar');
    if (!rail || !thumb) return;

    var gsap = window.gsap;
    var visible = false;
    var hideTimer = null;
    var thumbPct = 15;
    var maxScroll = 1;
    var travel = 0;
    var moveThumb = gsap.quickTo(thumb, 'y', { duration: 0.25, ease: 'power2.out' });

    gsap.set(rail, { autoAlpha: 0 });

    function updateSizeHandler() {
      var vh = window.innerHeight;
      var totalH = Math.max(vh, document.documentElement.scrollHeight);
      thumbPct = gsap.utils.clamp(10, 25, (vh / totalH) * 100);
      gsap.set(thumb, { height: thumbPct + '%' });
      maxScroll = Math.max(1, totalH - vh);
      var railH = rail.offsetHeight;
      var thumbH = (thumbPct / 100) * railH;
      travel = Math.max(0, railH - thumbH);
    }

    function computeOffsetHandler() {
      var ratio = gsap.utils.clamp(0, 1, window.scrollY / maxScroll);
      return ratio * travel;
    }

    function syncWithoutEasing() {
      updateSizeHandler();
      gsap.set(thumb, { y: computeOffsetHandler() });
    }

    function onScrollHandler() {
      if (!visible) {
        visible = true;
        gsap.to(rail, { autoAlpha: 1, duration: 0.5, overwrite: 'auto' });
      }
      clearTimeout(hideTimer);
      moveThumb(computeOffsetHandler());
      hideTimer = setTimeout(function () {
        visible = false;
        gsap.to(rail, { autoAlpha: 0, duration: 0.5, overwrite: 'auto' });
      }, 500);
    }

    syncWithoutEasing();
    window.addEventListener('scroll', onScrollHandler, { passive: true });
    window.addEventListener('resize', syncWithoutEasing, { passive: true });
  }

  return {
    mountScrollDriver,
    mountScrollProgress,
  };
})();
