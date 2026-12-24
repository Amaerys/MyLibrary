// Today, calm (1.5.0, after the owner found Zest's home "crowded and messy"): it answers three things only.
//  1. What's next — the one pick for today, planned around your shift, with one main action.
//  2. How the week stands — rings, not sentences (finished, hours, days with something).
//  3. What needs you — at most three, worst first, one action each; the rest behind "more".
// The shelf stays (it is what you are on). Up next, comfort picks, discover and the goals card fold into "More for today",
// in the order set in Customise. Every way to add lives behind the one + in the top bar.
import { h, toast, fmtDate, fmtDateShort, fromKey, DAY_NAMES, keyOf } from './util.js';
import * as M from './media.js';
import * as P from './picks.js';
import * as C from './catalog.js';
import * as CZ from './custom.js';
import { ctx, S, up, undoToast, undoStep, plural, keptView } from './bits.js';
import { coverEl, posterCard, row, progressText, tierBadge, empty, sticker } from './ui.js';
import { finishSheet, logSheet, stepOn, whereSheet, canPlace, STEP, STEP_L } from './item-ui.js';
import { germanCard, germanWeek } from './german.js';
import { extraBlock, blocksNow, homeSheet } from './home-ui.js';
import * as K from './take.js';
import * as R from './roster.js';
import { inboxCard } from './inbox.js';

const kept = keptView('sudachi.today', { open: (v) => Array.isArray(v) && v.every(x => typeof x === 'string') });
const rt = { pickAt: 0, disc: null, discBusy: false, needAll: false, open: kept.start.open || [] };
// what you feel like tonight: how long, which mood, and what you waved off. Kept until the day is over (4 in the morning), on this device.
const PICK_KEY = 'sudachi.pick', pickDay = () => keyOf(new Date(Date.now() - 4 * 36e5)); let feel = null;
const feelNow = () => { if (!feel) try { feel = JSON.parse(localStorage.getItem(PICK_KEY)); } catch {} if (!feel || feel.d !== pickDay() || !Array.isArray(feel.skip)) feel = { d: pickDay(), min: 0, mood: '', skip: [], open: false }; return feel; };
const setFeel = (p) => { feel = { ...feelNow(), ...p }; rt.pickAt = 0; try { localStorage.setItem(PICK_KEY, JSON.stringify(feel)); } catch {} ctx.render(); };
/** The picks for now, with what you said you feel like. */
export function picksNow(n = 9) { const f = feelNow(); return P.picksFor(S(), new Date(), { n, kinds: CZ.visibleKinds(S()), min: P.TIMES.some(([m]) => m === f.min) ? f.min : 0, mood: P.MOODS.some(([m]) => m === f.mood) ? f.mood : '', skip: f.skip }); }
function feelPanel() {
  const f = feelNow(), chip = (on, label, fn) => h('button', { type: 'button', class: `kc ${on ? 'on' : ''}`, 'aria-pressed': String(on), onClick: fn }, label);
  return h('div', { class: 'feel' }, h('div', { class: 'kchips', role: 'group', 'aria-label': 'How long' }, ...P.TIMES.map(([m, l]) => chip(f.min === m, l, () => setFeel({ min: f.min === m ? 0 : m })))), h('div', { class: 'kchips', role: 'group', 'aria-label': 'Mood' }, ...P.MOODS.map(([m, l]) => chip(f.mood === m, l, () => setFeel({ mood: f.mood === m ? '' : m })))),
    f.skip.length ? h('button', { class: 'btn sm ghost', onClick: () => setFeel({ skip: [] }) }, `Bring back ${plural(f.skip.length, 'title')} for tonight`) : null);
}
export { STEP, STEP_L };

