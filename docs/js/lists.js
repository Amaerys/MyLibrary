// Your own lists (in your order, numbered if you like) and saved views (a set of filters with a name), and grouping a set of titles.
// Both are kept as records of their own (`lists`, `views`), so they merge between devices like titles do. Pure (no DOM).
import { uid } from './util.js';
import * as M from './media.js';
import { heardMap } from './listens.js';
import { TIERS, tierOf } from './tiers.js';

const rec = (o) => Object.values(o || {}).filter(x => x && x.id && x.title), byAge = (a, b) => (a.createdAt || 0) - (b.createdAt || 0);
const put = (s, coll, r) => ({ ...s, [coll]: { ...(s[coll] || {}), [r.id]: { ...r, at: Date.now() } } });
const drop = (s, coll, id) => { const c = { ...(s[coll] || {}) }; delete c[id]; return { ...s, [coll]: c, deleted: { ...(s.deleted || {}), [`${coll}:${id}`]: Date.now() } }; };
const name = (t) => String(t || '').trim().slice(0, 40), icon = (e, d) => /^[a-z]{1,12}$/.test(e || '') ? e : d;

// ── lists
export const listsOf = (s) => rec(s.lists).sort(byAge);
export function saveList(s, { id = '', title, art = '', ranked = false, items = null } = {}) {
  const old = s.lists?.[id], t = name(title); if (!t) return { state: s, id: '' }; const nid = old ? id : uid();
  return { state: put(s, 'lists', { createdAt: Date.now(), items: [], ...old, id: nid, title: t, art: icon(art, 'pin'), ranked: !!ranked, ...(items ? { items } : {}) }), id: nid };
}
export const removeList = (s, id) => drop(s, 'lists', id);
/** The titles of a list, in its order; one that was deleted from the library just isn't there. */
export const listItems = (s, id) => (s.lists?.[id]?.items || []).map(x => s.media?.[x]).filter(Boolean);
export const inList = (s, id, mid) => (s.lists?.[id]?.items || []).includes(mid);
const setItems = (s, id, items) => s.lists?.[id] ? put(s, 'lists', { ...s.lists[id], items }) : s;
export const addToList = (s, id, mids) => { const l = s.lists?.[id]; if (!l) return s; const add = [].concat(mids).filter(x => !l.items.includes(x)); return add.length ? setItems(s, id, [...l.items, ...add].slice(0, 2000)) : s; };
export const takeFromList = (s, id, mids) => { const l = s.lists?.[id], out = new Set([].concat(mids)); return l ? setItems(s, id, l.items.filter(x => !out.has(x))) : s; };
/** Move one title to a place (0 = first) among those that still exist. */
export function placeInList(s, id, mid, to) { const have = listItems(s, id).map(m => m.id), i = have.indexOf(mid); if (i < 0) return s; have.splice(i, 1); have.splice(Math.max(0, Math.min(have.length, to)), 0, mid); return setItems(s, id, have); }

// ── saved views
export const VIEW_FIELDS = ['kind', 'status', 'q', 'sort', 'rev', 'group', 'genre', 'min', 'year', 'flag', 'list'];
export const viewsOf = (s) => rec(s.views).sort(byAge);
export function saveView(s, { id = '', title, art = '', f = {} } = {}) {
  const old = s.views?.[id], t = name(title); if (!t) return { state: s, id: '' }; const nid = old ? id : uid();
  return { state: put(s, 'views', { createdAt: Date.now(), ...old, id: nid, title: t, art: icon(art, 'mark'), f: Object.fromEntries(VIEW_FIELDS.filter(k => f[k]).map(k => [k, f[k]])) }), id: nid };
}
export const removeView = (s, id) => drop(s, 'views', id);
/** Every title a view shows now. kinds: the ones not hidden in Customise. */
export function viewItems(s, id, kinds = null) {
  const f = s.views?.[id]?.f; if (!f) return [];
  return pickOut(s, f, kinds);
}
/** Titles for a set of filters; with a list, only that list's, in its own order when sort is 'mine'. */
export function pickOut(s, f, kinds = null) {
  const pool = (f.list ? listItems(s, f.list) : Object.values(s.media || {})).filter(m => (!kinds || kinds.includes(m.kind)) && (!f.kind || m.kind === f.kind));
  const out = M.filterShelf(pool, f.sort === 'plays' ? { ...f, heard: heardMap(s) } : f); return f.rev ? out.reverse() : out;
}

// ── groups
export const GROUPS = [['', 'No groups'], ['kind', 'Kind'], ['status', 'Status'], ['tier', 'Tier'], ['finished', 'Year finished'], ['month', 'Month finished'], ['decade', 'Decade'], ['genre', 'Genre'], ['creator', 'Author, director…']];
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Titles in groups, each in the order they came: [{ key, title, items }]. A title counts under its first genre and first name only. */
export function groupUp(items, by) {
  const st = Object.keys(M.STATUS), of = {
    kind: (m) => [M.KINDS.findIndex(k => k.id === m.kind), `${M.kindOf(m.kind).art} ${M.kindOf(m.kind).name}`],
    status: (m) => [['doing', 'planned', 'done', 'paused', 'dropped'].indexOf(m.status), M.STATUS[m.status] || st[0]],
    tier: (m) => { const t = tierOf(m.score); return t ? [TIERS.indexOf(t), t.id] : [99, 'No tier']; },
    finished: (m) => m.finishedAt ? [-+m.finishedAt.slice(0, 4), m.finishedAt.slice(0, 4)] : m.status === 'done' ? [1, 'No date'] : [2, 'Not finished'],
    month: (m) => m.finishedAt ? [-+m.finishedAt.slice(0, 7).replace('-', ''), `${MON[+m.finishedAt.slice(5, 7) - 1]} ${m.finishedAt.slice(0, 4)}`] : m.status === 'done' ? [1, 'No date'] : [2, 'Not finished'],
    decade: (m) => m.year ? [-Math.floor(m.year / 10), `${Math.floor(m.year / 10) * 10}s`] : [1, 'No year'],
    genre: (m) => [m.genres?.[0] ? 0 : 1, m.genres?.[0] || 'No genre'],
    creator: (m) => { const c = M.splitNames(m.creator)[0]; return [c ? 0 : 1, c || 'Nobody named']; },
  }[by];
  if (!of) return [{ key: '', title: '', items }];
  const g = new Map(); for (const m of items) { const [w, title] = of(m), x = g.get(title) || g.set(title, { key: title, title, w, items: [] }).get(title); x.items.push(m); }
  const many = by === 'genre' || by === 'creator';
  return [...g.values()].sort((a, b) => a.w - b.w || (many ? b.items.length - a.items.length : 0) || a.title.localeCompare(b.title)).map(({ w, ...x }) => x);
}
