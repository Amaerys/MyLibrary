// Asking ListenBrainz (plays) and MusicBrainz (albums): free, no key, one question a second as they ask. Both now and then answer a web
// page with a "checking your browser" page it cannot read, so the question goes through MyLibrary's own helper first (worker/index.js).
export const LB = 'https://api.listenbrainz.org/1', MB = 'https://musicbrainz.org/ws/2';
let last = 0, gap = 1100, own = true;
/** For tests: no waiting between questions. */
export const setGap = (ms) => { gap = ms; own = true; };
const pace = async () => { const w = last + gap - Date.now(); last = Date.now() + Math.max(0, w); if (w > 0) await new Promise((r) => setTimeout(r, w)); };
async function read(url) { const c = new AbortController(), t = setTimeout(() => c.abort(), 20000); try { return await fetch(url, { signal: c.signal, headers: { Accept: 'application/json' } }); } finally { clearTimeout(t); } }
let turned = 0;   // how often the helper was told to wait at MusicBrainz: Cloudflare's addresses are shared, so then this phone asks for itself first
const helper = async (path) => { const r = await read(`./api/${path}`), mine = r.headers?.get?.('x-mylibrary') || /json/.test(r.headers?.get?.('content-type') || '');
  if (mine && r.status === 404) return null; if (mine && r.ok) return await r.json(); if (!mine) own = false;   // no helper here (a copy on another host)
  throw Object.assign(new Error('the helper has nothing'), { busy: mine && r.status === 429 }); };
const straight = async (url) => { const r = await read(url); if (r.status === 404) return null; if (!r.ok) throw new Error(`${new URL(url).hostname} ${r.status}`); return await r.json(); };
/** One question: through MyLibrary's own helper (worker/index.js) and straight to the site, which answers a web page only at times; the second when the first has nothing. null: they know nothing of it. */
export async function ask(path, direct) {
  await pace(); const mb = path.startsWith('mb/'), viaOwn = async () => { try { return await helper(path); } catch (e) { if (e.busy && mb) turned++; throw e; } };
  const ways = !own ? [() => straight(direct)] : mb && turned > 1 ? [() => straight(direct), viaOwn] : [viaOwn, () => straight(direct)]; let err;
  for (const way of ways) try { return await way(); } catch (e) { err = e; } throw err;
}
/** A MusicBrainz search. what: 'release-group' | 'recording'. */
export const search = (what, query, limit = 5) => ask(`mb/${what}?query=${encodeURIComponent(query)}&limit=${limit}`, `${MB}/${what}/?query=${encodeURIComponent(query)}&limit=${limit}&fmt=json`);
