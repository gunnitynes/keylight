// Shared audio simulation for the listening tests.
// Mimics AnalyserNode: Blackman window, |FFT|/N in dB, 8192 points, frames every 30 ms.
import { ChordMatcher, PianoEar } from '../js/listen.js';
import { parseChord, voice } from '../js/chords.js';

export const SR = 48000, N = 8192, HOP = Math.round(0.03 * SR);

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
export const reseed = s => { seed = s; };
export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// events: [{t, midis}] ; returns Float32Array
export function render(events, dur, noise = 0.002, mistune = 0, offsetCents = 0) {
  const out = new Float32Array(Math.floor(dur * SR));
  for (const ev of events) {
    for (const m of ev.midis) {
      const f0 = 440 * 2 ** ((m - 69 + offsetCents / 100 + mistune * (rnd() - 0.5)) / 12);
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

export function fftDb(sig, end) {
  const re = new Float32Array(N), im = new Float32Array(N), db = new Float32Array(N / 2);
  for (let i = 0; i < N; i++) re[i] = sig[end - N + i] * win[i];
  fft(re, im);
  for (let k = 0; k < N / 2; k++) db[k] = 20 * Math.log10(Math.hypot(re[k], im[k]) / N + 1e-12);
  return db;
}

export function run(sig, targets) {
  // targets: [{at, pcs, prev}] switching target at time `at`; returns first match time per target
  const m = new ChordMatcher();
  const ear = new PianoEar();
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
    ear.process(db, SR, N);
    const r = m.push(ear.chroma, lvl, t * 1000, ear.stable, ear.all);
    if (ti < targets.length && r.matched && hits[ti] == null) {
      hits[ti] = t;
      if (targets[ti].advance === false) break;
      ti++;
      if (ti < targets.length) m.setTarget(targets[ti], targets[ti - 1].pcs);
    }
  }
  return hits;
}

export const tgt = (sym, inv = 0) => {
  const c = parseChord(sym); const v = voice(c, inv, 'on');
  const pcs = [...new Set(v.all.map(n => n.midi % 12))];
  const fifth = c.tones.find(t => t.deg === 5 && t.semis === 7);
  const required = pcs.filter(pc => !(fifth && pc === fifth.pc && pc !== (c.bass && c.bass.pc)));
  return { pcs, required };
};
export const pcsOf = sym => { const c = parseChord(sym); return [...new Set(c.tones.map(t => t.pc).concat(c.bass ? [c.bass.pc] : []))]; };
export const midisOf = (sym, inv = 0, lh = 'auto') => voice(parseChord(sym), inv, lh).all.map(n => n.midi);


// ---- a talking voice: glottal harmonics with a gliding pitch, changing vowels, syllables, consonant noise ----
const VOWELS = [[730, 1090, 2440], [270, 2290, 3010], [300, 870, 2240], [530, 1840, 2480], [570, 840, 2410], [660, 1720, 2410], [440, 1020, 2240]];
const formantGain = (f, F) => F.reduce((g, Fi, i) => {
  const bw = 80 + 40 * i;
  return g + (1 / (1 + ((f - Fi) / bw) ** 2)) * [1, 0.6, 0.3][i];
}, 0.02);
export function speech(dur, { f0 = 120, level = 0.02, seed: sd = 3 } = {}) {
  reseed(sd);
  const out = new Float32Array(Math.floor(dur * SR));
  // syllable plan
  const syl = [];
  let t = 0.05 + rnd() * 0.2;
  while (t < dur) {
    const words = 1 + Math.floor(rnd() * 4);
    for (let w = 0; w < words && t < dur; w++) {
      const n = 1 + Math.floor(rnd() * 3);
      for (let s = 0; s < n && t < dur; s++) {
        const len = 0.12 + rnd() * 0.14;
        syl.push({ t, len, v: VOWELS[Math.floor(rnd() * VOWELS.length)], v2: VOWELS[Math.floor(rnd() * VOWELS.length)],
          p0: (rnd() - 0.5) * 6, p1: (rnd() - 0.5) * 6, a: 0.6 + 0.8 * rnd(), cons: rnd() < 0.6 });
        t += len + 0.02 + rnd() * 0.05;
      }
      t += 0.06 + rnd() * 0.12;
    }
    t += 0.2 + rnd() * 0.5; // breath between phrases
  }
  let phase = 0, decl = 0;
  const H = 40;
  const ph = new Float64Array(H + 1);
  for (const s of syl) {
    const i0 = Math.floor(s.t * SR), i1 = Math.min(out.length, Math.floor((s.t + s.len) * SR));
    for (let i = i0; i < i1; i++) {
      const u = (i - i0) / (i1 - i0);
      const semis = s.p0 + (s.p1 - s.p0) * u + 0.15 * Math.sin(2 * Math.PI * 5.5 * i / SR) - 2 * (i / out.length);
      const f = f0 * 2 ** (semis / 12) * (1 + 0.004 * (rnd() - 0.5));
      const env = Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.7 * s.a;
      const F = s.v.map((x, k) => x + (s.v2[k] - x) * u);
      let y = 0;
      for (let h = 1; h <= H; h++) {
        const fh = f * h;
        if (fh > 4500) break;
        ph[h] += 2 * Math.PI * fh / SR;
        y += Math.sin(ph[h]) * formantGain(fh, F) / h ** 0.5;
      }
      out[i] += level * env * y * 0.35;
    }
    if (s.cons) { // a fricative / plosive before the vowel
      const c0 = Math.max(0, i0 - Math.floor(0.04 * SR));
      let prev = 0;
      for (let i = c0; i < i0; i++) { const w = rnd() * 2 - 1; out[i] += level * 0.5 * (w - prev); prev = w; }
    }
  }
  return out;
}
export const mix = (...sigs) => { const n = Math.max(...sigs.map(s => s.length)); const o = new Float32Array(n); for (const s of sigs) for (let i = 0; i < s.length; i++) o[i] += s[i]; return o; };
export const rms = s => Math.sqrt(s.reduce((a, x) => a + x * x, 0) / s.length);
