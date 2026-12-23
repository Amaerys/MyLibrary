// Music you play, from ListenBrainz (where Pano Scrobbler and others send it): albums come into the Library by themselves with their
// play counts. Only a username is needed: plays on ListenBrainz are public and its API needs no key. The name and the counts live in
// your own data (meta.listen), never in this code.
//
// The rules: an album counts once enough different songs of it were heard (3 by default), so single songs don't flood the Library;
// singles never become albums; a song without an album gets one only when ListenBrainz or MusicBrainz is sure. Titles you have are
// never changed, and an album you deleted (or undid) is not brought back.
import { norm, findMedia, makeRecord, deleteMedia, setMeta } from './media.js';
import { keyOf } from './util.js';
import { ask, search, LB, MB } from './brainz.js';

export const SONGS = [2, 3, 5, 8], DEFAULT_SONGS = 3;
const DAY = 86400, OVERLAP = 3 * DAY;   // a phone that was offline sends its plays late: the last three days are read again, and what was counted is skipped

// ── one play, in our own words
const strip = (t) => String(t || '').replace(/\s*[([](feat|ft|with|prod)\b[^)\]]*[)\]]/gi, '').replace(/\s+-\s+(\d{4} )?(remaster(ed)?( \d{4})?|single version|radio edit|mono|stereo)\b.*$/i, '').trim();
/** "Album (Deluxe Edition)", "Album - EP" → "Album". */
export const cleanAlbum = (t) => strip(t).replace(/\s*[([][^)\]]*\b(deluxe|expanded|remaster(ed)?|anniversary|edition|version|explicit|bonus)\b[^)\]]*[)\]]/gi, '').replace(/\s+-\s+(single|ep)$/i, '').trim() || String(t || '').trim();
const mainArtist = (t) => String(t || '').split(/\s+(?:feat\.?|ft\.?|featuring|with|x)\s+|\s*[,;]\s+/i)[0].trim();
export function readListen(x) {
  const t = x?.track_metadata || {}, a = t.additional_info || {}, m = t.mbid_mapping || {}, ts = Number(x?.listened_at) || 0;
  const by = Array.isArray(a.release_artist_names) && a.release_artist_names[0] || a.release_artist_name || m.artists?.[0]?.artist_credit_name || mainArtist(t.artist_name);
  if (!ts || !t.track_name || !by) return null;
  return { ts, track: strip(t.track_name), artist: String(by).slice(0, 100), credit: String(t.artist_name || '').slice(0, 160), album: cleanAlbum(t.release_name || '').slice(0, 160), rel: m.release_mbid || '', rg: m.release_group_mbid || '',
    art: m.caa_id && m.caa_release_mbid ? `https://coverartarchive.org/release/${m.caa_release_mbid}/${m.caa_id}-250.jpg` : '' };
}

