import { mergeBooks, baseOf } from '../js/sync.js';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const S = (id, title, text, extra = {}) => ({ id, title, text, ...extra });
const titles = b => b.map(s => s.title + '=' + s.text).sort().join(' | ');

const a = S('a', 'Song A', '[C]a'), b = S('b', 'Song B', '[G]b'), c = S('c', 'Song C', '[F]c');
// first sync: phone empty, computer has songs → all go up
ok(titles(mergeBooks([a, b], [], {})) === titles([a, b]), 'first upload');
// phone first sync gets everything
ok(titles(mergeBooks([], [a, b], {})) === titles([a, b]), 'first download');
const base = baseOf([a, b]);
// added on the other device
ok(titles(mergeBooks([a, b], [a, b, c], base)) === titles([a, b, c]), 'remote add');
// added here
ok(titles(mergeBooks([a, b, c], [a, b], base)) === titles([a, b, c]), 'local add');
// deleted here → stays deleted, not resurrected by remote
ok(titles(mergeBooks([a], [a, b], base)) === titles([a]), 'local delete');
// deleted there → deleted here too
ok(titles(mergeBooks([a, b], [a], base)) === titles([a]), 'remote delete');
// edited there → edit arrives, opened stays local
const b2 = S('b', 'Song B', '[G]b edited');
const m = mergeBooks([a, { ...b, opened: 99 }], [a, b2], base);
ok(titles(m) === titles([a, b2]) && m.find(x => x.id === 'b').opened === 99, 'remote edit');
// edited here → kept
ok(titles(mergeBooks([a, b2], [a, b], base)) === titles([a, b2]), 'local edit');
// edited both → this device wins
const b3 = S('b', 'Song B', '[G]b other');
ok(titles(mergeBooks([a, b2], [a, b3], base)) === titles([a, b2]), 'both edit, local wins');
// deleted here but edited there → edit survives
ok(titles(mergeBooks([a], [a, b2], base)) === titles([a, b2]), 'delete vs edit keeps edit');
// same song pasted on two devices before syncing: one copy, the longer
const x1 = S('x1', 'Jólalag', '[C]short'), x2 = S('x2', 'jólalag', '[C]short but longer');
const d = mergeBooks([x1], [x2], {});
ok(d.length === 1 && d[0].id === 'x2', 'dedupe same title');
// opened alone does not count as a change
ok(titles(mergeBooks([a, { ...b, opened: 5 }], [a], base)) === titles([a]), 'opened is not an edit');
console.log(`\n${pass} passed, ${fail} failed`);
