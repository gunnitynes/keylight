import { parseSheet, LIBRARY } from '../js/songs.js';
import { parseChord } from '../js/chords.js';
const ug = `[Intro]
Am   F   C   G

[Verse 1]
Am                F
  I walked along a river
C                  G
  And A man said hello (x2)
I am here, I am there

[Chorus]
F    G    Am  x2
| C / / / | G/B / / / |`;
console.log(parseSheet(ug).map(x => (x.section ? '[' + x.section + '] ' : '') + x.sym).join('  '));
console.log(parseSheet('[Am]Hello [F]darkness my [C]old friend').map(x=>x.sym).join(' '));
console.log(parseSheet('[ch]Em[/ch]  [ch]C[/ch]\nToday is gonna be').map(x=>x.sym).join(' '));
let bad = 0;
for (const s of LIBRARY) for (const c of parseSheet(s.text)) if (!parseChord(c.sym)) { bad++; console.log('BAD', s.title, c.sym); }
console.log('library songs', LIBRARY.length, 'bad chords', bad, 'empty', LIBRARY.filter(s=>!parseSheet(s.text).length).map(s=>s.title));