// ── the ledger: what was heard, per album and song. One value with its own cursor, so two devices can never count a play twice.
export const emptyLedger = (user = '') => ({ user, upTo: 0, seen: [], plays: 0, albums: {}, lone: {} });
const keyFor = (artist, album) => `${norm(artist)}|${norm(album)}`, songKey = (l) => `${norm(l.artist)}|${norm(l.track)}`, dayOf = (ts) => keyOf(new Date(ts * 1000));
function count(box, song, ts) { box.k = { ...box.k, [song]: (box.k?.[song] || 0) + 1 }; box.n = (box.n || 0) + 1; const d = dayOf(ts); if (!box.d1 || d < box.d1) box.d1 = d; if (!box.d2 || d > box.d2) box.d2 = d; }
/** Counts new plays into a ledger. Pure: gives a new one back. */
export function absorb(led, listens) {
  const out = { ...led, albums: { ...led.albums }, lone: { ...led.lone } }, seen = new Set(led.seen || []);
  const songOn = new Map(); for (const [k, a] of Object.entries(out.albums)) for (const s of Object.keys(a.k || {})) songOn.set(`${k.split('|')[0]}|${s}`, k);
  for (const l of listens.filter(Boolean).sort((a, b) => a.ts - b.ts)) {
    const id = `${l.ts}.${norm(l.track).slice(0, 12)}`; if (seen.has(id) || l.ts <= (led.floor || 0)) continue; seen.add(id); out.plays++; if (l.ts > out.upTo) out.upTo = l.ts;
    const sk = songKey(l), key = l.album ? keyFor(l.artist, l.album) : songOn.get(sk);
    if (key) {
      const a = { ...(out.albums[key] || { t: l.album, a: l.artist }) }; if (!a.rel && l.rel && l.album) { a.rel = l.rel; a.rg = l.rg; } if (!a.c && l.art) a.c = l.art;
      count(a, norm(l.track), l.ts); out.albums[key] = a; songOn.set(sk, key);
    } else { const a = { ...(out.lone[sk] || { t: l.track, a: l.artist, by: l.credit }) }; if (l.rel) { a.rel = l.rel; a.rg = l.rg; } if (l.art) a.c = l.art; count(a, norm(l.track), l.ts); out.lone[sk] = a; }
  }
  out.seen = [...seen].filter((x) => parseInt(x, 10) > out.upTo - OVERLAP); return out;
}
/** Puts the plays of a song without an album on the album it was found to belong to. */
export function settle(led, sk, info) {
  const x = led.lone[sk]; if (!x) return led; const lone = { ...led.lone };
  if (!info) { lone[sk] = { ...x, no: 1 }; return { ...led, lone }; }
  delete lone[sk]; const key = keyFor(info.artist, cleanAlbum(info.title)), a = { ...(led.albums[key] || { t: cleanAlbum(info.title), a: info.artist }) };
  a.k = { ...a.k }; for (const [s, n] of Object.entries(x.k)) a.k[s] = (a.k[s] || 0) + n; a.n = (a.n || 0) + x.n; a.d1 = [a.d1, x.d1].filter(Boolean).sort()[0]; a.d2 = [a.d2, x.d2].filter(Boolean).sort().pop(); if (!a.c) a.c = x.c || info.cover;
  return { ...led, lone, albums: { ...led.albums, [key]: { ...a, i: info } } };
}
export const songsOf = (a) => Object.keys(a?.k || {}).length;
/** How many different songs this album needs: your number, or half of a short one (never one song alone). */
export const needOf = (a, want = DEFAULT_SONGS) => a?.i?.total ? Math.max(2, Math.min(want, Math.ceil(a.i.total / 2))) : want;
const single = (a) => a.i?.type === 'Single' || (!a.i?.type && songsOf(a) < 2 && !!a.k?.[norm(a.t)]);
/** Ready to come in. Looked up first; when MusicBrainz stays silent on two visits, songs enough by one artist on a named album are enough. */
export const isReady = (a, want) => !a.id && (!!a.i || (a.miss || 0) > 1) && !single(a) && !a.i?.mix && songsOf(a) >= needOf(a, want);

