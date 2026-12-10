const portfolioTypeMotion = (() => {
  'use strict';

  const { desktopWidth, afterResizeSettles } = portfolioTiming;

  const revealColors = {
    lime: 'var(--color-accent, #00E5FF)',
    'lime-off': 'var(--portfolio-color-lime-off, #0284C7)',
    'dark-green': 'var(--portfolio-color-dark-green, #0F172A)',
    'dark-green-tint-1': 'var(--portfolio-color-dark-green-tint-1, #1E293B)',
    black: 'var(--color-ink, #080D1A)',
    white: 'var(--color-paper, #F4F7FB)'
  };

  function mountTextReflow() {
    var SplitText = window.SplitText;
    if (!SplitText) return;

    function splitAllHandler() {
      var isDesktop = window.innerWidth >= desktopWidth;
      document.querySelectorAll('[data-text-split]').forEach(function (targetElement) {
        var raw = (targetElement.getAttribute('data-text-split') || 'lines,words,chars').trim();
        var isLinesOnly = raw === 'lines';
        // Avoid frozen line-break orphans on tablet/mobile where line wipes do not run
        if (isLinesOnly && !isDesktop) {
          if (targetElement.__portfolioTextSplit) {
            try { targetElement.__portfolioTextSplit.revert(); } catch (e) {}
            targetElement.__portfolioTextSplit = null;
          }
          return;
        }
        if (targetElement.__portfolioTextSplit) return;
        var types = raw.replace(/,/g, ', ').trim();
        try {
          targetElement.__portfolioTextSplit = SplitText.create(targetElement, {
            type: types,
            tag: 'span',
            linesClass: 'text-split-line',
            wordsClass: 'text-split-word',
            charsClass: 'text-split-letter',
            aria: 'auto'
          });
        } catch (e) {
          // Fallback silently if an element cannot be split
        }
      });
    }

    splitAllHandler();

    var previousWidth = window.innerWidth;
    window.addEventListener('resize', afterResizeSettles(function () {
      if (Math.abs(window.innerWidth - previousWidth) < 40) return;
      previousWidth = window.innerWidth;
      var isDesktop = window.innerWidth >= desktopWidth;
      document.querySelectorAll('[data-text-split="lines"]').forEach(function (targetElement) {
        if (!targetElement.__portfolioTextSplit) return;
        if (!isDesktop) {
          try { targetElement.__portfolioTextSplit.revert(); } catch (e) {}
          targetElement.__portfolioTextSplit = null;
        }
      });
    }, 180));
  }

  function mountHighlightTransitions() {
    if (window.innerWidth < desktopWidth) return;
    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;

    document.querySelectorAll('[data-portfolio-anim-high]').forEach(function (targetElement) {
      if (targetElement.dataset.portfolioIkHighInit) return;
      targetElement.dataset.portfolioIkHighInit = '1';

      var spec = (targetElement.getAttribute('data-portfolio-anim-high') || 'right, lime, 0')
        .split(',')
        .map(function (s) { return s.trim(); });
      var dir = spec[0] === 'left' ? 'left' : 'right';
      var colorKey = spec[1] || 'lime';
      var delaySec = (parseFloat(spec[2] || '0') || 0) / 1000;
      var barColor = revealColors[colorKey] || revealColors.lime;

      var lines = targetElement.querySelectorAll('.text-split-line');
      if (!lines.length) return;

      var tl = gsap.timeline({ paused: true, delay: delaySec });
      var lineDur = 0.6;
      var barDur = 0.6;
      var stagger = 0.15;

      lines.forEach(function (line, i) {
        line.style.position = 'relative';
        gsap.set(line, {
          clipPath: dir === 'right' ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)',
          autoAlpha: 1
        });

        var bar = document.createElement('div');
        bar.className = 'high-line-reveal';
        bar.style.cssText =
          'position:absolute;top:0;left:0;width:100%;height:100%;z-index:5;pointer-events:none;' +
          'background-color:' + barColor + ';' +
          'transform-origin:' + (dir === 'right' ? 'right center' : 'left center') + ';';
        line.appendChild(bar);
        gsap.set(bar, { scaleX: 1 });

        var tAt = i * stagger;
        tl.to(line, {
          clipPath: dir === 'right' ? 'inset(0 0% 0 0)' : 'inset(0 0 0 0%)',
          duration: lineDur,
          ease: 'power2.out'
        }, tAt);
        tl.set(line, { clearProps: 'clipPath' }, tAt + lineDur);
        tl.to(bar, {
          scaleX: 0,
          duration: barDur,
          ease: 'power2.inOut'
        }, tAt + lineDur * 0.5);
        tl.set(bar, { autoAlpha: 0 }, tAt + lineDur * 0.5 + barDur);
      });

      if (targetElement.closest('[data-portfolio-hero-animation-container]')) {
        tl.play();
      } else {
        ScrollTrigger.create({
          trigger: targetElement,
          start: 'top 90%',
          once: true,
          onEnter: function () { tl.play(); }
        });
      }
    });
  }

  function mountMaskedText() {
    if (window.innerWidth < desktopWidth) return;
    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;

    document.querySelectorAll('[data-portfolio-oval-scroll]').forEach(function (targetElement) {
      if (targetElement.dataset.portfolioIkOvalInit) return;
      targetElement.dataset.portfolioIkOvalInit = '1';

      var dir = targetElement.getAttribute('data-portfolio-oval-scroll') || 'top';
      var lines = targetElement.querySelectorAll('.text-split-line');
      if (!lines.length) return;

      lines.forEach(function (line) {
        if (line.parentElement && line.parentElement.classList.contains('portfolio-oval-line-clip-wrap')) return;
        var containerElement = document.createElement('div');
        containerElement.className = 'portfolio-oval-line-clip-wrap';
        line.parentNode.insertBefore(containerElement, line);
        containerElement.appendChild(line);
      });

      var wraps = Array.prototype.slice.call(targetElement.querySelectorAll('.portfolio-oval-line-clip-wrap'));
      if (!wraps.length) return;

      var outer = document.createElement('div');
      outer.className = 'portfolio-oval-outer-wrapper';
      outer.style.overflow = 'clip';
      wraps[0].parentNode.insertBefore(outer, wraps[0]);
      wraps.forEach(function (w) { outer.appendChild(w); });

      var isTop = dir === 'top';
      wraps.forEach(function (w) {
        var line = w.querySelector('.text-split-line');
        var chars = line ? line.querySelectorAll('.text-split-letter') : [];
        gsap.set(w, { clipPath: isTop ? 'ellipse(20% 0% at 50% 0%)' : 'ellipse(20% 0% at 50% 100%)' });
        if (line) gsap.set(line, { y: isTop ? '-40%' : '40%' });
        if (chars.length) gsap.set(chars, { y: isTop ? '-40%' : '40%' });
      });

      var stag = 0.15;
      var tl = gsap.timeline({
        paused: true,
        onComplete: function () {
          // Clear clipPath & overflow clip after reveal so Gloock serif overhangs (e.g. 'S') never get sliced
          gsap.set(wraps, { clearProps: 'clipPath' });
          outer.style.overflow = 'visible';
        }
      });
      tl.to(wraps, {
        clipPath: isTop ? 'ellipse(115% 130% at 50% 0%)' : 'ellipse(115% 130% at 50% 100%)',
        duration: 1.5,
        ease: 'power2.inOut',
        stagger: stag
      }, 0);

      wraps.forEach(function (w, idx) {
        var line = w.querySelector('.text-split-line');
        var chars = line ? line.querySelectorAll('.text-split-letter') : [];
        if (line) {
          tl.to(line, { y: '0%', duration: 1.5, ease: 'power2.inOut' }, stag + 0.1 * idx);
        }
        if (chars.length) {
          tl.to(chars, {
            y: '0%',
            duration: 1.5,
            ease: 'power2.inOut',
            stagger: { amount: 0.015 * chars.length, from: 'center' }
          }, stag * idx);
        }
      });

      ScrollTrigger.create({
        trigger: targetElement,
        start: 'top 95%',
        once: true,
        onEnter: function () { tl.play(); }
      });
    });
  }

  function mountTextHover() {
    if (window.innerWidth < desktopWidth) return;
    var gsap = window.gsap;

    document.querySelectorAll('[data-portfolio-anim="text-hover"]').forEach(function (targetElement) {
      if (targetElement.dataset.portfolioIkHoverInit) return;
      targetElement.dataset.portfolioIkHoverInit = '1';

      var isNavLink = targetElement.classList.contains('navigation-drawer-link');
      function shiftYHandler() {
        if (isNavLink) return window.innerWidth < 480 ? '-4.3rem' : '-5.25rem';
        return '-100%';
      }

      var lines = targetElement.querySelectorAll('.text-split-line');
      if (lines.length) {
        lines.forEach(function (line) {
          var chars = line.querySelectorAll('.text-split-letter');
          if (!chars.length) return;
          targetElement.addEventListener('mouseenter', function () {
            gsap.to(chars, { y: shiftYHandler(), duration: 0.6, stagger: 0.02, ease: 'power3.out', overwrite: true });
          });
          targetElement.addEventListener('mouseleave', function () {
            gsap.to(chars, { y: 0, duration: 0.6, stagger: 0.02, ease: 'power3.out', overwrite: true });
          });
        });
      } else {
        var chars = targetElement.querySelectorAll('.text-split-letter');
        if (!chars.length) return;
        targetElement.addEventListener('mouseenter', function () {
          gsap.to(chars, { y: shiftYHandler(), duration: 0.6, stagger: 0.02, ease: 'power3.out', overwrite: true });
        });
        targetElement.addEventListener('mouseleave', function () {
          gsap.to(chars, { y: 0, duration: 0.6, stagger: 0.02, ease: 'power3.out', overwrite: true });
        });
      }
    });
  }

  return {
    mountTextReflow,
    mountHighlightTransitions,
    mountMaskedText,
    mountTextHover,
  };
})();
