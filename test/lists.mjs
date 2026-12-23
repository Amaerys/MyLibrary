#!/usr/bin/env node
// Lists, saved views, groups, the look of the cards, finding the next target for arrows, ranking finds. OLD=<folder of an older version>
// also checks that such a copy keeps them. Made-up data. Run: node test/lists.mjs
import { checker } from './helpers-node.mjs';
import * as M from '../docs/js/media.js';
import * as L from '../docs/js/lists.js';
import * as CZ from '../docs/js/custom.js';
import * as store from '../docs/js/store.js';
import { split, join } from '../docs/js/cloudparts.js';
import { checkBackup } from '../docs/js/backup-check.js';
import { nearest } from '../docs/js/nav.js';
const { check, bad } = checker(), copy = (x) => JSON.parse(JSON.stringify(x));
let s = store.sanitize({ media: Object.fromEntries([['a', 'movie', 9, 'done'], ['b', 'book', 7, 'done'], ['c', 'game', 0, 'planned'], ['d', 'movie', 8.5, 'planned']].map(([id, kind, score, status], i) => [id, M.makeRecord({ id, kind, title: `Test ${id}`, score, status, genres: i % 2 ? ['Drama'] : ['Horror'], year: 1994 + i * 9, finishedAt: status === 'done' ? `202${5 + i}-0${i + 1}-03` : '', creator: 'Test Person' })])) });
console.log('lists');
const mk = L.saveList(s, { title: '  Test list ', art: 'moon', ranked: true, items: ['a', 'b'] }); s = mk.state; const id = mk.id;
check(s.lists[id].title === 'Test list' && s.lists[id].ranked, 'a list'); check(L.saveList(s, { title: '  ' }).id === '', 'needs a name');
s = L.addToList(s, id, ['b', 'c', 'd']); check(s.lists[id].items.join('') === 'abcd', 'no title twice'); s = L.placeInList(s, id, 'd', 0); check(s.lists[id].items.join('') === 'dabc', 'to a place'); s = L.takeFromList(s, id, 'a'); check(s.lists[id].items.join('') === 'dbc', 'out of it');
const gone = M.deleteMedia(s, 'b'); check(L.listItems(gone, id).map(m => m.id).join('') === 'dc', 'a deleted title is simply not there');
console.log('views and groups');
const v = L.saveView(s, { title: 'Test view', f: { kind: 'movie', sort: 'score', rev: true, nonsense: 1 } }); s = v.state;
check(!('nonsense' in s.views[v.id].f) && L.viewItems(s, v.id).map(m => m.id).join('') === 'da', 'a view: kind, sorting, turned around'); check(L.viewItems(s, v.id, ['book']).length === 0, 'hidden kinds stay hidden');
check(L.pickOut(s, { list: id, sort: 'mine' }).map(m => m.id).join('') === 'dbc', 'a list in its own order');
for (const [g] of L.GROUPS.slice(1)) { const r = L.groupUp(Object.values(s.media), g); check(r.reduce((n, x) => n + x.items.length, 0) === 4 && r.every(x => x.title && !/undefined|NaN/.test(x.title)), `groups by ${g}: ${r.map(x => x.title).join(', ')}`); }
console.log('kept');
check(checkBackup(copy(s)).state.lists[id] && checkBackup(copy(s)).state.views[v.id], 'in a backup'); const p = split(copy(s)); check(join(p.core, p.parts).lists[id].items.length === 3, 'in the split on Drive'); check(store.sanitize({ ...copy(s), lists: { x: 'no', y: { title: 'Ok', items: 'no' } } }).lists.y.items.length === 0, 'broken ones are repaired');
const other = copy(s); const there = L.saveList(other, { title: 'From elsewhere' }).state, both = store.mergeStates(copy(s), there); check(Object.keys(both.lists).length === 2, 'lists from two devices come together');
const removed = L.removeList(copy(s), id); check(!store.mergeStates(removed, copy(s)).lists[id] && !store.mergeStates(copy(s), removed).lists[id], 'a removed list stays removed'); const undone = store.rollback(removed, s, removed); check(!!undone.lists[id], 'and Undo brings it back');
s = CZ.setCards(s, { size: 'l', even: false }); check(CZ.cards(s).size === 'l' && !CZ.cards(s).even && CZ.cards(s).tiers && CZ.cards({ settings: { cards: { size: 'huge' } } }).size === 'm', 'the look of the cards');
if (process.env.OLD) {
  const old = await import(`${process.env.OLD}/docs/js/store.js`), OM = await import(`${process.env.OLD}/docs/js/media.js`), seen = old.sanitize(copy(s)), edited = OM.updateMedia(old.mergeStates(seen, copy(s)), 'c', { score: 6 }), home = store.mergeStates(copy(s), store.sanitize(copy(edited)));
  check(home.lists[id].items.length === 3 && home.views[v.id] && home.settings.cards.size === 'l' && home.media.c.score === 6, 'an older copy keeps lists, views and the look, and its own edit arrives');
  const oldGone = old.mergeStates(seen, copy(L.removeList(copy(s), id))); check(!oldGone.lists?.[id], 'and takes over a removed list');
}
console.log('arrows');
const B = (l, t) => ({ left: l, top: t, right: l + 100, bottom: t + 150 }), grid = [B(0, 0), B(110, 0), B(220, 0), B(0, 170), B(110, 170), B(220, 170)];
check(nearest(grid[0], grid, 'right') === 1 && nearest(grid[1], grid, 'down') === 4 && nearest(grid[4], grid, 'up') === 1 && nearest(grid[2], grid, 'right') === -1, 'right, down, up, and nothing past the edge');
console.log(bad() ? `\n${bad()} FAILED` : '\nall passed'); process.exit(bad() ? 1 : 0);
