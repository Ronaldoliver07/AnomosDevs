export function createCursorMotion(signal) {
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const cursor = document.createElement('div');
  cursor.className = 'site-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  cursor.innerHTML = '<span></span>';
  document.body.append(cursor);
  let x = 0, y = 0, followX = 0, followY = 0;
  let frame = 0, previousTime = 0;
  let active = false, visible = false;
  const listen = (element, event, handler, options = {}) =>
    element.addEventListener(event, handler, { ...options, signal });

  function clear() {
    cancelAnimationFrame(frame);
    frame = 0;
    visible = false;
    cursor.classList.remove('visible', 'pressed');
  }
  function configure() {
    active = fine.matches && !reduced.matches;
    root.classList.toggle('custom-cursor', active);
    if (!active) clear();
  }
  function setTarget(target) {
    const dialog = target?.closest('dialog[open]');
    const parent = dialog || document.body;
    if (cursor.parentElement !== parent) parent.append(cursor);
    const editable = target?.closest('input,textarea,select,[contenteditable=true],video[controls]');
    const control = target?.closest('a[href],button:not(:disabled),[role=button]');
    let mode = control ? 'link' : '';
    let label = '';
    if (target?.closest('.project-window')) { mode = 'project'; label = '↗'; }
    if (target?.closest('.open-reel')) { mode = 'media'; label = 'PLAY'; }
    cursor.dataset.mode = mode;
    cursor.firstElementChild.textContent = label;
    cursor.classList.toggle('visible', visible && !editable);
  }
  function requestFrame() {
    if (!frame && active && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    const delta = Math.min(48, Math.max(1, now - previousTime || 16));
    previousTime = now;
    const ease = 1 - Math.exp(-delta / 42);
    followX += (x - followX) * ease;
    followY += (y - followY) * ease;
    cursor.style.setProperty('--cursor-x', followX + 'px');
    cursor.style.setProperty('--cursor-y', followY + 'px');
    if (visible && Math.abs(x - followX) + Math.abs(y - followY) > .15) requestFrame();
  }
  listen(document, 'pointermove', event => {
    if (!active || event.pointerType === 'touch') return;
    x = event.clientX;
    y = event.clientY;
    if (!visible) { followX = x; followY = y; visible = true; }
    setTarget(event.target);
    requestFrame();
  }, {passive:true});
  listen(document, 'pointerdown', event => {
    if (active && event.pointerType !== 'touch') cursor.classList.add('pressed');
  }, {passive:true});
  listen(document, 'pointerup', () => cursor.classList.remove('pressed'), {passive:true});
  listen(document, 'pointerout', event => { if (!event.relatedTarget) clear(); });
  listen(window, 'blur', clear);
  listen(document, 'visibilitychange', () => { if (document.hidden) clear(); });
  listen(document, 'keydown', event => { if (event.key === 'Tab') clear(); });
  listen(window, 'scroll', () => {
    if (active && visible) setTarget(document.elementFromPoint(x,y));
  }, {passive:true});
  listen(fine, 'change', configure);
  listen(reduced, 'change', configure);
  listen(window, 'pagehide', clear);
  listen(window, 'pageshow', configure);
  signal.addEventListener('abort', () => {
    clear();
    cursor.remove();
    root.classList.remove('custom-cursor');
  }, {once:true});
  configure();
}
