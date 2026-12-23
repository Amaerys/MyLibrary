// MyLibrary's own small helper on Cloudflare. The site itself is docs/ (static). This answers two addresses only, for this app only:
//   /api/listens?user=…&count=…&min_ts=…|max_ts=…   a person's public plays on ListenBrainz
//   /api/mb/release/<id> · /api/mb/release-group?query=… · /api/mb/recording?query=…   albums on MusicBrainz
// Why: both sites now and then answer a web page with a "checking your browser" page, which a page cannot read. Asked from here, as an
// app with its own name (what their API guides ask for), they answer. Nothing is stored; no key is needed; nobody's name is in here.
const UA = 'MyLibrary/1.13 (personal media log)', LB = 'https://api.listenbrainz.org/1', MB = 'https://musicbrainz.org/ws/2';
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, num = (v, max) => (/^\d{1,12}$/.test(v || '') ? Math.min(+v, max) : null);
const json = (body, status = 200, extra = {}) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, max-age=30', 'x-content-type-options': 'nosniff', ...extra } });

/** The address to ask, or null when it is not one of ours. */
export function target(url) {
  const u = new URL(url), q = u.searchParams;
  if (u.pathname === '/api/listens') {
    const user = q.get('user') || ''; if (!user || user.length > 64 || /[/?#\\\u0000-\u001f]/.test(user)) return null;
    const out = new URLSearchParams({ count: String(num(q.get('count'), 1000) || 100) }), min = num(q.get('min_ts'), 1e11), max = num(q.get('max_ts'), 1e11);
    if (max) out.set('max_ts', String(max)); else if (min !== null) out.set('min_ts', String(min));
    return { url: `${LB}/user/${encodeURIComponent(user)}/listens?${out}`, ttl: 30 };
  }
  const rel = /^\/api\/mb\/release\/([^/]+)$/.exec(u.pathname);
  if (rel) return ID.test(rel[1]) ? { url: `${MB}/release/${rel[1]}?inc=release-groups+artist-credits+media&fmt=json`, ttl: 86400 } : null;
  const find = /^\/api\/mb\/(release-group|recording)$/.exec(u.pathname), query = q.get('query') || '';
  if (find && query && query.length <= 600) return { url: `${MB}/${find[1]}/?query=${encodeURIComponent(query)}${find[1] === 'release-group' && q.get('type') === 'album' ? '&type=album' : ''}&limit=${num(q.get('limit'), 25) || 5}&fmt=json`, ttl: 86400 };
  return null;
}
export default {
  async fetch(request, env) {
    if (!new URL(request.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (request.method !== 'GET') return json({ error: 'only reading' }, 405);
    const from = request.headers.get('sec-fetch-site'); if (from && from !== 'same-origin') return json({ error: 'only for this app' }, 403);
    const t = target(request.url); if (!t) return json({ error: 'not found' }, 404, { 'x-mylibrary': '1' });
    for (let i = 0; i < 2; i++) {
      try {
        const r = await fetch(t.url, { headers: { accept: 'application/json', 'user-agent': UA }, cf: { cacheTtlByStatus: { '200-299': t.ttl, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(12000) });
        const text = await r.text(), good = /json/.test(r.headers.get('content-type') || '') || /^\s*[{[]/.test(text);
        if (r.status === 404) return json({ error: 'nobody by that name' }, 404, { 'x-mylibrary': '1' });
        if ((r.status === 429 || r.status === 503) && i) return json({ error: 'busy' }, 429, { 'retry-after': r.headers.get('retry-after') || r.headers.get('x-ratelimit-reset-in') || '30' });
        if (r.ok && good) return json(text);
      } catch { /* once more */ }
      await new Promise((r) => setTimeout(r, 700));
    }
    return json({ error: 'did not answer' }, 502);
  },
};
