(() => {
  'use strict';

  function mountPortraitCanvas() {
    var canvas = document.getElementById('portrait-render-canvas');
    if (!canvas || canvas.dataset.portfolioIkGlInit) return;
    canvas.dataset.portfolioIkGlInit = '1';

    const root = document.documentElement;
    let disposeRenderer = null;

    function showStaticPortrait() {
      if (disposeRenderer) {
        disposeRenderer();
        disposeRenderer = null;
      }
      if (!root.classList.contains('portfolio-portrait-unavailable')) {
        root.classList.add('portfolio-portrait-unavailable', 'portfolio-ik-hero-ready', 'portfolio-ik-hero-settled');
        document.dispatchEvent(new Event('portfolio:portrait-unavailable'));
      }
    }

    function startRenderer() {
      if (disposeRenderer) return;
      const cleanup = [];
      try {
        const gl = canvas.getContext('webgl2', {
          alpha: true,
          premultipliedAlpha: false,
          antialias: true,
          powerPreference: 'default'
        });
        if (!gl || gl.isContextLost() || typeof portraitShaders === 'undefined') {
          showStaticPortrait();
          return;
        }
        disposeRenderer = () => {
          while (cleanup.length) cleanup.pop()();
        };
        createPortraitRenderer(canvas, gl, cleanup, showStaticPortrait);
      } catch (error) {
        showStaticPortrait();
        console.warn('Portrait rendering unavailable', error);
      }
    }

    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      showStaticPortrait();
    });
    canvas.addEventListener('webglcontextrestored', startRenderer);
    window.addEventListener('online', startRenderer);
    // Avoid compiling the hero WebGL2 fluid pipeline when landing deep on #ik-works.
    if ((!window.portfolioHome || window.portfolioHome.away) &&
        canvas.getBoundingClientRect().bottom <= -window.innerHeight && 'IntersectionObserver' in window) {
      const heroObserver = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        heroObserver.disconnect();
        startRenderer();
      }, { rootMargin: '600px 0px' });
      heroObserver.observe(canvas);
    } else {
      startRenderer();
    }
  }

  function createPortraitRenderer(canvas, gl, cleanup, showStaticPortrait) {
    const root = document.documentElement;

    function listen(target, type, handler, options) {
      target.addEventListener(type, handler, options);
      cleanup.push(() => target.removeEventListener(type, handler, options));
    }

    var extColorFloat = gl.getExtension('EXT_color_buffer_float');
    var extHalfFloat = gl.getExtension('EXT_color_buffer_half_float');
    gl.getExtension('OES_texture_float_linear');
    gl.getExtension('OES_texture_half_float_linear');

    var useFloat = !!(extColorFloat || extHalfFloat);
    var texInternal = useFloat ? gl.RGBA16F : gl.RGBA8;
    var texType = useFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;

    function compilePortraitShader(type, src) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      cleanup.push(() => gl.deleteShader(shader));
      return shader;
    }

    // Every pass uses the same vertex shader. Submit all compilation/link
    // work once, then check link status. Reading each COMPILE_STATUS before
    // the next shader is submitted serializes the graphics driver on startup.
    const vertexShader = compilePortraitShader(gl.VERTEX_SHADER, portraitShaders.vertex);
    const programs = {}, fragments = {};
    for (const [name, source] of Object.entries(portraitShaders.passes)) {
      const fragment = fragments[name] = compilePortraitShader(gl.FRAGMENT_SHADER, source);
      const program = programs[name] = gl.createProgram();
      cleanup.push(() => gl.deleteProgram(program));
      gl.attachShader(program, vertexShader);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
    }
    for (const [name, program] of Object.entries(programs)) {
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) || gl.getShaderInfoLog(fragments[name]) ||
          gl.getShaderInfoLog(vertexShader) || 'Portrait program could not be linked');
      }
    }

    // Uniform locations are invariant after linking; a per-frame lookup can
    // force synchronization with the GL driver. Cache all locations once.
    const uniforms = {};
    uniforms.composite = {uAspect:gl.getUniformLocation(programs.composite,'uAspect'),uBounds:gl.getUniformLocation(programs.composite,'uBounds'),uFilter:gl.getUniformLocation(programs.composite,'uFilter'),uMouse:gl.getUniformLocation(programs.composite,'uMouse'),uScroll:gl.getUniformLocation(programs.composite,'uScroll'),uSigLock:gl.getUniformLocation(programs.composite,'uSigLock'),uSimSize:gl.getUniformLocation(programs.composite,'uSimSize'),uSuit:gl.getUniformLocation(programs.composite,'uSuit'),uSweater:gl.getUniformLocation(programs.composite,'uSweater'),uTime:gl.getUniformLocation(programs.composite,'uTime'),uVelocity:gl.getUniformLocation(programs.composite,'uVelocity')};
    uniforms.deposit = {uEnd:gl.getUniformLocation(programs.deposit,'uEnd'),uForce:gl.getUniformLocation(programs.deposit,'uForce'),uRadiusUv:gl.getUniformLocation(programs.deposit,'uRadiusUv'),uStart:gl.getUniformLocation(programs.deposit,'uStart'),uTarget:gl.getUniformLocation(programs.deposit,'uTarget')};
    uniforms.divergence = {uDt:gl.getUniformLocation(programs.divergence,'uDt'),uPx:gl.getUniformLocation(programs.divergence,'uPx'),uVelocity:gl.getUniformLocation(programs.divergence,'uVelocity')};
    uniforms.gradient = {uDt:gl.getUniformLocation(programs.gradient,'uDt'),uPressure:gl.getUniformLocation(programs.gradient,'uPressure'),uPx:gl.getUniformLocation(programs.gradient,'uPx'),uVelocity:gl.getUniformLocation(programs.gradient,'uVelocity')};
    uniforms.pressure = {uDivergence:gl.getUniformLocation(programs.pressure,'uDivergence'),uPressure:gl.getUniformLocation(programs.pressure,'uPressure'),uPx:gl.getUniformLocation(programs.pressure,'uPx'),uStraightness:gl.getUniformLocation(programs.pressure,'uStraightness')};
    uniforms.transport = {uDissipation:gl.getUniformLocation(programs.transport,'uDissipation'),uDt:gl.getUniformLocation(programs.transport,'uDt'),uFboSize:gl.getUniformLocation(programs.transport,'uFboSize'),uVelocity:gl.getUniformLocation(programs.transport,'uVelocity')};
    var vao = gl.createVertexArray();
    cleanup.push(() => gl.deleteVertexArray(vao));
    gl.bindVertexArray(vao);
    var vbo = gl.createBuffer();
    cleanup.push(() => gl.deleteBuffer(vbo));
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    function allocateSurface(w, h) {
      var renderTexture = gl.createTexture();
      cleanup.push(() => gl.deleteTexture(renderTexture));
      gl.bindTexture(gl.TEXTURE_2D, renderTexture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, texInternal, w, h, 0, gl.RGBA, texType, null);
      var renderTarget = gl.createFramebuffer();
      cleanup.push(() => gl.deleteFramebuffer(renderTarget));
      gl.bindFramebuffer(gl.FRAMEBUFFER, renderTarget);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, renderTexture, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error('Portrait framebuffer is incomplete');
      }
      return { fbo: renderTarget, tex: renderTexture, w: w, h: h };
    }
    function allocateSurfacePair(w, h) {
      var a = allocateSurface(w, h), b = allocateSurface(w, h);
      return {
        read: a, write: b,
        swap() { [this.read, this.write] = [this.write, this.read]; }
      };
    }

    // Exact 0.1x viewport simulation grid (p9.options.resolution = 0.1)
    var simW = Math.max(80, Math.round(window.innerWidth * 0.1));
    var simH = Math.max(54, Math.round(window.innerHeight * 0.1));
    var velocity   = allocateSurfacePair(simW, simH);
    var pressure   = allocateSurfacePair(simW, simH);
    var divergence = allocateSurface(simW, simH);

    // Both studio cutouts share the same face pixels, eye line and bottom crop.
    const portraitFrame = [163, 90, 698, 934];

    function uploadPortraitImage(url, onReady) {
      var t = gl.createTexture();
      cleanup.push(() => gl.deleteTexture(t));
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0,0,0,0]));
      var img = new Image();
      cleanup.push(() => { img.onload = img.onerror = null; });
      img.onload = function () {
        try {
          gl.bindTexture(gl.TEXTURE_2D, t);
          // Align each source cutout to the portrait shader's square texture space.
          const textureCanvas = document.createElement('canvas');
          textureCanvas.width = textureCanvas.height = 1024;
          const context = textureCanvas.getContext('2d');
          if (!context) {
            showStaticPortrait();
            return;
          }
          context.imageSmoothingQuality = 'high';
          context.drawImage(img, ...portraitFrame);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textureCanvas);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          if (gl.getError() !== gl.NO_ERROR) {
            showStaticPortrait();
            return;
          }
          if (onReady) onReady();
        } catch (error) {
          showStaticPortrait();
          console.warn('Portrait texture unavailable', error);
        }
      };
      img.onerror = showStaticPortrait;
      img.src = url;
      return t;
    }

    var sweaterReady = false;
    var heroRevealed = false;
    var hasPaintedPortrait = false;
    var revealTimer;
    function revealPortrait() {
      root.classList.add('portfolio-ik-hero-ready', 'portfolio-ik-hero-settled');
    }
    // Open the page on the existing schedule while image decoding is still pending.
    const startupTimer = setTimeout(function () {
      if (!heroRevealed) { heroRevealed = true; revealPortrait(); }
    }, 1600);
    cleanup.push(() => {
      clearTimeout(startupTimer);
      clearTimeout(revealTimer);
    });
    listen(window, 'scroll', function () {
      if (window.scrollY > 2) revealPortrait();
    }, { passive: true });

    var texSweater = uploadPortraitImage('assets/images/hero-sweater-studio.webp', function () { sweaterReady = true; });
    // Keep the sweater visible while the alternate portrait decodes.
    var suitReady = false;
    var texSuit = uploadPortraitImage('assets/images/hero-suit-studio.webp', function () { suitReady = true; });

    function fitCanvasToPortrait() {
      var rect = canvas.parentElement.getBoundingClientRect();
      const lowMemory = !!navigator.deviceMemory && navigator.deviceMemory <= 4;
      const budget = lowMemory ? 1800000 : 3600000;
      var dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(budget / Math.max(1,rect.width*rect.height)));
      var w = Math.max(1, Math.floor(rect.width * dpr));
      var h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    }
    fitCanvasToPortrait();
    listen(window, 'resize', fitCanvasToPortrait);
    if ('ResizeObserver' in window) {
      const observer=new ResizeObserver(fitCanvasToPortrait);
      observer.observe(canvas.parentElement);
      cleanup.push(()=>observer.disconnect());
    }

    // Smooth input tracking + exact c9 autonomous idle wave (2500ms initial, 2000ms after mouse stop)
    var pointerActivity = {
      moving: true,
      wasMoving: true,
      idleSince: performance.now(),
      idleTimer: null
    };

    function startIdleMotion() {
      pointerActivity.moving = false;
      pointerActivity.idleSince = performance.now();
    }

    pointerActivity.idleTimer = setTimeout(startIdleMotion, 2500);
    cleanup.push(() => clearTimeout(pointerActivity.idleTimer));

    var rawX = 0, rawY = 0;       // latest raw NDC [-1, 1]
    var smoothX = 0, smoothY = 0; // silky eased cursor NDC for zero-skip ribbon
    var prevX = 0, prevY = 0;
    var easedMouseX = 0, easedMouseY = 0;
    var hasPointer = false;
    var uiSuppressUntil = 0;
    var pointerOverUI = false;

    function trackPortraitPointer(clientX, clientY) {
      var r = canvas.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      var nx = ((clientX - r.left) / r.width) * 2.0 - 1.0;
      var ny = 1.0 - ((clientY - r.top) / r.height) * 2.0;
      rawX = nx;
      rawY = ny;
      if (!hasPointer) {
        smoothX = nx; smoothY = ny;
        prevX = nx; prevY = ny;
        hasPointer = true;
      }
      pointerActivity.moving = true;
      clearTimeout(pointerActivity.idleTimer);
      pointerActivity.idleTimer = setTimeout(startIdleMotion, 2000);
    }

    function isOverHeroUIHandler(targetNode) {
      return !!(targetNode && targetNode.closest && targetNode.closest('button, a, .portfolio-home-hero-touch-controls-wrap, .site-navigation, .campus-card'));
    }

    function suppressHeroFluidHandler(ms) {
      uiSuppressUntil = Math.max(uiSuppressUntil, performance.now() + (ms || 450));
      smoothX = rawX; smoothY = rawY;
      prevX = rawX; prevY = rawY;
    }

    listen(window, 'pointerdown', function (e) {
      if (isOverHeroUIHandler(e.target)) { pointerOverUI = true; suppressHeroFluidHandler(500); }
    }, true);
    listen(window, 'touchstart', function (e) {
      if (isOverHeroUIHandler(e.target)) { pointerOverUI = true; suppressHeroFluidHandler(500); }
    }, { capture: true, passive: true });
    listen(window, 'click', function (e) {
      if (isOverHeroUIHandler(e.target)) { suppressHeroFluidHandler(500); }
    }, true);

    listen(window, 'mousemove', function (e) {
      if (isOverHeroUIHandler(e.target)) { pointerOverUI = true; suppressHeroFluidHandler(180); return; }
      pointerOverUI = false;
      trackPortraitPointer(e.clientX, e.clientY);
    }, { passive: true });
    listen(window, 'touchmove', function (e) {
      if (isOverHeroUIHandler(e.target)) { pointerOverUI = true; suppressHeroFluidHandler(220); return; }
      pointerOverUI = false;
      if (e.touches && e.touches[0]) trackPortraitPointer(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });

    function power1InOutHandler(t) {
      return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    }

    // Exact c9 timeline: 0..2.5s down -> 2.5..4.0s pause -> 4.0..6.5s up -> 6.5..9.5s repeatDelay
    function sampleIdleNDCHandler(elapsedSec) {
      var cycle = elapsedSec % 9.5;
      var px = 0, py = 0;
      if (cycle < 2.5) {
        var t = cycle / 2.5;
        py = t;
        px = power1InOutHandler(t);
      } else if (cycle < 4.0) {
        py = 1; px = 1;
      } else if (cycle < 6.5) {
        var t2 = (cycle - 4.0) / 2.5;
        py = 1 - t2;
        px = 1 - power1InOutHandler(t2);
      } else {
        py = 0; px = 0;
      }
      return {
        x: -Math.cos(px * Math.PI * 4.0) * 0.75,
        y:  Math.cos(py * Math.PI)       * 0.50
      };
    }

    function bindTexHandler(unit, renderTexture) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, renderTexture);
    }
    function drawQuadHandler() {
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    var trackEl = document.querySelector('[data-portrait-scroll="track"]');
    var targetEl = document.querySelector('[data-portrait-scroll="target"]');
    var signatureMarker = document.querySelector('.intro-motion-tracker');
    var sigLockAmt = 0;

    var startMs = performance.now();
    var lastFrameMs = startMs;

    let frameRequest=0;
    let portraitVisible=true;
    let fluidSettled=false;
    function schedulePortrait(){
      if(!frameRequest && portraitVisible && !document.hidden) frameRequest=requestAnimationFrame(paintFrame);
    }
    if('IntersectionObserver' in window){
      const visibility=new IntersectionObserver(([entry])=>{
        portraitVisible=entry.isIntersecting;
        if(!portraitVisible){cancelAnimationFrame(frameRequest);frameRequest=0;}
        else {lastFrameMs=performance.now();schedulePortrait();}
      },{rootMargin:'120px 0px'});
      visibility.observe(canvas);
      cleanup.push(()=>visibility.disconnect());
    }
    listen(document,'visibilitychange',()=>{
      if(document.hidden){cancelAnimationFrame(frameRequest);frameRequest=0;}
      else {lastFrameMs=performance.now();schedulePortrait();}
    });
    listen(window,'pagehide',()=>{cancelAnimationFrame(frameRequest);frameRequest=0;});
    listen(window,'pageshow',()=>{lastFrameMs=performance.now();schedulePortrait();});
    cleanup.push(() => cancelAnimationFrame(frameRequest));
    function paintFrame(now) {
      frameRequest=0;
      if(!portraitVisible||document.hidden)return;
      schedulePortrait();

      // Frame-rate independent smooth dt (works seamlessly on 60Hz, 120Hz, 144Hz with ZERO stutter/skip!)
      var rawDt = Math.min(Math.max((now - lastFrameMs) * 0.001, 0.001), 0.05);
      lastFrameMs = now;
      var dtRatio = rawDt * 60.0; // 1.0 at 60Hz, 0.5 at 120Hz

      var cRect = canvas.getBoundingClientRect();
      if (cRect.bottom < -120 || cRect.width <= 0 || cRect.height <= 0) return;

      var aspect = canvas.width / Math.max(1, canvas.height);
      var tSec = (now - startMs) * 0.001;

      // Exact signature-state detection (matches #ik-signature-anim .hero-rive-tracker trigger):
      // Active (fluid + 2.5D motion ON) whenever signature hasn't appeared; locked OFF once signature draws in!
      var sigVisible = false;
      if (signatureMarker) {
        sigVisible = (window.innerHeight * 0.5 - signatureMarker.getBoundingClientRect().top) > 1;
      }
      var sigTarget = sigVisible ? 1.0 : 0.0;
      sigLockAmt += (sigTarget - sigLockAmt) * (1.0 - Math.pow(1.0 - 0.14, dtRatio));
      if(Math.abs(sigTarget-sigLockAmt)<0.0001) sigLockAmt=sigTarget;

      // Exact O9 eased head parallax (active until signature appears, eases cleanly to center when locked)
      var headEase = 1.0 - Math.pow(1.0 - 0.025, dtRatio);
      var mxTarget = (!sigVisible && pointerActivity.moving) ? rawX : 0;
      var myTarget = (!sigVisible && pointerActivity.moving) ? rawY : 0;
      easedMouseX += (mxTarget - easedMouseX) * headEase;
      easedMouseY += (myTarget - easedMouseY) * headEase;

      // Silky cursor tracking for fluid (slight inertia eliminates jitter & jerky mouse jumps)
      var startU, startV, endU, endV, diffX, diffY;
      var radU = 9.5 / simW; // Exact IO half-width: 0.5 * cursor_size(18) / simW
      var radV = 9.5 / simH;

      if (pointerActivity.moving) {
        if (!hasPointer) {
          diffX = 0; diffY = 0;
          startU = 0.5; startV = 0.5; endU = 0.5; endV = 0.5;
        } else {
          var followEase = 1.0 - Math.pow(1.0 - 0.34, dtRatio);
          prevX = smoothX;
          prevY = smoothY;
          smoothX += (rawX - smoothX) * followEase;
          smoothY += (rawY - smoothY) * followEase;
          diffX = smoothX - prevX;
          diffY = smoothY - prevY;
          startU = Math.min(Math.max(prevX * 0.5 + 0.5, radU), 1.0 - radU);
          startV = Math.min(Math.max(prevY * 0.5 + 0.5, radV), 1.0 - radV);
          endU   = Math.min(Math.max(smoothX * 0.5 + 0.5, radU), 1.0 - radU);
          endV   = Math.min(Math.max(smoothY * 0.5 + 0.5, radV), 1.0 - radV);
        }
      } else {
        var idle = sampleIdleNDCHandler((now - pointerActivity.idleSince) * 0.001);
        if (pointerActivity.wasMoving) {
          smoothX = idle.x; smoothY = idle.y;
          prevX = idle.x;   prevY = idle.y;
        }
        prevX = smoothX;
        prevY = smoothY;
        smoothX = idle.x;
        smoothY = idle.y;
        diffX = smoothX - prevX;
        diffY = smoothY - prevY;
        startU = Math.min(Math.max(prevX * 0.5 + 0.5, radU), 1.0 - radU);
        startV = Math.min(Math.max(prevY * 0.5 + 0.5, radV), 1.0 - radV);
        endU   = Math.min(Math.max(smoothX * 0.5 + 0.5, radU), 1.0 - radU);
        endV   = Math.min(Math.max(smoothY * 0.5 + 0.5, radV), 1.0 - radV);
      }
      pointerActivity.wasMoving = pointerActivity.moving;

      // Compute Sticky-Hero Scroll Progress; fluid stays active until signature actually appears!
      var scrollProg = 0;
      if (trackEl) {
        var tr = trackEl.getBoundingClientRect();
        scrollProg = Math.min(Math.max(-tr.top / Math.max(1, window.innerHeight), 0), 1);
      }
      var uiBlocked = pointerOverUI || (now < uiSuppressUntil);
      var fluidEnabled = !sigVisible && !uiBlocked;

      // --- Exact p9 Fluid Simulation Passes (frame-rate compensated!) ---
      var simDt = 0.014 * dtRatio;
      var simDissipation = Math.pow(fluidEnabled ? 0.96 : 0.80, dtRatio);
      var forceX = fluidEnabled ? diffX * 0.5 * 50.0 : 0.0;
      var forceY = fluidEnabled ? diffY * 0.5 * 50.0 : 0.0;

      if (sigLockAmt===1 && !fluidEnabled) {
        if(!fluidSettled) {
          gl.clearColor(0,0,0,0);
          [velocity.read,velocity.write,pressure.read,pressure.write,divergence].forEach(surface=>{
            gl.bindFramebuffer(gl.FRAMEBUFFER,surface.fbo);gl.clear(gl.COLOR_BUFFER_BIT);
          });
          fluidSettled=true;
        }
      } else {
        fluidSettled=false;
      gl.viewport(0, 0, simW, simH);

      // 1. BFECC Advection
      gl.useProgram(programs.transport);
      bindTexHandler(0, velocity.read.tex);
      gl.uniform1i(uniforms.transport.uVelocity, 0);
      gl.uniform2f(uniforms.transport.uFboSize, simW, simH);
      gl.uniform1f(uniforms.transport.uDt, simDt);
      gl.uniform1f(uniforms.transport.uDissipation, simDissipation);
      gl.bindFramebuffer(gl.FRAMEBUFFER, velocity.write.fbo);
      drawQuadHandler();
      velocity.swap();

      // 2. Continuous Segment Splat (zero skipping on fast mouse motion!)
      if (Math.abs(forceX) > 0.0001 || Math.abs(forceY) > 0.0001) {
        gl.useProgram(programs.deposit);
        bindTexHandler(0, velocity.read.tex);
        gl.uniform1i(uniforms.deposit.uTarget, 0);
        gl.uniform2f(uniforms.deposit.uStart, startU, startV);
        gl.uniform2f(uniforms.deposit.uEnd, endU, endV);
        gl.uniform2f(uniforms.deposit.uForce, forceX, forceY);
        gl.uniform2f(uniforms.deposit.uRadiusUv, radU, radV);
        gl.bindFramebuffer(gl.FRAMEBUFFER, velocity.write.fbo);
        drawQuadHandler();
        velocity.swap();
      }

      // 3. Divergence (exact qO: / simDt)
      gl.useProgram(programs.divergence);
      bindTexHandler(0, velocity.read.tex);
      gl.uniform1i(uniforms.divergence.uVelocity, 0);
      gl.uniform2f(uniforms.divergence.uPx, 1 / simW, 1 / simH);
      gl.uniform1f(uniforms.divergence.uDt, simDt);
      gl.bindFramebuffer(gl.FRAMEBUFFER, divergence.fbo);
      drawQuadHandler();

      // 4. Poisson Pressure (exact DO: 2*px stencil, straightness = 1.0, 4 iterations)
      gl.useProgram(programs.pressure);
      gl.uniform2f(uniforms.pressure.uPx, 1 / simW, 1 / simH);
      gl.uniform1f(uniforms.pressure.uStraightness, 1.0);
      bindTexHandler(1, divergence.tex);
      gl.uniform1i(uniforms.pressure.uDivergence, 1);
      for (var i = 0; i < 4; i++) {
        bindTexHandler(0, pressure.read.tex);
        gl.uniform1i(uniforms.pressure.uPressure, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, pressure.write.fbo);
        drawQuadHandler();
        pressure.swap();
      }

      // 5. Gradient Subtraction (exact XO: * simDt)
      gl.useProgram(programs.gradient);
      bindTexHandler(0, pressure.read.tex);
      bindTexHandler(1, velocity.read.tex);
      gl.uniform1i(uniforms.gradient.uPressure, 0);
      gl.uniform1i(uniforms.gradient.uVelocity, 1);
      gl.uniform2f(uniforms.gradient.uPx, 1 / simW, 1 / simH);
      gl.uniform1f(uniforms.gradient.uDt, simDt);
      gl.bindFramebuffer(gl.FRAMEBUFFER, velocity.write.fbo);
      drawQuadHandler();
      velocity.swap();

      }

      // --- Sticky-Hero Scroll Shrink (power1.inOut matching O9) ---
      var easedScroll = power1InOutHandler(scrollProg);

      var bx0 = 0, by0 = 0, bx1 = 1, by1 = 1;
      if (targetEl && scrollProg > 0.001) {
        var tg = targetEl.getBoundingClientRect();
        var tx0 = (tg.left - cRect.left) / cRect.width;
        var tx1 = (tg.right - cRect.left) / cRect.width;
        var ty0 = 1.0 - (tg.bottom - cRect.top) / cRect.height;
        var ty1 = 1.0 - (tg.top - cRect.top) / cRect.height;
        bx0 = tx0 * easedScroll;
        by0 = ty0 * easedScroll;
        bx1 = 1.0 + (tx1 - 1.0) * easedScroll;
        by1 = 1.0 + (ty1 - 1.0) * easedScroll;
      }

      var filterAmt = Math.min(Math.max(easedScroll * 1.15, 0), 1);

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(programs.composite);
      bindTexHandler(0, velocity.read.tex);
      bindTexHandler(1, texSweater);
      bindTexHandler(2, suitReady ? texSuit : texSweater);
      gl.uniform1i(uniforms.composite.uVelocity, 0);
      gl.uniform2f(uniforms.composite.uSimSize, simW, simH);
      gl.uniform1i(uniforms.composite.uSweater, 1);
      gl.uniform1i(uniforms.composite.uSuit, 2);
      gl.uniform1f(uniforms.composite.uTime, tSec);
      gl.uniform1f(uniforms.composite.uAspect, aspect);
      gl.uniform2f(uniforms.composite.uMouse, easedMouseX, easedMouseY);
      gl.uniform4f(uniforms.composite.uBounds, bx0, by0, bx1, by1);
      gl.uniform1f(uniforms.composite.uScroll, easedScroll);
      gl.uniform1f(uniforms.composite.uFilter, filterAmt);
      gl.uniform1f(uniforms.composite.uSigLock, sigLockAmt);
      drawQuadHandler();

      // Keep the fallback visible until the sweater has rendered on a recovered context.
      if (sweaterReady && !hasPaintedPortrait) {
        hasPaintedPortrait = true;
        root.classList.remove('portfolio-portrait-unavailable');
      }
      if (sweaterReady && !heroRevealed) {
        heroRevealed = true;
        root.classList.add('portfolio-ik-hero-ready');
        revealTimer = setTimeout(revealPortrait, 720);
      }
    }

    schedulePortrait();
  }

  portfolioTiming.whenDocumentIsReady(mountPortraitCanvas);
})();
