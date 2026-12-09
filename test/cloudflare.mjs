// Hosting on Cloudflare Pages (09/12/2026): Pages answers /index.html with a 308 redirect to / and serves _headers. This checks
// the installed app still starts offline there: the service worker caches './' (never a redirect), the manifest's start_url,
// shortcuts and share target point at './', and _headers keeps sw.js fresh.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, sleep, checker } from './helpers.mjs';
const { check, bad } = checker();
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../docs');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let redirects = 0;
const server = http.createServer((req, res) => {
  const u = req.url.split('?')[0], q = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  if (u === '/index.html' || (u.endsWith('.html') && u !== '/')) { redirects++; res.writeHead(308, { location: u.replace(/index\.html$/, '').replace(/\.html$/, '') + q }); return res.end(); }   // Pages' pretty URLs
  let p = path.join(root, decodeURIComponent(u)); if (u.endsWith('/')) p = path.join(p, 'index.html');
  if (!fs.existsSync(p) || path.basename(p) === '_headers') { res.writeHead(404); return res.end(); }
  const headers = { 'content-type': mime[path.extname(p)] || 'application/octet-stream' };
  if (/\/sw\.js$|\/$|\.webmanifest$|\/js\/|\/css\//.test(u)) headers['cache-control'] = 'no-cache';
  res.writeHead(200, headers); res.end(fs.readFileSync(p));
}).listen(0);
await new Promise(r => server.on('listening', r));
const url = `http://localhost:${server.address().port}/`;

const man = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
check(man.start_url === './' && man.share_target?.action === './' && (man.shortcuts || []).every(s => !/index\.html/.test(s.url)), 'manifest: start_url, shortcuts and share target point at ./, not index.html');
const hd = fs.readFileSync(path.join(root, '_headers'), 'utf8');
check(/\/sw\.js\s*\n\s+Cache-Control: no-cache/.test(hd), '_headers: sw.js is always asked for fresh');
check(!/'\.\/index\.html'/.test(fs.readFileSync(path.join(root, 'sw.js'), 'utf8')), 'the service worker never caches ./index.html');

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'Asia/Riyadh' });
const p = await ctx.newPage(), errors = [];
p.on('pageerror', e => errors.push(e.message));
await ctx.route(/fonts\.(googleapis|gstatic)\.com|accounts\.google\.com/, r => r.fulfill({ status: 200, body: '' }));
await p.goto(url); await p.evaluate(() => navigator.serviceWorker.ready); await sleep(800);
await p.reload(); await sleep(800);
check(await p.evaluate(() => !!navigator.serviceWorker.controller), 'the service worker installs and takes over');
const cached = await p.evaluate(async () => { const keys = []; for (const n of await caches.keys()) for (const r of await (await caches.open(n)).keys()) keys.push(new URL(r.url).pathname); return keys; });
check(cached.includes('/') && !cached.includes('/index.html'), `the shell is cached as / (${cached.filter(k => !k.includes('/js/')).slice(0, 6).join(', ')})`);
await ctx.setOffline(true);
for (const where of ['', '?do=log', '?title=Test%20Film']) {
  await p.goto(url + where).catch(e => errors.push('offline load: ' + e.message)); await sleep(900);
  check(await p.locator('.topbar .brand').count() === 1 && /MyLibrary/.test(await p.locator('.topbar .brand').innerText()), `offline, ${where || 'the start page'} opens the app`);
}
await ctx.setOffline(false);
check(redirects === 0, `nothing asked for /index.html (${redirects} redirects)`);
check(!errors.length, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close(); server.close();
console.log(bad() ? `\n${bad()} FAILED` : '\nall passed'); process.exit(bad() ? 1 : 0);
