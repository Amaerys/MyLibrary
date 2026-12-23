// Arrange Today, mood and time, "Not tonight", things typed in Citrus. Made-up titles.
import { sleep, $, $$, find, tap, type, st, media, closeAll, go, checker, look } from './kit.js';
import * as store from '../../docs/js/store.js'; import * as K from '../../docs/js/take.js';
export default async function (say) {
  const { check, done } = checker(say), heads = () => $('#view-today').innerText.toLowerCase();
  await go('today'); look(check, 'Today'); const sh = $('.pick .btn')?.getBoundingClientRect(), tabs = $('nav.tabs').getBoundingClientRect(); check(innerWidth > 900 || sh.bottom < tabs.top, 'the pick can be started without scrolling');
  // how long, what mood
  const first = $('.pk-t').textContent; await tap('.pk-feel'); look(check, 'mood and time'); await tap('.feel .kc', '20 min'); check(!!$('.pick'), `20 min: ${$('.pk-t')?.textContent || 'nothing fits'}`); await tap('.feel .kc', '20 min'); await tap('.feel .kc', 'Dark'); check(!!find('.feel .kc.on', 'Dark'), `dark: ${$('.pk-t')?.textContent || 'nothing fits'}`); await tap('.feel .kc.on', 'Dark');
  const now = $('.pk-t').textContent; await tap('.pk-no'); check($('.pk-t')?.textContent !== now, 'Not tonight: another one'); await tap('.toast .t-btn', 'Undo'); check($('.pk-t').textContent === now, 'Undo brings it back'); check(first === now, 'the same pick as before'); await tap('.pk-feel');
  // arrange
  await tap('.arrange'); look(check, 'Arrange'); const n = $$('.sheet .ord-r').length; await tap('.sheet .kc.add', 'Waiting longest'); check($$('.sheet .ord-r').length === n + 1, 'a block added'); await tap('.sheet .ord-r[data-id=long] .ud button', 'up'); check($$('.sheet .ord-r').at(-2).dataset.id === 'long', 'one step up');
  await tap('.sheet .ord-r[data-id=shelf] .flag'); await tap('.sheet .ord-r[data-id=week] .ord-x'); await closeAll(); check(!heads().includes('this week'), 'taken off'); check(st().settings.home.fold.includes('shelf'), 'folded is remembered'); look(check, 'Today, arranged');
  const d = $('#view-today details.td-more'); d.querySelector('summary').click(); await sleep(300); check(JSON.parse(localStorage.getItem('sudachi.today')).open.length === 1, 'open or closed is remembered'); await go('library'); await go('today'); check($('#view-today details.td-more').open, 'still open after another tab'); await tap('.arrange'); await tap('.sheet .btn', 'As it was at first'); await closeAll(); check(heads().includes('this week'), 'as it was at first');
  // from Citrus
  const item = (id, type, data) => K.cleanItem({ id, to: 'sudachi', type, data, date: '2020-01-02', raw: 'typed there' }); store.update(s => ['a', 'b'].reduce((x, k, i) => K.take(x, item(`lab-${k}`, i ? 'add' : 'progress', i ? { title: 'Paper Lighthouse' } : { title: '', to: 3 })).state, s)); await sleep(400);
  look(check, 'questions from Citrus'); const row = find('.ny, .need, #view-today button', 'Choose'); check(!!row, 'asked under Needs you'); await tap(find('#view-today button', 'Choose')); look(check, 'the question'); const lr = $('.sheet .lrow'); await tap(lr || find('.sheet .kc', 'book')); check(K.asks(st()).length === 1, 'one answered'); await sleep(400);
  await tap(find('#view-today button', 'Choose')); await tap('.sheet .kc', 'book') ; check(K.asks(st()).length === 0 && !!media('Paper Lighthouse'), 'both answered, the new title is in');
  await tap('#btnMore'); await sleep(200); check($$('#view-more .ord-r').length >= 9, 'the same editor in Settings'); look(check, 'Settings'); done();
}
