// Which German titles suit you: your level first, then how close each one is to what you score highly, and whether you already
// know the story (the quickest way to understand more than your level allows). All on the device, from german-list.js. Pure (no DOM).
import * as M from './media.js';

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
export const LEVEL_SAYS = { A1: 'first words', A2: 'simple everyday talk', B1: 'everyday topics and stories', B2: 'most films and books', C1: 'nearly everything' };
const at = (l) => Math.max(0, LEVELS.indexOf(l));
/** Your level: the one you set, or in step with your German deck in Yuzu once Yuzu tells (hub.german), else A1.
 *  → { level, auto, from: 'you' | 'yuzu' | 'start', pct } */
export function levelOf(s, hub = null) {
  const set = s?.settings?.deLevel, y = LEVELS.includes(hub?.level) ? hub : null;
  if (LEVELS.includes(set)) return { level: set, auto: false, from: 'you', pct: 0 };
  return y ? { level: y.level, auto: true, from: 'yuzu', pct: Math.max(0, Math.min(100, Math.round(+y.pct || 0))) } : { level: 'A1', auto: true, from: 'start', pct: 0 };
}
export const setLevel = (s, level) => ({ ...s, settings: { ...s.settings, deLevel: LEVELS.includes(level) ? level : '' } });
/** Your level from Yuzu's status.json: extra.levels lists each deck played in order with its levels (Yuzu 2.7 and later). The German
 *  one you have come furthest in counts: the level of its next line, and how much of that level is started. Anything else is ignored. */
export function cleanHub(st) {
  const list = Array.isArray(st?.extra?.levels) ? st.extra.levels : [], n = (x) => Math.max(0, +x || 0);
  const mine = list.filter(d => d && /^(de|german|deutsch)\b/i.test(String(d.lang || '')) && n(d.started) > 0).sort((a, b) => n(b.started) - n(a.started))[0]; if (!mine) return null;
  const l = String(mine.current || '').toUpperCase().replace('C2', 'C1'); if (!LEVELS.includes(l)) return null;
  const row = (Array.isArray(mine.levels) ? mine.levels : []).find(r => r?.level === l); return { level: l, pct: n(row?.lines) ? Math.min(100, Math.round(n(row.started) / n(row.lines) * 100)) : 0 };
}

const names = (x) => [x.title, x.en, x.orig].filter(Boolean).map(t => M.norm(String(t).replace(/\s*[([].*?[)\]]\s*$/, ''))).filter(Boolean);
/** Title → your records, by every name they go by. */
function indexOf(s) {
  const by = new Map();
  for (const m of Object.values(s.media || {})) for (const n of new Set(names(m))) (by.get(n) || by.set(n, []).get(n)).push(m);
  return by;
}
const matches = (by, it) => [...new Set(names(it).flatMap(n => by.get(n) || []))];
/** Learner material and children's titles tell nothing about taste. */
const NEUTRAL = new Set(['Learning', 'Family', 'Animation', 'Music']);
/** How much you like each genre (−1…1), over everything you scored; the kind you are asked about counts double. */
function genreTaste(s) {
  const sum = {}, n = {};
  for (const m of Object.values(s.media || {})) { if (!m.score) continue; const w = (m.score - 6.5) / 3.5; for (const g of m.genres || []) { const k = g.toLowerCase(); sum[k] = (sum[k] || 0) + w; n[k] = (n[k] || 0) + 1; } }
  return (g) => { const k = g.toLowerCase(); return n[k] ? sum[k] / (n[k] + 2) : 0; };   // +2: one lucky title is not a taste
}
function kindTaste(s) { const c = {}; let all = 0; for (const m of Object.values(s.media || {})) if (m.score >= 8 || m.status === 'doing') { c[m.kind] = (c[m.kind] || 0) + 1; all++; } return (k) => all ? (c[k] || 0) / all : 0; }
export const anywhere = (it) => it.where.some(w => w.in !== 'dach'), free = (it) => it.where.some(w => w.cost === 'free' && w.in !== 'dach'), open = (it) => it.where.some(w => w.in === 'world');

/** The list for you, best first: [{ it, sc, step, know, mine, because }].
 *  step: levels above (+) or below (−) yours. know: the title of yours that already told you this story. mine: already in your library in German. */
export function forYou(s, { level = 'A1', kind = '', only = '', kinds = null } = {}, LIST = []) {
  const by = indexOf(s), taste = genreTaste(s), likes = kindTaste(s), gone = new Set(s.meta?.dismissed || []), out = [];
  for (const it of LIST) {
    if (kind && it.kind !== kind || kinds && !kinds.includes(it.kind) || gone.has(`de:${it.id}`)) continue;
    if (only === 'free' && !free(it) || only === 'anywhere' && !open(it)) continue;
    const step = at(it.level) - at(level), hits = matches(by, it), same = hits.find(m => m.kind === it.kind), mine = same && M.isGerman(same) ? same : null;
    const done = hits.filter(m => m.status === 'done' && !M.isGerman(m)).sort((a, b) => (b.kind === it.kind) - (a.kind === it.kind) || b.score - a.score)[0] || null, know = done && done.score !== 0 && done.score < 6 ? null : done;
    const ease = step - (know ? 1 : 0);   // a story you know is worth about a level
    let sc = ease <= -2 ? 0.6 : ease === -1 ? 1.6 : ease === 0 ? 3 : ease === 1 ? 1.2 : -1;
    const gs = it.genres.filter(g => !NEUTRAL.has(g)).map(g => [g, taste(g)]).sort((a, b) => b[1] - a[1]), best = gs.filter(([, w]) => w > 0.12).slice(0, 2);
    sc += gs.length ? gs.reduce((a, [, w]) => a + w, 0) / Math.sqrt(gs.length) * 1.4 : 0;
    sc += likes(it.kind) * 0.8;
    if (know) sc += know.kind === it.kind ? 0.6 + Math.max(0, (know.score - 6.5) / 3.5) * 1.6 : 0.4;
    if (hits.some(m => m.score && m.score < 6)) sc -= 2;
    if (!anywhere(it)) sc -= 0.9; else if (free(it) && open(it)) sc += 0.5;
    const because = know ? (know.kind === it.kind ? 'You know this one already' : `You know the story from the ${M.kindOf(know.kind).one}`) : best.length ? `You like ${best.map(([g]) => g.toLowerCase()).join(' and ')}` : it.genres.includes('Learning') ? 'Made for learners' : '';
    out.push({ it, sc, step, know, mine, because });
  }
  return out.sort((a, b) => b.sc - a.sc || a.it.title.localeCompare(b.it.title));
}
/** The first few with variety: no kind more than twice until every kind had its turn. */
export function mixed(list, n = 6) { const out = [], c = {}; for (const cap of [1, 2, 99]) for (const x of list) { if (out.length >= n) return out; if (out.includes(x) || (c[x.it.kind] || 0) >= cap) continue; c[x.it.kind] = (c[x.it.kind] || 0) + 1; out.push(x); } return out; }
/** A list title → a record for your library (the German name first, the English one in brackets). */
export function toRecord(it) {
  const { id, level, de, why, where, en, orig, ...f } = it;
  return { ...f, ...(en ? { orig: it.title, en } : {}), lang: 'de', triage: 'want' };
}
/** One you finished in another language, again and this time in German: back on the shelf, the first time kept. Only what comes from today on counts as German. */
export function againInGerman(s, id, today) {
  const m = s.media?.[id]; if (!m) return s;
  const x = m.status === 'done' ? M.again(s, id) : M.start(s, id);
  return M.updateMedia(x, id, { lang: 'de', deOn: today });
}
