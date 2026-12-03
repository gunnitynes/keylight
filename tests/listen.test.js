// Offline test of the listening matcher with synthetic piano-like tones.
// Mimics AnalyserNode: Blackman window, |FFT|/N in dB, 8192 points, frames every 30 ms.
import { chromaFromSpectrum, ChordMatcher } from '../js/listen.js';
import { parseChord, voice } from '../js/chords.js';

const SR = 48000, N = 8192, HOP = Math.round(0.03 * SR);

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k];
        const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// events: [{t, midis}] ; returns Float32Array
function render(events, dur, noise = 0.002, mistune = 0) {
  const out = new Float32Array(Math.floor(dur * SR));
  for (const ev of events) {
    for (const m of ev.midis) {
      const f0 = 440 * 2 ** ((m - 69 + mistune * (rnd() - 0.5)) / 12);
      const B = 0.0004;
      const amp = 0.08 * (0.7 + 0.6 * rnd()) * (m < 52 ? 0.6 : 1);
      const start = Math.floor(ev.t * SR);
      for (let h = 1; h <= 10; h++) {
        const fh = f0 * h * Math.sqrt(1 + B * h * h);
        if (fh > SR / 2) break;
        const ah = amp * (m < 50 && h === 1 ? 0.25 : 1) / h ** 1.3 * (0.6 + 0.8 * rnd());
        const tau = 1.6 / (1 + 0.25 * h) * (m < 55 ? 1.5 : 1);
        const ph = rnd() * 6.28;
        for (let i = start; i < out.length; i++) {
          const tt = (i - start) / SR;
          out[i] += ah * Math.exp(-tt / tau) * Math.min(1, tt / 0.003) * Math.sin(2 * Math.PI * fh * tt + ph);
        }
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] += noise * (rnd() * 2 - 1);
  return out;
}

const win = new Float32Array(N).map((_, i) => 0.42 - 0.5 * Math.cos(2 * Math.PI * i / N) + 0.08 * Math.cos(4 * Math.PI * i / N));

function run(sig, targets) {
  // targets: [{at, pcs, prev}] switching target at time `at`; returns first match time per target
  const m = new ChordMatcher();
  const chroma = new Float32Array(12);
  const db = new Float32Array(N / 2);
  const re = new Float32Array(N), im = new Float32Array(N);
  let ti = 0;
  const hits = targets.map(() => null);
  m.setTarget(targets[0]);
  for (let end = N; end < sig.length; end += HOP) {
    const t = end / SR;
    for (let i = 0; i < N; i++) { re[i] = sig[end - N + i] * win[i]; im[i] = 0; }
    fft(re, im);
    for (let k = 0; k < N / 2; k++) db[k] = 20 * Math.log10(Math.hypot(re[k], im[k]) / N + 1e-12);
    let e = 0;
    for (let i = end - 2048; i < end; i++) e += sig[i] * sig[i];
    const lvl = 10 * Math.log10(e / 2048 + 1e-12);
    chromaFromSpectrum(db, SR, N, chroma);
    const r = m.push(chroma, lvl, t * 1000);
    if (ti < targets.length && r.matched && hits[ti] == null) {
      hits[ti] = t;
      if (targets[ti].advance === false) break;
      ti++;
      if (ti < targets.length) m.setTarget(targets[ti], targets[ti - 1].pcs);
    }
  }
  return hits;
}

const tgt = (sym, inv = 0) => {
  const c = parseChord(sym); const v = voice(c, inv, 'on');
  const pcs = [...new Set(v.all.map(n => n.midi % 12))];
  const fifth = c.tones.find(t => t.deg === 5 && t.semis === 7);
  const required = pcs.filter(pc => !(fifth && pc === fifth.pc && pc !== (c.bass && c.bass.pc)));
  return { pcs, required };
};
const pcsOf = sym => { const c = parseChord(sym); return [...new Set(c.tones.map(t => t.pc).concat(c.bass ? [c.bass.pc] : []))]; };
const midisOf = (sym, inv = 0, lh = 'auto') => voice(parseChord(sym), inv, lh).all.map(n => n.midi);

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
