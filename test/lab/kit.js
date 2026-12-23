// Small helpers for scripts that run inside the lab (docs/lab.html): press things like a finger would, look, and say what is wrong.
export const sleep = (ms) => new Promise(r => setTimeout(r, ms)), $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
export const seen = (e) => { if (!e || !e.isConnected) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
export const has = (e, t) => !t || e.textContent.includes(t) || (e.getAttribute('aria-label') || '').includes(t);
export const find = (s, t) => $$(s).find(e => has(e, t) && seen(e));
export async function tap(s, t, ms = 330) { const e = typeof s === 'string' ? find(s, t) : s; if (!e) throw new Error(`nothing to tap: ${s} ${t || ''}`); e.scrollIntoView({ block: 'nearest' }); e.focus?.({ preventScroll: true }); e.click(); await sleep(ms); return e; }
const pe = (n, x, y, id, o = {}) => new PointerEvent(n, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: id, pointerType: 'touch', isPrimary: true, button: 0, ...o });
export async function hold(s, t, ms = 700) {
  const e = typeof s === 'string' ? find(s, t) : s; if (!e) throw new Error(`nothing to hold: ${s} ${t || ''}`);
  const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  e.dispatchEvent(pe('pointerdown', x, y, 1)); await sleep(ms); e.dispatchEvent(pe('pointerup', x, y, 1)); e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); await sleep(250); return e;
}
export async function swipe(e, dx, ms = 250) {
  const r = e.getBoundingClientRect(), y = r.top + r.height / 2, x = r.left + r.width / 2;
  e.dispatchEvent(pe('pointerdown', x, y, 2)); for (const k of [0.2, 0.5, 0.8, 1]) { e.dispatchEvent(pe('pointermove', x + dx * k, y, 2)); await sleep(20); } e.dispatchEvent(pe('pointerup', x + dx, y, 2)); await sleep(ms);
}
export async function type(s, v, enter = false) {
  const e = typeof s === 'string' ? find(s) : s; if (!e) throw new Error(`nowhere to type: ${s}`);
  e.focus(); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); if (enter) e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); else e.dispatchEvent(new Event('change', { bubbles: true })); await sleep(350); return e;
}
export async function key(k, o = {}) { (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...o })); await sleep(330); }
export const st = () => JSON.parse(localStorage.getItem('sudachi.state.v1')), media = (t) => Object.values(st().media).find(m => m.title === t || m.orig === t);
export async function closeAll() { for (let i = 0; i < 5 && $('.sheet-bg, body > .search, .story'); i++) { $$('.sheet-bg, body > .search, .story').pop().remove(); await sleep(320); } }
export const go = (v) => tap(`nav.tabs button[data-view="${v}"]`, '', 260);
export function checker(say) { let bad = 0; const check = (ok, what) => { if (!ok) bad++; if (!ok || LAB.view !== 'quiet') say(`${ok ? '✓' : '✗'} ${what}`); return ok; }; return { check, done: () => say(bad ? `${bad} FAILED` : 'all passed') }; }
const wide = () => $$('main *, .sheet *, .topbar *, nav.tabs *').filter(e => e.getBoundingClientRect().right > innerWidth + 2 && !e.closest('.rs-scroll, .kchips, .one-line, .hscroll')).slice(0, 3).map(e => e.className || e.tagName).join(', ');
/** Sideways scroll, words that must never show, a screen that crashed. */
export function look(check, name) {
  const w = document.documentElement, over = w.scrollWidth > w.clientWidth + 1; check(!over, `${name}: no sideways scroll${over ? ` (${w.scrollWidth} over ${w.clientWidth}: ${wide()})` : ''}`);
  const t = $('#main').innerText + ($('.sheet')?.innerText || ''), odd = /\b(undefined|NaN|null)\b|\[object/.exec(t); check(!odd, `${name}: no odd words${odd ? ` (${t.slice(Math.max(0, odd.index - 40), odd.index + 30)})` : ''}`);
  check(!/This screen hit a problem/.test(t), `${name}: the screen draws`);
}
