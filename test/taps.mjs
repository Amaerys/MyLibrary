// 1.11.0, few taps: the exact page from the shelf, adding a title you just heard about, the +1 buttons above the tabs on a phone, the
// keyboard's Enter, sheets that stay above the keyboard, and a start on a weak signal. Made-up data only.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium, serve, page, root, sleep, checker } from './helpers.mjs';
import { state, shifts } from './fixture.mjs';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const { server, url } = await serve(), browser = await chromium.launch(), { check, bad } = checker();

const S = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('sudachi.state.v1'))), focus = (p) => p.evaluate(() => document.activeElement?.getAttribute('aria-label') || '');
const quiet = (p) => p.route(/anilist|kitsu|tenrai|openlibrary|googleapis\.com\/books|wikidata|wikipedia|steamstatic|musicbrainz|coverartarchive/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
const time = '2026-11-16T21:15:00+03:00';
console.log('a tired evening, on the phone');
{
  const { p, ctx, errors } = await page(browser, { width: 384, height: 832, time, seed: state, shifts }); await quiet(p); await p.goto(url); await sleep(700);
  const fit = await p.evaluate(() => { const n = document.querySelector('nav.tabs').getBoundingClientRect().top; return [...document.querySelectorAll('.shelf .pc-acts .btn')].slice(0, 6).every(b => b.getBoundingClientRect().bottom <= n); });
  check(fit, 'the +1 and ✓ buttons of the shelf are in view without scrolling');
  const at = p.locator('.shelf .pc:has-text("A Made-Up Novel") .pc-at'); check(/p\. 120 \/ 340/.test(await at.innerText()), 'the shelf says where you are');
  await at.click(); await sleep(300); check(await focus(p) === 'Progress now', 'one tap on it: the number is ready to type');
  await p.keyboard.type('143'); await p.keyboard.press('Enter'); await sleep(400);
  let s = await S(p); check(s.media.b1.progress === 143 && s.media.b1.log.at(-1).n === 23 && s.media.b1.log.at(-1).d === '2026-11-16' && !(await p.locator('.sheet').count()), 'Enter saves page 143 and logs the 23 pages for today');
  await p.click('.toast button:has-text("Undo")'); await sleep(400); check((await S(p)).media.b1.progress === 120, 'Undo puts it back');
  await p.click('.shelf .pc:has-text("The Test Kitchen") .pc-at'); await sleep(300); await p.keyboard.type('8'); await p.keyboard.press('Enter'); await sleep(400);
  check(/Finished!/.test(await p.locator('.sheet').innerText()), 'the last episode opens the finish sheet'); await p.keyboard.press('Escape'); await sleep(400);
  await p.click('.shelf .pc:has-text("Test Quest") .pc-at'); await sleep(300); check(await focus(p) === 'Hours played', 'a game asks for the hours you just played'); await p.keyboard.type('1.5'); await p.keyboard.press('Enter'); await sleep(400);
  check((await S(p)).media.g1.minutes === 1350, '1.5 hours are added to the game');
  await p.click('.shelf .pc:has-text("A Made-Up Novel") .pc-hit'); await sleep(300); await p.fill('.sheet input[aria-label="Progress now"]', '150'); await p.press('.sheet input[aria-label="Progress now"]', 'Enter'); await sleep(400);
  check((await S(p)).media.b1.progress === 150 && await p.locator('.sheet').count() === 1 && await p.locator('.toast button:has-text("Undo")').count() === 1, 'inside a title Enter logs too, with Undo');
  await p.keyboard.press('Escape'); await sleep(400);
  console.log('a title you just heard about');
  await p.click('#btnLog'); await sleep(300); await p.click('.pm-opt:has-text("Add a title")'); await sleep(300); check(await focus(p) === 'Title', 'Add a title: the keyboard is up at once');
  await p.click('.search .kc:has-text("Books")'); await p.fill('.search input[aria-label=Title]', 'Heard On The Ward'); await p.press('.search input[aria-label=Title]', 'Enter'); await sleep(400); await p.press('.sheet input[aria-label=Title]', 'Enter'); await sleep(400);
  s = await S(p); check(Object.values(s.media).some(m => m.title === 'Heard On The Ward' && m.kind === 'book' && m.status === 'planned'), 'nothing found: Enter opens the form with the title in it, Enter again puts it in the backlog');
  await p.click('#btnLog'); await sleep(300); await p.click('.pm-opt:has-text("Add a title")'); await sleep(300); await p.keyboard.type('Another One'); await p.keyboard.press('Enter'); await sleep(400); await p.press('.sheet input[aria-label=Title]', 'Enter'); await sleep(400);
  check(Object.values((await S(p)).media).some(m => m.title === 'Another One' && m.kind === 'book'), 'the next one starts with the kind you used last: two taps and the title');
  check(!errors.length, `no page errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close();
}

console.log('a saved note');
{
  const seed = structuredClone(state); seed.media.b1.review = 'What I thought of it'; const { p, ctx } = await page(browser, { width: 384, height: 832, time, seed, shifts }); await quiet(p); await p.goto(url); await sleep(600);
  await p.click('.shelf .pc:has-text("A Made-Up Novel") .pc-hit'); await sleep(300); check(await p.inputValue('.sheet textarea.note') === 'What I thought of it', 'shows in its box when the title is opened again'); await ctx.close();
}

console.log('the keyboard');
{
  const { p, ctx, errors } = await page(browser, { time, seed: state, shifts }); await p.goto(url); await sleep(600);
  check(/interactive-widget=resizes-content/.test(await p.locator('meta[name=viewport]').getAttribute('content')), 'the page gives the keyboard its room, so a sheet’s Save stays above it');
  await p.setViewportSize({ width: 390, height: 470 }); await sleep(200);
  check(!(await p.locator('nav.tabs').isVisible()), 'with the keyboard up the tabs step aside');
  await p.evaluate(() => document.querySelector('#btnLog').click()); await sleep(300); await p.click('.pm-opt:has-text("Add a title")'); await sleep(300);
  const see = await p.evaluate(() => { const b = document.querySelector('.search input').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }); check(see, 'the box is in view above the keyboard');
  await p.keyboard.press('Escape'); await sleep(400);
  await p.setViewportSize({ width: 390, height: 844 }); await sleep(200); check(await p.locator('nav.tabs').isVisible(), 'and come back after it');
  check(!errors.length, `no page errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close();
}

console.log('a weak signal: the start does not wait for every file in turn');
{
  let hang = false;
  const srv = http.createServer((q, r) => { if (hang) return; let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(fs.readFileSync(f)); }).listen(0);
  await new Promise(r => srv.on('listening', r)); const at = `http://localhost:${srv.address().port}/`, ctx = await browser.newContext({ timezoneId: 'Asia/Riyadh' }), p = await ctx.newPage();
  await ctx.route(/fonts\.(googleapis|gstatic)\.com|accounts\.google\.com/, r => r.fulfill({ status: 200, body: '' }));
  await p.goto(at); await p.evaluate(() => navigator.serviceWorker.ready); await sleep(1000); await p.goto(at); await sleep(1000);
  hang = true; const t0 = Date.now(); await p.goto(at, { waitUntil: 'commit' }); await p.waitForSelector('section.view.active h1', { state: 'attached', timeout: 60000 }); const ms = Date.now() - t0;
  check(ms < 6000, `the server hangs: the app is up from the saved copy after ${(ms / 1000).toFixed(1)} s (one wait, not one per import level)`);
  await ctx.close(); srv.closeAllConnections(); srv.close();
}
await browser.close(); server.close();
console.log(bad() ? `\n${bad()} FAILED` : '\nall passed'); process.exit(bad() ? 1 : 0);