/** The one + in the top bar: every way to add something, in one sheet. */
export function plusMenu() {
  const go = (fn) => () => { close(); fn(); };
  const opt = (icon, label, sub, fn) => h('button', { class: 'pm-opt', onClick: go(fn) }, h('span', { class: 'pm-i', 'aria-hidden': 'true' }, icon), h('span', { class: 'grow' }, h('b', {}, label), h('span', { class: 'tiny dim' }, sub)));
  const { close } = ctx.sheet([h('h2', {}, 'Add or log'),
    h('div', { class: 'pm-list' },
      ctx.steps?.length ? opt('↶', 'Undo', ctx.steps.at(-1).msg, () => undoStep()) : null,
      opt('⟦spark⟧', 'Log', 'Something you finished, or how far you got', logSheet),
      opt('＋', 'Add a title', 'Any kind, looked up for you, one tap each', () => ctx.add()),
      opt('⟦mind⟧', 'Brain dump', 'Type a list of things you want to get to', () => ctx.go('backlog', 'dump')),
      opt('⟦load⟧', 'Import lists', 'IMDb, Goodreads, MyAnimeList, RateYourMusic, Steam', () => ctx.importSheet()))]);
}
/** "p. 120 / 340", a button: tap it to say exactly where you are. */
const placeBtn = (m) => { const t = progressText(m) || M.statusWord(m.kind, m.status); return canPlace(m) ? h('button', { type: 'button', class: 'pc-at', 'aria-label': `${M.shown(m)}: ${t}. Say where you are now`, onClick: () => whereSheet(m.id) }, h('span', {}, t)) : h('div', { class: 'pc-s' }, t); };
function pickCard(res) {
  const { day, picks } = res, p = picks[rt.pickAt % Math.max(1, picks.length)];
  const f = feelNow(), said = !!(f.min || f.mood || f.skip.length), tune = h('button', { class: `btn ghost sm pk-feel ${f.open || f.min || f.mood ? 'on' : ''}`, 'aria-label': 'How long, and what mood', title: 'How long, and what mood', 'aria-expanded': String(f.open), onClick: () => setFeel({ open: !f.open }) }, '⟦tune⟧');
  if (!p && said) return h('div', { class: 'card hero pick' }, h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Nothing left that fits'), tune), feelPanel(), h('button', { class: 'btn sm', onClick: () => setFeel({ min: 0, mood: '', skip: [] }) }, 'Start over'));
  if (!p) return h('div', { class: 'card hero pick' }, h('div', { class: 'big' }, 'Nothing to pick yet'), h('div', { class: 'small muted' }, 'Add a few things to your backlog or the shelf, and MyLibrary will choose one for your day.'));
  const m = S().media[p.id];
  return h('div', { class: 'card hero pick' }, h('div', { class: 'row' }, sticker(day.kind === 'day' || new Date().getHours() >= 17 ? 'Pick for tonight' : 'Pick for today', 'pink'), M.isGerman(m) ? h('span', { class: 'chip', title: 'Counts as German study' }, '⟦de⟧') : null,
    h('span', { class: 'grow' }), tune, picks.length > 1 ? h('button', { class: 'btn ghost sm pk-more', 'aria-label': 'Another pick', onClick: () => { rt.pickAt++; ctx.render(); } }, 'Another ›') : null),   // the kind of day is in the header now
    f.open ? feelPanel() : null,
    h('div', { class: 'pk-body' }, coverEl(m, 'md'), h('div', { class: 'grow' }, h('div', { class: 'pk-t' }, p.title), h('div', { class: 'small muted' }, m.from && p.source === 'backlog' ? `Recommended by ${m.from}. ${p.why}` : p.why), h('div', { class: 'row wrap pk-meta' }, h('span', { class: 'chip' }, `⟦time⟧ ${p.label}`), tierBadge(m.score, { auto: m.auto, src: m.src }), m.status === 'doing' && canPlace(m) ? placeBtn(m) : progressText(m) ? h('span', { class: 'tiny dim' }, progressText(m)) : null))),
    h('div', { class: 'row wrap' },
      m.status === 'doing' && STEP[m.kind] ? h('button', { class: 'btn primary', onClick: (e) => stepOn(m.id, e.currentTarget, m.kind === 'book' ? p.units : 0) }, m.kind === 'book' ? `+${p.units} p` : STEP_L[m.kind]) : null,
      m.status !== 'doing' ? h('button', { class: 'btn primary', onClick: () => { const b = S(); up(s => M.start(s, m.id)); undoToast(`On the shelf: ${M.shown(m)}`, b); } }, '⟦play⟧ Start it') : null,
      h('button', { class: 'btn finish', onClick: () => finishSheet(m.id) }, '✓ Finished'),
      h('button', { class: 'btn ghost pk-no', 'aria-label': 'Not tonight', title: 'Not tonight', onClick: () => { setFeel({ skip: [...f.skip, m.id].slice(-60) }); toast('Not tonight', '', { action: { label: 'Undo', run: () => setFeel({ skip: feelNow().skip.filter(x => x !== m.id) }) } }); } }, '✕'),
      ));
}
function shelfRow() {
  const shelf = M.nowPlaying(S());
  if (!shelf.length) return h('section', { class: 'rowsec' }, h('div', { class: 'rs-head' }, h('h2', {}, 'On the shelf')), h('div', { class: 'small muted' }, 'Nothing on the go. Tap ⟦play⟧ Start on anything in your backlog, or ⟦spark⟧ Log when you finish something.'));
  return row('On the shelf', shelf.map(m => posterCard(m, { extra: h('div', { class: 'pc-foot' }, placeBtn(m), h('div', { class: 'pc-acts' },
    STEP[m.kind] ? h('button', { class: 'btn sm', 'aria-label': `${STEP_L[m.kind]} on ${M.shown(m)}`, onClick: (e) => stepOn(m.id, e.currentTarget) }, STEP_L[m.kind]) : null,
    h('button', { class: 'btn sm finish', 'aria-label': `Finished ${M.shown(m)}`, title: 'Finished', onClick: () => finishSheet(m.id) }, '✓'))) })), { sub: plural(shelf.length, 'title'), cls: 'shelf' });
}
export const ringSvg = (frac) => { const r = 19, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac || 0));
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 46 46'); svg.setAttribute('aria-hidden', 'true');
  for (const [cls, dash] of [['bg', `${c} ${c}`], ['fg', `${c * f} ${c}`]]) { const ci = document.createElementNS(NS, 'circle'); ci.setAttribute('cx', '23'); ci.setAttribute('cy', '23'); ci.setAttribute('r', String(r)); ci.setAttribute('class', cls); ci.setAttribute('stroke-dasharray', dash); svg.append(ci); }
  return svg; };
