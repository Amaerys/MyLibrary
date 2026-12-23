// One file of titles the owner chose somewhere else (format "citrus-picks", version 1), with who recommended each and a short remark.
// Ids are fixed: taking the file twice adds nothing twice, and never overwrites what was edited or brings back what was deleted
// (unless asked to). Pure (no DOM). Such a file is personal: never put one, or anything from one, in this repository.
import { keyOf } from './util.js';
import * as M from './media.js';

const text = (v, n) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '', MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** → { items } or { error } */
export function readChosen(raw) {
  let j; try { j = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return { error: 'That file is not readable. Choose the one called mylibrary.json.' }; }
  if (!j || j.format !== 'citrus-picks' || !Array.isArray(j.items)) return { error: 'That is not a file of chosen titles.' };
  if (j.app && j.app !== 'mylibrary') return { error: `That file is for ${text(j.app, 30)}, not for MyLibrary.` };
  const seen = new Set(), items = [];
  for (const x of j.items.slice(0, 1000)) {
    const id = String(x?.id || ''), title = text(x?.title, 160); if (x?.type !== 'media' || !/^[\w-]{4,60}$/.test(id) || seen.has(id) || !title) continue; seen.add(id);
    const artist = x.kind === 'artist', kind = artist ? 'album' : M.KINDS.some(k => k.id === x.kind) ? x.kind : 'book', status = M.STATUS[x.status] ? x.status : 'planned', note = text(x.note, 200), hint = [note];
    let day = ''; const d = String(x.finishedAt || ''), t = keyOf(new Date());
    if (/^\d{4}-\d\d-\d\d$/.test(d) && d <= t) day = d; else if (/^\d{4}-(0[1-9]|1[0-2])$/.test(d) && `${d}-01` <= t) { day = `${d}-01`; hint.push(`Finished in ${MON[+d.slice(5) - 1]} ${d.slice(0, 4)}, day not known`); }
    if (artist) hint.push('The artist, no album chosen yet');
    items.push({ id, kind, title, creator: text(x.creator, 100), year: +x.year > 0 ? Math.round(+x.year) : 0, status, src: 'chosen', from: text(x.from, 60), hint: hint.filter(Boolean).join('. '), check: x.check === true,
      ...(status === 'planned' ? { triage: 'want' } : {}), ...(status === 'done' ? { finishedAt: day } : {}), ...(+x.progress > 0 && !/\bvol/i.test(note) ? { progress: +x.progress } : {}) });
  }
  return items.length ? { items, title: text(j.title, 60) } : { error: 'There is no title in that file.' };
}
/** What would happen to one: 'new', 'here' (taken before, or the title is already in the library), 'gone' (deleted since). */
export function fateOf(s, it) { if (s.media?.[it.id]) return 'here'; if (s.deleted?.[`media:${it.id}`]) return 'gone'; return M.findMedia(s, it) ? 'here' : 'new'; }
/** Put the ticked ones in. A title that was already here keeps everything and only learns who recommended it, if nobody is named yet. */
export function addChosen(s, items) {
  let st = s, added = 0, named = 0;
  for (const it of items) {
    const f = fateOf(st, it), old = f === 'here' && !st.media?.[it.id] ? M.findMedia(st, it) : null;
    if (old) { if (it.from && !old.from && old.hint === undefined) { st = M.updateMedia(st, old.id, { from: it.from, hint: it.hint, check: false }); named++; } continue; }
    if (f === 'here') continue; if (f === 'gone') { const deleted = { ...st.deleted }; delete deleted[`media:${it.id}`]; st = { ...st, deleted }; }
    st = M.addMedia(st, it); added++;
  }
  return { state: st, added, named };
}
