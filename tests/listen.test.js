// Offline test of the listening matcher with synthetic piano-like tones.
import { SR, render, run, tgt, midisOf } from './sim.js';

let pass = 0, fail = 0;
function check(name, cond, info) { if (cond) pass++; else fail++; console.log((cond ? 'ok   ' : 'FAIL ') + name, info ?? ''); }

// 1. Progression played correctly, each chord 1.5 s apart, previous ringing
for (const prog of [['C', 'G', 'Am', 'F'], ['Am7/F', 'G', 'Em7', 'Am'], ['Dm7', 'G7', 'Cmaj7', 'A7'], ['C', 'C/E', 'F', 'G7'], ['Fmaj9', 'Bb', 'C7sus4', 'C7']]) {
  const ev = prog.map((s, i) => ({ t: 0.5 + i * 1.5, midis: midisOf(s, i % 2, 'on') }));
  const sig = render(ev, 0.5 + prog.length * 1.5 + 0.5);
  const tg = prog.map((s, i) => tgt(s, i % 2));
  const hits = run(sig, tg);
  const lat = hits.map((h, i) => (h == null ? 'miss' : ((h - ev[i].t) * 1000).toFixed(0) + 'ms'));
  const ok = hits.every((h, i) => h != null && h >= ev[i].t && h - ev[i].t < 0.8);
  check('progression ' + prog.join(' '), ok, lat.join(' '));
}

// 2. Wrong chord must not trigger
for (const [want, played] of [['C', 'Am'], ['G', 'Em'], ['Am', 'F'], ['C7', 'Cmaj7'], ['Dm7', 'F'], ['E', 'Em'], ['Am7/F', 'Am']]) {
  const sig = render([{ t: 0.3, midis: midisOf(played, 0, 'on') }], 2.5);
  const hits = run(sig, [{ ...tgt(want), advance: false }]);
  check(`play ${played} while waiting for ${want} -> no trigger`, hits[0] == null, hits[0]);
}

// 3. Silence / noise only
{
  const sig = render([], 3, 0.01);
  const hits = run(sig, [tgt('C')]);
  check('noise only -> no trigger', hits[0] == null);
}

// 4. Same chord twice needs a fresh strike
{
  const ev = [{ t: 0.3, midis: midisOf('G') }];
  const sig = render(ev, 3);
  const hits = run(sig, [tgt('G'), tgt('G')]);
  check('repeat chord waits for re-strike', hits[0] != null && hits[1] == null, hits.join(','));
}

console.log(`\n${pass} passed, ${fail} failed`);
