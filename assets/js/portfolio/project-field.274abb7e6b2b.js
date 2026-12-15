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
  let canvas,
    render,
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
    scheduled = false;
  let px = 0.5,
    py = 0.5,
    x = 0.5,
    y = 0.5,
    impulse = 0,
    velocity = 0;
  const eye = scene === 'cybersecurity-intern';
  const rgb = ink.map((c) => c / 255);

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

  function software(ctx) {
    return () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = 'rgb(' + ink.join(',') + ')';
      ctx.lineWidth = 1.1;
      let index = 0;
      for (let k = 0; k < bands; k++) {
        ctx.globalAlpha = vertices[index + 3];
        ctx.beginPath();
        for (let j = 0; j <= points; j++, index += 8) {
          const a = (vertices[index] + vertices[index + 4]) * 0.5,
            b = (vertices[index + 1] + vertices[index + 5]) * 0.5;
          const dx = ((a / width - x) * width) / height,
            dy = b / height - y;
          const bend = exp(-14 * (dx * dx + dy * dy)) * (0.4 + velocity);
          ctx.lineTo(a + width * 0.02 * bend, b + height * bend * (dy * 0.32 + 0.036));
        }
        index += 8;
        ctx.stroke();
      }
    };
  }
  function mount(fallback = false) {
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
      const ctx = surface.getContext('2d');
      if (!ctx) return;
      painter = software(ctx);
    }
    surface.dataset.renderer = fallback ? 'canvas' : 'webgl';
    if (canvas) canvas.replaceWith(surface);
    else host.prepend(surface);
    canvas = surface;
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
    let n = 0;
    for (let k = 0; k < bands; k++) {
      const q = k / (bands - 1),
        f = q - 0.5;
      const alpha = (dark ? 0.26 : 0.16) * (0.55 + 0.45 * cos(f * 4.2)) * (1 + 0.42 * velocity);
      const shift = phase + q * 0.72;
      let ax, ay;
      for (let j = 0; j <= points; j++) {
        const u = j / points,
          a = u * 1.2 - 0.1;
        let X = a * width,
          Y;
        switch (scene) {
          case 'autonav': {
            const angle = u * 2 * PI;
            const r = radius * (0.22 + q * 0.37 + 0.04 * sin(t + q * 3) + phase * 0.039);
            X = width * (0.16 + x * 0.09) + r * cos(angle);
            Y = height * (0.55 + y * 0.04) + r * sin(angle);
            break;
          }
          case 'flofanesia':
            Y =
              height * (0.82 - a * 0.74) +
              radius * (f * 0.56 * sin(a * PI) + 0.15 * sin(a * 6 + t + shift) + f * 0.15);
            break;
          case 'virtual-reality':
            Y =
              height * (0.5 + 0.62 * f) +
              radius * (0.12 * sin(a * 4 + t + phase) + 0.18 * cos((a - 0.5) * 6 + q * 1.1));
            break;
          case 'class-facilitator':
            Y = height * (0.3 + 0.043 * k + 0.07 * sin(t + a * 4 + shift)) + radius * 0.1 * (a - 0.5);
            break;
          case 'penetration-tester':
            Y =
              height * (0.47 + f * 0.56) +
              radius *
                (0.2 * sin(1.2 * t + shift) + 0.25 * (a - 0.5) * cos(phase + q * 2) + 0.065 * sin(5 * a + t));
            break;
          default: {
            const wave = sin(a * 5 + shift + t) * 0.16 + cos(a * 8 - shift - t * 0.67) * 0.08;
            Y = height * (0.5 + f * 0.71 + wave + (y - 0.5) * 0.11);
            if (!grid && !landscape) Y += radius * 0.1 * sin(t + q * 2);
          }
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
    if (!scheduled && visible && !document.hidden && active) {
      scheduled = true;
      raf = requestAnimationFrame(tick);
    }
  }
  let lastClip = -1, gridTop = 0;
  function layout() {
    const h = innerHeight;
    if (grid) {
      const rect = grid.getBoundingClientRect();
      progress = (h - rect.top) / (rect.height + h);
      gridTop = rect.top;
      active = !reduced();
    } else {
      const rect = story.getBoundingClientRect();
      progress = (h - rect.top) / h;
      // The eye fills the opaque stage. There is no second visible canvas
      // until the stage starts to retract on scroll.
      active = !reduced() && rect.bottom > 0 && (scrollY > 0 || (!eye && clock < 1.7));
      // Keep the ink on the opening spread, away from the viewer and its controls.
      const clip = Math.round(max(0, h - rect.bottom));
      if (clip !== lastClip) {
        lastClip = clip;
        canvas.style.clipPath = 'inset(0 0 ' + clip + 'px 0)';
      }
    }
    schedule();
  }
  function resize() {
    const box = canvas.getBoundingClientRect();
    width = box.width;
    height = box.height;
    if (!width || !height) return;
    dpr = min(1.25, devicePixelRatio || 1, Math.sqrt(1400000 / (width * height)));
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
    if (grid) window.__portfolioFieldActive = visible;
    if (visible) {
      if (!canvas) mount();
      if (canvas) resize();
    } else {
      cancelAnimationFrame(raf);
      scheduled = false;
    }
  }
  function updatePointer(e) {
    if (!grid || !visible || !active || !width || !height) return;
    const ox = e.clientX / width,
      oy = (e.clientY - gridTop) / height;
    impulse = min(1, impulse + Math.hypot(ox - px, oy - py) * 2);
    px = ox;
    py = oy;
  }
  if (grid) window.addEventListener('pointermove', updatePointer, { passive: true });
  window.addEventListener('scroll', sync, { passive: true });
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
      if (canvas && visible) resize();
    }).observe(grid || story);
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
