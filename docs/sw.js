// MyLibrary service worker: the app starts from this device, at once and whole. A release is fetched in the background, checked file by
// file against the list below, and takes over only when all of it is here: a start never mixes two releases (in the minute after a deploy
// Cloudflare may still answer with old files beside new ones). The same way as in Sudachi, the people app.
const CACHE = 'sudachi-2ef5499a70';
const FONTS = 'sudachi-fonts-v1';   // kept across releases: font files are immutable, no need to fetch them again
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Permanent+Marker&family=Pixelify+Sans:wght@500;700&family=JetBrains+Mono:wght@500;700&display=swap';   // the same address as in index.html, or the headings have no font offline
// Every file of the app and the start of its SHA-256 (scripts-bump.sh writes this line). The page is ./ and never index.html: Cloudflare
// answers /index.html with a redirect (308) to /, and a cached redirect cannot open the app offline. It has no sum, because a proxy may add to it; it must carry the release's name instead.
const FILES = { './': 'has:content="2ef5499a70"', './css/app.css': '7c4dffc6026ee62c', './js/app.js': '6c7d99e0e6290514', './js/backlog-ui.js': '39de065c5b46d626', './js/backup-check.js': '6da6041fe45ddd7c', './js/bits.js': '3a97fc09516bafdc', './js/board.js': '0bdd24f34548b87f', './js/brainz.js': '90618e32ed355b5b', './js/catalog.js': '48bbd9e174994732', './js/chosen.js': 'dd7f3d8d643abfab', './js/cloudparts.js': 'da7263cd8090b4fd', './js/covers.js': '2417c7b9eea2d507', './js/custom.js': '0163be9215c0bf01', './js/day.js': 'f21496c03b1e353f', './js/devstore.js': '74d983e2c902a0ed', './js/feedback.js': '667c025658a58148', './js/german-list.js': 'e32d16ae559af8f3', './js/german-picks.js': 'a1889a9aaec698ca', './js/german.js': 'a5f6eb5d37ae6595', './js/google.js': '3fcd5bb34ce95c3d', './js/home-ui.js': '2472d988e67cb800', './js/hub.js': '8f3627cb8c630c78', './js/icons.js': '6480685bf9e085f3', './js/import-ui.js': '1dc57cdf27eb18bc', './js/inbox.js': '48fb4cfe6fe34e08', './js/item-ui.js': 'd5443429c0557444', './js/library-ui.js': '05e741b42ce42853', './js/listens-ui.js': '743181689a24cf01', './js/listens.js': '6d9e9645d1da8073', './js/lists.js': 'bcd1e0be1decc65b', './js/logoplay.js': '0c48651ba024fd47', './js/media.js': 'a6910473ff388a9d', './js/migrate.js': 'e10ae7c95117530c', './js/nav.js': 'ce39173ba254ae0c', './js/picks.js': '9a16ed91ed366b89', './js/quick.js': 'e4c849620dd38785', './js/quiet.js': '25d0aa0385c4a6a0', './js/relay.js': 'c2a3eba9e290e07c', './js/review-ui.js': 'daf7b23f2f8853e9', './js/review.js': '6e9a39e2a8192fd4', './js/roster.js': 'a5827195503be74f', './js/search-ui.js': '4c1266953f06951e', './js/seventies.js': '461fde54d078db45', './js/share.js': 'a424c933f9f17a2f', './js/store-alerts.js': '35437d1f92a3c19c', './js/store.js': '9f987fad16e0ecee', './js/syncsign.js': 'a80be6493abc0e82', './js/take.js': '0937983d3decab92', './js/tiers.js': '54d8b7f02a496755', './js/today-ui.js': '15114500e9e81cb0', './js/turn.js': '62ac75caaf7443a8', './js/typing.js': 'fca2cc5729bd3552', './js/ui.js': 'ffb9d66ee0a36721', './js/updates.js': '4f4bcd434f51e5e1', './js/util.js': '4ec42be13f3b31c8', './icons/icon-192.png': 'fa1bf8542693bfc1', './icons/icon-512-maskable.png': '3f1904c139721254', './icons/icon-512.png': '39cd7d886e054b18', './icons/icon.svg': '96a4f83bc17bec17', './manifest.webmanifest': '428db93df6545557' };
const TRIES = 6, PAUSE = 1500;
const here = new URL('./', self.location.href), keyOf = (url) => './' + new URL(url, here).pathname.slice(here.pathname.length);
const isApp = (u) => /^\.\/(index\.html)?$/.test(keyOf(u.href));
const isFont = (u) => u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
const sum = async (buf) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
// a sum, or 'has:…': words that must be in it (the page carries its release in a meta line)
const right = async (res, want) => !want || (want.startsWith('has:') ? (await res.clone().text()).includes(want.slice(4)) : (await sum(await res.clone().arrayBuffer())) === want);

