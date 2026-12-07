// Song library (public-domain / traditional songs and common progressions)
// and the chord-sheet parser that accepts text pasted from any chord site.
import { parseChord } from './chords.js';

export const LIBRARY = [
  { title: 'Amazing Grace', artist: 'John Newton', text: `[Verse 1]
A[G]mazing [G7]grace, how [C]sweet the [G]sound
That [G]saved a [Em]wretch like [D]me[D7]
I [G]once was [G7]lost, but [C]now am [G]found
Was [Em]blind, but [D]now I [G]see

[Verse 2]
'Twas [G]grace that [G7]taught my [C]heart to [G]fear
And [G]grace my [Em]fears re[D]lieved[D7]
How [G]precious [G7]did that [C]grace ap[G]pear
The [Em]hour I [D]first be[G]lieved` },
  { title: 'House of the Rising Sun', artist: 'Traditional', text: `[Verse]
There [Am]is a [C]house in [D]New Or[F]leans
They [Am]call the [C]Rising [E]Sun[E]
And it's [Am]been the [C]ruin of [D]many a poor [F]boy
And [Am]God, I [E]know I'm [Am]one[E]` },
  { title: 'Greensleeves', artist: 'Traditional', text: `[Verse]
A[Am]las, my [C]love, you [G]do me [Em]wrong
To [Am]cast me [F]off dis[E]courteous[E]ly
For [Am]I have [C]loved you [G]well and [Em]long
De[Am]lighting [E]in your [Am]compa[Am]ny

[Chorus]
[C]Greensleeves was [G]all my [Em]joy
And [Am]Greensleeves was [F]my de[E]light
[C]Greensleeves was my [G]heart of [Em]gold
And [Am]who but my [E]lady [Am]Greensleeves` },
  { title: 'Scarborough Fair', artist: 'Traditional', text: `[Verse]
[Am]Are you going to [G]Scarborough [Am]Fair?
[C]Parsley, [Am]sage, rose[D]mary and [Am]thyme
Re[Am]member [C]me to one who lives [G]there
[Am]She once was a [G]true love of [Am]mine` },
  { title: 'Auld Lang Syne', artist: 'Robert Burns', text: `[Verse]
Should [F]auld ac[C7]quaintance [F]be for[F7]got
And [Bb]never [F]brought to [Dm]mind? [C7]
Should [F]auld ac[C7]quaintance [F]be for[F7]got
And [Bb]days of [F]auld [C7]lang [F]syne

[Chorus]
For [F]auld [C7]lang [F]syne, my [F7]dear
For [Bb]auld [F]lang [Dm]syne [C7]
We'll [F]take a [C7]cup o' [F]kindness [F7]yet
For [Bb]auld [F]lang [C7]syne [F]` },
  { title: 'When the Saints Go Marching In', artist: 'Traditional', text: `[Verse]
Oh when the [C]saints go marching in
Oh when the saints go marching [G7]in
Oh [C]Lord, I [C7]want to [F]be in that [Fm]number
When the [C]saints go [G7]marching [C]in` },
  { title: 'Jingle Bells', artist: 'James Lord Pierpont', cat: 'Christmas', text: `[Verse]
[G]Dashing through the snow, in a [C]one-horse open sleigh
O'er the [D7]fields we go, laughing [G]all the way
Bells on bobtail [G7]ring, making [C]spirits bright
What [G]fun it [E7]is to [Am]laugh and sing a [D7]sleighing song to[G]night!

[Chorus]
Jingle [G]bells, jingle bells, jingle [G7]all the way
Oh what [C]fun it [G]is to ride in a [A7]one-horse open [D7]sleigh, hey!
Jingle [G]bells, jingle bells, jingle [G7]all the way
Oh what [C]fun it [G]is to ride in a [D7]one-horse open [G]sleigh!` },
  { title: 'Silent Night', artist: 'Franz Gruber', cat: 'Christmas', text: `[Verse 1]
[C]Silent night, holy night
[G7]All is calm, [C]all is [C7]bright
[F]Round yon virgin [C]mother and child
[F]Holy infant so [C]tender and mild
[G7]Sleep in heavenly [C]peace
[C]Sleep in [G7]heavenly [C]peace

[Verse 2]
[C]Silent night, holy night
[G7]Shepherds quake [C]at the [C7]sight
[F]Glories stream from [C]heaven afar
[F]Heavenly hosts sing [C]Alleluia
[G7]Christ the Saviour is [C]born
[C]Christ the [G7]Saviour is [C]born

[Verse 3]
[C]Silent night, holy night
[G7]Son of God, [C]love's pure [C7]light
[F]Radiant beams from [C]Thy holy face
[F]With the dawn of re[C]deeming grace
[G7]Jesus, Lord, at Thy [C]birth
[C]Jesus, [G7]Lord, at Thy [C]birth` },
  { title: 'We Wish You a Merry Christmas', artist: 'Traditional', cat: 'Christmas', text: `[Verse]
We [F]wish you a merry [Bb]Christmas, we [G7]wish you a merry [C7]Christmas
We [A7]wish you a merry [Dm]Christmas and a [Bb]happy [C7]New [F]Year

[Chorus]
[F]Good tidings we [C]bring to [G7]you and your [C]kin
[F]Good tidings for [Dm]Christmas and a [Bb]happy [C7]New [F]Year

[Verse 2]
Oh, [F]bring us some figgy [Bb]pudding, oh, [G7]bring us some figgy [C7]pudding
Oh, [A7]bring us some figgy [Dm]pudding, and [Bb]bring it [C7]right [F]here

[Verse 3]
We [F]won't go until we [Bb]get some, we [G7]won't go until we [C7]get some
We [A7]won't go until we [Dm]get some, so [Bb]bring it [C7]right [F]here` },
  { title: 'Toyland', artist: 'Victor Herbert (1903)', cat: 'Christmas', text: `[Verse]
[F]Toyland, [Am]Toyland
[Gm]Little girl and [C7]boy[Fdim]land[F]
[Bb]While you dwell [Bbm]within [F]it
[G7]You are ever happy [C7]then
[F]Childhood's [Am]joyland
[Gm]Mystic, merry [C7]Toy[Fdim]land[F]
[Bb]Once you pass its [Bbm]bor[F]ders[D7]
[Gm]You can ne'er re[C7]turn a[F]gain` },
  { title: 'Happy Birthday', artist: 'Traditional', text: `Happy [C]birthday to [G7]you
Happy birthday to [C]you
Happy birthday, dear [C7]some[F]one
Happy [C]birthday [G7]to [C]you` },
  { title: 'Ode to Joy', artist: 'Beethoven', text: `C G C G
C G C G7 C
G C G C
F C G7 C` },
  { title: 'Canon in D', artist: 'Pachelbel', text: `D A Bm F#m
G D G A` },
  { title: 'Will the Circle Be Unbroken', artist: 'Ada Habershon (1907)', text: `[Chorus]
Will the [G]circle be un[G7]broken
[C]By and by, by and [G]by?
Is a [G]better home a[Em]waiting
In the [G]sky, in the [D]sky? [G]` },
  { title: 'Swing Low, Sweet Chariot', artist: 'Traditional', text: `[Chorus]
[C]Swing low, sweet [F]chari[C]ot
Comin' for to carry me [G7]home
[C]Swing low, sweet [F]chari[C]ot
Comin' for to [G7]carry me [C]home` },
  { title: 'Danny Boy (Londonderry Air)', artist: 'Fred Weatherly (1913)', text: `[Verse]
Oh [C]Danny boy, the [C7]pipes, the pipes are [F]calling
From glen to [Fm]glen, and down the [C]mountain [Am]side
The [D7]summer's gone, and all the roses [G7]falling
'Tis [C]you, 'tis [C7]you must go and [F]I must [Fm]bide
But come ye [C]back when summer's [Am]in the meadow
Or when the [D7]valley's hushed and [G7]white with snow
'Tis [C]I'll be [C7]here in [F]sunshine or in [Fm]shadow
Oh Danny [C]boy, oh Danny [G7]boy, I love you [C]so` },
  { title: 'Shenandoah', artist: 'Traditional', text: `[Verse]
Oh [C]Shenandoah, I [F]long to [C]see you
A[Am]way, you [F]rolling [C]river
Oh [Am]Shenan[Em]doah, I [F]long to [C]see you
A[G7]way, I'm bound a[C]way
'Cross the wide Mis[F]sou[C]ri` },
  { title: 'Gymnopédie No. 1 (opening)', artist: 'Erik Satie', text: `Gmaj7 Dmaj7 Gmaj7 Dmaj7
Gmaj7 Dmaj7 Gmaj7 Dmaj7` },
  { title: 'Prelude in C (opening)', artist: 'J. S. Bach', text: `C Dm7/C G7/B C
Am/C D7/C G/B Cmaj7/B
Am7 D7 G Gdim7` },

  // Progressions (play these in any key with Transpose)
  { title: 'Pop progression  I–V–vi–IV', artist: 'Progression', text: 'C G Am F' },
  { title: '50s progression  I–vi–IV–V', artist: 'Progression', text: 'C Am F G' },
  { title: 'Sad pop  vi–IV–I–V', artist: 'Progression', text: 'Am F C G' },
  { title: 'Andalusian cadence', artist: 'Progression', text: 'Am G F E' },
  { title: 'Jazz ii–V–I (major)', artist: 'Progression', text: 'Dm7 G7 Cmaj7 Cmaj7' },
  { title: 'Jazz ii–V–i (minor)', artist: 'Progression', text: 'Dm7b5 G7b9 Cm7 Cm7' },
  { title: 'Circle of fifths', artist: 'Progression', text: 'Am7 Dm7 G7 Cmaj7 Fmaj7 Bm7b5 E7 Am7' },
  { title: '12-bar blues', artist: 'Progression', text: `C7 C7 C7 C7
F7 F7 C7 C7
G7 F7 C7 G7` },
  { title: 'Royal road  IV–V–iii–vi', artist: 'Progression', text: 'Fmaj7 G7 Em7 Am7' },
  { title: 'Gospel walk-up', artist: 'Progression', text: 'C C/E F F#dim7 C/G Am7 Dm7 G7' },
  { title: 'Neo-soul ninths', artist: 'Progression', text: 'Fmaj9 Em7 Dm9 Cmaj9' },
  { title: 'Rhythm changes (A section)', artist: 'Progression', text: 'Bb G7 Cm7 F7 Dm7 G7 Cm7 F7' },
  { title: 'Slash-chord bass line', artist: 'Progression', text: 'C G/B Am7 Am7/G Fmaj7 C/E Dm7 G7' },
];

