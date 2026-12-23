// Small pieces every screen shares: the app context (filled in by app.js), form helpers, the tick button, confirm-twice
// buttons, Undo, voice dictation and downloads. DOM only; the rules live in media / tiers / picks / review.
import { h, toast, keyOf } from './util.js';
import { withSigns } from './icons.js';

/** Filled by app.js: S(), update(fn), sheet(content), render(), go(view, part), undoTo(before), cheer(el), goals(), kinds(date), hasShifts(), openItem(id), finish(id), sync() */
export const ctx = {};
export const S = () => ctx.S();
export const up = (fn) => ctx.update(fn);
export const now = () => new Date();

export const field = (label, ...inputs) => h('div', { class: 'field' }, label ? h('label', {}, label) : null, ...inputs);
/** A row of choices (segmented); onPick(value). */
export function pick(options, value, onPick, cls = '') {
  const box = h('div', { class: `seg wrap ${cls}`, role: 'group' });
  const paint = (v) => { for (const b of box.children) { const on = b.dataset.v === String(v); b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); } };
  for (const [v, label, color, title] of options) box.append(h('button', { type: 'button', dataset: { v: String(v) }, title: title || null, 'aria-label': title || null, style: color ? { '--c': color } : null, onClick: () => { paint(v); onPick(v); } }, label));
  paint(value); return box;
}
/** A small "?" that opens a line of explanation under it, and closes it again. Returns [button, text]; put them where they fit. */
export function help(text, label = 'What is this?') {
  const t = h('div', { class: 'help-t small muted', hidden: true }, text), b = h('button', { type: 'button', class: 'help-b', 'aria-label': label, 'aria-expanded': 'false', title: typeof text === 'string' ? text : label, onClick: (e) => { e.preventDefault(); e.stopPropagation(); t.hidden = !t.hidden; b.setAttribute('aria-expanded', String(!t.hidden)); } }, '?');
  return [b, t];
}
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const pctTxt = (v) => v == null ? '–' : `${Math.round(v * 100)}%`;
export const confirmBtn = (label, fn, cls = 'btn danger') => { const b = h('button', { class: cls, type: 'button', onClick: () => { if (b.dataset.sure) fn(); else { b.dataset.sure = 1; b.textContent = 'Tap again to confirm'; setTimeout(() => { delete b.dataset.sure; b.textContent = label; }, 3000); } } }, label); return b; };
/** "Done · Undo": put the state back exactly as it was before (holds on every device). */
export const undoToast = (msg, before) => { const step = { msg, before, after: ctx.S() }; ctx.steps = [...(ctx.steps || []), step].slice(-30); return toast(msg, 'ok', { action: { label: 'Undo', run: () => undoStep(step) } }); };
/** Take one change back: the newest (Ctrl+Z, the + menu) or the one a message offered. Only what that change touched goes back. */
export function undoStep(step = (ctx.steps || []).at(-1)) { if (!step) return toast('Nothing to undo'); ctx.steps = (ctx.steps || []).filter(x => x !== step); ctx.undoTo(step.before, step.after); }
export const todayKey = () => keyOf(now());

/** Rows re-render and slide under the finger after a tick: a second tap within 600 ms is ignored. */
let lockUntil = 0;
export const settling = () => Date.now() < lockUntil;
export const settle = () => { lockUntil = Date.now() + 600; };
export function tick(on, label, onToggle, color = '') {
  return h('button', { type: 'button', class: `tick ${on ? 'on' : ''}`, 'aria-pressed': String(!!on), 'aria-label': label, style: color ? { '--c': color } : null, onClick: (e) => { e.stopPropagation(); if (settling()) return; settle(); onToggle(e.currentTarget); } }, h('i'));
}

