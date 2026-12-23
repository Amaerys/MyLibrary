// The everyday paths, in a real browser at the size the lab was opened with. Made-up titles.
import { sleep, $, $$, find, tap, type, key, st, media, closeAll, go, checker, look } from './kit.js';
export default async function (say) {
  const { check, done } = checker(say), tabs = $('nav.tabs'), phone = innerWidth < 600;
  for (const v of ['today', 'library', 'backlog', 'german', 'review']) { await go(v); await sleep(250); look(check, v); }
  await tap('#btnMore'); look(check, 'settings'); await go('today'); window.scrollTo(0, 0);
  if (phone) { const n = tabs.getBoundingClientRect().top, b = $$('.shelf .pc-acts .btn').slice(0, 4), low = Math.round(Math.max(...b.map(x => x.getBoundingClientRect().bottom))); check(b.length && low <= n, `the shelf's buttons are above the tabs without scrolling (${low} of ${Math.round(n)})`); }
  check(/tier/.test($('.needs')?.textContent || ''), 'a finished title without a tier shows in Needs you');
  const before = media('Lantern Detective').progress; await tap('.shelf .pc .btn', '+1 ep on Lantern'); check(media('Lantern Detective').progress === before + 1, '+1 on the shelf'); await tap('.toast .t-btn', 'Undo'); check(media('Lantern Detective').progress === before, 'its Undo');
  await tap('.shelf .pc .btn', '+1 ep on Lantern'); document.activeElement?.blur?.(); await key('z', { ctrlKey: true }); check(media('Lantern Detective').progress === before, 'Ctrl+Z takes the last change back');
  await tap('.pc-at', 'Letters from the Northern'); await type('.where-in', '230', true); check(media('Letters from the Northern Harbour').progress === 230, 'the exact page, with Enter'); await closeAll();
  await go('library'); await sleep(200); window.scrollTo(0, 900); await sleep(80); await go('review'); await go('library'); check(Math.abs(window.scrollY - 900) < 40, `Library is where I left it (${Math.round(window.scrollY)})`); await go('library'); check(window.scrollY === 0, 'a second tap on the tab goes to its top');
  await type('.lib-search', 'mystery'); check($$('.wall .pc').length > 5, 'the search finds a genre'); await type('.lib-search', '');
  await go('backlog'); const first = find('.bl-hit'), y = Math.round(first?.getBoundingClientRect().top); check(first && y < innerHeight, `the first title of the backlog is on the first screen (${y})`);
  const pile = () => Object.values(st().media).filter(m => m.src === 'steam' && !m.triage).length, n = pile(); await tap('.steam-line'); look(check, 'Steam sorting'); await tap('.tri1-b .btn', 'Someday'); check(pile() === n - 1, 'one game sorted in one tap'); await closeAll();
  await go('german'); check($$('.de-c').length >= 6, 'titles for the level'); const g = $('.de-c .de-t').textContent; await tap('.de-c .btn', 'Start'); check(Object.values(st().media).some(m => m.lang === 'de' && m.status === 'doing' && [m.title, m.orig].includes(g)), `started in German: ${g}`); await tap('.toast .t-btn', 'Undo');
  await tap('.de-st', 'B1'); check(st().settings.deLevel === 'B1' && $$('.de-c .de-lv').some(e => e.textContent === 'B1'), 'level B1 by hand'); look(check, 'Deutsch B1'); await tap('.toast .t-btn', 'Undo');
  await tap('#btnLog'); look(check, 'the + menu'); check(!!find('.pm-opt', 'Add a title'), 'the + menu opens'); await closeAll();
  await go('today'); await tap('.pc-hit', 'Salt Station'); look(check, 'a title'); await tap('.tierpick button[data-t="A"]'); check(media('Salt Station').score === 8.5, 'a tier in one tap'); await closeAll();
  done();
}
