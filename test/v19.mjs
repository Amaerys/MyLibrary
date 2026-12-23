// 1.9.0 without a browser: German as study time, the evening before a shift, the tidy-up after weeks away, the book club,
// one step back, dates for Citrus, and import files with the quirks real exports have. Made-up data only.
globalThis.localStorage = { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; }, key(i) { return Object.keys(this._)[i]; }, get length() { return Object.keys(this._).length; } };
process.env.TZ = 'Asia/Riyadh';
import { checker } from './helpers-node.mjs';
const { check, bad } = checker();
const M = await import('../docs/js/media.js'), R = await import('../docs/js/roster.js'), P = await import('../docs/js/picks.js'), HUB = await import('../docs/js/hub.js'), store = await import('../docs/js/store.js');
const at = (x) => new Date(`${x}+03:00`), D = (k, start = '08:00', end = '20:00', type = 'D') => ({ date: k, kind: 'work', code: type + '1', type, start, end }), O = (k) => ({ date: k, kind: 'off', code: '' });
R.set({ app: 'mandarin', contract: 2, updatedAt: '2026-12-01T05:00:00Z', me: { name: 'Dr Test Me', key: 'id:1' }, roster: { 'id:1': { name: 'Dr Test Me', unit: 'gp', days: {} } }, legend: {},
  days: [O('2026-12-20'), D('2026-12-21'), D('2026-12-22', '09:00', '21:00'), D('2026-12-23'), D('2026-12-24'), O('2026-12-25'), O('2026-12-29'), D('2026-12-30'), D('2026-12-31')] });
const mk = (f, d = '2026-12-10') => { const m = M.makeRecord({ startedAt: d, ...f }, at(`${d}T10:00:00`).getTime()); return m; };
const lib = (...l) => ({ media: Object.fromEntries(l.map(f => { const m = mk(f); return [m.id, m]; })), meta: {}, deleted: {} });

console.log('the evening before a shift');
const s1 = lib({ id: 'f', kind: 'movie', title: 'Long Test Film', runtime: 115, status: 'doing' }, { id: 'e', kind: 'show', title: 'Test Series', runtime: 45, total: 20, status: 'doing' }, { id: 'c', kind: 'manga', title: 'Test Comic', total: 90, status: 'doing' });
const day = (x) => P.dayFor(at(x));
check(day('2026-12-29T14:00:00').min === 180, 'day off, afternoon: three hours');
check(day('2026-12-29T22:00:00').min === 90 && !P.picksFor(s1, at('2026-12-29T22:00:00')).picks.some(p => p.kind === 'movie'), 'day off, 22:00, work at 08:00: 90 minutes, no film');
check(day('2026-12-23T21:15:00').min === 45 && P.picksFor(s1, at('2026-12-23T21:15:00')).picks[0].minutes <= 45, 'home at 21:15, work again tomorrow: one episode');
check(day('2026-12-23T23:00:00').min === 30 && /Work at 08:00/.test(day('2026-12-23T23:00:00').why), `23:00: "${day('2026-12-23T23:00:00').why}"`);
check(day('2026-12-24T00:40:00').late && P.picksFor(s1, at('2026-12-24T00:40:00')).picks[0]?.kind === 'manga', 'after midnight before a shift: sleep first, a chapter at most');
check(day('2026-12-24T21:15:00').min === 120 && P.picksFor(s1, at('2026-12-24T21:15:00')).picks.some(p => p.kind === 'movie'), 'no shift tomorrow: a film is allowed');
check(day('2026-12-31T21:15:00').min === 45 && day('2027-01-01T10:00:00').kind === 'unknown', 'past the end of the rota: not a day off, just not known');