/** This week against your usual week (the 8 weeks before it), or your goals' pace when you set goals. */
export function weekRings(s, now = new Date()) {
  const w = M.thisWeek(s, now), past = [];
  for (let i = 1; i <= 8; i++) { const d = new Date(now); d.setDate(d.getDate() - 7 * i); const from = M.weekStart(d), to = new Date(from); to.setDate(to.getDate() + 6); past.push(M.between(s, keyOf(from), keyOf(to))); }
  const avg = (f) => past.reduce((a, x) => a + f(x), 0) / past.length;
  const goalWeek = (s.meta?.goals?.all || Object.entries(s.meta?.goals || {}).filter(([k]) => k !== 'all').reduce((a, [, n]) => a + (+n || 0), 0)) / 52;
  const finT = Math.max(1, Math.round(goalWeek || avg(x => x.finished.length) || 1)), hrsT = Math.max(1, Math.round(avg(x => x.hours) || 5)), daysSoFar = now.getDay() + 1;
  return { w, rings: [
    { id: 'fin', n: w.finished.length, of: finT, label: 'finished', note: goalWeek ? 'goals pace' : 'your usual' },
    { id: 'hrs', n: Math.round(w.hours * 10) / 10, of: hrsT, label: 'hours', note: 'your usual' },
    { id: 'days', n: w.days.size, of: daysSoFar, label: 'days', note: `of ${daysSoFar} so far` }] };
}
function weekCard() {
  const s = S(), now = new Date(), { w, rings } = weekRings(s, now), de = germanWeek(s, now), line = [M.countLine(w), de && `⟦de⟧ ${de} in German`].filter(Boolean).join(' · ');
  const back = new Date(now); back.setDate(back.getDate() - 56);
  if (!w.days.size && !M.goalsProgress(s, now).length && !M.between(s, keyOf(back), keyOf(now)).days.size) return null;   // three empty rings help nobody: the card comes with the first thing you log
  return h('div', { class: 'card wkcard calm' }, h('div', { class: 'row' }, sticker('This week', 'lime'), h('span', { class: 'tiny dim right' }, `since ${DAY_NAMES[0]}`)),
    h('div', { class: 'wk-rings', role: 'button', tabindex: '0', title: 'Open the review', onClick: () => ctx.go('review') },
      ...rings.map(r => h('div', { class: `wk-ring r-${r.id}`, 'aria-label': `${r.n} ${r.label}, ${r.note} ${r.of}` }, ringSvg(r.n / r.of), h('b', {}, String(r.n)), h('span', { class: 'tiny' }, r.label), h('span', { class: 'tiny dim' }, r.id === 'days' ? r.note : `of ~${r.of}`)))),
    h('div', { class: 'small muted wk-line' }, line || 'Nothing logged yet this week'));
}
/** What needs you: stale shelf titles, goals behind, finished titles without a tier, Steam games to sort. Worst first. */
export function needsYou(s, now = new Date()) {
  const out = [];
  const waiting = M.stale(s, now);
  if (waiting.length >= SWEEP) out.push({ id: 'sweep', w: 500, icon: '⟦basket⟧', title: `${waiting.length} titles have been waiting a while`, sub: 'keep the ones you are really on', act: 'Tidy up', run: tidySheet });
  else for (const m of waiting) out.push({ id: `stale:${m.id}`, w: 100 + m.idle, icon: '⟦pause⟧', title: `Still on ${M.shown(m)}?`, sub: `nothing for ${m.idle} days${progressText(m) ? ` · ${progressText(m)}` : ''}`, act: 'Decide', run: () => decideSheet(m.id) });
  for (const m of M.clubBooks(s, now)) {   // the book club: today's pages, and one question after the meeting
    const p = M.clubPlan(m, now, P.dayWeight), on = fmtDateShort(fromKey(m.clubOn));
    if (m.past) out.push({ id: `club:${m.id}`, w: 300, icon: '⟦book⟧', title: `Book club was on ${on}`, sub: 'when is the next one?', act: 'Set date', run: () => clubSheet(m.id) });
    else if (p && p.left && !p.done && m.status !== 'done') out.push({ id: `club:${m.id}`, w: 400, icon: '⟦book⟧', title: `${p.more} pages of ${M.shown(m)}`, sub: `book club ${on} · ${p.left} left`, act: `+${p.more} p`, run: (e) => stepOn(m.id, e?.currentTarget, p.more) });
  }
  for (const a of K.asks(s)) out.push({ id: a.id, w: 350, icon: a.item.src ? '⟦two⟧' : '⟦citrus⟧', title: `${K.say(a.item)}?`, sub: `from ${a.item.src ? 'Sudachi' : 'Citrus'} · ${a.why.toLowerCase()}`, act: 'Choose', run: () => askSheet(a.id) });   // typed in Citrus, and not clear which title
  for (const g of M.goalsProgress(s, now)) { const gap = M.behind(g); if (gap >= 1) { const k = g.kind === 'all' ? { name: 'titles', art: '⟦all⟧' } : M.kindOf(g.kind); out.push({ id: `goal:${g.kind}`, w: 60 + Math.min(gap, 12) * 3, icon: k.art, title: `${gap} ${gap === 1 ? (k.one || k.name).toLowerCase() : k.name.toLowerCase()} behind your goal`, sub: `${g.done} of ${g.target} this year`, act: 'Pick one', run: () => ctx.go('backlog') }); } }
  const since = keyOf(new Date(now.getTime() - 14 * 864e5));
  for (const m of Object.values(s.media || {})) if (m.status === 'done' && !m.score && (m.finishedAt || '') >= since) out.push({ id: `rate:${m.id}`, w: 40, icon: '★', title: `Give ${M.shown(m)} a tier`, sub: `finished ${fmtDate(fromKey(m.finishedAt))}`, act: 'Rate', run: () => ctx.openItem(m.id) });
  if (ctx.signedIn && !ctx.signedIn() && !ctx.wasSignedIn()) out.push({ id: 'cloud', w: 30, icon: '⟦cloud⟧', title: 'Only on this device', sub: 'sign in to keep a copy on your Drive', act: 'Sign in', run: () => ctx.signIn() });
  const tri = M.toTriage(s).length; if (tri) out.push({ id: 'triage', w: 20 + Math.min(tri, 30), icon: '⟦game⟧', title: `${plural(tri, 'Steam game')} to sort`, sub: 'want to play, someday or no', act: 'Sort', run: () => ctx.go('backlog') });
  return out.sort((a, b) => b.w - a.w);
}
const SWEEP = 3;   // this many untouched titles are one question, not a wall
/** Back after a while: one list, tick what you are really on, the rest goes back. Undo puts it all back. */
export function tidySheet() {
  const shelf = M.nowPlaying(S()), since = keyOf(new Date(Date.now() - 14 * 864e5)), keep = new Set(shelf.filter(m => M.lastActivity(m) >= since).map(m => m.id));
  const btn = h('button', { class: 'btn primary grow', onClick: () => { const b = S(); up(s => M.tidyShelf(s, keep)); close(); undoToast(keep.size ? `${plural(keep.size, 'title')} on your shelf` : 'Shelf cleared', b); } });
  const say = () => { btn.textContent = keep.size ? `Keep ${keep.size}, put ${shelf.length - keep.size} back` : 'Put them all back'; };
  const { close } = ctx.sheet([h('h2', {}, 'What are you really on?'), h('p', { class: 'small muted' }, 'Tick those. The rest goes back to the backlog, or on hold with its progress. Finished one? Tick it here, then tap ✓ on the shelf.'),
    h('div', { class: 'tidy' }, ...shelf.map(m => h('button', { type: 'button', class: `tidy-r ${keep.has(m.id) ? 'on' : ''}`, role: 'checkbox', 'aria-checked': String(keep.has(m.id)), onClick: (e) => { const on = !keep.has(m.id); on ? keep.add(m.id) : keep.delete(m.id); e.currentTarget.classList.toggle('on', on); e.currentTarget.setAttribute('aria-checked', String(on)); say(); } },
      h('i', { class: 'tidy-c', 'aria-hidden': 'true' }), coverEl(m, 'xs'), h('span', { class: 'grow' }, h('b', {}, M.shown(m)), h('span', { class: 'small muted' }, [M.kindOf(m.kind).one, m.progress ? progressText(m) : 'not started'].join(' · ')))))),
    h('div', { class: 'row wrap sh-foot tidy-foot' }, btn)]);
  say();
}
/** Something typed in Citrus that could mean several titles, or none: you say which. */
function askSheet(key) {
  const a = K.asks(S()).find(x => x.id === key); if (!a) return; const tell = (o) => { const b = S(), r = K.answer(b, key, o); up(() => r.state); close(); undoToast(r.line, b); };
  const { close } = ctx.sheet([h('h2', {}, `${K.say(a.item)}?`), a.item.raw ? h('p', { class: 'small muted' }, `You wrote “${a.item.raw}” in ${a.item.src ? 'Sudachi' : 'Citrus'}.`) : null,
    h('div', { class: 'list' }, ...a.choices.map(m => h('button', { type: 'button', class: 'lrow', onClick: () => tell({ mid: m.id }) }, coverEl(m, 'sm'), h('span', { class: 'grow' }, h('span', { class: 'lr-t' }, M.shown(m)), h('span', { class: 'lr-m' }, [M.statusWord(m.kind, m.status), progressText(m)].filter(Boolean).join(' · ')))))),
    a.item.data.title ? [h('div', { class: 'qm-lab' }, a.choices.length ? 'Or it is new:' : `Add “${a.item.data.title}” as:`), h('div', { class: 'qm-lists' }, ...M.KINDS.map(k => h('button', { type: 'button', class: 'kc', onClick: () => tell({ kind: k.id }) }, `${k.art} ${k.one}`)))] : null,
    h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn ghost', onClick: () => tell({}) }, 'Leave it out'))]);
}
function clubSheet(id) {
  const m = S().media[id]; if (!m) return; const d = h('input', { type: 'date', min: keyOf(new Date()), 'aria-label': 'Next book club' });
  const set = (v, msg) => { const b = S(); up(s => M.updateMedia(s, id, { clubOn: v })); close(); undoToast(msg, b); };
  const { close } = ctx.sheet([h('h2', {}, 'Next book club'), h('p', { class: 'small muted' }, `For ${M.shown(m)}. A new book? Open that book and set its date there.`), d,
    h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn primary grow', onClick: () => d.value ? set(d.value, 'Book club date saved') : toast('Pick a date first', 'err') }, 'Save'), h('button', { class: 'btn finish', onClick: () => { close(); finishSheet(id); } }, '✓ Finished it'), h('button', { class: 'btn ghost', onClick: () => set('', 'No more dates for this book') }, 'No next date'))]);
}
function decideSheet(id) {
  const m = S().media[id]; if (!m) return;
  const go = (fn) => () => { close(); fn(); };
  const { close } = ctx.sheet([h('h2', {}, `Still on ${M.shown(m)}?`), h('p', { class: 'small muted' }, progressText(m) || M.statusWord(m.kind, m.status)),
    h('div', { class: 'row wrap sh-foot' },
      h('button', { class: 'btn primary', onClick: go(() => { const b = S(); up(s => M.stillOn(s, id)); undoToast('Kept on the shelf', b); }) }, 'Still on it'),
      h('button', { class: 'btn finish', onClick: go(() => finishSheet(id)) }, '✓ Finished'),
      h('button', { class: 'btn ghost', onClick: go(() => { const b = S(); up(s => M.updateMedia(s, id, { status: 'paused' })); undoToast('On hold', b); }) }, 'On hold'),
      h('button', { class: 'btn ghost', onClick: go(() => { const b = S(); up(s => M.updateMedia(s, id, { status: 'dropped' })); undoToast('Dropped', b); }) }, 'Drop'))]);
}
function needsCard() {
  const all = needsYou(S(), new Date()).filter(x => x.id !== 'sweep'); if (!all.length) return null;   // the sweep has its own line at the top
  const shown = rt.needAll ? all : all.slice(0, 3);
  return h('div', { class: 'card needs' }, h('div', { class: 'row' }, sticker('Needs you', 'cyan'), all.length > 3 ? h('span', { class: 'tiny dim right' }, `${all.length} in all`) : null),
    ...shown.map(x => h('div', { class: 'ny-row' }, h('span', { class: 'ny-i', 'aria-hidden': 'true' }, x.icon), h('div', { class: 'grow' }, h('div', { class: 'small' }, h('b', {}, x.title)), h('div', { class: 'tiny dim' }, x.sub)), h('button', { class: 'btn sm', onClick: x.run }, x.act))),
    all.length > 3 ? h('button', { class: 'btn ghost sm ny-more', onClick: () => { rt.needAll = !rt.needAll; ctx.render(); } }, rt.needAll ? 'Show fewer' : `${all.length - 3} more`) : null);
}
function upRow(res) { const rest = res.picks.filter((_, i) => i !== rt.pickAt % Math.max(1, res.picks.length)).slice(0, 8); return row('Up next', rest.map(p => posterCard(S().media[p.id], { sub: p.label })), { sub: res.day.why }); }
function comfortRow() { const l = Object.values(S().media || {}).filter(m => m.status === 'done' && m.flags?.comfort).sort((a, b) => b.score - a.score).slice(0, 12); return row('Comfort picks', l.map(m => posterCard(m, { sub: M.kindOf(m.kind).one })), { sub: '⟦heart⟧ for after nights' }); }
function goalsCard() {
  const g = M.goalsProgress(S(), new Date()); if (!g.length) return null;
  return h('div', { class: 'card goals' }, h('div', { class: 'title' }, `Goals for ${new Date().getFullYear()}`), ...g.map(x => { const k = x.kind === 'all' ? { name: 'Anything', art: '⟦all⟧' } : M.kindOf(x.kind), p = Math.min(100, Math.round(x.done / x.target * 100));
    return h('div', { class: 'gl' }, h('div', { class: 'row' }, h('span', { class: 'small grow' }, `${k.art} ${k.name}`), h('b', {}, `${x.done} / ${x.target}`), h('span', { class: `tiny ${M.behind(x) < 1 ? 'ok' : 'dim'}` }, M.behind(x) < 1 ? 'on track' : `${M.behind(x)} behind`)), h('div', { class: 'pbar' }, h('i', { style: { width: `${p}%` } }))); }));
}
/** Discover: suggestions from the catalogues (AniList for anime and manga, Open Library for books), cached for 12 hours. */
function discoverRow() {
  const s = S(), dismissed = s.meta?.dismissed || [], cached = rt.disc || C.cacheGet('world2');
  const add = (sg) => h('button', { class: 'btn sm', onClick: () => { const b = S(); up(x => M.addMedia(x, { ...sg.item, status: 'planned', triage: 'want' })); rt.disc = (rt.disc || cached || []).filter(y => y.key !== sg.key); C.cacheSet('world2', rt.disc); undoToast(`To the backlog: ${sg.item.title}`, b); } }, '＋ Backlog');
  const skip = (sg) => h('button', { class: 'btn sm ghost', 'aria-label': `Not interested in ${sg.item.title}`, onClick: () => { up(x => M.dismissSuggestion(x, sg.key)); rt.disc = (rt.disc || cached || []).filter(y => y.key !== sg.key); C.cacheSet('world2', rt.disc); ctx.render(); } }, '✕');
  const load = async () => {
    if (rt.discBusy) return; rt.discBusy = true; ctx.render();
    try {
      const [an, mg, bk] = await Promise.allSettled([C.animeSuggestions(s, dismissed, 'anime'), C.animeSuggestions(s, dismissed, 'manga'), C.worldSuggestions(s, dismissed).then(w => w.lanes.flatMap(l => l.items))]);
      const all = [...(an.value || []), ...(mg.value || []), ...(bk.value || [])]; const mix = []; for (let i = 0; mix.length < 18 && i < 12; i++) for (const l of [an.value || [], bk.value || [], mg.value || []]) if (l[i]) mix.push(l[i]);
      rt.disc = mix.length ? mix : all.slice(0, 18); C.cacheSet('world2', rt.disc);
      if (!rt.disc.length) toast('Score a few anime, manga or books A or higher, and suggestions show up here');
    } catch (e) { toast(e.message, 'err'); } finally { rt.discBusy = false; ctx.render(); }
  };
  if (!cached?.length) return h('section', { class: 'rowsec' }, h('div', { class: 'rs-head' }, h('h2', {}, 'Discover'), h('button', { class: 'btn sm right', disabled: rt.discBusy || !navigator.onLine, onClick: load }, rt.discBusy ? 'Looking…' : '⟦all⟧ Find new things')), h('div', { class: 'tiny dim' }, 'From AniList and Open Library, based on what you scored highest.'));
  const fake = (sg, i) => ({ id: `sg-${i}`, title: sg.item.title, kind: sg.item.kind, cover: sg.item.cover || '', score: 0 });
  return row('Discover', cached.filter(x => !dismissed.includes(x.key)).map((sg, i) => posterCard(fake(sg, i), { sub: sg.reason, onClick: () => window.open(sg.item.extId && sg.item.src === 'anilist' ? `https://anilist.co/${sg.item.kind === 'manga' ? 'manga' : 'anime'}/${sg.item.extId}` : sg.item.extId?.startsWith?.('/works/') ? `https://openlibrary.org${sg.item.extId}` : `https://www.google.com/search?q=${encodeURIComponent(sg.item.title)}`, '_blank', 'noopener'), extra: h('div', { class: 'pc-acts' }, add(sg), skip(sg)) })), { sub: 'beyond your backlog', more: { label: rt.discBusy ? '…' : '⟦again⟧', run: load } });
}
/** The first screen on a new phone: get your library back, or put one thing on the shelf. Nothing else asked. */
const first = { kind: 'show', title: '' };
function welcome() {
  const signed = ctx.signedIn(), busy = ctx.syncing?.();
  const inp = h('input', { type: 'text', class: 'first-in', placeholder: 'Title', value: first.title, 'aria-label': 'What are you on right now?', autocomplete: 'off', enterkeyhint: 'done', 'data-nofocus': '1', onInput: (e) => { first.title = e.target.value; } });
  const add = () => { const t = inp.value.trim(); if (!t) { inp.focus(); return toast('A title first'); } first.title = ''; const b = S(); up(s => M.addMedia(s, { kind: first.kind, title: t, status: 'doing' })); ctx.cheer(null, true); undoToast(`On the shelf: ${t}`, b); };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  const fan = [['book', 'Read Me'], ['movie', 'Film Night'], ['manga', 'Panel Pop'], ['album', 'Side A'], ['game', 'One More']].map(([kind, title], i) => h('span', { style: { '--i': String(i - 2) } }, coverEl({ id: `w${i}`, kind, title }, 'md')));
  return [h('div', { class: 'card hero welcome' }, h('div', { class: 'fan', 'aria-hidden': 'true' }, fan), h('div', { class: 'big' }, signed && !busy ? 'A clean shelf' : 'Your shelf goes here'),
    h('div', { class: 'small muted' }, 'What you watch, read, play and hear, with one pick for tonight that fits around your shift.'),
    busy ? h('div', { class: 'first-busy', role: 'status' }, h('b', {}, 'Looking on your Drive…'), h('span', { class: 'small muted' }, 'If your library is there, it shows up here by itself.'))
      : signed ? h('div', { class: 'small muted', style: { marginTop: '10px' } }, 'You are signed in. There was nothing saved on your Drive yet.')
      : [h('button', { class: 'btn primary first-go', onClick: () => ctx.signIn() }, 'Sign in with Google'), h('div', { class: 'small muted first-note' }, 'Used MyLibrary before? Your titles come back. Your shifts come with it.')]),
  h('div', { class: 'card first' }, h('h2', {}, 'On something right now?'),
    h('div', { class: 'kchips', role: 'group', 'aria-label': 'Kind' }, ...M.KINDS.map(k => h('button', { type: 'button', class: `kc ${first.kind === k.id ? 'on' : ''}`, 'data-k': k.id, style: { '--c': k.color }, 'aria-pressed': String(first.kind === k.id), onClick: (e) => { first.kind = k.id; for (const b of e.currentTarget.parentElement.children) { const on = b.dataset.k === k.id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } } }, `${k.art} ${k.name}`))),
    h('div', { class: 'row first-row' }, inp, h('button', { class: 'btn', onClick: add }, 'Add'))),
  h('div', { class: 'row wrap first-more' }, h('button', { class: 'btn ghost', onClick: () => ctx.importSheet() }, '⟦load⟧ Import a list'), h('button', { class: 'btn ghost', onClick: () => ctx.go('backlog', 'dump') }, '⟦mind⟧ Paste titles'))];
}
/** Weeks away: one calm line and one button, above the pick. */
function backCard(s, now) {
  const last = Object.values(s.media || {}).map(M.lastActivity).filter(Boolean).sort().pop(), away = last ? Math.round((now - fromKey(last)) / 864e5) : 0, n = M.stale(s, now).length;
  return h('div', { class: 'card back' }, h('div', { class: 'grow' }, h('b', {}, away >= 14 ? 'Welcome back' : 'A quick tidy?'), h('div', { class: 'small muted' }, `${n} titles on the shelf haven’t moved in a while.`)), h('button', { class: 'btn', onClick: tidySheet }, 'Tidy up'));
}
const foldOf = ({ id, names, els }) => h('details', { class: 'td-more', open: rt.open.includes(id) || null, onToggle: (e) => { const o = e.currentTarget.open; if (o === rt.open.includes(id)) return; rt.open = o ? [...rt.open, id] : rt.open.filter(x => x !== id); kept.save(rt); } }, h('summary', {}, h('span', {}, names.length > 1 ? 'More for today' : names[0][0].toUpperCase() + names[0].slice(1)), names.length > 1 ? h('span', { class: 'tiny dim' }, names.join(', ')) : null), ...els);
export function renderToday() {
  const s = S(), now = new Date(), res = picksNow(9);
  if (!Object.keys(s.media || {}).length) return [h('h1', { class: 'sr-only' }, 'Today'), inboxCard(), ...welcome()];
  const on = (id) => CZ.home(s).some(b => b.id === id && b.st !== 'off'), safe = (id, fn) => { try { return fn(); } catch (e) { console.warn(id, e); return null; } };
  const day = res.day;
  const head = h('div', { class: 'td-head' }, h('h1', {}, 'Today'), h('div', { class: 'td-sub' }, h('span', { class: 'tt-date' }, h('b', {}, DAY_NAMES[now.getDay()]), ` ${fmtDate(now)}`), day.kind === 'unknown' && !R.has() ? null : h('span', { class: `daychip d-${day.kind}` }, day.label)));
  const top = res.picks[rt.pickAt % Math.max(1, res.picks.length)], sweep = M.stale(s, now).length >= SWEEP;
  // every block in your order (Arrange, at the end of the page). Folded ones that stand together share one line.
  const own = { pick: () => pickCard(res), german: () => germanCard(now, top?.id), shelf: shelfRow, week: weekCard, nudge: needsCard, up: () => upRow(res), comfort: comfortRow, discover: discoverRow, goals: goalsCard };
  const out = []; let fold = null; const close = () => { if (fold?.els.length) out.push(foldOf(fold)); fold = null; };
  for (const b of blocksNow(s)) { if (b.st === 'off') continue; const el = safe(b.id, own[b.id] || (() => extraBlock(b.id))); if (!el) continue; if (b.st === 'fold') { fold ||= { id: b.id, names: [], els: [] }; fold.names.push(b.name.toLowerCase()); fold.els.push(el); } else { close(); out.push(el); } } close();
  out.push(h('button', { class: 'btn ghost sm more-btn arrange', onClick: homeSheet }, '⇅ Arrange this page'));
  return [head, inboxCard(), on('nudge') && sweep ? safe('back', () => backCard(s, now)) : null, ...out];
}
