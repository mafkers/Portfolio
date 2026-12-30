// Translate the eye from the opening talk into a moving line engraving.
// A closed lid is the same curve as the horizon that continues off-screen.
(() => {
  const initialCanvas = document.querySelector('.iris-scene canvas');
  if (!initialCanvas) return;
  if (mountWorker(initialCanvas)) return;
  mountLegacy(initialCanvas);
  function mountWorker(canvas) {
    if (typeof Worker !== 'function' || !HTMLCanvasElement.prototype.transferControlToOffscreen) return false;
    const stage=canvas.closest('.showcase-film');
    const reduced=portfolioMotion.reduced;
    const events=new AbortController();
    const opts={passive:true,signal:events.signal};
    let worker,ro,io,visible=false,frame=0;
    const fallback=()=>{
      if(!worker)return;
      worker.terminate();worker=null;events.abort();ro?.disconnect();io?.disconnect();
      const replacement=canvas.cloneNode(false);
      delete replacement.dataset.renderer;
      canvas.replaceWith(replacement);
      mountLegacy(replacement);
    };
    try{
      worker=new Worker(new URL('assets/js/portfolio/iris-worker.js?v=f15ba168c3ed',document.baseURI));
      const surface=canvas.transferControlToOffscreen();
      worker.onmessage=({data:m})=>{
        if(m.type==='fallback')fallback();
        else if(m.type==='ready')canvas.dataset.renderer='worker-iris';
        else if(m.type==='size')canvas.dataset.raster=m.width+'x'+m.height;
      };
      worker.onerror=fallback;
      worker.postMessage({type:'init',canvas:surface},[surface]);
      const sync=()=>{
        if(!worker)return;
        const h=canvas.clientHeight;
        const scroll=h?Math.max(0,Math.min(1,-stage.getBoundingClientRect().top/h)):0;
        worker.postMessage({type:'state',visible,hidden:document.hidden,reduced:reduced.matches,scroll});
      };
      const resize=()=>{
        if(!worker)return;
        worker.postMessage({type:'resize',w:canvas.clientWidth,h:canvas.clientHeight,dpr:devicePixelRatio||1});
        sync();
      };
      const point=(e,down=false)=>{
        const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;
        worker?.postMessage({type:'pointer',x:((e.clientX-r.left)/r.width-.5)*2,y:((e.clientY-r.top)/r.height-.5)*2,down});
      };
      canvas.addEventListener('pointermove',e=>point(e),opts);
      canvas.addEventListener('pointerdown',e=>point(e,true),opts);
      canvas.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')worker?.postMessage({type:'leave'});},opts);
      canvas.addEventListener('pointercancel',()=>worker?.postMessage({type:'leave'}),opts);
      window.addEventListener('scroll',()=>{
        if(!visible||frame)return;
        frame=requestAnimationFrame(()=>{frame=0;sync();});
      },opts);
      document.addEventListener('visibilitychange',sync,opts);
      window.addEventListener('pagehide',()=>{visible=false;sync();},opts);
      window.addEventListener('pageshow',()=>{const r=stage.getBoundingClientRect();visible=r.bottom>0&&r.top<innerHeight;sync();},opts);
      reduced.addEventListener('change',sync,{signal:events.signal});
      ro=new ResizeObserver(resize);ro.observe(canvas);
      io=new IntersectionObserver(entries=>{visible=entries.at(-1).isIntersecting;sync();});io.observe(stage);
      const rect=stage.getBoundingClientRect();visible=rect.bottom>0&&rect.top<innerHeight;
      resize();
      return true;
    }catch{
      if(worker){fallback();return true;}
      return false;
    }
  }
  function mountLegacy(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  const stage = canvas.closest('.showcase-film');
  const reduced = portfolioMotion.reduced;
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
  function point(e) {
    const box = canvas.getBoundingClientRect();
    target.x = ((e.clientX - box.left) / box.width - 0.5) * 2;
    target.y = ((e.clientY - box.top) / box.height - 0.5) * 2;
    touched = clock;
  }
  canvas.addEventListener('pointermove', point, { passive: true });
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      point(e);
      pressed = clock;
    },
    { passive: true },
  );
  canvas.addEventListener('pointerleave', (e) => {
    // Touch synthesizes pointerleave with pointerup. Keep the last tap
    // through the blink, then let the normal idle timer resume the gaze.
    if (e.pointerType !== 'touch') touched = -10;
  });
  canvas.addEventListener('pointercancel', () => { touched = -10; });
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
    if (!visible || document.hidden || !unit) return;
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
    if (!still) raf = requestAnimationFrame(draw);
  }
  function schedule() {
    cancelAnimationFrame(raf);
    if (!document.hidden && visible) raf = requestAnimationFrame(draw);
  }
  const resize = () => {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const scale = min(1.65, devicePixelRatio || 1, 1800 / width, Math.sqrt(1750000 / (width * height)));
    if (w === width && h === height && ratio === scale) return;
    w = width;
    h = height;
    ratio = scale;
    unit = min(w * 0.373, h * 0.56);
    prepareRidges();
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    sync();
    schedule();
  };
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    schedule();
  }).observe(stage);
  const sync = () => {
    if (h) scroll = clamp(-stage.getBoundingClientRect().top / h);
  };
  window.addEventListener('scroll', sync, { passive: true });
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('pagehide', () => cancelAnimationFrame(raf));
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) { sync(); schedule(); }
  });
  reduced.addEventListener('change', schedule);
  const initialRect = stage.getBoundingClientRect();
  visible = initialRect.bottom > 0 && initialRect.top < innerHeight;
  resize();
  }
})();

