// The Library: the collector's catalogue of everything. Search, kind and status on top; sorting, groups, filters and the look of the
// cards behind one button; your own lists and saved views as chips; many titles at once. A poster wall or a dense list.
import { h, toast } from './util.js';
import * as M from './media.js';
import * as L from './lists.js';
import { TIERS } from './tiers.js';
import * as CZ from './custom.js';
import { ctx, S, up, plural, pick, keptView, undoToast, confirmBtn, sortable } from './bits.js';
import { posterCard, listRow, kindChips, empty, sticker, underOf, coverEl } from './ui.js';
import { listSheet, manySheet } from './quick.js';

const VIEW_KEY = 'sudachi.libview';
const SORTS = [['recent', 'Recent'], ['score', 'Tier'], ['title', 'A–Z'], ['year', 'Year'], ['added', 'Added'], ['time', 'Time spent'], ['short', 'Shortest first'], ['done', 'Nearly finished'], ['pub', 'Public rating'], ['plays', 'Most played'], ['random', 'Shuffled']];
const FLAGS = [['', 'Any'], ['comfort', '⟦heart⟧ Comfort'], ['rewatch', '⟦again⟧ Again-able'], ['recommend', '⟦yes⟧ Would recommend'], ['german', '⟦de⟧ In German']];
const has = (list) => (v) => list.some(([x]) => x === v), CLEAR = { genre: '', min: 0, year: '', flag: '' }, ALL = { ...CLEAR, kind: '', status: '', q: '', sort: 'recent', rev: false, group: '', list: '' };
// your filters and sorting stay as you left them, also after a refresh; the search words only until the app is closed
const kept = keptView('sudachi.libfilters', { kind: (v) => !v || M.KINDS.some(k => k.id === v), status: (v) => !v || !!M.STATUS[v], sort: (v) => v === 'mine' || has(SORTS)(v), rev: (v) => typeof v === 'boolean', group: has(L.GROUPS), list: (v) => typeof v === 'string', view: (v) => typeof v === 'string', genre: (v) => typeof v === 'string', min: (v) => v === 0 || TIERS.some(t => t.min === v), year: (v) => /^(\d{4})?$/.test(v), flag: has(FLAGS), panel: (v) => typeof v === 'boolean' });
const Q_KEY = 'sudachi.libq';
const rt = { ...ALL, view: '', panel: false, limit: 60, look: (() => { try { return localStorage.getItem(VIEW_KEY) || 'grid'; } catch { return 'grid'; } })(), sel: null, ...kept.start };
try { rt.q = sessionStorage.getItem(Q_KEY) || ''; } catch {}
const keep = () => { kept.save(rt); try { sessionStorage.setItem(Q_KEY, rt.q); } catch {} };
/** A link into the Library (“12 films”, “on the shelf”, a list, a saved view) shows just that, whatever was filtered before. */
export function libraryPart(p) {
  const [what, id] = String(p).split(/:(.*)/s);
  if (what === 'list' && S().lists?.[id]) openList(id); else if (what === 'view' && S().views?.[id]) openView(id);
  else if (M.KINDS.some(k => k.id === p)) Object.assign(rt, ALL, { view: '', kind: p }); else if (M.STATUS[p]) Object.assign(rt, ALL, { view: '', status: p }); else if (p === 'shelf') Object.assign(rt, ALL, { view: '', status: 'doing' }); else return;
  rt.limit = 60; rt.sel = null; keep();
}
const openList = (id) => Object.assign(rt, ALL, { view: '', list: id, sort: 'mine' });
const openView = (id) => Object.assign(rt, ALL, S().views[id].f, { view: id });
const same = (f) => L.VIEW_FIELDS.every(k => (rt[k] || '') === (f?.[k] || '') || (k === 'sort' && (rt.sort || 'recent') === (f?.sort || 'recent')));
const STATUSES = [['', 'All'], ['doing', 'On the shelf'], ['done', 'Finished'], ['planned', 'Backlog'], ['paused', 'On hold'], ['dropped', 'Dropped']];

