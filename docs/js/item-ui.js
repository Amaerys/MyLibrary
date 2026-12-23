// One title up close: the item sheet (status, progress, your tier, flags, dates, earlier plays, note, quotes), the finish
// sheet (date, tier, flags, note — one tap from the shelf), adding a title (with a catalogue look-up) and editing one.
import { h, toast, keyOf, fmtDate, fromKey, fmtDur } from './util.js';
import { withSigns } from './icons.js';
import * as M from './media.js';
import * as C from './catalog.js';
import * as CV from './covers.js';
import { heardLine } from './listens-ui.js';
import { tierOf } from './tiers.js';
import { ctx, S, up, field, pick, confirmBtn, undoToast } from './bits.js';
import * as P from './picks.js';
import { coverEl, tierBadge, tierPicker, progressText, bar } from './ui.js';

const today = () => keyOf(new Date());
const dmy = (k) => k ? fmtDate(fromKey(k)) : '';
const STEPS = { show: [[1, '+1 ep'], [3, '+3']], anime: [[1, '+1 ep'], [3, '+3']], manga: [[1, '+1 ch'], [5, '+5']], book: [[10, '+10 p'], [20, '+20']], game: [[0.5, '+30 min'], [1, '+1 h'], [2, '+2 h']], album: [[1, '+1 track'], [5, '+5']] };
/** The one-tap step for each kind (a sitting's worth), used on every card. */
export const STEP = { show: 1, anime: 1, manga: 1, book: 20, game: 1, album: 1 }, STEP_L = { show: '+1 ep', anime: '+1 ep', manga: '+1 ch', book: '+20 p', game: '+1 h', album: '+1 track' };
/** One tap: move a title on, say where it is now, with Undo; the last step opens the finish sheet. */
export function stepOn(id, el = null, n = 0) {
  const m = S().media?.[id]; if (!m) return; const k = n || STEP[m.kind]; if (!k) return;
  const before = S(), r = M.logProgress(before, id, { n: k }); up(() => r.state);
  if (r.finished) return finishSheet(id);
  ctx.cheer(el); undoToast(`${M.shown(m).slice(0, 60)} · ${progressText(S().media[id]) || STEP_L[m.kind]}`, before);
}
/** "Where are you now?": the exact page, episode or chapter, one tap from the shelf (for a game: the hours just played). The keyboard is up at once; its Enter saves. */
export const canPlace = (m) => !!STEPS[m?.kind];
export function whereSheet(id) {
  const m = S().media?.[id]; if (!m || !canPlace(m)) return; const game = m.kind === 'game';
  const inp = h('input', { type: 'number', min: '0', step: game ? '0.5' : '1', inputmode: game ? 'decimal' : 'numeric', enterkeyhint: 'done', class: 'where-in', 'data-nodirty': '1', placeholder: game ? 'hours' : String(m.progress || 0), 'aria-label': game ? 'Hours played' : 'Progress now' });
  const save = () => { if (inp.value === '') return inp.focus(); close(); placeAt(id, +inp.value); };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
  const { close } = ctx.sheet([h('h2', {}, M.shown(m)), field(game ? 'Hours you just played' : { book: 'Which page are you on?', manga: 'Last chapter you read', album: 'Last track you heard' }[m.kind] || 'Last episode you watched', h('div', { class: 'row' }, inp, m.total && !game ? h('span', { class: 'muted' }, `of ${m.total}`) : null)),
    h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn primary grow', onClick: save }, 'Save'))]);
  inp.focus({ preventScroll: true });
}
/** Move a title to an exact place (a game: add hours), with Undo; the end of it opens the finish sheet. */
function placeAt(id, n) {
  const before = S(), m = before.media[id], r = M.logProgress(before, id, m.kind === 'game' ? { n } : { to: n }); if (r.state === before) return;
  up(() => r.state); if (r.finished) return finishSheet(id);
  ctx.cheer(); undoToast(`${M.shown(m).slice(0, 60)} · ${progressText(S().media[id])}`, before);
}
/** "⟦de⟧ In German": what you watch, read or play in German counts as study time. Not for albums. */
export function germanToggle(on, onChange) {
  const b = h('button', { type: 'button', class: 'flag de', title: 'Its minutes count as German study', onClick: () => { on = !on; paint(); onChange(on); } });
  const paint = () => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.replaceChildren(...withSigns(`⟦de⟧ In German${on ? ' ✓' : ''}`)); };
  paint(); return b;
}
/** The book club: when you meet, and how much to read a day until then (less on shift days, more on days off). */
export function clubLine(m, now = new Date()) {
  const p = M.clubPlan(m, now, P.dayWeight); if (!p) return '';
  return !p.left ? 'You are done in time.' : p.done ? `Today’s pages are done. ${p.left} left, ${p.days} day${p.days === 1 ? '' : 's'} to go.` : `About ${p.more} pages today: ${p.left} left, ${p.days} day${p.days === 1 ? '' : 's'} to go, less on shift days.`;
}
function clubCard(m, set) {
  const d = h('input', { type: 'date', value: m.clubOn || '', 'data-nodirty': '1', 'aria-label': 'Book club meets on', onChange: (e) => set({ clubOn: e.target.value }, e.target.value ? 'Book club date saved' : 'Book club date removed') });
  return h('details', { class: 'card club', open: !!m.clubOn }, h('summary', {}, h('b', {}, 'Book club')), h('div', { class: 'row wrap', style: { marginTop: '8px' } }, h('span', { class: 'small' }, 'We meet on'), d, m.clubOn ? h('button', { class: 'btn ghost sm', onClick: () => set({ clubOn: '' }, 'Book club date removed') }, 'Clear') : null),
    m.clubOn ? h('div', { class: 'small muted', style: { marginTop: '6px' } }, m.clubOn < today() ? 'That date has passed. Pick the next one, or clear it.' : clubLine(m) || (m.total ? '' : 'Add the page count in Edit details to get pages per day.')) : h('div', { class: 'tiny dim', style: { marginTop: '6px' } }, 'Set the date and you get pages per day, planned around your shifts.'));
}
/** Flags: ⟦heart⟧ comfort, ⟦again⟧ rewatchable, would recommend (separate from how much you enjoyed it). */
export function flagsEl(flags, onChange) {
  const f = { comfort: !!flags?.comfort, rewatch: !!flags?.rewatch, recommend: flags?.recommend || '' };
  const b = (on, label, title, fn) => h('button', { type: 'button', class: `flag ${on ? 'on' : ''}`, 'aria-pressed': String(on), title, onClick: fn }, label);
  const box = h('div', { class: 'flags' });
  const paint = () => box.replaceChildren(
    b(f.comfort, '⟦heart⟧ Comfort', 'A comfort pick: MyLibrary offers it after nights', () => { f.comfort = !f.comfort; onChange({ ...f }); paint(); }),
    b(f.rewatch, '⟦again⟧ Again-able', 'Would watch / read / play it again', () => { f.rewatch = !f.rewatch; onChange({ ...f }); paint(); }),
    h('span', { class: 'flag-rec' }, h('span', { class: 'tiny dim' }, 'Recommend?'), b(f.recommend === 'yes', '⟦yes⟧', 'Would recommend', () => { f.recommend = f.recommend === 'yes' ? '' : 'yes'; onChange({ ...f }); paint(); }), b(f.recommend === 'no', '⟦no⟧', 'Would not recommend', () => { f.recommend = f.recommend === 'no' ? '' : 'no'; onChange({ ...f }); paint(); })));
  paint(); return box;
}
const titleBlock = (m) => h('div', { class: 'it-head' }, coverEl(m, 'lg'), h('div', { class: 'grow' },
  h('h2', { class: 'it-title' }, M.shown(m)),
  m.orig && m.en ? null : m.orig && M.norm(m.orig) !== M.norm(m.title) ? h('div', { class: 'small muted' }, m.orig) : null,
  h('div', { class: 'small muted' }, [M.kindOf(m.kind).art + ' ' + M.kindOf(m.kind).one, m.year || '', m.creator].filter(Boolean).join(' · ')), m.from ? h('div', { class: 'small' }, `Recommended by ${m.from}`) : null,
  h('div', { class: 'row wrap it-st' }, h('span', { class: `stchip s-${m.status}` }, M.statusWord(m.kind, m.status)), tierBadge(m.score, { auto: m.auto, big: true, src: m.src }), progressText(m) ? h('span', { class: 'small' }, progressText(m)) : null),
  bar(m)));

/** The item sheet. */
export function openItem(id) {
  let m = S().media?.[id]; if (!m) return toast('That title is gone');
  const body = h('div', { class: 'it' }), { close } = ctx.sheet([body]);
  const set = (patch, msg) => { const before = S(); up(s => M.updateMedia(s, id, patch)); if (msg) undoToast(msg, before); paint(); };
  const paint = () => {
    m = S().media?.[id]; if (!m) { close(); return; }
    const acts = [];
    if (m.status === 'planned' || m.status === 'paused' || m.status === 'dropped') acts.push(h('button', { class: 'btn primary', onClick: () => { const b = S(); up(s => M.start(s, id)); ctx.cheer(); undoToast(`On the shelf: ${M.shown(m)}`, b); paint(); } }, m.status === 'planned' ? '⟦play⟧ Start' : '⟦play⟧ Back on the shelf'));
    if (m.status !== 'done') acts.push(h('button', { class: 'btn finish', onClick: () => { close(); finishSheet(id); } }, '✓ Finished'));
    if (m.status === 'done') acts.push(h('button', { class: 'btn', onClick: () => { const before = S(); up(s => M.again(s, id)); undoToast(`Back on the shelf for another ${m.kind === 'book' || m.kind === 'manga' ? 'read' : m.kind === 'game' ? 'play' : 'watch'}`, before); paint(); } }, '⟦again⟧ Again'));
    if (m.status === 'doing') acts.push(h('button', { class: 'btn ghost', onClick: () => set({ status: 'paused' }, 'On hold') }, '⟦pause⟧ On hold'), h('button', { class: 'btn ghost', onClick: () => set({ status: 'dropped' }, 'Dropped') }, '✕ Drop'));
    const steps = m.status === 'doing' && STEPS[m.kind] ? h('div', { class: 'card it-prog' }, h('div', { class: 'title' }, m.kind === 'game' ? 'Log a session' : 'Move it on'),
      h('div', { class: 'row wrap' }, m.kind !== 'game' ? h('button', { class: 'btn sm ghost', 'aria-label': 'One back', disabled: !(m.progress > 0), onClick: () => { const b = S(); up(s => M.stepBack(s, id)); undoToast(`One back: ${progressText(S().media[id]) || M.shown(m)}`, b); paint(); } }, '−') : null,
        ...STEPS[m.kind].map(([n, l]) => h('button', { class: 'btn sm', onClick: (e) => { const b = S(), r = M.logProgress(b, id, { n }); up(() => r.state); if (r.finished) { close(); finishSheet(id); } else { ctx.cheer(e.currentTarget); undoToast(progressText(S().media[id]) || l, b); paint(); } } }, l)),
        h('span', { class: 'grow' }), (() => { const inp = h('input', { type: 'number', min: '0', step: m.kind === 'game' ? '0.5' : '1', class: 'num', placeholder: m.kind === 'game' ? 'h' : 'to', 'aria-label': m.kind === 'game' ? 'Hours played' : 'Progress now', inputmode: m.kind === 'game' ? 'decimal' : 'numeric', enterkeyhint: 'done', 'data-nodirty': '1' });
          const log = () => { if (inp.value === '') return; const n = +inp.value; if (m.kind !== 'game' && m.total && n >= m.total) close(); placeAt(id, n); paint(); };
          inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); log(); } });
          return h('span', { class: 'row' }, inp, h('button', { class: 'btn sm', onClick: log }, 'Log')); })())) : null;
    const plays = M.finishesOf(m).filter(f => f.d || f.score);
    body.replaceChildren(titleBlock(m), h('div', { class: 'row wrap it-acts' }, ...acts), steps,
      m.check || m.hint ? h('div', { class: 'card hintc' }, m.check ? h('div', { class: 'title' }, 'To check') : null, m.hint ? h('div', { class: 'small' }, m.hint) : null, m.check ? h('div', { class: 'row wrap', style: { marginTop: '8px' } }, h('button', { class: 'btn sm primary', onClick: () => set({ check: false }, 'Checked') }, '✓ It is right'), h('button', { class: 'btn sm', onClick: () => { close(); editSheet(id); } }, '⟦pen⟧ Change it')) : null) : null,
      m.kind === 'album' ? null : h('div', { class: 'row wrap it-de' }, germanToggle(M.isGerman(m), (on) => { up(s => M.setGerman(s, id, on)); m = S().media[id]; }), h('span', { class: 'tiny dim grow' }, 'Its minutes count toward your German')),
      h('div', { class: 'card' }, h('div', { class: 'title' }, m.auto ? `Your tier (converted from ${M.SRC_NAME[m.src] || m.src}: ${m.srcRating}${m.srcScale === 5 ? '★' : `/${m.srcScale}`} — tap to set your own)` : 'Your tier'),
        tierPicker(m.score, (sc) => { up(s => M.updateMedia(s, id, { score: sc, auto: false })); m = S().media[id]; body.querySelector('.it-st')?.replaceWith(titleBlock(m).querySelector('.it-st')); }),
        h('div', { style: { marginTop: '10px' } }, flagsEl(m.flags, (f) => up(s => M.updateMedia(s, id, { flags: f }))))),
      m.kind === 'book' && m.status !== 'done' && m.status !== 'dropped' ? clubCard(m, set) : null,
      m.status === 'planned' ? h('div', { class: 'card' }, h('div', { class: 'title' }, 'In the backlog'), pick([['want', 'Want to'], ['someday', 'Someday'], ['no', 'Not for me']], m.triage, (t) => set({ triage: t }))) : null,
      h('div', { class: 'card' }, h('div', { class: 'kv' },
        ...[['Status', M.statusWord(m.kind, m.status)], m.kind === 'album' && heardLine(m.id) && ['Played', heardLine(m.id)], m.startedAt && ['Started', dmy(m.startedAt)], m.finishedAt && ['Finished', `${dmy(m.finishedAt)}${m.startedAt && m.finishedAt >= m.startedAt ? ` · took ${Math.round((fromKey(m.finishedAt) - fromKey(m.startedAt)) / 86400000) + 1} days` : ''}`],
          m.droppedAt && m.status === 'dropped' && ['Dropped', dmy(m.droppedAt)], plays.length > 1 && ['Finishes', plays.map(p => `${p.d ? dmy(p.d) : 'undated'}${p.score ? ` ${tierOf(p.score)?.id}` : ''}`).join(' · ')],
          M.minutesOf(m) && ['Time', `≈ ${fmtDur(M.minutesOf(m))}`], m.genres?.length && ['Genres', m.genres.join(', ')], m.pub && ['Public rating', `${m.pub}/10`], m.kind === 'game' && m.length && ['Length', `≈ ${m.length} h`],
          ['Added from', `${M.SRC_NAME[m.src] || m.src}${m.extId ? ` · ${m.extId}` : ''}`]].filter(Boolean).flatMap(([a, b]) => [h('b', {}, a), h('span', {}, String(b))]))),
      h('div', { class: 'card' }, h('div', { class: 'title' }, 'Note'), h('textarea', { class: 'note', rows: 3, 'data-nodirty': '1', placeholder: 'What you thought, as long as you like', value: m.review || '', onChange: (e) => { up(s => M.setNote(s, id, e.target.value)); m = S().media[id]; toast('Saved', 'ok'); } }), h('div', { class: 'tiny dim' }, 'Private. Your journal in Citrus shows it too, unless you switch MyLibrary off there.')),
      (m.kind === 'book' || m.kind === 'manga') ? quotesCard(m, paint) : null,
      h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn ghost', onClick: () => { close(); editSheet(id); } }, '⟦pen⟧ Edit details'), h('button', { class: 'btn ghost', onClick: () => coverSheet(id) }, '⟦picture⟧ Cover'), h('span', { class: 'grow' }),
        confirmBtn('Delete', () => { const before = S(); up(s => M.deleteMedia(s, id)); close(); undoToast(`Deleted ${M.shown(m)}`, before); })));
  };
  paint();
  const again = () => { if (body.isConnected) paint(); else document.removeEventListener('mylibrary-undone', again); };
  document.addEventListener('mylibrary-undone', again);   // Undo while this sheet is open shows here too
}
function quotesCard(m, again) {
  const inp = h('textarea', { rows: 2, placeholder: 'A line worth keeping', 'data-nodirty': '1', 'aria-label': 'Quote' });
  return h('div', { class: 'card' }, h('div', { class: 'title' }, `Quotes${m.quotes?.length ? ` (${m.quotes.length})` : ''}`),
    ...(m.quotes || []).slice().reverse().slice(0, 12).map(q => h('div', { class: 'quote' }, h('div', { class: 'small' }, `“${q.t}”`), h('div', { class: 'tiny dim' }, [q.p ? `p. ${q.p}` : '', dmy(q.d)].filter(Boolean).join(' · '), h('button', { class: 'btn sm ghost', 'aria-label': 'Remove quote', onClick: () => { const b = S(); up(s => M.removeQuote(s, m.id, q.id)); undoToast('Quote removed', b); again(); } }, '✕')))),
    inp, h('button', { class: 'btn sm', style: { marginTop: '6px' }, onClick: () => { if (!inp.value.trim()) return; up(s => M.addQuote(s, m.id, { text: inp.value, page: m.progress || 0 })); again(); } }, '＋ Keep it'));
}

