const portfolioScroll = (() => {
  'use strict';

  const { afterResizeSettles } = portfolioTiming;

  function mountScrollDriver() {
    if (typeof window.Lenis !== 'function') {
      window.lenisStart = function () {};
      window.lenisStop = function () {};
      return null;
    }

    var isDesktop = window.innerWidth > 991;
    var rafCallback = null;

    function buildLenisHandler() {
      return new window.Lenis({
        wrapper: document.documentElement,
        content: document.body,
        infinite: false,
        lerp: 0.1,
        smoothWheel: true,
        touchMultiplier: 1.25,
        autoResize: true,
        syncTouch: true
      });
    }

    var lenis = buildLenisHandler();

    function bindInstanceHandler(inst) {
      window.lenis = inst;
      inst.on('scroll', function () {
        if (window.ScrollTrigger) window.ScrollTrigger.update();
      });
      if (rafCallback) window.gsap.ticker.remove(rafCallback);
      rafCallback = function (timeSec) {
        inst.raf(timeSec * 1000);
      };
      window.gsap.ticker.add(rafCallback, false, true);
      window.gsap.ticker.lagSmoothing(0);
    }

    bindInstanceHandler(lenis);

    window.lenisStart = function () { if (window.lenis) window.lenis.start(); };
    window.lenisStop = function () { if (window.lenis) window.lenis.stop(); };

    window.addEventListener('resize', afterResizeSettles(function () {
      var nowDesktop = window.innerWidth > 991;
      if (nowDesktop !== isDesktop) {
        isDesktop = nowDesktop;
        var saved = window.lenis ? window.lenis.scroll : window.scrollY;
        if (window.lenis) window.lenis.destroy();
        lenis = buildLenisHandler();
        bindInstanceHandler(lenis);
        if (saved) lenis.scrollTo(saved, { immediate: true });
        if (window.ScrollTrigger) window.ScrollTrigger.refresh();
      }
    }, 150));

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

    gsap.set(rail, { autoAlpha: 0 });

    function updateSizeHandler() {
      var vh = window.innerHeight;
      var totalH = Math.max(vh, document.documentElement.scrollHeight);
      thumbPct = gsap.utils.clamp(10, 25, (vh / totalH) * 100);
      gsap.set(thumb, { height: thumbPct + '%' });
    }

    function computeOffsetHandler() {
      var vh = window.innerHeight;
      var maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
      var ratio = gsap.utils.clamp(0, 1, window.scrollY / maxScroll);
      var railH = rail.offsetHeight;
      var thumbH = (thumbPct / 100) * railH;
      return ratio * Math.max(0, railH - thumbH);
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
      gsap.to(thumb, {
        y: computeOffsetHandler(),
        duration: 0.3,
        ease: 'power2.out',
        overwrite: 'auto'
      });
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
