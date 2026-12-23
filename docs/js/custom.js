// Your choices for how Sudachi looks and behaves — synced with your state (settings.custom), unlike the per-device interface.
// Pure: defaults, sanitising and small getters. Settings › Customise edits it.
export const TABS = [['today', 'Today'], ['library', 'Library'], ['backlog', 'Backlog'], ['german', 'Deutsch'], ['review', 'Review']];
export const ROWS = [['pick', 'The pick for today'], ['shelf', 'On the shelf'], ['german', 'In German (on free days)'], ['week', 'This week'], ['nudge', 'Needs you'], ['up', 'Up next'], ['comfort', 'Comfort picks'], ['discover', 'Discover'], ['goals', 'Goals']];
export const ACCENTS = [['sudachi', 'MyLibrary green', '#b8f03c'], ['pink', 'Hot pink', '#ff2e88'], ['cyan', 'Electric cyan', '#21d4fd'], ['orange', 'Citrus orange', '#ff7a1a'], ['violet', 'Violet', '#a77bff']];
export const KIND_IDS = ['anime', 'show', 'movie', 'manga', 'book', 'game', 'album'];
export const DEFAULTS = {
  start: 'today',
  tabs: { hidden: [], order: TABS.map(t => t[0]) },
  today: { rows: { order: ROWS.map(r => r[0]), hidden: [] } },
  kinds: { hidden: [] },
  look: { accent: 'sudachi', stickers: true, motion: true, covers: true },
};
const arr = (v, ok) => Array.isArray(v) ? [...new Set(v.filter(x => ok.includes(x)))] : [];
const ids = (l) => l.map(x => Array.isArray(x) ? x[0] : x);
/** Clean, complete settings — never trust what came from storage or another device. */
export function custom(s) {
  const c = s?.settings?.custom || {}, t = c.tabs || {}, l = c.look || {};
  const order = [...arr(t.order, ids(TABS)), ...ids(TABS).filter(x => !(t.order || []).includes(x))];
  const hidden = arr(t.hidden, ids(TABS)).filter(x => x !== 'today');
  const ro = arr(c.today?.rows?.order, ids(ROWS));
  return {
    start: ids(TABS).includes(c.start) && !hidden.includes(c.start) ? c.start : 'today',
    tabs: { hidden, order },
    today: { rows: { order: [...ro, ...ids(ROWS).filter(x => !ro.includes(x))], hidden: arr(c.today?.rows?.hidden, ids(ROWS)) } },
    kinds: { hidden: arr(c.kinds?.hidden, KIND_IDS).slice(0, KIND_IDS.length - 1) },
    look: { accent: ids(ACCENTS).includes(l.accent) ? l.accent : 'sudachi', stickers: l.stickers !== false, motion: l.motion !== false, covers: l.covers !== false },
  };
}
// How titles look on a wall and in the rows of Today. A key of its own (settings.cards): a copy from before 1.14 keeps it, but would drop it inside `custom`.
export const SIZES = [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']], UNDER = [['auto', 'What fits'], ['creator', 'Who made it'], ['year', 'Year'], ['genre', 'Genre'], ['time', 'Length'], ['none', 'Nothing']];
export function cards(s) { const c = s?.settings?.cards || {}, one = (l, v, d) => ids(l).includes(v) ? v : d; return { size: one(SIZES, c.size, 'm'), under: one(UNDER, c.under, 'auto'), even: c.even !== false, names: c.names !== false, tiers: c.tiers !== false, dots: c.dots !== false }; }
export const setCards = (s, patch) => ({ ...s, settings: { ...s.settings, cards: { ...cards(s), ...patch } } });
// Today's blocks: order, folded, taken off. Its own key (settings.home) for the same reason; the old place is kept in step for older copies.
export const EXTRAS = [['almost', 'Nearly finished'], ['recent', 'Just finished'], ['onday', 'On this day'], ['long', 'Waiting longest'], ['lucky', 'Lucky dip']];
const FOLD = ['up', 'comfort', 'discover', 'goals'];
/** [{ id, st: 'on' | 'fold' | 'off' }], every block there is, yours first in your order. New blocks, lists and views start off. */
export function home(s) {
  const h = s?.settings?.home, old = custom(s).today.rows, own = ids(ROWS), can = [...own, ...ids(EXTRAS), ...Object.keys(s?.lists || {}).map(x => `list:${x}`), ...Object.keys(s?.views || {}).map(x => `view:${x}`)];
  const order = h ? arr(h.order, can) : old.order, off = h ? arr(h.off, can) : old.hidden, fold = h ? arr(h.fold, can) : FOLD, all = [...order, ...can.filter(x => !order.includes(x))];
  return all.map(id => ({ id, st: off.includes(id) || (!order.includes(id) && !own.includes(id)) ? 'off' : fold.includes(id) ? 'fold' : 'on' }));
}
export function setHome(s, items) {
  const of = (st) => items.filter(b => b.st === st).map(b => b.id), own = ids(ROWS), n = setCustom(s, 'today', { rows: { order: items.map(b => b.id).filter(x => own.includes(x)), hidden: of('off').filter(x => own.includes(x)) } });
  return { ...n, settings: { ...n.settings, home: { order: items.map(b => b.id), fold: of('fold'), off: of('off') } } };
}
export function resetHome(s) { const n = setCustom(s, 'today', { rows: {} }), { home: _, ...rest } = n.settings; return { ...n, settings: { ...rest, home: null } }; }
/** Change one part: returns the new state (patch is merged one level deep). */
export function setCustom(s, part, patch) { const cur = custom(s); return { ...s, settings: { ...s.settings, custom: { ...cur, [part]: typeof patch === 'object' && !Array.isArray(patch) ? { ...cur[part], ...patch } : patch } } }; }
export const toggleIn = (list, id) => list.includes(id) ? list.filter(x => x !== id) : [...list, id];
export function move(list, id, dir) { const i = list.indexOf(id), j = i + dir; if (i < 0 || j < 0 || j >= list.length) return list; const l = [...list]; [l[i], l[j]] = [l[j], l[i]]; return l; }
export const visibleTabs = (s) => { const c = custom(s); return c.tabs.order.filter(t => !c.tabs.hidden.includes(t)); };
export const visibleKinds = (s) => { const h = custom(s).kinds.hidden; return KIND_IDS.filter(k => !h.includes(k)); };
