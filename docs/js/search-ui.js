// One box for everything: what you type is found in your library at once, and a moment later in every catalogue, whatever its kind.
// Each find has its own buttons (backlog, shelf, finished), and the box stays open, so several can go in one after the other.
import { h, toast } from './util.js';
import * as M from './media.js';
import * as C from './catalog.js';
import * as CZ from './custom.js';
import { tierText } from './tiers.js';
import { ctx, S, up, undoToast, keptView } from './bits.js';
import { coverEl, moreBtn } from './ui.js';
import { addSheet, finishSheet } from './item-ui.js';

const kept = keptView('sudachi.search', { kind: (v) => !v || M.KINDS.some(k => k.id === v) }), rt = { kind: '', ...kept.start };
const cache = new Map();   // kind|words → what the catalogue said, while the app is open
const ONCE = 5;            // finds shown of each kind when all kinds are asked

/** Found titles in the order you would expect: the same words first, then titles that begin with them. */
export function rankFinds(q, lists) {
  const nq = M.norm(q), w = (t) => { const n = M.norm(t); return !n ? 9 : n === nq ? 0 : n.startsWith(nq) ? 1 : n.includes(nq) ? 2 : nq.split(' ').every(x => n.includes(x)) ? 3 : 5; };
  return lists.flatMap((l, k) => l.map((it, i) => ({ it, w: Math.min(w(it.title), w(it.orig), it.en ? w(it.en) : 9), i, k }))).filter(x => x.w < 9).sort((a, b) => a.w - b.w || a.i - b.i || a.k - b.k).map(x => x.it);
}
/** A found title as a record: "Original (English)" when it has both, the way the add sheet does it. */
const asRecord = (it, status) => ({ ...it, ...(it.orig && it.title !== it.orig ? { title: it.orig, orig: it.orig, en: it.title } : {}), status, triage: status === 'planned' ? 'want' : '', src: it.src && it.src !== 'wikidata' ? it.src : 'manual', extId: it.src && it.src !== 'wikidata' ? it.extId : '' });

