// The service worker itself (docs/sw.js) with a pretend network and pretend caches: a release is taken whole or not at all, and the data,
// the fonts and other caches are never touched. Run: node test/sw.mjs
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url'; import { webcrypto } from 'node:crypto';
const docs = path.join(path.dirname(fileURLToPath(import.meta.url)), '../docs'), src = fs.readFileSync(docs + '/sw.js', 'utf8'), HOME = 'https://mylibrary.example/'; let bad = 0;
const check = (ok, what) => { if (!ok) bad++; console.log(`  ${ok ? '✓' : '✗'} ${what}`); }, read = (k) => fs.readFileSync(path.join(docs, k === './' ? 'index.html' : k));
const FILES = JSON.parse(/^const FILES = (\{.*\});/m.exec(src)[1].replace(/'has:content="(\w+)"'/, '"has:$1"').replace(/'/g, '"')), CACHE = /^const CACHE = '([^']+)'/m.exec(src)[1];
const every = ['js', 'icons'].flatMap(d => fs.readdirSync(`${docs}/${d}`).map(f => `./${d}/${f}`)).concat('./css/app.css', './manifest.webmanifest', './'); check(every.every(k => k in FILES) && Object.keys(FILES).length === every.length, `every file of the app is on the list (${every.length})`);
function world({ stale = new Set(), stores = {} } = {}) {
  const all = new Map(Object.entries(stores).map(([n, o]) => [n, new Map(Object.entries(o))])), abs = (u) => new URL(typeof u === 'string' ? u : u.url, HOME).href, on = {}, log = { asked: 0, skipped: 0 };
  const cache = (m) => ({ match: async (u) => m.get(abs(u))?.clone(), put: async (u, r) => { m.set(abs(u), r); }, keys: async () => [...m.keys()] });
  const g = { console, URL, Request: class { constructor(u) { this.url = abs(u); } }, Response, crypto: webcrypto, Uint8Array, Promise, setTimeout: (f) => setImmediate(f), Date, location: new URL(HOME + 'sw.js'), caches: { open: async (n) => { if (!all.has(n)) all.set(n, new Map()); return cache(all.get(n)); }, keys: async () => [...all.keys()], delete: async (n) => all.delete(n) },
    fetch: async (u) => { log.asked++; const url = new URL(abs(u)); if (url.origin !== new URL(HOME).origin) throw new Error('offline'); const k = './' + url.pathname.slice(1); if (stale.has(k)) return new Response('an older file'); return k in FILES ? new Response(read(k)) : new Response('', { status: 404 }); } };
  g.self = { location: g.location, addEventListener: (t, f) => { on[t] = f; }, skipWaiting: () => { log.skipped++; }, clients: { claim: async () => {} } }; vm.runInNewContext(src, g);
  const run = async (t) => { let p; on[t]({ waitUntil: (x) => { p = x; } }); await p; }, get = async (url, mode = 'cors') => { let r; on.fetch({ request: { url: abs(url), method: 'GET', mode }, respondWith: (x) => { r = x; } }); return r ? await r : null; };
  return { all, log, run, get, say: (d) => on.message({ data: d }) };
}
const text = async (r) => r && r.text(), old = { 'sudachi-old': { [HOME + 'js/app.js']: new Response('the old app') }, 'sudachi-fonts-v1': { f: new Response('font') }, 'covers-kept': { c: new Response('cover') } };
{ const w = world({ stores: old }); await w.run('install'); check(w.all.get(CACHE).size === every.length && w.log.skipped === 0, 'a release that is all there is stored whole, and waits for the page'); w.say('go'); check(w.log.skipped === 1, 'the page lets it in'); await w.run('activate');
  check(!w.all.has('sudachi-old') && w.all.has('sudachi-fonts-v1') && w.all.has('covers-kept'), 'only the old release goes; fonts and everything else stay'); const n = w.log.asked;
  check((await text(await w.get('js/app.js'))) === read('./js/app.js').toString() && /<title>MyLibrary/.test(await text(await w.get('?do=log', 'navigate'))) && w.log.asked === n, 'the app starts from the device, without the network'); check((await w.get('lab')) === null, 'the lab page is left alone'); }
{ const w = world({ stores: old, stale: new Set(['./js/media.js']) }); let no = 0; await w.run('install').catch(() => { no = 1; }); check(no && !w.all.has(CACHE) && w.all.has('sudachi-old'), 'one file from another release: nothing is taken, the old release stays whole'); }
{ const w = world({ stores: old, stale: new Set(['./']) }); let no = 0; await w.run('install').catch(() => { no = 1; }); check(no && !w.all.has(CACHE), 'an older page: the same'); }
check(!/localStorage|indexedDB/.test(src), 'the worker never touches what he saved'); const html = read('./').toString(); check(!/localStorage\.(clear|removeItem)|indexedDB\.delete/.test(html.slice(html.indexOf('/* a file missing'))), 'and the restart after a broken start does not either');
console.log(bad ? `\n${bad} FAILED` : '\nall passed'); process.exit(bad ? 1 : 0);
