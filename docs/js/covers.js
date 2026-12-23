// Covers by themselves: for any title without a picture, MyLibrary asks the free catalogues that fit its kind and keeps the first
// that has one. Anime and manga: AniList, Kitsu and MyAnimeList (through Tenrai), by MyAnimeList id many at a time, else by title.
// Books: Open Library by ISBN, then search, then Google Books. Albums: MusicBrainz + the Cover Art Archive. Films, series, games:
// Wikipedia's lead image for the article (poster / box art). Steam games already carry their header image.
// A catalogue that does not answer (down, busy, no network) is left alone for a while and never counts as "this title has no cover":
// only a real "nothing found" waits 30 days. The item sheet can show every candidate to pick from.
import { keyOf, addDays, fromKey } from './util.js';
import { norm } from './media.js';

const year = (m) => m.year ? ` ${m.year}` : '';
const plainTitle = (m) => (m.orig || m.title).replace(/\s*\([^)]*\)\s*$/, '');

// ── the catalogues, each at its own pace and with its own rest when it does not answer
const PACE = { anilist: 2100, kitsu: 350, tenrai: 600, musicbrainz: 1100, openlibrary: 400, googlebooks: 700, wikipedia: 250 };   // ms between two questions: what each asks for, or a polite guess
const REST = 10 * 60000, down = {}, turn = {};
export const isDown = (src) => (down[src] || 0) > Date.now();
/** For tests, and after the network came back. */
export const wake = () => { for (const k of Object.keys(down)) delete down[k]; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** One question to one catalogue. Throws when it rests or does not answer; a 404 is an answer ("nothing"). */
async function ask(src, url, opts, timeout = 12000) {
  if (isDown(src)) throw new Error(`${src} is resting`);
  const mine = (turn[src] || Promise.resolve()).then(() => wait(ask.pace ?? PACE[src])); const before = turn[src] || Promise.resolve(); turn[src] = mine; await before;
  if (isDown(src)) throw new Error(`${src} is resting`);
  const c = new AbortController(), t = setTimeout(() => c.abort(), timeout);
  try {
    const r = await fetch(url, { ...opts, signal: c.signal });
    if (r.status === 404) return null;
    if (!r.ok) { const h = (n) => +r.headers?.get?.(n) || 0, s = h('Retry-After') || (h('X-RateLimit-Reset') > 1e9 ? h('X-RateLimit-Reset') - Date.now() / 1000 : 0); down[src] = Date.now() + (r.status === 429 ? Math.min(REST, Math.max(60, s || 60) * 1000) : REST); throw new Error(`${src} ${r.status}`); }
    return await r.json();
  } catch (e) { if (!isDown(src)) down[src] = Date.now() + (navigator.onLine === false ? 5000 : REST); throw e; } finally { clearTimeout(t); }
}
/** For tests: no waiting between questions. */
export const setPace = (ms) => { ask.pace = ms; };

// ── anime and manga
const typeOf = (m) => m.kind === 'manga' ? 'manga' : 'anime', malOf = (m) => /^\d+$/.test(m.malId || '') ? m.malId : '';
const namesOf = (m) => [...new Set([plainTitle(m), m.title, m.en].filter(Boolean).map(norm))].filter(Boolean);
/** How well a catalogue's titles fit: 3 the same, 2 one begins with the other, 1 most words shared, 0 something else. */
export function fit(m, titles) {
  let best = 0; const cut = (t) => t.replace(/\b(the|a|tv|season|part)\b/g, ' ').replace(/\s+/g, ' ').trim();
  for (const a of namesOf(m)) for (const b of titles.filter(Boolean).map(norm)) {
    if (!a || !b) continue; if (a === b || cut(a) === cut(b)) return 3;
    if (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a))) best = Math.max(best, 2);
    const x = new Set(a.split(' ')), y = new Set(b.split(' ')), n = [...x].filter((w) => y.has(w)).length; if (n / Math.max(x.size, y.size) >= 0.6) best = Math.max(best, 1);
  }
  return best;
}
const ranked = (m, list) => list.map((x) => ({ ...x, f: fit(m, x.titles || []) })).filter((x) => x.url && x.f).sort((a, b) => b.f - a.f).map(({ url, from, titles }) => ({ url, from, note: titles[0] || '' }));
const gql = (query, variables) => ask('anilist', 'https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query, variables }) });
const kitsu = (path) => ask('kitsu', `https://kitsu.io/api/edge/${path}`);
const tenrai = (path) => ask('tenrai', `https://api.tenrai.org/v1/${path}`);
const poster = (x) => x?.attributes?.posterImage?.medium || x?.attributes?.posterImage?.small || '';
const malPic = (x) => x?.images?.webp?.image_url || x?.images?.jpg?.image_url || '', real = (u) => /questionmark|qm_50/.test(u) ? '' : u;
async function anilist(m) {
  const type = typeOf(m).toUpperCase(), id = malOf(m);
  const d = await gql(id ? `query($id:Int){Page(perPage:1){media(idMal:$id,type:${type}){coverImage{large}title{romaji english}}}}` : `query($q:String){Page(perPage:5){media(search:$q,type:${type},sort:SEARCH_MATCH){coverImage{large} title{romaji english}}}}`, id ? { id: +id } : { q: plainTitle(m) });
  const list = (d?.data?.Page?.media || []).map((x) => ({ url: x.coverImage?.large || '', from: 'AniList', titles: [x.title?.romaji, x.title?.english] }));
  return id ? list.filter((x) => x.url).map(({ url, from }) => ({ url, from })) : ranked(m, list);
}
async function kitsuFor(m) {
  const id = malOf(m); if (id) { const u = (await kitsuByMal(typeOf(m), [id])).get(id); return u ? [{ url: u, from: 'Kitsu' }] : []; }
  const d = await kitsu(`${typeOf(m)}?filter[text]=${encodeURIComponent(plainTitle(m))}&page[limit]=5`);
  return ranked(m, (d?.data || []).map((x) => ({ url: poster(x), from: 'Kitsu', titles: [x.attributes?.canonicalTitle, ...Object.values(x.attributes?.titles || {}), ...(x.attributes?.abbreviatedTitles || [])] })));
}
async function tenraiFor(m) {
  const id = malOf(m); if (id) { const u = real(malPic((await tenrai(`${typeOf(m)}/${id}`))?.data)); return u ? [{ url: u, from: 'MyAnimeList' }] : []; }
  const d = await tenrai(`${typeOf(m)}?q=${encodeURIComponent(plainTitle(m).slice(0, 80))}&limit=5`);
  return ranked(m, (d?.data || []).map((x) => ({ url: real(malPic(x)), from: 'MyAnimeList', titles: [x.title, x.title_english, ...(x.titles || []).map((t) => t.title), ...(x.title_synonyms || [])] })));
}
async function kitsuByMal(type, ids) {
  const out = new Map(), d = await kitsu(`mappings?filter[externalSite]=myanimelist/${type}&filter[externalId]=${ids.join(',')}&include=item&page[limit]=20`);
  const items = new Map((d?.included || []).map((x) => [`${x.type}:${x.id}`, x]));
  for (const x of d?.data || []) { const it = x.relationships?.item?.data, u = it && poster(items.get(`${it.type}:${it.id}`)); if (u) out.set(String(x.attributes?.externalId), u); }
  return out;
}
/** Many at once: MyAnimeList ids → covers, for one kind. → { found: Map(malId → url), answered }. Never throws. */
export async function byMal(kind, ids) {
  const type = kind === 'manga' ? 'manga' : 'anime', found = new Map(); let answered = false;
  for (let i = 0; i < ids.length; i += 50) try {
    const d = await gql(`query($ids:[Int]){Page(perPage:50){media(idMal_in:$ids,type:${type.toUpperCase()}){idMal coverImage{large}}}}`, { ids: ids.slice(i, i + 50).map(Number) });
    for (const x of d?.data?.Page?.media || []) if (x.coverImage?.large) found.set(String(x.idMal), x.coverImage.large); answered = true;
  } catch { break; }
  const left = ids.filter((id) => !found.has(id));
  for (let i = 0; i < left.length; i += 20) try { for (const [id, u] of await kitsuByMal(type, left.slice(i, i + 20))) found.set(id, u); answered = true; } catch { break; }
  return { found, answered };
}
async function books(m) {
  let ok = false; const out = [], isbn = /^\d{9}[\dX]$|^\d{13}$/.test(m.extId || '') ? m.extId : '';
  if (isbn) out.push({ url: `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false`, from: 'Open Library' });
  try { const d = await ask('openlibrary', `https://openlibrary.org/search.json?title=${encodeURIComponent(plainTitle(m))}${m.creator ? `&author=${encodeURIComponent(m.creator)}` : ''}&limit=4&fields=cover_i`); for (const x of d?.docs || []) if (x.cover_i) out.push({ url: `https://covers.openlibrary.org/b/id/${x.cover_i}-M.jpg`, from: 'Open Library' }); ok = true; } catch {}
  try { const d = await ask('googlebooks', `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(`intitle:${plainTitle(m)}${m.creator ? ` inauthor:${m.creator}` : ''}`)}&maxResults=3&fields=items(volumeInfo/imageLinks/thumbnail)`); for (const x of d?.items || []) { const u = x.volumeInfo?.imageLinks?.thumbnail; if (u) out.push({ url: u.replace(/^http:/, 'https:'), from: 'Google Books' }); } ok = true; } catch {}
  if (!ok && !out.length) throw new Error('no book catalogue answered');
  return out;
}
async function albums(m) {
  const q = `releasegroup:"${plainTitle(m).replace(/"/g, '')}"${m.creator ? ` AND artist:"${m.creator.replace(/"/g, '')}"` : ''}`;
  const d = await ask('musicbrainz', `https://musicbrainz.org/ws/2/release-group/?query=${encodeURIComponent(q)}&limit=4&fmt=json`, { headers: { Accept: 'application/json' } });
  return (d?.['release-groups'] || []).map(g => ({ url: `https://coverartarchive.org/release-group/${g.id}/front-250`, from: 'Cover Art Archive' }));
}
const WORD = { movie: 'film', show: 'TV series', game: 'video game', anime: 'anime', manga: 'manga', book: 'novel', album: 'album' };
/** Wikipedia's lead image for the best-matching article (pilicense=any: posters and box art are non-free, but they are what the page shows). */
async function wikipedia(m) {
  const term = `${plainTitle(m)}${year(m)} ${WORD[m.kind] || ''}`.trim();
  const d = await ask('wikipedia', `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(term)}&gsrlimit=4&prop=pageimages&piprop=thumbnail&pithumbsize=400&pilicense=any`);
  const pages = Object.values(d?.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
  const nt = norm(plainTitle(m));
  return pages.filter(p => p.thumbnail?.source).sort((a, b) => (norm(b.title).startsWith(nt) ? 1 : 0) - (norm(a.title).startsWith(nt) ? 1 : 0)).map(p => ({ url: p.thumbnail.source, from: 'Wikipedia', note: p.title }));
}
/** Every cover the catalogues offer for a record, best first, and whether they really answered. { list: [{url, from, note?}], sure } */
export async function lookup(m, { enough = 8 } = {}) {
  if (m.kind === 'game' && m.src === 'steam' && m.extId) return { list: [{ url: `https://cdn.cloudflare.steamstatic.com/steam/apps/${m.extId}/header.jpg`, from: 'Steam' }], sure: true };
  const own = { anime: [anilist, kitsuFor, tenraiFor], manga: [anilist, kitsuFor, tenraiFor], book: [books], album: [albums] }[m.kind] || [];
  const out = [], seen = new Set(); let mine = !own.length, wiki = false;
  for (const f of [...own, wikipedia]) {
    if (out.length >= enough) return { list: out, sure: true };
    try { for (const c of await f(m)) if (c.url && !seen.has(c.url)) { seen.add(c.url); out.push(c); } if (f === wikipedia) wiki = true; else mine = true; } catch {}
  }
  return { list: out.slice(0, 8), sure: mine && wiki };
}
export const candidates = async (m) => (await lookup(m)).list;
/** Does this image really load (and is it not a 1×1 "no cover" placeholder)? In a browser only. */
export function loads(url, timeout = 8000) {
  if (typeof Image === 'undefined') return Promise.resolve(true);
  return new Promise((res) => { const img = new Image(), t = setTimeout(() => res(false), timeout); img.referrerPolicy = 'no-referrer'; img.onload = () => { clearTimeout(t); res(img.naturalWidth > 20 && img.naturalHeight > 20); }; img.onerror = () => { clearTimeout(t); res(false); }; img.src = url; });
}
/** The first cover that loads: { url, sure }. No url and sure: nobody has one. No url and not sure: ask again later. */
export async function findCover(m, { check = loads, not = '' } = {}) {
  const first = await lookup(m, { enough: 1 }), tried = new Set([not]);
  for (const c of first.list) if (!tried.has(c.url)) { tried.add(c.url); if (await check(c.url)) return { url: c.url, sure: true }; }
  if (!first.list.length) return { url: '', sure: first.sure };
  const all = await lookup(m); for (const c of all.list) if (!tried.has(c.url)) { tried.add(c.url); if (await check(c.url)) return { url: c.url, sure: true }; }
  return { url: '', sure: all.sure };
}
/** Before 1.12 a catalogue that was down counted as "tried, nothing found": those marks don't count, so stuck titles are looked up again. */
export const HONEST_SINCE = '2026-12-24';
/** "Use the sticker" is a choice, not a failed search: it stays. */
export const KEEP_STICKER = '9999-12-31';
/** Titles still waiting for a cover: none yet, and no real "nothing found" in the last 30 days. What is on screen first, then shelf and backlog. */
export function needing(s, today = keyOf(new Date()), { first = [], skip = null } = {}) {
  const since = keyOf(addDays(fromKey(today), -30)), rank = { doing: 0, planned: 1, done: 2, paused: 3, dropped: 4 }, seen = new Map(first.map((id, i) => [id, i])), pos = (m) => seen.get(m.id) ?? 1e6;
  return Object.values(s.media || {}).filter((m) => !m.cover && !(m.coverTried && m.coverTried > since && m.coverTried >= HONEST_SINCE) && !skip?.has(m.id)).sort((a, b) => pos(a) - pos(b) || (rank[a.status] ?? 5) - (rank[b.status] ?? 5) || (b.at || 0) - (a.at || 0));
}
