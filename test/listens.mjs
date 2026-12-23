// Music you play (ListenBrainz): what counts as an album, no play counted twice, nothing of yours changed or brought back, and the
// helper on Cloudflare that asks for it. Made-up artists and a made-up listener only.
import { chromium, serve, page, sleep, checker } from './helpers.mjs';
import { state } from './fixture.mjs';
globalThis.location ||= { href: 'https://mylibrary.example/' }; globalThis.localStorage ||= { getItem: () => null, setItem() {}, removeItem() {} };
const L = await import('../docs/js/listens.js'), B = await import('../docs/js/brainz.js'), M = await import('../docs/js/media.js'), W = await import('../worker/index.js'), ST = await import('../docs/js/store.js');
const { check, bad } = checker(); const T0 = Math.floor(Date.parse('2026-12-20T18:00:00+03:00') / 1000);
let clock = T0; const uu = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const play = (track, artist, album = '', m = null, ts = (clock += 200)) => ({ listened_at: ts, track_metadata: { track_name: track, artist_name: artist, ...(album ? { release_name: album } : {}), additional_info: {}, ...(m ? { mbid_mapping: m } : {}) } });
const night = { release_mbid: uu(1), release_group_mbid: uu(101), caa_id: 77, caa_release_mbid: uu(1) };
const plays = [
  ...['One', 'Two', 'Three', 'Four', 'One', 'One - Remastered 2011', 'Two (feat. A Guest)'].map(t => play(t, 'Made Up Band', 'Night Drive (Deluxe Edition)', night)), play('Five', 'Made Up Band feat. Somebody', '', night),
  ...Array.from({ length: 9 }, () => play('Hit Song', 'Solo Person', 'Hit Song', { release_mbid: uu(2), release_group_mbid: uu(102) })),
  play('Doubtful', 'Two Albums'), play('Known One', 'Home Singer'), play('Known Two', 'Home Singer', 'Kitchen Tapes'), play('Known Three', 'Home Singer', 'Kitchen Tapes'),
  play('A', 'Old Friend', 'Already Rated'), play('B', 'Old Friend', 'Already Rated'), play('C', 'Old Friend', 'Already Rated'), play('أغنية', 'فنان', 'ألبوم'), play('أغنية ٢', 'فنان', 'ألبوم'), play('أغنية ٣', 'فنان', 'ألبوم'),
];
const rg = (n, title, artist, type = 'Album', more = {}) => ({ id: uu(n), title, 'primary-type': type, 'secondary-types': [], 'first-release-date': '2019-05-01', score: 100, 'artist-credit': [{ name: artist }], ...more });
const asked = []; let all = plays, down = false;
const reply = (path) => { const u = new URL(path, 'https://x/'), q = u.searchParams.get('query') || ''; asked.push(u.pathname + u.search);
  if (/listens/.test(u.pathname)) { if (u.searchParams.get('user') === 'nobody') return null; const min = +u.searchParams.get('min_ts') || 0, max = +u.searchParams.get('max_ts') || Infinity; let l = all.filter(x => x.listened_at > min && x.listened_at < max).sort((a, b) => b.listened_at - a.listened_at); return { payload: { listens: min ? l.slice(-1000) : l.slice(0, 1000) } }; }
  if (u.pathname.endsWith(uu(1))) return { id: uu(1), 'artist-credit': [{ name: 'Made Up Band' }], media: [{ 'track-count': 10 }], 'release-group': rg(101, 'Night Drive', 'Made Up Band') };
  if (u.pathname.endsWith(uu(2))) return { id: uu(2), 'artist-credit': [{ name: 'Solo Person' }], media: [{ 'track-count': 1 }], 'release-group': rg(102, 'Hit Song', 'Solo Person', 'Single') };
  if (/recording/.test(u.pathname)) { const rel = (n, t) => ({ id: uu(n), title: t, status: 'Official', date: '2020', 'track-count': 8, 'artist-credit': [{ name: 'x' }], 'release-group': { id: uu(n), title: t, 'primary-type': 'Album', 'secondary-types': [] } });
    if (/Doubtful/.test(q)) return { recordings: [{ score: 100, title: 'Doubtful', 'artist-credit': [{ name: 'Two Albums' }], releases: [rel(201, 'First'), rel(202, 'Second')] }] };
    if (/Known One/.test(q)) return { recordings: [{ score: 100, title: 'Known One', 'artist-credit': [{ name: 'Home Singer' }], releases: [{ ...rel(203, 'Kitchen Tapes'), 'artist-credit': [{ name: 'Home Singer' }] }] }] }; return { recordings: [] }; }
  if (/release-group/.test(u.pathname)) return { 'release-groups': /Kitchen/.test(q) ? [rg(203, 'Kitchen Tapes', 'Home Singer')] : [] };
  return {}; };
globalThis.fetch = async (u) => { if (down) throw new TypeError('offline'); const j = reply(String(u)); return { ok: !!j, status: j ? 200 : 404, headers: { get: (h) => (/type/.test(h) ? 'application/json' : null) }, json: async () => j }; };
B.setGap(0);

