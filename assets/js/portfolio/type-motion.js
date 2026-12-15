const portfolioTypeMotion = (() => {
  'use strict';

  const { desktopWidth } = portfolioTiming;

  const revealColors = {
    lime: 'var(--color-accent, #00E5FF)',
    'lime-off': 'var(--portfolio-color-lime-off, #0284C7)',
    'dark-green': 'var(--portfolio-color-dark-green, #0F172A)',
    'dark-green-tint-1': 'var(--portfolio-color-dark-green-tint-1, #1E293B)',
    black: 'var(--color-ink, #080D1A)',
    white: 'var(--color-paper, #F4F7FB)'
  };

  // Character rolls survive viewport changes. Desktop-only line masks must
  // release their DOM and triggers together when the layout becomes compact.
  function mountTextReflow(scope = document) {
    if (!window.SplitText) return;
    const split = el => SplitText.create(el, {
      type: el.dataset.textSplit,
      tag: 'span',
      linesClass: 'text-split-line',
      charsClass: 'text-split-letter',
      aria: 'auto'
    });
    scope.querySelectorAll('[data-text-split*="chars"]').forEach(split);
    mountTextHover(scope);
    const lines = scope.querySelectorAll('[data-text-split="lines"]');
    if (!lines.length && !scope.querySelector('[data-portfolio-anim-high]')) return;

    const desktop = window.gsap.matchMedia();
    desktop.add('(min-width: ' + desktopWidth + 'px)', () => {
      const splits = Array.from(lines, split);
      mountMaskedText(scope);
      mountHighlightTransitions(scope);
      return () => {
        splits.forEach(instance => instance.revert());
        scope.querySelectorAll('[data-text-split="lines,chars"] .high-line-reveal')
          .forEach(bar => bar.remove());
      };
    });
  }

  function mountHighlightTransitions(scope = document) {
    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;

    scope.querySelectorAll('[data-portfolio-anim-high]').forEach(function (targetElement) {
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

  function mountMaskedText(scope = document) {
    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;

    scope.querySelectorAll('[data-portfolio-oval-scroll]').forEach(function (targetElement) {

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

  function mountTextHover(scope = document) {
    var gsap = window.gsap;

    scope.querySelectorAll('[data-portfolio-anim="text-hover"]').forEach(function (targetElement) {

      const chars = targetElement.querySelectorAll('.text-split-letter');
      if (!chars.length) return;
      const link = targetElement.classList.contains('navigation-drawer-link');
      const roll = y => gsap.to(chars, { y, duration: 0.6, stagger: 0.02, ease: 'power3.out', overwrite: true });
      targetElement.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse' && innerWidth >= desktopWidth) roll(link ? '-5.25rem' : '-100%');
      });
      targetElement.addEventListener('pointerleave', event => {
        if (event.pointerType === 'mouse') roll(0);
      });
    });
  }

  // Split only the spread approaching the viewport. Measuring every offscreen
  // line at once forces repeated layout during the navigation animation.
  function prepareSections(onPrepare) {
    const roots = new Set();
    for (const el of document.querySelectorAll('[data-text-split], .portfolio-home-marquee')) {
      const root = el.closest('section, footer, .site-navigation');
      if (!root) continue;
      // These two sets of line wipes have already passed at a Work landing.
      if (window.portfolioHome?.returning && root.matches('#ik-works, [data-portfolio-tech-life-top]')) continue;
      roots.add(root);
    }
    const prepare = (root) => {
      mountTextReflow(root);
      onPrepare?.(root);
    };
    if (!('IntersectionObserver' in window)) {
      roots.forEach(prepare);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        prepare(entry.target);
      }
    }, { rootMargin: window.portfolioHome?.away ? '120px 0px' : '75% 0px' });
    roots.forEach(root => observer.observe(root));
  }

  return {
    prepareSections,
    mountTextReflow,
  };
})();
