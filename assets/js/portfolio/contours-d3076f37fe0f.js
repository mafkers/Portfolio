const portfolioContours = (() => {
  'use strict';

  const sceneColors = {
    black: '#080D1A',
    'dark-green': '#0F172A',
    'dark-green-tint-1': '#1E293B',
    'dark-green-tint-1-low': '#CBD5E1',
    white: '#F4F7FB',
    lime: '#00E5FF',
    'lime-off': '#0284C7'
  };

  function resolveSceneColor(token) {
    if (!token) return null;
    var key = token.trim().toLowerCase();
    return sceneColors[key] || token.trim();
  }

  function parseSceneColorRange(attrVal) {
    if (!attrVal) return [null, null];
    var parts = attrVal.split(',').map(function (s) { return s.trim(); });
    return [resolveSceneColor(parts[0]), resolveSceneColor(parts[1] || parts[0])];
  }

  function readColorVector(hex) {
    if (!hex) return [0.157, 0.173, 0.125];
    var clean = hex.trim();
    if (clean.indexOf('rgb') === 0) {
      var m = clean.match(/[\d.]+/g);
      if (m && m.length >= 3) {
        return [parseFloat(m[0]) / 255, parseFloat(m[1]) / 255, parseFloat(m[2]) / 255];
      }
    }
    clean = clean.replace('#', '');
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    var n = parseInt(clean, 16);
    if (isNaN(n)) return [0.157, 0.173, 0.125];
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function mountContourCanvas() {
    var host = document.querySelector('[data-portfolio-gl="background"]');
    var state = {
      bgHex: sceneColors['dark-green'],
      fgHex: sceneColors['dark-green-tint-1'],
      bgRgb: readColorVector(sceneColors['dark-green']),
      fgRgb: readColorVector(sceneColors['dark-green-tint-1'])
    };

    document.body.style.backgroundColor = state.bgHex;

    function setColorsHandler(backgroundHex, foregroundHex) {
      if (backgroundHex && backgroundHex !== state.bgHex) {
        state.bgHex = backgroundHex;
        state.bgRgb = readColorVector(backgroundHex);
        document.body.style.backgroundColor = backgroundHex;
        var lum =
          0.299 * state.bgRgb[0] + 0.587 * state.bgRgb[1] + 0.114 * state.bgRgb[2];
        window.__portfolioBackdropLuminance = lum;
        const theme=lum < 0.45 ? 'dark' : 'light';
        if (document.documentElement.getAttribute('data-portfolio-ik-backdrop') !== theme) {
          document.documentElement.setAttribute('data-portfolio-ik-backdrop', theme);
          window.__portfolioSyncNavigationTone?.();
        }
      }
      if (foregroundHex && foregroundHex !== state.fgHex) {
        state.fgHex = foregroundHex;
        state.fgRgb = readColorVector(foregroundHex);
      }
    }

    if (!host) return { setColors: setColorsHandler };

    var drawingCanvas = document.createElement('canvas');
    drawingCanvas.style.cssText = 'width:100%;height:100%;display:block;pointer-events:none;';
    drawingCanvas.setAttribute('aria-hidden', 'true');
    host.innerHTML = '';
    host.appendChild(drawingCanvas);

    var isGL2 = false;
    var graphicsContext = drawingCanvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'default' });
    if (graphicsContext) {
      isGL2 = true;
    } else {
      graphicsContext = drawingCanvas.getContext('webgl', { antialias: false, alpha: false });
      if (graphicsContext) graphicsContext.getExtension('OES_standard_derivatives');
    }

    if (!graphicsContext) return { setColors: setColorsHandler };

    var vsSource = isGL2
      ? '#version 300 es\n' +
        'in vec2 aPos;\n' +
        'out vec2 vUv;\n' +
        'void main(){\n' +
        '  vUv = aPos * 0.5 + 0.5;\n' +
        '  gl_Position = vec4(aPos, 0.0, 1.0);\n' +
        '}'
      : 'attribute vec2 aPos;\n' +
        'varying vec2 vUv;\n' +
        'void main(){\n' +
        '  vUv = aPos * 0.5 + 0.5;\n' +
        '  gl_Position = vec4(aPos, 0.0, 1.0);\n' +
        '}';

    // webgl-noise (MIT), https://github.com/ashima/webgl-noise/blob/db450dbaac9e8fb576336b9dc227d8d7223e67af/src/noise3D.glsl
    // The full license is in assets/licenses/THIRD-PARTY-NOTICES.txt.
    var simplex3D =
      "//\n" +
      "// Description : Array and textureless GLSL 2D/3D/4D simplex\n" +
      "//               noise functions.\n" +
      "//      Author : Ian McEwan, Ashima Arts.\n" +
      "//  Maintainer : ijm\n" +
      "//     Lastmod : 20110410 (stegu)\n" +
      "//     License : Copyright (C) 2011 Ashima Arts. All rights reserved.\n" +
      "//               Distributed under the MIT License. See LICENSE file.\n" +
      "//\n" +
      "\n" +
      "vec4 permute(vec4 x)\n" +
      "{\n" +
      "  return mod(((x*34.0)+1.0)*x, 289.0);\n" +
      "}\n" +
      "\n" +
      "vec4 taylorInvSqrt(vec4 r)\n" +
      "{\n" +
      "  return 1.79284291400159 - 0.85373472095314 * r;\n" +
      "}\n" +
      "\n" +
      "float snoise(vec3 v)\n" +
      "  {\n" +
      "  const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;\n" +
      "  const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);\n" +
      "\n" +
      "// First corner\n" +
      "  vec3 i  = floor(v + dot(v, C.yyy) );\n" +
      "  vec3 x0 =   v - i + dot(i, C.xxx) ;\n" +
      "\n" +
      "// Other corners\n" +
      "  vec3 g = step(x0.yzx, x0.xyz);\n" +
      "  vec3 l = 1.0 - g;\n" +
      "  vec3 i1 = min( g.xyz, l.zxy );\n" +
      "  vec3 i2 = max( g.xyz, l.zxy );\n" +
      "\n" +
      "  //   x0 = x0 - 0.0 + 0.0 * C.xxx;\n" +
      "  //   x1 = x0 - i1  + 1.0 * C.xxx;\n" +
      "  //   x2 = x0 - i2  + 2.0 * C.xxx;\n" +
      "  //   x3 = x0 - 1.0 + 3.0 * C.xxx;\n" +
      "  vec3 x1 = x0 - i1 + C.xxx;\n" +
      "  vec3 x2 = x0 - i2 + C.yyy; // 2.0*C.x = 1/3 = C.y\n" +
      "  vec3 x3 = x0 - D.yyy;      // -1.0+3.0*C.x = -0.5 = -D.y\n" +
      "\n" +
      "// Permutations\n" +
      "  i = mod(i, 289.0 );\n" +
      "  vec4 p = permute( permute( permute(\n" +
      "             i.z + vec4(0.0, i1.z, i2.z, 1.0 ))\n" +
      "           + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))\n" +
      "           + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));\n" +
      "\n" +
      "// Gradients: 7x7 points over a square, mapped onto an octahedron.\n" +
      "// The ring size 17*17 = 289 is close to a multiple of 49 (49*6 = 294)\n" +
      "  float n_ = 1.0 / 7.0; // 1.0/7.0\n" +
      "  vec3  ns = n_ * D.wyz - D.xzx;\n" +
      "\n" +
      "  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);  //  mod(p,7*7)\n" +
      "\n" +
      "  vec4 x_ = floor(j * ns.z);\n" +
      "  vec4 y_ = floor(j - 7.0 * x_ );    // mod(j,N)\n" +
      "\n" +
      "  vec4 x = x_ *ns.x + ns.yyyy;\n" +
      "  vec4 y = y_ *ns.x + ns.yyyy;\n" +
      "  vec4 h = 1.0 - abs(x) - abs(y);\n" +
      "\n" +
      "  vec4 b0 = vec4( x.xy, y.xy );\n" +
      "  vec4 b1 = vec4( x.zw, y.zw );\n" +
      "\n" +
      "  //vec4 s0 = vec4(lessThan(b0,0.0))*2.0 - 1.0;\n" +
      "  //vec4 s1 = vec4(lessThan(b1,0.0))*2.0 - 1.0;\n" +
      "  vec4 s0 = floor(b0)*2.0 + 1.0;\n" +
      "  vec4 s1 = floor(b1)*2.0 + 1.0;\n" +
      "  vec4 sh = -step(h, vec4(0.0));\n" +
      "\n" +
      "  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;\n" +
      "  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;\n" +
      "\n" +
      "  vec3 p0 = vec3(a0.xy,h.x);\n" +
      "  vec3 p1 = vec3(a0.zw,h.y);\n" +
      "  vec3 p2 = vec3(a1.xy,h.z);\n" +
      "  vec3 p3 = vec3(a1.zw,h.w);\n" +
      "\n" +
      "//Normalise gradients\n" +
      "  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));\n" +
      "  p0 *= norm.x;\n" +
      "  p1 *= norm.y;\n" +
      "  p2 *= norm.z;\n" +
      "  p3 *= norm.w;\n" +
      "\n" +
      "// Mix final noise value\n" +
      "  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);\n" +
      "  m = m * m;\n" +
      "  return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1),\n" +
      "                                dot(p2,x2), dot(p3,x3) ) );\n" +
      "  }\n";

    var fsBody =
      'uniform float uAspect;\n' +
      'uniform float uTime;\n' +
      'uniform vec2 uMouse;\n' +
      'uniform float uMousePace;\n' +
      'uniform vec3 uBgColor;\n' +
      'uniform vec3 uFgColor;\n' +
      simplex3D +
      'void main(){\n' +
      '  vec2 uv = vUv;\n' +
      '  uv.x *= uAspect;\n' +
      '  vec2 mUv = uMouse * 0.5 + 0.5;\n' +
      '  mUv.x *= uAspect;\n' +
      '  float cursor = clamp((1.0 - distance(mUv, uv) * 3.0) * uMousePace, -0.75, 1.0);\n' +
      '  float warp = 0.5 + 0.5 * snoise(vec3(uv, uTime * 0.01));\n' +
      '  vec2 field = uv + vec2(cursor * 0.15 + warp * 0.5);\n' +
      '  float bands = (0.5 + 0.5 * snoise(vec3(field, uTime * 0.1))) * 3.0;\n' +
      '  // 2 crisp iso-contour lines per integer band matching step(0.5, fract(bands))\n' +
      '  float doubled = bands * 2.0;\n' +
      '  float dist = abs(fract(doubled + 0.5) - 0.5);\n' +
      '  float fw = max(fwidth(doubled), 0.0022);\n' +
      '  float edge = 1.0 - smoothstep(0.0, fw * 1.15, dist);\n' +
      '  vec3 color = mix(uBgColor, uFgColor, edge);\n' +
      '  OUT_COLOR = vec4(color, 1.0);\n' +
      '}';

    var fsSource = isGL2
      ? '#version 300 es\nprecision highp float;\nin vec2 vUv;\nout vec4 fragColor;\n' +
        fsBody.replace('OUT_COLOR', 'fragColor')
      : '#extension GL_OES_standard_derivatives : enable\nprecision highp float;\nvarying vec2 vUv;\n' +
        fsBody.replace('OUT_COLOR', 'gl_FragColor');

    function compileShaderStage(type, src) {
      var sh = graphicsContext.createShader(type);
      graphicsContext.shaderSource(sh, src);
      graphicsContext.compileShader(sh);
      return sh;
    }

    var vs = compileShaderStage(graphicsContext.VERTEX_SHADER, vsSource);
    var fs = compileShaderStage(graphicsContext.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) return { setColors: setColorsHandler };

    var prog = graphicsContext.createProgram();
    graphicsContext.attachShader(prog, vs);
    graphicsContext.attachShader(prog, fs);
    graphicsContext.linkProgram(prog);
    // Both shaders are already submitted; one link status check is sufficient.
    if (!graphicsContext.getProgramParameter(prog, graphicsContext.LINK_STATUS)) {
      graphicsContext.deleteProgram(prog);
      graphicsContext.deleteShader(vs);
      graphicsContext.deleteShader(fs);
      return { setColors: setColorsHandler };
    }

    var buf = graphicsContext.createBuffer();
    graphicsContext.bindBuffer(graphicsContext.ARRAY_BUFFER, buf);
    graphicsContext.bufferData(graphicsContext.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), graphicsContext.STATIC_DRAW);

    var aPos = graphicsContext.getAttribLocation(prog, 'aPos');
    graphicsContext.useProgram(prog);
    graphicsContext.bindBuffer(graphicsContext.ARRAY_BUFFER, buf);
    graphicsContext.enableVertexAttribArray(aPos);
    graphicsContext.vertexAttribPointer(aPos, 2, graphicsContext.FLOAT, false, 0, 0);
    var uAspect = graphicsContext.getUniformLocation(prog, 'uAspect');
    var uTime = graphicsContext.getUniformLocation(prog, 'uTime');
    var uMouse = graphicsContext.getUniformLocation(prog, 'uMouse');
    var uMousePace = graphicsContext.getUniformLocation(prog, 'uMousePace');
    var uBgColor = graphicsContext.getUniformLocation(prog, 'uBgColor');
    var uFgColor = graphicsContext.getUniformLocation(prog, 'uFgColor');

    var targetMouse = { x: 0, y: 0 };
    var easedMouse = { x: 0, y: 0 };
    var lastRaw = { x: 0, y: 0 };
    var targetPace = 0;
    var easedPace = 0;

    window.addEventListener('pointermove', function (e) {
      var nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      var ny = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
      var dx = nx - lastRaw.x;
      var dy = ny - lastRaw.y;
      var dist = Math.hypot(dx, dy);
      targetPace = Math.min(1, targetPace + dist * 1.4);
      lastRaw.x = nx;
      lastRaw.y = ny;
      targetMouse.x = nx;
      targetMouse.y = ny;
    }, { passive: true });

    var cw = 1, ch = 1;
    function resizeDrawingBuffer() {
      var lowMemory = !!navigator.deviceMemory && navigator.deviceMemory <= 4;
      var limit = lowMemory ? 900000 : 2400000;
      var dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(limit / Math.max(1, window.innerWidth * window.innerHeight)));
      cw = Math.max(1, Math.floor(window.innerWidth * dpr));
      ch = Math.max(1, Math.floor(window.innerHeight * dpr));
      if (drawingCanvas.width !== cw) drawingCanvas.width = cw;
      if (drawingCanvas.height !== ch) drawingCanvas.height = ch;
      graphicsContext.viewport(0, 0, cw, ch);
    }
    resizeDrawingBuffer();
    window.addEventListener('resize', resizeDrawingBuffer, { passive: true });

    var t0 = performance.now();
    var lastFrame = t0;

    var frame = 0;
    function schedule() {
      if (!frame && !document.hidden && !window.__portfolioFieldActive) frame=requestAnimationFrame(renderHandler);
    }
    function syncVisibility() {
      if (document.hidden || window.__portfolioFieldActive) {
        cancelAnimationFrame(frame); frame=0;
      } else { lastFrame=performance.now(); schedule(); }
    }
    function renderHandler(now) {
      frame=0;
      if (document.hidden || window.__portfolioFieldActive) return;
      var dt = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;
      var elapsed = (now - t0) / 1000;

      // Frame-rate-independent mouse easing matching reference feel
      var kPos = 1 - Math.pow(1 - 0.025, dt * 60);
      var kPace = 1 - Math.pow(1 - 0.01, dt * 60);
      easedMouse.x += (targetMouse.x - easedMouse.x) * kPos;
      easedMouse.y += (targetMouse.y - easedMouse.y) * kPos;
      targetPace = Math.max(0, targetPace - dt * 0.9);
      easedPace += (targetPace - easedPace) * kPace;

      graphicsContext.uniform1f(uAspect, cw / ch);
      graphicsContext.uniform1f(uTime, elapsed);
      graphicsContext.uniform2f(uMouse, easedMouse.x, easedMouse.y);
      graphicsContext.uniform1f(uMousePace, easedPace);
      graphicsContext.uniform3f(uBgColor, state.bgRgb[0], state.bgRgb[1], state.bgRgb[2]);
      graphicsContext.uniform3f(uFgColor, state.fgRgb[0], state.fgRgb[1], state.fgRgb[2]);

      graphicsContext.drawArrays(graphicsContext.TRIANGLES, 0, 6);
      schedule();
    }
    document.addEventListener('visibilitychange', syncVisibility);
    window.addEventListener('portfolio:fieldactivity', syncVisibility);
    window.addEventListener('pagehide', () => { cancelAnimationFrame(frame); frame=0; });
    window.addEventListener('pageshow', syncVisibility);
    schedule();

    return { setColors: setColorsHandler };
  }

  function mountContourColorTransitions(backdropController) {
    if (!backdropController) return;
    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;
    var nodes = Array.prototype.slice.call(document.querySelectorAll('[data-portfolio-gl-change-track]'));
    if (!nodes.length) return;

    var tracks = [];

    function evaluateAllTracksHandler() {
      var bg = sceneColors['dark-green'];
      var fg = sceneColors['dark-green-tint-1'];
      for (var i = 0; i < tracks.length; i++) {
        var tr = tracks[i];
        var p = tr.st ? tr.st.progress : 0;
        if (p > 0) {
          // Keep horizontal gallery crisp dark -> smooth transition -> crisp light (avoid long mid-grey washout)
          var tp = p;
          if (tr.isHoriz) {
            var u = Math.min(1, Math.max(0, (p - 0.36) / 0.24));
            tp = u * u * (3 - 2 * u);
          }
          bg = gsap.utils.interpolate(tr.fromBg, tr.toBg, tp);
          if (tr.fromFg && tr.toFg) {
            fg = gsap.utils.interpolate(tr.fromFg, tr.toFg, tp);
          }
        }
      }
      backdropController.setColors(bg, fg);
    }

    nodes.forEach(function (targetElement) {
      var fromPair = parseSceneColorRange(targetElement.getAttribute('data-portfolio-gl-change-from'));
      var toPair = parseSceneColorRange(targetElement.getAttribute('data-portfolio-gl-change-to'));
      if (!fromPair[0] || !toPair[0]) return;

      var startVal = targetElement.getAttribute('data-portfolio-gl-change-trigger-start') || 'top top';
      var endVal = targetElement.getAttribute('data-portfolio-gl-change-trigger-end') || 'bottom bottom';

      var entry = {
        fromBg: fromPair[0],
        fromFg: fromPair[1],
        toBg: toPair[0],
        toFg: toPair[1],
        isHoriz: targetElement.classList.contains('photo-journal'),
        st: null
      };

      entry.st = ScrollTrigger.create({
        trigger: targetElement,
        start: startVal,
        end: endVal,
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: evaluateAllTracksHandler,
        onEnter: evaluateAllTracksHandler,
        onLeave: evaluateAllTracksHandler,
        onEnterBack: evaluateAllTracksHandler,
        onLeaveBack: evaluateAllTracksHandler
      });

      tracks.push(entry);
    });

    ScrollTrigger.addEventListener('refresh', evaluateAllTracksHandler);
    evaluateAllTracksHandler();
  }

  return {
    mountContourCanvas,
    mountContourColorTransitions,
  };
})();
