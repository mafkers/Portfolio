(() => {
  function onReady(mount) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else mount();
  }

  function easeInOutQuartHandler(t) {
    return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
  }

  function easeOutCubicHandler(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function mountMonograms() {
    var navMiddle = document.querySelector('.navigation-center');
    var logo = document.querySelector('.portfolio-ik-il7-monogram');
    if (!logo) return;

    var pens = Array.prototype.slice.call(logo.querySelectorAll('.portfolio-ik-il7-pen'));
    var lens = pens.map(function(p) {
      var l = Math.ceil(p.getTotalLength()) + 4;
      p.style.strokeDasharray = l + ' ' + (l * 2);
      p.style.strokeDashoffset = l;
      return l;
    });

    var state = 'idle';
    var rafId = null;
    function cancelRafHandler() {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    }

    /* Sequential writer: I slower & smooth -> L writes bottom-to-top -> 7 finishes (L & 7 timing preserved) */
    var segWeights = [0.32, 0.34, 0.34];
    function runSequentialHandler(totalDuration, onFrame, onDone) {
      cancelRafHandler();
      var start = 0;
      function stepHandler(ts) {
        if (!start) start = ts;
        var raw = Math.min(1, (ts - start) / totalDuration);
        var acc = 0;
        for (var i = 0; i < pens.length; i++) {
          var w = segWeights[i];
          var localT = Math.min(1, Math.max(0, (raw - acc) / w));
          onFrame(i, localT);
          acc += w;
        }
        if (raw < 1) {
          rafId = requestAnimationFrame(stepHandler);
        } else {
          rafId = null;
          if (onDone) onDone();
        }
      }
      rafId = requestAnimationFrame(stepHandler);
    }

    function playLogoInHandler() {
      if (state === 'in' || state === 'on') return;
      state = 'in';
      if (navMiddle) navMiddle.classList.remove('portfolio-ik-logo-hidden');
      runSequentialHandler(1110, function(i, t) {
        var e = easeInOutQuartHandler(t);
        pens[i].style.strokeDashoffset = ((1 - e) * lens[i]).toFixed(2);
      }, function() {
        pens.forEach(function(p) { p.style.strokeDashoffset = '0'; });
        state = 'on';
      });
    }

    function playLogoOutHandler() {
      if (state === 'out' || state === 'idle') return;
      state = 'out';
      if (navMiddle) navMiddle.classList.add('portfolio-ik-logo-hidden');
      runSequentialHandler(670, function(i, t) {
        var e = easeInOutQuartHandler(t);
        pens[i].style.strokeDashoffset = (-e * lens[i]).toFixed(2);
      }, function() {
        pens.forEach(function(p, idx) { p.style.strokeDashoffset = (-lens[idx]).toFixed(2); });
        state = 'idle';
      });
    }

    function playHoverChaseHandler() {
      if (state !== 'on' && state !== 'hover') return;
      state = 'hover';
      // Unwrite sequentially (I -> L -> 7), then rewrite sequentially (I -> L bottom-to-top -> 7)
      runSequentialHandler(560, function(i, t) {
        var e = easeInOutQuartHandler(t);
        pens[i].style.strokeDashoffset = (-e * lens[i]).toFixed(2);
      }, function() {
        pens.forEach(function(p, idx) { p.style.strokeDashoffset = lens[idx]; });
        runSequentialHandler(970, function(i, t) {
          var e = easeInOutQuartHandler(t);
          pens[i].style.strokeDashoffset = ((1 - e) * lens[i]).toFixed(2);
        }, function() {
          pens.forEach(function(p) { p.style.strokeDashoffset = '0'; });
          state = 'on';
        });
      });
    }

    function checkScrollHandler() {
      var scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      if (scrollTop <= 10) {
        playLogoInHandler();
      } else {
        playLogoOutHandler();
      }
    }

    window.addEventListener('scroll', checkScrollHandler, { passive: true });
    window.addEventListener('resize', checkScrollHandler, { passive: true });
    setTimeout(checkScrollHandler, 160);

    var hoverTarget = navMiddle || logo;
    hoverTarget.addEventListener('mouseenter', playHoverChaseHandler);
    hoverTarget.addEventListener('touchstart', playHoverChaseHandler, { passive: true });
  }

  function applyProgressToPathsHandler(paths, lengths, totalLen, progress) {
    var drawn = Math.min(1, Math.max(0, progress)) * totalLen;
    var acc = 0;
    for (var i = 0; i < paths.length; i++) {
      var l = lengths[i];
      var seg = Math.min(l, Math.max(0, drawn - acc));
      paths[i].style.strokeDashoffset = (l - seg).toFixed(2);
      acc += l;
    }
  }

  function mountSignatures() {
    var svgs = document.querySelectorAll('svg.portfolio-ik-sig-live');
    svgs.forEach(function(svg) {
      var paths = Array.prototype.slice.call(svg.querySelectorAll('.portfolio-ik-sig-stroke'));
      var lengths = paths.map(function(p) {
        var l = Math.ceil(p.getTotalLength());
        p.style.strokeDasharray = l;
        p.style.strokeDashoffset = l;
        return l;
      });
      var totalLen = lengths.reduce(function(a, b) { return a + b; }, 0) || 1;
      var mode = svg.getAttribute('data-portfolio-ik-sig');

      if (mode === 'scroll') {
        var tracker = document.querySelector('.intro-motion-tracker') || svg.closest('section') || svg;
        var curP = 0;
        var targetP = 0;
        var computeTargetHandler = function() {
          var r = tracker.getBoundingClientRect();
          var startY = window.innerHeight * 0.5;
          var endY = window.innerHeight * 0.8;
          var dist = Math.max(220, r.height - (endY - startY));
          targetP = Math.min(1, Math.max(0, (startY - r.top) / dist));
        };
        window.addEventListener('scroll', computeTargetHandler, { passive: true });
        window.addEventListener('resize', computeTargetHandler, { passive: true });
        computeTargetHandler();
        (function tickHandler() {
          curP += (targetP - curP) * 0.12;
          if (Math.abs(targetP - curP) < 0.0005) curP = targetP;
          applyProgressToPathsHandler(paths, lengths, totalLen, curP);
          requestAnimationFrame(tickHandler);
        })();
      } else {
        var host = svg.closest('section') || svg.parentElement || svg;
        var state = 'idle';
        var animStart = 0;
        var duration = svg.classList.contains('portfolio-ik-sig-collabs') ? 1650 : 1400;

        function playAnimHandler(ts) {
          if (state !== 'playing') return;
          if (!animStart) animStart = ts;
          var raw = Math.min(1, (ts - animStart) / duration);
          applyProgressToPathsHandler(paths, lengths, totalLen, easeOutCubicHandler(raw));
          if (raw < 1) {
            requestAnimationFrame(playAnimHandler);
          } else {
            state = 'done';
          }
        }

        function checkPlayHandler() {
          var r = host.getBoundingClientRect();
          var vh = window.innerHeight || 800;
          if (r.top <= vh * 0.68 && r.bottom >= vh * 0.15) {
            if (state === 'idle') {
              state = 'playing';
              animStart = 0;
              requestAnimationFrame(playAnimHandler);
            }
          } else if (r.top > vh * 0.98) {
            if (state !== 'idle') {
              state = 'idle';
              applyProgressToPathsHandler(paths, lengths, totalLen, 0);
            }
          }
        }

        window.addEventListener('scroll', checkPlayHandler, { passive: true });
        window.addEventListener('resize', checkPlayHandler, { passive: true });
        checkPlayHandler();
      }
    });
  }

  function drawCompassMarkup(accent) {
    var cx = 90, cy = 60;
    var knurl = '';
    for (var i = 0; i < 48; i++) {
      var a = (i * 7.5) * Math.PI / 180;
      knurl += '<line class="ik-cp ik-cp-t2" x1="' + (cx + Math.cos(a) * 38.2).toFixed(2) + '" y1="' + (cy + Math.sin(a) * 38.2).toFixed(2) + '" x2="' + (cx + Math.cos(a) * 41.2).toFixed(2) + '" y2="' + (cy + Math.sin(a) * 41.2).toFixed(2) + '" stroke="currentColor" stroke-width="1.2" stroke-opacity="0.82"/>';
    }
    var ticks = '';
    for (var j = 0; j < 60; j++) {
      var ta = (j * 6 - 90) * Math.PI / 180;
      var isCard = j % 15 === 0;
      var isMaj = j % 5 === 0 && !isCard;
      var rIn = isCard ? 29.2 : (isMaj ? 30.8 : 32.2);
      ticks += '<line class="ik-cp ik-cp-t2" x1="' + (cx + Math.cos(ta) * rIn).toFixed(2) + '" y1="' + (cy + Math.sin(ta) * rIn).toFixed(2) + '" x2="' + (cx + Math.cos(ta) * 34.4).toFixed(2) + '" y2="' + (cy + Math.sin(ta) * 34.4).toFixed(2) + '" stroke="currentColor" stroke-width="' + (isCard ? 2.4 : (isMaj ? 1.55 : 0.95)) + '" stroke-opacity="' + (isCard ? 1 : (isMaj ? 0.88 : 0.55)) + '" stroke-linecap="round"/>';
    }
    function arcPathHandler(r, degStart, degEnd) {
      var a1 = degStart * Math.PI / 180, a2 = degEnd * Math.PI / 180;
      return 'M ' + (cx + Math.cos(a1) * r).toFixed(2) + ' ' + (cy + Math.sin(a1) * r).toFixed(2) + ' A ' + r + ' ' + r + ' 0 0 1 ' + (cx + Math.cos(a2) * r).toFixed(2) + ' ' + (cy + Math.sin(a2) * r).toFixed(2);
    }
    var wings =
      '<path class="ik-cp ik-cp-t3" d="' + arcPathHandler(56.0, 142, 218) + '" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path class="ik-cp ik-cp-t3" d="' + arcPathHandler(51.5, 150, 210) + '" stroke="currentColor" stroke-width="1.4" stroke-opacity="0.72" stroke-linecap="round"/>' +
      '<path class="ik-cp ik-cp-t3" d="' + arcPathHandler(56.0, -38, 38) + '" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path class="ik-cp ik-cp-t3" d="' + arcPathHandler(51.5, -30, 30) + '" stroke="currentColor" stroke-width="1.4" stroke-opacity="0.72" stroke-linecap="round"/>';

    var tickAngles = [-27, -18, -9, 0, 9, 18, 27];
    var tickLens = [7.5, 10.5, 13.0, 17.5, 13.0, 10.5, 7.5];
    [-1, 1].forEach(function(s) {
      var mxHandler = function(x) { return (cx + s * x).toFixed(2); };
      tickAngles.forEach(function(deg, idx) {
        var rad = deg * Math.PI / 180;
        var xBase = Math.cos(rad) * 56.0;
        var yPos = (cy + Math.sin(rad) * 56.0).toFixed(2);
        var isMid = idx === 3;
        wings += '<line class="ik-cp ik-cp-t3" x1="' + mxHandler(xBase) + '" y1="' + yPos + '" x2="' + mxHandler(xBase + tickLens[idx]) + '" y2="' + yPos + '" stroke="currentColor" stroke-width="' + (isMid ? 2.5 : 1.5) + '" stroke-opacity="' + (isMid ? 1 : 0.85) + '" stroke-linecap="round"/>';
      });
      wings += '<polygon class="ik-cp-fill" points="' + mxHandler(76.5) + ',' + cy + ' ' + mxHandler(79.8) + ',' + (cy - 2.6) + ' ' + mxHandler(83.0) + ',' + cy + ' ' + mxHandler(79.8) + ',' + (cy + 2.6) + '" fill="currentColor"/>';
    });

    return (
      '<svg class="portfolio-ik-compass-svg" viewBox="6 11 168 92" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Precision Compass Crest">' +
        '<g>' + wings + '</g>' +
        '<g>' +
          '<rect class="ik-cp ik-cp-t1" x="' + (cx - 6.2) + '" y="12.5" width="12.4" height="4.8" rx="1.4" stroke="currentColor" stroke-width="2.1" fill="none"/>' +
          '<line class="ik-cp ik-cp-t2" x1="' + (cx - 3.0) + '" y1="12.9" x2="' + (cx - 3.0) + '" y2="17.0" stroke="currentColor" stroke-width="1.2"/>' +
          '<line class="ik-cp ik-cp-t2" x1="' + cx + '" y1="12.9" x2="' + cx + '" y2="17.0" stroke="currentColor" stroke-width="1.2"/>' +
          '<line class="ik-cp ik-cp-t2" x1="' + (cx + 3.0) + '" y1="12.9" x2="' + (cx + 3.0) + '" y2="17.0" stroke="currentColor" stroke-width="1.2"/>' +
          '<path class="ik-cp ik-cp-t1" d="M ' + (cx - 3.8) + ' 17.3 L ' + (cx - 4.6) + ' 19.3 M ' + (cx + 3.8) + ' 17.3 L ' + (cx + 4.6) + ' 19.3" stroke="currentColor" stroke-width="2.0"/>' +
        '</g>' +
        '<circle class="ik-cp ik-cp-t1" cx="' + cx + '" cy="' + cy + '" r="41.2" stroke="currentColor" stroke-width="2.7"/>' +
        '<circle class="ik-cp ik-cp-t1" cx="' + cx + '" cy="' + cy + '" r="38.2" stroke="currentColor" stroke-width="1.6" stroke-opacity="0.9"/>' +
        knurl +
        '<circle class="ik-cp ik-cp-t1" cx="' + cx + '" cy="' + cy + '" r="34.4" stroke="currentColor" stroke-width="2.1"/>' +
        '<circle class="ik-cp ik-cp-t2" cx="' + cx + '" cy="' + cy + '" r="29.0" stroke="currentColor" stroke-width="1.3" stroke-opacity="0.78"/>' +
        '<circle class="ik-cp ik-cp-t2" cx="' + cx + '" cy="' + cy + '" r="20.4" stroke="currentColor" stroke-width="1.0" stroke-opacity="0.52"/>' +
        ticks +
        '<g class="ik-cp-fill" fill="currentColor" font-family="Georgia, serif" font-size="7.2" font-weight="700" text-anchor="middle">' +
          '<text x="' + cx + '" y="' + (cy - 22.0) + '">N</text>' +
          '<text x="' + cx + '" y="' + (cy + 27.2) + '">S</text>' +
          '<text x="' + (cx + 24.6) + '" y="' + (cy + 2.5) + '">E</text>' +
          '<text x="' + (cx - 24.6) + '" y="' + (cy + 2.5) + '">W</text>' +
        '</g>' +
        '<g class="ik-cp-fill" data-portfolio-ik-needle>' +
          '<polygon points="' + cx + ',' + (cy - 22.8) + ' ' + (cx + 4.0) + ',' + cy + ' ' + cx + ',' + (cy + 22.8) + ' ' + (cx - 4.0) + ',' + cy + '" stroke="currentColor" stroke-width="1.8" stroke-linejoin="miter" fill="none"/>' +
          '<polygon points="' + cx + ',' + (cy - 22.8) + ' ' + (cx + 4.0) + ',' + cy + ' ' + cx + ',' + cy + '" fill="' + accent + '"/>' +
          '<polygon points="' + cx + ',' + (cy - 22.8) + ' ' + (cx - 4.0) + ',' + cy + ' ' + cx + ',' + cy + '" fill="' + accent + '" fill-opacity="0.82"/>' +
          '<line x1="' + cx + '" y1="' + (cy + 4.2) + '" x2="' + cx + '" y2="' + (cy + 21.0) + '" stroke="currentColor" stroke-width="1.1" stroke-opacity="0.78"/>' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="4.4" fill="currentColor"/>' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="2.6" fill="none" stroke="#080D1A" stroke-width="1.0" stroke-opacity="0.75"/>' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="1.35" fill="#080D1A"/>' +
        '</g>' +
      '</svg>'
    );
  }

  function mountCompasses() {
    var hosts = Array.prototype.slice.call(document.querySelectorAll('.portfolio-ik-compass-host[data-portfolio-ik-compass]'));
    if (!hosts.length) return;

    var mouseX = window.innerWidth * 0.5;
    var mouseY = window.innerHeight * 0.25;
    var hasPointer = false;
    window.addEventListener('pointermove', function(e) {
      mouseX = e.clientX;
      mouseY = e.clientY;
      hasPointer = true;
    }, { passive: true });

    var list = hosts.map(function(host) {
      var mode = host.getAttribute('data-portfolio-ik-compass') || 'play';
      var col = host.getAttribute('data-portfolio-ik-color') || '';
      var accent = (col === 'color_lime' || col === 'color_green-off-white-2') ? '#00E5FF' : '#0F172A';
      host.innerHTML = drawCompassMarkup(accent);
      var svg = host.querySelector('svg.portfolio-ik-compass-svg');
      var needle = svg.querySelector('[data-portfolio-ik-needle]');
      var strokes = Array.prototype.slice.call(svg.querySelectorAll('.ik-cp')).map(function(targetElement) {
        var l = Math.ceil(targetElement.getTotalLength()) + 1;
        targetElement.style.strokeDasharray = l;
        targetElement.style.strokeDashoffset = l;
        var tier = targetElement.classList.contains('ik-cp-t1') ? 0 : (targetElement.classList.contains('ik-cp-t2') ? 1 : 2);
        return { el: targetElement, len: l, tier: tier };
      });
      var fills = Array.prototype.slice.call(svg.querySelectorAll('.ik-cp-fill'));
      fills.forEach(function(f) { f.style.opacity = '0'; });

      var targetSel = host.getAttribute('data-portfolio-ik-target');
      var targetEl = (targetSel && document.querySelector(targetSel)) || host.closest('section') || host;

      return {
        host: host,
        svg: svg,
        needle: needle,
        strokes: strokes,
        fills: fills,
        mode: mode,
        targetEl: targetEl,
        progress: 0,
        targetProgress: mode === 'instant' ? 1 : 0,
        playing: mode === 'instant',
        playStart: mode === 'instant' ? performance.now() + 260 : 0,
        done: false,
        angle: -25,
        vel: 0
      };
    });

    function drawCompassProgress(inst, p) {
      var clamped = Math.min(1, Math.max(0, p));
      inst.strokes.forEach(function(s) {
        var delayFrac = s.tier * 0.16;
        var span = 0.68;
        var localT = Math.min(1, Math.max(0, (clamped - delayFrac) / span));
        s.el.style.strokeDashoffset = ((1 - easeOutCubicHandler(localT)) * s.len).toFixed(2);
      });
      var fillT = Math.min(1, Math.max(0, (clamped - 0.36) / 0.48));
      var fOp = easeOutCubicHandler(fillT).toFixed(3);
      inst.fills.forEach(function(f) { f.style.opacity = fOp; });
    }

    // Restart the navigation compass when the menu opens.
    var navHam = document.querySelector('[data-navigation-toggle]');
    if (navHam) {
      var mo = new MutationObserver(function() {
        var isOpen = navHam.getAttribute('aria-expanded') === 'true';
        list.forEach(function(inst) {
          if (inst.mode !== 'nav') return;
          if (isOpen) {
            inst.playing = true;
            inst.done = false;
            inst.playStart = performance.now() + 180;
            inst.vel += 12;
          } else {
            inst.playing = false;
            inst.done = false;
            inst.progress = 0;
            drawCompassProgress(inst, 0);
          }
        });
      });
      mo.observe(navHam, { attributes: true, attributeFilter: ['aria-expanded'] });
    }

    function updateTriggersHandler() {
      var vh = window.innerHeight || 800;
      list.forEach(function(inst) {
        if (inst.mode === 'scroll') {
          var r = inst.targetEl.getBoundingClientRect();
          // start="top bottom" (r.top === vh), end="bottom center" (r.bottom === vh*0.5)
          var total = Math.max(180, (vh + r.height) - (vh * 0.5));
          inst.targetProgress = Math.min(1, Math.max(0, (vh - r.top) / total));
        } else if (inst.mode === 'play') {
          var rp = inst.host.getBoundingClientRect();
          if (rp.top <= vh * 0.82 && rp.bottom >= 0) {
            if (!inst.playing && !inst.done) {
              inst.playing = true;
              inst.playStart = performance.now();
              inst.vel += 10;
            }
          } else if (rp.top > vh * 1.05) {
            if (inst.playing || inst.done) {
              inst.playing = false;
              inst.done = false;
              inst.progress = 0;
              drawCompassProgress(inst, 0);
            }
          }
        }
      });
    }

    window.addEventListener('scroll', updateTriggersHandler, { passive: true });
    window.addEventListener('resize', updateTriggersHandler, { passive: true });
    updateTriggersHandler();

    (function compassLoopHandler(now) {
      for (var i = 0; i < list.length; i++) {
        var inst = list[i];

        // 1. State machine progress
        if (inst.mode === 'scroll') {
          inst.progress += (inst.targetProgress - inst.progress) * 0.12;
          if (Math.abs(inst.targetProgress - inst.progress) < 0.0005) inst.progress = inst.targetProgress;
          drawCompassProgress(inst, inst.progress);
        } else if (inst.playing) {
          var elapsed = now - inst.playStart;
          if (elapsed >= 0) {
            var p = Math.min(1, elapsed / 1350);
            inst.progress = p;
            drawCompassProgress(inst, p);
            if (p >= 1) {
              inst.playing = false;
              inst.done = true;
            }
          }
        }

        // 2. Live magnetic compass needle tracking cursor (body 100% static!)
        var rect = inst.svg.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && rect.bottom >= -60 && rect.top <= (window.innerHeight + 60)) {
          var cxS = rect.left + rect.width * 0.5;
          var cyS = rect.top + rect.height * (49 / 92);
          var targetDeg = hasPointer
            ? (Math.atan2(mouseY - cyS, mouseX - cxS) * 180 / Math.PI) + 90
            : Math.sin(now * 0.0012) * 26;
          var diff = ((targetDeg - inst.angle + 540) % 360) - 180;
          inst.vel += diff * 0.085;
          inst.vel *= 0.85;
          inst.angle += inst.vel;
          inst.needle.setAttribute('transform', 'rotate(' + inst.angle.toFixed(2) + ' 90 60)');
        }
      }
      requestAnimationFrame(compassLoopHandler);
    })(performance.now());
  }

  function mountEmblems() {
    mountMonograms();
    mountSignatures();
    mountCompasses();
  }

  function mountMenuIcon(){
    var btns = document.querySelectorAll('[data-navigation-toggle]');
    btns.forEach(function(controlElement){
      if (controlElement.dataset.portfolioIkHamBound) return;
      controlElement.dataset.portfolioIkHamBound = '1';
      controlElement.setAttribute('aria-label', 'Open menu');
      controlElement.setAttribute('aria-expanded', 'false');
      controlElement.setAttribute('tabindex', '0');

      function syncStateHandler(){
        var navMenu = document.querySelector('[data-navigation-drawer]');
        var isOpen = controlElement.getAttribute('aria-expanded') === 'true'
          || (navMenu && (navMenu.classList.contains('is-open') || navMenu.getAttribute('data-portfolio-nav-open') === 'true'));
        controlElement.classList.toggle('portfolio-ik-ham-open', !!isOpen);
      }

      controlElement.addEventListener('mouseenter', function(){ controlElement.classList.add('portfolio-ik-ham-hover'); });
      controlElement.addEventListener('mouseleave', function(){ controlElement.classList.remove('portfolio-ik-ham-hover'); });
      controlElement.addEventListener('click', function(){
        if (window.__portfolioDrawerManaged) return;
        var next = !controlElement.classList.contains('portfolio-ik-ham-open');
        controlElement.classList.toggle('portfolio-ik-ham-open', next);
        controlElement.setAttribute('aria-expanded', next ? 'true' : 'false');
        controlElement.setAttribute('aria-label', next ? 'Close menu' : 'Open menu');
      });
      controlElement.addEventListener('keydown', function(e){
        if (window.__portfolioDrawerManaged) return;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); controlElement.click(); }
      });
      document.addEventListener('keydown', function(e){
        if (window.__portfolioDrawerManaged) return;
        if (e.key === 'Escape' && controlElement.classList.contains('portfolio-ik-ham-open')) {
          controlElement.classList.remove('portfolio-ik-ham-open');
          controlElement.setAttribute('aria-expanded', 'false');
          controlElement.setAttribute('aria-label', 'Open menu');
        }
      });

      var mo = new MutationObserver(syncStateHandler);
      mo.observe(controlElement, { attributes: true, attributeFilter: ['aria-expanded', 'class'] });
    });
  }

  function mountOpeningMarquee(){
    var layer = document.getElementById('intro-type-track');
    if (!layer || layer.dataset.portfolioIkMqInit) return;
    layer.dataset.portfolioIkMqInit = '1';
    var tracks = Array.prototype.slice.call(layer.querySelectorAll('.portfolio-ik-mq-track'));
    var state = tracks.map(function(targetElement){
      return { el: targetElement, dir: parseFloat(targetElement.dataset.portfolioDir || '-1'), x: 0, segW: 0 };
    });
    function measureHandler(){
      state.forEach(function(s){
        var firstSpan = s.el.querySelector('span');
        if (firstSpan) {
          s.segW = firstSpan.getBoundingClientRect().width;
          if (s.dir > 0 && s.x === 0) s.x = -s.segW;
        }
      });
    }
    measureHandler();
    window.addEventListener('resize', measureHandler);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureHandler);

    var lastScrollY = window.scrollY;
    var scrollVel = 0;
    var lastTime = performance.now();

    function tickHandler(now){
      requestAnimationFrame(tickHandler);
      var dt = Math.min((now - lastTime) * 0.001, 0.05);
      lastTime = now;

      var rect = layer.getBoundingClientRect();
      if (rect.bottom < -120 || rect.top > window.innerHeight + 120) return;

      var curY = window.scrollY;
      var instVel = Math.abs(curY - lastScrollY);
      lastScrollY = curY;
      scrollVel += (instVel - scrollVel) * 0.14;

      var baseSpeed = 58; // px/sec steady glide
      var boost = Math.min(scrollVel * 9.5, 420); // smooth scroll momentum boost matching _9

      state.forEach(function(s){
        if (s.segW < 50) { measureHandler(); return; }
        s.x += s.dir * (baseSpeed + boost) * dt;
        if (s.dir < 0 && s.x <= -s.segW) s.x += s.segW;
        if (s.dir > 0 && s.x >= 0) s.x -= s.segW;
        s.el.style.transform = 'translate3d(' + s.x.toFixed(2) + 'px, 0, 0)';
      });
    }
    requestAnimationFrame(tickHandler);
  }

  function mountPhraseMotion(){
    var svg = document.getElementById('tech-heading-art');
    if (!svg || svg.dataset.portfolioIkBound) return;
    svg.dataset.portfolioIkBound = '1';
    var strokes = Array.prototype.slice.call(svg.querySelectorAll('.portfolio-ik-pon-mask'));
    var lens = strokes.map(function(p){
      var l = p.getTotalLength();
      p.style.strokeDasharray = l + ' ' + (l + 16);
      p.style.strokeDashoffset = l;
      return l;
    });

    var played = false;
    var animId = 0;

    function resetHandler(){
      if (animId) { cancelAnimationFrame(animId); animId = 0; }
      played = false;
      strokes.forEach(function(p, i){ p.style.strokeDashoffset = lens[i]; });
    }

    function easeOutCubicHandler(t){ return 1 - Math.pow(1 - t, 3); }

    function playHandler(){
      if (played) return;
      played = true;
      var t0 = performance.now();
      var dur = 960;
      var spans = [[0.0, 0.44], [0.39, 0.84], [0.78, 1.0]];
      function stepHandler(now){
        var p = Math.min(1, (now - t0) / dur);
        strokes.forEach(function(targetElement, i){
          var s = spans[i][0], e = spans[i][1];
          var local = Math.min(1, Math.max(0, (p - s) / (e - s)));
          targetElement.style.strokeDashoffset = (lens[i] * (1 - easeOutCubicHandler(local))).toFixed(2);
        });
        if (p < 1) animId = requestAnimationFrame(stepHandler);
        else animId = 0;
      }
      animId = requestAnimationFrame(stepHandler);
    }

    function onScrollHandler(){
      var r = svg.getBoundingClientRect();
      var vh = window.innerHeight;
      if (!played && r.top <= vh * 0.62 && r.bottom > 0) playHandler();
      else if (played && r.top > vh * 0.98) resetHandler();
    }

    window.addEventListener('scroll', onScrollHandler, { passive: true });
    window.addEventListener('resize', onScrollHandler, { passive: true });
    onScrollHandler();
  }

  function easeArrowRotation(t){
    return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
  }

  function mountOrbitArrows(){
    document.querySelectorAll('[data-portfolio-btn-motion-hover]').forEach(function(controlElement){
      var containerElement = controlElement.querySelector('.portfolio-ik-va-wrap');
      if (!containerElement || controlElement.dataset.portfolioIkOrbBound) return;
      controlElement.dataset.portfolioIkOrbBound = '1';

      var scrollTrack = containerElement.querySelector('.portfolio-ik-orb-track');
      var head  = containerElement.querySelector('.portfolio-ik-orb-head');
      var totalLen = scrollTrack.getTotalLength();
      var lapLen = totalLen * 0.5; // 1 full rounded-square perimeter (~45.5px)
      // At rest: crisp 90-deg bent L-arrow ending DEAD-STRAIGHT on the top horizontal edge (exact 0° heading!)
      var baseSegLen = lapLen * 0.355;
      var restTail = 0.0;

      function renderAtHandler(progress){
        // progress in [0..1] = 1 full 360° revolution around the rounded square
        var eased = easeArrowRotation(progress);
        // Subtle kinetic speed-stretch in middle of orbit (peaks at progress=0.5)
        var speedBell = Math.sin(progress * Math.PI);
        var segLen = baseSegLen + lapLen * 0.12 * speedBell;
        var tailPos = restTail + eased * lapLen;
        var headPos = tailPos + segLen;

        // Place visible stroke window [tailPos .. headPos] seamlessly on 2-lap track
        scrollTrack.style.strokeDasharray = segLen.toFixed(2) + ' ' + totalLen.toFixed(2);
        scrollTrack.style.strokeDashoffset = (-tailPos).toFixed(2);

        // Compute exact leading point & tangent angle along the rounded square
        var hSample = headPos % lapLen;
        var p1 = scrollTrack.getPointAtLength(hSample);
        var p0 = scrollTrack.getPointAtLength((hSample - 0.6 + lapLen) % lapLen);
        var ang = Math.atan2(p1.y - p0.y, p1.x - p0.x) * (180 / Math.PI);
        head.setAttribute('transform', 'translate(' + p1.x.toFixed(2) + ' ' + p1.y.toFixed(2) + ') rotate(' + ang.toFixed(2) + ')');
      }

      // Initial resting pose
      renderAtHandler(0);

      var rafId = 0;
      var running = false;

      function triggerOrbitHandler(){
        if (running) return;
        running = true;
        var t0 = performance.now();
        var dur = 680; // 1 silky complete 360° square revolution
        function tickHandler(now){
          var p = Math.min(1, (now - t0) / dur);
          renderAtHandler(p);
          if (p < 1) {
            rafId = requestAnimationFrame(tickHandler);
          } else {
            renderAtHandler(0); // exact clean home lock
            running = false;
            rafId = 0;
          }
        }
        rafId = requestAnimationFrame(tickHandler);
      }

      controlElement.addEventListener('mouseenter', triggerOrbitHandler);
      controlElement.addEventListener('touchstart', triggerOrbitHandler, { passive: true });
    });
  }

  function mountTouchFallback(){
    var controlElement = document.querySelector('[data-portfolio-home-swipe-toggle]');
    if (!controlElement || controlElement.dataset.portfolioIkLockFixed) return;
    controlElement.dataset.portfolioIkLockFixed = '1';
    var locked = false;
    var icUn = controlElement.querySelector('.action-motion-wrap.portfolio-is-unlocked');
    var icLk = controlElement.querySelector('.action-motion-wrap.portfolio-is-locked');
    var descUn = document.querySelector('[data-portfolio-home-swipe-desc="unlocked"] .portfolio-text-eyebrow');
    var descLk = document.querySelector('[data-portfolio-home-swipe-desc="locked"] .portfolio-text-eyebrow');

    function applyLockUIHandler(isLocked){
      controlElement.setAttribute('aria-pressed', isLocked ? 'true' : 'false');
      controlElement.setAttribute('data-portfolio-scroll-disabled', isLocked ? 'true' : 'false');
      var wrapEl = controlElement.closest('.portfolio-home-hero-touch-controls-wrap');
      if (wrapEl) wrapEl.setAttribute('data-portfolio-ik-locked', isLocked ? 'true' : 'false');
      if (icUn) icUn.style.display = isLocked ? 'none' : 'flex';
      if (icLk) icLk.style.display = isLocked ? 'flex' : 'none';
      if (descUn) { descUn.style.transition = 'transform 0.32s cubic-bezier(0.76,0,0.24,1)'; descUn.style.transform = isLocked ? 'translateY(-100%)' : 'translateY(0%)'; }
      if (descLk) { descLk.style.transition = 'transform 0.32s cubic-bezier(0.76,0,0.24,1)'; descLk.style.transform = isLocked ? 'translateY(0%)' : 'translateY(100%)'; }
      document.documentElement.style.overflow = isLocked ? 'hidden' : '';
      document.body.style.overflow = isLocked ? 'hidden' : '';
      if (window.lenis) {
        try { isLocked ? window.lenis.stop() : window.lenis.start(); } catch(e){}
      }
    }

    document.addEventListener('portfolio:portrait-unavailable', function () {
      if (!locked) return;
      locked = false;
      applyLockUIHandler(false);
    });

    controlElement.addEventListener('click', function(e){
      e.preventDefault();
      e.stopImmediatePropagation();
      locked = !locked;
      if (locked) window.scrollTo(0, 0);
      applyLockUIHandler(locked);
    }, true);
  }

  function mountArrowEffects(){ mountOrbitArrows(); mountTouchFallback(); }

  function mountWorkGridScroll(){
    var grid = document.querySelector('[data-project-grid]');
    if (!grid || grid.dataset.portfolioIkWorksInit) return;
    grid.dataset.portfolioIkWorksInit = '1';
    // Match exact alternating HIGH / LOW / HIGH / LOW 4-column checkerboard stagger:
    // Col 0 & 2 (even): 5rem -> 0rem | Col 1 & 3 (odd): 25rem -> 0rem (scrubbed top-bottom to bottom-top on desktop >= 992px)
    var cardElements = Array.prototype.slice.call(grid.querySelectorAll(':scope > .project-card'));
    if (!cardElements.length) cardElements = Array.prototype.slice.call(grid.querySelectorAll('.collection-entry'));

    var curProgress = -1;
    function updateHandler(){
      var isDesktop = window.innerWidth >= 992;
      if (!isDesktop) {
        if (curProgress !== -2) {
          cardElements.forEach(function(targetElement){ targetElement.style.transform = ''; });
          curProgress = -2;
        }
        return;
      }
      var r = grid.getBoundingClientRect();
      var vh = window.innerHeight;
      var total = vh + r.height;
      var p = Math.min(1, Math.max(0, (vh - r.top) / Math.max(1, total)));
      if (Math.abs(p - curProgress) < 0.0004) return;
      curProgress = p;
      var remPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      cardElements.forEach(function(targetElement, i){
        var isCenterCol = (i % 3) === 1;
        var startRem = isCenterCol ? 20 : 5;
        var yPx = (1 - p) * startRem * remPx;
        targetElement.style.transform = 'translate3d(0,' + yPx.toFixed(2) + 'px,0)';
      });
    }

    var ticking = false;
    function scheduleHandler(){
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(function(){ ticking = false; updateHandler(); });
      }
    }
    window.addEventListener('scroll', scheduleHandler, { passive: true });
    window.addEventListener('resize', function(){ curProgress = -1; scheduleHandler(); }, { passive: true });
    updateHandler();
  }

  function drawInactiveIcons(){
    var host = document.getElementById('off-tech-icon-gallery');
    if (!host || host.dataset.portfolioIkBound) return;
    host.dataset.portfolioIkBound = '1';
    var items = Array.prototype.slice.call(host.querySelectorAll('.portfolio-ik-oi-item'));
    if (items.length < 2) return;
    // Exact reef.riv (off-icons) Solo timeline: 40 frames @ 60fps, speed 0.45x, hard-cut every 10 frames (370.37ms)
    var STEP_MS = (10 / (60 * 0.45)) * 1000;
    var count = items.length;
    var activeIdx = 0;
    var elapsed = 0;
    var lastTs = null;

    function tickHandler(now){
      requestAnimationFrame(tickHandler);
      if (document.hidden) { lastTs = null; return; }
      var r = host.getBoundingClientRect();
      if (r.bottom < -120 || r.top > window.innerHeight + 120) { lastTs = null; return; }
      if (lastTs === null) { lastTs = now; return; }
      elapsed += Math.min(now - lastTs, 100);
      lastTs = now;
      var nextIdx = Math.floor(elapsed / STEP_MS) % count;
      if (nextIdx !== activeIdx) {
        items[activeIdx].classList.remove('portfolio-is-active');
        activeIdx = nextIdx;
        items[activeIdx].classList.add('portfolio-is-active');
      }
    }
    requestAnimationFrame(tickHandler);
  }

  function mountAnchorIndicators(){ drawInactiveIcons(); }

  onReady(mountEmblems);
  onReady(mountMenuIcon);
  onReady(mountOpeningMarquee);
  onReady(mountPhraseMotion);
  onReady(mountArrowEffects);
  onReady(mountWorkGridScroll);
  onReady(mountAnchorIndicators);
})();
