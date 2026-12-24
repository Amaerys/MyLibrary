// The quick menu of a title: everything you do often, one tap each, without opening its page. It opens on ⋯, on a hold, on a right
// click, with the menu key, and with X on a controller. On a list row a swipe to the right moves the title on (start, +1), to the
// left opens this menu. Also here: choosing lists, making a list, and doing something to many titles at once.
import { openFix } from './feedback.js';
import { h, toast } from './util.js';
import * as M from './media.js';
import * as L from './lists.js';
import { LIST_SIGNS } from './icons.js';
import { tierOf } from './tiers.js';
import { ctx, S, up, undoToast, plural, pick, confirmBtn } from './bits.js';
import { coverEl, tierPicker, tierBadge, progressText } from './ui.js';
import { finishSheet, stepOn, whereSheet, canPlace, editSheet, coverSheet, germanToggle, flagsEl, STEP, STEP_L } from './item-ui.js';

const change = (msg, fn) => { const b = S(); up(fn); undoToast(msg, b); };
const short = (m) => M.shown(m).slice(0, 48);
/** Put a title on the shelf again or for the first time. */
export function startIt(id) { const m = S().media?.[id]; if (!m) return; change(`On the shelf: ${short(m)}`, s => m.status === 'done' ? M.again(s, id) : M.start(s, id)); }

/** Lists as chips: tap to put these titles in or take them out. ids: one title or many. */
export function listChips(ids, after = () => {}) {
  const box = h('div', { class: 'qm-lists', role: 'group', 'aria-label': 'Your lists' });
  const paint = () => box.replaceChildren(...L.listsOf(S()).map(l => { const on = ids.every(i => l.items.includes(i));
    return h('button', { type: 'button', class: `kc ${on ? 'on' : ''}`, 'aria-pressed': String(on), onClick: () => { change(on ? `Out of ${l.title}` : `In ${l.title}`, s => on ? L.takeFromList(s, l.id, ids) : L.addToList(s, l.id, ids)); paint(); after(); } }, `⟦${l.art}⟧ ${l.title}`); }),
    h('button', { type: 'button', class: 'kc add', onClick: () => listSheet('', { items: ids, done: () => { paint(); after(); } }) }, '＋ New list'));
  paint(); return box;
}

/** Make a list, or change its name, sign and numbering. */
export function listSheet(id = '', { items = [], done = () => {} } = {}) {
  const l = S().lists?.[id]; let art = l?.art || 'pin', ranked = !!l?.ranked;
  const t = h('input', { type: 'text', value: l?.title || '', maxlength: 40, placeholder: 'Rainy days, with friends, top 10…', 'aria-label': 'Name of the list', enterkeyhint: 'done', autocomplete: 'off', 'data-nodirty': '1' });
  const row = h('div', { class: 'emo', role: 'group', 'aria-label': 'Its sign' }), paint = () => row.replaceChildren(...LIST_SIGNS.map(e => h('button', { type: 'button', class: e === art ? 'on' : '', 'aria-pressed': String(e === art), onClick: () => { art = e; paint(); } }, `⟦${e}⟧`)));
  const num = h('button', { type: 'button', class: 'flag', onClick: () => { ranked = !ranked; say(); } }), say = () => { num.classList.toggle('on', ranked); num.setAttribute('aria-pressed', String(ranked)); num.textContent = ranked ? '1 2 3 Numbered ✓' : '1 2 3 Numbered'; };
  const save = () => { if (!t.value.trim()) { t.focus(); return toast('A name first'); } const b = S(), r = L.saveList(b, { id, title: t.value, art, ranked, items: l ? null : items }); up(() => r.state); close(); undoToast(l ? 'Saved' : `New list: ${t.value.trim()}${items.length ? ` with ${plural(items.length, 'title')}` : ''}`, b); done(r.id); };
  t.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } }); paint(); say();
  const { close } = ctx.sheet([h('h2', {}, l ? 'Your list' : 'New list'), t, row, h('div', { class: 'row wrap' }, num),
    h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn primary grow', onClick: save }, l ? 'Save' : 'Make it'),
      l ? confirmBtn('Remove list', () => { const b = S(); up(s => L.removeList(s, id)); close(); undoToast(`Removed the list ${l.title}. Its titles stay.`, b); done(''); }) : null)]);
  if (!l) t.focus({ preventScroll: true });
}