// One transport serves both films. Native controls stay available without script.
(() => {
  const reel = document.querySelector('.reel');
  const $ = (selector) => reel.querySelector(selector);
  const all = (selector) => Array.from(reel.querySelectorAll(selector));
  const unit = $('.film-unit'),
    screen = $('.film-print'),
    desk = $('.film-desk');
  const clips = { demo: $('#scan-film'), talk: $('#talk-film') };
  const selects = all('[data-film-id]');
  const play = $('.reel-play'),
    seek = $('.strip input'),
    sound = $('.sound'),
    cc = $('.subtitles'),
    expand = $('.expand');
  const error = $('.film-error'),
    output = $('output'),
    cue = $('.cue');
  const reduce = portfolioMotion.reduced;
  const chapters = [
    [0, 'Apakah firewall menjamin keamanan?'],
    [16.633, 'Cara manusia dan AI mencari informasi'],
    [57.533, 'Menilai kerentanan'],
    [108.6, 'Logika transaksi'],
    [148.233, 'Pemulihan akun'],
    [185.7, 'Alur kerja AI'],
    [234.633, 'Ganti foto profil'],
    [289.133, 'Melaporkan temuan'],
    [294.367, 'Mengapa penguji manusia tetap dibutuhkan?'],
  ];
  const format = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  let active = clips.demo,
    key = 'demo',
    frame;
  const duration = () => (Number.isFinite(active.duration) ? active.duration : key === 'demo' ? 8 : 321);
  function readTime() {
    const time = active.currentTime;
    const end = duration();
    seek.max = end;
    seek.value = Math.min(end, time);
    seek.setAttribute('aria-valuetext', format(time) + ' of ' + format(end));
    seek.parentNode.style.setProperty('--at', (100 * time) / end + '%');
    output.value = format(time);
  }
  function runClock() {
    cancelAnimationFrame(frame);
    readTime();
    if (!active.paused && !active.ended) frame = requestAnimationFrame(runClock);
  }
  function render() {
    const running = !active.paused && !active.ended;
    play.setAttribute('aria-label', running ? 'Pause video' : active.ended ? 'Replay video' : 'Play video');
    reel.classList.toggle('playing', running);
    reel.classList.toggle('waiting', running && active.readyState < 3);
    sound.setAttribute('aria-label', active.muted ? 'Unmute' : 'Mute');
    cc.setAttribute('aria-pressed', String(active.textTracks[0]?.mode === 'showing'));
    $('.reel-audio').hidden = key === 'demo';
    error.hidden = !active.error;
    error.querySelector('a').href = active.src;
    runClock();
  }
  function toggle() {
    const clip = active;
    if (!clip.paused) {
      clip.pause();
      return;
    }
    if (clip.ended) clip.currentTime = 0;
    if (clip.error) clip.load();
    clip.play().catch((e) => {
      if (active !== clip || e.name === 'AbortError') return;
      render();
      error.hidden = false;
    });
  }
  function choose(id) {
    if (id === key) return;
    active.pause();
    active.hidden = true;
    key = id;
    active = clips[id];
    active.hidden = false;
    reel.dataset.film = id;
    selects.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.filmId === key)));
    all('[data-note]').forEach((p) => (p.hidden = p.dataset.note !== id));
    if (!reduce.matches) {
      active.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], {
        duration: 510,
        easing: 'cubic-bezier(.65,.05,0,1)',
      });
      $('.liner').animate(
        [
          { opacity: 0, transform: 'translateY(10px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 445, easing: 'ease-out' },
      );
    }
    render();
    window.ScrollTrigger?.refresh();
  }
  function setScreen() {
    const full = document.fullscreenElement === unit;
    unit.classList.toggle('full', full);
    expand.setAttribute('aria-label', full ? 'Exit full screen' : 'Full screen');
    if (full) window.lenisStop?.();
    else if (!document.fullscreenElement) window.lenisStart?.();
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement === unit) await document.exitFullscreen();
      else if (unit.requestFullscreen && document.fullscreenEnabled) await unit.requestFullscreen();
      else if (active.webkitEnterFullscreen) {
        if (active.readyState === 0) await active.play();
        active.webkitEnterFullscreen();
      } else window.open(active.src, '_blank', 'noopener');
    } catch {
      if (active.webkitEnterFullscreen && active.readyState) active.webkitEnterFullscreen();
    }
  }
  document.addEventListener('fullscreenchange', setScreen);
  play.onclick = toggle;
  screen.onclick = toggle;
  expand.onclick = fullscreen;
  sound.onclick = () => {
    active.muted = !active.muted;
    render();
  };
  cc.onclick = () => {
    const track = active.textTracks[0];
    if (track) track.mode = track.mode === 'showing' ? 'disabled' : 'showing';
    render();
  };
  function scrub(seconds) {
    if (!active.readyState && active.preload === 'none') active.preload = 'metadata';
    active.currentTime = Math.max(0, Math.min(seconds, duration()));
    readTime();
  }
  seek.addEventListener('input', () => scrub(+seek.value));
  seek.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      scrub(active.currentTime + (e.key === 'ArrowRight' ? 1 : -1) * (key === 'demo' ? 0.5 : 5));
    }
  });
  for (const [start] of chapters.slice(1)) {
    const tick = document.createElement('i');
    tick.style.left = (start / 321) * 100 + '%';
    $('.cuts').append(tick);
  }
  seek.addEventListener('pointermove', (e) => {
    const box = seek.getBoundingClientRect();
    const t = Math.max(0, Math.min(1, (e.clientX - box.left) / box.width));
    const secs = duration() * t;
    const name = key === 'talk' ? chapters.filter(([start]) => start <= secs).at(-1)[1] : '';
    cue.textContent = format(secs) + ' ' + name;
    const half = cue.offsetWidth / 2;
    cue.style.left = Math.max(half, Math.min(box.width - half, t * box.width)) + 'px';
  });
  selects.forEach((button, index) => {
    button.addEventListener('click', () => choose(button.dataset.filmId));
    button.addEventListener('keydown', (e) => {
      if (['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        const other = selects[1 - index];
        other.focus({ preventScroll: true });
        other.click();
      }
    });
  });
  for (const video of Object.values(clips)) {
    for (const ev of [
      'play',
      'playing',
      'waiting',
      'ended',
      'pause',
      'seeked',
      'error',
      'volumechange',
      'loadedmetadata',
      'durationchange',
    ]) {
      video.addEventListener(ev, () => {
        if (active === video) render();
      });
    }
    video.controls = false;
  }
  unit.addEventListener('keydown', (e) => {
    if (e.target.closest('button,input,a')) return;
    if (e.key === ' ' || e.key === 'k') {
      e.preventDefault();
      toggle();
    }
    if (e.key === 'f') fullscreen();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) active.pause();
  });
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting && !document.fullscreenElement && !active.webkitDisplayingFullscreen)
      active.pause();
  }).observe(unit);
  desk.hidden = false;
  unit.tabIndex = 0;
  render();
  if (!reduce.matches && window.gsap && window.ScrollTrigger) {
    const timeline = gsap.timeline({ scrollTrigger: { trigger: reel, start: 'top 84%', once: true } });
    timeline
      .from(
        '.reel-frame',
        {
          clipPath: 'inset(48% 20% 48% 20% round 60px)',
          y: 32,
          duration: 1.12,
          ease: 'power3.inOut',
          clearProps: 'clipPath,transform',
        },
        0,
      )
      .from(
        selects,
        {
          x: -24,
          opacity: 0,
          stagger: 0.085,
          duration: 0.75,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        },
        0.34,
      )
      .from(
        '.liner',
        { opacity: 0, y: 14, duration: 0.65, ease: 'power3.out', clearProps: 'transform,opacity' },
        0.58,
      );
  }
})();
