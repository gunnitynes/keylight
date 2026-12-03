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
import { parseSong } from '../js/songs.js';
const show = t => { const { items, lines } = parseSong(t); for (const l of lines) console.log((l.section ? '[' + l.section + '] ' : '') + l.segs.map(g => (g.ci !== null ? '<' + items[g.ci].sym + '>' : '') + g.text).join('|')); };
console.log('---');
show(`Capo 2
[Verse 1]
Am                F
  I walked along a river
C                  G
  And A man said hello
I am here, I am there

[Chorus]
F    G    Am  x2
Tabbed by someone`);
show('A-[G]mazing [G7]grace, how [C]sweet the [G]sound');
show('[ch]Em[/ch]          [ch]C[/ch]\nToday is gonna be the day');