/** The menu itself. more: extra rows from the screen it was opened on, [[icon, label, run]]. */
export function quickMenu(id, more = []) {
  if (!S().media?.[id] || document.querySelector('.qm')) return;
  const body = h('div', { class: 'qm' }), { close } = ctx.sheet([body]), then = (fn) => () => { close(); fn(); };
  const paint = () => {
    const m = S().media?.[id]; if (!m) return close();
    const act = (cls, label, run, say = null) => h('button', { type: 'button', class: `btn ${cls}`, 'aria-label': say, onClick: run }, label), on = m.status === 'doing';
    const set = (st, msg) => { change(msg, s => M.updateMedia(s, id, { status: st })); paint(); };
    body.replaceChildren(
      h('div', { class: 'qm-head' }, coverEl(m, 'sm'), h('button', { type: 'button', class: 'qm-t', 'aria-label': `Open ${M.shown(m)}`, onClick: then(() => ctx.openItem(id)) }, h('h2', {}, M.shown(m)), h('span', { class: 'small muted' }, [`${M.kindOf(m.kind).art} ${M.statusWord(m.kind, m.status)}`, progressText(m), m.creator || m.year || ''].filter(Boolean).join(' · ')))),
      h('div', { class: 'qm-acts' },
        on && STEP[m.kind] ? act('primary', STEP_L[m.kind], () => { const last = m.total && m.kind !== 'game' && (m.progress || 0) + STEP[m.kind] >= m.total; if (last) close(); stepOn(id); paint(); }) : null,
        on && canPlace(m) ? act('', m.kind === 'game' ? 'Hours…' : 'I am at…', then(() => whereSheet(id))) : null,
        !on ? act('primary', m.status === 'done' ? '⟦again⟧ Again' : '⟦play⟧ Start', () => { startIt(id); paint(); }) : null,
        m.status !== 'done' ? act('finish', '✓ Finished', then(() => finishSheet(id))) : null,
        act('', 'Open', then(() => ctx.openItem(id)))),
      h('div', { class: 'qm-sec' }, tierPicker(m.auto ? 0 : m.score, (sc) => { change(sc ? `${short(m)} · ${tierOf(sc).id}` : 'No tier', s => M.updateMedia(s, id, { score: sc, auto: false })); }, { compact: true }), m.auto ? h('span', { class: 'tiny dim' }, 'now ', tierBadge(m.score, { auto: true, src: m.src }), ' from ', M.SRC_NAME[m.src] || m.src) : null),
      m.status !== 'done' ? h('div', { class: 'qm-sec' }, pick([['planned', 'Backlog'], ['doing', 'Shelf'], ['paused', 'On hold'], ['dropped', 'Dropped']], m.status, (v) => v === 'doing' ? (startIt(id), paint()) : set(v, M.STATUS[v]), 'one-line')) : null,
      m.status === 'planned' ? h('div', { class: 'qm-sec' }, pick([['want', 'Want to'], ['someday', 'Someday'], ['no', 'Not for me']], m.triage || '', (v) => change({ want: 'Want to', someday: 'Someday', no: 'Not for me' }[v], s => M.triage(s, id, v)), 'one-line')) : null,
      h('div', { class: 'qm-sec' }, flagsEl(m.flags, (f) => change('Saved', s => M.updateMedia(s, id, { flags: f }))), m.kind === 'album' ? null : germanToggle(M.isGerman(m), (v) => change(v ? 'In German' : 'Not in German', s => M.setGerman(s, id, v)))),
      h('div', { class: 'qm-sec' }, listChips([id])),
      h('div', { class: 'row wrap sh-foot qm-foot' }, ...more.map(([i, l, run]) => act('ghost sm', `${i} ${l}`, then(run))), act('ghost sm', '⟦pen⟧ Edit', then(() => editSheet(id))), act('ghost sm', '⟦picture⟧ Cover', then(() => coverSheet(id))), act('ghost sm', 'Needs a fix or an idea', then(() => openFix({ kind: 'title', id, title: M.shown(m) }))), h('span', { class: 'grow' }),
        confirmBtn('Delete', () => { const b = S(); up(s => M.deleteMedia(s, id)); close(); undoToast(`Deleted ${short(m)}`, b); }, 'btn danger sm')));
  };
  paint();
  document.addEventListener('mylibrary-undone', function again() { if (body.isConnected) paint(); else document.removeEventListener('mylibrary-undone', again); });
}

// ── many at once
/** What to do with the titles you selected. done(): leave the selecting. */
export function manySheet(ids, done) {
  const n = ids.length, each = (s, fn) => ids.reduce((x, id) => x.media[id] ? fn(x, id) : x, s), title = plural(n, 'title');
  const go = (msg, fn) => { const b = S(); up(s => each(s, fn)); close(); done(); undoToast(msg, b); };
  const { close } = ctx.sheet([h('h2', {}, title),
    h('div', { class: 'qm-lab' }, 'Tier'), tierPicker(-1, (sc) => go(sc ? `${title} · ${tierOf(sc).id}` : `${title}: no tier`, (s, id) => M.updateMedia(s, id, { score: sc, auto: false })), { compact: true }),
    h('div', { class: 'qm-lab' }, 'Move to'), h('div', { class: 'row wrap' }, ...[['planned', 'Backlog'], ['doing', 'On the shelf'], ['done', 'Finished'], ['paused', 'On hold'], ['dropped', 'Dropped']].map(([st, l]) => h('button', { class: 'btn sm', onClick: () => go(`${title}: ${l}`, (s, id) => st === 'doing' ? M.start(s, id) : M.updateMedia(s, id, { status: st })) }, l))),
    h('div', { class: 'tiny dim' }, 'Finished gets today’s date, unless a title has one already.'),
    h('div', { class: 'qm-lab' }, 'Mark'), h('div', { class: 'row wrap' }, ...[['⟦heart⟧ Comfort', { comfort: true }], ['⟦again⟧ Again-able', { rewatch: true }], ['⟦yes⟧ Would recommend', { recommend: 'yes' }]].map(([l, f]) => h('button', { class: 'btn sm', onClick: () => go(`${title}: ${l}`, (s, id) => M.updateMedia(s, id, { flags: f })) }, l)), h('button', { class: 'btn sm', onClick: () => go(`${title} in German`, (s, id) => s.media[id].kind === 'album' ? s : M.setGerman(s, id, true)) }, '⟦de⟧ In German')),
    h('div', { class: 'qm-lab' }, 'Lists'), listChips(ids),
    h('div', { class: 'row wrap sh-foot' }, h('span', { class: 'grow' }), confirmBtn(`Delete ${title}`, () => go(`Deleted ${title}`, (s, id) => M.deleteMedia(s, id))))]);
}