console.log('in German');
let g = lib({ id: 'b', kind: 'book', title: 'Test Stories in German for Beginners', total: 200, status: 'doing' }, { id: 'e', kind: 'show', title: 'Test Series', runtime: 45, total: 20, status: 'doing' }, { id: 'f', kind: 'movie', title: 'Test Film', runtime: 100, status: 'doing' }, { id: 'al', kind: 'album', title: 'Learn German songs', status: 'doing', total: 10 });
check(M.isGerman(g.media.b) && !M.isGerman(g.media.e) && !M.isGerman(g.media.al), 'a title that says "in German" counts by itself; albums never');
check(!M.isGerman(M.setGerman(g, 'b', false).media.b) && M.isGerman(M.setGerman(g, 'e', true).media.e), 'your own mark always wins');
g = M.setGerman(M.setGerman(g, 'e', true), 'f', true);
g = M.logProgress(g, 'b', { n: 10, date: '2026-12-23' }).state; g = M.logProgress(g, 'e', { n: 1, date: '2026-12-22' }).state; g = M.finish(g, 'f', { date: '2026-12-20' });
const de = M.germanBetween(g, '2026-12-20', '2026-12-23');
check(de.days['2026-12-23'] === 30 && de.days['2026-12-22'] === 45 && de.days['2026-12-20'] === 100 && de.minutes === 175, 'minutes: 3 a page in German, an episode, a film on the day it was finished');
const st = HUB.buildStatus(g, at('2026-12-23T21:30:00')), gm = st.metrics[0];
check(gm.key === 'german-minutes' && gm.value === 30 && gm.date === '2026-12-23' && st.extra.german.week === 175, 'status.json: german-minutes is today’s, the week in extra');
check(P.germanPick(g, at('2026-12-25T11:00:00')).media.id && P.germanPick(g, at('2026-12-23T21:00:00')) === null, 'something in German on a free day, nothing on a shift day');
check(P.germanPick(M.logProgress(g, 'b', { n: 10, date: '2026-12-25' }).state, at('2026-12-25T12:00:00')).done, 'done for today after 20 minutes');

console.log('weeks away');
const old = lib(...Array.from({ length: 14 }, (_, i) => ({ id: `t${i}`, kind: ['book', 'show', 'manga', 'game'][i % 4], title: `Waiting Test ${i}`, total: 100, status: 'doing', ...(i === 1 ? { progress: 5 } : {}) })));
const tidy = M.tidyShelf(old, ['t0']);
check(M.nowPlaying(tidy).length === 1 && tidy.media.t2.status === 'planned' && tidy.media.t2.triage === 'want' && !tidy.media.t2.startedAt && tidy.media.t1.status === 'paused' && tidy.media.t1.progress === 5 && Object.keys(tidy.media).length === 14, 'one kept, untouched ones back in the backlog, started ones on hold, none lost');
const rt = store.mergeStates({ ...tidy, updatedAt: 2 }, { ...old, updatedAt: 1 }); check(M.nowPlaying(rt).length === 1, 'and it holds after a merge with the old copy');

console.log('the book club');
let c = lib({ id: 'b', kind: 'book', title: 'Club Test Novel', total: 320, status: 'doing', progress: 100, clubOn: '2026-12-30' });
const plan = M.clubPlan(c.media.b, at('2026-12-23T12:00:00'), P.dayWeight), off = M.clubPlan(c.media.b, at('2026-12-25T12:00:00'), P.dayWeight);
check(plan.left === 220 && plan.days === 7 && plan.today < off.today, `pages per day: ${plan.today} on a shift day, ${off.today} on a day off`);
c = M.logProgress(c, 'b', { n: plan.today, date: '2026-12-23' }).state; check(M.clubPlan(c.media.b, at('2026-12-23T21:00:00'), P.dayWeight).done, 'today’s pages done');
let sim = lib({ id: 'b', kind: 'book', title: 'x', total: 320, status: 'doing', progress: 100, clubOn: '2026-12-30' }); for (let d = 23; d < 30; d++) { const p = M.clubPlan(sim.media.b, at(`2026-12-${d}T12:00:00`), P.dayWeight); if (p?.today) sim = M.logProgress(sim, 'b', { n: p.today, date: `2026-12-${d}` }).state; }
check(sim.media.b.progress === 320, 'reading what it says finishes the book by the meeting');
const dt = HUB.buildStatus(c, at('2026-12-23T12:00:00')).dates; check(dt.length === 1 && dt[0].date === '2026-12-30' && dt[0].kind === 'plan' && dt[0].id === 'club-b' && dt[0].lead === 3, 'the meeting goes to Citrus as a date');
check(M.clubPlan(c.media.b, at('2027-01-02T12:00:00')) === null && M.clubBooks(c, at('2027-01-02T12:00:00'))[0].past && !M.clubBooks(c, at('2027-02-02T12:00:00')).length, 'after the meeting: asked for two weeks, then quiet');

