// The logo at the top plays, the name goes home. Made-up titles. Runs at any size.
import { sleep, $, $$, seen, tap, type, closeAll, go, checker, look } from './kit.js';
export default async function (say) {
  const { check, done } = checker(say), one = (k) => $$(`[data-lp="${k}"]`).find(seen), stages = () => $$('html > svg').length, root = document.documentElement;
  const at = (b) => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && b.contains(e); }, words = (b) => { const g = document.createRange(); g.selectNodeContents(b); return g.getBoundingClientRect().width; }, high = (b) => parseFloat(getComputedStyle(b, '::after').height);
  await go('today'); const logo = one('logo'), name = one('name'); check(logo && name && $$('[data-lp="logo"]').filter(seen).length === 1, 'one logo and one name to press');
  check(at(logo) && at(name) && high(logo) >= 44 && high(name) >= 44, 'both can be pressed, 44 px high');
  const nr = name.getBoundingClientRect(), pill = $('#btnReconnect'), pr = pill && seen(pill) ? pill.getBoundingClientRect() : null;
  check(/MyLibrary/.test(name.textContent) && nr.width > 50 && nr.right <= innerWidth && words(name) <= nr.width + 1 && !(pr && innerWidth < 900 && nr.right > pr.left), `the name is there whole (${Math.round(nr.width)} px)`); look(check, 'Today');
  // the act
  const bar = $('.topbar').getBoundingClientRect().height, y = scrollY; logo.click(); await sleep(60); check(stages() === 1 && 'lpOn' in root.dataset, 'the logo plays');
  check(!!document.elementFromPoint(innerWidth / 2, 150)?.closest('main, .topbar') && at(name), 'what lies under it can be pressed');
  await sleep(700); look(check, 'while it plays'); check(scrollY === y && $('.topbar').getBoundingClientRect().height === bar, 'nothing moves on the page');
  const first = $('html > svg'); logo.click(); logo.click(); await sleep(60); check(stages() === 1 && $('html > svg') !== first, 'pressed twice quickly: once, from its start');
  await sleep(2300); check(!stages() && !('lpOn' in root.dataset) && getComputedStyle(logo.querySelector('svg')).opacity === '1', 'over, and the logo is back');
  for (let i = 0; i < 2; i++) { logo.click(); await sleep(60); check(stages() === 1, `press ${i + 4}`); } name.click(); await sleep(60); check(!stages(), 'the name ends it');
  // the way home
  window.scrollTo(0, 500); await sleep(100); name.click(); await sleep(900); check(scrollY < 5, `on Today the name goes to the top (${Math.round(scrollY)})`);
  for (const v of ['library', 'backlog', 'german', 'review']) { await go(v); one('name').click(); await sleep(260); check(seen($('#view-today')) && !seen($(`#view-${v}`)), `home from ${v}`); }
  await tap('#btnMore'); one('name').click(); await sleep(260); check(seen($('#view-today')), 'home from Settings');
  await go('library'); await type('.lib-search', 'winter'); one('name').click(); await sleep(260); await go('library'); check($('.lib-search').value === 'winter', 'what was typed in Library is still there'); await type('.lib-search', ''); await go('today');
  // over a sheet it does nothing
  await tap('.pc-hit', 'Salt Station'); check(!at(one('logo')) && !at(one('name')), 'under a sheet neither can be pressed'); await closeAll();
  root.dataset.motion = 'off'; one('logo').click(); await sleep(60); check(!stages(), 'less motion: nothing moves'); root.dataset.motion = 'on'; done();
}
