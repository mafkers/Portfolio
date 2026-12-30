const portraitShaders = {
  vertex: `#version 300 es
    in vec2 aPos;
    out vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }`,
  passes: {
    transport: `#version 300 es
    precision highp float;
    in vec2 vUv;
    out vec4 outColor;
    uniform sampler2D uVelocity;
    uniform vec2 uFboSize;
    uniform float uDt;
    uniform float uDissipation;
    void main() {
      vec2 ratio = max(uFboSize.x, uFboSize.y) / uFboSize;
      vec2 spot_new = vUv;
      vec2 vel_old = texture(uVelocity, vUv).xy;

      vec2 spot_old = spot_new - vel_old * uDt * ratio;
      vec2 vel_new1 = texture(uVelocity, clamp(spot_old, 0.0, 1.0)).xy;

      vec2 spot_new2 = spot_old + vel_new1 * uDt * ratio;
      vec2 error = spot_new2 - spot_new;

      vec2 spot_new3 = spot_new - error * 0.5;
      vec2 vel_2 = texture(uVelocity, clamp(spot_new3, 0.0, 1.0)).xy;

      vec2 spot_old2 = spot_new3 - vel_2 * uDt * ratio;
      vec2 newVel2 = texture(uVelocity, clamp(spot_old2, 0.0, 1.0)).xy * uDissipation;
      outColor = vec4(newVel2, 0.0, 1.0);
    }`,
    deposit: `#version 300 es
    precision highp float;
    in vec2 vUv;
    out vec4 outColor;
    uniform sampler2D uTarget;
    uniform vec2 uStart;    // previous point in UV [0, 1]
    uniform vec2 uEnd;      // current point in UV [0, 1]
    uniform vec2 uForce;    // diff * 0.5 * 50.0
    uniform vec2 uRadiusUv; // 0.5 * cursor_size / simSize
    void main() {
      vec4 base = texture(uTarget, vUv);
      vec2 pa = vUv - uStart;
      vec2 ba = uEnd - uStart;
      float denom = dot(ba, ba);
      float h = denom > 1e-8 ? clamp(dot(pa, ba) / denom, 0.0, 1.0) : 0.0;
      vec2 closest = uStart + ba * h;
      vec2 circle = (vUv - closest) / uRadiusUv;
      float d = 1.0 - min(length(circle), 1.0);
      d *= d;
      outColor = vec4(base.xy + uForce * d, 0.0, 1.0);
    }`,
    divergence: `#version 300 es
    precision highp float;
    in vec2 vUv;
    out vec4 outColor;
    uniform sampler2D uVelocity;
    uniform vec2 uPx;
    uniform float uDt;
    void main() {
      float x0 = texture(uVelocity, vUv - vec2(uPx.x, 0.0)).x;
      float x1 = texture(uVelocity, vUv + vec2(uPx.x, 0.0)).x;
      float y0 = texture(uVelocity, vUv - vec2(0.0, uPx.y)).y;
      float y1 = texture(uVelocity, vUv + vec2(0.0, uPx.y)).y;
      float div = (x1 - x0 + y1 - y0) * 0.5;
      outColor = vec4(div / uDt, 0.0, 0.0, 1.0);
    }`,
    pressure: `#version 300 es
    precision highp float;
    in vec2 vUv;
    out vec4 outColor;
    uniform sampler2D uPressure;
    uniform sampler2D uDivergence;
    uniform vec2 uPx;
    uniform float uStraightness;
    void main() {
      float p0 = texture(uPressure, vUv + vec2(uPx.x * 2.0, 0.0)).r;
      float p1 = texture(uPressure, vUv - vec2(uPx.x * 2.0, 0.0)).r;
      float p2 = texture(uPressure, vUv + vec2(0.0, uPx.y * 2.0)).r;
      float p3 = texture(uPressure, vUv - vec2(0.0, uPx.y * 2.0)).r;
      float div = texture(uDivergence, vUv).r;
      float newP = (p0 + p1 + p2 + p3) / (4.0 + uStraightness) - div;
      outColor = vec4(newP, 0.0, 0.0, 1.0);
    }`,
    gradient: `#version 300 es
    precision highp float;
    in vec2 vUv;
    out vec4 outColor;
    uniform sampler2D uPressure;
    uniform sampler2D uVelocity;
    uniform vec2 uPx;
    uniform float uDt;
    // Centered pressure differences on the simulation grid.
    float pressureDifference(vec2 axisTexel) {
      float ahead = texture(uPressure, vUv + axisTexel).r;
      float behind = texture(uPressure, vUv - axisTexel).r;
      return ahead - behind;
    }

    void main() {
      vec2 differences = vec2(
        pressureDifference(vec2(uPx.x, 0.0)),
        pressureDifference(vec2(0.0, uPx.y))
      );
      vec2 pressureSlope = differences * 0.5;
      vec2 velocity = texture(uVelocity, vUv).xy;
      outColor = vec4(velocity - pressureSlope * uDt, 0.0, 1.0);
    }`,
    composite: `#version 300 es
    precision highp float;
    in vec2 vUv;
    out vec4 outColor;

    uniform sampler2D uVelocity;
    uniform vec2 uSimSize;
    uniform sampler2D uSweater;
    uniform sampler2D uSuit;
    uniform float uTime;
    uniform float uAspect;
    uniform vec2 uMouse;      // eased [-1, 1]
    uniform vec4 uBounds;     // (x0, y0, x1, y1) in UV space [0..1]
    uniform float uScroll;    // 0 = full Hero, 1 = marquee portrait box
    uniform float uFilter;    // 0 = crisp natural color, 1 = #334155 olive duotone
    uniform float uSigLock;   // 0 = fluid & 2.5D active, 1 = locked once signature appears

    // Smooth cubic B-spline 4-tap texture lookup (eliminates bilinear diamond facets on 0.1x fluid grid)
    vec4 cubicWeights(float v) {
      vec4 n = vec4(1.0, 2.0, 3.0, 4.0) - v;
      vec4 s = n * n * n;
      float x = s.x;
      float y = s.y - 4.0 * s.x;
      float z = s.z - 4.0 * s.y + 6.0 * s.x;
      float w = 6.0 - x - y - z;
      return vec4(x, y, z, w) * (1.0 / 6.0);
    }
    vec2 sampleVelBicubic(sampler2D tex, vec2 uv, vec2 texSize) {
      vec2 invSize = 1.0 / texSize;
      vec2 tc = uv * texSize - 0.5;
      vec2 fxy = fract(tc);
      tc -= fxy;
      vec4 xcubic = cubicWeights(fxy.x);
      vec4 ycubic = cubicWeights(fxy.y);
      vec4 c = tc.xxyy + vec2(-0.5, 1.5).xyxy;
      vec4 s = vec4(xcubic.xz + xcubic.yw, ycubic.xz + ycubic.yw);
      vec4 offset = c + vec4(xcubic.yw, ycubic.yw) / s;
      offset *= invSize.xxyy;
      vec2 s0 = texture(tex, clamp(offset.xz, 0.0, 1.0)).xy;
      vec2 s1 = texture(tex, clamp(offset.yz, 0.0, 1.0)).xy;
      vec2 s2 = texture(tex, clamp(offset.xw, 0.0, 1.0)).xy;
      vec2 s3 = texture(tex, clamp(offset.yw, 0.0, 1.0)).xy;
      float sx = s.x / (s.x + s.y);
      float sy = s.z / (s.z + s.w);
      return mix(mix(s3, s2, sx), mix(s1, s0, sx), sy);
    }

    // The full license is in assets/licenses/THIRD-PARTY-NOTICES.txt.
    // webgl-noise (MIT), https://github.com/ashima/webgl-noise/blob/db450dbaac9e8fb576336b9dc227d8d7223e67af/src/noise3D.glsl
    //
    // Description : Array and textureless GLSL 2D/3D/4D simplex
    //               noise functions.
    //      Author : Ian McEwan, Ashima Arts.
    //  Maintainer : ijm
    //     Lastmod : 20110410 (stegu)
    //     License : Copyright (C) 2011 Ashima Arts. All rights reserved.
    //               Distributed under the MIT License. See LICENSE file.
    //

    vec4 permute(vec4 x)
    {
      return mod(((x*34.0)+1.0)*x, 289.0);
    }

    vec4 taylorInvSqrt(vec4 r)
    {
      return 1.79284291400159 - 0.85373472095314 * r;
    }

    float snoise(vec3 v)
      {
      const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
      const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);

    // First corner
      vec3 i  = floor(v + dot(v, C.yyy) );
      vec3 x0 =   v - i + dot(i, C.xxx) ;

    // Other corners
      vec3 g = step(x0.yzx, x0.xyz);
      vec3 l = 1.0 - g;
      vec3 i1 = min( g.xyz, l.zxy );
      vec3 i2 = max( g.xyz, l.zxy );

      //   x0 = x0 - 0.0 + 0.0 * C.xxx;
      //   x1 = x0 - i1  + 1.0 * C.xxx;
      //   x2 = x0 - i2  + 2.0 * C.xxx;
      //   x3 = x0 - 1.0 + 3.0 * C.xxx;
      vec3 x1 = x0 - i1 + C.xxx;
      vec3 x2 = x0 - i2 + C.yyy; // 2.0*C.x = 1/3 = C.y
      vec3 x3 = x0 - D.yyy;      // -1.0+3.0*C.x = -0.5 = -D.y

    // Permutations
      i = mod(i, 289.0 );
      vec4 p = permute( permute( permute(
                 i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
               + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
               + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));

    // Gradients: 7x7 points over a square, mapped onto an octahedron.
    // The ring size 17*17 = 289 is close to a multiple of 49 (49*6 = 294)
      float n_ = 1.0 / 7.0; // 1.0/7.0
      vec3  ns = n_ * D.wyz - D.xzx;

      vec4 j = p - 49.0 * floor(p * ns.z * ns.z);  //  mod(p,7*7)

      vec4 x_ = floor(j * ns.z);
      vec4 y_ = floor(j - 7.0 * x_ );    // mod(j,N)

      vec4 x = x_ *ns.x + ns.yyyy;
      vec4 y = y_ *ns.x + ns.yyyy;
      vec4 h = 1.0 - abs(x) - abs(y);

      vec4 b0 = vec4( x.xy, y.xy );
      vec4 b1 = vec4( x.zw, y.zw );

      //vec4 s0 = vec4(lessThan(b0,0.0))*2.0 - 1.0;
      //vec4 s1 = vec4(lessThan(b1,0.0))*2.0 - 1.0;
      vec4 s0 = floor(b0)*2.0 + 1.0;
      vec4 s1 = floor(b1)*2.0 + 1.0;
      vec4 sh = -step(h, vec4(0.0));

      vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
      vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;

      vec3 p0 = vec3(a0.xy,h.x);
      vec3 p1 = vec3(a0.zw,h.y);
      vec3 p2 = vec3(a1.xy,h.z);
      vec3 p3 = vec3(a1.zw,h.w);

    //Normalise gradients
      vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
      p0 *= norm.x;
      p1 *= norm.y;
      p2 *= norm.z;
      p3 *= norm.w;

    // Mix final noise value
      vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
      m = m * m;
      return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1),
                                    dot(p2,x2), dot(p3,x3) ) );
      }

    vec3 toGrayscale(vec3 c) {
      float g = dot(c, vec3(0.299, 0.587, 0.114));
      return vec3(g);
    }
    vec3 adjustContrast(vec3 c, float k) {
      return (c - 0.5) * k + 0.5;
    }
    // Per-channel hard-light blend, using the W3C multiply and screen branches.
    vec3 blendHardLight(vec3 backdrop, vec3 source) {
      vec3 multiplied = (2.0 * backdrop) * source;
      vec3 screened = 1.0 - (2.0 * (1.0 - backdrop)) * (1.0 - source);
      return mix(screened, multiplied, lessThan(source, vec3(0.5)));
    }

    void main() {
      if (vUv.x < uBounds.x || vUv.x > uBounds.z || vUv.y < uBounds.y || vUv.y > uBounds.w) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
      }

      vec2 localUv = (vUv - uBounds.xy) / max(uBounds.zw - uBounds.xy, vec2(0.0001));
      float boxAspect = ((uBounds.z - uBounds.x) * uAspect) / max(uBounds.w - uBounds.y, 0.0001);

      // Bicubic-upsampled velocity field -> museum-grade silky organic ribbon edge!
      float fluidMask = 0.0;
      // uSigLock is uniform over the frame, so this branch is coherent.
      if (uSigLock < 1.0) {
        vec2 velSampleUv = vec2(0.025 + vUv.x * 0.95, 0.025 + vUv.y * 0.95);
        vec2 vel = sampleVelBicubic(uVelocity, velSampleUv, uSimSize);
        float vLen = length(vel);
        vec3 fluidCol = clamp(mix(vec3(1.0), vec3(vel * 0.5 + 0.5, 1.0), min(vLen, 1.0)), 0.0, 1.0);
        float cursorRaw = max(1.0 - fluidCol.r, vLen * 0.34);
        float edgeFw = max(fwidth(cursorRaw) * 1.25, 0.004);
        fluidMask = smoothstep(0.10 - edgeFw, 0.10 + edgeFw, cursorRaw) * (1.0 - uSigLock);
      }

      // 1. Background: #F7FAFC + thin drifting topographic contours (#CBD5E1) + #E2E8F0 fluid ribbon
      vec2 nUv = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5) * 1.25;
      float nVal = snoise(vec3(nUv, uTime * 0.028)) * 3.1;
      float band = abs(fract(nVal) - 0.5);
      float fw = max(fwidth(nVal), 0.0035);
      float contour = 1.0 - smoothstep(0.0, fw * 1.15, band);

      vec3 colBg = vec3(0.9725, 0.9725, 0.9529);     // #F7FAFC
      vec3 colContour = vec3(0.796, 0.796, 0.725);   // #CBD5E1
      vec3 colFluidBg = vec3(0.910, 0.910, 0.875);   // #E2E8F0

      vec3 bg = mix(colBg, colContour, contour * 0.48);
      vec3 fluidRibbon = mix(colFluidBg, colContour, contour * 0.32);
      bg = mix(bg, fluidRibbon, fluidMask);

      // 2. 2.5D Living Portrait mapping + smooth scroll zoom into marquee box (eyes in upper half, clear of signature)
      float zoom = mix(1.0, 0.43, uScroll);
      float yShift = mix(0.0, -0.04, uScroll);
      vec2 pUv = vec2(
        (localUv.x - 0.5) * boxAspect * zoom + 0.5,
        (1.0 - localUv.y) * zoom + 0.5 * (1.0 - zoom) + yShift
      );

      vec2 faceCenter = vec2(0.5, 0.42);
      float faceDist = length((pUv - faceCenter) * vec2(1.4, 1.1));
      float depthProfile = exp(-faceDist * faceDist * 2.5) * 0.7 + 0.3 * smoothstep(1.0, 0.25, pUv.y);
      vec2 parallax = uMouse * vec2(0.022, -0.014) * depthProfile * (1.0 - uSigLock);
      vec2 pUvD = pUv - parallax;

      vec4 sw = vec4(0.0);
      vec4 su = vec4(0.0);
      if (pUvD.x >= 0.0 && pUvD.x <= 1.0 && pUvD.y >= 0.0 && pUvD.y <= 1.0) {
        sw = texture(uSweater, pUvD);
        su = texture(uSuit, pUvD);
      }

      vec4 activePortrait = mix(sw, su, fluidMask);
      vec3 heroCol = mix(bg, activePortrait.rgb, smoothstep(0.04, 0.95, activePortrait.a));

      // Exact O9 Marquee duotone filter (#334155)
      vec3 endCol = mix(sw.rgb, vec3(0.45), 1.0 - sw.a);
      endCol = toGrayscale(endCol);
      endCol = adjustContrast(endCol, 0.8);
      endCol *= 0.75;
      endCol = blendHardLight(endCol, vec3(0.2000, 0.2549, 0.3333)); // #334155 slate navy duotone

      vec3 finalCol = mix(heroCol, endCol, uFilter);
      outColor = vec4(finalCol, 1.0);
    }`,
  },
};
