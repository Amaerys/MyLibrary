// Your own Today: which blocks it has, in what order, open or folded away; and the blocks you can add beside the usual ones
// (nearly finished, just finished, on this day, waiting longest, a lucky dip, any of your lists or saved views).
import { h, fromKey, keyOf, fmtDur, MONTHS } from './util.js';
import * as M from './media.js';
import * as L from './lists.js';
import * as CZ from './custom.js';
import { ctx, S, up, undoToast, sortable } from './bits.js';
import { posterCard, row, underOf } from './ui.js';

const N = 14, vis = () => CZ.visibleKinds(S()), all = () => Object.values(S().media || {}).filter(m => vis().includes(m.kind));
const seedOf = (t) => { let x = 2166136261; for (const c of t) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return x >>> 0; };
let dip = 0;
/** What is left of a title: "3 eps left · 1h 12m". */
export function leftOf(m) { const n = Math.max(0, (m.total || 0) - (m.progress || 0)), u = { book: ['page', 'pages'], manga: ['ch', 'ch'], album: ['track', 'tracks'] }[m.kind] || ['ep', 'eps']; return n ? `${n} ${u[n === 1 ? 0 : 1]} left · ${fmtDur(Math.round(n * M.perUnit(m)))}` : ''; }
/** Finishes of earlier years within three days of this date: [{ m, years }] */
export function onThisDay(list, now = new Date()) {
  const y = now.getFullYear(), out = [];
  for (const m of list) for (const f of M.finishesOf(m)) { if (!/^\d{4}-\d\d-\d\d$/.test(f.d)) continue; const d = fromKey(f.d), ago = y - d.getFullYear(); if (ago < 1) continue; const near = Math.abs(new Date(y, d.getMonth(), d.getDate()) - new Date(y, now.getMonth(), now.getDate())) / 864e5; if (near <= 3) out.push({ m, years: ago, near }); }
  return out.sort((a, b) => a.near - b.near || a.years - b.years);
}
const EXTRA = {
  almost: () => { const l = all().filter(m => (m.status === 'doing' || m.status === 'paused') && m.total && m.kind !== 'game' && m.progress / m.total >= 0.6 && m.progress < m.total).sort((a, b) => b.progress / b.total - a.progress / a.total); return row('Nearly finished', l.slice(0, N).map(m => posterCard(m, { sub: leftOf(m) }))); },
  recent: () => { const l = all().filter(m => m.status === 'done' && m.finishedAt).sort((a, b) => b.finishedAt.localeCompare(a.finishedAt)); return row('Just finished', l.slice(0, N).map(m => posterCard(m, { sub: `${+m.finishedAt.slice(8)} ${MONTHS[+m.finishedAt.slice(5, 7) - 1].slice(0, 3)}` }))); },
  onday: () => row('On this day', onThisDay(all()).slice(0, N).map(x => posterCard(x.m, { sub: x.years === 1 ? 'a year ago' : `${x.years} years ago` }))),
  long: () => { const l = M.backlog(S(), vis()).filter(m => m.triage !== 'someday' && !(m.src === 'steam' && !m.triage)).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)); return row('Waiting longest', l.slice(0, N).map(m => posterCard(m, { sub: m.createdAt ? `since ${MONTHS[new Date(m.createdAt).getMonth()].slice(0, 3)} ${new Date(m.createdAt).getFullYear()}` : '' }))); },
  lucky: () => { const d = keyOf(new Date()) + dip, l = M.backlog(S(), vis()).map(m => ({ m, w: seedOf(d + m.id) })).sort((a, b) => a.w - b.w); return row('Lucky dip', l.slice(0, 8).map(x => posterCard(x.m, { sub: underOf(x.m) })), { sub: 'from your backlog', more: { label: '⟦dice⟧ Again', run: () => { dip++; ctx.render(); } } }); },
};
const nameOf = (id) => { const [k, x] = id.split(':'); if (k === 'list') { const l = S().lists?.[x]; return l && `⟦${l.art}⟧ ${l.title}`; } if (k === 'view') { const v = S().views?.[x]; return v && `⟦${v.art}⟧ ${v.title}`; } return CZ.ROWS.concat(CZ.EXTRAS).find(r => r[0] === id)?.[1]; };
/** A block that is not one of Today's own: an extra, a list or a view. */
export function extraBlock(id) {
  if (EXTRA[id]) return EXTRA[id](); const [k, x] = id.split(':'), s = S(), list = k === 'list' && s.lists?.[x], items = list ? L.listItems(s, x).filter(m => vis().includes(m.kind)) : k === 'view' ? L.viewItems(s, x, vis()) : []; if (!items.length) return null;
  return row(nameOf(id), items.slice(0, 20).map((m, i) => posterCard(m, { sub: underOf(m), num: list?.ranked ? i + 1 : 0 })), { more: { label: `All ${items.length}`, run: () => ctx.go('library', id) } });
}
/** Every block with its state, in your order: [{ id, name, st: 'on' | 'fold' | 'off' }] */
export const blocksNow = (s) => CZ.home(s).map(b => ({ ...b, name: nameOf(b.id) })).filter(b => b.name);
/** Arrange Today: drag, fold, take off, add. Every tap shows at once behind it. */
export function homeEditor(after = () => {}) {
  const box = h('div', { class: 'ord' }), add = h('div', { class: 'qm-lists' });
  const save = (items, msg) => { const b = S(); up(s => CZ.setHome(s, items)); if (msg) undoToast(msg, b); paint(); after(); };
  const tools = sortable(box, (ids) => { const now = blocksNow(S()); save([...ids.map(i => now.find(b => b.id === i)), ...now.filter(b => b.st === 'off')], 'New order'); });
  const paint = () => {
    const now = blocksNow(S()), set = (id, st) => save(now.map(b => b.id === id ? { ...b, st } : b)), on = now.filter(b => b.st !== 'off'), off = now.filter(b => b.st === 'off');
    box.replaceChildren(...on.map(b => { const [g, ud] = tools(b.name); return h('div', { class: 'ord-r', 'data-id': b.id }, g, h('span', { class: 'grow small' }, h('b', {}, b.name)), h('button', { type: 'button', class: `flag ${b.st === 'fold' ? '' : 'on'}`, 'aria-label': `${b.name}: ${b.st === 'fold' ? 'folded, tap to keep it open' : 'open, tap to fold it'}`, onClick: () => set(b.id, b.st === 'fold' ? 'on' : 'fold') }, b.st === 'fold' ? 'Folded' : 'Open'), ud, h('button', { type: 'button', class: 'ord-x', 'aria-label': `Take ${b.name} off Today`, onClick: () => set(b.id, 'off') }, '✕')); }));
    add.replaceChildren(...off.map(b => h('button', { type: 'button', class: 'kc add', onClick: () => save([...now.filter(x => x.id !== b.id), { ...b, st: 'on' }]) }, `＋ ${b.name}`)));
  };
  paint(); return h('div', {}, box, h('div', { class: 'qm-lab' }, 'Add'), add, h('button', { class: 'btn sm ghost', style: { marginTop: '10px' }, onClick: () => { const b = S(); up(s => CZ.resetHome(s)); undoToast('Today as it was at first', b); paint(); after(); } }, 'As it was at first'));
}
export function homeSheet() { ctx.sheet([h('h2', {}, 'Arrange Today'), homeEditor()]); }
