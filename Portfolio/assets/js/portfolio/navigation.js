const portfolioNavigation = (() => {
  'use strict';

  function mountHeaderScrollFeedback() {
    var gsap = window.gsap;
    var brand = Array.prototype.slice.call(document.querySelectorAll('[data-portfolio-nav-group="brand"]'));
    var btns = Array.prototype.slice.call(document.querySelectorAll('[data-portfolio-nav-group="btns"]'));
    var targets = brand.concat(btns);
    var campusCard = document.querySelector('.campus-card');
    var touchControlContainer = document.querySelector('[data-portfolio-home-swipe-wrap]');
    var pageTopMarker = document.querySelector('.portfolio-top-marker');

    // Use the top marker to hide the card after scrolling on smaller screens.
    // so accidental touch-scroll nudges do not dismiss controls prematurely, while keeping both sides synced
    if (campusCard || touchControlContainer) {
      function syncHeroCornerControlsHandler() {
        var threshold = window.innerWidth > 991
          ? 1
          : (pageTopMarker && pageTopMarker.offsetHeight ? pageTopMarker.offsetHeight : Math.round(window.innerHeight * 0.1));
        var hidden = window.scrollY > threshold;
        if (campusCard) campusCard.classList.toggle('portfolio-hidden', hidden);
        if (touchControlContainer) touchControlContainer.classList.toggle('portfolio-hidden', hidden);
      }
      window.addEventListener('scroll', syncHeroCornerControlsHandler, { passive: true });
      window.addEventListener('resize', syncHeroCornerControlsHandler, { passive: true });
      syncHeroCornerControlsHandler();
    }

    if (window.innerWidth > 991) {
      if (targets.length) {
        gsap.set(targets, { scale: 1.2 });
        gsap.to(targets, {
          scale: 1,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '.portfolio-top-marker',
            start: 'top top',
            end: 'bottom top',
            scrub: true,
            invalidateOnRefresh: true
          }
        });
      }
    } else {
      if (targets.length) gsap.set(targets, { scale: 1 });
      var navMid = document.querySelector('.navigation-center');
      if (navMid) gsap.set(navMid, { y: '3.5rem' });
    }
  }

  function mountHeaderContrast() {
    var ScrollTrigger = window.ScrollTrigger;
    var navigationElement = document.querySelector('[data-navigation-theme]');
    var targets = Array.prototype.slice.call(document.querySelectorAll('[data-navigation-theme-target]'));
    var horizTrack = document.querySelector('section.photo-journal');
    if (!navigationElement) return;

    var current = navigationElement.getAttribute('data-navigation-theme') || 'dark';
    var PROBE_Y = 44;

    function applyThemeHandler(next) {
      if (!next) return;
      if (navigationElement.dataset.portfolioIkMenuOpen === 'true') return;
      if (next === current && navigationElement.getAttribute('data-navigation-theme') === next) return;
      current = next;
      navigationElement.setAttribute('data-navigation-theme', next);
    }

    function themeFromBackdropHandler() {
      var lum = typeof window.__portfolioBackdropLuminance === 'number' ? window.__portfolioBackdropLuminance : 0.1;
      return lum < 0.45 ? 'light' : 'dark';
    }

    function syncNavThemeHandler() {
      if (navigationElement.dataset.portfolioIkMenuOpen === 'true') return;

      // During Horizontal Gallery background morph (dark navy -> white), follow live WebGL luminance
      if (horizTrack) {
        var hr = horizTrack.getBoundingClientRect();
        if (hr.top <= PROBE_Y && hr.bottom > PROBE_Y) {
          applyThemeHandler(themeFromBackdropHandler());
          return;
        }
      }

      // Pick the innermost/last [data-nav-theme-target] currently behind the navbar center
      var matched = null;
      for (var i = 0; i < targets.length; i++) {
        var r = targets[i].getBoundingClientRect();
        if (r.height > 0 && r.top <= PROBE_Y && r.bottom > PROBE_Y) {
          matched = targets[i];
        }
      }

      if (matched) {
        applyThemeHandler(matched.getAttribute('data-navigation-theme-target') || 'dark');
      } else {
        applyThemeHandler(themeFromBackdropHandler());
      }
    }

    window.__portfolioSyncNavigationTone = syncNavThemeHandler;
    window.addEventListener('scroll', syncNavThemeHandler, { passive: true });
    window.addEventListener('resize', syncNavThemeHandler, { passive: true });
    if (ScrollTrigger) ScrollTrigger.addEventListener('refresh', syncNavThemeHandler);

    syncNavThemeHandler();
    setTimeout(syncNavThemeHandler, 120);
  }

  function mountNavigationPanel() {
    var gsap = window.gsap;
    var containerElement = document.querySelector('[data-navigation-shell]');
    if (!containerElement) return;

    var navTheme = document.querySelector('[data-navigation-theme]');
    var navigationToggle = containerElement.querySelector('[data-navigation-toggle]');
    var menu = containerElement.querySelector('[data-navigation-drawer]');
    if (!navigationToggle || !menu) return;

    // Tell #ik-hamburger-anim that drawer state is authoritatively managed here
    window.__portfolioDrawerManaged = true;

    var navMiddle = document.querySelector('.navigation-center');
    var imgCards = Array.prototype.slice.call(menu.querySelectorAll('[data-portfolio-nav-img]'));
    var links = Array.prototype.slice.call(menu.querySelectorAll('.navigation-drawer-link'));
    var highlights = Array.prototype.slice.call(menu.querySelectorAll('[data-portfolio-nav-link-highlight]'));
    var menuBg = menu.querySelector('.navigation-backdrop');
    var imgCols = Array.prototype.slice.call(menu.querySelectorAll('.header-menu-images-col'));

    var drawerState = {
      open: false,
      panelVisible: false,
      previousTheme: null
    };

    navigationToggle.setAttribute('role', 'button');
    navigationToggle.setAttribute('tabindex', '0');
    navigationToggle.setAttribute('aria-expanded', 'false');
    navigationToggle.setAttribute('aria-label', 'Open navigation menu');

    // Dual-column mouse parallax when drawer is visible
    if (imgCols.length === 2) gsap.set(imgCols, { y: 0 });
    document.addEventListener('mousemove', function (e) {
      if (!drawerState.panelVisible || imgCols.length < 2) return;
      var shift = ((e.clientY / Math.max(1, window.innerHeight)) - 0.5) * 12;
      gsap.to(imgCols[0], { y: -shift + 'rem', duration: 2, ease: 'power2.out', overwrite: 'auto' });
      gsap.to(imgCols[1], { y: shift + 'rem', duration: 2, ease: 'power2.out', overwrite: 'auto' });
    }, { passive: true });

    var sortedImgs = imgCards.slice().sort(function (a, b) {
      var na = parseInt((a.getAttribute('data-portfolio-nav-img') || '0').split('/')[0], 10) || 0;
      var nb = parseInt((b.getAttribute('data-portfolio-nav-img') || '0').split('/')[0], 10) || 0;
      return na - nb;
    });

    gsap.set(menu, { clipPath: 'ellipse(120% 0% at 50% 0%)', display: 'none' });
    gsap.set(sortedImgs, { clipPath: 'ellipse(120% 0% at 50% 0%)', y: 25 });
    gsap.set(links, { clipPath: 'ellipse(30% 0% at 50% 0%)', y: 20 });
    if (menuBg) gsap.set(menuBg, { autoAlpha: 0 });

    var tl = gsap.timeline({
      paused: true,
      onStart: function () {
        if (window.lenisStop) window.lenisStop();
        gsap.set(menu, { display: 'flex' });
        drawerState.panelVisible = true;
      },
      onReverseComplete: function () {
        if (window.lenisStart) window.lenisStart();
        gsap.set(menu, { display: 'none' });
        drawerState.panelVisible = false;
        if (imgCols.length === 2) {
          gsap.to(imgCols, { y: 0, duration: 0.3, ease: 'power2.inOut' });
        }
      }
    });

    tl.to(menu, { clipPath: 'ellipse(120% 100% at 50% 20%)', duration: 0.8, ease: 'power3.out' }, 0);
    tl.to(sortedImgs, { clipPath: 'ellipse(120% 100% at 50% 20%)', y: 0, duration: 0.8, stagger: 0.06, ease: 'power3.out' }, 0.15);
    tl.to(links, { clipPath: 'ellipse(120% 100% at 50% 20%)', y: 0, duration: 0.6, stagger: 0.08, ease: 'back.out(1.2)' }, 0.35);
    if (menuBg) tl.to(menuBg, { autoAlpha: 0.12, duration: 0.6 }, 0.6);

    var currentSvgPaths = menu.querySelectorAll('.header-menu-link-current-svg path');
    if (currentSvgPaths.length) {
      currentSvgPaths.forEach(function (path) {
        var len = path.getTotalLength();
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
      });
      tl.to(currentSvgPaths, { strokeDashoffset: 0, duration: 0.6, stagger: 0.05, ease: 'power2.inOut' }, 0.4);
    }

    if (highlights.length) {
      var bars = [];
      highlights.forEach(function (h) {
        h.style.position = 'relative';
        gsap.set(h, { clipPath: 'inset(0 100% 0 0)', y: 15 });
        var bar = document.createElement('div');
        bar.className = 'high-line-reveal';
        bar.style.cssText =
          'position:absolute;top:0;left:0;width:100%;height:100%;z-index:5;pointer-events:none;' +
          'background-color:var(--color-accent, #00E5FF);transform-origin:right center;';
        h.appendChild(bar);
        gsap.set(bar, { scaleX: 1 });
        bars.push(bar);
      });
      tl.to(highlights, { clipPath: 'inset(0 0% 0 0)', y: 0, duration: 0.7, stagger: 0.04, ease: 'back.out(1.1)' }, 0.5);
      tl.to(bars, { scaleX: 0, duration: 0.6, stagger: 0.05, ease: 'power2.inOut' }, 0.7);
      tl.set(bars, { autoAlpha: 0 }, 1.35);
    }

    function setDrawerVisibility(open) {
      if (drawerState.open === open) return;
      drawerState.open = open;
      var expanded = open ? 'true' : 'false';
      navigationToggle.setAttribute('aria-expanded', expanded);
      navigationToggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
      navigationToggle.classList.toggle('portfolio-ik-ham-open', open);
      menu.classList.toggle('is-open', open);
      menu.setAttribute('data-portfolio-nav-open', expanded);

      if (navTheme) {
        if (open) drawerState.previousTheme = navTheme.getAttribute('data-navigation-theme');
        navTheme.dataset.portfolioIkMenuOpen = expanded;
        if (open) {
          navTheme.setAttribute('data-navigation-theme', 'light');
        } else if (drawerState.previousTheme) {
          navTheme.setAttribute('data-navigation-theme', drawerState.previousTheme);
        }
      }
      if (navMiddle) gsap.to(navMiddle, { opacity: open ? 0 : 1, duration: 0.4, ease: 'power2.out' });
      if (open) tl.timeScale(1).play();
      else tl.timeScale(1.5).reverse();
    }

    function flipDrawerVisibility() { setDrawerVisibility(!drawerState.open); }
    window.closePortfolioNavigation = function () { setDrawerVisibility(false); };

    navigationToggle.addEventListener('click', function (e) {
      e.preventDefault();
      flipDrawerVisibility();
    });
    navigationToggle.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        flipDrawerVisibility();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drawerState.open) setDrawerVisibility(false);
    });
  }

  return {
    mountHeaderScrollFeedback,
    mountHeaderContrast,
    mountNavigationPanel,
  };
})();
