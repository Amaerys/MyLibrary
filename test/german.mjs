#!/usr/bin/env node
// German by level: the checked list, what is offered and why, the level by hand and from Yuzu, seen again in German, undo, and
// what older copies of the app do with the new fields (OLD=<folder of an older version> also runs that version's own merge). Made-up titles.
import { checker } from './helpers-node.mjs';
import * as M from '../docs/js/media.js';
import * as store from '../docs/js/store.js';
import * as GP from '../docs/js/german-picks.js';
import { LIST, CHECKED } from '../docs/js/german-list.js';
const { check, bad } = checker();
console.log('the list');
check(/^\d{4}-\d\d-\d\d$/.test(CHECKED) && LIST.length >= 150 && new Set(LIST.map(x => x.id)).size === LIST.length, `${LIST.length} titles, each id once`);
const wrong = LIST.filter(x => !GP.LEVELS.includes(x.level) || !M.KINDS.some(k => k.id === x.kind) || !x.title || !x.why || !['original', 'dub', 'edition', 'text'].includes(x.de) || !x.where?.length || x.where.some(w => !w.at || (w.url && !/^https:\/\//.test(w.url))));
check(!wrong.length, `every title has a level, a kind, why it suits and where to get it${wrong.length ? `: ${wrong.slice(0, 3).map(x => x.id)}` : ''}`);
const starters = LIST.filter(x => x.level === 'A1' || x.level === 'A2'); check(starters.length >= 60 && new Set(starters.map(x => x.kind)).size >= 6, `${starters.length} for A1 and A2, in ${new Set(starters.map(x => x.kind)).size} kinds`);
console.log('for you');
const rec = (o) => M.makeRecord({ at: 1, createdAt: 1, ...o });
const s0 = store.sanitize({ media: Object.fromEntries([{ id: 'a', kind: 'show', title: 'Test Comedy', status: 'done', score: 10, genres: ['Comedy'] }, { id: 'b', kind: 'movie', title: 'Test Horror', status: 'done', score: 2, genres: ['Horror'] }].map(o => [o.id, rec(o)])) });
const a1 = GP.forYou(s0, { level: 'A1' }, LIST); const all = JSON.stringify(a1);
check(!/undefined|NaN/.test(all) && a1 && Object.keys(a1).length, 'the picks for A1 are clean');
const deck = (lang, current, started) => ({ deck: 'Test', title: 'Test', lang, current, line: 1, lines: 200, started, finished: false, levels: [{ level: 'A1', lines: 100, started: 100, settled: 0 }, { level: 'A2', lines: 60, started: 15, settled: 0 }] }), yz = (levels) => GP.cleanHub({ extra: { levels } });
check(GP.levelOf(s0).level === 'A1', 'it starts at A1');
check(GP.levelOf(s0, yz([deck('de', 'A2', 30), deck('la', 'B2', 900), deck('de-DE', 'A1', 3)])).level === 'A2', 'it follows Yuzu when Yuzu says a level');
check(yz([deck('de', 'A2', 30)]).pct === 25, 'and how far into it');
check(GP.levelOf(GP.setLevel(s0, 'B1'), { level: 'A2', pct: 0 }).level === 'B1', 'by hand wins'); check(yz([deck('de', '<b>', 5), null, 3]) === null && yz('x') === null && yz([deck('de', 'A1', 0)]) === null && GP.cleanHub(null) === null, 'nonsense from outside is ignored');
console.log('seen again in German');
const s1 = GP.againInGerman({ ...s0, media: { ...s0.media, a: { ...s0.media.a, log: [{ d: '2026-12-01', min: 300 }] } } }, 'a', '2026-12-20'), ra = Object.values(s1.media).find(m => m.title === 'Test Comedy');
check(ra.lang === 'de' && ra.deOn === '2026-12-20', 'counts as German from that day on');
console.log('undo');
const before = s0, after = GP.setLevel(s0, 'B2'), later = { ...after, media: { ...after.media, b: { ...after.media.b, score: 5, at: 9 } } }, back = store.rollback(later, before, after);
check(!back.settings.deLevel && back.media.b.score === 5, 'undo takes back only its own change');
console.log('older copies');
const mine = store.sanitize(JSON.parse(JSON.stringify(GP.setLevel(s1, 'A2')))); check(mine.settings.deLevel === 'A2' && Object.values(mine.media).some(m => m.deOn), 'level and day survive a reload');
const plain = JSON.parse(JSON.stringify(s0)); check(store.mergeStates(mine, plain).settings.deLevel === 'A2' && store.mergeStates(plain, mine).settings.deLevel === 'A2', 'a copy that never saw the level does not clear it');
if (process.env.OLD) {
  const old = await import(`${process.env.OLD}/docs/js/store.js`), OM = await import(`${process.env.OLD}/docs/js/media.js`);
  const there = old.sanitize(JSON.parse(JSON.stringify(mine))), id = Object.keys(there.media).find(k => there.media[k].title === 'Test Horror');
  const edited = JSON.parse(JSON.stringify(OM.updateMedia(old.mergeStates(there, JSON.parse(JSON.stringify(mine))), id, { score: 7 }))), home = store.mergeStates(mine, store.sanitize(edited));
  check(home.settings.deLevel === 'A2' && Object.values(home.media).some(m => m.deOn === '2026-12-20') && home.media[id].score === 7, 'an older copy that edits something else keeps the level and the day, and its edit arrives');
  const full = old.sanitize({ settings: { calm: true }, meta: { goals: { book: 20 } }, media: s0.media }), up = store.sanitize(JSON.parse(JSON.stringify(full)));
  check(Object.keys(full).every(k => JSON.stringify(full[k]) === JSON.stringify(up[k]) || k === 'media') && Object.keys(up.media).length === 2 && up.meta.goals.book === 20, 'old data opens unchanged');
}
console.log(bad() ? `\n${bad()} FAILED` : '\nall passed'); process.exit(bad() ? 1 : 0);
