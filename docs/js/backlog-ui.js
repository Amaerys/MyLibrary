// The Backlog: everything you want to get to. The brain dump (type or paste titles, one per line, any kind), Steam's pile
// of games you own but barely played (sort them: want to / someday / not for me), and the backlog ranked by how well each
// title fits your taste. It all feeds What's next.
import { h, toast } from './util.js';
import * as M from './media.js';
import * as CZ from './custom.js';
import { ctx, S, up, undoToast, plural, keptView } from './bits.js';
import { coverEl, kindChips, empty, sticker, tierBadge, moreBtn } from './ui.js';

const rt = { kind: '', dump: '', dumpKind: 'movie', showSomeday: false, showNo: false, focusDump: false, more: 40 };
const kept = keptView('sudachi.backfilters', { kind: (v) => !v || M.KINDS.some(k => k.id === v), showSomeday: (v) => typeof v === 'boolean', showNo: (v) => typeof v === 'boolean' }); Object.assign(rt, kept.start);   // as you left it, also after a refresh
export function backlogPart(p) { if (p === 'dump') rt.focusDump = true; else if (M.KINDS.some(k => k.id === p)) { rt.kind = p; kept.save(rt); } }
const fmtH = (min) => { const x = Math.round(min / 6) / 10; return x ? `${x % 1 ? x.toFixed(1) : x}h` : 'never played'; };

