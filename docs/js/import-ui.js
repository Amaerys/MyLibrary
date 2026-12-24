// Bringing lists in: Citrus's Library (once), IMDb (rated, watchlist, a dropped list), Goodreads, Simkl (backup .zip), MyAnimeList (straight from
// your public list through the relay, or the export file), Steam (through the relay, or a pasted games list). Every import
// shows what it will do before anything is saved, and has Undo. Ratings from these sites become tiers by percentile.
import { h, toast, keyOf, fmtDate, fromKey } from './util.js';
import * as M from './media.js';
import * as RL from './relay.js';
import * as CH from './chosen.js';
import * as IB from './inbox.js';
import { ctx, S, up, field, pick, undoToast, plural } from './bits.js';

const relayUrl = () => S().meta?.relay || '';
const SOURCES = [
  ['chosen', '⟦two⟧', 'Titles you chose', 'The file mylibrary.json'],
  ['citrus', '⟦citrus⟧', 'Citrus', 'Your Library from Citrus Maxima, once'],
  ['imdb', '⟦movie⟧', 'IMDb', 'Ratings, watchlist or a dropped list (.csv)'],
  ['goodreads', '⟦book⟧', 'Goodreads', 'Library export (.csv)'],
  ['mal', '⟦anime⟧', 'MyAnimeList', 'Your public list, or the export (.xml / .xml.gz)'],
  ['rym', '⟦album⟧', 'RateYourMusic', 'Your rated albums (.csv)'],
  ['simkl', '⟦show⟧', 'Simkl', 'Shows, anime and films: the free backup (.zip)'],
  ['steam', '⟦game⟧', 'Steam', 'Games, hours played, achievements'],
];
export function importSheet(which = '') {
  if (which) return sourceSheet(which);
  const { close } = ctx.sheet([h('h2', {}, 'Import'), h('div', { class: 'small muted' }, 'Bring your lists in. Nothing is saved until you see what it will do, and every import can be undone. Ratings from other sites become your tiers by percentile (Settings › Your scale).'),
    h('div', { class: 'srcs' }, ...SOURCES.map(([id, e, name, sub]) => h('button', { class: 'src', onClick: () => { close(); if (id === 'citrus') ctx.migrateNow(); else if (id === 'chosen') chosenFile(); else sourceSheet(id); } }, h('span', { class: 'src-e' }, e), h('b', {}, name), h('small', {}, sub)))), IB.inboxButton('btn', () => close())]);
}
/** Picks from Claude (inbox.js). A title you had already only learns who recommended it. */
export const inboxPart = {
  look(f, s, mark) { const r = CH.readChosen(f); return r.error ? null : { title: r.title, ready: r.items.filter(i => IB.isNew(mark, i.id, CH.fateOf(s, i))), ask: [], names: 0 }; },
  put(s, ready, f) { const ids = new Set(ready.map(i => i.id)); return CH.addChosen(s, CH.readChosen(f).items.filter(i => ids.has(i.id) || CH.fateOf(s, i) === 'here')).state; }, see: (f) => chosenSheet(f),
};
/** One file of chosen titles: every title with a tick, then in together, with Undo. */
function chosenFile() { const inp = h('input', { type: 'file', style: { display: 'none' }, onChange: async (e) => { const f = e.target.files[0]; inp.remove(); if (f) chosenSheet(await f.text()); } }); document.body.append(inp); inp.click(); }
export function chosenSheet(raw) {
  const r = CH.readChosen(raw); if (r.error) return toast(r.error, 'err');
  const fate = new Map(r.items.map(i => [i.id, CH.fateOf(S(), i)])), on = new Set(r.items.filter(i => fate.get(i.id) === 'new') .map(i => i.id)); if (!on.size && r.items.every(i => fate.get(i.id) === 'gone')) for (const i of r.items) on.add(i.id);   // taken back with Undo: offered again
  const go = h('button', { class: 'btn primary grow', onClick: () => { const b = S(), x = CH.addChosen(b, r.items.filter(i => on.has(i.id) || fate.get(i.id) === 'here')); up(() => x.state); close(); ctx.cheer(); undoToast(`${plural(x.added, 'title')} added${x.named ? ` · ${x.named} you had now say who recommended them` : ''}`, b); } });
  const say = () => { go.textContent = on.size ? `Add ${plural(on.size, 'title')}` : 'Done'; }, row = (i) => { const here = fate.get(i.id) === 'here'; return h('label', { class: 'lrow static chz' }, h('input', { type: 'checkbox', checked: on.has(i.id), disabled: here, 'aria-label': i.title, onChange: (e) => { e.target.checked ? on.add(i.id) : on.delete(i.id); say(); } }), h('span', { class: 'grow' }, h('span', { class: 'lr-t' }, i.title), h('span', { class: 'lr-m' }, [`${M.kindOf(i.kind).art} ${M.statusWord(i.kind, i.status)}`, i.from && `from ${i.from}`, here && 'already here', fate.get(i.id) === 'gone' && 'you removed it'].filter(Boolean).join(' · ')))); };
  const { close } = ctx.sheet([h('h2', {}, r.title || 'Titles you chose'), h('div', { class: 'list' }, ...r.items.map(row)), h('div', { class: 'row wrap sh-foot' }, go, h('button', { class: 'btn ghost', onClick: () => close() }, 'Cancel'))]); say();
}
// Android's file picker goes by type, not by name, and a .csv often arrives as Excel or plain text: accept those too, or the file is greyed out
const CSV = '.csv,.txt,text/csv,text/comma-separated-values,application/csv,application/vnd.ms-excel,text/plain';
const fileBtn = (accept, label, onText) => { const inp = h('input', { type: 'file', accept, style: { display: 'none' }, onChange: async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const text = /\.gz$/i.test(f.name) ? await RL.gunzipText(f) : await f.text(); onText(text, f.name); } catch (err) { toast(err.message, 'err'); } } }); return h('span', {}, inp, h('button', { class: 'btn primary', onClick: () => inp.click() }, label)); };
/** Simkl's backup: a .zip of JSON files (the shows, anime and films lists may be one file or several), a .json, or the Pro .csv. */
function simklBtn() {
  const inp = h('input', { type: 'file', accept: '.zip,.json,.csv,application/zip,application/x-zip-compressed,application/vnd.ms-excel,application/json,text/csv', style: { display: 'none' }, onChange: async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      let r;
      if (/\.zip$/i.test(f.name)) { const files = await RL.unzipJson(f), merged = { shows: [], anime: [], movies: [] };
        for (const x of files) { let j; try { j = JSON.parse(x.text); } catch { continue; } for (const k of ['shows', 'anime', 'movies']) if (Array.isArray(j?.[k])) merged[k].push(...j[k]); }
        r = M.parseSimkl(merged); }
      else r = M.parseExport(await f.text());
      if (r.error) return toast(r.error, 'err');
      if (r.source !== 'Simkl') return toast('That is not a Simkl backup.', 'err');
      preview(r, f.name, { sync: true });
    } catch (err) { toast(err.message, 'err'); }
  } });
  return h('span', {}, inp, h('button', { class: 'btn primary', onClick: () => inp.click() }, 'Choose the backup'));
}
function sourceSheet(id) {
  const parts = [];
  if (id === 'imdb') {
    let mode = 'done';
    parts.push(h('h2', {}, '⟦movie⟧ IMDb'), h('ol', { class: 'small steps' }, h('li', {}, 'On imdb.com open Your ratings (or your Watchlist, or a list of what you dropped).'), h('li', {}, 'Tap ⋯ › Export. IMDb emails or downloads a .csv.'), h('li', {}, 'Choose what it is below, then the file.')),
      field('This file is', pick([['done', 'Rated / watched'], ['planned', 'Watchlist'], ['dropped', 'Dropped list'], ['auto', 'Mixed (rated → watched)']], mode, (v) => { mode = v; })),
      h('div', { class: 'row wrap sh-foot' }, fileBtn(CSV, 'Choose the .csv', (t, name) => { const r = M.parseExport(t, { mode }); if (r.error) return toast(r.error, 'err'); preview(r, name, { dropped: mode === 'dropped' }); })));
  } else if (id === 'goodreads') {
    parts.push(h('h2', {}, '⟦book⟧ Goodreads'), h('ol', { class: 'small steps' }, h('li', {}, 'goodreads.com › My Books › Import and export (at the bottom of the left column).'), h('li', {}, 'Export library, wait a moment, then download the .csv.')),
      h('div', { class: 'row wrap sh-foot' }, fileBtn(CSV, 'Choose the .csv', (t, name) => { const r = M.parseExport(t); if (r.error) return toast(r.error, 'err'); preview(r, name); })));
  } else if (id === 'rym') {
    parts.push(h('h2', {}, '⟦album⟧ RateYourMusic'), h('ol', { class: 'small steps' }, h('li', {}, 'rateyourmusic.com › your profile › scroll to the bottom › Export your data.'), h('li', {}, 'Choose the .csv here. Rated albums go to Heard, the rest to the backlog.')),
      h('div', { class: 'tiny dim' }, 'No RYM? Add albums by hand: ＋ Add › Albums looks them up on MusicBrainz, with covers.'),
      h('div', { class: 'row wrap sh-foot' }, fileBtn(CSV, 'Choose the .csv', (t, name) => { const r = M.parseExport(t); if (r.error) return toast(r.error, 'err'); preview(r, name); })));
  } else if (id === 'simkl') {
    parts.push(h('h2', {}, '⟦show⟧ Simkl'), h('ol', { class: 'small steps' }, h('li', {}, 'On simkl.com open Apps › Export › Backup (simkl.com/apps/backup).'), h('li', {}, 'Download the backup (.zip with JSON, free for everyone). Pro members can also use the .csv.'), h('li', {}, 'Choose it here, no need to unpack. Watched → finished, plan to watch → backlog, ratings become your tiers by percentile.')),
      h('div', { class: 'row wrap sh-foot' }, simklBtn()));
  } else if (id === 'mal') {
    const user = h('input', { type: 'text', value: S().meta?.mal?.user || '', placeholder: 'Your MyAnimeList username', 'aria-label': 'MyAnimeList username', autocomplete: 'off' });
    parts.push(h('h2', {}, '⟦anime⟧ MyAnimeList'), h('div', { class: 'small muted' }, 'Straight from your list, no file needed: MyLibrary asks your relay, which reads your public anime and manga lists.'),
      field('Username', user),
      relayUrl() ? h('button', { class: 'btn primary', onClick: async (e) => { const u = user.value.trim(); if (!u) return toast('Your username first', 'err'); e.target.disabled = true; e.target.textContent = 'Reading your lists…'; try { const j = await RL.mal(relayUrl(), u); up(s => M.setMeta(s, { mal: { ...(s.meta?.mal || {}), user: u, at: Date.now() } })); const r = M.parseMALList(j.mal); if (r.error) throw new Error(r.error); preview(r, `${u} on MyAnimeList`, { sync: true }); } catch (err) { toast(err.message, 'err'); e.target.disabled = false; e.target.textContent = 'Import from MyAnimeList'; } } }, 'Import from MyAnimeList')
        : h('div', { class: 'card warn small' }, 'Set up the relay first (Settings › Steam & MyAnimeList, about five minutes). Or use the export file below.', h('button', { class: 'btn sm', style: { marginLeft: '8px' }, onClick: () => ctx.go('more', 'relay') }, 'Set it up')),
      h('details', { class: 'adv' }, h('summary', { class: 'small' }, 'Or the export file'), h('ol', { class: 'small steps' }, h('li', {}, 'myanimelist.net › Profile › Export (anime and manga separately).'), h('li', {}, 'Download the .xml.gz and choose it here (no need to unpack).')),
        fileBtn('.xml,.gz,application/gzip,application/x-gzip,text/xml,application/xml,application/octet-stream', 'Choose the file', (t, name) => { const r = M.parseExport(t); if (r.error) return toast(r.error, 'err'); preview(r, name, { sync: true }); })));
  } else if (id === 'steam') {
    const who = h('input', { type: 'text', value: S().meta?.steam?.id || '', placeholder: 'SteamID64 (17 digits) or your profile’s custom name', 'aria-label': 'Steam profile', autocomplete: 'off' });
    const paste = h('textarea', { rows: 4, placeholder: 'Paste the games-list XML or GetOwnedGames JSON', 'aria-label': 'Paste from Steam' });
    parts.push(h('h2', {}, '⟦game⟧ Steam'), h('div', { class: 'small muted' }, 'Your library, hours played, last played and achievements, through your relay. Your profile and Game details must be Public. Each sync after the first logs the time you played since, so “hours played this week” is real.'),
      field('Steam profile', who),
      relayUrl() ? h('button', { class: 'btn primary', onClick: async (e) => { e.target.disabled = true; e.target.textContent = 'Asking Steam…'; try { await steamSync(who.value.trim(), { preview: true }); } catch (err) { toast(err.message, 'err'); } e.target.disabled = false; e.target.textContent = 'Import from Steam'; } }, 'Import from Steam')
        : h('div', { class: 'card warn small' }, 'Set up the relay first (Settings › Steam & MyAnimeList).', h('button', { class: 'btn sm', style: { marginLeft: '8px' }, onClick: () => ctx.go('more', 'relay') }, 'Set it up')),
      h('details', { class: 'adv' }, h('summary', { class: 'small' }, 'Or paste it'), paste, h('button', { class: 'btn sm', style: { marginTop: '6px' }, onClick: () => { const r = M.parseSteam(paste.value); if (r.error) return toast(r.error, 'err'); preview(r, 'Steam (pasted)', { sync: true, steam: true }); } }, 'Read it')));
  }
  const { close } = ctx.sheet(parts); sourceSheet.close = close;
}
/** Steam through the relay. preview: show the import sheet first (first import); otherwise apply straight away (a later sync). */
export async function steamSync(who = '', { preview: show = false } = {}) {
  const id = who || S().meta?.steam?.id; if (!id) throw new Error('Your Steam profile first');
  const j = await RL.steam(relayUrl(), id), r = M.parseSteam(JSON.stringify(j)); if (r.error) throw new Error(r.error);
  up(s => M.setMeta(s, { steam: { ...(s.meta?.steam || {}), id, sid: j.steam?.id || '' } }));
  if (show || !S().meta?.steam?.last) return preview(r, `Steam · ${id}`, { sync: true, steam: true });
  return applyImport(r.items, { sync: true, steam: true, quiet: true });
}
function applyImport(items, opts) {
  const before = S(); let res = M.upsertMany(S(), items, opts), st = res.state, played = [];
  if (opts.steam) { const last = before.meta?.steam?.last; const d = M.steamDeltas(st, items, last || Object.fromEntries(items.map(i => [i.extId, i.minutes])), keyOf(new Date())); st = M.setMeta(d.state, { steam: { ...(st.meta?.steam || {}), last: d.last, at: Date.now() } }); played = last ? d.played : []; }
  up(() => st);
  const mins = played.reduce((a, p) => a + p.minutes, 0);
  const msg = `${res.added} added · ${res.updated} updated${res.skipped ? ` · ${res.skipped} unchanged` : ''}${mins ? ` · ${Math.round(mins / 6) / 10}h played since last time` : ''}`;
  if (!opts.quiet || res.added || res.updated || mins) undoToast(msg, before);
  if (!opts.quiet) ctx.cheer();
  return { ...res, played };
}
function preview(r, name, opts = {}) {
  try { sourceSheet.close?.(); } catch {}
  const sm = M.summariseImport(r.items), s = S(), already = r.items.filter(i => M.findMedia(s, i)).length;
  let sync = !!opts.sync;
  const kinds = sm.kinds.map(([k, n]) => `${M.kindOf(k).art} ${n}`).join(' · ');
  const rows = [['Rows', `${sm.n.toLocaleString('en')} (${kinds})`], ['Finished', `${sm.done}${sm.undated ? ` (${sm.undated} without a date: kept undated)` : ''}`], sm.doing && ['On the go', sm.doing], sm.planned && ['Backlog', sm.planned], sm.paused && ['On hold', sm.paused], sm.dropped && ['Dropped', sm.dropped],
    sm.rated && ['Rated', `${sm.rated}: they become tiers by percentile`], sm.from && ['Dates', `${fmtDate(fromKey(sm.from))} → ${fmtDate(fromKey(sm.to))}`], ['Already in MyLibrary', `${already} (filled in, your own tiers and statuses kept)`]].filter(Boolean);
  const { close } = ctx.sheet([h('h2', {}, `Import from ${r.source}?`), h('div', { class: 'small muted' }, name),
    h('div', { class: 'kv', style: { marginTop: '10px' } }, ...rows.flatMap(([a, b]) => [h('b', {}, a), h('span', {}, String(b))])),
    h('div', { class: 'imp-sample' }, ...r.items.slice(0, 6).map(i => h('div', { class: 'tiny' }, `${M.kindOf(i.kind).art} ${i.orig && i.en ? M.composeTitle(i.orig, i.en) : i.title} · ${M.statusWord(i.kind, i.status)}${i.srcRating ? ` · ${i.srcRating}${i.srcScale === 5 ? '★' : `/${i.srcScale}`}` : ''}`))),
    opts.steam ? h('div', { class: 'tiny dim' }, `Steam says what you own and played, not what you finished: games under ${M.LOW_PLAY / 60}h go to the Backlog pile to sort, ones played in the last two weeks onto the shelf, the rest On hold. Mark what you finished with ✓.`) : null,
    h('label', { class: 'row small', style: { marginTop: '10px' } }, h('input', { type: 'checkbox', checked: sync, onChange: (e) => { sync = e.target.checked; } }), `${r.source} decides the status of titles that came from it (your own tiers are still kept)`),
    h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn primary grow', onClick: () => { close(); const res = applyImport(r.items, { ...opts, sync }); if (r.source === 'IMDb' && M.needsEnglish(S()).length) setTimeout(() => englishOffer(), 600); return res; } }, `Import ${sm.n.toLocaleString('en')}`), h('button', { class: 'btn ghost', onClick: () => close() }, 'Cancel'))]);
}
/** Films imported under their original title: look the English ones up (Wikidata) so they show as "Original (English)". */
export function englishOffer() {
  const n = M.needsEnglish(S()).length; if (!n) return toast('All films already checked');
  const bar = h('div', { class: 'pbar' }, h('i', { style: { width: '0%' } })), msg = h('div', { class: 'small muted' }, `${plural(n, 'film')} from IMDb have only their original title. MyLibrary can look up the English titles on Wikidata (free) and show them as “Original (English)” when they differ.`);
  const { close } = ctx.sheet([h('h2', {}, 'English titles'), msg, bar, h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn primary grow', onClick: async (e) => { e.target.disabled = true; try { const ids = M.needsEnglish(S()).map(m => m.extId); const res = await M.fetchEnglishTitles(ids, { onProgress: (a, b) => { bar.firstChild.style.width = `${Math.round(a / b * 100)}%`; } }); const before = S(), r = M.applyEnglish(S(), res); up(() => r.state); close(); undoToast(`${plural(r.named, 'English title')} added`, before); } catch (err) { toast(err.message, 'err'); e.target.disabled = false; } } }, 'Look them up'), h('button', { class: 'btn ghost', onClick: () => close() }, 'Not now'))]);
}
