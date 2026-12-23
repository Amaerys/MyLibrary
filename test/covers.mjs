// 1.12.0: covers come by themselves (what is on the screen first, a catalogue that is down is not the end), and the Library's filters
// and sorting survive a refresh. Made-up data and made-up catalogues only.
import { chromium, serve, page, sleep, checker } from './helpers.mjs';
import { state } from './fixture.mjs';
const { server, url } = await serve(), browser = await chromium.launch(), { check, bad } = checker();
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAB4AAAAeCAIAAAC0Ujn1AAAAKUlEQVR4nO3NMQEAAAgDoGn/zlrCRwAcMzNTAwAAAAAAAAAAAAAAAAAAwA0LZwABnZ1p5gAAAABJRU5ErkJggg==', 'base64');
const S = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('sudachi.state.v1')));
const seed = structuredClone(typeof state === 'function' ? state() : state); const proto = Object.values(seed.media).find(m => m.kind === 'anime') || Object.values(seed.media)[0];
for (let i = 0; i < 90; i++) seed.media[`an${i}`] = { ...proto, id: `an${i}`, kind: 'anime', title: `Invented Series ${String(i).padStart(2, '0')}`, orig: '', en: '', status: 'done', finishedAt: '', cover: '', coverTried: '2026-12-20', src: 'mal', extId: i % 3 ? String(1000 + i) : '', malId: i % 3 ? String(1000 + i) : '', log: [], score: 7, createdAt: 1700000000000, at: 1700000000000 };
seed.media.an1.cover = 'https://pics.example/gone.png';
const asked = []; let kitsuUp = false;
async function net(p) {
  await p.route(/anilist|openlibrary|googleapis\.com\/books|wikidata|wikipedia|steamstatic|musicbrainz|coverartarchive|tenrai|kitsu|pics\.example/, (r) => {
    const u = decodeURIComponent(r.request().url()), json = (j, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(j) });
    if (/pics\.example\/gone/.test(u)) return r.fulfill({ status: 404 }); if (/pics\.example/.test(u)) return r.fulfill({ status: 200, contentType: 'image/png', body: png });
    asked.push(u); if (/anilist/.test(u)) return json({}, 403);
    if (/kitsu/.test(u)) { if (!kitsuUp) return json({}, 503); const ids = u.match(/externalId\]=([\d,]+)/)?.[1].split(',') || []; return json({ data: ids.map((x) => ({ attributes: { externalId: x }, relationships: { item: { data: { type: 'anime', id: x } } } })), included: ids.map((x) => ({ type: 'anime', id: x, attributes: { posterImage: { medium: `https://pics.example/k${x}.png` } } })) }); }
    if (/tenrai.*\?q=/.test(u)) { const t = u.match(/q=([^&]+)/)[1]; return json({ data: [{ title: t, images: { jpg: { image_url: `https://pics.example/q${encodeURIComponent(t)}.png` } } }] }); }
    if (/tenrai/.test(u)) return json({ data: { images: { jpg: { image_url: `https://pics.example/m${u.split('/').pop()}.png` } } } });
    return json({});
  });
}
console.log('filters stay after a refresh');
const time = '2026-12-28T21:15:00+03:00';
{
  const { p, ctx, errors } = await page(browser, { width: 412, height: 900, time, seed }); await net(p); await p.goto(`${url}#library`); await sleep(700);
  await p.click('.lib-st button:has-text("Finished")'); await p.click('.kchips .kc:has-text("Anime")'); await p.click('.lib-more'); await p.selectOption('select[aria-label=Sort]', 'title');
  await p.selectOption('select[aria-label="Tier at least"]', { index: 4 }); await sleep(200);
  const look = () => p.evaluate(() => ({ st: document.querySelector('.lib-st .active').textContent, kind: document.querySelector('.kchips .on').textContent, sort: document.querySelector('select[aria-label=Sort]').value, tier: document.querySelector('select[aria-label="Tier at least"]').value, n: document.querySelectorAll('.wall .pc').length }));
  const a = await look(); await p.reload(); await sleep(700); if (!(await p.locator('.lib-panel').count())) await p.click('.lib-more'); const b = await look();
  check(/Finished/.test(b.st) && /Anime/.test(b.kind) && b.sort === 'title' && b.tier !== '0' && JSON.stringify(a) === JSON.stringify(b), `kind, status, sorting and filters are as they were left: ${b.st}, ${b.sort}`);
  await p.evaluate(() => localStorage.setItem('sudachi.libfilters', '{"sort":"nonsense","min":99,"kind":"x"}')); await p.reload(); await sleep(600); if (!(await p.locator('.lib-panel').count())) await p.click('.lib-more'); const c = await look(); check(c.sort === 'recent' && c.tier === '0', 'a value that no longer exists falls back to the start');
  await p.click('.lib-st button:has-text("Finished")'); await p.click('.kchips .kc:has-text("Anime")'); await sleep(200);
  console.log('covers, with AniList and Kitsu down');
  const order = await p.evaluate(() => [...document.querySelectorAll('.wall .pc-t')].map(x => x.textContent)), top = await p.evaluate(() => [...document.querySelectorAll('.wall .cover[data-cv]')].slice(0, 6).map(x => x.dataset.cv));
  await p.waitForFunction((ids) => ids.every(id => document.querySelector(`.cover[data-cv="${id}"] img`)), top, { timeout: 25000 }).catch(() => {});
  const s = await S(p), have = Object.values(s.media).filter(m => m.cover && m.kind === 'anime'); check(top.every(id => s.media[id].cover), `the ones on the screen have their picture first (${have.length} so far), though every one was marked "tried"`);
  check(JSON.stringify(order) === JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('.wall .pc-t')].map(x => x.textContent))), 'nothing moved while they came in');
  await p.waitForFunction(() => /pics\.example\/m1001/.test(JSON.parse(localStorage.getItem('sudachi.state.v1')).media.an1.cover), null, { timeout: 25000 }).catch(() => {});
  check(/pics\.example\/m1001/.test((await S(p)).media.an1.cover), 'a saved picture that is gone was looked up again and replaced');
  check(asked.filter(u => /anilist/.test(u)).length <= 2 && asked.filter(u => /kitsu/.test(u)).length <= 2, 'the catalogues that are down were not asked again and again');
  console.log('covers, with Kitsu up: many at once');
  kitsuUp = true; asked.length = 0; await p.reload(); const n = () => S(p).then(x => Object.values(x.media).filter(m => /^an/.test(m.id) && m.cover).length); await p.waitForFunction(() => Object.values(JSON.parse(localStorage.getItem('sudachi.state.v1')).media).filter(m => /^an/.test(m.id) && m.malId && !m.cover).length === 0, null, { timeout: 15000 }).catch(() => {});
  check(asked.filter(u => /mappings/.test(u)).length <= 4 && (await n()) >= 60, `${await n()} covers after ${asked.filter(u => /mappings/.test(u)).length} questions to Kitsu`);
  console.log('Add a title, with AniList down');
  await p.click('#btnLog'); await sleep(300); await p.click('.pm-opt:has-text("Add a title")'); await sleep(300); await p.click('.search .kc:has-text("Anime")'); await p.fill('.search input[aria-label=Title]', 'Some New Show'); await sleep(2500);
  check(/Some New Show/.test(await p.locator('.search .sr-web .web').first().innerText()), 'the search still finds it, through MyAnimeList');
  check(!errors.filter(e => !/40[34]|503|Failed to load/.test(e)).length, `no page errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close();
}
await browser.close(); server.close(); console.log(bad() ? `\n${bad()} FAILED` : '\nall passed'); process.exit(bad() ? 1 : 0);
