(() => {
  'use strict';

  const { whenFontsAreReady, whenDocumentIsReady } = portfolioTiming;
  const {
    mountScrollDriver,
    mountScrollProgress,
  } = portfolioScroll;
  const {
    mountContourCanvas,
    mountContourColorTransitions,
  } = portfolioContours;
  const {
    mountTextReflow,
    mountHighlightTransitions,
    mountMaskedText,
    mountTextHover,
  } = portfolioTypeMotion;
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
    mountProjectCards,
  } = portfolioSections;

  function mountPortfolio() {
    if (!window.gsap || !window.ScrollTrigger) return;
    window.gsap.registerPlugin(window.ScrollTrigger);
    if (window.SplitText) window.gsap.registerPlugin(window.SplitText);

    try { history.scrollRestoration = 'manual'; } catch (error) { /* Some browsers disallow this. */ }

    mountScrollDriver();
    const contours = mountContourCanvas();
    mountScrollProgress();
    mountNavigationPanel();
    mountHeaderScrollFeedback();
    mountHeaderContrast();
    mountPortraitTouchControl();
    mountToolkitMotion();
    mountRepeatingHeadlines();
    mountContactCards();
    mountProjectCards();

    whenFontsAreReady(() => {
      mountTextReflow();
      mountPortraitScroll();
      mountJournalTrack();
      mountContourColorTransitions(contours);
      mountMaskedText();
      mountHighlightTransitions();
      mountTextHover();

      window.ScrollTrigger.refresh();
      setTimeout(() => window.ScrollTrigger.refresh(), 500);
    });
  }

  whenDocumentIsReady(mountPortfolio);
})();
