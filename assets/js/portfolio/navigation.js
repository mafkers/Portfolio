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

    gsap.matchMedia().add({ desktop: '(min-width: 992px)', compact: '(max-width: 991px)' }, context => {
      if (context.conditions.desktop) {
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
    });
  }

  function mountHeaderContrast() {
    var ScrollTrigger = window.ScrollTrigger;
    var navigationElement = document.querySelector('[data-navigation-theme]');
    var targets = Array.prototype.slice.call(document.querySelectorAll('[data-navigation-theme-target]'));
    var horizTrack = document.querySelector('section.photo-journal');
    if (!navigationElement) return;

    var current = navigationElement.getAttribute('data-navigation-theme') || 'dark';
    var PROBE_Y = 44;
    // Case-page theme targets are ordinary full-width document sections, never
    // pinned or transformed. Cache their document coordinates and invalidate
    // on layout changes rather than forcing layout in every scroll frame.
    var casePage = !horizTrack && !!document.querySelector('.showcase-film');
    var targetBounds = null;
    // Home has one moving sticky section; all distant ordinary theme targets
    // can use cached document coordinates. Near the probe, read live bounds
    // so a late layout change cannot alter the exact theme switch.
    var homeCache = !!horizTrack && 'ResizeObserver' in window;
    var homeBounds = null;
    function homeRect(el) {
      if (!homeCache || !window.__portfolioHomeTextReady ||
          el.matches('.technology-and-life') || el.closest('.portfolio-sticky-item')) return el.getBoundingClientRect();
      const y=window.scrollY,h=innerHeight;
      if(!homeBounds)homeBounds=new WeakMap();
      let stored=homeBounds.get(el);
      if(!stored){const r=el.getBoundingClientRect();stored={top:r.top+y,bottom:r.bottom+y,height:r.height};homeBounds.set(el,stored);}
      const r={top:stored.top-y,bottom:stored.bottom-y,height:stored.height};
      return r.top<h*2&&r.bottom>-h*2 ? el.getBoundingClientRect() : r;
    }
    function measureTargets() {
      var y = window.scrollY;
      targetBounds = targets.map(el => {
        var r = el.getBoundingClientRect();
        return { top: r.top + y, bottom: r.bottom + y, height: r.height };
      });
    }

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
        var hr = homeRect(horizTrack);
        if (hr.top <= PROBE_Y && hr.bottom > PROBE_Y) {
          applyThemeHandler(themeFromBackdropHandler());
          return;
        }
      }

      // Pick the innermost/last [data-navigation-theme-target] currently behind the navbar center
      var matched = null;
      if (casePage && !targetBounds) measureTargets();
      var probe = casePage ? window.scrollY + PROBE_Y : PROBE_Y;
      for (var i = 0; i < targets.length; i++) {
        var r = casePage ? targetBounds[i] : homeRect(targets[i]);
        if (r.height > 0 && r.top <= probe && r.bottom > probe) {
          matched = targets[i];
        }
      }

      if (matched) {
        applyThemeHandler(matched.getAttribute('data-navigation-theme-target') || 'dark');
      } else {
        applyThemeHandler(themeFromBackdropHandler());
      }
    }

    var themeFrame = 0;
    function queueThemeHandler() {
      if (!themeFrame) themeFrame = requestAnimationFrame(() => { themeFrame = 0; syncNavThemeHandler(); });
    }
    window.__portfolioSyncNavigationTone = queueThemeHandler;
    window.addEventListener('scroll', queueThemeHandler, { passive: true });
    function invalidateTheme() { targetBounds = null; homeBounds=null; queueThemeHandler(); }
    window.addEventListener('resize', invalidateTheme, { passive: true });
    if (ScrollTrigger) ScrollTrigger.addEventListener('refresh', invalidateTheme);
    if ((casePage || homeCache) && 'ResizeObserver' in window) {
      var observer = new ResizeObserver(invalidateTheme);
      targets.forEach(el => observer.observe(el));
      if(homeCache){observer.observe(document.body);observer.observe(horizTrack);document.querySelectorAll('main section').forEach(el=>observer.observe(el));
        window.addEventListener('portfolio:homeTextReady',invalidateTheme);window.addEventListener('pageshow',invalidateTheme);
      }
      document.fonts?.ready.then(invalidateTheme);
    }
    // First target covers the top of every case page. Wait until the next
    // render opportunity to measure, instead of synchronous startup layout.
    if (casePage && window.scrollY === 0) applyThemeHandler(targets[0]?.getAttribute('data-navigation-theme-target'));
    else queueThemeHandler();
    setTimeout(invalidateTheme, 120);
  }

  function mountNavigationPanel() {
    var gsap = window.gsap;
    var containerElement = document.querySelector('[data-navigation-shell]');
    if (!containerElement) return;

    var navTheme = document.querySelector('[data-navigation-theme]');
    var navigationToggle = containerElement.querySelector('[data-navigation-toggle]');
    var menu = containerElement.querySelector('[data-navigation-drawer]');
    if (!navigationToggle || !menu) return;

    navigationToggle.setAttribute('aria-label', 'Open navigation menu');
    navigationToggle.setAttribute('aria-expanded', 'false');
    navigationToggle.addEventListener('mouseenter', () => navigationToggle.classList.add('portfolio-ik-ham-hover'));
    navigationToggle.addEventListener('mouseleave', () => navigationToggle.classList.remove('portfolio-ik-ham-hover'));

    if (!gsap || !window.ScrollTrigger) {
      const show = open => {
        navigationToggle.setAttribute('aria-expanded', String(open));
        navigationToggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
        navigationToggle.classList.toggle('portfolio-ik-ham-open', open);
        menu.style.display = open ? 'flex' : 'none';
        menu.classList.toggle('is-open', open);
      };
      navigationToggle.addEventListener('click', () => show(menu.style.display !== 'flex'));
      document.addEventListener('keydown', event => { if (event.key === 'Escape') show(false); });
      return;
    }

    var navMiddle = document.querySelector('.navigation-center');
    var imgCols = Array.prototype.slice.call(menu.querySelectorAll('.header-menu-images-col'));

    var drawerState = {
      open: false,
      panelVisible: false,
      previousTheme: null
    };

    // Dual-column mouse parallax when drawer is visible
    document.addEventListener('mousemove', function (e) {
      if (!drawerState.panelVisible || imgCols.length < 2) return;
      var shift = ((e.clientY / Math.max(1, window.innerHeight)) - 0.5) * 12;
      gsap.to(imgCols[0], { y: -shift + 'rem', duration: 2, ease: 'power2.out', overwrite: 'auto' });
      gsap.to(imgCols[1], { y: shift + 'rem', duration: 2, ease: 'power2.out', overwrite: 'auto' });
    }, { passive: true });

    // Building the drawer measures every offscreen photo and link. Wait for
    // intent, with a synchronous path for keyboard and immediate touch input.
    let tl;
    function prepareDrawer() {
      if (tl) return;
      const imgCards = Array.from(menu.querySelectorAll('[data-portfolio-nav-img]'));
      const links = Array.from(menu.querySelectorAll('.navigation-drawer-link'));
      const menuBg = menu.querySelector('.navigation-backdrop');
      if (imgCols.length === 2) gsap.set(imgCols, { y: 0 });
      var sortedImgs = imgCards.slice().sort(function (a, b) {
        var na = parseInt((a.getAttribute('data-portfolio-nav-img') || '0').split('/')[0], 10) || 0;
        var nb = parseInt((b.getAttribute('data-portfolio-nav-img') || '0').split('/')[0], 10) || 0;
        return na - nb;
      });

      gsap.set(menu, { clipPath: 'ellipse(120% 0% at 50% 0%)', display: 'none' });
      gsap.set(sortedImgs, { clipPath: 'ellipse(120% 0% at 50% 0%)', y: 25 });
      gsap.set(links, { clipPath: 'ellipse(30% 0% at 50% 0%)', y: 20 });
      if (menuBg) gsap.set(menuBg, { autoAlpha: 0 });

      tl = gsap.timeline({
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
    }
    navigationToggle.addEventListener('pointerenter', prepareDrawer, { once: true });
    navigationToggle.addEventListener('focus', prepareDrawer, { once: true });

    function setDrawerVisibility(open) {
      if (drawerState.open === open) return;
      prepareDrawer();
      drawerState.open = open;
      var expanded = open ? 'true' : 'false';
      navigationToggle.setAttribute('aria-expanded', expanded);
      navigationToggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
      navigationToggle.classList.toggle('portfolio-ik-ham-open', open);
      menu.classList.toggle('is-open', open);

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