console.log('small bugs');
let b = lib({ id: 'e', kind: 'show', title: 'Test Series', runtime: 45, total: 20, status: 'doing' }); b = M.stepBack(M.logProgress(M.logProgress(b, 'e', { n: 3 }).state, 'e', { n: 1 }).state, 'e');
const wk = M.thisWeek(b); check(b.media.e.progress === 3 && wk.eps === 3 && wk.minutes === 135, 'one back takes the episode and its minutes out of the week too');
let al = lib({ id: 'al', kind: 'album', title: 'Test Album', total: 10, runtime: 40, status: 'doing' }); al = M.finish(M.logProgress(al, 'al', { n: 10 }).state, 'al'); check(M.thisWeek(al).minutes === 40, 'an album logged track by track counts once');

console.log('import files as they really come');
const imdb = '\uFEFFConst,Your Rating,Date Rated,Title,Original Title,URL,Title Type,IMDb Rating,Runtime (mins),Year,Genres,Num Votes,Release Date,Directors\r\ntt1,9,2026-11-02,The Test Samurai,Tesuto no Samurai,https://x,Movie,8.6,207,1954,"Action, Drama",1,1954-04-26,Test Director\r\ntt2,8,2026-10-01,Test Hospital,Test Hospital,https://x,TV Series,8,45,2011,Drama,1,2011-01-01,\r\ntt3,7,2026-10-02,"A, Quoted ""Test""","A, Quoted ""Test""",https://x,TV Episode,8,45,2011,Drama,1,2011-01-01,\r\n';
const im = M.parseExport(imdb, { mode: 'done' }); check(im.source === 'IMDb' && im.items.length === 2 && im.items[0].orig === 'Tesuto no Samurai' && im.items[1].kind === 'show', 'IMDb: byte mark, Windows line ends, episodes left out');
const gr = M.parseExport('Book Id,Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Original Publication Year,Date Read,Exclusive Shelf,Bookshelves,My Review,Read Count\n1,"Test Saga (Test Series, #2)",A Writer,"=""123""","=""9781234567890""",0,300,1999,,currently-reading,"german, book-club","line one\nline two, with comma",1\n');
check(gr.items.length === 1 && gr.items[0].title === 'Test Saga' && gr.items[0].status === 'doing' && gr.items[0].total === 300, 'Goodreads: a review over two lines, a series number, reading now');
const mal = M.parseExport('<?xml version="1.0"?><myanimelist><manga><manga_mangadb_id>5</manga_mangadb_id><manga_title><![CDATA[Test Doctor]]></manga_title><manga_chapters>162</manga_chapters><my_read_chapters>12</my_read_chapters><my_start_date>0000-00-00</my_start_date><my_score>0</my_score><my_status>Reading</my_status></manga></myanimelist>');
check(mal.items[0].kind === 'manga' && mal.items[0].progress === 12 && mal.items[0].status === 'doing' && !mal.items[0].startedAt, 'MyAnimeList: a comic half way');
const twice = M.upsertMany(M.upsertMany({ media: {} }, [...im.items, ...gr.items, ...mal.items]).state, [...im.items, ...gr.items, ...mal.items]); check(twice.added === 0 && Object.keys(twice.state.media).length === 4, 'the same files again add nothing');
check(M.parseExport('hello').error && M.parseExport('').error && M.parseSteam('not steam').error, 'a wrong file says so');

console.log(bad() ? `\n${bad()} FAILED` : '\nall passed');
process.exit(bad() ? 1 : 0);
