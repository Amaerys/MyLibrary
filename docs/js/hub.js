// What Sudachi tells the other apps (pure, no DOM): My Apps/hub/sudachi/status.json (HUB.md contract v2) — the one-line
// summary ("3 eps · 1 film · 6h played this week"), one pick for today, metrics (this week / this month by type, finished
// this year against the goal), "still on this?" items, deep links, and extra { week, month, now, pick, goals } for Citrus's
// Library tile. Titles only: never notes, reviews or quotes.
import { keyOf, addDays } from './util.js';
import * as M from './media.js';
import * as P from './picks.js';
import * as R from './roster.js';
import * as K from './take.js';

export const SITE_URL = 'https://mylibrary.citrusgrove.dev/';   // Cloudflare Pages since 09/12/2026 (was sudachi-library.github.io/Sudachi/)
export const CONTRACT = 2;

const counts = (w) => ({ eps: w.eps, films: w.films, books: w.books, albums: w.albums, chapters: w.ch, pages: w.pages, games: w.games, hours: Math.round(w.minutes / 6) / 10, played: Math.round(w.gameMinutes / 6) / 10, finished: w.finished.length });
/** Dates worth an alarm: book club meetings ahead. */
export function datesOf(s, now = new Date()) {
  const last = keyOf(addDays(now, 400));
  return M.clubBooks(s, now).filter(m => !m.past && m.clubOn <= last).slice(0, 40).map(m => ({ id: `club-${m.id}`, title: `Book club: ${M.shown(m)}`.slice(0, 80), date: m.clubOn, kind: 'plan', lead: 3, url: `${SITE_URL}?do=shelf` }));
}
/** journal.json: your notes and kept quotes for the journal in Citrus, which only reads them. A file of its own, so nothing private
 *  is ever in status.json. Real dates; change or delete one here and it follows there. */
