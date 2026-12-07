// Keylight listening: microphone -> pitch-class energy (chroma) -> "did they play the chord?"
// The matcher only has to VERIFY the expected chord, which is far more reliable
// than recognising an arbitrary chord from a phone microphone.

const mod12 = n => ((n % 12) + 12) % 12;

// ---- spectral peaks ----
// db: Float32Array of dB magnitudes (AnalyserNode.getFloatFrequencyData)
function findPeaks(db, sampleRate, fftSize) {
  const binHz = sampleRate / fftSize;
  const kMin = Math.max(3, Math.ceil(55 / binHz));
  const kMax = Math.min(db.length - 3, Math.floor(2400 / binHz));
  let mx = -Infinity;
  for (let k = kMin; k <= kMax; k++) if (db[k] > mx) mx = db[k];
  const peaks = [];
  if (!isFinite(mx)) return { peaks, mx };
  const floor = Math.max(mx - 45, -100);
  for (let k = kMin; k <= kMax; k++) {
    const v = db[k];
    if (v <= floor || v < db[k - 1] || v <= db[k + 1] || v < db[k - 2] || v < db[k + 2]) continue;
    const a = db[k - 1], c = db[k + 1];
    const den = a - 2 * v + c;
    const p = den !== 0 ? 0.5 * (a - c) / den : 0;
    peaks.push({ f: (k + p) * binHz, w: Math.pow(10, 0.03 * v), binHz }); // amplitude^0.6 (absolute, so old notes fade)
  }
  // Suppress peaks that look like the 3rd, 5th or 7th harmonic of a lower peak
  // (they would otherwise add a fifth / major third that isn't being played).
  for (const pk of peaks) {
    for (const h of [3, 5, 7]) {
      const f0 = pk.f / h;
      if (f0 < 60) continue;
      for (const q of peaks) {
        if (q.f > f0 * 1.03) break;
        if (Math.abs(q.f - f0) / f0 < 0.025 && q.w > pk.w * 0.4) { pk.w *= 0.25; break; }
      }
    }
  }
  return { peaks, mx };
}

function addToChroma(out, pk, w, tuning = 0) {
  if (pk.f < 75) return; // too coarse down there; used only to explain harmonics
  const midi = 69 + 12 * Math.log2(pk.f / 440) - tuning / 100;
  const r = Math.round(midi);
  const dev = Math.abs(midi - r);
  if (dev > 0.3) return;
  out[mod12(r)] += w * (1 - dev);
}

// Stateless version (one spectrum in, chroma out). Kept for simple uses and tests.
export function chromaFromSpectrum(db, sampleRate, fftSize, out) {
  out.fill(0);
  const { peaks, mx } = findPeaks(db, sampleRate, fftSize);
  for (const pk of peaks) addToChroma(out, pk, pk.w);
  return mx;
}