/** Name the filters you have on, to open them with one tap. */
function viewSheet(id = '') {
  const v = S().views?.[id], t = h('input', { type: 'text', maxlength: 40, value: v?.title || '', placeholder: 'Short films, unrated, horror for October…', 'aria-label': 'Name of the view', enterkeyhint: 'done', autocomplete: 'off', 'data-nodirty': '1' });
  const save = () => { if (!t.value.trim()) { t.focus(); return toast('A name first'); } const b = S(), r = L.saveView(b, { id, title: t.value, art: v?.art, f: rt }); up(() => r.state); rt.view = r.id; keep(); close(); ctx.render(); undoToast(`Saved: ${t.value.trim()}`, b); };
  t.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
  const { close } = ctx.sheet([h('h2', {}, v ? 'Your view' : 'Save this view'), h('p', { class: 'small muted' }, 'What you have on now: kind, status, filters, sorting and groups. It stays up to date by itself.'), t,
    h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn primary grow', onClick: save }, v ? 'Save it with what is on now' : 'Save'), v ? confirmBtn('Remove view', () => { const b = S(); up(s => L.removeView(s, id)); rt.view = ''; keep(); close(); ctx.render(); undoToast(`Removed the view ${v.title}`, b); }) : null)]);
  t.focus({ preventScroll: true });
}
/** Put a list in order: drag, or the arrows; tap a number to send a title to a place. */
function orderSheet(id) {
  const box = h('div', { class: 'ord' }); let base = S();
  const tools = sortable(box, (ids) => { base = S(); up(s => ({ ...s, lists: { ...s.lists, [id]: { ...s.lists[id], items: ids, at: Date.now() } } })); undoToast('New order', base); paint(); });
  const paint = () => { const l = S().lists?.[id]; if (!l) return close(); const items = L.listItems(S(), id);
    box.replaceChildren(...items.map((m, i) => { const [g, ud] = tools(M.shown(m)); return h('div', { class: 'ord-r', 'data-id': m.id }, g, h('button', { type: 'button', class: 'ord-n', 'aria-label': `${M.shown(m)} is number ${i + 1}. Move it to a place`, onClick: () => toPlace(m, items.length) }, String(i + 1)), coverEl(m, 'xs'), h('span', { class: 'grow small' }, M.shown(m)), ud, h('button', { type: 'button', class: 'ord-x', 'aria-label': `Take ${M.shown(m)} out of the list`, onClick: () => { const b = S(); up(s => L.takeFromList(s, id, m.id)); undoToast('Out of the list', b); paint(); } }, '✕')); })); };
  const toPlace = (m, n) => { const inp = h('input', { type: 'number', min: '1', max: String(n), inputmode: 'numeric', enterkeyhint: 'done', class: 'where-in', 'data-nodirty': '1', 'aria-label': 'Place' });
    const go = () => { if (!inp.value) return inp.focus(); const b = S(); up(s => L.placeInList(s, id, m.id, +inp.value - 1)); c.close(); undoToast('New order', b); paint(); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } }); const c = ctx.sheet([h('h2', {}, M.shown(m)), h('div', { class: 'row' }, inp, h('span', { class: 'muted' }, `of ${n}`)), h('div', { class: 'row sh-foot' }, h('button', { class: 'btn primary grow', onClick: go }, 'Move it there'))]); inp.focus({ preventScroll: true }); };
  const { close } = ctx.sheet([h('h2', {}, `Order: ${S().lists[id].title}`), box]); paint();
  document.addEventListener('mylibrary-undone', function again() { if (box.isConnected) paint(); else document.removeEventListener('mylibrary-undone', again); });
}
/** Sorting, groups, filters and the look of the cards. */
function panel(s, pool, set, sel) {
  const years = [...new Set([...pool.filter(m => m.status === 'done').map(M.yearOf), rt.year].filter(Boolean))].sort().reverse(), genres = M.genresOf(pool); if (rt.genre && !genres.some(([g]) => g === rt.genre)) genres.unshift([rt.genre, 0]);
  const c = CZ.cards(s), look = (p) => up(x => CZ.setCards(x, p)), sw = (k, label) => h('button', { type: 'button', class: `flag ${c[k] ? 'on' : ''}`, 'aria-pressed': String(c[k]), onClick: () => look({ [k]: !c[k] }) }, label);
  return h('div', { class: 'card lib-panel' },
    h('div', { class: 'lp-grid' },
      h('label', {}, 'Sort by', h('span', { class: 'row' }, sel('Sort', rt.sort, [...(rt.list ? [['mine', 'My order']] : []), ...SORTS], 'sort'), h('button', { type: 'button', class: 'btn sm', 'aria-label': 'Turn the order around', 'aria-pressed': String(rt.rev), title: 'Turn the order around', onClick: () => { if (rt.sort === 'random') M.remix(); set({ rev: rt.sort === 'random' ? false : !rt.rev }); } }, rt.sort === 'random' ? '⟦dice⟧' : rt.rev ? '↑' : '↓'))),
      h('label', {}, 'In groups by', sel('Groups', rt.group, L.GROUPS, 'group')),
      h('label', {}, 'Genre', sel('Genre', rt.genre, [['', 'Any genre'], ...genres.map(([g, n]) => [g, n ? `${g} (${n})` : g])], 'genre')),
      h('label', {}, 'Tier', sel('Tier at least', rt.min, [[0, 'Any tier'], ...TIERS.slice(0, 6).map(t => [t.min, `${t.id} or better`])], 'min')),
      h('label', {}, 'Finished in', sel('Finished in', rt.year, [['', 'Any year'], ...years.map(y => [y, y])], 'year')),
      h('label', {}, 'Marked', sel('Flag', rt.flag, FLAGS, 'flag'))),
    h('div', { class: 'lp-look' }, h('b', { class: 'small' }, 'Look of the cards'), pick(CZ.SIZES, c.size, (v) => look({ size: v }), 'mini'),
      h('label', { class: 'small' }, 'Under the title ', h('select', { class: 'filter', 'aria-label': 'Under the title', onChange: (e) => look({ under: e.target.value }) }, ...CZ.UNDER.map(([v, l]) => h('option', { value: v, selected: c.under === v }, l)))),
      h('div', { class: 'row wrap' }, sw('even', 'Same shape'), sw('names', 'Titles'), sw('tiers', 'Tiers'), sw('dots', '⋯ button'))));
}
/** The bar for the titles you selected. */
function selBar(shown) {
  const n = rt.sel.size, all = shown.length && shown.every(m => rt.sel.has(m.id)), out = () => { rt.sel = null; ctx.render(); };
  return h('div', { class: 'sel-bar', role: 'toolbar', 'aria-label': 'Selected titles' }, h('button', { class: 'btn sm ghost', 'aria-label': 'Stop selecting', onClick: out }, '✕'), h('b', { class: 'grow' }, n ? `${n} selected` : 'Tap titles'),
    h('button', { class: 'btn sm', onClick: () => { rt.sel = new Set(all ? [] : shown.map(m => m.id)); ctx.render(); } }, all ? 'None' : `All ${shown.length}`), h('button', { class: 'btn sm primary', disabled: !n, onClick: () => manySheet([...rt.sel], out) }, 'Do…'));
}
export function renderLibrary() {
  const s = S(), vis = CZ.visibleKinds(s); if (rt.kind && !vis.includes(rt.kind)) rt.kind = ''; if (rt.list && !s.lists?.[rt.list]) Object.assign(rt, { list: '', sort: rt.sort === 'mine' ? 'recent' : rt.sort }); if (rt.view && !s.views?.[rt.view]) rt.view = '';
  const all = Object.values(s.media || {}).filter(m => vis.includes(m.kind));
  if (!all.length) return [h('h1', {}, 'Library'), empty('Nothing here yet. Import your lists or add a title.', h('div', { class: 'row wrap', style: { justifyContent: 'center', marginTop: '10px' } }, h('button', { class: 'btn primary', onClick: () => ctx.importSheet() }, '⟦load⟧ Import'), h('button', { class: 'btn', onClick: () => ctx.add() }, '＋ Add')))];
  const list0 = rt.list ? L.listItems(s, rt.list).filter(m => vis.includes(m.kind)) : all, byKind = Object.fromEntries(M.KINDS.map(k => [k.id, list0.filter(m => m.kind === k.id).length]));
  const pool = list0.filter(m => !rt.kind || m.kind === rt.kind), counts = Object.fromEntries(STATUSES.map(([st]) => [st, st ? pool.filter(m => m.status === st).length : pool.length]));
  const list = L.pickOut(s, rt, vis), cur = s.lists?.[rt.list], done = all.filter(m => m.status === 'done'), hours = Math.round(all.reduce((a, m) => a + M.minutesOf(m), 0) / 60);
  const set = (patch) => { Object.assign(rt, patch, patch.limit ? {} : { limit: 60 }); keep(); ctx.render(); };
  const sel = (label, value, opts, key) => h('select', { 'aria-label': label, class: 'filter', onChange: (e) => set({ [key]: key === 'min' ? +e.target.value : e.target.value }) }, ...opts.map(([v, l]) => h('option', { value: v, selected: String(value) === String(v) }, l)));
  const on = [rt.genre, rt.min, rt.year, rt.flag, rt.group, rt.rev, rt.sort !== (rt.list ? 'mine' : 'recent')].filter(Boolean).length, lists = L.listsOf(s), views = L.viewsOf(s), changed = !!(on || rt.kind || rt.status) && !rt.list && !views.some(v => same(v.f));
  const c = CZ.cards(s), wall = rt.look === 'grid', numOf = cur?.ranked && rt.sort === 'mine' && !rt.rev ? new Map(L.listItems(s, rt.list).map((m, i) => [m.id, i + 1])) : null;
  const tapped = (m) => (e) => { const host = e.currentTarget.closest('.pc, .lrow'), yes = !rt.sel.has(m.id); yes ? rt.sel.add(m.id) : rt.sel.delete(m.id); host.classList.toggle('sel', yes); document.querySelector('.sel-bar')?.replaceWith(selBar(list)); };
  const one = (m) => { const o = { num: numOf?.get(m.id) || 0, ...(rt.sel ? { onClick: tapped(m) } : {}) }, el = wall ? posterCard(m, { ...o, sub: underOf(m) }) : listRow(m, o); if (rt.sel?.has(m.id)) el.classList.add('sel'); return el; };
  let left = rt.limit; const groups = L.groupUp(list, rt.group).map(g => { const items = g.items.slice(0, Math.max(0, left)); left -= items.length; return { ...g, items, n: g.items.length }; }).filter(g => g.items.length);
  const box = (items) => wall ? h('div', { class: `wall w-${c.size}` }, ...items.map(one)) : h('div', { class: 'card list lib-list' }, ...items.map(one));
  return [
    h('div', { class: 'lib-head' }, h('h1', {}, 'Library'), sticker(`${all.length.toLocaleString('en')} titles`, 'cyan'), h('span', { class: 'tiny dim lh-sum' }, `${done.length.toLocaleString('en')} finished · ≈ ${hours.toLocaleString('en')}h`),
      h('span', { class: 'right row lh-acts' }, h('button', { class: 'btn sm ghost', 'aria-label': 'Surprise me with one of these', title: 'Surprise me with one of these', disabled: !list.length, onClick: () => ctx.openItem(list[Math.floor(Math.random() * list.length)].id) }, '⟦dice⟧'), h('button', { class: `btn sm ghost ${rt.sel ? 'on' : ''}`, 'aria-pressed': String(!!rt.sel), title: 'Select several', onClick: () => { rt.sel = rt.sel ? null : new Set(); ctx.render(); } }, '⟦pick⟧ Select'), h('button', { class: 'btn sm lh-add', onClick: () => ctx.add() }, '＋ Add'))),
    h('div', { class: 'row lib-tools' }, h('input', { type: 'search', class: 'lib-search grow', placeholder: 'Title, name, genre, year', value: rt.q, 'aria-label': 'Search the library', onInput: (e) => { rt.q = e.target.value; rt.limit = 60; keep(); ctx.refocus = '.lib-search'; ctx.render(); } }),
      h('button', { class: `btn sm lib-more ${rt.panel ? 'on' : ''}`, 'aria-expanded': String(rt.panel), 'aria-label': `Sort, filter, groups and look${on ? `, ${on} on` : ''}`, title: 'Sort, filter, groups and look', onClick: () => set({ panel: !rt.panel }) }, '⟦tune⟧', on ? h('span', { class: 'lib-n' }, String(on)) : null),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'View' }, ...[['grid', '⟦grid⟧'], ['list', '⟦rows⟧']].map(([v, l]) => h('button', { class: rt.look === v ? 'active' : '', 'aria-label': v === 'grid' ? 'Poster wall' : 'List', 'aria-pressed': String(rt.look === v), onClick: () => { rt.look = v; try { localStorage.setItem(VIEW_KEY, v); } catch {} ctx.render(); } }, l)))),
    rt.panel ? panel(s, pool, set, sel) : null,
    kindChips(rt.kind, (k) => set({ kind: k }), { counts: byKind }),
    h('div', { class: 'seg wrap one-line lib-st', role: 'group', 'aria-label': 'Status' }, ...STATUSES.map(([st, l]) => h('button', { class: rt.status === st ? 'active' : '', 'aria-pressed': String(rt.status === st), onClick: () => set({ status: st }) }, `${l} ${counts[st]}`))),
    h('div', { class: 'kchips lib-cols', role: 'group', 'aria-label': 'Your lists and views' },
      changed || on ? h('button', { class: 'kc add', onClick: () => set({ ...ALL, view: '', list: rt.list, sort: rt.list ? 'mine' : 'recent' }) }, '✕ Clear') : null, changed ? h('button', { class: 'kc add', onClick: () => viewSheet() }, '⟦mark⟧ Save this view') : null,
      ...views.map(v => { const at = same(v.f); return h('button', { class: `kc vw ${at ? 'on' : ''}`, 'aria-pressed': String(at), title: 'A saved view', onClick: () => at ? viewSheet(v.id) : (openView(v.id), set({})) }, `⟦${v.art}⟧ ${v.title}${at ? ' ⟦pen⟧' : ''}`); }),
      ...lists.map(l => h('button', { class: `kc ${rt.list === l.id ? 'on' : ''}`, 'aria-pressed': String(rt.list === l.id), title: 'A list', onClick: () => rt.list === l.id ? set({ ...ALL, view: '' }) : (openList(l.id), set({})) }, `⟦${l.art}⟧ ${l.title} ${L.listItems(s, l.id).length}`)),
      h('button', { class: 'kc add', onClick: () => listSheet('', { done: (id) => { if (id) { openList(id); set({}); } } }) }, lists.length ? '＋' : '＋ New list')),
    cur ? h('div', { class: 'list-bar' }, h('b', { class: 'grow' }, `⟦${cur.art}⟧ ${cur.title}`), h('button', { class: 'btn sm', disabled: cur.items.length < 2, onClick: () => orderSheet(cur.id) }, '⇅ Order'), h('button', { class: 'btn sm', onClick: () => listSheet(cur.id, { done: () => ctx.render() }) }, '⟦pen⟧ Edit')) : null,
    ...(list.length ? groups.map(g => g.title ? h('section', { class: 'lib-g' }, h('h2', { class: 'lib-gh' }, g.title, h('span', { class: 'tiny dim' }, String(g.n))), box(g.items)) : box(g.items)) : [empty(rt.q ? `Nothing matches “${rt.q}”.` : cur && !cur.items.length ? 'Nothing in this list yet. Hold a title, or press ⋯ on it, and pick the list.' : 'Nothing with these filters.', rt.q ? h('button', { class: 'btn', style: { marginTop: '10px' }, onClick: () => ctx.add(rt.q) }, `＋ Look for “${rt.q}”`) : null)]),
    list.length > rt.limit ? h('button', { class: 'btn more-btn', onClick: () => set({ limit: rt.limit + 120 }) }, `Show more (${plural(list.length - rt.limit, 'more title')})`) : null,
    rt.sel ? selBar(list) : null,
  ];
}
/** Start selecting with this title. */
export function selectFrom(id) { rt.sel = new Set([...(rt.sel || []), id]); ctx.render(); }
/** Selecting ends when you leave the tab. */
export const stopSelecting = () => { rt.sel = null; };
