// Something shared to the app, or a link into it, arrives while a new release waits: it must still be there. The whole app in jsdom, one start per process.
// Run: node test/shared.mjs (JSDOM_DIR=<folder with node_modules/jsdom>)
import { createRequire } from 'node:module'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import fs from 'node:fs'; import path from 'node:path';
const me = fileURLToPath(import.meta.url), docs = path.join(path.dirname(me), '../docs');
if (process.argv[2] === undefined) {
  const card = Buffer.from(JSON.stringify({ id: 'cx1', to: 'sudachi', type: 'add', data: { title: 'Quiet Comet', kind: 'movie' } })).toString('base64url'); let bad = 0;
  const start = (a) => JSON.parse(spawnSync(process.execPath, [me, a], { env: { ...process.env, TZ: 'Asia/Riyadh' }, encoding: 'utf8' }).stdout.split('\n').find(l => l.startsWith('{')) || '{"error":"no start"}');
  const check = (ok, what, x) => { if (!ok) bad++; console.log(`  ${ok ? '✓' : '✗'} ${what}${ok ? '' : ' ' + JSON.stringify(x)}`); };
  { const r = start('/'); check(r.asked === 1 && r.reloads === 1, 'a plain start: the release that waits comes in at once', r); }
  for (const [a, what, want] of [['/?title=Quiet%20Comet&text=', 'a title shared to the app', /Quiet Comet/], ['/?do=log', 'the shortcut to log', /./], ['/?do=add', 'the shortcut to add', /./], [`/?do=take#item=${card}`, 'an item from Citrus by link', /./]]) {
    const r = start(a); check(!r.asked && !r.reloads && want.test(r.open || '') && r.open, `${what}: no restart, still open`, r); }
  console.log(bad ? `\n${bad} FAILED` : '\nall passed'); process.exit(bad ? 1 : 0);
}
const { JSDOM } = createRequire((process.env.JSDOM_DIR || process.cwd()) + '/x.js')('jsdom');
const dom = new JSDOM(fs.readFileSync(docs + '/index.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, ''), { url: 'https://x.test' + process.argv[2], pretendToBeVisual: true }), w = dom.window, log = { asked: 0, reloads: 0 };
const def = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true }); def('window', w);
for (const k of ['document', 'localStorage', 'sessionStorage', 'history', 'Node', 'Element', 'HTMLElement', 'SVGElement', 'KeyboardEvent', 'MouseEvent', 'MutationObserver']) def(k, w[k]);
for (const k of ['getComputedStyle', 'addEventListener', 'removeEventListener']) def(k, w[k].bind(w));
def('location', new Proxy({}, { get: (_, k) => k === 'reload' ? () => { log.reloads++; } : typeof w.location[k] === 'function' ? w.location[k].bind(w.location) : w.location[k], set: (_, k, v) => { w.location[k] = v; return true; } }));
const sw = new EventTarget(), reg = Object.assign(new EventTarget(), { waiting: { postMessage: () => { log.asked++; reg.waiting = null; setTimeout(() => sw.dispatchEvent(new Event('controllerchange')), 5); } }, installing: null, update: async () => {} }); Object.assign(sw, { controller: {}, register: async () => reg });
def('navigator', new Proxy(w.navigator, { get: (t, k) => k === 'serviceWorker' ? sw : typeof t[k] === 'function' ? t[k].bind(t) : t[k], has: () => true }));
def('innerWidth', 412); def('innerHeight', 830); const mm = () => ({ matches: false, addEventListener() {} }); w.matchMedia = mm; def('matchMedia', mm); w.scrollTo = () => {}; def('fetch', async () => { throw new Error('offline'); }); w.Element.prototype.scrollIntoView = () => {};
process.on('unhandledRejection', () => {}); const say = console.log; console.log = console.error = console.warn = () => {};
await import(docs + '/js/app.js'); await new Promise(r => setTimeout(r, 900));
log.open = [...document.querySelectorAll('.sheet-bg, .search')].map(e => e.textContent + [...e.querySelectorAll('input')].map(i => i.value).join(' ')).join(' ').slice(0, 400); say(JSON.stringify(log)); process.exit(0);
