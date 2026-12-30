// The same family of ink lines continues from the opening image into the story.
// A single dynamic vertex buffer draws the contours, never a full-screen noise pass.
(() => {
  const reduced = () => window.portfolioMotion?.reduced.matches === true;
  const grid = document.getElementById('ik-works');
  const story = document.querySelector('#story');

  if (!grid && !story) return;
  const host = grid || document.body;

  const colors = {
    autonav: [25, 124, 165],
    flofanesia: [92, 131, 86],
    'class-facilitator': [67, 121, 198],
    'virtual-reality': [245, 110, 85],
    'cybersecurity-intern': [57, 211, 249],
    'penetration-tester': [61, 107, 145],
    work: [62, 166, 205],
  };
  const scene = grid ? 'work' : Object.keys(colors).find(name => host.classList.contains(name));
  const ink = colors[scene] || colors.work;
  const dark = Boolean(grid) || scene === 'virtual-reality' || scene === 'cybersecurity-intern';
  const { min, max, cos, sin, PI, exp, abs } = Math;
  const bg = grid ? '#080d1a' : getComputedStyle(story).backgroundColor;
  const points = 112,
    bands = 14;
  const vertices = new Float32Array((bands * (points + 1) * 2 + (bands - 1) * 2) * 4);
  const centers = new Float32Array(bands * (points + 1) * 2);
  const lineAlphas = new Float32Array(bands);
  const samples = Array.from({length: points + 1}, (_, j) => {
    const u = j / points, a = u * 1.2 - 0.1;
    return { a, circleX: cos(u * 2 * PI), circleY: sin(u * 2 * PI), arch: sin(a * PI) };
  });
  let worker = null, workerDisabled = false;
  let canvas,
    render,
    isSoftware = false,
    width,
    height,
    dpr,
    raf,
    last = 0,
    clock = 0,
    progress = 0,
    smooth = 0;
  let visible = false,
    active = false,
    scheduled = false,
    transitionQueued = false;
  let px = 0.5,
    py = 0.5,
    x = 0.5,
    y = 0.5,
    impulse = 0,
    velocity = 0;
  const eye = scene === 'cybersecurity-intern';
  const rgb = ink.map((c) => c / 255);

  // Terms independent of a band or sample are evaluated only once. The
  // VR and tester retain the original arguments; other waves use angle-
  // addition identities, with Float64 intermediates before the vertex buffer.
  const waveScratch = new Float64Array(points + 1);
  const vrStatic = new Float64Array(bands * (points + 1));
  const bandAlpha = new Float64Array(bands);
  const fixedWaves = samples.map(({a})=>({
    sin4:sin(a*4),cos4:cos(a*4),sin5:sin(a*5),cos5:cos(a*5),
    sin6:sin(a*6),cos6:cos(a*6),sin8:sin(a*8),cos8:cos(a*8)
  }));
  for (let k=0;k<bands;k++){
    const q=k/(bands-1), f=q-.5;
    bandAlpha[k]=.55+.45*cos(f*4.2);
    for(let j=0;j<=points;j++)
      vrStatic[k*(points+1)+j]=cos((samples[j].a-.5)*6+q*1.1);
  }

  function gpu(gl) {
    const program = gl.createProgram();
    function shader(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    shader(
      gl.VERTEX_SHADER,
      `
      attribute vec4 line;
      uniform vec2 viewport;
      uniform vec3 cursor;
      varying float edge;
      varying float opacity;
      varying float vY;
      void main(){
        vec2 p=line.xy/viewport;
        vec2 delta=(p-cursor.xy)*vec2(viewport.x/viewport.y,1.);
        float bend=exp(-dot(delta,delta)*14.)*cursor.z;
        p.y+=bend*(delta.y*0.32+0.036);
        p.x+=bend*0.02;
        edge=line.z;
        opacity=line.w;
        vY=p.y;
        gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);
      }`,
    );
    shader(
      gl.FRAGMENT_SHADER,
      `
      precision mediump float;
      varying float edge;
      varying float opacity;
      varying float vY;
      uniform vec3 ink;
      uniform float fade;
      void main(){
        float m=mix(1.,smoothstep(0.,0.15,vY)*(1.-smoothstep(0.83,1.,vY)),fade);
        float a=(1.-smoothstep(0.14,1.,abs(edge)))*opacity*m;
        gl_FragColor=vec4(ink*a,a);
      }`,
    );
    gl.linkProgram(program);
    // Query link status only once both shader stages have been submitted.
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices.byteLength, gl.DYNAMIC_DRAW);
    const pos = gl.getAttribLocation(program, 'line');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 4, gl.FLOAT, false, 0, 0);
    const viewport = gl.getUniformLocation(program, 'viewport');
    const cursor = gl.getUniformLocation(program, 'cursor');
    gl.uniform3fv(gl.getUniformLocation(program, 'ink'), rgb);
    gl.uniform1f(gl.getUniformLocation(program, 'fade'), grid ? 1 : 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return () => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(viewport, width, height);
      gl.uniform3f(cursor, x, y, 0.4 + velocity);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, vertices.length / 4);
    };
  }

  function software(ctx, opaque = false) {
    return () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if(opaque) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);
      } else ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = 'rgb(' + ink.join(',') + ')';
      ctx.lineWidth = 1.1;
      let index = 0;
      const cursorScale = width / height;
      for (let k = 0; k < bands; k++) {
        ctx.globalAlpha = lineAlphas[k];
        ctx.beginPath();
        for (let j = 0; j <= points; j++, index += 2) {
          const a = centers[index], b = centers[index + 1];
          const dx = (a / width - x) * cursorScale,
            dy = b / height - y;
          const bend = exp(-14 * (dx * dx + dy * dy)) * (0.4 + velocity);
          ctx.lineTo(a + width * 0.02 * bend, b + height * bend * (dy * 0.32 + 0.036));
        }
        ctx.stroke();
      }
    };
  }
  function postWorkerState() {
    if (!worker) return;
    worker.postMessage({type:'state', visible, hidden:document.hidden, active:active && !window.portfolioMotion?.transitionActive, reduced:reduced(), scrollY, progress, px, py});
  }
  function workerFallback() {
    if (!worker) return;
    worker.terminate(); worker = null; workerDisabled = true; lastClip = -1;
    mount(true); resize(); schedule();
  }
  function mountWorker() {
    if (workerDisabled || typeof Worker !== 'function' || !HTMLCanvasElement.prototype.transferControlToOffscreen) return false;
    const surface = document.createElement('canvas');
    surface.className = 'project-field';
    surface.setAttribute('aria-hidden','true');
    surface.style.backgroundColor = bg;
    // An opaque OffscreenCanvas initially contains black until first paint.
    // Keep the unchanged CSS page background visible until resize/draw.
    surface.style.visibility = 'hidden';
    let candidate;
    try {
      candidate = new Worker(new URL('assets/js/portfolio/project-field-worker.js?v=37dbe4cfb6f2', document.baseURI));
      const offscreen = surface.transferControlToOffscreen();
      candidate.onmessage = ({data:m}) => {
        if (candidate !== worker) return;
        if (m.type === 'fallback') workerFallback();
        else if (m.type === 'ready') surface.dataset.renderer = m.renderer;
        else if (m.type === 'size') {
          surface.dataset.raster = m.width + 'x' + m.height;
          if(surface.dataset.renderer==='worker-canvas' && /Chrome|Chromium|Edg\//.test(navigator.userAgent))
            surface.dataset.opaqueField = '';
          host.classList.add('with-field');
          surface.style.removeProperty('visibility');
        }
      };
      candidate.onerror = workerFallback;
      candidate.postMessage({type:'init',canvas:offscreen,scene,ink,dark,bg,grid:!!grid,lowMemory:!!navigator.deviceMemory&&navigator.deviceMemory<=4}, [offscreen]);
      worker = candidate;
      surface.dataset.renderer = 'worker-pending';
      if (canvas) canvas.replaceWith(surface);
      else host.prepend(surface);
      canvas = surface;
      render = null;
      return true;
    } catch {
      candidate?.terminate(); workerDisabled = true;
      return false;
    }
  }
  function mount(fallback = false) {
    if (!fallback && mountWorker()) return;
    const surface = document.createElement('canvas');
    surface.className = 'project-field';
    surface.setAttribute('aria-hidden', 'true');
    surface.style.backgroundColor = bg;
    let painter;
    if (!fallback) {
      try {
        const options = {
          alpha: true,
          antialias: false,
          depth: false,
          stencil: false,
          powerPreference: 'default',
        };
        const gl = surface.getContext('webgl2', options) || surface.getContext('webgl', options);
        if (gl) painter = gpu(gl);
      } catch {
        /* Continue with the same curves on a 2D surface. */
      }
      if (!painter) return mount(true);
      surface.addEventListener(
        'webglcontextlost',
        (event) => {
          event.preventDefault();
          if (surface === canvas) {
            mount(true);
            resize();
            schedule();
          }
        },
        { once: true },
      );
    } else {
      const opaque = /Chrome|Chromium|Edg\//.test(navigator.userAgent);
      const ctx = surface.getContext('2d', opaque ? {alpha:false} : undefined);
      if (!ctx) return;
      if(opaque) surface.dataset.opaqueField = '';
      painter = software(ctx,opaque);
    }
    surface.dataset.renderer = fallback ? 'canvas' : 'webgl';
    if (canvas) canvas.replaceWith(surface);
    else host.prepend(surface);
    canvas = surface;
    isSoftware = fallback;
    render = painter;
    host.classList.add('with-field');
  }

  // Build a thin strip on either side of the centre line. Degenerate vertices
  // connect the independent strokes without an extra draw call for each one.
  function draw() {
    const t = reduced() ? 0.38 : clock * 0.46;
    const phase = reduced() ? 1.2 : smooth * 3.1;
    const landscape = width > height;
    const radius = min(width, height);
    const weight = max(1.05, 1.44 / dpr);
    if(scene==='virtual-reality')for(let j=0;j<=points;j++)waveScratch[j]=sin(samples[j].a*4+t+phase);
    else if(scene==='penetration-tester')for(let j=0;j<=points;j++)waveScratch[j]=sin(5*samples[j].a+t);
    let n = 0, centerIndex = 0;
    for (let k = 0; k < bands; k++) {
      const q = k / (bands - 1),
        f = q - 0.5;
      const alpha = (dark ? 0.26 : 0.16) * bandAlpha[k] * (1 + 0.42 * velocity);
      const shift = phase + q * 0.72;
      const ringRadius = scene === 'autonav' ? radius * (0.22 + q * 0.37 + 0.04 * sin(t + q * 3) + phase * 0.039) : 0;
      const penBend=scene==='penetration-tester'?sin(1.2*t+shift):0;
      const penSlope=scene==='penetration-tester'?cos(phase+q*2):0;
      const hasCrossWave=scene!=='autonav'&&scene!=='flofanesia'&&scene!=='virtual-reality'&&scene!=='class-facilitator'&&scene!=='penetration-tester';
      const hasBandWave=scene==='flofanesia'||scene==='class-facilitator'||hasCrossWave;
      const waveSin=hasBandWave?sin(t+shift):0, waveCos=hasBandWave?cos(t+shift):0;
      const crossSin=hasCrossWave?sin(-shift-t*.67):0, crossCos=hasCrossWave?cos(-shift-t*.67):0;
      const portraitWave=hasCrossWave&&!grid&&!landscape?sin(t+q*2):0;
      lineAlphas[k] = alpha;
      let ax, ay;
      for (let j = 0; j <= points; j++) {
        const { a, circleX, circleY, arch } = samples[j];
        const basis = fixedWaves[j];
        let X = a * width,
          Y;
        switch (scene) {
          case 'autonav': {
            X = width * (0.16 + x * 0.09) + ringRadius * circleX;
            Y = height * (0.55 + y * 0.04) + ringRadius * circleY;
            break;
          }
          case 'flofanesia':
            Y =
              height * (0.82 - a * 0.74) +
              radius * (f * 0.56 * arch + 0.15 * (basis.sin6*waveCos+basis.cos6*waveSin) + f * 0.15);
            break;
          case 'virtual-reality':
            Y =
              height * (0.5 + 0.62 * f) +
              radius * (0.12 * waveScratch[j] + 0.18 * vrStatic[k*(points+1)+j]);
            break;
          case 'class-facilitator':
            Y = height * (0.3 + 0.043 * k + 0.07 * (basis.sin4*waveCos+basis.cos4*waveSin)) + radius * 0.1 * (a - 0.5);
            break;
          case 'penetration-tester':
            Y =
              height * (0.47 + f * 0.56) +
              radius *
                (0.2 * penBend + 0.25 * (a - 0.5) * penSlope + 0.065 * waveScratch[j]);
            break;
          default: {
            const wave = (basis.sin5*waveCos+basis.cos5*waveSin) * 0.16 + (basis.cos8*crossCos-basis.sin8*crossSin) * 0.08;
            Y = height * (0.5 + f * 0.71 + wave + (y - 0.5) * 0.11);
            if (!grid && !landscape) Y += radius * 0.1 * portraitWave;
          }
        }
        // Canvas already strokes the centerline. Do not generate a pair of
        // antialiasing strip vertices and normalize their normals on the CPU.
        if (isSoftware) {
          centers[centerIndex++] = X;
          centers[centerIndex++] = Y;
          continue;
        }
        const dx = j ? X - ax : scene === 'autonav' ? 0 : 1;
        const dy = j ? Y - ay : scene === 'autonav' ? 1 : 0;
        const length = weight / Math.max(0.001, Math.sqrt(dx * dx + dy * dy));
        const nx = dy * length,
          ny = -dx * length;
        if (!j && k) {
          vertices.copyWithin(n, n - 4, n);
          n += 4;
          vertices[n++] = X - nx;
          vertices[n++] = Y - ny;
          vertices[n++] = -1;
          vertices[n++] = alpha;
        }
        vertices[n++] = X - nx;
        vertices[n++] = Y - ny;
        vertices[n++] = -1;
        vertices[n++] = alpha;
        vertices[n++] = X + nx;
        vertices[n++] = Y + ny;
        vertices[n++] = 1;
        vertices[n++] = alpha;
        ax = X;
        ay = Y;
      }
    }
    render();
    if (!grid && scrollY <= 0 && clock >= 1.7) active = false;
  }
  function tick(now) {
    scheduled = false;
    if (!visible || document.hidden || !active || !render) return;
    const dt = min(0.05, (now - last) * 0.001);
    if (dt < 0.014) {
      schedule();
      return;
    }
    last = now;
    clock += dt;
    const blend = 1 - exp(-dt * 7);
    x += (px - x) * blend;
    y += (py - y) * blend;
    smooth += (progress - smooth) * blend;
    velocity += (impulse - velocity) * blend;
    impulse *= exp(-dt * 3.8);
    draw();
    schedule();
  }
  function schedule() {
    if (window.portfolioMotion?.transitionActive) {
      if (!transitionQueued) {
        transitionQueued = true;
        window.portfolioMotion.afterTransition(() => {
          transitionQueued = false;
          last = performance.now();
          schedule();
        });
      }
      if (worker) postWorkerState();
      return;
    }
    if (worker) { postWorkerState(); return; }
    if (!scheduled && visible && !document.hidden && active) {
      scheduled = true;
      raf = requestAnimationFrame(tick);
    }
  }
  let lastClip = -1, gridTop = 0, scrollFrame = 0, gridAnchor = null, storyAnchor = null, geometryDirty = true;
  function measureGrid() {
    if (!grid) return;
    const rect = grid.getBoundingClientRect();
    gridAnchor = { top: rect.top + scrollY, height: rect.height };
  }
  function layout() {
    const h = innerHeight;
    if (grid) {
      if (!gridAnchor) measureGrid();
      gridTop = gridAnchor.top - scrollY;
      progress = (h - gridTop) / (gridAnchor.height + h);
      active = !reduced() && gridTop + gridAnchor.height > 0 && gridTop < h;
    } else {
      if (!storyAnchor) {
        const bounds = story.getBoundingClientRect();
        storyAnchor = {top: bounds.top + scrollY, bottom: bounds.bottom + scrollY};
      }
      const rect = {top: storyAnchor.top - scrollY, bottom: storyAnchor.bottom - scrollY};
      progress = (h - rect.top) / h;
      // The eye fills the opaque stage. There is no second visible canvas
      // until the stage starts to retract on scroll.
      active = !reduced() && rect.bottom > 0 && (scrollY > 0 || (!eye && clock < 1.7));
      // Keep the ink on the opening spread, away from the viewer and its controls.
      // A clip extending beyond the entire viewport is already empty.
      // Do not invalidate canvas style on every scroll frame below the story.
      const clip = min(h, Math.round(max(0, h - rect.bottom)));
      if (clip !== lastClip) {
        lastClip = clip;
        canvas.style.clipPath = 'inset(0 0 ' + clip + 'px 0)';
      }
    }
    schedule();
  }
  function resize() {
    geometryDirty = false;
    storyAnchor = null;
    measureGrid();
    const box = canvas.getBoundingClientRect();
    width = box.width;
    height = box.height;
    if (!width || !height) return;
    if (worker) {
      worker.postMessage({type:'resize',width,height,dpr:devicePixelRatio || 1});
      layout(); return;
    }
    // The lines are deliberately soft and thin. Full native-DPR rasterization
    // of an entire multi-row grid is unnecessary, especially in Canvas fallback.
    const pixelBudget = isSoftware ? 700000 : 1400000;
    dpr = min(1.25, devicePixelRatio || 1, Math.sqrt(pixelBudget / (width * height)));
    const w = Math.round(width * dpr),
      h = Math.round(height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    layout();
    if (!scheduled && render && !document.hidden) draw();
  }
  function sync() {
    if (!visible || !canvas || !width) return;
    const prev = progress;
    layout();
    impulse = min(1, impulse + abs(progress - prev) * 4.5);
  }
  function setVisible(value) {
    if (value === visible && canvas) return;
    visible = value;
    if (grid && window.__portfolioFieldActive !== visible) {
      window.__portfolioFieldActive = visible;
      window.dispatchEvent(new Event('portfolio:fieldactivity'));
    }
    if (visible) {
      last = performance.now();
      if (!canvas) { mount(); geometryDirty = true; }
      if (canvas) {
        // A re-entry into the grid should reuse its already-rasterized buffer.
        // Only reallocate/repaint if the physical layout really changed.
        measureGrid();
        if (geometryDirty || !width) resize();
        else layout();
      }
    } else {
      cancelAnimationFrame(raf);
      scheduled = false;
      postWorkerState();
    }
  }
  function updatePointer(e) {
    if (!grid || !visible || !active || !width || !height) return;
    const ox = e.clientX / width,
      oy = (e.clientY - gridTop) / height;
    impulse = min(1, impulse + Math.hypot(ox - px, oy - py) * 2);
    px = ox;
    py = oy;
    if (worker) postWorkerState();
  }
  if (grid) window.addEventListener('pointermove', updatePointer, { passive: true });
  // Coalesce multiple native/Lenis scroll notifications in the same frame.
  window.addEventListener('scroll', () => {
    if (!visible) return;
    if (!scrollFrame) scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      sync();
    });
  }, { passive: true });
  window.addEventListener(
    'resize',
    () => {
      if (canvas) resize();
    },
    { passive: true },
  );
  // A cached document can return with a cleared drawing buffer and a stale RAF id.
  function resume() {
    if (visible && !document.hidden && scheduled) return;
    cancelAnimationFrame(raf);
    scheduled = false;
    if (document.hidden) return setVisible(false);
    last = performance.now();
    if (visible && canvas) return resize();
    if (grid) {
      const box = grid.getBoundingClientRect();
      setVisible(box.bottom > -120 && box.top < innerHeight + 120);
    } else setVisible(true);
  }
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pageshow', resume);
  window.addEventListener('pagehide', () => setVisible(false));
  window.portfolioMotion?.reduced.addEventListener?.('change', resume);
  if ('ResizeObserver' in window)
    new ResizeObserver(() => {
      geometryDirty = true;
      storyAnchor = null;
      if (canvas && visible) resize();
    }).observe(grid || story);
  if (!grid) {
    const invalidateStory = () => { storyAnchor = null; if (visible && canvas && width) layout(); };
    document.fonts?.ready.then(invalidateStory);
    window.ScrollTrigger?.addEventListener('refresh', invalidateStory);
  }
  if (grid) {
    window.addEventListener('load', measureGrid, { once: true });
    document.fonts?.ready.then(measureGrid);
    window.ScrollTrigger?.addEventListener('refresh', measureGrid);
  }
  if (grid && 'IntersectionObserver' in window) {
    new IntersectionObserver((entries) => setVisible(entries[entries.length-1].isIntersecting), { rootMargin: '120px 0px' }).observe(
      grid,
    );
    // Pre-warm WebGL context when browser is idle so scrolling into Notable Work never stalls.
    const prewarm = () => {
      if (!canvas && !document.hidden) {
        mount();
        if (canvas) resize();
      }
    };
    if ('requestIdleCallback' in window) requestIdleCallback(prewarm, { timeout: 1500 });
    else setTimeout(prewarm, 900);
  } else setVisible(true);
})();
