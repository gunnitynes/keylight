// Keylight chord engine: parsing, spelling, naming, voicing, keys.
// Pure functions, no DOM, so it can be tested in Node.

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
export const mod = (n, m = 12) => ((n % m) + m) % m;

const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
export const pcName = (pc, flats) => (flats ? FLAT_NAMES : SHARP_NAMES)[mod(pc)];

// Enharmonic spelling of a chord symbol's root and bass: 'sharp' -> G#, A#, C#…,
// 'flat' -> Ab, Bb, Db…, anything else -> left as written. Naturals stay natural
// (and Cb/Fb/E#/B# become B/E/F/C).
const RESPELL_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const ASCII_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const ASCII_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export function respellSymbol(sym, mode) {
  if (mode !== 'sharp' && mode !== 'flat') return sym;
  const names = mode === 'sharp' ? ASCII_SHARP : ASCII_FLAT;
  const one = (letter, acc) => {
    if (!acc) return letter;
    const d = { '#': 1, '♯': 1, '##': 2, b: -1, '♭': -1, bb: -2 }[acc] || 0;
    return names[mod(RESPELL_PC[letter] + d)];
  };
  return String(sym)
    .replace(/^([A-G])(##|bb|#|b|♯|♭)?/, (m, l, a) => one(l, a))
    .replace(/\/([A-G])(##|bb|#|b|♯|♭)?$/, (m, l, a) => '/' + one(l, a));
}

const accStr = a => (a > 0 ? '♯'.repeat(a) : '♭'.repeat(-a));

function makeNote(letterIdx, acc) {
  return { letter: letterIdx, acc, pc: mod(LETTER_PC[letterIdx] + acc), name: LETTERS[letterIdx] + accStr(acc) };
}

function readAcc(s) {
  if (!s) return 0;
  let a = 0;
  for (const ch of s) a += (ch === '#' || ch === '♯') ? 1 : -1;
  return a;
}

// Spell the note that is `semis` above a root, as scale degree `deg`.
function spell(root, deg, semis) {
  const letter = (root.letter + deg - 1) % 7;
  const pc = mod(root.pc + semis);
  const acc = mod(pc - LETTER_PC[letter] + 6) - 6;
  return makeNote(letter, acc);
}

const DEG_BASE = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11, 9: 14, 11: 17, 13: 21 };
function degLabel(deg, semis) {
  if (deg === 1) return 'R';
  let d = semis - DEG_BASE[deg];
  if (d > 6) d -= 12;
  if (d < -6) d += 12;
  return accStr(d) + deg;
}

// ---------- Parsing ----------

function parseSuffix(src) {
  let s = src.replace(/[()\s,]/g, '');
  let third = 4, fifth = 7, seventh = null, ext = 0, six = false;
  let sus = null, omit3 = false, omit5 = false, power = false, alt = false, majPending = null;
  const adds = [], alters = [];
  const take = re => {
    const m = re.exec(s);
    if (m) { s = s.slice(m[0].length); return m; }
    return null;
  };

  if (take(/^(m7b5|m7-5|mi7b5|min7b5|-7b5|ø7?|Ø7?)/)) { third = 3; fifth = 6; seventh = 10; ext = 7; }
  else if (take(/^(dim7|°7|º7|o7)/)) { third = 3; fifth = 6; seventh = 9; ext = 7; }
  else if (take(/^(dim|°|º|o)(?![a-z])/)) { third = 3; fifth = 6; }
  else if (take(/^(aug|\+(?!5|9|11|13))/)) { fifth = 8; }
  else if (take(/^(min|mi|m|-)(?!aj|a7|a9)/)) { third = 3; }

  const mj = take(/^(maj|Maj|MAJ|ma|M|Δ|\^)/);
  if (mj) majPending = mj[1];

  const num = take(/^(13|11|9|7|6\/9|69|6|5|4|2)/);
  if (num) {
    const n = num[1];
    if (['7', '9', '11', '13'].includes(n)) {
      ext = +n;
      if (seventh === null) seventh = majPending ? 11 : 10;
      else if (majPending) seventh = 11;
      majPending = null;
    } else if (n === '6') six = true;
    else if (n === '6/9' || n === '69') { six = true; adds.push([9, 14]); }
    else if (n === '5') {
      if (third === 4 && fifth === 7 && !majPending) power = true; else return null;
    } else if (n === '2') adds.push([2, 2]);
    else if (n === '4') sus = 4;
  }
  if (majPending && (majPending === 'Δ' || majPending === '^')) { seventh = 11; ext = Math.max(ext, 7); }
  majPending = null;

  let guard = 0;
  while (s.length && guard++ < 20) {
    let m;
    if ((m = take(/^sus(2|4|9)?/))) sus = m[1] === '2' ? 2 : 4;
    else if ((m = take(/^add(b|#)?(9|2|11|4|13|6)/))) {
      const d = +m[2], a = readAcc(m[1]);
      const base = { 9: 14, 2: 2, 11: 17, 4: 5, 13: 21, 6: 9 }[d];
      adds.push([d === 2 ? 9 : d === 4 ? 11 : d === 6 ? 13 : d, base + a]);
    }
    else if ((m = take(/^(b|#|\+|-)(5|9|11|13)/))) {
      const a = (m[1] === 'b' || m[1] === '-') ? -1 : 1;
      const d = +m[2];
      if (d === 5) fifth = 7 + a;
      else alters.push([d, DEG_BASE[d] + a]);
    }
    else if ((m = take(/^(no|omit)(3|5)/))) { if (m[2] === '3') omit3 = true; else omit5 = true; }
    else if (take(/^alt/)) { alt = true; if (seventh === null) { seventh = 10; ext = Math.max(ext, 7); } }
    else if ((m = take(/^(maj|Maj|M|Δ|\^)(7|9|11|13)?/))) {
      seventh = 11;
      ext = Math.max(ext, m[2] ? +m[2] : 7);
    }
    else if ((m = take(/^(7|9|11|13)/))) {
      ext = Math.max(ext, +m[1]);
      if (seventh === null) seventh = 10;
    }
    else return null;
  }
  if (s.length) return null;

  // Build tones as [deg, semis]
  const t = [[1, 0]];
  if (power) return { tones: [[1, 0], [5, 7]], third: null, fifth: 7, seventh: null, ext: 0, power: true };
  const minor = third === 3;
  if (alt) {
    t.push([3, 4], [7, 10], [9, 13], [9, 15], [13, 20]);
    return { tones: t, third: 4, fifth: null, seventh: 10, ext: 7, alt: true };
  }
  const elevenNoThird = ext === 11 && !minor && !sus;
  if (sus) t.push(sus === 2 ? [2, 2] : [4, 5]);
  else if (!omit3 && !elevenNoThird) t.push([3, third]);
  if (!omit5) t.push([5, fifth]);
  if (six) t.push([6, 9]);
  if (seventh !== null) t.push([7, seventh]);
  const altered = d => alters.some(a => a[0] === d);
  if (ext >= 9 && !altered(9)) t.push([9, 14]);
  if (ext >= 11 && (ext === 11 || minor) && !altered(11) && sus !== 4) t.push([11, 17]);
  if (ext >= 13 && !altered(13)) t.push([13, 21]);
  for (const a of alters) t.push(a);
  for (const a of adds) t.push(a);
  return { tones: t, third: sus ? null : third, fifth, seventh, ext, sus, six };
}

export function parseChord(input) {
  if (!input) return null;
  let s = String(input).trim().replace(/♯/g, '#').replace(/♭/g, 'b').replace(/[–—−]/g, '-');
  const m = /^([A-Ga-g])(##|bb|#|b)?(.*)$/.exec(s);
  if (!m) return null;
  let rest = m[3];
  let bass = null;
  const sl = /^(.*?)\/([A-Ga-g])(##|bb|#|b)?$/.exec(rest);
  if (sl) {
    rest = sl[1];
    bass = makeNote(LETTERS.indexOf(sl[2].toUpperCase()), readAcc(sl[3]));
  }
  const letter = m[1];
  if (letter !== letter.toUpperCase()) return null; // lowercase = a word, not a chord
  const q = parseSuffix(rest);
  if (!q) return null;
  const root = makeNote(LETTERS.indexOf(letter), readAcc(m[2]));

  const seen = new Set();
  const tones = [];
  for (const [deg, semis] of q.tones) {
    const n = spell(root, deg, semis);
    if (seen.has(n.pc)) continue;
    seen.add(n.pc);
    tones.push({ deg, semis, pc: n.pc, name: n.name, label: degLabel(deg, semis) });
  }
  if (bass && bass.pc === root.pc) bass = null;
  const suffix = rest;
  const pretty = prettySuffix(suffix);
  const chord = {
    input: String(input).trim(),
    root, bass, tones, q,
    suffix,
    symbol: root.name + pretty + (bass ? '/' + bass.name : ''),
  };
  chord.longName = longName(chord);
  return chord;
}

export function prettySuffix(sfx) {
  return sfx.replace(/b(?=\d)/g, '♭').replace(/#/g, '♯');
}

// ---------- Names ----------

const ORD = { 7: 'seventh', 9: 'ninth', 11: 'eleventh', 13: 'thirteenth' };
function longName(ch) {
  const q = ch.q;
  const r = ch.root.name;
  let n;
  if (q.power) n = `${r} power chord (root + fifth)`;
  else if (q.alt) n = `${r} altered dominant`;
  else {
    const ext = ORD[q.ext];
    if (q.seventh !== null) {
      let kind;
      if (q.third === 3 && q.fifth === 6 && q.seventh === 10) kind = 'half-diminished';
      else if (q.third === 3 && q.fifth === 6 && q.seventh === 9) kind = 'diminished';
      else if (q.third === 3 && q.seventh === 11) kind = 'minor-major';
      else if (q.third === 3) kind = 'minor';
      else if (q.seventh === 11) kind = 'major';
      else kind = 'dominant';
      if (q.fifth === 8 && kind === 'dominant') kind = 'augmented';
      n = `${r} ${kind} ${ext}`;
      if (q.sus) n += q.sus === 2 ? ', suspended second' : ', suspended fourth';
    } else {
      let kind = q.third === 3 ? (q.fifth === 6 ? 'diminished' : 'minor') : q.fifth === 8 ? 'augmented' : 'major';
      if (q.sus) kind = q.sus === 2 ? 'suspended second' : 'suspended fourth';
      n = `${r} ${kind}`;
      if (q.six) n += ch.tones.some(t => t.deg === 9) ? ' six-nine' : ' sixth';
    }
    const extras = [];
    for (const t of ch.tones) {
      if (t.deg === 9 && q.six && q.seventh === null) continue;
      if (t.deg === 2 && q.sus === 2) continue;
      if (t.deg === 4 && q.sus === 4) continue;
      const isAdd = (t.deg === 9 || t.deg === 11 || t.deg === 13 || t.deg === 2 || t.deg === 4) && (q.ext < t.deg || q.seventh === null);
      const isAlt = t.semis !== DEG_BASE[t.deg] && t.deg > 7;
      if (isAlt) extras.push((t.label.startsWith('♭') ? 'flat ' : 'sharp ') + t.deg);
      else if (isAdd) extras.push('add ' + (t.deg === 2 ? 2 : t.deg));
    }
    if (q.fifth === 6 && !(q.third === 3)) extras.push('flat 5');
    if (q.fifth === 8 && q.seventh !== null && q.seventh !== 10) extras.push('sharp 5');
    if (extras.length) n += ` (${extras.join(', ')})`;
  }
  if (ch.bass) n += `, ${ch.bass.name} in the bass`;
  return n;
}

// Identify a pitch-class set, for "also known as".
const TEMPLATES = [
  ['', [0, 4, 7]], ['m', [0, 3, 7]], ['dim', [0, 3, 6]], ['aug', [0, 4, 8]],
  ['sus2', [0, 2, 7]], ['sus4', [0, 5, 7]], ['6', [0, 4, 7, 9]], ['m6', [0, 3, 7, 9]],
  ['7', [0, 4, 7, 10]], ['maj7', [0, 4, 7, 11]], ['m7', [0, 3, 7, 10]], ['m(maj7)', [0, 3, 7, 11]],
  ['m7b5', [0, 3, 6, 10]], ['dim7', [0, 3, 6, 9]], ['7sus4', [0, 5, 7, 10]], ['add9', [0, 2, 4, 7]],
  ['m(add9)', [0, 2, 3, 7]], ['6/9', [0, 2, 4, 7, 9]], ['9', [0, 2, 4, 7, 10]], ['maj9', [0, 2, 4, 7, 11]],
  ['m9', [0, 2, 3, 7, 10]], ['7b9', [0, 1, 4, 7, 10]], ['7#9', [0, 3, 4, 7, 10]], ['9sus4', [0, 2, 5, 7, 10]],
  ['m11', [0, 2, 3, 5, 7, 10]], ['13', [0, 2, 4, 7, 9, 10]], ['maj13', [0, 2, 4, 7, 9, 11]],
  ['7b5', [0, 4, 6, 10]], ['7#5', [0, 4, 8, 10]], ['maj7#11', [0, 4, 6, 7, 11]], ['m7(add11)', [0, 3, 5, 7, 10]],
  ['maj7(no5)', [0, 4, 11]], ['7(no5)', [0, 4, 10]], ['m7(no5)', [0, 3, 10]],
];

export function identify(pcs, bassPc, spellMap) {
  const set = [...new Set(pcs.map(p => mod(p)))];
  const out = [];
  for (const r of set) {
    const iv = new Set(set.map(p => mod(p - r)));
    for (const [sfx, tpl] of TEMPLATES) {
      let score = null;
      const exact = tpl.length === iv.size && tpl.every(x => iv.has(x));
      if (exact) score = 0;
      else if (tpl.length === iv.size + 1 && tpl.includes(7) && tpl.length >= 4 && tpl.filter(x => x !== 7).every(x => iv.has(x)) && !iv.has(7)) score = -1.5;
      if (score === null) continue;
      if (r === bassPc) score += 4;
      score -= tpl.length * 0.3 + (sfx.includes('(') ? 0.5 : 0);
      const rn = spellMap.get(r) || pcName(r);
      const bn = spellMap.get(bassPc) || pcName(bassPc);
      out.push({ name: rn + prettySuffix(sfx) + (r === bassPc ? '' : '/' + bn), score, root: r, exact });
    }
  }
  out.sort((a, b) => b.score - a.score);
  const seen = new Set();
  return out.filter(o => (seen.has(o.name) ? false : (seen.add(o.name), true)));
}

export function alsoKnownAs(ch) {
  const pcs = ch.tones.map(t => t.pc).concat(ch.bass ? [ch.bass.pc] : []);
  const bassPc = ch.bass ? ch.bass.pc : ch.root.pc;
  const spellMap = new Map(ch.tones.map(t => [t.pc, t.name]));
  if (ch.bass) spellMap.set(ch.bass.pc, ch.bass.name);
  const self = ch.symbol.replace(/\s/g, '');
  return identify(pcs, bassPc, spellMap)
    .filter(o => o.exact && o.name !== self && !/♭♭|♯♯/.test(o.name))
    .filter(o => o.root === bassPc || (!ch.bass && new Set(pcs).size === 4))
    .slice(0, 3)
    .map(o => o.name);
}

// ---------- Voicing ----------

const INV_NAMES = ['Root position', '1st inversion', '2nd inversion', '3rd inversion', '4th inversion', '5th inversion'];

export function usesBass(ch, lh) {
  if (ch.bass) return true;
  if (lh === 'on') return true;
  if (lh === 'off') return false;
  return ch.tones.length > 4;
}

// Right-hand tones split into the chord body (inverted in close position)
// and extensions (9, 11, 13, altered) laid on top.
export function rhTones(ch, lh) {
  const bassOn = usesBass(ch, lh);
  let rh = ch.tones.slice();
  if (rh.length > 4 && bassOn) rh = rh.filter(t => t.deg !== 1);
  if (rh.length > 4) rh = rh.filter(t => !(t.deg === 5 && t.semis === 7));
  const isExt = t => t.deg >= 9;
  let core = rh.filter(t => !isExt(t));
  let ext = rh.filter(isExt);
  if (core.length < 2) { core = rh.slice(); ext = []; }
  core.sort((a, b) => mod(a.semis) - mod(b.semis));
  ext.sort((a, b) => a.semis - b.semis);
  return { core, ext };
}

export function inversionCount(ch, lh) { return rhTones(ch, lh).core.length; }

export function inversionLabel(ch, lh, i) {
  const { core } = rhTones(ch, lh);
  const rootless = !core.some(t => t.deg === 1);
  const bottom = core[mod(i, core.length)];
  if (rootless) return { main: `${bottom.label} at the bottom`, sub: bottom.name };
  return { main: INV_NAMES[mod(i, core.length)], sub: bottom.name };
}

export function voice(ch, inv = 0, lh = 'auto') {
  const bassOn = usesBass(ch, lh);
  const { core, ext } = rhTones(ch, lh);
  const n = core.length;
  const i = mod(inv, n);
  const order = core.slice(i).concat(core.slice(0, i));
  const notes = [];
  let m = 53 + mod(order[0].pc - 5); // lowest RH note in F3..E4
  for (let k = 0; k < order.length; k++) {
    if (k > 0) { m = notes[k - 1].midi + 1; while (mod(m) !== order[k].pc) m++; }
    notes.push({ midi: m, name: order[k].name, label: order[k].label, hand: 'rh' });
  }
  const bottom = notes[0].midi;
  for (const t of ext) {
    let top = notes[notes.length - 1].midi + 1;
    while (mod(top) !== t.pc) top++;
    let x = top;
    if (top - bottom > 12) { x = bottom + 1; while (mod(x) !== t.pc) x++; }
    notes.push({ midi: x, name: t.name, label: t.label, hand: 'rh' });
  }
  notes.sort((a, b) => a.midi - b.midi);
  let bass = null;
  if (bassOn) {
    const b = ch.bass || ch.root;
    const t = ch.tones.find(x => x.pc === b.pc);
    bass = { midi: 40 + mod(b.pc - 4), name: b.name, label: ch.bass ? (t ? t.label : 'bass') : 'R', hand: 'lh' };
  }
  return { bass, rh: notes, inv: i, count: n, all: (bass ? [bass] : []).concat(notes) };
}

// Pick the inversion that moves the right hand least from `prev` (array of midi).
export function smoothInversion(ch, lh, prevMidis) {
  const n = inversionCount(ch, lh);
  if (!prevMidis || !prevMidis.length) return 0;
  const pc = prevMidis.reduce((a, b) => a + b, 0) / prevMidis.length;
  let best = 0, bestCost = Infinity;
  for (let i = 0; i < n; i++) {
    const v = voice(ch, i, lh).rh.map(x => x.midi);
    let cost = 0;
    for (const p of prevMidis) cost += Math.min(...v.map(x => Math.abs(x - p)));
    for (const x of v) cost += Math.min(...prevMidis.map(p => Math.abs(x - p)));
    const center = v.reduce((a, b) => a + b, 0) / v.length;
    cost += Math.abs(center - 64) * 0.3 + Math.abs(center - pc) * 0.2;
    if (cost < bestCost - 1e-9) { bestCost = cost; best = i; }
  }
  return best;
}

// ---------- Theory text ----------

export function buildDescription(ch) {
  const q = ch.q;
  const names = ch.tones.map(t => t.name);
  if (q.power) return `Just the root and the fifth (${names.join(' + ')}) — no third, so it is neither major nor minor.`;
  const tri = ch.tones.filter(t => [1, 3, 5, 2, 4].includes(t.deg));
  const triKind = q.sus ? (q.sus === 2 ? 'suspended (2nd instead of 3rd)' : 'suspended (4th instead of 3rd)')
    : q.third === 3 ? (q.fifth === 6 ? 'diminished' : 'minor') : q.fifth === 8 ? 'augmented' : 'major';
  let s = `A ${triKind} triad ${tri.map(t => t.name).join('–')}`;
  const more = ch.tones.filter(t => !tri.includes(t));
  if (more.length) {
    s += ', plus ' + more.map(t => {
      const what = t.deg === 7 ? (t.semis === 11 ? 'major 7th' : t.semis === 10 ? 'minor 7th' : 'diminished 7th')
        : t.deg === 6 ? '6th' : `${t.label.replace('R', '')}`;
      return `${t.name} (${what})`;
    }).join(', ');
  }
  s += '.';
  if (ch.bass) {
    const inChord = ch.tones.some(t => t.pc === ch.bass.pc);
    s += inChord
      ? ` The slash means: play ${ch.bass.name} as the lowest note — it is already in the chord, so this is an inversion.`
      : ` The slash means: play ${ch.bass.name} in the bass under it — a note from outside the chord, which changes its colour.`;
  }
  return s;
}

// ---------- Keys, transposition, roman numerals ----------

const KK_MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const KK_MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

export function estimateKey(chords) {
  const h = new Array(12).fill(0);
  chords.forEach((c, i) => {
    if (!c) return;
    for (const t of c.tones) h[t.pc] += 1;
    h[c.root.pc] += 1.5;
    if (i === 0 || i === chords.length - 1) h[c.root.pc] += 2;
  });
  let best = { tonic: 0, minor: false, score: -Infinity };
  for (let k = 0; k < 12; k++) {
    for (const minor of [false, true]) {
      const p = minor ? KK_MIN : KK_MAJ;
      let sc = 0;
      for (let i = 0; i < 12; i++) sc += h[mod(i + k)] * p[i];
      if (sc > best.score) best = { tonic: k, minor, score: sc };
    }
  }
  return best;
}

const FLAT_MAJ = new Set([5, 10, 3, 8, 1, 6]);
const FLAT_MIN = new Set([2, 7, 0, 5, 10, 3]);
export const keyUsesFlats = key => (key.minor ? FLAT_MIN : FLAT_MAJ).has(key.tonic);
export const keyName = key => pcName(key.tonic, keyUsesFlats(key)) + (key.minor ? ' minor' : ' major');

export function transposeSymbol(sym, n, flats) {
  if (!n) return sym;
  const s = sym.replace(/♯/g, '#').replace(/♭/g, 'b');
  const m = /^([A-G])(##|bb|#|b)?(.*)$/.exec(s);
  if (!m) return sym;
  let rest = m[3], bassPart = '';
  const sl = /^(.*?)\/([A-G])(##|bb|#|b)?$/.exec(rest);
  if (sl) {
    rest = sl[1];
    const bpc = mod(LETTER_PC[LETTERS.indexOf(sl[2])] + readAcc(sl[3]) + n);
    bassPart = '/' + pcName(bpc, flats);
  }
  const rpc = mod(LETTER_PC[LETTERS.indexOf(m[1])] + readAcc(m[2]) + n);
  return pcName(rpc, flats) + rest + bassPart;
}

const RN_MAJ = { 0: 'I', 1: '♭II', 2: 'II', 3: '♭III', 4: 'III', 5: 'IV', 6: '♯IV', 7: 'V', 8: '♭VI', 9: 'VI', 10: '♭VII', 11: 'VII' };
const RN_MIN = { 0: 'I', 1: '♭II', 2: 'II', 3: 'III', 4: '♯III', 5: 'IV', 6: '♯IV', 7: 'V', 8: 'VI', 9: '♯VI', 10: 'VII', 11: '♯VII' };

export function romanNumeral(ch, key) {
  const d = mod(ch.root.pc - key.tonic);
  let rn = (key.minor ? RN_MIN : RN_MAJ)[d];
  const q = ch.q;
  const lower = q.third === 3;
  if (lower) rn = rn.replace(/[IV]+/, x => x.toLowerCase());
  let sfx = '';
  if (q.power) sfx = '5';
  else if (q.third === 3 && q.fifth === 6) sfx = q.seventh === 10 ? 'ø7' : q.seventh === 9 ? '°7' : '°';
  else if (q.fifth === 8 && q.seventh === null) sfx = '+';
  else if (q.seventh === 11) sfx = 'maj7';
  else if (q.seventh !== null) sfx = q.ext > 7 ? String(q.ext) : '7';
  if (q.sus) sfx += 'sus' + q.sus;
  return rn + sfx;
}