export const FEED_FILE = 'journal.json';
export function buildFeed(s, now = new Date()) {
  const entries = [], WORD = { done: 'finished', dropped: 'dropped' };
  for (const m of Object.values(s.media || {})) {
    if (!m || !m.id) continue; const name = M.shown(m), url = `${SITE_URL}?do=open&id=${encodeURIComponent(m.id)}`, text = String(m.review || '').trim(), day = M.noteDay(m);
    if (text && day) entries.push({ id: m.id, date: day, at: m.at || 0, title: WORD[m.status] ? `${name} · ${WORD[m.status]}` : name, text, ...(m.score && !m.auto ? { stars: Math.max(0.5, Math.round(m.score) / 2) } : {}), url });
    const days = {}; for (const q of m.quotes || []) if (q?.t && /^\d{4}-\d\d-\d\d$/.test(q.d || '')) (days[q.d] ||= []).push(q);
    for (const [d, qs] of Object.entries(days)) entries.push({ id: `${m.id}:q:${d}`, date: d, at: m.at || 0, title: `${name} · ${qs.length > 1 ? 'quotes' : 'a quote'}`, text: qs.map(q => `“${q.t}”${q.p ? ` (p. ${q.p})` : ''}`).join('\n'), url });
  }
  return { app: 'sudachi', kind: 'journal-feed', contract: 1, updatedAt: now.toISOString(), entries: entries.sort((a, b) => b.date.localeCompare(a.date)) };
}
/** Your year in Citrus: a few counts for each month of this year and last, nothing else. { 'YYYY-MM': {…} } */
export function buildMonths(s, now = new Date()) {
  const from = `${now.getFullYear() - 1}-01`, to = keyOf(now), out = {}, at = (d) => (/^\d{4}-\d\d-\d\d$/.test(d || '') && d <= to && d.slice(0, 7) >= from ? (out[d.slice(0, 7)] ||= { finished: 0, german: 0 }) : null);
  for (const m of Object.values(s.media || {})) for (const f of M.finishesOf(m)) { const x = at(f.d); if (x) x.finished++; }
  for (const [d, min] of Object.entries(M.germanBetween(s, `${from}-01`, to).days || {})) { const x = at(d); if (x) x.german += min; }
  for (const x of Object.values(out)) x.german = Math.round(x.german);
  return out;
}
/** status.json for Citrus (HUB.md v2). */
export function buildStatus(s, now = new Date()) {
  const t = keyOf(now), wk = M.thisWeek(s, now), mo = M.thisMonth(s, now), shelf = M.nowPlaying(s), old = M.stale(s, now), pick = P.pickToday(s, now), goals = M.goalsProgress(s, now);
  const line = M.countLine(wk);
  const summary = (line ? `${line} this week` : shelf.length ? `On ${shelf.length}: ${M.shown(shelf[0])}` : 'Nothing logged this week').slice(0, 140);
  const de = M.germanBetween(s, keyOf(addDays(now, -13)), t), deWeek = M.germanBetween(s, keyOf(M.weekStart(now)), t).minutes;
  const metrics = [
    { key: 'german-minutes', label: 'German today', value: Math.round(de.days[t] || 0), unit: 'min', date: t },   // today's, like Yuzu's `minutes`; the week and the last 14 days are in extra.german
    { key: 'eps-week', label: 'Episodes this week', value: wk.eps, unit: 'eps', date: t },
    { key: 'films-week', label: 'Films this week', value: wk.films, unit: 'films', date: t },
    { key: 'albums-week', label: 'Albums this week', value: wk.albums, unit: 'albums', date: t },
    { key: 'hours-week', label: 'Hours this week', value: Math.round(wk.minutes / 6) / 10, unit: 'h', date: t },
    { key: 'played-week', label: 'Hours played this week', value: Math.round(wk.gameMinutes / 6) / 10, unit: 'h', date: t },
    { key: 'finished-month', label: 'Finished this month', value: mo.finished.length, unit: 'titles', date: t },
    { key: 'shelf', label: 'On the shelf', value: shelf.length, unit: 'titles', date: t },
  ];
  for (const g of goals) metrics.push({ key: `goal-${g.kind}`, label: `${g.kind === 'all' ? 'Finished' : M.kindOf(g.kind).name} this year`, value: g.done, goal: g.target, unit: g.kind === 'all' ? 'titles' : M.kindOf(g.kind).name.toLowerCase(), date: t });
  const pending = old.slice(0, 6).map(m => `Still on ${M.shown(m)}? (${m.idle} days)`);
  const base = SITE_URL;
  const actions = [
    { id: 'today', label: 'Today in MyLibrary', url: `${base}#today`, icon: 'star' },
    { id: 'log', label: 'Log something', url: `${base}?do=log`, icon: '✚', minutes: 1 },
    { id: 'shelf', label: 'On the shelf', url: `${base}?do=shelf`, icon: 'book', minutes: 1 },
    { id: 'backlog', label: 'Backlog', url: `${base}?do=backlog`, icon: 'note', minutes: 2 },
    { id: 'import', label: 'Import', url: `${base}?do=import`, icon: '⇣', minutes: 3 },
    { id: 'review', label: 'Month in review', url: `${base}?do=review`, icon: '✦', minutes: 3 },
  ];
  return {
    app: 'sudachi', title: 'MyLibrary', icon: 'open', color: '#b8f03c', url: base, contract: CONTRACT,
    updatedAt: now.toISOString(),
    summary,
    today: { date: t, done: (wk.days?.has?.(t)) || false },
    next: pick ? { title: `${pick.title} (${pick.label})`.slice(0, 120), minutes: Math.min(240, pick.minutes || 30) } : null,
    dates: datesOf(s, now),   // deadlines for Citrus's calendar (suite, 23/12/2026)
    asks: [], metrics, pending, inbox: [], actions,
    drive: { byTag: true },   // claude/drive-layout.md: Sudachi finds its folders by tag, so Citrus may move them
    extra: {
      months: buildMonths(s, now),
      outbox: K.report(s, base, now), opens: ['title'],   // what Citrus may send here, what came in; ?do=open&id= opens a title
      german: { today: Math.round(de.days[t] || 0), week: Math.round(deWeek), days: de.days },
      week: counts(wk), month: counts(mo),
      now: shelf.slice(0, 6).map(m => ({ kind: m.kind, title: M.shown(m), progress: m.progress || 0, total: m.total || 0 })),
      pick: pick ? { kind: pick.kind, title: pick.title, why: pick.why, minutes: pick.minutes, label: pick.label } : null,
      goals: Object.fromEntries(goals.map(g => [g.kind === 'movie' ? 'films' : g.kind === 'book' ? 'books' : g.kind === 'album' ? 'albums' : g.kind, { done: g.done, target: g.target, ...(g.aimId ? { aimId: g.aimId } : {}) }])),
      roster: R.has() ? R.updatedAt() : null,
    },
  };
}
