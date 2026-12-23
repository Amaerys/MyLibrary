// Music you play: the card in Settings, the reading in the background, and the "Played" line of an album. The rules are in listens.js.
import { h, toast, fmtDate, fromKey } from './util.js';
import * as M from './media.js';
import * as L from './listens.js';
import { ctx, S, up, plural } from './bits.js';

const LAST = 'sudachi.listenAt', EVERY = 30 * 60000;
const rt = { busy: false, step: '', error: '' };
const lastRead = () => { try { return +localStorage.getItem(LAST) || 0; } catch { return 0; } };
export const listenDue = () => { const l = S().meta?.listen; return !!(l?.user && !l.off && Date.now() - lastRead() > EVERY); };
/** What this reading learned, put on top of what the state holds now (you may have added an album or changed the number meanwhile). */
function keep(next, from) {
  const now = S().meta?.listen; if (!now || now.user !== from.user || now.upTo !== from.upTo || now.plays !== from.plays) return null;
  const albums = { ...next.albums }; for (const [k, a] of Object.entries(now.albums)) if (a.id && albums[k]) albums[k] = { ...albums[k], id: a.id };
  const led = { ...next, songs: now.songs, off: now.off, albums }; up((s) => M.setMeta(s, { listen: led })); return led;
}
/** Reads new plays, looks up what is missing and brings in the albums that are ready. Quiet unless something came in. */
export async function syncListens({ loud = false } = {}) {
  const start = S().meta?.listen; if (!start?.user || start.off || rt.busy) return; if (!navigator.onLine) { if (loud) toast('Offline: your plays are read when you are back', 'err'); return; }
  const say = (t) => { rt.step = t; const el = document.getElementById('listenStep'); if (el) el.textContent = t; };
  rt.busy = true; rt.error = ''; say('Reading your plays…'); if (loud) ctx.render();
  try {
    let led = start; const read = L.absorb(led, await L.fetchListens(led, { onStep: (n) => { if (n > 999) say(`Reading your plays… ${n.toLocaleString('en-GB')} so far`); } }));
    if (read.plays !== led.plays) { led = keep(read, led); if (!led) return; }
    let n = 0; const looked = await L.lookUp(led, { want: led.songs, most: loud ? 60 : 25, onStep: () => say(`Looking up albums… ${++n}`) }); if (looked !== led) { led = keep(looked, led); if (!led) return; }
    const r = L.bringIn(S()); if (Object.values(r.state.meta.listen.albums).some((a, i) => a.id !== Object.values(led.albums)[i]?.id)) up(() => r.state);
    try { localStorage.setItem(LAST, String(Date.now())); } catch {}
    if (r.added.length) told(r.added); else if (loud) toast(`${plural(led.plays, 'play')} read. No new album yet: see “Nearly there”`, 'ok');
  } catch (e) {
    rt.error = e instanceof L.NoUser ? 'ListenBrainz knows nobody by that name. Check the spelling, capitals included.' : 'ListenBrainz did not answer. MyLibrary tries again by itself.';
    if (e instanceof L.NoUser) { try { localStorage.setItem(LAST, String(Date.now())); } catch {} } if (loud) toast(rt.error, 'err');
  } finally { rt.busy = false; rt.step = ''; if (loud || document.getElementById('listenStep')) ctx.render(); }
}
function told(ids) {
  const names = ids.map((id) => S().media?.[id]?.title).filter(Boolean);
  toast(names.length === 1 ? `From your plays: ${names[0]}` : `${plural(names.length, 'album')} from your plays: ${names.slice(0, 2).join(', ')}${names.length > 2 ? '…' : ''}`, 'ok', { action: { label: 'Undo', run: () => { up((s) => L.takeBack(s, ids)); toast('Taken out, and they stay out'); } } });
}
export function listenCard() {
  const s = S(), led = s.meta?.listen, on = !!(led?.user && !led.off), name = h('input', { type: 'text', value: led?.user || '', placeholder: 'Your ListenBrainz username', 'aria-label': 'ListenBrainz username', autocapitalize: 'off', autocorrect: 'off', spellcheck: false, maxlength: 64 });
  const save = () => { const user = name.value.trim(); if (!user) return toast('Type your ListenBrainz username first', 'err'); if (/[/?#\\]/.test(user)) return toast('Only the name, not a web address', 'err');
    up((x) => { const l = x.meta?.listen; return M.setMeta(x, { listen: l?.user === user ? { ...l, off: false } : L.changeUser(l, user) }); }); syncListens({ loud: true }); };
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
  const near = on ? L.onTheWay(s) : [], inLib = on ? L.heardMap(s).size : 0, at = lastRead();
  return h('div', { class: 'card listen' }, h('div', { class: 'title' }, '⟦album⟧ Music you play'),
    h('div', { class: 'small muted' }, on ? `${plural(led.plays, 'play')} read · ${plural(inLib, 'album')} in your Library${at ? ` · read ${new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : ''}` : 'Albums you play come into your Library by themselves, with their play counts. Pano Scrobbler sends your plays to ListenBrainz; only your username is needed.'),
    h('div', { class: 'row', style: { marginTop: '8px' } }, h('div', { class: 'grow' }, name), h('button', { class: `btn sm ${on ? '' : 'primary'}`, disabled: rt.busy, onClick: save }, on ? 'Read now' : 'Connect')),
    rt.busy ? h('div', { class: 'small', id: 'listenStep', role: 'status', style: { marginTop: '6px' } }, rt.step) : rt.error ? h('div', { class: 'small warn', style: { marginTop: '6px' } }, rt.error) : null,
    on ? h('div', { class: 'row', style: { marginTop: '8px' } }, h('span', { class: 'small grow' }, 'An album counts after'), h('select', { class: 'filter', 'aria-label': 'An album counts after', onChange: (e) => { up((x) => M.setMeta(x, { listen: { ...x.meta.listen, songs: +e.target.value } })); const r = L.bringIn(S()); if (r.added.length) { up(() => r.state); told(r.added); } } }, ...L.SONGS.map((n) => h('option', { value: n, selected: n === (led.songs || L.DEFAULT_SONGS) }, `${n} different songs`)))) : null,
    on && near.length ? h('details', { class: 'adv', open: !inLib }, h('summary', { class: 'small' }, `Nearly there (${near.length})`),
      ...near.slice(0, 12).map((a) => h('div', { class: 'lrow static' }, h('div', { class: 'grow' }, h('div', { class: 'lr-t' }, a.title), h('div', { class: 'lr-m' }, `${a.by} · ${a.songs < a.need ? `${a.songs} of ${a.need} songs` : `${a.songs} songs, being looked up`} · ${plural(a.n, 'play')}`)), h('button', { class: 'btn sm', 'aria-label': `Add ${a.title}`, onClick: () => { const r = L.bringIn(S(), { only: a.key }); if (r.added.length) { up(() => r.state); told(r.added); } } }, '＋ Add')))) : null,
    on ? h('div', { class: 'row', style: { marginTop: '6px' } }, h('span', { class: 'tiny dim grow' }, 'New albums come in without a rating. What you rated, wrote or deleted stays as it is.'), h('button', { class: 'btn sm ghost', onClick: () => { up((x) => M.setMeta(x, { listen: { ...x.meta.listen, off: true } })); toast('Stopped. The albums stay in your Library.'); } }, 'Stop')) : null);
}
/** "34 plays, 9 songs, last on 22/12/2026", or null. */
export function heardLine(id) { const x = L.heardOf(S(), id); return x ? `${plural(x.n, 'play')} · ${plural(x.songs, 'song')} · last ${fmtDate(fromKey(x.last))}` : null; }