function dumpCard() {
  const items = M.parseDump(rt.dump, rt.dumpKind), s = S();
  const ta = h('textarea', { class: 'dump-in', rows: rt.dump || rt.focusDump || !M.backlog(s).length ? 5 : 1, onFocus: (e) => { e.currentTarget.rows = 5; }, 'data-nodirty': '1', placeholder: rt.dump || rt.focusDump || !M.backlog(s).length ? 'One per line, any kind:\nDune (book)\nfilm: Perfect Days\ngame: Hades\nFrieren [anime]\nThe Bear - series\nPiranesi by Susanna Clarke' : 'Type or paste titles, one per line', value: rt.dump, 'aria-label': 'Brain dump',
    onInput: (e) => { rt.dump = e.target.value; ctx.refocus = '.dump-in'; ctx.render(); } });
  if (rt.focusDump) { rt.focusDump = false; setTimeout(() => { ta.focus(); ta.scrollIntoView({ block: 'center' }); }, 60); }
  const cycle = (it) => { const ids = M.KINDS.map(k => k.id), i = ids.indexOf(it.kind); const next = ids[(i + 1) % ids.length]; const lines = rt.dump.split(/\r?\n/), idx = lines.findIndex(l => l.includes(it.title)); if (idx >= 0) lines[idx] = `${M.kindOf(next).one}: ${it.title}${it.creator ? ` by ${it.creator}` : ''}${it.year ? ` (${it.year})` : ''}`; rt.dump = lines.join('\n'); ctx.render(); };
  return h('div', { class: 'card dump' }, h('div', { class: 'row' }, sticker('Brain dump', 'pink'), null), ta,
    !rt.dump ? null : h('div', { class: 'row wrap', style: { marginTop: '8px' } }, h('span', { class: 'tiny dim' }, 'Lines without a kind are'), h('select', { 'aria-label': 'Lines without a kind are', class: 'filter', onChange: (e) => { rt.dumpKind = e.target.value; ctx.render(); } }, ...M.KINDS.map(k => h('option', { value: k.id, selected: rt.dumpKind === k.id }, `${k.art} ${k.name}`)))),
    items.length ? h('div', { class: 'dump-prev' }, ...items.slice(0, 40).map(it => { const have = M.findMedia(s, it); return h('div', { class: `dp ${have ? 'have' : ''}` }, h('button', { class: 'dp-k', type: 'button', title: 'Tap to change the kind', 'aria-label': `${it.title}: ${M.kindOf(it.kind).name}, tap to change`, onClick: () => cycle(it) }, M.kindOf(it.kind).art), h('span', { class: 'grow small' }, it.title, it.creator ? h('span', { class: 'dim' }, ` · ${it.creator}`) : null, it.year ? h('span', { class: 'dim' }, ` · ${it.year}`) : null), have ? h('span', { class: 'tiny dim' }, `already: ${M.statusWord(have.kind, have.status)}`) : it.guessed ? h('span', { class: 'tiny dim' }, 'guessed') : null); }),
      items.length > 40 ? h('div', { class: 'tiny dim' }, `…and ${items.length - 40} more`) : null) : null,
    !rt.dump ? null : h('div', { class: 'row wrap', style: { marginTop: '8px' } }, h('button', { class: 'btn primary', disabled: !items.length, onClick: () => { const before = S(), r = M.addDump(S(), items); up(() => r.state); rt.dump = ''; ctx.cheer(); undoToast(`${plural(r.added, 'title')} to the backlog${r.already.length ? ` · ${r.already.length} already there` : ''}`, before); } }, items.length ? `Add ${plural(items.filter(i => !M.findMedia(s, i)).length, 'title')}` : 'Add'),
      rt.dump ? h('button', { class: 'btn ghost', onClick: () => { rt.dump = ''; ctx.render(); } }, 'Clear') : null));
}
/** Steam's games you own but barely played: one line here, sorted one at a time in a sheet. */
function steamPile() {
  const n = M.toTriage(S()).length; if (!n) return null;
  return h('button', { class: 'card steam-line', type: 'button', onClick: triageSheet }, h('span', { class: 'ny-i', 'aria-hidden': 'true' }, '⟦game⟧'), h('span', { class: 'grow' }, h('b', {}, `${plural(n, 'Steam game')} to sort`), h('span', { class: 'small muted' }, 'want to play, someday, or no')), h('span', { class: 'btn sm' }, 'Sort'));
}
export function triageSheet() {
  const skipped = new Set(), body = h('div', { class: 'tri1' }), { close } = ctx.sheet([h('h2', {}, 'Sort your Steam games'), body]);
  const paint = () => {
    const pile = M.toTriage(S()), m = pile.find(x => !skipped.has(x.id)); if (!m) { close(); return pile.length ? toast(`${plural(pile.length, 'game')} left for another day`) : toast('All sorted', 'ok'); }
    const set = (t, label) => { const b = S(); up(s => M.triage(s, m.id, t)); undoToast(`${label}: ${m.title}`, b); paint(); };
    body.replaceChildren(h('div', { class: 'tri1-c' }, coverEl(m, 'lg'), h('div', {}, h('b', { class: 'tri1-t' }, m.title), h('div', { class: 'small muted' }, `${m.minutes ? `${fmtH(m.minutes)} played` : 'never played'} · ${pile.length} to go`))),
      h('div', { class: 'tri1-b' }, h('button', { class: 'btn primary', onClick: () => set('want', 'Want to') }, 'Want to play'), h('button', { class: 'btn', onClick: () => set('someday', 'Someday') }, 'Someday'), h('button', { class: 'btn', onClick: () => set('no', 'Not for me') }, 'Not for me')),
      h('div', { class: 'row wrap' }, h('button', { class: 'btn sm ghost', onClick: () => { skipped.add(m.id); paint(); } }, 'Skip this one'), h('button', { class: 'btn sm ghost right', onClick: () => { const b = S(); up(s => pile.reduce((x, g) => M.triage(x, g.id, 'someday'), s)); undoToast(`${plural(pile.length, 'game')} to Someday`, b); close(); } }, 'All the rest to Someday')));
  };
  document.addEventListener('mylibrary-undone', function again() { if (body.isConnected) paint(); else document.removeEventListener('mylibrary-undone', again); });
  paint();
}
function blRow(m, reason) {
  return h('div', { class: 'lrow static bl' }, h('button', { class: 'bl-hit', type: 'button', onClick: () => ctx.openItem(m.id) }, coverEl(m, 'sm'), h('div', { class: 'grow' }, h('div', { class: 'lr-t' }, M.shown(m)), h('div', { class: 'lr-m' }, `${M.kindOf(m.kind).art} ${[reason, m.year || '', m.creator].filter(Boolean).join(' · ')}`))),
    tierBadge(m.score, { auto: m.auto, src: m.src }), h('button', { class: 'btn sm', 'aria-label': `Start ${M.shown(m)}`, title: 'Start', onClick: () => { const b = S(); up(s => M.start(s, m.id)); undoToast(`On the shelf: ${M.shown(m)}`, b); } }, '⟦play⟧'), moreBtn(m, 'lr-more'));
}
export function renderBacklog() {
  const s = S(), vis = CZ.visibleKinds(s), kinds = rt.kind ? [rt.kind] : vis;
  const all = M.backlog(s, vis), counts = Object.fromEntries(M.KINDS.map(k => [k.id, all.filter(m => m.kind === k.id && m.triage !== 'someday').length]));
  const ranked = M.rankPlanned(s, kinds, 2000).filter(r => r.media.triage !== 'someday' && !(r.media.src === 'steam' && !r.media.triage));
  const someday = all.filter(m => m.triage === 'someday' && kinds.includes(m.kind)), no = Object.values(s.media || {}).filter(m => m.status === 'planned' && m.triage === 'no' && kinds.includes(m.kind));
  return [h('div', { class: 'lib-head' }, h('h1', {}, 'Backlog'), sticker(`${all.length.toLocaleString('en')} waiting`, 'lime')),
    dumpCard(), steamPile(),
    kindChips(rt.kind, (k) => { rt.kind = k; rt.more = 40; kept.save(rt); ctx.render(); }, { counts }),
    ranked.length ? h('div', { class: 'card list' }, h('div', { class: 'title' }, 'Best fit first'), ...ranked.slice(0, rt.more).map(r => blRow(r.media, r.reason)), ranked.length > rt.more ? h('button', { class: 'btn sm ghost more-btn', onClick: () => { rt.more += 80; ctx.render(); } }, `Show ${Math.min(80, ranked.length - rt.more)} more`) : null) : empty('Nothing waiting here. Dump some titles above, or import a watchlist.'),
    someday.length ? h('details', { class: 'card', open: rt.showSomeday, onToggle: (e) => { rt.showSomeday = e.currentTarget.open; kept.save(rt); } }, h('summary', { class: 'small' }, `Someday (${someday.length})`), ...someday.slice(0, 200).map(m => blRow(m, M.SRC_NAME[m.src] === 'Steam' ? fmtH(m.minutes) : ''))) : null,
    no.length ? h('details', { class: 'card', open: rt.showNo, onToggle: (e) => { rt.showNo = e.currentTarget.open; kept.save(rt); } }, h('summary', { class: 'small' }, `Not for me (${no.length})`), ...no.slice(0, 200).map(m => h('div', { class: 'lrow static' }, coverEl(m, 'sm'), h('div', { class: 'grow small' }, M.shown(m)), h('button', { class: 'btn sm ghost', onClick: () => { const b = S(); up(x => M.triage(x, m.id, 'someday')); undoToast(`Someday: ${M.shown(m)}`, b); } }, 'Bring back')))) : null];
}
