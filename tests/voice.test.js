// Talking in the room while the piano plays: voices must neither fake a chord nor hide a real one.
import { render, run, tgt, midisOf, speech, mix, rms, reseed } from './sim.js';

let pass = 0, fail = 0;
const check = (name, cond, info) => { if (cond) pass++; else fail++; console.log((cond ? 'ok   ' : 'FAIL ') + name, info ?? ''); };
const dbRel = (a, b) => (20 * Math.log10(rms(a) / rms(b))).toFixed(1);

// A reference piano level: one chord, first 1.5 s
const ref = render([{ t: 0, midis: midisOf('C', 0, 'on') }], 1.5);
const voiceAt = (dur, relDb, opt) => {
  const v = speech(dur, opt);
  const g = rms(ref) / rms(v) * 10 ** (relDb / 20);
  return v.map(x => x * g);
};

// 1. Talking alone must never advance the song
for (const [who, f0] of [['man', 115], ['woman', 210]]) for (const rel of [-12, -6, 0]) {
  let falses = 0; const which = [];
  for (const want of ['C', 'G', 'Am', 'F', 'Dm7', 'Em', 'E7', 'Bb']) {
    const sig = voiceAt(8, rel, { f0, seed: 11 + want.length });
    const hits = run(sig, [{ ...tgt(want), advance: false }]);
    if (hits[0] != null) { falses++; which.push(want); }
  }
  check(`${who} talking at ${rel} dB, nothing played -> no chord`, falses === 0, which.join(' '));
}

// 2. Progressions with talking underneath: every chord caught, none early
const progs = [['C', 'G', 'Am', 'F'], ['G', 'C', 'D7', 'G'], ['Am7/F', 'G', 'Em7', 'Am'], ['Dm7', 'G7', 'Cmaj7', 'A7'], ['F', 'C7', 'Bb', 'Bbm']];
for (const [who, f0] of [['man', 115], ['woman', 210]]) for (const rel of [-12, -6]) {
  let caught = 0, total = 0, early = 0; const lats = [];
  progs.forEach((prog, pi) => {
    const ev = prog.map((s, i) => ({ t: 0.5 + i * 1.6, midis: midisOf(s, i % 2, 'on') }));
    const dur = 0.5 + prog.length * 1.6 + 0.6;
    const sig = mix(render(ev, dur), voiceAt(dur, rel, { f0, seed: 40 + pi }));
    const hits = run(sig, prog.map((s, i) => tgt(s, i % 2)));
    hits.forEach((h, i) => { total++; if (h != null && h < ev[i].t) early++; else if (h != null && h - ev[i].t < 0.9) { caught++; lats.push(Math.round((h - ev[i].t) * 1000)); } });
  });
  const med = lats.sort((a, b) => a - b)[lats.length >> 1];
  check(`${who} talking at ${rel} dB over 5 progressions`, caught === total && early === 0, `${caught}/${total} caught, ${early} early, median ${med} ms`);
}

// 3. A wrong chord while someone talks must not count (8 different voices each)
for (const [want, played] of [['C', 'Am'], ['G', 'Em'], ['F', 'Dm'], ['C7', 'Cmaj7'], ['Am', 'C'], ['Dm7', 'F']]) {
  const bad = [];
  for (let sd = 1; sd <= 8; sd++) {
    reseed(100 + sd);
    const p = render([{ t: 0.4, midis: midisOf(played, 0, 'on') }], 3);
    const hits = run(mix(p, voiceAt(3, -6, { f0: sd % 2 ? 115 : 210, seed: sd })), [{ ...tgt(want), advance: false }]);
    if (hits[0] != null) bad.push(sd);
  }
  check(`play ${played} for ${want} while talking -> no trigger`, !bad.length, bad.length ? 'voices ' + bad.join(',') : '');
}

// 4. A piano that is out of tune as a whole (the ear learns its tuning)
for (const off of [-30, 25]) {
  reseed(9);
  const prog = ['C', 'G', 'Am', 'F', 'Dm7', 'G7', 'C'];
  const ev = prog.map((s, i) => ({ t: 0.5 + i * 1.4, midis: midisOf(s, i % 2, 'on') }));
  const dur = 0.5 + prog.length * 1.4 + 0.5;
  const sig = mix(render(ev, dur, 0.002, 0.12, off), voiceAt(dur, -9, { f0: 130, seed: 77 }));
  const hits = run(sig, prog.map((s, i) => tgt(s, i % 2)));
  const ok = hits.every((h, i) => h != null && h >= ev[i].t && h - ev[i].t < 0.9);
  check(`piano ${off > 0 ? '+' : ''}${off} cents out of tune, with talking`, ok, hits.map((h, i) => h == null ? 'miss' : Math.round((h - ev[i].t) * 1000)).join(' '));
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