// ── the network
export class NoUser extends Error {}
const page = async (user, q) => { const d = await ask(`listens?user=${encodeURIComponent(user)}&count=1000${q}`, `${LB}/user/${encodeURIComponent(user)}/listens?count=1000${q}`); if (!d) throw new NoUser('no such user'); return d.payload?.listens || []; };
/** All plays not counted yet, oldest first or not at all: a first read that breaks off counts nothing, so nothing is missed. */
export async function fetchListens(led, { pages = 60, onStep = () => {} } = {}) {
  const out = [];
  if (!led.upTo) { let max = ''; for (let i = 0; i < pages; i++) { const l = await page(led.user, max && `&max_ts=${max}`); out.push(...l); onStep(out.length); if (l.length < 2) break; const m = Math.min(...l.map((x) => x.listened_at)); if (String(m) === String(max)) break; max = m; } }
  else { let min = Math.max(0, led.upTo - OVERLAP); for (let i = 0; i < pages; i++) { const l = await page(led.user, `&min_ts=${min}`); out.push(...l); onStep(out.length); if (l.length < 2) break; const m = Math.max(...l.map((x) => x.listened_at)); if (m <= min) break; min = m; } }
  return out.map(readListen);
}
const credit = (l) => (l || []).map((a) => (a.name || a.artist?.name || '') + (a.joinphrase || '')).join('').trim().slice(0, 100);
const groupInfo = (g, rel) => g && { rg: g.id, title: g.title, artist: credit(g['artist-credit'] || rel?.['artist-credit']), type: g['primary-type'] || '', mix: /various artists/i.test(credit(g['artist-credit'] || rel?.['artist-credit'])) || (g['secondary-types'] || []).includes('Compilation') ? 1 : 0, year: +String(g['first-release-date'] || '').slice(0, 4) || 0,
  total: (rel?.media || []).reduce((n, x) => n + (x['track-count'] || 0), 0), cover: `https://coverartarchive.org/release-group/${g.id}/front-250` };
/** What MusicBrainz knows of a release (from ListenBrainz's own match). */
async function byRelease(rel) { const r = await ask(`mb/release/${rel}`, `${MB}/release/${rel}?inc=release-groups+artist-credits+media&fmt=json`); return r && groupInfo(r['release-group'], r); }
const q = (t) => `"${String(t).replace(/["\\]/g, ' ')}"`, near = (a, b) => { const x = norm(a), y = norm(b); return !!x && !!y && (x === y || x.startsWith(y) || y.startsWith(x)); };
async function byName(title, artist) {
  const d = await search('release-group', `releasegroup:${q(title)} AND artist:${q(artist)}`, 5);
  const g = (d?.['release-groups'] || []).filter((x) => x.score >= 90 && norm(cleanAlbum(x.title)) === norm(title) && near(credit(x['artist-credit']), artist)).sort((a, b) => (a['primary-type'] === 'Single') - (b['primary-type'] === 'Single'))[0];
  return g ? groupInfo(g) : null;
}
/** The album of a song that came without one: only a sure match, never a single or a compilation. */
async function bySong(track, artist) {
  const d = await search('recording', `recording:${q(track)} AND artist:${q(artist)}`, 10);
  const found = new Map();
  for (const r of d?.recordings || []) if (r.score >= 90 && norm(strip(r.title)) === norm(track) && near(credit(r['artist-credit']), artist)) for (const rel of r.releases || []) { const g = rel['release-group']; if (!g || !['Album', 'EP'].includes(g['primary-type']) || (g['secondary-types'] || []).length || (rel.status && rel.status !== 'Official') || /various artists/i.test(credit(rel['artist-credit']))) continue; if (!found.has(g.id)) found.set(g.id, { ...g, rel }); }
  if (found.size !== 1) return null;   // on two albums: not clear, so none
  const g = [...found.values()][0]; return { ...groupInfo({ ...g, 'artist-credit': g.rel['artist-credit'] || [{ name: artist }], 'first-release-date': g.rel.date }), total: (g.rel.media || []).reduce((n, x) => n + (x['track-count'] || 0), 0) || g.rel['track-count'] || 0 };
}
/** Looks up what the ledger does not know yet, a few questions per visit: albums that are nearly there, and songs without an album. */
export async function lookUp(led, { want = DEFAULT_SONGS, most = 40, onStep = () => {} } = {}) {
  let out = led, asked = 0, lost = 0;   // three questions in a row without an answer: enough for this visit; what is known already stays
  for (const [k, a] of Object.entries(led.albums).sort((x, y) => songsOf(y[1]) - songsOf(x[1]))) { if (a.i || a.id || songsOf(a) < 2 || asked >= most) continue; asked++; let i; try { i = a.rel ? await byRelease(a.rel) : null; if (!i || !near(cleanAlbum(i.title), a.t)) i = await byName(a.t, a.a); lost = 0; } catch { out = { ...out, albums: { ...out.albums, [k]: { ...out.albums[k], miss: (a.miss || 0) + 1 } } }; if (++lost > 2) return out; continue; } out = { ...out, albums: { ...out.albums, [k]: { ...out.albums[k], i: i || { type: '' } } } }; onStep(out); }
  for (const [sk, x] of Object.entries(led.lone).sort((a, b) => b[1].n - a[1].n)) { if (x.no || asked >= most) continue; asked++; let i; try { i = x.rel ? await byRelease(x.rel) : null; if (!i || i.type === 'Single' || i.mix) i = await bySong(x.t, x.a); lost = 0; } catch { if (++lost > 2) return out; continue; } out = settle(out, sk, i); onStep(out); }
  return out;
}

