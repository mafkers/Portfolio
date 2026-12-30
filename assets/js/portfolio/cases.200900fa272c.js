(() => {
  const motion = portfolioMotion.full;
  if ('IntersectionObserver' in window && motion.matches) {
    const reveals = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add('seen');
          else if (entry.boundingClientRect.top > innerHeight) entry.target.classList.remove('seen');
        });
      },
      { rootMargin: '0px 0px -4%' },
    );
    document.documentElement.classList.add('animate');
    document.querySelectorAll('[data-reveal]').forEach((el) => reveals.observe(el));
  }

  // A single image inspector also supports browser zoom, Escape and touch.
  const dialog = document.querySelector('dialog');
  const image = dialog.querySelector('img');
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    window.lenisStart?.();
    image.removeAttribute('src');
    image.classList.remove('enlarged');
  });
  image.onclick = () => image.classList.toggle('enlarged');
  function inspect(url, alt) {
    if (!dialog.showModal) {
      location.href = url;
      return;
    }
    image.src = url;
    image.alt = alt;
    dialog.querySelector('figcaption').textContent = alt;
    window.lenisStop?.();
    dialog.showModal();
    dialog.scrollTo(0, 0);
  }
  document.querySelectorAll('a[data-zoom]').forEach((link) =>
    link.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const photo = Array.from(document.images).find((im) => im.src === link.href);
      inspect(link.href, photo?.alt || link.textContent.trim());
    }),
  );

  for (const group of document.querySelectorAll('[data-picker], [data-gallery]')) {
    let current = 0;
    const panels = Array.from(group.querySelectorAll('[data-panel]'));
    const picks = Array.from(group.querySelectorAll('[data-pick]'));
    function choose(next) {
      current = (next + panels.length) % panels.length;
      panels.forEach((panel, i) => (panel.hidden = i !== current));
      picks.forEach((button, i) => button.setAttribute('aria-pressed', String(i === current)));
    }
    for (const b of picks) b.onclick = () => choose(Number(b.dataset.pick));
    for (const b of group.querySelectorAll('[data-step]'))
      b.onclick = () => choose(current + Number(b.dataset.step));
    group.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      choose(current + (e.key === 'ArrowLeft' ? -1 : 1));
      if (e.target.hasAttribute('data-pick')) picks[current].focus({ preventScroll: true });
    });
    const opener = group.querySelector('[data-zoom-panel]');
    if (!opener) continue;
    opener.onclick = () => {
      const photo = panels[current].querySelector('img');
      inspect(photo.src, photo.alt);
    };
    let start;
    group.addEventListener(
      'touchstart',
      (e) => {
        start = e.touches.length === 1 ? e.touches[0] : null;
      },
      { passive: true },
    );
    group.addEventListener('touchend', (e) => {
      if (!start) return;
      const end = e.changedTouches[0],
        dx = end.clientX - start.clientX,
        dy = end.clientY - start.clientY;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.7) choose(current + (dx < 0 ? 1 : -1));
      start = null;
    });
  }
  const one = (s) => document.querySelector(s);
  const all = (s) => Array.from(document.querySelectorAll(s));
  const animated = motion.matches && window.gsap && window.ScrollTrigger;

  function parallax(element, shift, amount = 1.1) {
    if (!animated) return;
    gsap.fromTo(
      element,
      { scale: amount, yPercent: 0 },
      {
        yPercent: shift,
        ease: 'none',
        scrollTrigger: { trigger: element.parentElement, start: 'top top', end: 'bottom top', scrub: 0.55 },
      },
    );
  }
  const board = one('.blueprint');
  if (board) {
    const update = () => {
      const index = one('.blueprint [aria-pressed=true]').dataset.pick;
      all('.blueprint .route').forEach((line) =>
        line.classList.toggle('active', line.dataset.route === index),
      );
    };
    new MutationObserver(update).observe(board, {
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-pressed'],
    });
    update();
    if (animated) {
      const frame = one('.robot-frame');
      // The photograph and scale are one plane, including during the reveal.
      gsap.fromTo(
        frame,
        { '--magnification': 1.035 },
        {
          '--magnification': 1.14,
          ease: 'none',
          scrollTrigger: { trigger: one('.showcase-film'), start: 'top top', end: 'bottom top', scrub: 0.42 },
        },
      );
      gsap.fromTo(
        '.robot-photo',
        { clipPath: 'polygon(100% 0%, 100% 0%, 100% 100%, 100% 100%, 100% 69%, 100% 58%)' },
        {
          clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 69%, 0% 58%)',
          duration: 1.25,
          ease: 'power3.inOut',
          clearProps: 'clipPath',
        },
      );
      gsap.from('.blueprint button', {
        scale: 0,
        stagger: 0.12,
        duration: 0.7,
        ease: 'back.out(1.7)',
        scrollTrigger: { trigger: board, start: 'top 89%', toggleActions: 'play none none reset' },
      });
      gsap.from('.crew img', {
        clipPath: 'inset(12% 34% 8% round 40%)',
        scrollTrigger: { trigger: '.crew', start: 'top 96%', end: 'top 32%', scrub: 0.5 },
      });
    }
  }

  if (one('.prints') && animated) {
    parallax(one('.cover-art img'), 4, 1.1);
    gsap.fromTo(
      '.cover-art',
      { clipPath: 'inset(49.9% 0%)' },
      {
        clipPath: 'inset(0% 0%)',
        duration: 1.25,
        ease: 'expo.inOut',
        clearProps: 'clipPath',
      },
    );
    gsap.fromTo(
      '.prints',
      { rotation: 9, y: 80 },
      {
        rotation: -2,
        y: -10,
        ease: 'none',
        scrollTrigger: { trigger: '.folio', start: 'top bottom', end: 'center 35%', scrub: 0.6 },
      },
    );
    all('.leaf').forEach((leaf, i) =>
      gsap.to(leaf, {
        yPercent: i ? 22 : -31,
        ease: 'none',
        scrollTrigger: { trigger: '.fieldbook', start: 'top top', end: 'bottom top', scrub: 1 },
      }),
    );
  }

  const screen = one('.screen');
  if (screen) {
    const slider = one('.screen input');
    const shots = all('.screen img');
    const controls = all('[data-shot]');
    const indicator = { value: Number(slider.value) };
    function move(value) {
      slider.value = value;
      screen.style.setProperty('--divider', value + '%');
      controls[0].setAttribute('aria-pressed', value === 100);
      controls[1].setAttribute('aria-pressed', value === 0);
      slider.setAttribute(
        'aria-valuetext',
        Math.round(value) + '% menu, ' + Math.round(100 - value) + '% gameplay',
      );
      screen.classList.toggle('unmixed', value === 100 || value === 0);
    }
    slider.oninput = () => {
      if (animated) gsap.killTweensOf(indicator);
      indicator.value = Number(slider.value);
      move(indicator.value);
    };
    controls.forEach(
      (b, i) =>
        (b.onclick = () => {
          const value = i ? 0 : 100;
          if (!animated) {
            indicator.value = value;
            move(value);
            return;
          }
          gsap.to(indicator, {
            value,
            duration: 0.78,
            overwrite: true,
            ease: 'power3.inOut',
            onUpdate: () => move(indicator.value),
          });
        }),
    );
    move(indicator.value);
    one('[data-inspect-shot]').onclick = () => {
      const img = shots[indicator.value >= 50 ? 0 : 1];
      inspect(img.src, img.alt);
    };
    if (animated) {
      parallax(one('.projection img'), 8, 1.18);
      const focus = one('.registration');
      const stage = one('.stage-media');
      const position = { x: 0, y: 0 };
      const follow = axis => gsap.quickTo(position, axis, {
        duration: 0.7, ease: 'power3.out',
        onUpdate: () => focus.style.setProperty('--aim-' + axis, position[axis] + 'px'),
      });
      const x = follow('x'), y = follow('y');
      let aimFrame=0,pointerX=0,pointerY=0,focusLeft,focusTop;
      function measureAim(){focusLeft=focus.offsetLeft;focusTop=focus.offsetTop;}
      function aim(){
        aimFrame=0;
        if(focusLeft===undefined)measureAim();
        const bounds=stage.getBoundingClientRect();
        x(pointerX-bounds.left-focusLeft);
        y(pointerY-bounds.top-focusTop);
      }
      const reset = () => { if(aimFrame)cancelAnimationFrame(aimFrame);aimFrame=0;x(0);y(0); };
      stage.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        pointerX=e.clientX;pointerY=e.clientY;
        if(!aimFrame)aimFrame=requestAnimationFrame(aim);
      }, { passive: true });
      stage.addEventListener('pointerleave', reset);
      window.addEventListener('resize', ()=>{focusLeft=undefined;reset();}, {passive:true});
      gsap.from('.projection', {
        clipPath: 'inset(49.9% 0)',
        duration: 1.25,
        ease: 'expo.inOut',
        clearProps: 'clipPath',
      });
      gsap.from('.viewer', {
        clipPath: 'inset(47% 0)',
        duration: 1.05,
        ease: 'power3.inOut',
        clearProps: 'clipPath',
        scrollTrigger: { trigger: screen, start: 'top 90%', once: true },
      });
    }
  }
  if (one('.roll-call') && animated) {
    gsap.from('.attendance path', {
      scaleY: 0,
      stagger: 0.05,
      transformOrigin: 'top',
      duration: 0.6,
      ease: 'back.out(2)',
      scrollTrigger: { trigger: '.attendance', start: 'top 98%', once: true },
    });
    gsap.from('.schedule>*', {
      y: 40,
      opacity: 0,
      stagger: 0.09,
      scrollTrigger: { trigger: '.schedule', start: 'top 89%', once: true },
    });
    gsap.from('.certificate', {
      rotationX: 46,
      rotationZ: 8,
      y: 45,
      scrollTrigger: { trigger: '.parchment', start: 'top bottom', end: 'center 60%', scrub: 0.6 },
    });
  }

  const sample = one('.sample');
  if (sample) {
    const pic = sample.querySelector('img');
    for (const record of all('.entry')) {
      record.addEventListener('toggle', () => {
        if (!record.open) return;
        const href = record.querySelector('.excerpt a').getAttribute('href');
        pic.alt = record.querySelector('strong').innerText + ' report preview';
        pic.src = href.replace('reports/', 'images/sample-').replace('.pdf', '.webp');
        if (animated) {
          gsap.fromTo(
            record.querySelector('summary i'),
            { scale: 0.5 },
            { scale: 1, duration: 0.55, ease: 'back.out(1.9)' },
          );
          gsap.fromTo(
            pic,
            { clipPath: 'inset(0 0 100% 0)' },
            { clipPath: 'inset(0 0 0% 0)', duration: 0.65, ease: 'power3.inOut', overwrite: true },
          );
        }
      });
    }
    if (animated) {
      gsap.from('.entry', {
        opacity: 0,
        x: -30,
        stagger: 0.07,
        duration: 0.7,
        scrollTrigger: { trigger: '.index', start: 'top 93%', once: true },
      });
    }
  }
})();