/** Pick a cover: every candidate the catalogues offer, your own address, or back to the sticker. */
export function coverSheet(id) {
  const m = S().media?.[id]; if (!m) return;
  const grid = h('div', { class: 'cv-pick' }, h('div', { class: 'tiny dim' }, navigator.onLine ? 'Looking in the catalogues…' : 'Offline: connect to look for covers.'));
  const url = h('input', { type: 'url', placeholder: 'Or paste an image address (https://…)', 'aria-label': 'Cover image address', value: m.cover || '' });
  const set = (u) => { const before = S(); up(s => M.updateMedia(s, id, { cover: u, coverTried: u ? keyOf(new Date()) : CV.KEEP_STICKER })); close(); undoToast(u ? 'Cover saved' : 'Back to the sticker', before); };
  const { close } = ctx.sheet([h('h2', {}, `Cover for ${M.shown(m)}`), h('div', { class: 'tiny dim' }, 'Only the address is saved; the picture loads from the site.'), grid, field('', url),
    h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn primary', onClick: () => { const u = url.value.trim(); if (u && !/^https:\/\//.test(u)) return toast('An https:// address, please', 'err'); set(u); } }, 'Use this address'), m.cover ? h('button', { class: 'btn ghost', onClick: () => set('') }, 'Use the sticker') : null)]);
  if (navigator.onLine) CV.candidates(m).then(list => { if (!list.length) { grid.replaceChildren(h('div', { class: 'tiny dim' }, 'Nothing found. Check the title and year in Edit details, or paste an address.')); return; }
    grid.replaceChildren(...list.map(c => { const b = h('button', { type: 'button', class: `cv-opt ${c.url === m.cover ? 'on' : ''}`, title: `${c.from}${c.note ? `: ${c.note}` : ''}`, onClick: () => set(c.url) }, h('img', { src: c.url, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onError: () => b.remove() }), h('small', {}, c.from)); return b; })); }).catch(() => grid.replaceChildren(h('div', { class: 'tiny dim' }, 'The catalogues did not answer.')));
}

/** Finishing: date (today), your tier, flags, a note. */
export function finishSheet(id) {
  const m = S().media?.[id]; if (!m) return;
  let score = m.auto ? 0 : m.score || 0, flags = { ...(m.flags || {}) };
  const date = h('input', { type: 'date', value: today(), max: today(), 'aria-label': 'Finished on' });
  const note = h('textarea', { rows: 3, placeholder: 'What stayed with you (optional, as long as you like)', value: m.review || '', 'aria-label': 'Note' });
  const again = (m.plays || []).length;
  const { close } = ctx.sheet([h('div', { class: 'fin-head' }, coverEl(m, 'md'), h('div', {}, h('div', { class: 'stk t-lime' }, again ? 'Finished again!' : 'Finished!'), h('h2', {}, M.shown(m)), m.startedAt ? h('div', { class: 'tiny dim' }, `Started ${dmy(m.startedAt)}`) : null)),
    field('Finished on', date),
    field(m.auto ? `Your tier (it had ${tierOf(m.score)?.id || '—'} from ${M.SRC_NAME[m.src] || m.src})` : 'Your tier', tierPicker(score, (v) => { score = v; })),
    field('', flagsEl(flags, (f) => { flags = f; })),
    field('Note', note),
    h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn primary grow', onClick: (e) => {
      const before = S(); up(s => M.finish(s, id, { date: date.value || today(), score: score || (m.auto ? m.score : 0), flags, review: note.value }));
      if (score) up(s => M.updateMedia(s, id, { auto: false }));
      ctx.cheer(e.currentTarget, true); close(); undoToast(`✓ ${M.shown(m)}${score ? ` · ${tierOf(score)?.id}` : ''}`, before);
    } }, 'Save'), h('button', { class: 'btn ghost', onClick: () => close() }, 'Cancel'))]);
}

