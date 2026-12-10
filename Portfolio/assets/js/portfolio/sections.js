const portfolioSections = (() => {
  'use strict';

  const { desktopWidth, afterResizeSettles } = portfolioTiming;

  function mountJournalTrack() {
    if (window.innerWidth < desktopWidth) return;
    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;

    document.querySelectorAll('[data-photo-journal]').forEach(function (sec) {
      var sticky = sec.querySelector('.photo-journal-sticky');
      var scrollTrack = sec.querySelector('.photo-journal-track');
      var imgs = Array.prototype.slice.call(sec.querySelectorAll('.portfolio-image.portfolio-is-horizontal-scroll'));
      if (!sticky || !scrollTrack) return;

      var trackW = scrollTrack.offsetWidth;

      function measureHeightHandler() {
        void scrollTrack.offsetHeight;
        trackW = scrollTrack.offsetWidth;
        var dist = trackW - window.innerWidth;
        if (dist <= 0) {
          var sum = 0;
          Array.prototype.forEach.call(scrollTrack.children, function (c) { sum += c.offsetWidth; });
          if (sum > trackW) trackW = sum;
          dist = Math.max(0, trackW - window.innerWidth);
        }
        if (dist > 0) sec.style.height = dist + 'px';
        ScrollTrigger.refresh();
      }

      measureHeightHandler();
      window.addEventListener('resize', afterResizeSettles(measureHeightHandler, 200));
      window.addEventListener('load', measureHeightHandler, { once: true });

      function seedVisibleImagesHandler() {
        imgs.forEach(function (img) {
          var item = img.closest('.journal-item-wrap');
          if (!item) return;
          var r = item.getBoundingClientRect();
          if (r.left < window.innerWidth && r.right > 0) {
            var shift = -4 * (1 - r.left / Math.max(1, window.innerWidth));
            gsap.set(img, { x: shift + 'rem' });
          }
        });
      }

      var mainTween = gsap.to(scrollTrack, {
        x: function () { return -(trackW - window.innerWidth); },
        ease: 'none',
        scrollTrigger: {
          trigger: sec,
          start: 'top bottom',
          end: 'bottom bottom',
          scrub: 1,
          invalidateOnRefresh: true,
          onEnter: seedVisibleImagesHandler
        }
      });

      imgs.forEach(function (img) {
        var item = img.closest('.journal-item-wrap');
        if (!item) return;
        gsap.timeline({
          scrollTrigger: {
            trigger: item,
            containerAnimation: mainTween,
            start: 'left right',
            end: 'right left',
            scrub: true,
            onUpdate: function (self) {
              gsap.set(img, { x: (4 * self.progress) + 'rem' });
            }
          }
        });
      });

      // Highlight wipe reveals inside horizontal track
      var labels = sec.querySelectorAll('.portfolio-text-eyebrow, .journal-item-text');
      labels.forEach(function (captionElement, idx) {
        var lines = captionElement.querySelectorAll('.text-split-line');
        if (!lines.length) return;

        var tl = gsap.timeline({ paused: true });
        lines.forEach(function (line, li) {
          if (getComputedStyle(line).position === 'static') line.style.position = 'relative';
          gsap.set(line, { clipPath: 'inset(0 100% 0 0)', autoAlpha: 1 });

          var bar = document.createElement('div');
          bar.className = 'high-line-reveal';
          bar.style.cssText =
            'position:absolute;top:0;left:0;width:100%;height:100%;z-index:5;pointer-events:none;' +
            'background-color:var(--color-accent, #00E5FF);transform-origin:right center;';
          line.appendChild(bar);
          gsap.set(bar, { scaleX: 1 });

          var tAt = li * 0.15;
          tl.to(line, { clipPath: 'inset(0 0% 0 0)', duration: 0.6, ease: 'power2.out' }, tAt);
          tl.to(bar, { scaleX: 0, duration: 0.6, ease: 'power2.inOut' }, tAt + 0.3);
          tl.set(bar, { autoAlpha: 0 }, tAt + 0.9);
        });

        var trig = captionElement.closest('.journal-item-wrap') || captionElement;
        if (idx < 2) {
          ScrollTrigger.create({
            trigger: trig,
            start: 'top 90%',
            once: true,
            onEnter: function () { tl.play(); }
          });
        } else {
          ScrollTrigger.create({
            trigger: trig,
            containerAnimation: mainTween,
            start: 'left 95%',
            once: true,
            onEnter: function () { tl.play(); }
          });
        }
      });
    });
  }

  function mountToolkitMotion() {
    var gsap = window.gsap;

    var technologyPanel = document.querySelector('[data-technology-life]');
    if (technologyPanel) {
      var imgL = technologyPanel.querySelector('.portfolio-tech-life-home-img-wrap.portfolio-is-1 img');
      var imgR = technologyPanel.querySelector('.portfolio-tech-life-home-img-wrap.portfolio-is-2 img');
      var colL = technologyPanel.querySelector('.portfolio-tech-life-home-text-col.portfolio-is-1');
      var colR = technologyPanel.querySelector('.portfolio-tech-life-home-text-col.portfolio-is-2');
      if (imgL && imgR && colL && colR) {
        gsap.set(imgL, { x: '-20rem' });
        gsap.set(imgR, { x: '20rem' });
        gsap.set(colL, { x: '-5rem' });
        gsap.set(colR, { x: '5rem' });

        gsap.to([imgL, imgR], {
          x: 0,
          ease: 'power2.out',
          scrollTrigger: { trigger: technologyPanel, start: 'top bottom', end: 'bottom bottom', scrub: true }
        });
        gsap.to([colL, colR], {
          x: 0,
          ease: 'none',
          scrollTrigger: { trigger: technologyPanel, start: 'top bottom', end: '60% bottom', scrub: true }
        });
      }
    }

    var campusTransition = document.querySelector('[data-portfolio-tech-life-bottom]');
    if (campusTransition) {
      var bImg = campusTransition.querySelector('img');
      if (bImg && !bImg.hasAttribute('data-preserve-frame')) {
        gsap.to(bImg, {
          y: '-20vh',
          scale: 1.1,
          ease: 'none',
          scrollTrigger: { trigger: campusTransition, start: 'top bottom', end: 'bottom top', scrub: true }
        });
      }
    }

    var contactGraphic = document.querySelector('[data-contact-graphic]');
    if (contactGraphic) {
      gsap.set(contactGraphic, { clipPath: 'ellipse(70% 0% at 50% 0%)' });
      gsap.to(contactGraphic, {
        clipPath: 'ellipse(70% 100% at 50% 0%)',
        ease: 'none',
        scrollTrigger: { trigger: contactGraphic, start: 'top bottom', end: 'bottom center', scrub: true }
      });
    }

    var contactPanel = document.querySelector('[data-contact-section]');
    if (contactPanel) {
      contactPanel.querySelectorAll('.portfolio-contact-cta-img-wrap img').forEach(function (img) {
        gsap.set(img, { y: 0 });
        gsap.to(img, {
          y: '-4rem',
          ease: 'none',
          scrollTrigger: { trigger: contactPanel, start: 'top bottom', end: 'bottom top', scrub: true }
        });
      });
    }
  }

  function mountRepeatingHeadlines() {
    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;
    var targets = document.querySelectorAll('[data-portfolio-marquee-scroll-direction-target]');
    if (!targets.length) return;

    var initialized = new WeakSet();

    function mountMarqueeHandler(targetElement) {
      if (initialized.has(targetElement)) return;
      initialized.add(targetElement);

      var list = targetElement.querySelector('[data-portfolio-marquee-collection-target]');
      var scrollWrap = targetElement.querySelector('[data-portfolio-marquee-scroll-target]');
      if (!list || !scrollWrap) return;

      var baseSpeed = parseFloat(targetElement.dataset.portfolioMarqueeSpeed || '30');
      var dir = targetElement.dataset.portfolioMarqueeDirection === 'right' ? 1 : -1;
      var dupCount = parseInt(targetElement.dataset.portfolioMarqueeDuplicate || '0', 10);
      var scrollShift = parseFloat(targetElement.dataset.portfolioMarqueeScrollSpeed || '5');

      var vpFactor = window.innerWidth < 479 ? 0.25 : (window.innerWidth < 991 ? 0.5 : 1);
      var dur = Math.max(4, baseSpeed * (list.offsetWidth / Math.max(1, window.innerWidth)) * vpFactor);

      scrollWrap.style.marginLeft = (-scrollShift) + '%';
      scrollWrap.style.width = (scrollShift * 2 + 100) + '%';

      if (dupCount > 0) {
        var frag = document.createDocumentFragment();
        for (var i = 0; i < dupCount; i++) {
          frag.appendChild(list.cloneNode(true));
        }
        scrollWrap.appendChild(frag);
      }

      var allLists = targetElement.querySelectorAll('[data-portfolio-marquee-collection-target]');
      var loopTween = gsap.to(allLists, {
        xPercent: -100,
        repeat: -1,
        duration: dur,
        ease: 'linear'
      }).totalProgress(0.5);

      gsap.set(allLists, { xPercent: dir === 1 ? 100 : -100 });
      loopTween.timeScale(dir);
      loopTween.play();
      targetElement.setAttribute('data-portfolio-marquee-status', 'normal');

      ScrollTrigger.create({
        trigger: targetElement,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate: function (self) {
          var down = self.direction === 1;
          loopTween.timeScale(down ? -dir : dir);
          targetElement.setAttribute('data-portfolio-marquee-status', down ? 'normal' : 'inverted');
        }
      });

      var startVw = dir === -1 ? scrollShift : -scrollShift;
      var endVw = -startVw;
      gsap.timeline({
        scrollTrigger: { trigger: targetElement, start: '0% 100%', end: '100% 0%', scrub: 0 }
      }).fromTo(scrollWrap, { x: startVw + 'vw' }, { x: endVw + 'vw', ease: 'none' });
    }

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            mountMarqueeHandler(entry.target);
            io.unobserve(entry.target);
          }
        });
      }, { rootMargin: '200px 0px', threshold: 0 });
      targets.forEach(function (targetElement) { io.observe(targetElement); });
    } else {
      targets.forEach(mountMarqueeHandler);
    }
  }

  function mountContactCards() {
    var gsap = window.gsap;
    var containerElement = document.querySelector('[data-portfolio-social-callout="wrap"]');
    if (!containerElement || containerElement.dataset.portfolioIkFanInit) return;
    containerElement.dataset.portfolioIkFanInit = '1';

    var cardElements = Array.prototype.slice.call(containerElement.querySelectorAll('.portfolio-callout-socials-card-wrap'));
    if (!cardElements.length) return;

    var centerIdx = Math.floor(cardElements.length / 2);

    var DESKTOP_FAN = [
      { scale: 0.7756, rotation: -21, x: -30, y: 7.3, zIndex: 1 },
      { scale: 0.8498, rotation: -14, x: -22, y: 4.0, zIndex: 2 },
      { scale: 0.9346, rotation: -7,  x: -11, y: 1.3, zIndex: 3 },
      { scale: 1.0,    rotation: 0,   x: 0,   y: 0.0, zIndex: 10 },
      { scale: 0.9346, rotation: 7,   x: 11,  y: 1.3, zIndex: 3 },
      { scale: 0.8498, rotation: 14,  x: 22,  y: 4.0, zIndex: 2 },
      { scale: 0.7756, rotation: 21,  x: 30,  y: 7.3, zIndex: 1 }
    ];

    var MOBILE_FAN = [
      { scale: 0.7756, rotation: -21, x: -15, y: 7.3, zIndex: 1 },
      { scale: 0.8498, rotation: -14, x: -11, y: 4.0, zIndex: 2 },
      { scale: 0.9346, rotation: -7,  x: -6,  y: 1.3, zIndex: 3 },
      { scale: 1.0,    rotation: 0,   x: 0,   y: 0.0, zIndex: 10 },
      { scale: 0.9346, rotation: 7,   x: 6,   y: 1.3, zIndex: 3 },
      { scale: 0.8498, rotation: 14,  x: 11,  y: 4.0, zIndex: 2 },
      { scale: 0.7756, rotation: 21,  x: 15,  y: 7.3, zIndex: 1 }
    ];

    function getFanHandler() {
      return window.innerWidth <= 991 ? MOBILE_FAN : DESKTOP_FAN;
    }

    var layout = getFanHandler();

    gsap.set(cardElements, {
      x: 0,
      y: '10rem',
      scale: 1,
      rotation: 0,
      transformOrigin: 'center center',
      opacity: 1
    });
    cardElements.forEach(function (projectCard, i) {
      if (layout[i]) projectCard.style.zIndex = layout[i].zIndex;
    });

    function enableHoverSpreadHandler() {
      var activeIdx = null;
      var leaveTimer = null;

      function spreadAroundHandler(targetIdx) {
        layout = getFanHandler();
        var tl = gsap.timeline();
        var order = cardElements.map(function (c, i) {
          return { card: c, index: i, dist: Math.abs(i - targetIdx) };
        }).sort(function (a, b) {
          if (a.index === targetIdx) return -1;
          if (b.index === targetIdx) return 1;
          return a.dist - b.dist;
        });

        var lastIdx = cardElements.length - 1;
        order.forEach(function (item) {
          var i = item.index;
          var dist = item.dist;
          var base = layout[i];
          if (!base) return;

          var norm = centerIdx > 0 ? (i - centerIdx) / centerIdx : 0;
          var weight = 1 - Math.abs(norm);
          var boost = 1 + 0.2 * Math.max(0, 3 - dist);
          var props;

          if (i === targetIdx) {
            props = {
              x: base.x + 'rem',
              y: (base.y - 2.5) + 'rem',
              scale: base.scale * 1.08,
              rotation: base.rotation,
              duration: 0.5,
              ease: 'elastic.out(1, 0.75)',
              overwrite: 'auto'
            };
          } else if (i < targetIdx) {
            var pushL = 8 * weight * boost;
            var tiltL = -3 / (dist + 1);
            props = {
              x: (base.x - pushL) + 'rem',
              y: base.y + 'rem',
              scale: base.scale,
              rotation: base.rotation + tiltL,
              duration: 0.5,
              ease: 'elastic.out(1, 0.75)',
              overwrite: 'auto'
            };
          } else {
            var isLast = i === lastIdx;
            var pushR = isLast ? 0 : 8 * weight * boost;
            var tiltR = 3 / (dist + 1);
            props = {
              x: (base.x + pushR) + 'rem',
              y: (base.y + (isLast ? -1 : 0)) + 'rem',
              scale: base.scale,
              rotation: base.rotation + tiltR,
              duration: 0.5,
              ease: 'elastic.out(1, 0.75)',
              overwrite: 'auto'
            };
          }
          tl.to(item.card, props, dist * 0.02);
        });
      }

      function resetFanHandler() {
        layout = getFanHandler();
        var tl = gsap.timeline();
        var order = cardElements.map(function (c, i) {
          return { card: c, index: i, dist: Math.abs(i - centerIdx) };
        }).sort(function (a, b) { return a.dist - b.dist; });

        order.forEach(function (item) {
          var base = layout[item.index];
          if (!base) return;
          tl.to(item.card, {
            x: base.x + 'rem',
            y: base.y + 'rem',
            scale: base.scale,
            rotation: base.rotation,
            duration: 0.5,
            ease: 'elastic.out(1, 0.75)',
            overwrite: 'auto'
          }, item.dist * 0.02);
        });
      }

      cardElements.forEach(function (projectCard, idx) {
        projectCard.addEventListener('mouseenter', function () {
          if (leaveTimer) { clearTimeout(leaveTimer); leaveTimer = null; }
          activeIdx = idx;
          spreadAroundHandler(idx);
        });
        projectCard.addEventListener('mouseleave', function () {
          if (activeIdx === idx) {
            leaveTimer = setTimeout(function () {
              if (activeIdx === idx) {
                activeIdx = null;
                resetFanHandler();
              }
              leaveTimer = null;
            }, 50);
          }
        });
      });

      containerElement.addEventListener('mouseleave', function () {
        if (leaveTimer) { clearTimeout(leaveTimer); leaveTimer = null; }
        activeIdx = null;
        resetFanHandler();
      });

      window.addEventListener('resize', afterResizeSettles(function () {
        if (activeIdx === null) resetFanHandler();
      }, 150));
    }

    gsap.timeline({
      scrollTrigger: { trigger: containerElement, start: 'top 90%', once: true },
      onComplete: enableHoverSpreadHandler
    })
      .to(cardElements, {
        y: 0,
        duration: 0.8,
        ease: 'power2.out',
        stagger: { amount: 0.5, from: 'end' }
      })
      .to(cardElements, {
        x: function (i) { return (layout[i] ? layout[i].x : 0) + 'rem'; },
        y: function (i) { return (layout[i] ? layout[i].y : 0) + 'rem'; },
        scale: function (i) { return layout[i] ? layout[i].scale : 1; },
        rotation: function (i) { return layout[i] ? layout[i].rotation : 0; },
        duration: 1.2,
        ease: 'elastic.out(1, 0.75)',
        stagger: { amount: 0.2, from: 'center' }
      }, '-=0.4');
  }

  function mountProjectCards() {
    var grid = document.querySelector('[data-project-grid]');
    if (!grid || grid.dataset.portfolioIkTouchInit) return;
    grid.dataset.portfolioIkTouchInit = '1';

    var cardSelector = '.project-card.collection-entry';
    if (!grid.querySelector(cardSelector)) return;

    var origin = null;
    var revealedCard = null;
    var revealClass = 'portfolio-is-revealed';

    function isWideMouseInput(event) {
      return event.pointerType === 'mouse' && window.innerWidth >= desktopWidth;
    }

    function updateRevealedCard(nextCard) {
      if (revealedCard) revealedCard.classList.remove(revealClass);
      if (nextCard) nextCard.classList.add(revealClass);
      revealedCard = nextCard;
    }

    function recordCardPress(event) {
      if (isWideMouseInput(event)) return;
      var x = event.clientX;
      var y = event.clientY;
      var card = event.target.closest(cardSelector);
      origin = card ? { x: x, y: y, card: card } : null;
    }

    function settleCardPress(event) {
      if (isWideMouseInput(event) || !origin) return;
      var distance = Math.hypot(event.clientX - origin.x, event.clientY - origin.y);
      var card = origin.card;
      origin = null;
      if (distance > 10) return;
      updateRevealedCard(card === revealedCard ? null : card);
    }

    grid.addEventListener('pointerdown', recordCardPress, { passive: true });
    grid.addEventListener('pointerup', settleCardPress);
    document.addEventListener('pointerdown', function (event) {
      if (revealedCard && !grid.contains(event.target)) updateRevealedCard(null);
    }, { passive: true });
  }

  return {
    mountJournalTrack,
    mountToolkitMotion,
    mountRepeatingHeadlines,
    mountContactCards,
    mountProjectCards,
  };
})();