/*
  PianoEar: hears the piano and not the people talking next to it.
  A piano string holds ONE pitch from the strike until it dies away, tuned to the
  piano's own scale. A speaking voice glides all the time (every syllable bends up
  or down) and lands anywhere between the keys. So every spectral peak is followed
  from frame to frame:
    steady   — same pitch (within a few cents) for the last 3 frames  -> counts fully
    new      — nothing there before (a fresh strike, or a syllable)   -> counts half
    gliding  — a peak nearby a moment ago, but its pitch has moved   -> almost ignored
  and weighted by how close it sits to the piano's tuning (learned as you play).
  `chroma` is for the matcher; `stable` holds only pitches that have stayed put,
  which is what a chord has to show before it counts.
*/
const HIST = 3;
const cents = (a, b) => 1200 * Math.log2(a / b);
export class PianoEar {
  constructor() {
    this.hist = [];          // peak lists of the last frames, newest last
    this.tuning = 0;         // the piano's offset from A440, in cents
    this.chroma = new Float32Array(12);
    this.stable = new Float32Array(12);
    this.all = new Float32Array(12);     // everything heard, unweighted
    this.voice = 0;          // share of peak energy that glides (0..1), smoothed
  }
  process(db, sampleRate, fftSize) {
    const { peaks, mx } = findPeaks(db, sampleRate, fftSize);
    this.chroma.fill(0);
    this.stable.fill(0);
    this.all.fill(0);
    let glideW = 0, allW = 0;
    for (const pk of peaks) {
      const binC = cents(pk.f + pk.binHz, pk.f);
      const tol = Math.max(6, 0.12 * binC);
      // how many of the previous frames had this exact pitch?
      let steady = 0, glide = false;
      for (let k = 1; k <= HIST; k++) {
        const prev = this.hist[this.hist.length - k];
        if (!prev) break;
        let best = Infinity;
        for (const q of prev) {
          const d = Math.abs(cents(pk.f, q.f));
          // same pitch AND about the same strength (a string fades slowly; it doesn't jump)
          if (d < best && q.w > pk.w * 0.6 && q.w < pk.w * 1.7) best = d;
        }
        if (best <= tol) { if (steady === k - 1) steady = k; }
        else if (q50(pk, prev)) glide = true;
      }
      let stab;
      if (steady >= 3) stab = 1;
      else if (glide) stab = 0.06;
      else stab = [0.5, 0.65, 0.8][steady];
      pk.steady = steady;
      // closeness to the piano's tuning
      let tw = 1;
      if (pk.f >= 75) {
        const m = 69 + 12 * Math.log2(pk.f / 440) - this.tuning / 100;
        const dev = (m - Math.round(m)) * 100;
        const sig = pk.f < 160 ? 35 : 22;
        tw = Math.exp(-0.5 * (dev / sig) ** 2);
        if (steady >= 3 && pk.f >= 160 && pk.w > 0) this.tuneSum = (this.tuneSum || 0) + Math.max(-12, Math.min(12, dev)) * 0.015;
      }
      allW += pk.w;
      if (glide && steady < 2) glideW += pk.w;
      addToChroma(this.chroma, pk, pk.w * stab * tw, this.tuning);
      addToChroma(this.all, pk, pk.w, this.tuning);
      // chord notes live below ~1200 Hz; up there a voice's overtones crowd so close
      // together that some always look "steady" by accident
      if (steady >= 2 && pk.f < 1200) addToChroma(this.stable, pk, pk.w * tw, this.tuning);
    }
    // learn the tuning slowly from steady notes (a piano a little flat or sharp still fits)
    if (this.tuneSum) { this.tuning = Math.max(-45, Math.min(45, this.tuning + this.tuneSum)); this.tuneSum = 0; }
    this.voice = this.voice * 0.85 + 0.15 * (allW ? glideW / allW : 0);
    this.hist.push(peaks);
    if (this.hist.length > HIST) this.hist.shift();
    return mx;
  }
}
// a peak "glided" only if the nearby earlier peak was a real one (not a faint neighbour)
function q50(pk, prev) {
  for (const q of prev) if (Math.abs(cents(pk.f, q.f)) <= 90 && q.w > pk.w * 0.3) return true;
  return false;
}
const maxOf = a => { let m = 0; for (let i = 0; i < a.length; i++) if (a[i] > m) m = a[i]; return m; };

/*
  ChordMatcher: did they just play the expected chord?
  Each strike (a jump in level) opens a "listening window" that remembers what was
  already sounding. Several windows can be open at once, so a word spoken just after
  the chord doesn't wipe out the chord that was just played.
*/
export class ChordMatcher {
  constructor() {
    this.last = new Float32Array(12);
    this.raw = new Float32Array(12);
    this.env = [];
    this.sens = 0.5;
    this.lastOnset = -1e9;
    this.onsetLevel = -200;
    this.wins = [];
    this.recent = [];   // last few chroma frames: "what was already sounding"
    this.lastAll = new Float32Array(12);
    this.recentAll = [];
    this.sHold = new Float32Array(12); // held notes, remembered a moment (for spotting wrong keys)
    this.setTarget(null);
  }

  // t: { pcs: [...] all notes shown, required: [...] notes that must be heard }
  // prev: pcs of the chord before (its shared notes may just keep ringing)
  setTarget(t, prev) {
    this.target = t ? new Set(t.pcs) : null;
    this.common = new Set((prev || []).filter(pc => this.target && this.target.has(pc)));
    this.required = t ? [...new Set(t.required || t.pcs)] : [];
    this.wins = [];       // needs a fresh strike after the target was set
    this.heard = new Set();
  }