/*
  A paste can hold many songs, each under a banner:
    =====
    Song title
    =====
  Returns [{ title, text }]; one entry with title null when there are no banners.
*/
export function splitSongs(text) {
  const L = String(text).split(/\r?\n/);
  const rule = l => /^\s*[=\-_*#~]{5,}\s*$/.test(l);
  const out = [];
  let cur = null;
  for (let i = 0; i < L.length; i++) {
    if (rule(L[i]) && i + 2 < L.length && L[i + 1].trim() && !rule(L[i + 1]) && rule(L[i + 2])) {
      cur = { title: L[i + 1].trim(), lines: [] };
      out.push(cur);
      i += 2;
      continue;
    }
    if (!cur) { cur = { title: null, lines: [] }; out.push(cur); }
    cur.lines.push(L[i]);
  }
  return out
    .map(o => ({ title: o.title, text: o.lines.join('\n').replace(/^\s*\n|\s+$/g, '') }))
    .filter(o => parseSong(o.text).items.length);
}

/*
  Many chord sites lose the flat sign when text is copied: Bb shows as "B", Eb as "E".
  If a sheet has no accidentals at all, try reading it under 0–6 flats in key-signature
  order (B E A D G C F) and keep the reading whose chords sit best in one major key.
  Returns { text, flats }.
*/
const FLAT_ORDER = 'BEADGCF';
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
function sheetChords(text) {
  const out = [];
  String(text).split(/\r?\n/).forEach((line, li) => {
    if (/\[[A-G][^\]]*\]/.test(line)) {
      for (const m of line.matchAll(/\[([^\]]*)\]/g)) if (parseChord(m[1].trim())) out.push({ li, col: m.index + 1, sym: m[1].trim() });
    } else {
      const cl = chordLine(line);
      if (cl) for (const c of cl.chords) out.push({ li, col: c.col, sym: c.sym });
    }
  });
  return out;
}
const flatten = (sym, set) => sym.replace(/^([A-G])(?![#b♭♯])/, (m, l) => set.includes(l) ? l + 'b' : l)
  .replace(/\/([A-G])(?![#b♭♯])/, (m, l) => '/' + (set.includes(l) ? l + 'b' : l));
function keyFit(syms, withKey = false) {
  const pcs = [];
  for (const s of syms) { const c = parseChord(s); if (c) for (const t of c.tones) pcs.push(t.pc); }
  if (!pcs.length) return withKey ? { fit: 0, key: 0 } : 0;
  let best = 0, key = 0;
  for (let k = 0; k < 12; k++) {
    const sc = new Set(MAJOR.map(x => (x + k) % 12));
    const f = pcs.filter(p => sc.has(p)).length / pcs.length;
    if (f > best) { best = f; key = k; }
  }
  return withKey ? { fit: best, key } : best;
}
const SHARP_KEYS = new Set([9, 4, 11, 6, 1]); // A E B F# C#
export function repairFlats(text) {
  const cs = sheetChords(text);
  if (!cs.length || cs.some(c => /^[A-G][#b♭♯]|\/[A-G][#b♭♯]/.test(c.sym))) return { text, flats: 0 };
  const syms = cs.map(c => c.sym);
  const lit = keyFit(syms, true);
  const base = lit.fit;
  // a chart that reads as E, A or B major without a single sharp chord (no C#m, F#m…)
  // has very likely lost its flats, so a smaller gain is enough there
  const need = SHARP_KEYS.has(lit.key) ? 0.05 : 0.08;
  let bestK = 0, bestFit = base;
  for (let k = 1; k <= 6; k++) {
    const set = FLAT_ORDER.slice(0, k);
    const f = keyFit(syms.map(x => flatten(x, set)));
    if (f > bestFit + 0.001) { bestK = k; bestFit = f; }
  }
  if (!bestK || bestFit - base < need) return { text, flats: 0 };
  const set = FLAT_ORDER.slice(0, bestK);
  const L = String(text).split(/\r?\n/);
  // rewrite right to left so earlier columns stay valid; eat a following space to keep lyrics aligned
  for (const c of cs.slice().reverse()) {
    const nu = flatten(c.sym, set);
    if (nu === c.sym) continue;
    let line = L[c.li];
    const end = c.col + c.sym.length;
    const grow = nu.length - c.sym.length;
    let tail = line.slice(end);
    const spaces = /^ +/.exec(tail);
    if (spaces && spaces[0].length > grow && !line.includes('[')) tail = tail.slice(grow);
    L[c.li] = line.slice(0, c.col) + nu + tail;
  }
  return { text: L.join('\n'), flats: bestK };
}

/* "(Chorus)" on its own, with nothing under it, means: play the chorus again. */
function expandRepeats(text) {
  const L = String(text).split(/\r?\n/);
  const name = l => { const m = /^\s*[\[(]?\s*((?:chorus|refrain|verse|bridge|pre-?chorus)(?:\s*\d+)?)\s*[\])]?\s*:?\s*(?:x\s*\d+)?\s*$/i.exec(l); return m ? m[1].toLowerCase().replace(/\s+/g, ' ') : null; };
  const blocks = {};
  const out = [];
  for (let i = 0; i < L.length; i++) {
    const n = name(L[i]);
    if (n) {
      let j = i + 1;
      const body = [];
      while (j < L.length && L[j].trim() && !name(L[j])) body.push(L[j++]);
      if (body.length) { blocks[n] = body; out.push('[' + L[i].trim().replace(/^[\[(]|[\])]:?$|:$/g, '').trim() + ']'); continue; }
      if (blocks[n]) { out.push('[' + n.replace(/^./, c => c.toUpperCase()) + ']', ...blocks[n]); continue; }
    }
    out.push(L[i]);
  }
  return out.join('\n');
}

const SECTION_WORDS = /^(intro|verse|pre-?chorus|chorus|bridge|outro|solo|interlude|instrumental|coda|refrain|hook|ending|break|tag)\b/i;
const REPEAT = /^[(\[]?\s*(?:x|×)\s*(\d+)\s*[)\]]?$|^[(\[]?\s*(\d+)\s*(?:x|×)\s*[)\]]?$/i;

function cleanToken(t) {
  return t.replace(/^[(\[{]+|[)\]},.;:!]+$/g, '').replace(/\*+$/, '');
}

// If `line` is a line of chords, return [{sym, col}] and a repeat count; else null.
function chordLine(line) {
  const toks = [];
  let repeat = 1;
  for (const m of line.replace(/[|‖]/g, ' ').matchAll(/\S+/g)) {
    const t = m[0];
    const r = REPEAT.exec(t);
    if (r) { repeat = +(r[1] || r[2]); continue; }
    if (/^[-–—/%.:]+$/.test(t) || /^N\.?C\.?$/i.test(t)) continue;
    toks.push({ t, col: m.index });
  }
  if (!toks.length) return null;
  const chords = [];
  for (const k of toks) {
    const c = cleanToken(k.t);
    if (parseChord(c)) chords.push({ sym: c, col: k.col + k.t.indexOf(c) });
  }
  if (chords.length && chords.length >= Math.ceil(toks.length * 0.75)) return { chords, repeat };
  return null;
}

/*
  Parses a chord sheet (chords over lyrics, ChordPro [Am]inline, Ultimate-Guitar
  [ch] markup, or bare chord lines) into:
    items: [{ sym, section }]              every chord, in playing order
    lines: [{ section, segs: [{ ci, text }] }]   ci = index into items (or null)
*/
export function parseSong(text) {
  const items = [];
  const lines = [];
  let section = null;
  let pending = null; // a chord line waiting for the lyric line under it
  const addLine = segs => {
    const ln = { section, segs };
    if (section) section = null;
    lines.push(ln);
    return ln;
  };
  const chordSeg = (sym, text) => {
    items.push({ sym, section: null });
    return { ci: items.length - 1, text };
  };
  const flush = () => {
    if (!pending) return;
    for (let k = 0; k < pending.repeat; k++) addLine(pending.chords.map(c => chordSeg(c.sym, '')));
    pending = null;
  };

  for (const raw of expandRepeats(text).split(/\r?\n/)) {
    let line = raw.replace(/\[\/?tab\]/gi, '').replace(/\t/g, '    ').replace(/\s+$/, '');
    line = line.replace(/\[ch\](.*?)\[\/ch\]/gi, '$1'); // Ultimate Guitar markup
    if (!line.trim()) { flush(); continue; }

    // Section headings: [Verse 1], Chorus:, etc.
    const br = /^\s*\[([^\]]+)\]\s*$/.exec(line);
    const plain = line.trim().replace(/:$/, '');
    if ((br && !parseChord(br[1].trim())) ||
      (SECTION_WORDS.test(plain) && plain.split(/\s+/).length <= 3 && !parseChord(plain.split(/\s+/)[0]))) {
      flush();
      section = br ? br[1].trim() : plain;
      continue;
    }

    // ChordPro inline: [Am]Lyrics [F]more
    if (/\[[A-G][^\]]*\]/.test(line)) {
      flush();
      const parts = line.split(/\[([^\]]*)\]/);
      const segs = [];
      if (parts[0].trim()) segs.push({ ci: null, text: parts[0].replace(/^\s+/, '') });
      for (let i = 1; i < parts.length; i += 2) {
        const sym = parts[i].trim();
        const txt = parts[i + 1] || '';
        if (parseChord(sym)) segs.push(chordSeg(sym, txt));
        else if (segs.length) segs[segs.length - 1].text += txt;
        else segs.push({ ci: null, text: txt });
      }
      if (segs.length) addLine(segs);
      continue;
    }

    const cl = chordLine(line);
    if (cl) { flush(); pending = cl; continue; }

    // A lyric line
    if (pending && pending.repeat > 1) flush(); // "x2" lines are bars, not lyrics
    if (pending) {
      const cs = pending.chords;
      const segs = [];
      if (cs[0].col > 0 && line.slice(0, cs[0].col).trim()) segs.push({ ci: null, text: line.slice(0, cs[0].col).replace(/^\s+/, '') });
      cs.forEach((c, i) => {
        const end = i + 1 < cs.length ? cs[i + 1].col : undefined;
        let txt = line.slice(c.col, end);
        if (i === 0 && !segs.length) txt = txt.replace(/^\s+/, '');
        segs.push(chordSeg(c.sym, txt));
      });
      pending = null;
      addLine(segs);
    } else {
      addLine([{ ci: null, text: line.trim() }]);
    }
  }
  flush();

  // drop text before the first chord and after the last (titles, credits, capo notes…)
  const has = l => l.segs.some(g => g.ci !== null);
  const first = lines.findIndex(has);
  let last = -1;
  lines.forEach((l, i) => { if (has(l)) last = i; });
  const kept = first < 0 ? [] : lines.slice(first, last + 1);
  for (const l of kept) {
    const g = l.segs.find(x => x.ci !== null);
    if (l.section && g) items[g.ci].section = l.section;
  }
  return { items, lines: kept };
}

// Returns [{ sym, section }]
export function parseSheet(text) {
  return parseSong(text).items;
}