// ════════════════════════════════════════ voice dictation (the browser's own speech input, where it has one)
const Rec = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
export const canDictate = () => !!Rec;
/** A ⟦mic⟧ button that types what you say into `target` (an input or textarea). Hidden where the browser has no speech input. */
export function micButton(target, lang = 'en-GB') {
  if (!Rec) return null;
  let rec = null;
  const b = h('button', { type: 'button', class: 'btn sm ghost mic', title: 'Dictate', 'aria-label': 'Dictate', 'aria-pressed': 'false', onClick: () => {
    if (rec) { rec.stop(); return; }
    try { rec = new Rec(); } catch { toast('Voice input is not available here', 'err'); return; }
    rec.lang = lang; rec.continuous = true; rec.interimResults = false;
    rec.onresult = (ev) => { let txt = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) txt += ev.results[i][0].transcript; if (!txt) return;
      const v = target.value, sp = v && !/\s$/.test(v) ? ' ' : ''; target.value = v + sp + txt.trim(); target.dispatchEvent(new Event('input', { bubbles: true })); };
    rec.onerror = (ev) => { if (ev.error === 'not-allowed') toast('Allow the microphone to dictate', 'err'); };
    rec.onend = () => { rec = null; b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); b.replaceChildren(...withSigns('⟦mic⟧')); };
    rec.start(); b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); b.textContent = '■ Stop';
  } }, '⟦mic⟧');
  new MutationObserver((_, mo) => { if (!b.isConnected) { rec?.stop(); mo.disconnect(); } }).observe(document.body, { childList: true, subtree: true });
  return b;
}
/** Download a text file. */
export function download(name, text, type = 'text/markdown') {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/** What a screen was left on (filters, sorting), kept on this device so a refresh changes nothing. ok: { field: value => is it still valid }. */
export function keptView(key, ok) {
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(key)) || {}; } catch {}
  const start = Object.fromEntries(Object.entries(ok).filter(([k, f]) => { try { return saved[k] !== undefined && f(saved[k]); } catch { return false; } }).map(([k]) => [k, saved[k]]));
  return { start, save: (o) => { try { localStorage.setItem(key, JSON.stringify(Object.fromEntries(Object.keys(ok).map(k => [k, o[k]])))); } catch {} } };
}

/** Rows you can put in order: drag by the handle (mouse or finger), or the arrows for one step. Rows carry data-id; onOrder(ids) runs once at the end.
 *  Returns what goes in a row: [handle, up, down]. */
export function sortable(box, onOrder) {
  const ids = () => [...box.children].map(x => x.dataset.id).filter(Boolean), rows = () => [...box.children].filter(x => x.dataset.id);
  const grab = (e) => {
    const row = e.currentTarget.closest('[data-id]'), before = ids().join(); if (!row || (e.button || 0) > 0) return; e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId);
    const pane = row.closest('.sheet') || document.scrollingElement; let y = e.clientY, base = e.clientY, raf = 0; row.classList.add('drag');
    const settle = () => { const list = rows(), i = list.indexOf(row), mid = row.getBoundingClientRect(), c = mid.top + mid.height / 2, up = list[i - 1], down = list[i + 1];
      const hop = (other, fn) => { const t = row.offsetTop; fn(); base += row.offsetTop - t; row.style.transform = `translateY(${y - base}px)`; };
      if (up && c < up.getBoundingClientRect().top + up.offsetHeight / 2) hop(up, () => box.insertBefore(row, up)); else if (down && c > down.getBoundingClientRect().top + down.offsetHeight / 2) hop(down, () => box.insertBefore(down, row)); };
    const edge = () => { raf = requestAnimationFrame(edge); const v = y < 110 ? -9 : y > innerHeight - 110 ? 9 : 0; if (!v) return; const t = pane.scrollTop; pane.scrollTop += v; base -= pane.scrollTop - t; row.style.transform = `translateY(${y - base}px)`; settle(); };
    const move = (ev) => { y = ev.clientY; row.style.transform = `translateY(${y - base}px)`; settle(); }, el = e.currentTarget;
    const end = () => { cancelAnimationFrame(raf); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end); row.classList.remove('drag'); row.style.transform = ''; if (ids().join() !== before) onOrder(ids()); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); edge();
  };
  const step = (d) => (e) => { const row = e.currentTarget.closest('[data-id]'), list = rows(), o = list[list.indexOf(row) + d], b = e.currentTarget; if (!o) return; d < 0 ? box.insertBefore(row, o) : box.insertBefore(o, row); b.focus({ preventScroll: true }); row.scrollIntoView({ block: 'nearest' }); onOrder(ids()); };
  return (label) => [h('button', { type: 'button', class: 'grip', tabindex: '-1', 'aria-hidden': 'true', title: 'Drag', onPointerdown: grab }, '⠿'),
    h('span', { class: 'ud' }, h('button', { type: 'button', 'aria-label': `Move ${label} up`, onClick: step(-1) }, '↑'), h('button', { type: 'button', 'aria-label': `Move ${label} down`, onClick: step(1) }, '↓'))];
}
