import { createSiteSound } from './sound.js';
import { createReelMotion } from './reel.js';
import { createCursorMotion } from './cursor.js';

// Native scrolling remains available for touch, keyboard, scrollbars and reduced motion.
(() => {
  'use strict';
  const doc = document;
  const root = doc.documentElement;
  const one = (selector, parent = doc) => parent.querySelector(selector);
  const all = (selector, parent = doc) => Array.from(parent.querySelectorAll(selector));
  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(pointer: fine)');
  const layout = matchMedia('(max-width: 812px), (max-width: 1024px) and (pointer: coarse), (max-width: 1024px) and (max-height: 520px) and (orientation: landscape)');
  const compact = () => layout.matches;
  const lowMotion = () => compact() || reduced.matches;
  const lifecycle = new AbortController();
  createCursorMotion(lifecycle.signal);
  const sound = createSiteSound(one('.sound'), lifecycle.signal, lowMotion);
  const listen = (element, type, fn, opts = {}) => element?.addEventListener(type, fn, {...opts, signal:lifecycle.signal});
  const hero = one('.hero-frame'), heroStage = one('.hero-stage');
  const header = one('.header'), nav = one('.nav-menu'), menuButton = one('.menu-toggle');
  const shade = one('.menu-shade'), reelDialog = one('.reel-dialog');
  const reelTrack = one('.reel-track'), reelSurface = one('.reel-surface');
  const reelMotion = reelTrack && createReelMotion(reelTrack, layout, reduced);
  const cinema = one('.cinema'), cinemaPin = one('.cinema-pin'), cinemaMedia = one('.cinema-media');
  const words = all('.cinema-words span'), cards = all('.project-window');
  const scenes = new Map();
  let revealObserver, videoObserver, sizeObserver;
  let scrollTarget = scrollY, wheelFrame = 0, updateFrame = 0, lastFrame = 0;
  let menuOpen = false, hideShadeTimer, pageLeaving = false;
  let stopped = false, cinemaBeat = -1, metricsDirty = true;
  let scrollMax = 0, mobileMarker = 0;
  const loopVideos = all('[data-loop-video]');
  const visibleVideos = new Set();
  const touchesHeader = (el, marker) => {
    if (!el) return false;
    const { top, bottom } = el.getBoundingClientRect();
    return top < marker && bottom > marker;
  };

  function markReveals() {
    const targets = all('.reveal,.project-card,.intro-body,.cinema-pin,.reel-track');
    if (!('IntersectionObserver' in window)) { targets.forEach(el=>el.classList.add('shown')); return; }
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) { entry.target.classList.add('shown'); revealObserver.unobserve(entry.target); }
      });
    }, {rootMargin:'0px 0px -2% 0px'});
    targets.forEach(el=>revealObserver.observe(el));
  }

  function boot() {
    const loader=one('.preloader');
    function ready(animate) {
      root.classList.remove('loading');
      if (animate) {
        root.classList.add('entered');
        const clearLoader=()=>loader?.remove();
        loader?.addEventListener('animationend',clearLoader,{once:true});
        setTimeout(clearLoader,550);
      } else loader?.remove();
      markReveals();
      refreshMetrics();
    }
    if (lowMotion()) { ready(false); return; }
    const counter = one('.load-value');
    const jobs = [Promise.resolve(), doc.fonts?.load('500 16px Geist'), doc.fonts?.load('12px Plex')];
    const image = one('.hero-stage img');
    if (image?.decode) jobs.push(image.decode().catch(()=>{}));
    let complete = 0;
    let finished = false;
    const finish=()=>{ if (!finished) { finished=true; clearTimeout(bootDeadline); ready(!lowMotion()); } };
    const bootDeadline=setTimeout(finish,1400);
    jobs.forEach(job => Promise.resolve(job).catch(()=>{}).then(()=>{
      if (finished) return;
      complete++;
      counter.textContent = String(Math.round(100 * complete / jobs.length)).padStart(2,'0');
      if (complete !== jobs.length) return;
      finish();
    }));
  }

  function stopWheel() {
    cancelAnimationFrame(wheelFrame); wheelFrame = 0; scrollTarget = scrollY;
  }
  function smoothFrame(now) {
    const dt = Math.min(55,Math.max(1,now - lastFrame));
    lastFrame = now;
    const delta = scrollTarget - scrollY;
    if (Math.abs(delta) < 1.4) { window.scrollTo(0,scrollTarget); wheelFrame = 0; return; }
    const step = delta * (1-Math.exp(-dt/82));
    window.scrollBy(0,Math.sign(delta)*Math.max(1,Math.abs(step)));
    wheelFrame = requestAnimationFrame(smoothFrame);
  }
  listen(window, 'wheel', e => {
    if (lowMotion() || !fine.matches || e.ctrlKey || e.shiftKey || Math.abs(e.deltaX)>Math.abs(e.deltaY) || menuOpen || reelDialog?.open || e.defaultPrevented || e.target.closest('textarea,input,select,[data-native-scroll]')) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
    const max = Math.max(0,doc.documentElement.scrollHeight-innerHeight);
    if (!max) return;
    e.preventDefault();
    scrollTarget = clamp((wheelFrame ? scrollTarget : scrollY) + e.deltaY*unit,0,max);
    if (!wheelFrame) { lastFrame = performance.now();wheelFrame=requestAnimationFrame(smoothFrame); }
  }, {passive:false});
  listen(window,'pointerdown',stopWheel,{passive:true});
  listen(window,'keydown', e => {if (['PageDown','PageUp','Home','End',' ','ArrowDown','ArrowUp'].includes(e.key)) stopWheel();});
  function syncMotion() { stopWheel(); cinemaBeat=-1; syncVideos(); refreshMetrics(); }
  listen(reduced,'change',syncMotion);
  listen(layout,'change',syncMotion);
  function moveTo(el) {
    stopWheel();
    const gap = compact() ? header.getBoundingClientRect().bottom + 16 : (el.id==='introduction'?40:90);
    const dest = el.id === 'top' ? 0 : el.getBoundingClientRect().top + scrollY - gap;
    window.scrollTo({top:Math.max(0,dest),behavior:lowMotion()?'instant':'smooth'});
    if(el.id !== 'top'){el.setAttribute('tabindex','-1');el.focus({preventScroll:true});}
    else one('.brand')?.focus({preventScroll:true});
  }

  function setMenu(open, restore = true) {
    if (open === menuOpen) return;
    menuOpen = open;
    stopWheel();
    clearTimeout(hideShadeTimer);
    if(open) shade.hidden = false;
    nav.inert = !open;
    menuButton.setAttribute('aria-expanded',String(open));
    menuButton.setAttribute('aria-label',open?'Close menu':'Open menu');
    one('#main').inert = open;
    const separateFooter = one('body > footer'); if(separateFooter) separateFooter.inert = open;
    if(open){ void shade.offsetWidth; }
    root.classList.toggle('menu-open',open);
    if(open) { one('a',nav)?.focus({preventScroll:true}); }
    else {
      hideShadeTimer=setTimeout(()=>{ if(!menuOpen)shade.hidden=true; }, reduced.matches?0:compact()?180:450);
      if(restore)menuButton.focus({preventScroll:true});
    }
  }
  listen(menuButton,'click',()=>setMenu(!menuOpen));
  listen(shade,'click',()=>{sound.play('close');setMenu(false);});
  listen(doc,'keydown',e=>{
    if(!menuOpen)return;
    if(e.key==='Escape'){e.preventDefault();sound.play('close');setMenu(false);return;}
    if(e.key !== 'Tab')return;
    const stops=[menuButton,...all('a[href],input:not(:disabled),button:not(:disabled)',nav)].filter(el=>el.checkVisibility?el.checkVisibility():true);
    const index=stops.indexOf(doc.activeElement);
    if(e.shiftKey && index<=0){e.preventDefault();stops.at(-1).focus();}
    else if(!e.shiftKey && (index<0 || index===stops.length-1)){e.preventDefault();stops[0].focus();}
  });
  // Prevent wheel/touch input on the backdrop from moving the page under the menu.
  listen(shade,'wheel',event=>event.preventDefault(),{passive:false});
  listen(shade,'touchmove',event=>event.preventDefault(),{passive:false});

  const invert=one('.ink-switch');
  listen(invert,'click',()=>{const on=hero.classList.toggle('inverted');invert.setAttribute('aria-pressed',String(on));});
  function pointerTrack(el, fn) {
    if(!el)return;
    let frame=0,last;
    listen(el,'pointermove',event=>{
      if(lowMotion() || !fine.matches || event.pointerType === 'touch')return;
      last=event;
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;const r=el.getBoundingClientRect();fn(last.clientX-r.left,last.clientY-r.top,r);});
    });
    listen(el,'pointerleave',()=>{cancelAnimationFrame(frame);frame=0;el.style.removeProperty('--px');el.style.removeProperty('--psy');});
  }
  pointerTrack(hero,(x,y,r)=>{hero.style.setProperty('--px',(x/r.width-.5)*2);hero.style.setProperty('--psy',(y/r.height-.5)*2);});
  cards.forEach(el=>pointerTrack(el,(x,y)=>{el.style.setProperty('--cx',x+'px');el.style.setProperty('--cy',y+'px');}));

  listen(one('.open-reel'),'click',()=>{
    if (!reelDialog || reelDialog.open)return;
    stopWheel();
    reelDialog.showModal();
    root.classList.add('dialog-open');
    const video=one('video',reelDialog);
    if(video){video.src=video.dataset.src;video.play().catch(()=>{});}
  });
  listen(one('.close-reel'),'click',()=>reelDialog.close());
  listen(reelDialog,'close',()=>{root.classList.remove('dialog-open');const video=one('video',reelDialog);if(video){video.pause();video.removeAttribute('src');video.load();}});
  all('[data-newsletter]').forEach(form=>listen(form,'submit',async e=>{
    e.preventDefault();
    const endpoint=form.getAttribute('action'), note=one('[role=status]',form), button=one('button',form);
    if(!endpoint){note.textContent='Sign-ups open soon.';return;}
    if(button.disabled || !form.reportValidity())return;
    button.disabled=true;
    try {
      const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:new FormData(form).get('email')})});
      if(!response.ok)throw Error();
      form.reset();note.textContent='Thank you for subscribing.';
    } catch {note.textContent='Your subscription could not be confirmed. Please try again.';}
    button.disabled=false;
  }));

  function update() {
    updateFrame=0;
    if (doc.hidden) return;
    if (compact()) {
      if (metricsDirty) {
        scrollMax = Math.max(0,root.scrollHeight - innerHeight);
        mobileMarker = header.getBoundingClientRect().top + 22;
        metricsDirty = false;
      }
      const dark = (!hero?.classList.contains('inverted') && touchesHeader(hero,mobileMarker)) ||
        touchesHeader(reelSurface,mobileMarker) || touchesHeader(cinemaPin,mobileMarker);
      root.style.setProperty('--scroll',scrollMax?clamp(scrollY/scrollMax):0);
      header.classList.toggle('on-dark',dark);
      return;
    }
    const h=innerHeight, y=scrollY, max=root.scrollHeight-h;
    root.style.setProperty('--scroll',max?clamp(y/max):0);
    const marker=header.getBoundingClientRect().top+22;
    let dark=false;
    if(hero) {
      const r=hero.getBoundingClientRect(), ratio=clamp(1-r.bottom/h);
      hero.style.setProperty('--hero-travel',reduced.matches?0:ratio);
      if(heroStage) scenes.get(heroStage)?.progress?.(ratio);
      dark = r.top<marker && r.bottom>marker && !hero.classList.contains('inverted');
    }
    if (reelMotion) dark = reelMotion.render(h, marker) || dark;
    if(cinema){
      const r=cinema.getBoundingClientRect(), t=clamp(-r.top/Math.max(1,r.height-h));
      dark ||= r.top<marker && r.bottom>marker;
      if (r.top <= 0 && r.bottom >= h) {
        const beat = Math.round(t * 2);
        if (cinemaBeat !== beat) sound.play('cinema');
        cinemaBeat = beat;
      } else cinemaBeat = -1;
      if(!reduced.matches){
        const entrance=clamp((h-r.top)/(h*.7));
        cinemaPin.style.setProperty('--cinema-tone',Math.round(124-103*entrance));
        cinemaPin.style.setProperty('--frame-scale',(.88+t*.62).toFixed(3));
        words.forEach((word,i)=>{
          const distance=t*(words.length-1)-i;
          word.style.opacity=String(clamp(1-Math.abs(distance)*1.22));
          word.style.transform='translateY('+(-distance*.38).toFixed(3)+'em) scale('+(1+distance*.075).toFixed(3)+')';
        });
      }
      scenes.get(cinemaMedia)?.progress?.(t);
    }
    header.classList.toggle('on-dark',dark);
    if(!reduced.matches) cards.forEach(el=>{const r=el.getBoundingClientRect();if(r.top<h && r.bottom>0)el.style.setProperty('--card-travel',((h/2-r.top-r.height/2)*.055).toFixed(1)+'px');});
  }
  function requestUpdate(){if(!updateFrame && !stopped && !doc.hidden)updateFrame=requestAnimationFrame(update);}
  function refreshMetrics(){metricsDirty=true;requestUpdate();}
  listen(window,'scroll',requestUpdate,{passive:true});listen(window,'resize',refreshMetrics,{passive:true});
  if ('ResizeObserver' in window) {
    sizeObserver = new ResizeObserver(refreshMetrics);
    sizeObserver.observe(doc.body);
  }
  listen(invert,'click',requestUpdate);
  all('[data-adapter]').forEach(async el=>{
    try{const adapter=await import(el.dataset.adapter);const handle=await adapter.mount(el,{src:el.dataset.src,reducedMotion:lowMotion()});if(stopped)handle?.destroy?.();else{scenes.set(el,handle);requestUpdate();}}catch{el.setAttribute('data-scene-state','unavailable');}
  });
  function syncVideos() {
    for (const video of loopVideos) {
      const canPlay = !lowMotion() && !doc.hidden && visibleVideos.has(video);
      if (canPlay && video.paused) video.play().catch(()=>{});
      else if (!canPlay) video.pause();
    }
  }
  if(loopVideos.length && 'IntersectionObserver' in window){
    videoObserver=new IntersectionObserver(entries=>{
      for (const {target,isIntersecting} of entries) {
        if (isIntersecting) visibleVideos.add(target);
        else visibleVideos.delete(target);
      }
      syncVideos();
    },{threshold:.15});loopVideos.forEach(v=>videoObserver.observe(v));
  }
  listen(doc,'visibilitychange',()=>{
    root.classList.toggle('page-hidden',doc.hidden);
    if (doc.hidden) { stopWheel(); cancelAnimationFrame(updateFrame); updateFrame=0; }
    else refreshMetrics();
    syncVideos();
    if(doc.hidden)one('.reel-dialog video')?.pause();
  });

  listen(doc,'click',e=>{
    const a=e.target.closest('a[href]');
    if(!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target || a.hasAttribute('download'))return;
    const url=new URL(a.href);
    if(url.origin!==location.origin || !['http:','https:'].includes(url.protocol))return;
    if(menuOpen)setMenu(false,false);
    if(url.pathname===location.pathname && url.search===location.search){
      if(url.hash){
        let id;
        try { id=decodeURIComponent(url.hash.slice(1)); } catch { return; }
        const target=doc.getElementById(id);if(!target)return;
        e.preventDefault();if(location.hash!==url.hash)history.pushState(null,'',url.hash);moveTo(target);
      }else if(!url.hash){e.preventDefault();moveTo(one('#top'));}
      return;
    }
    if(lowMotion()) return;
    e.preventDefault();if(pageLeaving)return;
    pageLeaving=true;root.classList.add('leaving');stopWheel();setTimeout(()=>location.assign(url.href),245);
  });
  listen(window,'pageshow',()=>{pageLeaving=false;root.classList.remove('leaving');syncVideos();refreshMetrics();});
  listen(window,'pagehide',e=>{
    stopWheel();cancelAnimationFrame(updateFrame);updateFrame=0;
    if(e.persisted)return;
    stopped=true;lifecycle.abort();clearTimeout(hideShadeTimer);revealObserver?.disconnect();videoObserver?.disconnect();sizeObserver?.disconnect();
    scenes.forEach(scene=>scene?.destroy?.());sound.close();
  });
  boot();
})();
