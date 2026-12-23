// German through what you already enjoy: the small card on free days, and a short list of good first things in German.
// The list is fixed (no network, no AI) and picked for a doctor who likes manga, series and film; levels are our estimate.
import { h, fmtDur, keyOf } from './util.js';
import * as M from './media.js';
import * as P from './picks.js';
import * as CZ from './custom.js';
import { ctx, S, up, undoToast } from './bits.js';
import { coverEl, sticker } from './ui.js';
import { stepOn, finishSheet, STEP, STEP_L, addSheet } from './item-ui.js';

export const IDEAS = [
  { level: 'A1', kind: 'show', title: 'Nicos Weg', creator: 'Deutsche Welle', runtime: 5, why: 'Made for learners, free on DW Learn German, 5 minutes an episode' },
  { level: 'A2', kind: 'movie', title: 'Lola rennt', en: 'Run Lola Run', creator: 'Tom Tykwer', year: 1998, runtime: 81, why: 'Short, fast, little talking' },
  { level: 'B1', kind: 'manga', title: 'Monster', creator: 'Naoki Urasawa', total: 162, why: 'A surgeon in Düsseldorf. Get the German edition (Carlsen)' },
  { level: 'B1', kind: 'show', title: 'In aller Freundschaft: Die jungen Ärzte', runtime: 48, why: 'Junior doctors on a ward: the German you will need at work' },
  { level: 'B1', kind: 'movie', title: 'Good Bye, Lenin!', creator: 'Wolfgang Becker', year: 2003, runtime: 121, why: 'Warm, funny, clear everyday German' },
  { level: 'B1', kind: 'book', title: 'Momo', creator: 'Michael Ende', why: 'A classic in simple sentences' },
  { level: 'B2', kind: 'show', title: 'Dark', year: 2017, total: 26, runtime: 50, why: 'A thriller on Netflix, slow and clear speech' },
  { level: 'B2', kind: 'movie', title: 'Das Leben der Anderen', en: 'The Lives of Others', creator: 'Florian Henckel von Donnersmarck', year: 2006, runtime: 137, why: 'One of the great German films' },
];
export function germanIdeas() {
  const list = h('div', { class: 'list' });
  const paint = () => list.replaceChildren(...IDEAS.map(it => { const have = M.findMedia(S(), it);
    return h('div', { class: 'lrow static' }, h('span', { class: 'de-lv' }, it.level), h('div', { class: 'grow' }, h('div', { class: 'lr-t' }, `${M.kindOf(it.kind).emoji} ${M.composeTitle(it.title, it.en)}`), h('div', { class: 'small muted' }, it.why)),
      have ? h('span', { class: 'small ok' }, '✓ yours') : h('button', { class: 'btn sm', 'aria-label': `Add ${it.title}`, onClick: () => { const b = S(), { level, why, en, ...f } = it; up(s => M.addMedia(s, { ...f, ...(en ? { orig: it.title, en } : {}), lang: 'de', status: 'planned', triage: 'want' })); undoToast(`To the backlog: ${it.title}`, b); paint(); } }, '＋ Add')); }));
  paint();
  const { close } = ctx.sheet([h('h2', {}, 'Good first things in German'), h('p', { class: 'small muted' }, 'Levels are a rough guide. One is enough. German subtitles on, English ones off.'), list,
    h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn grow', onClick: () => { close(); addSheet({ status: 'doing', german: true }); } }, '＋ Something else in German'))]);
}
/** "45m" in German this week, or ''. */
export function germanWeek(s, now = new Date()) { const n = M.germanBetween(s, keyOf(M.weekStart(now)), keyOf(now)).minutes; return n ? fmtDur(Math.round(n)) : ''; }
/** On a free day: one small thing in German, one tap to log it. Quiet on shift days and once today's is done. */
export function germanCard(now = new Date(), pickId = '') {
  const s = S(), g = P.germanPick(s, now, { kinds: CZ.visibleKinds(s) }); if (!g) return null;
  const wk = germanWeek(s, now), head = h('div', { class: 'row' }, sticker('Auf Deutsch', 'cyan'), wk ? h('span', { class: 'small muted right' }, `${wk} this week`) : null);
  if (g.done) return h('div', { class: 'card decard' }, head, h('div', { class: 'small muted de-t' }, 'Today’s German is done. Schön!'));
  const m = g.media;
  if (!m) return h('div', { class: 'card decard' }, head, h('div', { class: 'row de-row' }, h('div', { class: 'grow small' }, g.any ? 'Nothing in German that fits today.' : 'A film, manga or book in German counts as study too.'), h('button', { class: 'btn', onClick: germanIdeas }, 'See ideas')));
  if (m.id === pickId) return null;   // the pick above is already in German
  const step = m.kind === 'book' ? `+${g.sitting.units} p` : STEP_L[m.kind];
  const act = m.status !== 'doing' ? h('button', { class: 'btn', onClick: () => { const b = S(); up(x => M.start(x, m.id)); undoToast(`On the shelf: ${M.shown(m)}`, b); } }, '▶ Start')
    : STEP[m.kind] ? h('button', { class: 'btn', 'aria-label': `${step} on ${M.shown(m)}`, onClick: (e) => stepOn(m.id, e.currentTarget, m.kind === 'book' ? g.sitting.units : 0) }, step) : h('button', { class: 'btn', onClick: () => finishSheet(m.id) }, '✓ Finished');
  return h('div', { class: 'card decard' }, head, h('div', { class: 'row de-row' }, h('button', { class: 'de-hit grow', type: 'button', onClick: () => ctx.openItem(m.id) }, coverEl(m, 'xs'), h('span', { class: 'grow' }, h('b', {}, M.shown(m)), h('span', { class: 'small muted' }, `${g.sitting.label}${/·/.test(g.sitting.label) ? '' : ` · ${fmtDur(g.sitting.minutes)}`}`))), act));
}