const ADD_KIND = 'sudachi.addkind';   // the kind you added last, on this device: the next one is usually the same
const lastKind = () => { try { const k = localStorage.getItem(ADD_KIND); return M.KINDS.some(x => x.id === k) ? k : ''; } catch { return ''; } };
/** Add a title: kind, title (with a catalogue look-up), where it goes. prefill: {kind, status, title} */
export function addSheet(prefill = {}) {
  let kind = prefill.kind || lastKind() || 'movie', status = prefill.status || 'planned', score = 0, chosen = null, timer = null;
  const base = prefill.ids || null;   // what a shared link already said (Steam app id, IMDb id, MAL id…): kept unless you pick a look-up result
  const title = h('input', { type: 'text', placeholder: 'Title', value: prefill.title || '', 'aria-label': 'Title', autocomplete: 'off', enterkeyhint: 'done' });
  const creator = h('input', { type: 'text', placeholder: 'Author / director / studio / artist (optional)', 'aria-label': 'Creator' });
  const total = h('input', { type: 'number', min: '0', placeholder: 'Episodes / pages / chapters / tracks', 'aria-label': 'Total', class: 'num' });
  const results = h('div', { class: 'lookup' }), tierBox = h('div', {});
  const look = () => { clearTimeout(timer); const q = title.value.trim(); chosen = null; if (q.length < 3 || !navigator.onLine) { results.replaceChildren(); return; }
    timer = setTimeout(async () => { results.replaceChildren(h('div', { class: 'tiny dim' }, 'Looking it up…')); try { const list = await C.searchAny(q, kind); if (title.value.trim() !== q) return;
      results.replaceChildren(...list.slice(0, 6).map(it => h('button', { type: 'button', class: 'lk', onClick: () => { chosen = it; title.value = it.orig && it.title !== it.orig ? M.composeTitle(it.orig, it.title) : it.title; if (it.creator) creator.value = it.creator; if (it.total) total.value = it.total; results.replaceChildren(h('div', { class: 'tiny ok' }, `✓ ${it.title}${it.year ? ` (${it.year})` : ''}`)); } },
        it.cover ? h('img', { src: it.cover, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : h('span', { class: 'lk-e' }, M.kindOf(kind).art), h('span', { class: 'grow' }, h('b', {}, it.title), h('small', {}, [it.year || '', it.creator, it.note].filter(Boolean).join(' · '))))));
      if (!list.length) results.replaceChildren(h('div', { class: 'tiny dim' }, 'Nothing found online. You can still add it.'));
    } catch { results.replaceChildren(h('div', { class: 'tiny dim' }, 'The catalogue did not answer. You can still add it.')); } }, 450); };
  title.addEventListener('input', look);
  let german = prefill.german ? true : null;   // null: not said, so a title that says "in German" decides
  const deBox = h('div', { class: 'row wrap it-de' }), paintDe = () => deBox.replaceChildren(kind === 'album' ? null : germanToggle(german ?? M.isGerman({ kind, title: title.value }), (on) => { german = on; }));
  title.addEventListener('input', () => { if (german === null) paintDe(); });
  const paintTier = () => tierBox.replaceChildren(status === 'done' ? field('Your tier', tierPicker(score, (v) => { score = v; })) : null);
  const save = () => {
    const t = title.value.trim(); if (!t) return toast('A title first', 'err');
    const from = chosen || base || {};
    const f = { ...from, kind, title: t, creator: creator.value.trim() || from.creator || '', total: +total.value || from.total || 0, status, score, src: from.src && from.src !== 'wikidata' ? from.src : 'manual', extId: from.src && from.src !== 'wikidata' ? from.extId : '', triage: status === 'planned' ? 'want' : '', lang: german === null ? '' : german ? 'de' : 'other' };
    if (chosen?.orig && chosen.title !== chosen.orig) { f.orig = chosen.orig; f.en = chosen.title; f.title = chosen.orig; }
    const dup = M.findMedia(S(), f); if (dup) { close(); toast(`Already in your library: ${M.shown(dup)}`); ctx.openItem(dup.id); return; }
    try { localStorage.setItem(ADD_KIND, kind); } catch {}
    const before = S(); up(s => M.addMedia(s, f)); close(); undoToast(`Added ${t}`, before);
  };
  if (prefill.creator) creator.value = prefill.creator;
  const { close, box } = ctx.sheet([h('h2', {}, 'Add a title'), prefill.from ? h('div', { class: 'tiny dim' }, `Shared from ${prefill.from}: nothing is saved until you tap Add.`) : null,
    field('Kind', pick(M.KINDS.map(k => [k.id, `${k.art} ${k.name}`, k.color]), kind, (v) => { kind = v; look(); paintDe(); }, 'one-line')),
    field('Title', title, results), deBox,
    field('Where it goes', pick([['planned', 'Backlog'], ['doing', 'On the shelf'], ['done', 'Finished']], status, (v) => { status = v; paintTier(); })),
    tierBox, h('details', { class: 'adv' }, h('summary', { class: 'small' }, 'More details'), field('', creator), field('', total)),
    h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn primary grow', onClick: save }, 'Add'), h('button', { class: 'btn ghost', onClick: () => close() }, 'Cancel'))]);
  title.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
  paintTier(); paintDe(); if (prefill.title) look(); else title.focus({ preventScroll: true });   // straight to typing: the only thing it needs
  box.querySelector('.one-line .active')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}

/** Edit a title's details. */
export function editSheet(id) {
  const m = S().media?.[id]; if (!m) return;
  const inp = (k, label, type = 'text', extra = {}) => h('input', { type, value: m[k] ?? '', 'aria-label': label, ...extra });
  const f = { from: inp('from', 'Recommended by', 'text', { maxlength: '60' }), hint: inp('hint', 'Remark', 'text', { maxlength: '300' }), title: inp('title', 'Title'), orig: inp('orig', 'Original title'), en: inp('en', 'English title'), creator: inp('creator', 'Creator'), year: inp('year', 'Year', 'number'), total: inp('total', 'Total', 'number'), runtime: inp('runtime', 'Minutes', 'number'), length: inp('length', 'Hours to finish', 'number'), cover: inp('cover', 'Cover image address', 'url'), genres: h('input', { type: 'text', value: (m.genres || []).join(', '), 'aria-label': 'Genres' }), startedAt: inp('startedAt', 'Started', 'date'), finishedAt: inp('finishedAt', 'Finished', 'date') };
  let kind = m.kind, status = m.status;
  const { close } = ctx.sheet([h('h2', {}, 'Edit details'),
    field('Kind', pick(M.KINDS.map(k => [k.id, `${k.art} ${k.name}`, k.color]), kind, (v) => { kind = v; })),
    field('Status', pick(Object.entries(M.STATUS), status, (v) => { status = v; })),
    field('Title', f.title), h('div', { class: 'grid2' }, field('Original-language title', f.orig), field('English title', f.en)), h('div', { class: 'tiny dim' }, 'With both, MyLibrary shows “Original (English)”.'),
    field('By', f.creator), h('div', { class: 'grid2' }, field('Year', f.year), field(m.kind === 'game' ? 'Hours played (Steam fills it)' : m.kind === 'album' ? 'Tracks' : 'Episodes / pages / chapters', f.total)),
    h('div', { class: 'grid2' }, field(m.kind === 'movie' || m.kind === 'album' ? 'Running time (min)' : 'Minutes per episode', f.runtime), field('Hours to finish (games)', f.length)),
    h('div', { class: 'grid2' }, field('Started', f.startedAt), field('Finished', f.finishedAt)),
    h('div', { class: 'grid2' }, field('Recommended by', f.from), field('Remark', f.hint)), field('Genres (comma between)', f.genres), field('Cover image address', f.cover),
    h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn primary grow', onClick: () => {
      if (!f.title.value.trim()) return toast('A title is needed', 'err');
      const patch = { ...(f.from.value.trim() !== (m.from || '') ? { from: f.from.value.trim() } : {}), ...(f.hint.value.trim() !== (m.hint || '') ? { hint: f.hint.value.trim() } : {}), ...(m.check ? { check: false } : {}), kind, status, title: f.title.value.trim(), orig: f.orig.value.trim(), en: f.en.value.trim(), creator: f.creator.value.trim(), year: +f.year.value || 0, total: +f.total.value || 0, runtime: +f.runtime.value || 0, length: +f.length.value || 0, cover: f.cover.value.trim(), genres: f.genres.value.split(',').map(x => x.trim()).filter(Boolean).slice(0, 8), startedAt: f.startedAt.value, finishedAt: f.finishedAt.value };
      const before = S(); up(s => M.updateMedia(s, id, patch)); close(); undoToast('Saved', before);
    } }, 'Save'), h('button', { class: 'btn ghost', onClick: () => close() }, 'Cancel'))]);
}

