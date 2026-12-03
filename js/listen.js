// Keylight listening: microphone -> pitch-class energy (chroma) -> "did they play the chord?"
// The matcher only has to VERIFY the expected chord, which is far more reliable
// than recognising an arbitrary chord from a phone microphone.

const mod12 = n => ((n % 12) + 12) % 12;

// db: Float32Array of dB magnitudes (AnalyserNode.getFloatFrequencyData)
export function chromaFromSpectrum(db, sampleRate, fftSize, out) {
  out.fill(0);
  const binHz = sampleRate / fftSize;
  const kMin = Math.max(3, Math.ceil(55 / binHz));
  const kMax = Math.min(db.length - 3, Math.floor(2400 / binHz));
  let mx = -Infinity;
  for (let k = kMin; k <= kMax; k++) if (db[k] > mx) mx = db[k];
  if (!isFinite(mx)) return mx;
  const floor = Math.max(mx - 45, -100);
  const peaks = [];
  for (let k = kMin; k <= kMax; k++) {
    const v = db[k];
    if (v <= floor || v < db[k - 1] || v <= db[k + 1] || v < db[k - 2] || v < db[k + 2]) continue;
    const a = db[k - 1], c = db[k + 1];
    const den = a - 2 * v + c;
    const p = den !== 0 ? 0.5 * (a - c) / den : 0;
    peaks.push({ f: (k + p) * binHz, w: Math.pow(10, 0.03 * v) }); // amplitude^0.6 (absolute, so old notes fade)
  }
  // Suppress peaks that look like the 3rd or 5th harmonic of a lower peak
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
  for (const pk of peaks) {
    if (pk.f < 75) continue; // too coarse down there; used only to explain harmonics
    const midi = 69 + 12 * Math.log2(pk.f / 440);
    const r = Math.round(midi);
    const dev = Math.abs(midi - r);
    if (dev > 0.3) continue;
    out[mod12(r)] += pk.w * (1 - dev);
  }
  return mx;
}

export class ChordMatcher {
  constructor() {
    this.acc = new Float32Array(12);
    this.base = new Float32Array(12);
    this.last = new Float32Array(12);
    this.raw = new Float32Array(12);
    this.env = [];
    this.sens = 0.5;
    this.lastOnset = -1e9;
    this.setTarget(null);
  }

  // t: { pcs: [...] all notes shown, required: [...] notes that must be heard }
  // prev: pcs of the chord before (its shared notes may just keep ringing)
  setTarget(t, prev) {
    this.target = t ? new Set(t.pcs) : null;
    this.common = new Set((prev || []).filter(pc => this.target && this.target.has(pc)));
    this.required = t ? [...new Set(t.required || t.pcs)] : [];
    this.armed = false;   // needs a fresh strike after the target was set
    this.okRun = 0;
    this.heard = new Set();
  }

  push(chroma, levelDb, t) {
    this.env.push(levelDb);
    if (this.env.length > 4) this.env.shift();
    const recentMin = Math.min(...this.env.slice(0, -1));
    let onset = false;
    if (levelDb > -60 && levelDb - recentMin > 4 && t - this.lastOnset > 150) {
      onset = true;
      this.lastOnset = t;
      this.base.set(this.last);       // what was already sounding before this strike
      this.acc.fill(0);
      if (this.target) this.armed = true;
    }
    // "novelty" chroma: only energy that is new since the strike
    for (let i = 0; i < 12; i++) {
      const nov = Math.max(0, chroma[i] - this.base[i]);
      this.acc[i] = this.acc[i] * 0.8 + nov;
      this.raw[i] = this.raw[i] * 0.8 + chroma[i];
    }
    this.last.set(chroma);
    this.heard = new Set();
    if (!this.target) return { onset, matched: false };

    let sum = 0, mx = 0;
    for (let i = 0; i < 12; i++) { sum += this.acc[i]; if (this.acc[i] > mx) mx = this.acc[i]; }
    if (sum <= 1e-6 || levelDb < -66) { this.okRun = 0; return { onset, matched: false, quiet: true }; }

    const s = this.sens; // 0..1, higher = more forgiving
    let rmx = 0;
    for (let i = 0; i < 12; i++) if (this.raw[i] > rmx) rmx = this.raw[i];
    // new notes must arrive with the strike; notes shared with the previous
    // chord may simply still be ringing
    const present = pc => this.acc[pc] >= (0.2 - 0.1 * s) * mx
      || (this.common.has(pc) && this.raw[pc] >= (0.3 - 0.1 * s) * rmx);
    let outside = 0, wrong = false;
    for (let i = 0; i < 12; i++) {
      if (this.target.has(i)) continue;
      const harmonic = this.target.has(mod12(i - 7)) || this.target.has(mod12(i - 4));
      outside += (this.acc[i] / sum) * (harmonic ? 0.5 : 1);
      if (!harmonic && this.acc[i] >= (0.4 + 0.2 * s) * mx) wrong = true; // a clearly wrong note
    }
    for (const pc of this.target) if (present(pc)) this.heard.add(pc);
    const missing = this.required.filter(pc => !present(pc)).length;
    const allowMissing = s > 0.75 && this.required.length >= 4 ? 1 : 0;
    const fresh = t - this.lastOnset < 1500;
    const settled = t - this.lastOnset > 50;
    const ok = this.armed && fresh && settled && !wrong && (1 - outside) >= 0.75 - 0.2 * s && missing <= allowMissing;
    this.okRun = ok ? this.okRun + 1 : 0;
    return { onset, matched: this.okRun >= 3, inside: 1 - outside, missing, wrong };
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
    this.chroma = new Float32Array(12);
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
    chromaFromSpectrum(this.db, this.ctx.sampleRate, this.an.fftSize, this.chroma);
    this.onFrame && this.onFrame(this.chroma, levelDb, performance.now());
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
