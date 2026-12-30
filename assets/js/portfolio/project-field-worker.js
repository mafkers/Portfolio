// Identical field geometry and timing, rendered off the main/UI thread.
'use strict';
const {min,max,cos,sin,PI,exp,abs}=Math;
let canvas,render,scene,ink,dark,rgb,grid,bg,isSoftware=false,width=0,height=0,dpr=1,raf,last=0,clock=0,progress=0,smooth=0;
let active=false,visible=false,hidden=false,scheduled=false,reducedMotion=false,scrollY=0,px=.5,py=.5,x=.5,y=.5,impulse=0,velocity=0;
let slowFrames=0, previousFrame=0, lastDraw=0, lowMemory=false;
const reduced=()=>reducedMotion;
  const points = 112,
    bands = 14;
  const vertices = new Float32Array((bands * (points + 1) * 2 + (bands - 1) * 2) * 4);
  const centers = new Float32Array(bands * (points + 1) * 2);
  const lineAlphas = new Float32Array(bands);
  const samples = Array.from({length: points + 1}, (_, j) => {
    const u = j / points, a = u * 1.2 - 0.1;
    return { a, circleX: cos(u * 2 * PI), circleY: sin(u * 2 * PI), arch: sin(a * PI) };
  });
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

  function software(ctx) {
    return () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);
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
    // When the entrance is complete, the opaque full-screen hero covers the
    // field. Do not continue rendering its invisible moving background.
    if (!grid && scrollY <= 0 && clock >= .88) active = false;
  }
  function tick(now) {
    scheduled = false;
    if (!visible || hidden || !active || !render) return;
    const gap = previousFrame ? now-previousFrame : 16.7;
    previousFrame = now;
    slowFrames = gap > 24 ? min(12,slowFrames+2) : max(0,slowFrames-1);
    const interval = isSoftware && (slowFrames>=4 || lowMemory) ? 30 : 14;
    if (now-lastDraw < interval) { schedule(); return; }
    const dt = min(0.1, (now - last) * 0.001);
    last = now;
    lastDraw = now;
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

function schedule(){
  if(!scheduled && visible && !hidden && active && render && width){
    scheduled=true;
    raf= typeof requestAnimationFrame==='function' ? requestAnimationFrame(tick) : setTimeout(()=>tick(performance.now()),16);
  }
}
function cancelFrame(){
  if(!scheduled)return;
  if(typeof cancelAnimationFrame==='function')cancelAnimationFrame(raf);
  else clearTimeout(raf);
  scheduled=false;
}
self.onmessage=({data:m})=>{
  if(m.type==='init'){
    canvas=m.canvas;scene=m.scene;ink=m.ink;dark=m.dark;grid=m.grid;bg=m.bg;lowMemory=!!m.lowMemory;rgb=ink.map(c=>c/255);
    try{
      if(!m.forceSoftware){
        const options={alpha:true,antialias:false,depth:false,stencil:false,powerPreference:'default'};
        const gl=canvas.getContext('webgl2',options)||canvas.getContext('webgl',options);
        if(gl)render=gpu(gl);
      }
      if (!render && ['autonav','virtual-reality'].includes(scene)) {
        // The circular AutoNav field is inexpensive to stroke directly.
        // Software OffscreenCanvas transfer competes with the full-screen
        // photo mask; use the optimized main-thread fallback on this scene.
        self.postMessage({type:'fallback'}); return;
      }
      if(!render){
        const ctx=canvas.getContext('2d',{alpha:false});
        if(ctx){isSoftware=true;render=software(ctx);}
      }
      if(!render){self.postMessage({type:'fallback'});return;}
      canvas.addEventListener?.('webglcontextlost',event=>{event.preventDefault();self.postMessage({type:'fallback'});});
      self.postMessage({type:'ready',renderer:isSoftware?'worker-canvas':'worker-webgl'});
    }catch(error){self.postMessage({type:'fallback'});}
    return;
  }
  if(!render)return;
  if(m.type==='resize'){
    width=m.width;height=m.height;if(!width||!height)return;
    // The fine field is drawn at a bounded raster size on memory-constrained
    // devices, but uses precisely the same CSS-space curves and timing.
    const budget=isSoftware?(lowMemory?350000:700000):1400000;
    dpr=min(1.25,m.dpr||1,Math.sqrt(budget/(width*height)));
    const w=Math.round(width*dpr),h=Math.round(height*dpr);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    draw();
    self.postMessage({type:'size',width:w,height:h});
    schedule();return;
  }
  if(m.type==='state'){
    if(m.visible&&!visible){last=performance.now();previousFrame=0;lastDraw=0;slowFrames=0;}
    visible=m.visible;hidden=m.hidden;reducedMotion=m.reduced;scrollY=m.scrollY;
    impulse=min(1,impulse+abs(m.progress-progress)*4.5+Math.hypot(m.px-px,m.py-py)*2);
    progress=m.progress;px=m.px;py=m.py;
    const shouldRun=m.active&&(!grid?scrollY>0||clock<.88:true);
    active=shouldRun;
    if(!visible||hidden||!active)cancelFrame();
    else schedule();
  }
};