console.log('what counts');
let led = L.absorb(L.emptyLedger('listener'), await L.fetchListens(L.emptyLedger('listener')));
check(led.plays === plays.length && led.upTo === plays.at(-1).listened_at, `every play is read once (${led.plays})`);
led = await L.lookUp(led); const al = (t) => Object.values(led.albums).find(a => a.t === t);
check(al('Night Drive').n === 8 && L.songsOf(al('Night Drive')) === 5, 'deluxe and remastered names are one album, a song without an album joins it');
check(al('Kitchen Tapes').n === 3 && L.songsOf(al('Kitchen Tapes')) === 3, 'a song with no album at all finds it when the match is sure');
check(Object.values(led.lone).some(x => x.t === 'Doubtful' && x.no), 'a song that is on two albums goes on neither');
const s0 = structuredClone(state); s0.media.mine = M.makeRecord({ id: 'mine', kind: 'album', title: 'Already Rated', creator: 'Old Friend', status: 'done', score: 9, review: 'Mine' }); const before = JSON.stringify(s0.media.mine);
let r = L.bringIn(M.setMeta(s0, { listen: led })), names = r.added.map(id => r.state.media[id].title).sort();
check(names.join() === ['Kitchen Tapes', 'Night Drive', 'ألبوم'].join(), `in come: ${names.join(', ')}; not the single played nine times`);
const nd = Object.values(r.state.media).find(m => m.title === 'Night Drive'); check(nd.status === 'done' && !nd.score && nd.year === 2019 && nd.total === 10 && nd.extId === uu(101) && nd.finishedAt === '2026-12-20' && /release\/.*\/77-250/.test(nd.cover), 'heard, no rating, with its year, songs, picture and day');
check(JSON.stringify(r.state.media.mine) === before && L.heardOf(r.state, 'mine').n === 3, 'the album you rated is not touched, and shows its plays');
console.log('again and again');
const same = L.absorb(r.state.meta.listen, await L.fetchListens(r.state.meta.listen)); check(same.plays === led.plays && L.bringIn(M.setMeta(r.state, { listen: same })).added.length === 0, 'reading the same days again counts nothing twice');
all = [...plays, play('Six', 'Made Up Band', 'Night Drive', night, plays[3].listened_at + 7), play('One', 'Made Up Band', 'Night Drive', night)];
const more = L.absorb(r.state.meta.listen, await L.fetchListens(r.state.meta.listen)); check(more.plays === led.plays + 2 && Object.values(more.albums).find(a => a.t === 'Night Drive').n === 10, 'a play the phone sent late still counts');
let s1 = L.takeBack(r.state, [nd.id]); s1 = L.bringIn(M.setMeta(s1, { listen: more })).state; check(!Object.values(s1.media).some(m => m.title === 'Night Drive') && s1.deleted[`media:${nd.id}`], 'an album you undid or deleted does not come back');
check(L.bringIn(M.setMeta(s1, { listen: L.changeUser(s1.meta.listen, 'other') })).added.length === 0, 'not even after changing the username');
check(L.onTheWay(r.state).every(a => a.songs < a.need) && !L.onTheWay(M.setMeta(s0, { listen: led })).some(a => a.title === 'Hit Song'), '“Nearly there” lists albums only');
{ const A = structuredClone(r.state), B2 = structuredClone(r.state); A.updatedAt = 1; B2.updatedAt = 2; B2.meta.listen = more; B2.stamps = { ...(B2.stamps || {}), 'meta:listen': 9e15 }; const m = ST.mergeStates(A, B2); check(m.meta.listen.plays === more.plays && Object.values(m.meta.listen.albums).find(a => a.t === 'Night Drive').n === 10, 'two devices: one count, never the sum'); }
let err = null; try { await L.fetchListens(L.emptyLedger('nobody')); } catch (e) { err = e; } check(err instanceof L.NoUser, 'a wrong name is told apart from a site that is down');
down = true; err = null; try { await L.fetchListens(more); } catch (e) { err = e; } check(err && !(err instanceof L.NoUser), 'no answer: nothing is counted and nothing is lost'); down = false;

