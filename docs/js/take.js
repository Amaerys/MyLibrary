// What you typed in Citrus ("finished chapter 3") arrives here: contract 1 of Citrus's outbox.json. Three kinds of item: progress,
// finish, add. Every item is taken once, whatever the way it came (file, link, second device): its record `cx-<id>` says so. When a
// title is not clear, nothing is guessed: it waits under "Needs you" with the choices. Pure (no DOM, no network).
import { keyOf } from './util.js';
import * as M from './media.js';

export const ACCEPTS = ['progress', 'finish', 'add'];
const KEEP_DAYS = 60, isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), text = (v, n = 160) => typeof v === 'string' ? v.trim().slice(0, n) : '', num = (v) => Number.isFinite(+v) && v !== null && v !== '' && typeof v !== 'boolean' ? +v : null;
const KIND_OF = { page: ['book'], chapter: ['manga', 'book'], episode: ['show', 'anime'], hour: ['game'] };

/** One item, checked field by field: outside input, also when it comes from Citrus. null when it isn't one of ours. */
export function cleanItem(x) {
  if (!isObj(x) || x.to !== 'sudachi' || !ACCEPTS.includes(x.type) || !/^[\w-]{3,40}$/.test(x.id || '')) return null; const d = isObj(x.data) ? x.data : {};
  const kind = M.KINDS.some(k => k.id === d.kind) ? d.kind : '', title = text(d.title), date = /^\d{4}-\d\d-\d\d$/.test(x.date || '') && x.date <= keyOf(new Date()) ? x.date : keyOf(new Date());
  if (x.type !== 'progress' && !title) return null;
  const to = num(d.to), by = num(d.by), stars = num(d.stars);
  const data = x.type === 'progress' ? { title, kind, unit: KIND_OF[d.unit] ? d.unit : '', ...(to !== null && to >= 0 && to < 1e5 ? { to } : by !== null && by > 0 && by < 1e4 ? { by } : {}) } : x.type === 'finish' ? { title, kind, ...(stars >= 0.5 && stars <= 5 ? { stars } : {}) } : { title, kind, by: text(d.by, 100), ...(text(d.from, 60) ? { from: text(d.from, 60) } : {}) };
  if (x.type === 'progress' && data.to === undefined && data.by === undefined) return null;
  return { id: x.id, type: x.type, date, data, raw: text(x.raw, 200), ...(x.src === 'clementine' ? { src: x.src } : {}) };
}
/** Items of an outbox.json that are for MyLibrary and not taken yet. */
export const waiting = (s, box) => (isObj(box) && ['citrus', 'clementine'].includes(box.app) && box.kind === 'outbox' && Array.isArray(box.items) ? box.items.slice(0, 500) : []).map(cleanItem).filter(x => x && !known(s, x.id)).map(x => box.app === 'citrus' ? x : { ...x, src: 'clementine' });
export const known = (s, id) => !!s.taken?.[`cx-${id}`] || !!s.deleted?.[`taken:cx-${id}`] || !!s.media?.[`cx-${id}`] || !!s.deleted?.[`media:cx-${id}`];

