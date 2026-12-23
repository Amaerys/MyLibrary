// What's next, planned around your shifts (Mandarin's shifts.json through day.js): a short comfort episode after a night,
// episode-sized picks on 12-hour days, a film or a long session on days off. Candidates are what you are on (continue),
// your backlog ranked by taste, and comfort rewatches. Game length (hours, when known) is respected: a 60-hour game is never
// started before a night stretch. Pure (no DOM).
import * as M from './media.js';
import * as D from './day.js';
import { keyOf, addDays, fmtDur } from './util.js';
import { tierText } from './tiers.js';

/** How much time a kind of day leaves for media, and what fits. */
export const BUDGET = {
  postnight: { min: 35, size: 'short', why: 'After a night: something short and easy', comfort: 1.2 },
  night: { min: 40, size: 'short', why: 'Between nights: an episode before you rest', comfort: 0.8 },
  'first-night': { min: 45, size: 'short', why: 'Night shift ahead: an episode, then rest', comfort: 0.4 },
  day: { min: 45, size: 'episode', why: 'Long day: an episode-sized pick', comfort: 0.5 },
  evening: { min: 40, size: 'episode', why: 'Evening shift: something before you go', comfort: 0.3 },
  off: { min: 180, size: 'long', why: 'Day off: time for a film or a long session', comfort: 0 },
  leave: { min: 240, size: 'long', why: 'On leave: start something big', comfort: 0 },
  unknown: { min: 90, size: 'any', why: 'Something that fits tonight', comfort: 0 },
};
/** Today's kind of day (and the run it belongs to): 12-hour day shifts in a row count as a run. */
export function dayFor(date) {
  let k; try { k = D.dayKind(date); } catch { k = { kind: 'unknown' }; }
  const b = BUDGET[k.kind] || BUDGET.unknown;
  let nightsAhead = 0; try { for (let i = 1; i <= 4; i++) { const n = D.dayKind(addDays(date, i)); if (n.kind === 'night' || n.kind === 'first-night') nightsAhead++; else break; } } catch {}
  return { kind: k.kind, label: D.KIND_LABEL?.[k.kind] || 'Today', ...b, ...(evening(date, k.kind, b) || {}), nightsAhead };
}
const hm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const READY = 90, SLEEP = 7 * 60;   // up this long before a shift, after this much sleep
/** From 17:00 on, the clock matters more than the kind of day: how long until bed for tomorrow's shift, or no shift at all.
 *  null when it changes nothing (daytime, nights, a rota that isn't loaded). */
