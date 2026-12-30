const portfolioTypeMotion = (() => {
  'use strict';

  const { desktopWidth } = portfolioTiming;

  const easingCache = new Map();
  function linearEase(name) {
    if (!easingCache.has(name)) {
      const ease = gsap.parseEase(name);
      easingCache.set(name, 'linear(' + Array.from({length:61},(_,i)=>ease(i/60).toFixed(6)).join(',') + ')');
    }
    return easingCache.get(name);
  }
  const revealColors = {
    lime: 'var(--color-accent, #00E5FF)',
    'lime-off': 'var(--portfolio-color-lime-off, #0284C7)',
    'dark-green': 'var(--portfolio-color-dark-green, #0F172A)',
    'dark-green-tint-1': 'var(--portfolio-color-dark-green-tint-1, #1E293B)',
    black: 'var(--color-ink, #080D1A)',
    white: 'var(--color-paper, #F4F7FB)'
  };

  // For existing paragraph line wipes, measure word positions in one read
  // pass and commit the line wrappers in one write. SplitText's repeated
  // write/read segmentation can force a long layout on the first scroll.
  function planParagraphLines(el) {
    if (el.tagName !== 'P' || el.querySelector('a,button,br,svg,img,[contenteditable]')) return null;
    const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    const nodes=[];let node;
    while((node=walk.nextNode())) nodes.push(node);
    if(!nodes.length)return null;
    const computed=getComputedStyle(el);
    const lineHeight=parseFloat(computed.lineHeight)||parseFloat(computed.fontSize)*1.2;
    const align=computed.textAlign;
    const lines=[];
    const range=document.createRange();
    for(const text of nodes){
      for(const match of text.data.matchAll(/\S+/g)){
        range.setStart(text,match.index);range.setEnd(text,match.index+match[0].length);
        const boxes=range.getClientRects();
        if(boxes.length!==1||!boxes[0].height)return null;
        const y=boxes[0].top+boxes[0].height*.5;
        const prev=lines.at(-1);
        if(!prev||Math.abs(y-prev.y)>lineHeight*.45)lines.push({node:text,offset:match.index,y});
      }
    }
    if(!lines.length)return null;
    const original=Array.from(el.childNodes);
    const aria=el.getAttribute('aria-label');
    const label=el.textContent;
    const output=document.createDocumentFragment();
    for(let i=0;i<lines.length;i++){
      const r=document.createRange();
      if(i===0)r.setStart(nodes[0],0);else r.setStart(lines[i].node,lines[i].offset);
      if(i+1===lines.length)r.setEnd(nodes.at(-1),nodes.at(-1).length);
      else r.setEnd(lines[i+1].node,lines[i+1].offset);
      let fragment=r.cloneContents();
      // Range.cloneContents omits the common ancestor (for example a strong
      // element spanning this entire line). Restore its styling and semantics.
      let parent=r.commonAncestorContainer;
      if(parent.nodeType===Node.TEXT_NODE)parent=parent.parentElement;
      while(parent&&parent!==el){
        const wrapper=parent.cloneNode(false);
        wrapper.appendChild(fragment);fragment=wrapper;parent=parent.parentElement;
      }
      const line=document.createElement('span');
      line.className='text-split-line';
      line.setAttribute('aria-hidden','true');
      line.style.cssText='display:block;position:relative;text-align:'+align+';';
      line.appendChild(fragment);output.appendChild(line);
    }
    return () => {
      el.setAttribute('aria-label',label);
      el.replaceChildren(output);
      return {revert(){el.replaceChildren(...original);if(aria===null)el.removeAttribute('aria-label');else el.setAttribute('aria-label',aria);}};
    };
  }

  // Read the line geometry of simple labels in one batch. A label whose
  // entire text range occupies one line needs no SplitText layout passes.
  function planSingleLine(el) {
    if(el.tagName==='P'||el.hasAttribute('aria-label')||el.childNodes.length!==1||
      el.firstChild.nodeType!==Node.TEXT_NODE)return null;
    const text=el.textContent;
    if(!text||text!==text.trim()||/\s{2,}|[\n\t]/.test(text))return null;
    const range=document.createRange();
    range.selectNodeContents(el);
    const rects=range.getClientRects();
    if(rects.length!==1||!rects[0].height||!rects[0].width)return null;
    const align=getComputedStyle(el).textAlign;
    const original=el.firstChild;
    return ()=>{
      const line=document.createElement('span');
      line.className='text-split-line';
      line.setAttribute('aria-hidden','true');
      line.style.textAlign=align;
      line.style.position='relative';
      line.textContent=text;
      el.setAttribute('aria-label',text);
      el.replaceChildren(line);
      return {validate(){const check=document.createRange();check.selectNodeContents(line);return check.getClientRects().length===1;},revert(){el.replaceChildren(original);el.removeAttribute('aria-label');}};
    };
  }

  // Text-only character labels have no line or word measurement requirement.
  // Construct their exact SplitText DOM without triggering layout per label.
  const simpleCharLabels = new WeakSet();
  function splitSimpleChars(el) {
    if(simpleCharLabels.has(el))return true;
    if(el.dataset.textSplit !== 'chars' || el.childNodes.length!==1 ||
       el.firstChild.nodeType!==Node.TEXT_NODE || el.hasAttribute('aria-label')) return false;
    const value=el.textContent;
    if(!/^[!-~]+(?: [!-~]+)*$/.test(value))return false;
    const fragment=document.createDocumentFragment();
    for(const ch of value){
      if(ch===' '){fragment.append(' ');continue;}
      const span=document.createElement('span');
      span.className='text-split-letter';
      span.setAttribute('aria-hidden','true');
      span.textContent=ch;
      fragment.append(span);
    }
    el.setAttribute('aria-label',value);
    el.replaceChildren(fragment);
    simpleCharLabels.add(el);
    return true;
  }

  // Case titles and next-project labels are short ASCII text with optional
  // inline emphasis. Build their exact semantic wrappers without loading
  // or running a general-purpose text splitting library on every project.
  function splitCaseWords(el, title = false) {
    const original = Array.from(el.childNodes);
    const label = el.textContent;
    const aria = el.getAttribute('aria-label');
    if (!/^[!-~]+(?: [!-~]+)*$/.test(label)) return null;
    if (title ? original.some(n => n.nodeType !== Node.TEXT_NODE &&
        (n.nodeName !== 'EM' || n.childNodes.length !== 1 || n.firstChild.nodeType !== Node.TEXT_NODE)) :
        original.length !== 1 || original[0].nodeType !== Node.TEXT_NODE) return null;
    const chars = [], words = [];
    function wrapText(text) {
      const fragment = document.createDocumentFragment();
      for (const token of text.match(/\S+|\s+/g) || []) {
        if (/^\s+$/.test(token)) { fragment.append(token); continue; }
        const word = document.createElement('span');
        if (title) word.className = 'motion-word';
        word.setAttribute('aria-hidden', 'true');
        for (const ch of token) {
          const letter = document.createElement('span');
          letter.className = title ? 'motion-char' : 'text-split-letter';
          letter.setAttribute('aria-hidden', 'true');
          letter.textContent = ch;
          word.append(letter); chars.push(letter);
        }
        fragment.append(word); words.push(word);
      }
      return fragment;
    }
    const fragment = document.createDocumentFragment();
    for (const node of original) {
      if (node.nodeType === Node.TEXT_NODE) fragment.append(wrapText(node.data));
      else { const em = node.cloneNode(false); em.append(wrapText(node.textContent)); fragment.append(em); }
    }
    el.setAttribute('aria-label', label);
    if (title) el.replaceChildren(fragment);
    else {
      const line = document.createElement('span');
      line.className = 'text-split-line';
      line.setAttribute('aria-hidden', 'true');
      line.style.textAlign = getComputedStyle(el).textAlign;
      line.append(fragment);
      el.replaceChildren(line);
    }
    return {chars, words, revert(){el.replaceChildren(...original);if(aria===null)el.removeAttribute('aria-label');else el.setAttribute('aria-label',aria);}};
  }

  // Character rolls survive viewport changes. Desktop-only line masks must
  // release their DOM and triggers together when the layout becomes compact.
  function mountTextReflow(scope = document) {
    if (!window.SplitText && window.portfolioHome) return;
    const split = el => {
      if (!window.portfolioHome && el.dataset.textSplit === 'lines,words,chars') {
        const native = splitCaseWords(el);
        if (native) return native;
      }
      if (window.SplitText) return SplitText.create(el, {
        type: el.dataset.textSplit,
        tag: 'span',
        linesClass: 'text-split-line',
        charsClass: 'text-split-letter',
        aria: 'auto'
      });
      // Current case paragraphs and labels are covered by the native plans.
      // Leave unexpected content readable instead of removing any text.
      return {revert(){}};
    };
    scope.querySelectorAll('[data-text-split*="chars"]').forEach(el => { if(!splitSimpleChars(el))split(el); });
    mountTextHover(scope);
    const lines = scope.querySelectorAll('[data-text-split="lines"]');
    if (!lines.length && !scope.querySelector('[data-portfolio-anim-high]')) return;

    const desktop = window.gsap.matchMedia();
    desktop.add('(min-width: ' + desktopWidth + 'px)', () => {
      const plans = Array.from(lines, el => planParagraphLines(el) || planSingleLine(el));
      const splits = Array.from(lines, (el,i) => plans[i] ? plans[i]() : split(el));
      // Check all planned single-line labels together before any correction.
      const invalid=splits.map((instance,i)=>instance.validate&&!instance.validate()?i:-1).filter(i=>i>=0);
      for(const i of invalid){splits[i].revert();splits[i]=split(lines[i]);}
      mountMaskedText(scope);
      mountHighlightTransitions(scope);
      return () => {
        splits.forEach(instance => instance.revert());
        scope.querySelectorAll('[data-text-split="lines,chars"] .high-line-reveal')
          .forEach(bar => bar.remove());
      };
    });
  }

  function mountHighlightTransitions(scope = document) {
    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;

    scope.querySelectorAll('[data-portfolio-anim-high]').forEach(function (targetElement) {
      var spec = (targetElement.getAttribute('data-portfolio-anim-high') || 'right, lime, 0')
        .split(',')
        .map(function (s) { return s.trim(); });
      var dir = spec[0] === 'left' ? 'left' : 'right';
      var colorKey = spec[1] || 'lime';
      var delaySec = (parseFloat(spec[2] || '0') || 0) / 1000;
      var barColor = revealColors[colorKey] || revealColors.lime;

      var lines = targetElement.querySelectorAll('.text-split-line');
      if (!lines.length) return;

      const native = typeof Element.prototype.animate === 'function' && typeof CSS !== 'undefined' &&
        CSS.supports('animation-timing-function','linear(0, 1)');
      var tl = native ? null : gsap.timeline({ paused: true, delay: delaySec });
      var lineDur = 0.6;
      var barDur = 0.6;
      var stagger = 0.15;
      const pairs=[];
      const startClip=dir === 'right' ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)';
      const endClip=dir === 'right' ? 'inset(0 0% 0 0)' : 'inset(0 0 0 0%)';
      const easeOut=native?linearEase('power2.out'):null, easeBar=native?linearEase('power2.inOut'):null;

      lines.forEach(function (line, i) {
        line.style.position = 'relative';
        if(native){line.style.clipPath=startClip;line.style.opacity='1';line.style.visibility='inherit';}
        else gsap.set(line, {clipPath:startClip,autoAlpha:1});

        var bar = document.createElement('div');
        bar.className = 'high-line-reveal';
        bar.style.cssText =
          'position:absolute;top:0;left:0;width:100%;height:100%;z-index:5;pointer-events:none;' +
          'background-color:' + barColor + ';' +
          'transform-origin:' + (dir === 'right' ? 'right center' : 'left center') + ';';
        line.appendChild(bar);
        var tAt = i * stagger;
        if(native){bar.style.transform='scaleX(1)';pairs.push({line,bar,tAt});}
        else {
          gsap.set(bar,{scaleX:1});
          tl.to(line,{clipPath:endClip,duration:lineDur,ease:'power2.out'},tAt);
          tl.set(line,{clearProps:'clipPath'},tAt+lineDur);
          tl.to(bar,{scaleX:0,duration:barDur,ease:'power2.inOut'},tAt+lineDur*.5);
          tl.set(bar,{autoAlpha:0},tAt+lineDur*.5+barDur);
        }
      });

      function play(){
        if(!native){tl.play();return;}
        for(const {line,bar,tAt} of pairs){
          const delay=(delaySec+tAt)*1000;
          const reveal=line.animate([{clipPath:startClip},{clipPath:endClip}],{delay,duration:lineDur*1000,easing:easeOut,fill:'both'});
          const cover=bar.animate([{transform:'scaleX(1)'},{transform:'scaleX(0)'}],{delay:delay+lineDur*500,duration:barDur*1000,easing:easeBar,fill:'both'});
          reveal.finished.then(()=>{line.style.removeProperty('clip-path');reveal.cancel();},()=>{});
          cover.finished.then(()=>{bar.style.visibility='hidden';bar.style.opacity='0';cover.cancel();},()=>{});
        }
      }
      if (targetElement.closest('[data-portfolio-hero-animation-container]')) play();
      else ScrollTrigger.create({trigger:targetElement,start:'top 90%',once:true,onEnter:play});
    });
  }

  function mountMaskedText(scope = document) {
    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;

    scope.querySelectorAll('[data-portfolio-oval-scroll]').forEach(function (targetElement) {

      var dir = targetElement.getAttribute('data-portfolio-oval-scroll') || 'top';
      var lines = targetElement.querySelectorAll('.text-split-line');
      if (!lines.length) return;

      lines.forEach(function (line) {
        if (line.parentElement && line.parentElement.classList.contains('portfolio-oval-line-clip-wrap')) return;
        var containerElement = document.createElement('div');
        containerElement.className = 'portfolio-oval-line-clip-wrap';
        line.parentNode.insertBefore(containerElement, line);
        containerElement.appendChild(line);
      });

      var wraps = Array.prototype.slice.call(targetElement.querySelectorAll('.portfolio-oval-line-clip-wrap'));
      if (!wraps.length) return;

      var outer = document.createElement('div');
      outer.className = 'portfolio-oval-outer-wrapper';
      outer.style.overflow = 'clip';
      wraps[0].parentNode.insertBefore(outer, wraps[0]);
      wraps.forEach(function (w) { outer.appendChild(w); });

      var isTop = dir === 'top';
      wraps.forEach(function (w) {
        var line = w.querySelector('.text-split-line');
        var chars = line ? line.querySelectorAll('.text-split-letter') : [];
        gsap.set(w, { clipPath: isTop ? 'ellipse(20% 0% at 50% 0%)' : 'ellipse(20% 0% at 50% 100%)' });
        if (line) gsap.set(line, { y: isTop ? '-40%' : '40%' });
        if (chars.length) gsap.set(chars, { y: isTop ? '-40%' : '40%' });
      });

      var stag = 0.15;
      var tl = gsap.timeline({
        paused: true,
        onComplete: function () {
          // Clear clipPath & overflow clip after reveal so Gloock serif overhangs (e.g. 'S') never get sliced
          gsap.set(wraps, { clearProps: 'clipPath' });
          outer.style.overflow = 'visible';
        }
      });
      tl.to(wraps, {
        clipPath: isTop ? 'ellipse(115% 130% at 50% 0%)' : 'ellipse(115% 130% at 50% 100%)',
        duration: 1.5,
        ease: 'power2.inOut',
        stagger: stag
      }, 0);

      wraps.forEach(function (w, idx) {
        var line = w.querySelector('.text-split-line');
        var chars = line ? line.querySelectorAll('.text-split-letter') : [];
        if (line) {
          tl.to(line, { y: '0%', duration: 1.5, ease: 'power2.inOut' }, stag + 0.1 * idx);
        }
        if (chars.length) {
          tl.to(chars, {
            y: '0%',
            duration: 1.5,
            ease: 'power2.inOut',
            stagger: { amount: 0.015 * chars.length, from: 'center' }
          }, stag * idx);
        }
      });

      ScrollTrigger.create({
        trigger: targetElement,
        start: 'top 95%',
        once: true,
        onEnter: function () { tl.play(); }
      });
    });
  }

  function mountTextHover(scope = document) {
    var gsap = window.gsap;

    scope.querySelectorAll('[data-portfolio-anim="text-hover"]').forEach(function (targetElement) {

      const chars = targetElement.querySelectorAll('.text-split-letter');
      if (!chars.length) return;
      const link = targetElement.classList.contains('navigation-drawer-link');
      const roll = y => gsap.to(chars, { y, duration: 0.6, stagger: 0.02, ease: 'power3.out', overwrite: true });
      targetElement.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse' && innerWidth >= desktopWidth) roll(link ? '-5.25rem' : '-100%');
      });
      targetElement.addEventListener('pointerleave', event => {
        if (event.pointerType === 'mouse') roll(0);
      });
    });
  }

  // Split only the spread approaching the viewport. Measuring every offscreen
  // line at once forces repeated layout during the navigation animation.
  function prepareSections(onPrepare) {
    const roots = new Set();
    for (const el of document.querySelectorAll('[data-text-split], .portfolio-home-marquee')) {
      const root = el.closest('section, footer, .site-navigation');
      if (!root) continue;
      // These two sets of line wipes have already passed at a Work landing.
      if (window.portfolioHome?.returning && root.matches('#ik-works, [data-portfolio-tech-life-top]')) continue;
      roots.add(root);
    }
    const prepare = (root) => {
      mountTextReflow(root);
      onPrepare?.(root);
    };
    if (!('IntersectionObserver' in window)) {
      roots.forEach(prepare);
      return;
    }
    const project = !!document.querySelector('#story');
    const pending = [];
    let frame = 0;
    function prepareNext() {
      frame = 0;
      if (pending.length) prepare(pending.shift());
      if (pending.length) scheduleNext();
    }
    function scheduleNext() {
      const near = pending[0]?.getBoundingClientRect();
      if (near && near.top > innerHeight * 0.85 && 'requestIdleCallback' in window) {
        frame = requestIdleCallback(prepareNext, {timeout:140});
      } else frame = requestAnimationFrame(prepareNext);
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if (project) pending.push(entry.target);
        else prepare(entry.target);
      }
      if (project && pending.length && !frame) {
        // A large first batch of line/character splits triggered multiple
        // synchronous layouts during the first scroll. Spread that setup.
        pending.sort((a, b) => Math.abs(a.getBoundingClientRect().top) - Math.abs(b.getBoundingClientRect().top));
        scheduleNext();
      }
    }, { rootMargin: window.portfolioHome?.away ? '120px 0px' : project ? '100% 0px' : '75% 0px' });
    roots.forEach(root => observer.observe(root));
  }

  // Normal Home entries prepare the visible hero and navigation immediately.
  // Far sections are warmed in small idle units or when approaching the
  // viewport, rather than forcing one document-wide split before first scroll.
  function prepareHomeSections(onPrepare) {
    const roots=Array.from(new Set(Array.from(document.querySelectorAll('[data-text-split]'),el=>el.closest('section,footer,.site-navigation')).filter(Boolean)));
    const todo=new Set(roots), near=new Set();
    const measured=roots.map(root=>({root,rect:root.getBoundingClientRect()}));
    const heights=new Map(measured.map(({root,rect})=>[root,rect.height]));
    let pending=0, observer, ro, lastScroll=-Infinity, refreshFrame=0;
    function refreshLater(){
      if(!refreshFrame)refreshFrame=requestAnimationFrame(()=>{refreshFrame=0;window.ScrollTrigger?.refresh();});
    }
    const prepare=root=>{
      if(!todo.delete(root))return;
      near.delete(root);observer?.unobserve(root);
      mountTextReflow(root);
      onPrepare?.(root);
      // The horizontal container animation has interdependent triggers.
      if(root.matches('[data-photo-journal]'))refreshLater();
      if(!todo.size){
        observer?.disconnect();
        ro?.disconnect();
        removeEventListener('scroll',onScroll);
        refreshLater();
        requestAnimationFrame(()=>{window.__portfolioHomeTextReady=true;window.dispatchEvent(new Event('portfolio:homeTextReady'));});
      }
    };
    for(const {root,rect} of measured)
      if(root.matches('.site-navigation')||(rect.top<innerHeight&&rect.bottom>=0))prepare(root);
    if(todo.size&&'ResizeObserver' in window){
      ro=new ResizeObserver(entries=>{
        let changed=false;
        for(const entry of entries){
          const h=entry.borderBoxSize?.[0]?.blockSize;
          if(!Number.isFinite(h))continue;
          if(Math.abs((heights.get(entry.target)||0)-h)>.5)changed=true;
          heights.set(entry.target,h);
        }
        if(changed)refreshLater();
      });
      roots.filter(root=>!root.matches('.site-navigation')).forEach(root=>ro.observe(root));
    }
    function run(){
      pending=0;
      if(!todo.size)return;
      const next=near.values().next().value;
      if(!next&&performance.now()-lastScroll<120){pending=setTimeout(()=>{pending=0;schedule()},120);return;}
      prepare(next||todo.values().next().value);
      schedule();
    }
    function schedule(){
      if(pending||!todo.size)return;
      if('requestIdleCallback' in window)pending=requestIdleCallback(run,{timeout:90});
      else pending=setTimeout(run,25);
    }
    if(todo.size&&'IntersectionObserver' in window){
      observer=new IntersectionObserver(entries=>{
        for(const entry of entries){
          if(!todo.has(entry.target))continue;
          if(entry.isIntersecting){
            near.add(entry.target);
            if(entry.boundingClientRect.top<=innerHeight*1.1&&entry.boundingClientRect.bottom>=-innerHeight*.1)prepare(entry.target);
          } else near.delete(entry.target);
        }
        schedule();
      },{rootMargin:'180% 0px'});
      todo.forEach(root=>observer.observe(root));
    }
    function onScroll(){lastScroll=performance.now();schedule();}
    if(todo.size)addEventListener('scroll',onScroll,{passive:true});
    schedule();
  }

  return {
    prepareHomeSections,
    prepareSections,
    mountTextReflow,
    splitCaseTitle: el => splitCaseWords(el, true),
    splitCaseNext: el => splitCaseWords(el),
  };
})();
