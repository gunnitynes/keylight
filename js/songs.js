// Song library (public-domain / traditional songs and common progressions)
// and the chord-sheet parser that accepts text pasted from any chord site.
import { parseChord } from './chords.js';

export const LIBRARY = [
  { title: 'Amazing Grace', artist: 'Traditional', text: `[Verse]
G G7 C G
G Em D D7
G G7 C G
Em D G` },
  { title: 'House of the Rising Sun', artist: 'Traditional', text: `[Verse]
Am C D F
Am C E E
Am C D F
Am E Am E` },
  { title: 'Greensleeves', artist: 'Traditional', text: `[Verse]
Am C G Em
Am F E E
Am C G Em
Am E Am Am
[Chorus]
C G Em Am
F E E
C G Em Am
E Am Am` },
  { title: 'Scarborough Fair', artist: 'Traditional', text: `Am G Am Am
C Am D Am
Am C G
Am G Am` },
  { title: 'Auld Lang Syne', artist: 'Traditional', text: `[Verse]
F C7 F Bb
F C7 Dm Bb C7
F C7 F Bb
F C7 F` },
  { title: 'When the Saints Go Marching In', artist: 'Traditional', text: `C C C G7
C C7 F Fm
C G7 C` },
  { title: 'Silent Night', artist: 'Franz Gruber', text: `C C G7 C
F C F C
G7 C C7
F C G7 C` },
  { title: 'Happy Birthday', artist: 'Traditional', text: `C G7
G7 C
C7 F
C G7 C` },
  { title: 'Ode to Joy', artist: 'Beethoven', text: `C G C G
C G C G7 C
G C G C
F C G7 C` },
  { title: 'Canon in D', artist: 'Pachelbel', text: `D A Bm F#m
G D G A` },
  { title: 'Will the Circle Be Unbroken', artist: 'Traditional', text: `G G7 C G
G Em D
G G7 C G
G D G` },
  { title: 'Swing Low, Sweet Chariot', artist: 'Traditional', text: `C F C
C Am D7 G7
C F C
C G7 C` },
  { title: 'Danny Boy (Londonderry Air)', artist: 'Traditional', text: `C C7 F Fm
C Am D7 G7
C C7 F Fm
C G7 C` },
  { title: 'Shenandoah', artist: 'Traditional', text: `C F C
Am F C
Am Em F C
G7 C` },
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

// Returns [{ sym, section }]
export function parseSheet(text) {
  const out = [];
  let section = null;
  const push = (sym, n = 1) => {
    for (let k = 0; k < n; k++) out.push({ sym, section: k === 0 ? section : null });
    section = null;
  };
  for (let raw of String(text).split(/\r?\n/)) {
    let line = raw.replace(/\[\/?tab\]/gi, '').replace(/\t/g, '    ');
    if (!line.trim()) continue;

    // Ultimate-Guitar raw markup: [ch]Am[/ch]
    if (/\[ch\]/i.test(line)) {
      for (const m of line.matchAll(/\[ch\](.*?)\[\/ch\]/gi)) if (parseChord(m[1].trim())) push(m[1].trim());
      continue;
    }
    // Section headings: [Verse 1], Chorus:, etc.
    const br = /^\s*\[([^\]]+)\]\s*$/.exec(line);
    if (br && !parseChord(br[1].trim())) { section = br[1].trim(); continue; }
    const plain = line.trim().replace(/:$/, '');
    if (SECTION_WORDS.test(plain) && plain.split(/\s+/).length <= 3 && !parseChord(plain.split(/\s+/)[0])) {
      section = plain; continue;
    }
    // ChordPro inline: [Am]Lyrics [F]more
    if (/\[[A-G][^\]]*\]/.test(line)) {
      for (const m of line.matchAll(/\[([A-G][^\]]*)\]/g)) if (parseChord(m[1].trim())) push(m[1].trim());
      continue;
    }
    // A plain line: chords if most of its words are chords
    const rawTokens = line.replace(/[|‖]/g, ' ').split(/\s+/).filter(Boolean);
    let repeat = 1;
    const tokens = [];
    for (const t of rawTokens) {
      const r = REPEAT.exec(t);
      if (r) { repeat = +(r[1] || r[2]); continue; }
      if (/^[-–—/%.:]+$/.test(t)) continue;
      if (/^N\.?C\.?$/i.test(t)) continue;
      tokens.push(t);
    }
    if (!tokens.length) continue;
    const chords = tokens.map(cleanToken).filter(t => parseChord(t));
    if (chords.length && chords.length >= Math.ceil(tokens.length * 0.75)) {
      for (let k = 0; k < repeat; k++) for (let i = 0; i < chords.length; i++) out.push({ sym: chords[i], section: k === 0 && i === 0 ? section : null });
      section = null;
    }
  }
  return out;
}