  // stable (optional): chroma of pitches that have held still (PianoEar.stable)
  // all (optional): unweighted chroma of everything heard (PianoEar.all)
  push(chroma, levelDb, t, stable, all) {
    this.env.push(levelDb);
    if (this.env.length > 9) this.env.shift();
    const recentMin = Math.min(...this.env.slice(-4, -1));
    const longMin = Math.min(...this.env.slice(0, -1));
    let onset = false;
    // a soft chord over a louder ringing one barely raises the level, but it brings
    // notes that weren't there: that counts as a strike too
    let flux = 0, tot = 0;
    if (all) {
      for (let i = 0; i < 12; i++) {
        let was = this.lastAll[i];
        for (const f of this.recentAll) if (f[i] > was) was = f[i];
        flux += Math.max(0, all[i] - 1.4 * was);
        tot += all[i];
      }
    }
    const newNotes = all && levelDb > -60 && tot > 0 && flux > 0.15 * tot && levelDb - longMin > 1.5;
    // a strike right after another (a word just before the chord) still opens its own
    // window if it is clearly louder
    if ((levelDb > -60 && levelDb - recentMin > 4 || newNotes) && (t - this.lastOnset > 90 || levelDb > this.onsetLevel + 3 || (newNotes && t - this.lastOnset > 50))) {
      onset = true;
      this.lastOnset = t;
      this.onsetLevel = levelDb;
      if (this.target) {
        // the strongest each note was just before the strike: a note that dipped for a
        // moment (a voice beating against it) and came back is not a new note
        const base = Float32Array.from(this.last);
        for (const f of this.recent.slice(-5)) for (let i = 0; i < 12; i++) if (f[i] > base[i]) base[i] = f[i];
        const baseAll = Float32Array.from(this.lastAll);
        for (const f of this.recentAll.slice(-5)) for (let i = 0; i < 12; i++) if (f[i] > baseAll[i]) baseAll[i] = f[i];
        this.wins.push({ t, base, baseAll, acc: new Float32Array(12), accAll: new Float32Array(12), okRun: 0, wrongs: 0 });
        if (this.wins.length > 8) this.wins.shift();
      }
    }
    this.wins = this.wins.filter(w => t - w.t < 1500);
    for (let i = 0; i < 12; i++) this.raw[i] = this.raw[i] * 0.8 + chroma[i];
    // "novelty" chroma per window: only energy that is new since that strike
    for (const w of this.wins) for (let i = 0; i < 12; i++) {
      w.acc[i] = w.acc[i] * 0.8 + Math.max(0, chroma[i] - w.base[i]);
      if (all) w.accAll[i] = w.accAll[i] * 0.8 + Math.max(0, all[i] - w.baseAll[i]);
    }
    this.recent.push(Float32Array.from(this.last));
    if (this.recent.length > 5) this.recent.shift();
    this.last.set(chroma);
    if (all) {
      this.recentAll.push(Float32Array.from(this.lastAll));
      if (this.recentAll.length > 10) this.recentAll.shift();
      this.lastAll.set(all);
    }
    this.heard = new Set();
    if (!this.target) return { onset, matched: false };
    if (levelDb < -66 || !this.wins.length) return { onset, matched: false, quiet: true };

    // held notes are judged against everything in the room, so a few faint steady
    // overtones of a voice can't pass for a chord
    let smx = 0;
    if (stable) {
      smx = Math.max(maxOf(stable), all ? 0.45 * maxOf(all) : 0);
      for (let i = 0; i < 12; i++) this.sHold[i] = Math.max(stable[i], this.sHold[i] * 0.8);
    }
    let best = null, matched = false;
    // judge newest first: a wrong key heard after a strike also spoils every window
    // opened before it (they all hear that same strike)
    let spoiled = false;
    for (let wi = this.wins.length - 1; wi >= 0; wi--) {
      const w = this.wins[wi];
      const r = this.judge(w, t, stable, smx);
      // a window that has clearly heard a wrong key stays wrong, even if that note
      // flickers out for a moment
      if (r.wrongKey && r.real) w.wrongs++;
      if (spoiled) w.wrongs = Math.max(w.wrongs, 2);
      if (w.wrongs >= 2) { r.ok = false; spoiled = true; }
      w.okRun = r.ok ? w.okRun + 1 : 0;
      if (w.okRun >= 3) matched = true;
      if (!best || r.score > best.score) best = r;
    }
    if (best) this.heard = best.heard;
    return { onset, matched, inside: best && best.inside, missing: best && best.missing, wrong: best && best.wrong };
  }

