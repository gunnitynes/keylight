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
  { title: 'Silent Night', artist: 'Franz Gruber', text: `[Verse 1]
[C]Silent night, holy night
[G7]All is calm, [C]all is bright
[F]Round yon virgin [C]mother and child
[F]Holy infant so [C]tender and mild
[G7]Sleep in heavenly [C]peace
[C]Sleep in [G7]heavenly [C]peace` },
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

  for (const raw of String(text).split(/\r?\n/)) {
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