// ── gestures, once for the whole app: any card or row that shows a title's cover
const HOST = '.pc, .lrow, .bd-line, .bd-next, .item, .pick';
/** The title a press belongs to, or ''. */
export const idOf = (t) => { const host = t.closest?.(HOST); if (!host || host.closest('.qm, .tidy, .cv-pick')) return ''; const id = host.querySelector('.cover[data-cv]')?.dataset.cv || ''; return S().media?.[id] ? id : ''; };
/** The finger that held is still down when the menu opens. Some phones send a tap when it lifts, and that tap would press whatever stands
 *  under it in the menu: swallow it, unless a new press started first. */
function eatLift() {
  const off = () => { document.removeEventListener('click', eat, true); document.removeEventListener('pointerdown', off, true); }, eat = (e) => { off(); if (e.detail) { e.preventDefault(); e.stopImmediatePropagation(); } };
  document.addEventListener('click', eat, true); document.addEventListener('pointerdown', off, true);
}
export function watchHolds(menu) {
  let timer = 0, x0 = 0, y0 = 0, fired = 0, sw = null;
  const stop = () => { clearTimeout(timer); timer = 0; };
  const open = (id) => { fired = Date.now(); navigator.vibrate?.(12); menu(id); };
  document.addEventListener('contextmenu', (e) => {   // right click, the menu key, and a long press where the browser says so itself
    if (e.target.closest?.('input, textarea, a[href]')) return; const id = idOf(e.target); if (!id) return;
    e.preventDefault(); stop(); if (Date.now() - fired > 600) open(id);
  });
  document.addEventListener('pointerdown', (e) => {
    stop(); sw = null; if (e.pointerType === 'mouse' || !e.isPrimary) return; const id = idOf(e.target); if (!id) return;
    x0 = e.clientX; y0 = e.clientY; const el = e.target; timer = setTimeout(() => { timer = 0; sw = null; if (el.isConnected) { open(id); eatLift(); } }, 480);
    const row = e.target.closest('.lrow'); if (row && !e.target.closest('.sheet .handle')) sw = { row, id, on: false, dx: 0 };
  }, { passive: true });
  document.addEventListener('pointermove', (e) => {
    const dx = e.clientX - x0, dy = e.clientY - y0; if (timer && Math.hypot(dx, dy) > 9) stop(); if (!sw) return;
    if (!sw.on) { if (Math.abs(dy) > 12) { sw = null; return; } if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.6) return; sw.on = true; sw.row.classList.add('swiping'); sw.row.dataset.r = rightWord(sw.id); }
    sw.dx = Math.max(-110, Math.min(110, dx)); sw.row.style.setProperty('--dx', `${sw.dx}px`); sw.row.dataset.go = sw.dx > 70 ? 'r' : sw.dx < -70 ? 'l' : '';
  }, { passive: true });
  const end = (ok) => { stop(); if (!sw?.on) { sw = null; return; } const { row, id, dx } = sw; sw = null; fired = Date.now(); row.classList.remove('swiping'); row.style.removeProperty('--dx'); delete row.dataset.go; if (!ok) return; if (dx > 70) moveOn(id); else if (dx < -70) menu(id); };
  document.addEventListener('pointerup', () => end(true)); document.addEventListener('pointercancel', () => end(false));
  document.addEventListener('scroll', stop, { passive: true, capture: true });
  // the click that follows a hold or a swipe is not a tap
  document.addEventListener('click', (e) => { if (Date.now() - fired < 450 && idOf(e.target)) { e.preventDefault(); e.stopPropagation(); } }, true);
}
const rightWord = (id) => { const m = S().media[id]; return m.status === 'doing' && STEP[m.kind] ? STEP_L[m.kind] : m.status === 'done' ? '⟦again⟧ Again' : m.status === 'doing' ? '✓ Finished' : '⟦play⟧ Start'; };
/** The next natural step: +1 on the shelf, else onto the shelf. */
export function moveOn(id) { const m = S().media?.[id]; if (!m) return; if (m.status !== 'doing') return startIt(id); return STEP[m.kind] ? stepOn(id) : finishSheet(id); }
