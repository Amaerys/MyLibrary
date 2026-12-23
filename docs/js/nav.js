// Arrows and controllers: the arrow keys (the Deck's pad and sticks send them too) move to the nearest thing you can press in that
// direction; Enter opens it, the menu key or M opens its quick menu. With a controller the browser can see, the pad and left stick
// move, A presses, B goes back, X opens the quick menu, Y searches, the shoulder buttons change tabs. Nothing runs without one.
const CAN = 'a[href], button:not([disabled]), summary, select, input:not([type=hidden]):not([type=file]), textarea, [tabindex="0"]';
const isField = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e?.tagName || '') || e?.isContentEditable;
const layer = () => [...document.querySelectorAll('.story, .sheet-bg, body > .search')].pop() || document;
const inSight = (e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden'; };
/** The nearest target from box `a` towards dir: what lies straight ahead counts far more than what is off to the side. Pure. */
export function nearest(a, boxes, dir) {
  const cx = (r) => (r.left + r.right) / 2, cy = (r) => (r.top + r.bottom) / 2, side = dir === 'left' || dir === 'right'; let best = -1, low = Infinity;
  boxes.forEach((b, i) => {
    const ahead = { right: b.left - a.right, left: a.left - b.right, down: b.top - a.bottom, up: a.top - b.bottom }[dir], go = { right: cx(b) - cx(a), left: cx(a) - cx(b), down: cy(b) - cy(a), up: cy(a) - cy(b) }[dir];
    if (go <= 2 || ahead < -Math.min(side ? a.right - a.left : a.bottom - a.top, side ? b.right - b.left : b.bottom - b.top) * 0.6) return;
    const over = side ? Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) : Math.min(a.right, b.right) - Math.max(a.left, b.left), off = over > 0 ? 0 : -over, centre = Math.abs(side ? cy(b) - cy(a) : cx(b) - cx(a));
    if (side && over <= 0) return;   // left and right stay on the line
    const cost = Math.max(0, ahead) + off * 2.5 + centre * 0.35; if (cost < low) { low = cost; best = i; }
  });
  return best;
}
export function step(dir) {
  const root = layer(), all = [...root.querySelectorAll(CAN)].filter(e => inSight(e) && !e.matches('.pc-more, .lr-more, .grip') && !e.closest('#toasts')), cur = document.activeElement;
  if (!cur || cur === document.body || !root.contains(cur) || cur.matches('.sheet')) { const first = root === document ? document.querySelector('main .view.active .pc-hit, main .view.active button') : all.find(e => !e.matches('.sheet-x')); first?.focus({ preventScroll: true }); first?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); return !!first; }
  const list = all.filter(e => e !== cur && !cur.contains(e) && !e.contains(cur)), i = nearest(cur.getBoundingClientRect(), list.map(e => e.getBoundingClientRect()), dir); if (i < 0) return false;
  list[i].focus({ preventScroll: true }); list[i].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' }); return true;
}
/** run: { menu(el), back(), search(), tab(±1) } */
export function watchKeys(run) {
  const DIR = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || document.querySelector('.story, body > .search')) return; const f = isField(document.activeElement), d = DIR[e.key];
    if (d) { if (f && !(document.activeElement.type === 'search' && d === 'down')) return; const on = document.activeElement && document.activeElement !== document.body; if (!on && (d === 'up' || d === 'down') && !document.documentElement.dataset.keys) return;   // nothing chosen: the page scrolls as always
      if (step(d)) { document.documentElement.dataset.keys = '1'; e.preventDefault(); } }
    else if (e.key === 'm' && !f && document.activeElement && !document.querySelector('.sheet-bg')) { if (run.menu(document.activeElement)) e.preventDefault(); }
  });
  document.addEventListener('pointerdown', () => { delete document.documentElement.dataset.keys; }, { passive: true, capture: true });
  // controllers: looked at only while one is connected and the app is in front
  let loop = 0; const was = {}; let held = 0;
  const pads = () => [...(navigator.getGamepads?.() || [])].filter(Boolean);
  const tick = () => {
    loop = 0; const p = pads()[0]; if (!p || document.visibilityState !== 'visible') return; loop = requestAnimationFrame(tick);
    const b = (i) => !!p.buttons[i]?.pressed, ax = p.axes[0] || 0, ay = p.axes[1] || 0, now = performance.now();
    const dir = b(12) || ay < -0.6 ? 'up' : b(13) || ay > 0.6 ? 'down' : b(14) || ax < -0.6 ? 'left' : b(15) || ax > 0.6 ? 'right' : '';
    if (dir !== was.dir) { was.dir = dir; held = now + 380; if (dir) { document.documentElement.dataset.keys = '1'; step(dir); } } else if (dir && now > held) { held = now + 110; step(dir); }
    const press = (i, fn) => { const on = b(i); if (on && !was[i]) fn(); was[i] = on; };
    press(0, () => document.activeElement?.click()); press(1, run.back); press(2, () => run.menu(document.activeElement)); press(3, run.search); press(4, () => run.tab(-1)); press(5, () => run.tab(1));
    if (Math.abs(p.axes[3] || 0) > 0.2) (layer().querySelector?.('.sheet') || document.scrollingElement).scrollBy(0, p.axes[3] * 22);
  };
  const wake = () => { if (!loop && pads().length) loop = requestAnimationFrame(tick); };
  addEventListener('gamepadconnected', wake); document.addEventListener('visibilitychange', wake); wake();
}