console.log('the helper on Cloudflare');
const tg = (p) => W.target(`https://mylibrary.example${p}`)?.url || '';
check(tg('/api/listens?user=some%20one&count=99999&min_ts=5') === 'https://api.listenbrainz.org/1/user/some%20one/listens?count=1000&min_ts=5' && tg('/api/listens?user=a%2F..%2Fb') === '' && tg('/api/listens') === '', 'plays: one name, at most 1000, no other address');
check(tg(`/api/mb/release/${uu(1)}`).startsWith('https://musicbrainz.org/ws/2/release/') && tg('/api/mb/release/../user') === '' && tg('/api/mb/artist?query=x') === '' && /recording\/\?query=x%26y&limit=5/.test(tg('/api/mb/recording?query=x%26y')), 'albums: only the three questions the app asks');
{ // MusicBrainz says nothing: an album with songs enough waits one visit, then comes in; a busy helper is not the end, the site itself is asked too
  const keepFetch = globalThis.fetch, play = (t) => ({ listened_at: 1766000000 + t, track_metadata: { track_name: `Quiet Song ${t}`, artist_name: 'Test Band', release_name: 'Quiet Album', additional_info: {} } });
  let x = L.absorb(L.changeUser(null, 'someone'), [1, 2, 3].map(play).map(L.readListen)); globalThis.fetch = async () => { throw new TypeError('silent'); };
  x = await L.lookUp(x); const add = () => L.bringIn({ media: {}, meta: { listen: x } }).added.length; check(add() === 0, 'one silent visit: it waits'); x = await L.lookUp(x); check(add() === 1, 'the second: it comes in');
  const went = []; globalThis.fetch = async (u) => { went.push(String(u)); return /^\.\/api/.test(u) ? new Response('{"error":"busy"}', { status: 429, headers: { 'content-type': 'application/json' } }) : new Response('{"release-groups":[]}', { headers: { 'content-type': 'application/json' } }); };
  check(Array.isArray((await B.search('release-group', 'a'))['release-groups']) && went.length === 2, 'a busy helper: the site itself answers'); await B.search('release-group', 'b'); went.length = 0; await B.search('release-group', 'c'); check(went.length === 1 && /musicbrainz/.test(went[0]), 'and after two of those it is asked first'); globalThis.fetch = keepFetch; }
{ const env = { ASSETS: { fetch: async () => new Response('site') } }, rq = (p, h = {}, o = {}) => W.default.fetch(new Request(`https://mylibrary.example${p}`, { headers: h, ...o }), env), keepFetch = globalThis.fetch; let tries = 0;
  check(await (await rq('/')).text() === 'site' && (await rq('/api/listens?user=a', { 'sec-fetch-site': 'cross-site' })).status === 403 && (await rq('/api/listens?user=a', {}, { method: 'POST' })).status === 405, 'the site as before; other sites and writing are refused');
  globalThis.fetch = async () => (++tries === 1 ? new Response('<html>Verifying your browser</html>', { headers: { 'content-type': 'text/html' } }) : new Response('{"payload":{"listens":[]}}', { headers: { 'content-type': 'application/json' } }));
  const ok = await rq('/api/listens?user=a', { 'sec-fetch-site': 'same-origin' }); check(ok.status === 200 && (await ok.json()).payload && tries === 2, 'a "checking your browser" page is not passed on as an answer'); globalThis.fetch = keepFetch; }

console.log('in the app');
const { server, url } = await serve(), browser = await chromium.launch(); all = plays; const seed = structuredClone(state); delete seed.meta.listen;
const { p, ctx, errors } = await page(browser, { width: 412, height: 900, time: '2026-12-23T19:00:00+03:00', seed });
await p.route(/anilist|kitsu|tenrai|openlibrary|googleapis\.com\/books|wikidata|wikipedia|steamstatic|coverartarchive|listenbrainz|musicbrainz/, x => x.abort());
await p.route(/\/api\//, x => { const j = reply(x.request().url().replace(/^.*\/api\//, 'https://x/')); return x.fulfill({ status: j ? 200 : 404, contentType: 'application/json', body: JSON.stringify(j || {}) }); });
await p.goto(`${url}#more`); await sleep(700); const card = p.locator('.card.listen'); await card.locator('input').fill('listener'); await card.locator('button:has-text("Connect")').click();
await p.waitForFunction(() => Object.values(JSON.parse(localStorage.getItem('sudachi.state.v1')).media).some(m => m.title === 'Night Drive'), null, { timeout: 60000 }); await sleep(600);
check(/4 albums from your plays/.test(await p.locator('#toasts').innerText()), 'it says what came in, with Undo'); check(/27 plays read · 4 albums/.test(await card.innerText()), `the card counts: ${(await card.innerText()).match(/\d+ plays read[^\n]*/)}`);
await p.evaluate(() => localStorage.setItem('sudachi.libfilters', '{"kind":"album","sort":"plays"}')); await p.goto(`${url}#library`); await p.reload(); await sleep(900);
check((await p.locator('.wall .pc-t').first().innerText()) === 'Night Drive', 'Library › Albums › Most played: the most played one first'); await p.click('.wall .pc-hit'); await sleep(300); check(/8 plays · 5 songs · last 20\/12\/2026/.test(await p.locator('.sheet').innerText()), 'inside the album: plays, songs, last day');
await p.keyboard.press('Escape'); await sleep(300); check(!errors.length, `no page errors ${errors.slice(0, 2).join(' | ')}`);
await ctx.close(); await browser.close(); server.close(); console.log(bad() ? `\n${bad()} FAILED` : '\nall passed'); process.exit(bad() ? 1 : 0);