/** add: opened to add something, so the catalogues come first. */
export function openSearch({ q = '', add = false, status = '' } = {}) {
  if (document.querySelector('body > .search')) return;
  let sel = -1, turn = 0, timer = 0; const mineEl = h('div', { class: 'sr-mine' }), webEl = h('div', { class: 'sr-web' }), kindsEl = h('div', { class: 'kchips sr-kinds', role: 'group', 'aria-label': 'Kind' });
  const close = () => { clearTimeout(timer); box.remove(); }, open = (id) => { close(); ctx.openItem(id); };
  const row = (m) => h('div', { class: 'item', 'data-id': m.id }, h('button', { type: 'button', class: 'sr-hit', onClick: () => open(m.id) }, coverEl(m, 'xs'), h('span', { class: 'grow' }, h('span', { class: 'name' }, M.shown(m)), h('span', { class: 'meta' }, [`${M.kindOf(m.kind).art} ${M.statusWord(m.kind, m.status)}`, tierText(m.score), m.year || '', m.creator].filter(Boolean).join(' · ')))), moreBtn(m, 'lr-more'));
  const put = (it, st, el) => {
    const f = asRecord(it, st === 'done' ? 'planned' : st), dup = M.findMedia(S(), f), b = S(); let id = dup?.id;
    if (!dup) { const had = new Set(Object.keys(b.media || {})); up(s => M.addMedia(s, f)); id = Object.keys(S().media).find(x => !had.has(x)); }
    if (st === 'done') { close(); return finishSheet(id); }
    if (dup) return toast(`Already in your library: ${M.shown(dup)}`);
    ctx.cheer(el); undoToast(`${st === 'doing' ? 'On the shelf' : 'To the backlog'}: ${it.title}`, b); el.replaceWith(row(S().media[id]));
  };
  const find = (it, i) => {
    const mine = M.findMedia(S(), asRecord(it, 'planned')); if (mine) return row(mine);
    const el = h('div', { class: 'item web' }, coverEl({ id: `f${i}`, kind: it.kind, title: it.title, cover: it.cover || '' }, 'xs'), h('span', { class: 'grow' }, h('span', { class: 'name' }, it.title), h('span', { class: 'meta' }, [`${M.kindOf(it.kind).art} ${M.kindOf(it.kind).one}`, it.year || '', it.creator, String(it.note || '').replace(new RegExp(`^${it.year || 'x'}\\s+`), '')].filter(Boolean).join(' · '))),
      h('span', { class: 'sr-put' }, ...[['planned', '＋', 'To the backlog'], ['doing', '⟦play⟧', 'On the shelf'], ['done', '✓', 'Finished']].map(([st, l, say]) => h('button', { type: 'button', class: `btn sm ${st === (status || 'planned') ? 'primary' : ''}`, title: say, 'aria-label': `${say}: ${it.title}`, onClick: () => put(it, st, el) }, l))));
    return el;
  };
  const hand = (t) => { close(); addSheet({ title: t, ...(rt.kind ? { kind: rt.kind } : {}), ...(status ? { status } : {}) }); };
  const byHand = (t) => h('button', { type: 'button', class: 'item sr-hand', onClick: () => hand(t) }, h('span', { class: 'grow' }, h('span', { class: 'name' }, t ? `＋ Add “${t}” by hand` : '＋ Add by hand'), h('span', { class: 'meta' }, 'kind, author, pages, everything yourself')));
  const items = () => [...box.querySelectorAll('.item')], mark = () => { items().forEach((x, i) => x.classList.toggle('hl', i === sel)); items()[sel]?.scrollIntoView({ block: 'nearest' }); };
  const mine = () => { const t = inp.value.trim(), s = S(), hits = (t ? rankFinds(t, [M.filterShelf(Object.values(s.media || {}), { q: t, sort: 'recent' })]) : add ? [] : M.nowPlaying(s)).filter(m => !rt.kind || m.kind === rt.kind).slice(0, add ? 4 : t ? 8 : 12); mineEl.replaceChildren(hits.length ? h('div', { class: 'sr-h' }, t ? 'In your library' : 'On the shelf') : null, ...hits.map(row)); sel = -1; };
  const web = async (t) => {
    const my = ++turn, kinds = CZ.visibleKinds(S()).filter(k => !rt.kind || k === rt.kind), got = kinds.map(() => null); let asked = 0;
    const show = () => { if (my !== turn || !box.isConnected) return; const lists = got.map(l => (l || []).slice(0, rt.kind ? 12 : ONCE)), finds = rankFinds(t, lists).slice(0, 24), busy = got.some(l => l === null);
      webEl.replaceChildren(h('div', { class: 'sr-h row' }, h('span', { class: 'grow' }, 'Add new', busy ? h('span', { class: 'tiny dim' }, ' looking…') : null), finds.length ? h('button', { type: 'button', class: 'btn sm ghost', onClick: () => hand(t) }, '⟦pen⟧ By hand') : null), ...finds.map(find), !busy && !finds.length ? h('div', { class: 'small muted sr-none' }, asked ? 'Nothing found online.' : 'The catalogues did not answer.') : null, finds.length ? null : byHand(t)); };
    show();
    await Promise.all(kinds.map(async (k, i) => { const key = `${k}|${M.norm(t)}`; try { if (!cache.has(key)) cache.set(key, (await C.searchAny(t, k)).map(x => ({ ...x, kind: k }))); got[i] = cache.get(key); asked++; } catch { got[i] = []; } show(); }));
  };
  const look = () => { clearTimeout(timer); mine(); const t = inp.value.trim(); turn++; if (t.length < 2) return webEl.replaceChildren(add || t ? byHand(t) : null); if (!navigator.onLine) return webEl.replaceChildren(h('div', { class: 'small muted sr-none' }, 'Offline: only your library.'), byHand(t)); if (t.length < 3) return webEl.replaceChildren(byHand(t)); if (!webEl.querySelector('.web')) webEl.replaceChildren(byHand(t)); timer = setTimeout(() => web(t), 500); };
  const paintKinds = () => kindsEl.replaceChildren(...[['', 'All'], ...M.KINDS.filter(k => CZ.visibleKinds(S()).includes(k.id)).map(k => [k.id, `${k.art} ${k.name}`, k.color])].map(([k, l, c]) => h('button', { type: 'button', class: `kc ${rt.kind === k ? 'on' : ''}`, style: c ? { '--c': c } : null, 'aria-pressed': String(rt.kind === k), onClick: () => { rt.kind = k; kept.save(rt); paintKinds(); look(); inp.focus({ preventScroll: true }); } }, l)));
  const inp = h('input', { type: 'search', placeholder: add ? 'Title, whatever it is' : 'Find or add anything', 'aria-label': add ? 'Title' : 'Search', enterkeyhint: 'search', autocomplete: 'off', value: q, onInput: look, onKeydown: (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { sel = Math.max(0, Math.min(items().length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1))); mark(); e.preventDefault(); }
    else if (e.key === 'Enter') { e.preventDefault(); const it = items()[Math.max(0, sel)]; it?.matches('button') ? it.click() : it?.querySelector('.sr-hit, .sr-put .primary')?.click(); }
  } });
  const box = h('div', { class: 'search', onClick: (e) => { if (e.target === box) close(); } }, h('div', { class: 'box', role: 'dialog', 'aria-label': add ? 'Add a title' : 'Search' }, h('div', { class: 'sr-top' }, inp, h('button', { type: 'button', class: 'sr-x', 'aria-label': 'Close', onClick: close }, '✕')), kindsEl, h('div', { class: 'res' }, ...(add ? [webEl, mineEl] : [mineEl, webEl]))));
  document.body.append(box); paintKinds(); look(); inp.focus({ preventScroll: true }); inp.select?.();
}
