(() => {
  'use strict';

  const { whenFontsAreReady, whenDocumentIsReady, whenNear } = portfolioTiming;
  const {
    mountScrollDriver,
    mountScrollProgress,
  } = portfolioScroll;
  const {
    mountContourCanvas,
    mountContourColorTransitions,
  } = portfolioContours;
  const { mountTextReflow } = portfolioTypeMotion;
  const {
    mountHeaderScrollFeedback,
    mountHeaderContrast,
    mountNavigationPanel,
  } = portfolioNavigation;
  const {
    mountPortraitScroll,
    mountPortraitTouchControl,
  } = portfolioPortraitControls;
  const {
    mountJournalTrack,
    mountToolkitMotion,
    mountRepeatingHeadlines,
    mountContactCards,
  } = portfolioSections;

  function mountPortfolio() {
    if (!window.gsap || !window.ScrollTrigger) return mountNavigationPanel();
    window.gsap.registerPlugin(window.ScrollTrigger);
    if (window.SplitText) window.gsap.registerPlugin(window.SplitText);

    const deferContours = window.portfolioHome.away;
    mountScrollDriver();
    let contours = deferContours ? null : mountContourCanvas();
    mountScrollProgress();
    mountNavigationPanel();
    mountHeaderScrollFeedback();
    mountHeaderContrast();
    mountPortraitTouchControl();
    whenNear('[data-technology-life], [data-contact-section]', mountToolkitMotion);
    mountRepeatingHeadlines();
    whenNear('[data-portfolio-social-callout]', mountContactCards);

    if (deferContours) {
      // No hidden hero, journal or footer setup during the return wipe.
      whenFontsAreReady(() => {
        portfolioTypeMotion.prepareSections(section => {
          if (section.matches('[data-photo-journal]')) mountJournalTrack();
          if (section.matches('.portfolio-home-marquee')) mountPortraitScroll();
        });
      });
      const enableBackground = () => {
        if (contours) return;
        contours = mountContourCanvas();
        mountContourColorTransitions(contours);
      };
      whenNear('[data-portfolio-gl-change-track], [data-contact-section]', enableBackground, 450);
      return;
    }

    whenFontsAreReady(() => {
      if ('IntersectionObserver' in window && 'ResizeObserver' in window) {
        portfolioTypeMotion.prepareHomeSections(section => {
          if (section.matches('[data-photo-journal]')) mountJournalTrack();
        });
      } else {
        mountTextReflow();
        mountJournalTrack();
        requestAnimationFrame(()=>{window.__portfolioHomeTextReady=true;window.dispatchEvent(new Event("portfolio:homeTextReady"));});
      }
      mountPortraitScroll();
      mountContourColorTransitions(contours);
      window.ScrollTrigger.refresh();
    });
  }

  whenDocumentIsReady(mountPortfolio);
})();
