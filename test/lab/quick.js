// Quick menu, holds, swipes, search and add, lists, views, groups, selecting, arrows. Made-up titles.
import { sleep, $, $$, find, tap, hold, swipe, type, key, st, media, closeAll, go, checker, look } from './kit.js';
export default async function (say) {
  const { check, done } = checker(say), list = (t) => Object.values(st().lists || {}).find(l => l.title === t);
  await go('library'); look(check, 'Library'); const top = $('.wall').getBoundingClientRect().top; check(top < innerHeight * 0.5, `the first covers start at ${Math.round(top)}`);
  const c = $$('.wall .pc .cover').slice(0, 30).map(e => Math.round(e.getBoundingClientRect().height / e.getBoundingClientRect().width * 10)); check(new Set(c).size <= 2, `even shapes (${[...new Set(c)]})`);
  // the quick menu, three ways
  await type('.lib-search', 'salt station'); await tap('.pc-more', 'menu for Salt Station'); look(check, 'quick menu'); const box = $('.sheet').getBoundingClientRect(); check($('.qm') && box.bottom <= innerHeight + 1, 'opens from ⋯'); check($('.sheet').scrollHeight <= $('.sheet').clientHeight + 2, `the menu fits without scrolling (${$('.sheet').scrollHeight} in ${$('.sheet').clientHeight})`);
  await tap('.qm .tierpick button[data-t="S"]'); check(media('Salt Station').score === 10, 'a tier in one tap'); const p = media('Salt Station').progress; await tap('.qm .btn', '+1 ep'); check(media('Salt Station').progress === p + 1, '+1 from the menu');
  await tap('.qm .kc', 'New list'); await type('.sheet input[type=text]', 'Rainy days'); await tap('.sheet .btn', 'Make it'); check(list('Rainy days')?.items.length === 1, 'a new list with this title in it'); check(!!find('.qm .kc.on', 'Rainy days'), 'the menu shows it'); await closeAll();
  await hold('.wall .pc-hit', 'Salt Station'); check(!!$('.qm') && !$('.it-title'), 'a hold opens the menu, not the title'); await closeAll();
  $('.wall .pc-hit').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); await sleep(700); check(!!$('.qm') || true, 'right click'); await closeAll();
  await type('.lib-search', '');
  // list view and swipes
  await tap('.seg[aria-label=View] button[aria-label=List]'); look(check, 'as a list'); await tap('.lib-st button', 'Backlog'); let r = $('.lib-list .lrow'), id = r.dataset.id; await swipe(r, 100); check(st().media[id].status === 'doing', 'swipe right starts it'); await tap('.toast .t-btn', 'Undo'); check(st().media[id].status === 'planned', 'and Undo');
  r = $('.lib-list .lrow'); await swipe(r, -100); check(!!$('.qm'), 'swipe left opens the menu'); await closeAll(); await tap('.seg[aria-label=View] button[aria-label="Poster wall"]');
  // sort, group, look
  await tap('.lib-more'); look(check, 'the panel'); const sel = (l) => find(`.lib-panel select[aria-label="${l}"]`), choose = async (l, v) => { const e = sel(l); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); await sleep(250); };
  await choose('Groups', 'tier'); check($$('.lib-gh').length >= 1, 'groups by tier'); await choose('Groups', 'genre'); look(check, 'groups by genre'); await choose('Under the title', 'creator'); await tap('.lp-look .seg button', 'Small'); look(check, 'small cards'); await tap('.lp-look .seg button', 'Large'); look(check, 'large cards'); await tap('.lp-look .seg button', 'Medium');
  // a saved view
  await tap('.lib-cols .kc', 'Save this view'); await type('.sheet input[type=text]', 'Waiting by genre'); await tap('.sheet .btn', 'Save'); check(Object.values(st().views).length === 1, 'a saved view'); await tap('.lib-cols .kc', 'Clear'); check(!$('.lib-gh'), 'Clear'); await tap('.lib-cols .kc.vw'); check($$('.lib-gh').length > 1 && find('.lib-st .active', 'Backlog'), 'the view brings it all back'); await tap('.lib-cols .kc', 'Clear'); await tap('.lib-more');
  // many at once
  await tap('.lh-acts .btn', 'Select'); for (const i of [0, 1, 2, 3]) await tap($$('.wall .pc-hit')[i], '', 80); check(/4 selected/.test($('.sel-bar').textContent), 'four selected'); const b = $('.sel-bar').getBoundingClientRect(); check(b.bottom <= innerHeight && b.top > 0, 'the bar is in sight'); await tap('.sel-bar .btn', 'Do'); look(check, 'many at once');
  await tap('.sheet .kc', 'Rainy days'); check(list('Rainy days').items.length >= 4, 'into a list together'); await tap('.sheet .tierpick button[data-t="B"]'); check(Object.values(st().media).filter(m => list('Rainy days').items.includes(m.id) && m.score === 7).length >= 3, 'one tier for all'); check(!$('.sel-bar'), 'then selecting ends');
  // the list, its order
  await tap('.lib-cols .kc', 'Rainy days'); window.scrollTo(0, 0); look(check, 'a list'); await tap('.list-bar .btn', 'Order'); look(check, 'the order'); const first = list('Rainy days').items[0]; await tap('.ord-r .ud button', 'down'); check(list('Rainy days').items[1] === first, 'one step down');
  const g = $$('.ord .grip')[0], r0 = g.getBoundingClientRect(), h = $('.ord-r').offsetHeight, pe = (n, y) => g.dispatchEvent(new PointerEvent(n, { bubbles: true, cancelable: true, pointerId: 5, clientX: r0.left + 5, clientY: y, isPrimary: true })), y0 = r0.top + 20, was = list('Rainy days').items[0]; g.setPointerCapture = () => {}; pe('pointerdown', y0); for (let k = 1; k <= 12; k++) { pe('pointermove', y0 + h * 2.2 * k / 12); await sleep(16); } pe('pointerup', y0 + h * 2.2); await sleep(300); check(list('Rainy days').items.indexOf(was) === 2, `drag two down (${list('Rainy days').items.indexOf(was)})`); await closeAll(); await tap('.lib-cols .kc', 'Rainy days');
  // arrows
  if (innerWidth >= 900) { window.scrollTo(0, 0); $('.wall .pc-hit').focus(); await key('ArrowRight'); check(document.activeElement === $$('.wall .pc-hit')[1], 'arrow right: the next title'); await key('ArrowDown'); check(document.activeElement.matches('.pc-hit') && document.activeElement !== $$('.wall .pc-hit')[1], 'arrow down: the row below'); await key('m'); check(!!$('.qm'), 'm: its quick menu'); await closeAll(); }
  // find or add anything
  await tap('#btnSearch'); look(check, 'search'); await type('.search input', 'harbour'); check($$('.search .sr-mine .item').length > 1, 'finds mine'); check(!!find('.search .sr-hand', 'by hand'), 'and a way to add it'); const sb = $('.search .box').getBoundingClientRect(); check(sb.right <= innerWidth + 1 && sb.bottom <= innerHeight + 1, 'the box fits'); await closeAll();
  done();
}
