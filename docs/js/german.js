// German through what you already enjoy: the Deutsch tab (titles for your level, close to what you score highly) and the small card
// on free days. The list is fixed (german-list.js), the choosing is german-picks.js: no network, no AI.
import { h, fmtDur, keyOf } from './util.js';
import * as M from './media.js';
import * as P from './picks.js';
import * as CZ from './custom.js';
import * as GP from './german-picks.js';
import * as CV from './covers.js';
import { ctx, S, up, undoToast, help } from './bits.js';
import { coverEl, sticker, posterCard, row, kindChips, empty, progressText } from './ui.js';
import { stepOn, finishSheet, STEP, STEP_L, addSheet } from './item-ui.js';

let LIST = null, loading = null;
/** The list is only read when something needs it (95 KB, kept offline like every other file); the screen draws again when it is there. */
function list() { if (!LIST && !loading) loading = import('./german-list.js').then(m => { LIST = m.LIST; ctx.render(); }).catch(() => { loading = null; }); return LIST || []; }
const KEY = 'sudachi.german';   // how you left the screen, on this device
const rt = { kind: '', only: '', more: {}, open: {}, ...(() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } })() };
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ kind: rt.kind, only: rt.only, open: rt.open })); } catch {} };
export const myLevel = () => GP.levelOf(S(), ctx.germanHub?.());

const WORD = { free: 'free', sub: 'subscription', buy: 'to buy' };
/** Where to get it: a link when there is an address, and an honest word when it is tied to a country. */
const whereEl = (w) => { const label = [w.at, w.cost === 'free' ? 'free' : '', w.in === 'dach' ? 'DE, AT, CH only' : w.in === 'varies' ? 'by country' : ''].filter(Boolean).join(' · '), tip = [WORD[w.cost], w.in === 'dach' ? 'Only in Germany, Austria and Switzerland' : w.in === 'varies' ? 'What is offered depends on your country' : 'Opens anywhere', w.note].filter(Boolean).join('. ');
  return w.url ? h('a', { class: `de-w w-${w.in}`, href: w.url, target: '_blank', rel: 'noopener', title: tip }, label, ' ↗') : h('span', { class: `de-w w-${w.in}`, title: tip }, label); };
const VOICE = { dub: 'German voices', text: 'German text', edition: '', original: '' };
/** Pictures for the suggestions, while you are online: looked up a few at a time and remembered on this device. */
const COVERS = 'sudachi.german.covers'; let pics = null, picBusy = false, picN = 0;
const picOf = (id) => { pics ||= (() => { try { return JSON.parse(localStorage.getItem(COVERS) || '{}'); } catch { return {}; } })(); return /^https:/.test(pics[id] || '') ? pics[id] : ''; };
/** Its picture: Steam's own art, else a catalogue's, but a Wikipedia picture only when the article is about this very title (not its author or actor). */
async function picFor(it) {
  const app = it.where.map(w => /store\.steampowered\.com\/app\/(\d+)/.exec(w.url || '')?.[1]).find(Boolean); if (app) { const u = `https://cdn.cloudflare.steamstatic.com/steam/apps/${app}/library_600x900.jpg`; if (await CV.loads(u)) return u; }
  const nm = [it.title, it.en].filter(Boolean).map(M.norm), japanese = it.kind === 'anime' || it.kind === 'manga' && !!it.orig;
  for (const c of await CV.candidates({ ...it, title: japanese ? it.orig || it.title : it.title, orig: '', src: '', extId: '' })) { if (c.from === 'Wikipedia' && !nm.some(n => M.norm(c.note).startsWith(n)) || c.from === 'AniList' && !japanese) continue; if (await CV.loads(c.url)) return c.url; }
  return '';
}
async function fetchPics(items) {
  if (picBusy || !navigator.onLine || !CZ.custom(S()).look.covers) return; const want = items.filter(it => !(it.id in (pics || {}))).slice(0, 8); if (!want.length || picN > 60) return;
  picBusy = true; let got = 0;
  for (const it of want) { picN++; let url = ''; try { url = await picFor(it); } catch { break; } if (url) { pics[it.id] = url; got++; } else pics[it.id] = keyOf(new Date()); }
  try { localStorage.setItem(COVERS, JSON.stringify(pics)); } catch {} picBusy = false;
  if (got && document.documentElement.dataset.view === 'german' && !document.querySelector('.sheet-bg')) ctx.render();
}
const add = (x, status) => { const b = S(); if (x.know && x.know.kind === x.it.kind) { up(s => GP.againInGerman(s, x.know.id, keyOf(new Date()))); return undoToast(`On the shelf, in German this time: ${x.it.title}`, b); }
  const own = M.findMedia(S(), { kind: x.it.kind, title: x.it.title }) || (x.it.en && M.findMedia(S(), { kind: x.it.kind, title: x.it.en }));
  if (own) up(s => M.updateMedia(s, own.id, { lang: 'de', ...(status === 'doing' ? { status } : {}) })); else up(s => M.addMedia(s, { ...GP.toRecord(x.it), status, cover: picOf(x.it.id) }));
  undoToast(`${status === 'doing' ? 'On the shelf' : 'To the backlog'}: ${x.it.title}`, b); };