/** A quick "what did you finish?" for the log button: pick from the shelf or add a new finished title. */
export function logSheet() {
  const shelf = M.nowPlaying(S());
  const { close } = ctx.sheet([h('h2', {}, 'Log something'),
    shelf.length ? h('div', { class: 'small muted' }, 'From the shelf:') : null,
    h('div', { class: 'list' }, ...shelf.slice(0, 10).map(m => h('div', { class: 'lrow static' }, coverEl(m, 'sm'), h('div', { class: 'grow' }, h('div', { class: 'lr-t' }, M.shown(m)), h('div', { class: 'lr-m' }, progressText(m) || M.statusWord(m.kind, m.status))),
      STEPS[m.kind] ? h('button', { class: 'btn sm', onClick: (e) => { const row = e.currentTarget.closest('.lrow'), last = m.total && m.kind !== 'game' && (S().media[m.id]?.progress || 0) + STEP[m.kind] >= m.total; if (last) close(); stepOn(m.id, e.currentTarget); const now = S().media[m.id]; if (now) row.querySelector('.lr-m').textContent = progressText(now); } }, STEP_L[m.kind]) : null,
      h('button', { class: 'btn sm finish', onClick: () => { close(); finishSheet(m.id); } }, '✓')))),
    h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn primary grow', onClick: () => { close(); ctx.add('', 'done'); } }, '＋ Finished something'), h('button', { class: 'btn', onClick: () => { close(); ctx.add('', 'doing'); } }, '⟦play⟧ Started one'))]);
}