const names = (m) => [m.title, m.orig, m.en].filter(Boolean).map(M.norm).filter(Boolean);
/** The titles that could be meant: the same name, else a name that holds all the words. Titles you are on go before the rest. */
export function meant(s, { title, kind, unit }) {
  let all = Object.values(s.media || {}).filter(m => (!kind || m.kind === kind) && (!unit || kind || KIND_OF[unit].includes(m.kind))); const q = M.norm(title), on = all.filter(m => m.status === 'doing');
  if (!q) return on; const same = all.filter(m => names(m).includes(q)), part = (l) => l.filter(m => names(m).some(n => q.split(' ').every(w => ` ${n} `.includes(` ${w} `))));
  if (same.length) return same.filter(m => m.status === 'doing').length === 1 ? same.filter(m => m.status === 'doing') : same;
  const mine = part(on); return mine.length ? mine : part(all);
}
const note = (s, item, r) => ({ ...s, taken: { ...(s.taken || {}), [`cx-${item.id}`]: { id: `cx-${item.id}`, title: item.data.title || item.raw || item.type, date: keyOf(new Date()), s: r.s, why: r.why || '', mid: r.mid || '', ...(r.s === 'ask' ? { item } : {}), at: Date.now() } } });
/** Do it to a title. → { state, line } */
export function apply(s, item, id) {
  const m = s.media?.[id]; if (!m) return { state: s, line: '' }; const d = item.data, name = M.shown(m).slice(0, 60);
  if (item.type === 'finish') return { state: note(M.finish(s, id, { date: item.date, ...(d.stars ? { score: d.stars * 2 } : {}) }), item, { s: 'done', mid: id }), line: `✓ ${name}` };
  // a book is counted in pages: "chapter 3" says nothing about the page, so the page stays (it used to become page 3); and a line typed
  // elsewhere never takes you back
  const words = d.unit === 'chapter' && m.kind === 'book', back = !words && m.kind !== 'game' && m.status === 'doing' && d.to !== undefined && d.to < (m.progress || 0);
  if (words || back) return { state: note(m.status === 'doing' ? s : m.status === 'done' ? M.again(s, id) : M.start(s, id), item, { s: 'done', mid: id }), line: words ? `${name}: chapter ${d.to ?? `+${d.by}`}. Pages stay as they are` : `${name}: stays at ${m.progress}` };
  let x = m.status === 'doing' ? s : m.status === 'done' ? M.again(s, id) : M.start(s, id);
  const r = M.logProgress(x, id, { ...(d.by !== undefined || m.kind === 'game' ? { n: d.by ?? Math.max(0, d.to - Math.round(m.minutes / 6) / 10) } : { to: d.to }), date: item.date }); x = r.state; if (r.finished) x = M.finish(x, id, { date: item.date });
  return { state: note(x, item, { s: 'done', mid: id }), line: r.finished ? `✓ ${name}` : `${name}: ${d.by !== undefined ? '+' + d.by : 'at ' + d.to}` };
}
/** Take one item. → { state, s: 'done'|'ask'|'no', line } ; the same item again changes nothing. */
export function take(s, item) {
  if (known(s, item.id)) return { state: s, s: 'done', line: '' };
  if (item.type === 'add') {
    const f = { id: `cx-${item.id}`, kind: item.data.kind || 'book', title: item.data.title, creator: item.data.by, status: 'planned', triage: 'want', src: item.src || 'citrus', ...(item.data.from ? { from: item.data.from } : {}) }, dup = item.data.kind ? M.findMedia(s, f) : Object.values(s.media || {}).find(m => names(m).includes(M.norm(f.title)));
    if (dup) { const names = item.data.from && !dup.from ? M.updateMedia(s, dup.id, { from: item.data.from }) : s; return { state: note(names, item, { s: 'done', mid: dup.id }), s: 'done', line: names !== s ? `${M.shown(dup)}: ${item.data.from} recommended it` : `Already here: ${M.shown(dup)}` }; }
    if (!item.data.kind) return { state: note(s, item, { s: 'ask', why: 'What kind of title is it?' }), s: 'ask', line: '' };
    return { state: note(M.addMedia(s, f), item, { s: 'done', mid: f.id }), s: 'done', line: `Added ${f.title}${item.data.from ? ` (${item.data.from})` : ''}` };
  }
  const list = meant(s, item.data); if (list.length === 1) { const r = apply(s, item, list[0].id); return { ...r, s: 'done' }; }
  return { state: note(s, item, { s: 'ask', why: list.length ? `${list.length} titles could be meant` : 'No title fits' }), s: 'ask', line: '' };
}
/** Questions still open, with the titles to choose from. */
export const asks = (s) => Object.values(s.taken || {}).filter(t => t.s === 'ask' && isObj(t.item)).map(t => ({ ...t, item: cleanItem({ ...t.item, to: 'sudachi' }) })).filter(t => t.item).map(t => ({ ...t, choices: t.item.type === 'add' ? [] : meant(s, t.item.data).slice(0, 12) }));
/** Answer a question: a title, a kind for a new one, or null to let it go. */
export function answer(s, key, { mid = '', kind = '' } = {}) {
  const t = s.taken?.[key], item = t && cleanItem({ ...t.item, to: 'sudachi' }); if (!item) return { state: s, line: '' }; const rest = { ...s.taken }; delete rest[key]; const clean = { ...s, taken: rest };
  if (mid) return apply(clean, item, mid);
  if (kind && item.type !== 'add') { const f = { id: item.id, kind, title: item.data.title, status: 'planned', src: 'citrus' }; return item.data.title ? apply(M.addMedia(clean, f), item, f.id) : { state: s, line: '' }; }
  if (kind) return take(clean, { ...item, type: 'add', data: { ...item.data, by: typeof item.data.by === 'string' ? item.data.by : '', kind } });
  return { state: note(clean, item, { s: 'no', why: 'Left out' }), line: 'Left out' };
}
/** For status.json › extra.outbox. */
export function report(s, url, now = new Date()) {
  const from = new Date(now); from.setDate(from.getDate() - KEEP_DAYS); const last = keyOf(from), taken = {};
  for (const [k, t] of Object.entries(s.taken || {})) if (k.startsWith('cx-') && (t.date || '') >= last) taken[k.slice(3)] = { s: t.s, ...(t.mid ? { url: `${url}?do=open&id=${encodeURIComponent(t.mid)}` } : {}), ...(t.why && t.s !== 'done' ? { why: t.why } : {}) };
  for (const [k, t] of Object.entries(s.deleted || {})) if (k.startsWith('taken:cx-') && t >= from.getTime() && !taken[k.slice(9)]) taken[k.slice(9)] = { s: 'no', why: 'Undone in MyLibrary' };
  return { contract: 1, accepts: ACCEPTS, taken };
}
/** Old notes go, so the list never grows for ever (Citrus itself lets go after 60 days). */
export function tidy(s, now = new Date()) { const d = new Date(now); d.setDate(d.getDate() - KEEP_DAYS * 2); const last = keyOf(d), old = Object.entries(s.taken || {}).filter(([, t]) => (t.date || '') < last).map(([k]) => k); if (!old.length) return s; const taken = { ...s.taken }; for (const k of old) delete taken[k]; return { ...s, taken }; }
/** The item in a link: #item=<base64url of its JSON>. */
export function fromLink(hash) { try { const t = /[#&]item=([\w-]{8,8000})/.exec(hash)?.[1]; if (!t) return null; const bin = atob(t.replace(/-/g, '+').replace(/_/g, '/')); return cleanItem(JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))))); } catch { return null; } }
/** What an item says, in a few words. */
export const say = (item) => { const d = item.data, t = d.title || 'what you are on'; return item.type === 'add' ? `Add ${t}${d.by ? ` by ${d.by}` : ''}` : item.type === 'finish' ? `Finished ${t}${d.stars ? `, ${d.stars} stars` : ''}` : `${t}: ${d.by !== undefined ? `+${d.by}` : `at`} ${d.unit || ''} ${d.to ?? ''}`.replace(/\s+/g, ' ').trim(); };
