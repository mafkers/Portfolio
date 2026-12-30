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
      // Let touch scrolling run on the browser's native
      // compositor instead of reproducing touch inertia on the JS thread.
      // Desktop wheel smoothing and every scroll-driven effect remain intact.
      syncTouch: false
    });
    // Native scroll events already drive ScrollTrigger. Do not force a
    // second update for the same scroll position through the Lenis emitter.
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
    var compact=matchMedia('(max-width:479px)');
    var enabled=!compact.matches;
    var hideTimer = null;
    var thumbPct = 15;
    var maxScroll = 1;
    var travel = 0;
    // Preserve the fade clock even while CSS hides the rail at 479px.
    // No hidden thumb layout or DOM writes; rotate back with the same opacity.
    var fade = {opacity:0};
    var moveThumb = enabled ? makeThumb() : null;
    function makeThumb() { return gsap.quickTo(thumb, 'y', { duration: 0.25, ease: 'power2.out' }); }

    function paintRail() {
      if(!enabled)return;
      rail.style.opacity=fade.opacity;
      rail.style.visibility=fade.opacity>0?'visible':'hidden';
    }
    function fadeRail(value){
      gsap.to(fade,{opacity:value,duration:0.5,overwrite:'auto',onUpdate:paintRail});
    }
    paintRail();

    function updateSizeHandler() {
      var vh = window.innerHeight;
      var totalH = Math.max(vh, document.documentElement.scrollHeight);
      thumbPct = gsap.utils.clamp(10, 25, (vh / totalH) * 100);
      maxScroll = Math.max(1, totalH - vh);
      var railH = rail.offsetHeight;
      var thumbH = (thumbPct / 100) * railH;
      travel = Math.max(0, railH - thumbH);
      gsap.set(thumb, { height: thumbPct + '%' });
    }

    function computeOffsetHandler() {
      var ratio = gsap.utils.clamp(0, 1, window.scrollY / maxScroll);
      return ratio * travel;
    }

    function syncWithoutEasing() {
      if(!enabled)return;
      updateSizeHandler();
      gsap.set(thumb, { y: computeOffsetHandler() });
    }

    function onScrollHandler() {
      if (!visible) {
        visible = true;
        fadeRail(1);
      }
      clearTimeout(hideTimer);
      if(enabled)moveThumb(computeOffsetHandler());
      hideTimer = setTimeout(function () {
        visible = false;
        fadeRail(0);
      }, 500);
    }

    function syncVisibility(){
      const next=!compact.matches;if(next===enabled)return;enabled=next;
      if(!enabled){gsap.killTweensOf(thumb);moveThumb=null;}
      else {moveThumb=makeThumb();syncWithoutEasing();paintRail();}
    }
    if(compact.addEventListener) compact.addEventListener('change',syncVisibility);
    else compact.addListener?.(syncVisibility);
    syncWithoutEasing();
    window.addEventListener('scroll', onScrollHandler, { passive: true });
    window.addEventListener('resize', () => { syncVisibility(); syncWithoutEasing(); }, { passive: true });
  }

  return {
    mountScrollDriver,
    mountScrollProgress,
  };
})();
