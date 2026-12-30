(() => {
  const stage = document.querySelector('.showcase-film');
  const media = stage.querySelector('.stage-media');
  const key = document.body.classList[0];
  const reduced = portfolioMotion.reduced;
  const animate = !reduced.matches && window.gsap && window.ScrollTrigger;
  const peel = stage.querySelector('.peel');
  if (peel) {
    const layer = media.querySelector('.circuit-peek, .pitch-reveal');
    const isBot = key === 'autonav';
    const extents = { x: 50, y: 50 };
    let locked = false;
    const set = (x, y, r) => {
      media.classList.toggle('inspecting', r > 0.01);
      layer.style.setProperty('--x', x + '%');
      layer.style.setProperty('--y', y + '%');
      layer.style.setProperty('--lens', r + '%');
    };
    const paint = () => {
      if (!animate) {
        set(50, 50, locked ? 160 : 0);
        return;
      }
      gsap.to(extents, {
        radius: locked ? 158 : 0,
        duration: 0.94,
        ease: 'power3.inOut',
        overwrite: 'auto',
        onUpdate: () => set(extents.x, extents.y, extents.radius),
      });
    };
    extents.radius = 0;
    peel.addEventListener('click', () => {
      locked = !locked;
      peel.setAttribute('aria-pressed', locked);
      peel.setAttribute(
        'aria-label',
        locked ? (isBot ? 'Show robot' : 'Show cover') : isBot ? 'Show diagram' : 'Show presentation',
      );
      paint();
    });

  }
  if (!animate) return;
  if ('IntersectionObserver' in window)
    new IntersectionObserver(([entry]) => {
      stage.classList.toggle('away', !entry.isIntersecting);
    }).observe(stage);
  // Keep the material moving on both scroll directions, after the initial reveal.
  const story = document.querySelector('#story');
  gsap.fromTo(
    story.querySelector('h1'),
    { yPercent: 13 },
    {
      yPercent: 0,
      ease: 'none',
      scrollTrigger: { trigger: story, start: 'top bottom', end: 'top 35%', scrub: 0.38 },
    },
  );
  const detail = document.querySelector('main section:nth-of-type(3)');
  const heading = detail.querySelector('h2');
  if (heading)
    gsap.fromTo(
      heading,
      { '--drift': key === 'flofanesia' ? '3%' : '-3%' },
      {
        '--drift': '0%',
        ease: 'none',
        scrollTrigger: { trigger: detail, start: 'top bottom', end: 'top 28%', scrub: 0.44 },
      },
    );

  const offset = 5;
  // The still recedes inside the notched frame as the story reaches the viewport.
  const cut = (x, y) =>
    'polygon(' +
    [
      [x, y],
      [100 - x, y],
      [100 - x, 100 - y * 1.5],
      [100 - x * 1.8, 100 - y * 1.5],
      [100 - x * 2.4, 100 - y],
      [x, 100 - y],
    ]
      .map((p) => p.join('% ') + '%')
      .join(',') +
    ')';
  const masks = {
    autonav: [cut(0, 0), cut(offset, offset * 1.35)],
    flofanesia: ['ellipse(89% 86% at 50% 50%)', 'ellipse(48% 42% at 50% 50%)'],
    'class-facilitator': ['inset(0% 0% 0% round 0%)', 'inset(7% 6% 9% round 0% 0% 12% 0%)'],
    'cybersecurity-intern': ['ellipse(95% 90% at 50% 50%)', 'ellipse(52% 16% at 50% 50%)'],
    'penetration-tester': ['inset(0% 0% round 0px)', 'inset(8% 0% round 42px 42px 0 0)'],
    'virtual-reality': ['inset(0% 0%)', 'inset(21% 0%)'],
  };
  const mask = masks[key];
  if (mask) {
    const scrollTrigger = { trigger: stage, start:'top top', end:'bottom 42%', scrub:0.46 };
    // The original scrub ratio is still calculated by GSAP. Seek the
    // browser's native clip interpolation rather than mutating a CSS
    // string and re-parsing its geometry for every scroll frame.
    let nativeMask;
    try {
      if (['autonav','flofanesia','class-facilitator','cybersecurity-intern','virtual-reality'].includes(key) &&
          media.animate && CSS.supports('clip-path',mask[0]) && CSS.supports('clip-path',mask[1])) {
        nativeMask=media.animate([{clipPath:mask[0]},{clipPath:mask[1]}], {duration:1000,fill:'both',easing:'linear'});
        nativeMask.pause();
        nativeMask.currentTime=0;
      }
    } catch { nativeMask=null; }
    if (nativeMask) {
      const scrub={position:0};
      gsap.to(scrub,{position:1,ease:'none',scrollTrigger,
        onUpdate(){nativeMask.currentTime=scrub.position*1000;}
      });
    } else gsap.fromTo(media,{clipPath:mask[0]},{clipPath:mask[1],ease:'none',scrollTrigger});
  }
  if (peel)
    gsap.to('.stage-tools', {
      y: 20,
      opacity: 0,
      ease: 'none',
      scrollTrigger: { trigger: stage, start: 'top top', end: 'bottom 84%', scrub: true },
      onUpdate: function () {
        this.targets()[0].style.visibility = this.progress() > 0.98 ? 'hidden' : 'visible';
      },
    });
  const scene = gsap.timeline({ defaults: { duration: 1.5, ease: 'power4.inOut' } });
  if (key === 'penetration-tester') {
    // Leave independent translate, rotate and scale free for the hover and
    // scroll interactions. The stagger is GSAP's original center distribution
    // (0.39, 0.26, 0.13, 0, 0.13, 0.26, 0.39 seconds), not a shorter distance-
    // from-center formula. All seven sheets finish at the original 1.89s.
    const sheets = Array.from(stage.querySelectorAll('.sheet'));
    const ease = gsap.parseEase('power4.inOut');
    const stagger = gsap.utils.distribute({each: 0.065, from: 'center'});
    const imagesReady = Promise.allSettled(sheets.map(sheet => {
      const image = sheet.querySelector('img');
      return image?.decode ? image.decode() : Promise.resolve();
    }));
    let startSheets;
    if (typeof Element.prototype.animate === 'function' &&
        typeof CSS !== 'undefined' && CSS.supports?.('animation-timing-function', 'linear(0, 1)')) {
      // Two native endpoints avoid per-frame style writes. The dense sampled
      // quintic matches the original curve to within 0.016 CSS px at desktop
      // size, without a large array of separate transform keyframes.
      const curve = 'linear(' + Array.from({length:481}, (_,step) => ease(step / 480).toFixed(8)).join(',') + ')';
      const plays = [];
      try {
        sheets.forEach((sheet, i) => {
          const turn = (3 - i) * 9.4;
          const animation = sheet.animate([
            {transform:'translateY(110%) rotate(' + turn + 'deg)', opacity:0},
            {transform:'translateY(0%) rotate(0deg)', opacity:1}
          ], {duration:1500, delay:stagger(i,sheet,sheets)*1000, fill:'both', easing:curve});
          plays.push(animation);
          animation.pause();
          animation.currentTime = 0;
        });
        startSheets = () => {
          for (const animation of plays) {
            animation.play();
            animation.finished.then(() => animation.cancel(), () => {});
          }
        };
      } catch {
        plays.forEach(animation => animation.cancel());
      }
    }
    if (!startSheets) {
      // Older engines retain the same exact GSAP curve without constructing
      // hundreds of unsupported native transform keyframes.
      const timeline = gsap.timeline({paused:true, defaults:{duration:1.5,ease:'power4.inOut'}});
      const paint = (sheet, i, t) => {
        sheet.style.transform = 'translateY(' + (110*(1-t)) + '%) rotate(' + ((3-i)*9.4*(1-t)) + 'deg)';
        sheet.style.opacity = t;
      };
      sheets.forEach((sheet,i) => {
        const value = {t:0};
        paint(sheet,i,0);
        timeline.to(value, {
          t:1,
          onUpdate:() => paint(sheet,i,value.t),
          onComplete:() => {sheet.style.removeProperty('transform');sheet.style.removeProperty('opacity');}
        }, stagger(i,sheet,sheets));
      });
      startSheets = () => timeline.play();
    }
    // Do not expose an undecoded sheet. A failed load cannot leave the fan
    // invisible indefinitely; preserve the entrance after page transitions.
    const deadline = new Promise(resolve => setTimeout(resolve, 650));
    Promise.race([imagesReady, deadline]).then(() =>
      portfolioMotion.afterTransition(() => requestAnimationFrame(startSheets))
    );
    gsap.to('.paper-fan', {
      '--spread': '-5.8deg',
      ease: 'none',
      scrollTrigger: { trigger: stage, start: 'top top', end: 'bottom 30%', scrub: 0.48 },
    });
    // Keep the fan stationary across pointer movement. The individual
    // document's hover lift and scroll-driven spread are unchanged.
  }
  if (key === 'class-facilitator') {
    scene.from('.lecture figure', { clipPath: 'inset(49.9% 42% 49.9% 42% round 42px)', duration: 1.6 }, 0);
    gsap.fromTo(
      '.lecture img',
      { scale: 1.12 },
      {
        scale: 1.015,
        ease: 'none',
        scrollTrigger: { trigger: stage, start: 'top top', end: 'bottom 25%', scrub: 0.5 },
      },
    );
  }
  if (peel)
    scene.from(
      '.stage-tools>*',
      { y: 42, opacity: 0, stagger: 0.08, duration: 0.64, ease: 'power3.out' },
      0.66,
    );
  portfolioSections.mountRepeatingHeadlines();
})();