  judge(w, t, stable, smx) {
    const acc = w.acc;
    let sum = 0, mx = 0;
    for (let i = 0; i < 12; i++) { sum += acc[i]; if (acc[i] > mx) mx = acc[i]; }
    const heard = new Set();
    if (sum <= 1e-6) return { ok: false, score: -1, heard };
    const s = this.sens; // 0..1, higher = more forgiving
    let rmx = 0;
    for (let i = 0; i < 12; i++) if (this.raw[i] > rmx) rmx = this.raw[i];
    // a note counts only if it has held its pitch (piano), not a passing voice
    const still = pc => !stable || (smx > 0 && stable[pc] >= (0.12 - 0.05 * s) * smx);
    // new notes must arrive with the strike; notes shared with the previous
    // chord may simply still be ringing
    const present = pc => still(pc) && (acc[pc] >= (0.2 - 0.1 * s) * mx
      || (this.common.has(pc) && this.raw[pc] >= (0.3 - 0.1 * s) * rmx));
    let outside = 0, wrong = false, wrongKey = false;
    const amx = maxOf(w.accAll);
    // newly struck in the plain sound too: a ringing note that only dipped and recovered isn't
    const newKey = pc => !amx || w.accAll[pc] >= 0.25 * amx;
    for (let i = 0; i < 12; i++) {
      if (this.target.has(i)) continue;
      const harmonic = this.target.has(mod12(i - 7)) || this.target.has(mod12(i - 4));
      outside += (acc[i] / sum) * (harmonic ? 0.5 : 1);
      if (!harmonic && acc[i] >= (0.4 + 0.2 * s) * mx) wrong = true; // a clearly wrong note
      // a newly struck note that holds its pitch like a string is a played key, even if quieter
      if (stable && !harmonic && acc[i] >= (0.25 + 0.1 * s) * mx && this.sHold[i] >= (0.3 + 0.1 * s) * smx && newKey(i)) wrong = wrongKey = true;
      // a strong, steady note a semitone from a weaker chord tone is a wrong key, not an overtone
      // (B against the Bb of C7 means Cmaj7 was played)
      if (stable && harmonic && acc[i] >= (0.5 + 0.2 * s) * mx && stable[i] >= 0.5 * smx && newKey(i) && this.semitoneClash(i, acc)) wrong = wrongKey = true;
    }
    for (const pc of this.target) if (present(pc)) heard.add(pc);
    const missing = this.required.filter(pc => !present(pc)).length;
    const allowMissing = s > 0.75 && this.required.length >= 4 ? 1 : 0;
    const settled = t - w.t > 50;
    const inside = 1 - outside;
    // the strike must have brought real new sound, not just a ripple on what was ringing
    // (and before that, in the first instant of the attack, nothing is judged)
    const real = settled && mx >= (0.3 - 0.1 * s) * rmx;
    const ok = settled && real && !wrong && inside >= 0.75 - 0.2 * s && missing <= allowMissing;
    return { ok, real, wrongKey, score: heard.size - missing - (wrong ? 2 : 0) + inside, heard, inside, missing, wrong };
  }

  // e.g. B sounding strongly against the Bb of C7: that is Cmaj7, not an overtone
  semitoneClash(i, acc) {
    for (const n of [mod12(i - 1), mod12(i + 1)]) if (this.target.has(n) && acc[n] < acc[i]) return true;
    return false;
  }
}

export class MicListener {
  constructor(ctx) {
    this.ctx = ctx;
    this.running = false;
    this.onFrame = null;
  }

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    if (this.ctx.state !== 'running') await this.ctx.resume();
    this.src = this.ctx.createMediaStreamSource(this.stream);
    this.an = this.ctx.createAnalyser();
    this.an.fftSize = 8192;
    this.an.smoothingTimeConstant = 0;
    this.src.connect(this.an);
    this.db = new Float32Array(this.an.frequencyBinCount);
    this.td = new Float32Array(this.an.fftSize);
    this.ear = new PianoEar();
    this.running = true;
    this.timer = setInterval(() => this.tick(), 30);
  }

  tick() {
    if (!this.running) return;
    this.an.getFloatFrequencyData(this.db);
    this.an.getFloatTimeDomainData(this.td);
    // level of the NEWEST 2048 samples (the array runs oldest -> newest)
    let e = 0;
    const n = this.td.length, from = n - 2048;
    for (let i = from; i < n; i++) e += this.td[i] * this.td[i];
    const levelDb = 10 * Math.log10(e / 2048 + 1e-12);
    this.ear.process(this.db, this.ctx.sampleRate, this.an.fftSize);
    this.onFrame && this.onFrame(this.ear.chroma, levelDb, performance.now(), this.ear.stable, this.ear.all);
  }

  stop() {
    this.running = false;
    clearInterval(this.timer);
    if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    if (this.src) this.src.disconnect();
    this.stream = null;
  }
}

// Web MIDI: keyboards plugged into the phone/computer. Far more exact than the mic.
export class MidiListener {
  constructor() { this.held = new Set(); this.onChange = null; this.onNoteOn = null; }
  async start() {
    if (!navigator.requestMIDIAccess) return false;
    try {
      this.access = await navigator.requestMIDIAccess();
    } catch { return false; }
    const hook = () => { for (const inp of this.access.inputs.values()) inp.onmidimessage = e => this.msg(e); };
    hook();
    this.access.onstatechange = hook;
    return this.access.inputs.size > 0;
  }
  msg(e) {
    const [st, note, vel] = e.data;
    const cmd = st & 0xf0;
    if (cmd === 0x90 && vel > 0) { this.held.add(note); this.onNoteOn && this.onNoteOn(note); }
    else if (cmd === 0x80 || (cmd === 0x90 && vel === 0)) this.held.delete(note);
    else return;
    this.onChange && this.onChange(this.held);
  }
  stop() {
    if (this.access) for (const inp of this.access.inputs.values()) inp.onmidimessage = null;
    this.held.clear();
  }
}
