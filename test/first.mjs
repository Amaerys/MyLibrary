// The first sign-in at a new address: a phone with nothing on it (or one title added before signing in) pulls the library an
// older version left on Drive weeks ago, in both layouts (one state.json; core + 16 parts), loses nothing, writes the union back,
// and shows one calm "tidy up" instead of a wall. Then German, the book club, and Undo on the real screen. Made-up data only.
import { chromium, serve, sleep, checker } from './helpers.mjs';
import { createFakeGoogle } from './fake-google.mjs';
import { split } from '../docs/js/cloudparts.js';
const { server, url } = await serve(), browser = await chromium.launch(), { check, bad } = checker();
const at = Date.parse('2026-11-18T18:00:00Z'), kinds = ['book', 'movie', 'anime', 'manga', 'game', 'show', 'album'];
const old = () => ({ app: 'sudachi', version: 1, updatedAt: at + 100, meta: {}, deleted: {}, stamps: {}, migrated: { from: 'skipped', at, counts: {} }, settings: { driveFolder: 'My Apps' },
  media: Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`x${i}`, { id: `x${i}`, kind: kinds[i % 7], title: i ? `Waiting Test ${i}` : 'Test Stories in German for Beginners', status: 'doing', score: 0, flags: {}, progress: 0, total: i % 7 === 1 ? 0 : 200, genres: [], log: [], plays: [], quotes: [], creator: '', startedAt: '2026-11-18', finishedAt: '', src: 'manual', extId: '', malId: '', cover: '', coverTried: '2026-12-20', createdAt: at + i, at: at + i }])) });
const until = async (p, fn, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(150); } return false; };
const PATH = ['My Apps', 'hub', 'sudachi'], state = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('sudachi.state.v1') || 'null'));
const onDrive = (g) => { const m = {}; for (let i = 0; i < 16; i++) Object.assign(m, g.readJsonAt(PATH, `media-${String(i).padStart(2, '0')}.json`)?.media || {}); return m; };
for (const layout of ['one file', 'parts']) {
  console.log(`an older copy on Drive: ${layout}`);
  const g = createFakeGoogle(), dir = g.path(PATH); g.files.get(dir).appProperties = { citrusApp: 'sudachi' };
  if (layout === 'one file') g.put('state.json', dir, old());
  else { const { core, parts } = split(old()); g.put('state.json', dir, core).appProperties = { rev: 'r1' }; for (const [n, x] of Object.entries(parts)) g.put(n, dir, x).appProperties = { rev: `r-${n}` }; }
  const day = (date, kind) => kind === 'off' ? { date, kind, code: '' } : { date, kind: 'work', code: 'D1', type: 'D', start: '08:00', end: '20:00' };
  g.put('shifts.json', g.path(['My Apps', 'hub', 'mandarin']), { app: 'mandarin', contract: 2, updatedAt: '2026-12-23T05:00:00Z', me: { name: 'Dr Test Me', key: 'id:1' }, legend: {}, roster: { 'id:1': { name: 'Dr Test Me', unit: 'gp', days: {} } }, days: [day('2026-12-24', 'work'), day('2026-12-25', 'off'), day('2026-12-26', 'off'), day('2026-12-27', 'work')] });
  const ctx = await browser.newContext({ viewport: { width: 384, height: 832 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' });
  await g.attach(ctx); const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.setDefaultTimeout(60000);
  await p.route(/anilist|kitsu|tenrai|openlibrary|googleapis\.com\/books|wikidata|wikipedia|steamstatic|musicbrainz|coverartarchive/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await p.clock.install({ time: new Date('2026-12-25T11:00:00+03:00') });
  await p.goto(url); await p.waitForSelector('.first-go');
  check(await p.locator('.first-go').innerText() === 'Sign in with Google', 'the first screen offers the sign-in');
  if (layout === 'parts') { await p.click('.first .kc[data-k=manga]'); await p.fill('.first-in', 'Added Before Signing In'); await p.click('.first-row .btn'); check(await until(p, () => /Added Before/.test(document.querySelector('#view-today').innerText)), 'one title typed on the first screen is on the shelf'); await p.click('.needs button:has-text("Sign in")'); }
  else await p.click('.first-go');
  const want = layout === 'parts' ? 15 : 14;
  check(await until(p, () => Object.keys(JSON.parse(localStorage.getItem('sudachi.state.v1') || '{}').media || {}).length >= 14), 'the library is back');
  let s = await state(p); check(Object.keys(s.media).length === want && s.media.x3.title === 'Waiting Test 3', `${want} titles, none lost`);
  check(await until(p, () => !window.__sudachi.rt.syncing && !window.__sudachi.rt.saveDirty), 'synced');
  await p.evaluate(() => window.__sudachi.saveStateNow()); check(Object.keys(onDrive(g)).length === want, 'Drive holds them all, in parts');
  check(!(await p.locator('.sheet').count()), 'no question pops up on the way');
  await p.evaluate(() => scrollTo(0, 0)); const t = await p.locator('#view-today').innerText();
  check(/Day off/.test(t) && /Welcome back|A quick tidy/.test(t) && !/Still on/.test(t), 'one calm line, not a wall of "still on this?"');
  await p.click('.card.back .btn'); await p.click('.tidy-r:has-text("in German")'); await p.click('.tidy-foot .btn'); await sleep(500);
  s = await state(p); check(Object.values(s.media).filter(m => m.status === 'doing').length === (layout === 'parts' ? 2 : 1) && Object.keys(s.media).length === want, 'tidied in one go');
  await p.click('.toast button:has-text("Undo")'); await sleep(500); s = await state(p); check(Object.values(s.media).filter(m => m.status === 'doing').length === want, 'Undo brings the shelf back');
  await p.click('.card.back .btn'); await p.click('.tidy-r:has-text("in German")'); await p.click('.tidy-foot .btn'); await sleep(500);
  const card = p.locator('.decard, .card.pick').filter({ hasText: 'in German' }).first(); await card.locator('button.btn:has-text(" p")').first().click(); await sleep(500);
  s = await state(p); check(s.media.x0.progress > 0 && s.media.x0.log.length === 1, `one tap logs the German book (${s.media.x0.progress} pages)`);
  await p.evaluate(() => window.__sudachi.publish()); const st = g.readJsonAt(PATH, 'status.json');
  check(st.metrics[0].key === 'german-minutes' && st.metrics[0].value === s.media.x0.log[0].m && Array.isArray(st.dates), `Citrus gets ${st.metrics[0].value} German minutes`);
  await p.evaluate(() => { const w = window.__sudachi; w.store.update(x => w.M.updateMedia(x, 'x7', { status: 'doing', clubOn: '2026-12-31' })); }); await sleep(400);
  const club = p.locator('.needs .ny-row:has-text("book club")'); check(await club.count() === 1, `the book club asks for today’s pages (${(await club.innerText()).split('\n')[1]})`);
  await club.locator('button').click(); await sleep(500); check(!(await p.locator('.needs .ny-row:has-text("book club")').count()), 'logged: it goes quiet for today');
  check(!errs.length, `no page errors ${errs.slice(0, 2).join(' | ')}`);
  await ctx.close();
}
await browser.close(); server.close();
console.log(bad() ? `\n${bad()} FAILED` : '\nall passed'); process.exit(bad() ? 1 : 0);