/** One suggestion: what it is, why it suits you, where it is, and one tap to take it. */
function card(x) {
  const it = x.it, k = M.kindOf(it.kind), size = it.kind === 'movie' ? fmtDur(it.runtime || 0) : it.kind === 'game' ? (it.length ? `about ${it.length} h` : '') : it.kind === 'book' ? (it.total ? `${it.total} pages` : '') : it.kind === 'album' ? [it.total && `${it.total} tracks`, it.runtime && `${it.runtime} min`].filter(Boolean).join(', ') : it.kind === 'manga' ? (it.total ? `${it.total} chapters` : '') : it.total && it.runtime ? `${it.total} × ${it.runtime} min` : '';
  const again = x.know && x.know.kind === it.kind;
  return h('div', { class: 'de-c', 'data-id': it.id },
    coverEl({ id: it.id, kind: it.kind, title: it.title, cover: picOf(it.id) }, 'sm'),
    h('div', { class: 'grow' },
      h('div', { class: 'de-h' }, h('span', { class: `de-lv l-${it.level}` }, it.level), h('b', { class: 'de-t' }, it.title)),
      h('div', { class: 'tiny dim' }, [`${k.art} ${it.en && M.norm(it.en) !== M.norm(it.title) ? it.en : it.creator || k.one}`, it.year || '', size === '0m' ? '' : size, VOICE[it.de]].filter(Boolean).join(' · ')),
      h('div', { class: 'small de-why' }, it.why),
      x.because ? h('div', { class: 'de-be tiny' }, x.because) : null,
      h('div', { class: 'de-ws' }, ...it.where.map(whereEl)),
      x.mine ? h('div', { class: 'row wrap de-a' }, h('button', { class: 'btn sm ghost', onClick: () => ctx.openItem(x.mine.id) }, `✓ yours: ${M.statusWord(x.mine.kind, x.mine.status).toLowerCase()}`))
        : h('div', { class: 'row wrap de-a' }, h('button', { class: 'btn sm primary', 'aria-label': `${again ? 'Again in German' : 'Start'}: ${it.title}`, onClick: () => add(x, 'doing') }, again ? '⟦again⟧ Again, in German' : '⟦play⟧ Start'),
          again ? null : h('button', { class: 'btn sm', 'aria-label': `To the backlog: ${it.title}`, onClick: () => add(x, 'planned') }, '＋ Backlog'),
          h('button', { class: 'btn sm ghost', 'aria-label': `Not for me: ${it.title}`, title: 'Not for me', onClick: () => { const b = S(); up(s => M.dismissSuggestion(s, `de:${it.id}`)); undoToast(`Hidden: ${it.title}`, b); } }, '✕'))));
}
function section(id, title, items, n = 6) {
  if (!items.length) return null; const show = rt.more[id] ? items : items.slice(0, n);
  return h('section', { class: 'de-sec' }, h('div', { class: 'rs-head' }, h('h2', {}, title), h('span', { class: 'tiny dim' }, String(items.length))), h('div', { class: 'de-list' }, ...show.map(x => card(x))),
    items.length > show.length ? h('button', { class: 'btn more-btn', onClick: () => { rt.more[id] = true; ctx.render(); } }, `Show ${items.length - show.length} more`) : null);
}
/** The Deutsch tab: your level, what you are on in German, and what suits you next. */
export function renderGerman() {
  const s = S(), now = new Date(), L = myLevel(), i = GP.LEVELS.indexOf(L.level), all = GP.forYou(s, { level: L.level, kind: rt.kind, only: rt.only, kinds: CZ.visibleKinds(s) }, list()), fresh = all.filter(x => !x.mine);
  const set = (p) => { Object.assign(rt, p); keep(); ctx.render(); }, wk = germanWeek(s, now), mine = M.nowPlaying(s).filter(M.isGerman);
  const [q, qt] = help(L.from === 'yuzu' ? 'It moves up with your German deck in Yuzu. Tap a level to set it yourself.' : L.from === 'you' ? 'You set this level. Move it up when the titles here feel easy, or tap it again to follow your German deck in Yuzu.' : 'Everyone starts at A1. Tap a level to change it. When you study a German deck in Yuzu and both apps use Google Drive, it follows that deck by itself.', 'About your level');
  const [w, wt] = help(['Titles were checked on 23/12/2026. ', h('b', {}, 'By country'), ': the shop or service offers different things in each country, so look for German in its sound or language list first. On Netflix, setting your profile language to Deutsch often brings German audio up. ', h('b', {}, 'Again, in German'), ' keeps your first time and starts counting German from today.'], 'About these titles');
  const known = fresh.filter(x => x.know && x.step <= 2), at0 = fresh.filter(x => !known.includes(x) && x.step === 0), up1 = fresh.filter(x => !known.includes(x) && x.step === 1), down = fresh.filter(x => !known.includes(x) && x.step === -1), first = GP.mixed(at0, 6), rest = at0.filter(x => !first.includes(x));
  setTimeout(() => fetchPics([...known.slice(0, 6), ...first].map(x => x.it)), 400);
  const fold = (id, title, items) => items.length ? h('details', { class: 'td-more', open: rt.open[id] || null, onToggle: (e) => { if (!!rt.open[id] !== e.currentTarget.open) { rt.open[id] = e.currentTarget.open; keep(); } } }, h('summary', {}, h('span', {}, title), h('span', { class: 'tiny dim' }, String(items.length))), h('div', { class: 'de-list' }, ...items.slice(0, rt.more[id] ? 200 : 12).map(x => card(x))), items.length > 12 && !rt.more[id] ? h('button', { class: 'btn more-btn', onClick: () => { rt.more[id] = true; ctx.render(); } }, `Show ${items.length - 12} more`) : null) : null;
  return [h('div', { class: 'lib-head' }, h('h1', {}, 'Deutsch'), wk ? sticker(`${wk} this week`, 'cyan') : null, h('span', { class: 'right' }, w)), wt,
    h('div', { class: 'card de-level' }, h('div', { class: 'row' }, h('b', {}, `Your level: ${L.level}`), h('span', { class: 'tiny dim grow' }, L.from === 'yuzu' ? `from Yuzu${L.pct ? ` · ${L.pct}% through` : ''}` : GP.LEVEL_SAYS[L.level]), q), qt,
      h('div', { class: 'de-steps', role: 'radiogroup', 'aria-label': 'Your German level' }, ...GP.LEVELS.map((l, j) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(l === L.level), class: `de-st l-${l} ${j < i ? 'past' : j === i ? 'on' : ''}`, onClick: () => { const b = S(); if (l === L.level && L.from === 'you') { up(x => GP.setLevel(x, '')); return undoToast('Level: automatic', b); } up(x => GP.setLevel(x, l)); undoToast(`Level ${l}: ${GP.LEVEL_SAYS[l]}`, b); } }, l)))),
    mine.length ? row('On now', mine.map(m => posterCard(m, { sub: progressText(m) || M.statusWord(m.kind, m.status) })), {}) : null,
    kindChips(rt.kind, (k) => set({ kind: k })),
    h('div', { class: 'kchips de-only', role: 'group', 'aria-label': 'Where' }, ...[['', 'Any place'], ['free', 'Free'], ['anywhere', 'Opens anywhere']].map(([v, l]) => h('button', { class: `kc ${rt.only === v ? 'on' : ''}`, 'aria-pressed': String(rt.only === v), onClick: () => set({ only: v }) }, l))),
    !LIST ? h('div', { class: 'small muted' }, 'Getting the list…') : null,
    section('known', 'Stories you already know', known, 4), section('now', 'Right for you now', first, 6),
    fold('rest', `More at ${L.level}`, rest), fold('up', `A little harder: ${GP.LEVELS[i + 1] || ''}`, up1), fold('down', `Easier: ${GP.LEVELS[i - 1] || ''}`, down),
    LIST && !fresh.length ? empty('Nothing left with these choices. Try another kind or place.') : null,
    h('button', { class: 'btn ghost more-btn', onClick: () => addSheet({ status: 'doing', german: true }) }, '＋ Something else in German')];
}
/** "45m" in German this week, or ''. */
export function germanWeek(s, now = new Date()) { const n = M.germanBetween(s, keyOf(M.weekStart(now)), keyOf(now)).minutes; return n ? fmtDur(Math.round(n)) : ''; }
/** On a free day: one small thing in German, one tap to log it. Quiet on shift days and once today's is done. */
export function germanCard(now = new Date(), pickId = '') {
  const s = S(), g = P.germanPick(s, now, { kinds: CZ.visibleKinds(s) }); if (!g) return null;
  const wk = germanWeek(s, now), head = h('div', { class: 'row' }, sticker('Auf Deutsch', 'cyan'), wk ? h('span', { class: 'small muted right' }, `${wk} this week`) : null);
  if (g.done) return h('div', { class: 'card decard' }, head, h('div', { class: 'small muted de-t' }, 'Today’s German is done. Schön!'));
  const m = g.media;
  if (!m) {   // nothing of yours in German yet: the best fit for your level, one tap to take it
    const L = myLevel(), all = GP.forYou(s, { level: L.level, kinds: CZ.visibleKinds(s) }, list()).filter(x => !x.mine && (x.step === 0 || x.know && x.step <= 1)), x = GP.mixed(all, 6)[now.getDate() % 6 % Math.max(1, Math.min(6, all.length))];
    const more = h('button', { class: 'btn sm ghost', onClick: () => ctx.go('german') }, 'More for you');
    if (!x) return h('div', { class: 'card decard' }, head, h('div', { class: 'row de-row' }, h('div', { class: 'grow small' }, 'Titles in German for your level.'), more));
    return h('div', { class: 'card decard' }, head, card(x), h('div', { class: 'row de-more' }, more));
  }
  if (m.id === pickId) return null;   // the pick above is already in German
  const step = m.kind === 'book' ? `+${g.sitting.units} p` : STEP_L[m.kind];
  const act = m.status !== 'doing' ? h('button', { class: 'btn', onClick: () => { const b = S(); up(x => M.start(x, m.id)); undoToast(`On the shelf: ${M.shown(m)}`, b); } }, '⟦play⟧ Start')
    : STEP[m.kind] ? h('button', { class: 'btn', 'aria-label': `${step} on ${M.shown(m)}`, onClick: (e) => stepOn(m.id, e.currentTarget, m.kind === 'book' ? g.sitting.units : 0) }, step) : h('button', { class: 'btn', onClick: () => finishSheet(m.id) }, '✓ Finished');
  return h('div', { class: 'card decard' }, head, h('div', { class: 'row de-row' }, h('button', { class: 'de-hit grow', type: 'button', onClick: () => ctx.openItem(m.id) }, coverEl(m, 'xs'), h('span', { class: 'grow' }, h('b', {}, M.shown(m)), h('span', { class: 'small muted' }, `${g.sitting.label}${/·/.test(g.sitting.label) ? '' : ` · ${fmtDur(g.sitting.minutes)}`}`))), act));
}
