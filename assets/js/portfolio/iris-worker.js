// Off-main-thread iris: original curves, exact blink/gaze equations and colors.
'use strict';
let canvas,ctx,hidden=false;
const reduced={matches:false};
const frameRequest=f=>typeof requestAnimationFrame==='function'?requestAnimationFrame(f):setTimeout(()=>f(performance.now()),16);
const frameCancel=id=>typeof cancelAnimationFrame==='function'?cancelAnimationFrame(id):clearTimeout(id);
  const { sin, cos, PI, min, max, exp } = Math;
  const tau = PI * 2;
  const target = { x: 0, y: 0 },
    gaze = { x: 0, y: 0 };
  let w,
    h,
    ratio,
    unit,
    visible = false,
    raf,
    clock = 0,
    last = 0,
    touched = -10,
    pressed = -5,
    scroll = 0;
  const clamp = (v) => max(0, min(1, v));
  const ease = (v) => {
    v = clamp(v);
    return v * v * (3 - 2 * v);
  };
  // Reuse the wave coordinates while the stage keeps its size. The two
  // ridges share an envelope and differ only in phase and direction.
  let columns = [], rows = [];
  function prepareRidges() {
    const span = (w * 0.55 + h * 0.13) / unit;
    const count = min(128, max(64, Math.ceil(w / 14)));
    columns = Array.from({ length: count + 1 }, (_, i) => {
      const u = (i * 2 / count - 1) * span;
      return { u, sinU: sin(u * 2.64), cosU: cos(u * 2.64), sinV: sin(u * 1.4), cosV: cos(u * 1.4) };
    });
    const bands = min(58, Math.ceil(h / 19));
    rows = Array.from({ length: bands + 1 }, (_, k) => {
      const t = k / bands;
      return {
        t, depth: h / unit * 0.57 * t, width: (0.8 + 1.3 * (1 - t) ** 10) / unit,
        opacity: 0.15 + 0.46 * (1 - t) ** 4, spread: 1 / (1.07 + t * 0.62),
      };
    });
  }
  function disc(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fill();
  }
  function curve(path, openness) {
    path.moveTo(-1, 0);
    path.bezierCurveTo(-0.49, -0.64 * openness, 0.4, -0.753 * openness, 1, 0);
    path.bezierCurveTo(0.41, 0.632 * openness, -0.48, 0.608 * openness, -1, 0);
  }
  function draw(now) {
    if (!visible || hidden || !unit) return;
    const still = reduced.matches,
      dt = min(0.05, max(0, (now - last) * 0.001));
    last = now;
    if (!still) clock += dt;
    const time = still ? 2 : clock;
    const closed = still
      ? 0
      : max(exp(-(((time % 6.84) - 5.54) ** 2) / 0.006), exp(-((time - pressed - 0.13) ** 2) / 0.005));
    const open = still ? 1 : ease((time - 0.05) / 1.18) * (1 - closed) * (1 - ease((scroll - 0.1) / 0.66));
    const idle = clock - touched > 2.6;
    const follow = 1 - exp(-dt * 8.6);
    gaze.x += ((idle ? 0.32 * sin(time * 1.23) + 0.22 * sin(time * 0.8) : target.x) - gaze.x) * follow;
    gaze.y += ((idle ? 0.16 * cos(time * 1.19) : target.y) - gaze.y) * follow;
    const x = still ? 0 : gaze.x,
      y = still ? 0 : gaze.y;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = '#080d1a';
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w * 0.5, h * 0.51);
    ctx.scale(unit, unit);
    ctx.rotate(-0.085 + 0.048 * sin(0.52 * time) + 0.032 * y);
    const flowCos = cos(time * 0.39), flowSin = sin(time * 0.39);
    for (const col of columns) col.drift = col.cosV * flowCos + col.sinV * flowSin;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3ecaf1';
    for (const row of rows) {
      const { t, depth, spread } = row;
      const opacity = row.opacity * ease((time - t * 0.44) / 1.17);
      if (!opacity) continue;
      ctx.globalAlpha = opacity;
      ctx.lineWidth = row.width;
      const move = sin(time * 0.95 - t * 4.6);
      const across = 0.025 * move + x * 0.044;
      const swell = 0.3 * t + 0.032;
      const height = (0.52 + 0.035 * move) * open * (1 - t * 0.81);
      ctx.beginPath();
      for (let side = -1; side <= 1; side += 2) {
        const phase = t * 3 + time * 0.68 + side;
        const c = cos(phase) * swell, s = sin(phase) * swell;
        for (let j = 0; j < columns.length; j++) {
          const col = columns[j], u = col.u;
          const ridge = height * max(0, 1 - ((u + across) * spread) ** 2);
          const drift = (col.sinU * c + col.cosU * s) * col.drift;
          const v = side * (depth + ridge + 0.048 * open) + drift + across * u;
          if (j === 0) ctx.moveTo(u, v);
          else ctx.lineTo(u, v);
        }
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // The rim acts as a real mask, so blinking hides the iris without squashing it.
    if (open > 0.004) {
      const lid = new Path2D();
      curve(lid, open);
      ctx.save();
      ctx.clip(lid);
      ctx.fillStyle = '#eff4f1';
      ctx.fillRect(-1, -1, 2, 2);
      const dx = x * 0.37,
        dy = y * 0.2 - 0.016;
      ctx.translate(dx, dy);
      const radius = 0.437 + 0.014 * sin(time);
      disc(0, 0, radius, '#0c1830');
      disc(0, 0, radius - 0.018, '#00deff');
      // Two sets of hand-inked rays, out of phase, leave a fine rotating interference pattern.
      const rays = new Path2D(), highlights = new Path2D();
      const rotation = 0.14 * sin(time * 0.63);
      for (let k = 0; k < 180; k++) {
        const angle = (k / 180) * tau + rotation;
        const curl = 0.083 * sin(7 * angle + time * 1.23);
        const inner = 0.225 + 0.016 * sin(5 * angle - time * 0.78);
        const outer = radius - 0.031 - (1 + sin(38 * angle + time * 1.39)) * 0.033;
        const path = k % 4 === 0 ? highlights : rays;
        path.moveTo(cos(angle) * inner, sin(angle) * inner);
        path.quadraticCurveTo(
          cos(angle + curl) * 0.322,
          sin(angle + curl) * 0.322,
          cos(angle + 0.09) * outer,
          sin(angle + 0.09) * outer,
        );
      }
      ctx.strokeStyle = '#0562a0';
      ctx.lineWidth = 0.0064;
      ctx.stroke(rays);
      ctx.strokeStyle = '#ecffff';
      ctx.lineWidth = 0.004;
      ctx.stroke(highlights);
      disc(0, 0, 0.241 + 0.011 * sin(time * 1.8), '#080d1a');
      disc(-0.095 - dx * 0.15, -0.098 - dy * 0.16, 0.062, '#f9faf3');
      disc(-0.006 - dx * 0.13, -0.154 - dy * 0.14, 0.016, '#f9faf3');
      ctx.restore();
    }
    if (!still) raf = frameRequest(draw);
  }
  function schedule() {
    frameCancel(raf);
    if (!hidden && visible) raf = frameRequest(draw);
  }

self.onmessage=({data:m})=>{
  try{
    if(m.type==='init'){canvas=m.canvas;ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('2D unavailable');self.postMessage({type:'ready'});return;}
    if(!ctx)return;
    if(m.type==='resize'){
      if(!m.w||!m.h)return;
      const scale=min(1.65,m.dpr||1,1800/m.w,Math.sqrt(1750000/(m.w*m.h)));
      if(w===m.w&&h===m.h&&ratio===scale)return;
      w=m.w;h=m.h;ratio=scale;unit=min(w*.373,h*.56);prepareRidges();
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      self.postMessage({type:'size',width:canvas.width,height:canvas.height});schedule();
    }
    if(m.type==='state'){
      const changed=visible!==m.visible||hidden!==m.hidden||reduced.matches!==m.reduced;
      visible=m.visible;hidden=m.hidden;reduced.matches=m.reduced;scroll=m.scroll;
      if(changed){last=performance.now();schedule();}
    }
    if(m.type==='pointer'){
      target.x=m.x;target.y=m.y;touched=clock;if(m.down)pressed=clock;
    }
    if(m.type==='leave')touched=-10;
  }catch(e){self.postMessage({type:'fallback'});}
};