// ── into the Library
const recordOf = (a) => ({ kind: 'album', title: a.t, creator: a.i?.artist || a.a, year: a.i?.year || 0, total: a.i?.total || 0, cover: a.c || (a.i?.rg ? a.i.cover : ''), status: 'done', finishedAt: a.d2, src: a.i?.rg ? 'musicbrainz' : 'manual', extId: a.i?.rg || '' });
const mine = (s, a) => findMedia({ media: Object.fromEntries(Object.entries(s.media || {}).filter(([, m]) => m.kind === 'album' && (!m.creator || near(m.creator, a.a) || near(m.creator, a.i?.artist || a.a)))) }, { kind: 'album', title: a.t, src: a.i?.rg ? 'musicbrainz' : 'manual', extId: a.i?.rg || '' });
/** Adds the albums that are ready (or `only` this one) → { state, added: [ids] }. An album you already have is linked, not touched. */
export function bringIn(s, { only = '' } = {}) {
  const led = s.meta?.listen; if (!led?.user) return { state: s, added: [] }; const media = { ...s.media }, albums = { ...led.albums }, added = [];
  for (const [k, a] of Object.entries(albums)) {
    if (a.id) continue; const have = mine({ media }, a); if (have) { albums[k] = { ...a, id: have.id }; continue; }
    if (only ? k !== only : !isReady(a, led.songs || DEFAULT_SONGS)) continue;
    const m = makeRecord(recordOf(a)); if (!m) continue; media[m.id] = m; albums[k] = { ...a, id: m.id }; added.push(m.id);
  }
  return { state: setMeta({ ...s, media }, { listen: { ...led, albums } }), added };
}
/** Undo of an import: the titles go, and because the ledger remembers them they are not brought back. */
export const takeBack = (s, ids) => ids.reduce((x, id) => (x.media?.[id] ? deleteMedia(x, id) : x), s);
/** Plays of one title: { n, songs, last } or null. */
export function heardOf(s, id) { for (const a of Object.values(s.meta?.listen?.albums || {})) if (a.id === id && a.n) return { n: a.n, songs: songsOf(a), last: a.d2 }; return null; }
export function heardMap(s) { return new Map(Object.values(s.meta?.listen?.albums || {}).filter((a) => a.id && a.n).map((a) => [a.id, a.n])); }
/** Heard, but not enough songs yet: the closest first. */
export const onTheWay = (s) => { const led = s.meta?.listen, w = led?.songs || DEFAULT_SONGS; return Object.entries(led?.albums || {}).filter(([, a]) => !a.id && !single(a) && !a.i?.mix).map(([key, a]) => ({ key, title: a.t, by: a.a, songs: songsOf(a), need: needOf(a, w), n: a.n })).sort((a, b) => (a.need - a.songs) - (b.need - b.songs) || b.n - a.n); };
/** Another name: counting starts again, but what was already brought in (or deleted) is remembered. */
export function changeUser(led, user) { return { ...emptyLedger(user), songs: led?.songs, albums: Object.fromEntries(Object.entries(led?.albums || {}).filter(([, a]) => a.id).map(([k, a]) => [k, { t: a.t, a: a.a, id: a.id, i: a.i }])) }; }