export function evening(now, kind, b) {
  const past = now.getHours() < 4 && now.getHours() * 60 + now.getMinutes() > 0, base = past ? addDays(now, -1) : now, t = now.getHours() * 60 + now.getMinutes() + (past ? 1440 : 0);
  if (t < 17 * 60 || kind === 'night' || kind === 'first-night' || kind === 'evening') return null;
  const next = D.shiftOn(addDays(base, 1));
  if (next.status === 'work' && next.start < 12 * 60) {
    const left = 1440 + next.start - READY - SLEEP - t;
    if (left >= b.min) return null;
    if (left < 20) return { min: 15, size: 'short', late: true, why: `Work at ${hm(next.start)}: sleep first, or a few minutes at most` };
    return { min: left, size: left < 60 ? 'short' : 'episode', why: `Work at ${hm(next.start)} tomorrow: about ${fmtDur(Math.round(left / 5) * 5)} before bed` };
  }
  if (kind === 'day' && (next.status === 'off' || next.status === 'leave')) return { min: 120, size: 'any', why: 'No shift tomorrow: a film fits tonight' };
  return null;
}
/** How much of a normal reading day a date is, for the book club's pages per day. */
export function dayWeight(date) { let k = 'unknown'; try { k = D.dayKind(date).kind; } catch {} return k === 'off' || k === 'leave' ? 1.5 : k === 'unknown' ? 1 : 0.5; }
const lenH = (m) => m.kind === 'game' ? (m.length || 0) : 0;
/** Minutes a pick takes in one sitting, and how big the whole thing is. */
export function sitting(m, budget) {
  const per = M.perUnit(m), left = m.total ? Math.max(0, m.total - (m.progress || 0)) : 0;
  if (m.kind === 'movie') return { minutes: m.runtime || per, label: fmtDur(m.runtime || per), units: 1 };
  if (m.kind === 'album') { const mins = m.runtime || (m.total || 10) * per; return { minutes: mins, label: `the album · ${fmtDur(mins)}`, units: m.total || 1 }; }
  if (m.kind === 'show' || m.kind === 'anime') { const n = Math.max(1, Math.min(left || 99, 4, Math.floor(budget / per) || 1)); return { minutes: n * per, label: `${n} ep${n > 1 ? 's' : ''} · ${fmtDur(n * per)}`, units: n }; }
  if (m.kind === 'book') { const pages = Math.max(5, Math.round(Math.min(budget, 60) / per / 5) * 5); return { minutes: Math.round(pages * per), label: `${Math.min(pages, left || pages)} pages`, units: Math.min(pages, left || pages) }; }
  if (m.kind === 'manga') { const n = Math.max(1, Math.min(left || 99, Math.floor(Math.min(budget, 60) / per))); return { minutes: n * per, label: `${n} ch`, units: n }; }
  const mins = Math.min(budget, 180); return { minutes: mins, label: `${fmtDur(mins)} session`, units: Math.round(mins / 6) / 10 };
}
/** Score one candidate for a day. Higher is better; -Infinity never fits. */
function fit(m, day, base, source) {
  const size = day.size, per = M.perUnit(m);
  let sc = base;
  if (m.kind === 'movie') { const rt = m.runtime || per; if (rt > day.min + 15) return -Infinity; sc += size === 'long' ? 1.2 : -0.4; }
  if (m.kind === 'show' || m.kind === 'anime') { if (per > day.min + 10) return -Infinity; sc += size === 'short' || size === 'episode' ? 0.8 : 0.3; if (per <= 30 && size === 'short') sc += 0.4; }
  if (m.kind === 'game') {
    if (source !== 'continue' && size !== 'long' && size !== 'any') return -Infinity;   // new games start on days off, not before rest or after a long day
    if (source !== 'continue' && lenH(m) > 30 && (size !== 'long' || day.nightsAhead)) return -Infinity;   // nothing huge before a night stretch
    sc += size === 'long' ? 0.8 : size === 'episode' ? -0.3 : -0.8;
  }
  if (m.kind === 'book') sc += size === 'long' ? 0.4 : size === 'short' ? 0.2 : 0.3;
  if (m.kind === 'manga') sc += size === 'short' ? 0.5 : 0.2;
  if (m.kind === 'album') { const mins = m.runtime || (m.total || 10) * per; if (mins > day.min + 30) return -Infinity; sc += size === 'short' ? 0.6 : 0.4; }   // an album fits a commute, a wind-down, a chore
  if (m.flags?.comfort) sc += day.comfort;
  return sc;
}
// What you feel like, by genre. A title without genres is neither one nor the other: it stays, behind those that fit.
export const MOODS = [['light', 'Light', /comedy|slice of life|family|animation|romance|music|parody|feel.?good|humou?r|sitcom/i], ['cosy', 'Cosy', /slice of life|family|romance|iyashikei|animation|fantasy|music|nature|classics?|comfort|farming|simulation/i], ['deep', 'Deep', /drama|psychological|philosoph|literary|histor|biograph|classics?|documentary|war|politic|memoir/i], ['dark', 'Dark', /horror|thriller|crime|mystery|psychological|noir|dystop|supernatural|gothic|suspense/i], ['fast', 'Exciting', /action|adventure|thriller|sci-?fi|science fiction|sports?|shounen|shooter|fighting|war|racing|heist/i]];
export const TIMES = [[20, '20 min'], [45, '45 min'], [90, '1½ h'], [180, '3 h']];
const moodFit = (m, mood) => { const r = MOODS.find(x => x[0] === mood)?.[2]; if (!r) return 0; if (mood === 'cosy' && m.flags?.comfort) return 2; const g = m.genres || []; return !g.length ? -0.5 : g.some(x => r.test(x)) ? 2 : -3; };
/** The picks for a day, best first: [{id, kind, title, why, minutes, label, source}] */
export function picksFor(s, date = new Date(), { n = 6, kinds = null, min = 0, mood = '', skip = [] } = {}) {
  const usual = dayFor(date), day = min ? { ...usual, min, size: min <= 30 ? 'short' : min <= 75 ? 'episode' : min >= 150 ? 'long' : 'any', nightsAhead: min >= 150 ? 0 : usual.nightsAhead, late: false, why: `For about ${min < 60 ? `${min} minutes` : fmtDur(min)}` } : usual;
  const seen = new Set(skip), out = [], ok = (m) => !kinds || kinds.includes(m.kind);
  const push = (m, sc, source, reason) => { if (!ok(m) || seen.has(m.id) || !Number.isFinite(sc)) return; if (mood) { const f = moodFit(m, mood); if (f <= -3) return; sc += f; } seen.add(m.id); const st = sitting(m, day.min); out.push({ id: m.id, kind: m.kind, title: M.shown(m), why: reason, minutes: st.minutes, label: st.label, units: st.units, source, sc }); };
  const cont = M.nowPlaying(s), last = (m) => M.lastActivity(m) || '';
  for (const m of cont) { const recent = last(m) >= keyOf(addDays(date, -7)) ? 0.8 : 0; push(m, fit(m, day, 2 + recent, 'continue'), 'continue', m.progress || m.minutes || (m.log || []).length ? `${day.why}. Carry on with it.` : `${day.why}. On your shelf, not started yet.`); }
  if (day.comfort > 0.5 || mood === 'cosy') for (const m of Object.values(s.media || {}).filter(m => m.status === 'done' && (m.flags?.comfort || m.flags?.rewatch) && m.score >= 7.5)) push(m, fit(m, day, 1 + day.comfort, 'comfort'), 'comfort', `${day.why}: a comfort ${M.kindOf(m.kind).one} (${tierText(m.score)})`);
  for (const r of M.rankPlanned(s, kinds, 60).filter(r => r.media.triage !== 'someday' && !(r.media.src === 'steam' && !r.media.triage))) push(r.media, fit(r.media, day, 1 + Math.max(-1, Math.min(2, r.score)), 'backlog'), 'backlog', `${day.why}. ${r.reason}.`);
  return { day, picks: out.sort((a, b) => b.sc - a.sc).slice(0, n).map(({ sc, ...p }) => p) };
}
/** Something in German for a free day: what you are on first, then the backlog. null on shift days, and once you have done 20 minutes today. */
export function germanPick(s, date = new Date(), { kinds = null } = {}) {
  const day = dayFor(date); if (day.late || !['off', 'leave', 'unknown'].includes(day.kind)) return null;
  const all = Object.values(s.media || {}).filter(m => M.isGerman(m) && (!kinds || kinds.includes(m.kind))), t = keyOf(date);
  const list = [...M.nowPlaying(s).filter(m => all.includes(m)), ...M.rankPlanned(s, kinds, 2000).map(r => r.media).filter(m => all.includes(m) && m.triage !== 'someday')];
  const min = Math.min(45, day.min), m = list.find(x => x.kind !== 'movie' || (x.runtime || M.perUnit(x)) <= day.min + 15) || null;
  return { day, any: all.length > 0, done: M.germanBetween(s, t, t).minutes >= 20, media: m, sitting: m ? sitting(m, m.kind === 'movie' ? day.min : min) : null };
}
/** The single pick for today (for Citrus's tile). */
export const pickToday = (s, now = new Date()) => picksFor(s, now, { n: 1 }).picks[0] || null;