/** One file of this release: from an older cache when it did not change, else from the network, again and again until it is the right one. */
async function get(url, want, old) {
  if (want) for (const c of old) { const r = await c.match(url); if (r && await right(r, want)) return r; }
  for (let i = 0; ; i++) {
    try { const r = await fetch(url, { cache: 'no-cache' }); if (r.ok && !r.redirected && await right(r, want)) return r; } catch {}
    if (i + 1 >= TRIES) throw new Error(`This release is not complete yet: ${url}`);
    await new Promise(res => setTimeout(res, PAUSE * (i + 1)));
  }
}
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const names = (await caches.keys()).filter(k => k.startsWith('sudachi-') && k !== FONTS && k !== CACHE), old = await Promise.all(names.map(k => caches.open(k)));
    const all = await Promise.all(Object.entries(FILES).map(async ([url, want]) => [url, await get(url, want, old)]));   // one that is missing: the install fails, the old release stays, and the next start tries again
    const c = await caches.open(CACHE); for (const [url, r] of all) await c.put(url, r);
    await cacheFonts();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sudachi-') && k !== CACHE && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// The open page says when: it has finished starting and nothing is being typed (updates.js).
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });

// Fonts: fetch the stylesheet (Google returns the right formats for this browser), cache it, and precache the latin
// font files it names; other subsets are cached the first time a page needs them. Best effort: never fails the install.
async function cacheFonts() {
  try {
    const c = await caches.open(FONTS), res = await fetch(FONT_CSS, { mode: 'cors', credentials: 'omit' }); if (!res.ok) return;
    await c.put(FONT_CSS, res.clone()); const css = await res.text(), urls = [];
    for (const m of css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*{[^}]*?url\(([^)]+)\)/g)) if (m[1] === 'latin') urls.push(m[2].replace(/['"]/g, ''));
    if (!urls.length) for (const m of css.matchAll(/url\(([^)]+)\)/g)) urls.push(m[1].replace(/['"]/g, ''));   // no subset comments: take all
    await Promise.all([...new Set(urls)].map(async u => { if (!(await c.match(u))) { const r = await fetch(u, { mode: 'cors', credentials: 'omit' }); if (r.ok) await c.put(u, r); } }));
  } catch { /* offline at install time: fonts get cached on first online use instead */ }
}
// Fonts: cache first (they never change at a given URL); the stylesheet is refreshed in the background so a new font version arrives next time.
async function fontResponse(req) {
  const c = await caches.open(FONTS), hit = await c.match(req, { ignoreVary: true });
  const fromNet = () => fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; });
  if (hit) { if (new URL(req.url).hostname === 'fonts.googleapis.com') fromNet().catch(() => {}); return hit; }
  return fromNet().catch(() => Response.error());
}
// The app itself: this release's files from this device; the network only when one is gone. Whatever the address says (?do=…, a link shared
// to MyLibrary), the page is asked for without its query, so what was shared never reaches a server.
async function shellResponse(key) {
  const c = await caches.open(CACHE), hit = await c.match(key); if (hit) return hit;
  try { const r = await fetch(new Request(key)); if (r.ok && !r.redirected && await right(r, FILES[key])) await c.put(key, r.clone()); return r; } catch { return Response.error(); }
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url); if (req.method !== 'GET') return;
  if (isFont(url)) return e.respondWith(fontResponse(req));
  if (url.origin !== location.origin) return;   // Google APIs, sign-in: straight to the network
  const key = req.mode === 'navigate' && isApp(url) ? './' : keyOf(req.url); if (key in FILES) e.respondWith(shellResponse(key));
});
