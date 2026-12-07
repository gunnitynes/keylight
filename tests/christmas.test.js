// Multi-song paste, flat repair and chorus repeats (placeholder lyrics only)
import { splitSongs, repairFlats, parseSong } from '../js/songs.js';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const bar = '='.repeat(40);
const paste = `${bar}
Song One
${bar}
F                 C7
la la la la la la la la
F7                     B                   Bm
la la la la la la la la la la la la
C7                           F
la la la la



${bar}
Song Two
${bar}
G          C   D7           G
la la la la, la la la la

${bar}
Song Three
${bar}
B         E        F7        B
la la la, la la la, la la la
Chorus
B         E        F7        B
ring ring ring, ring ring
F7                 B
more more more

(Chorus)
`;
const songs = splitSongs(paste);
ok(songs.length === 3, 'three songs: ' + songs.length);
ok(songs.map(s => s.title).join('|') === 'Song One|Song Two|Song Three', 'titles');
const r1 = repairFlats(songs[0].text);
ok(r1.flats >= 1 && /Bb /.test(r1.text) && /Bbm/.test(r1.text), 'song one gets Bb: ' + r1.flats);
const items1 = parseSong(r1.text).items.map(i => i.sym).join(' ');
ok(items1 === 'F C7 F7 Bb Bbm C7 F', 'song one chords: ' + items1);
// alignment: each chord stays over the same lyric word
const segs = t => parseSong(t).lines[1].segs.map(g => g.text);
ok(JSON.stringify(segs(r1.text)) === JSON.stringify(segs(songs[0].text)), 'lyrics split the same: ' + JSON.stringify(segs(r1.text)));
const r2 = repairFlats(songs[1].text);
ok(r2.flats === 0 && r2.text === songs[1].text, 'G song untouched');
const r3 = repairFlats(songs[2].text);
ok(r3.flats === 2, 'song three in Bb: ' + r3.flats);
const p3 = parseSong(r3.text);
const s3 = p3.items.map(i => i.sym).join(' ');
ok(s3 === 'Bb Eb F7 Bb Bb Eb F7 Bb F7 Bb Bb Eb F7 Bb F7 Bb', 'chorus repeated: ' + s3);
ok(p3.items.filter(i => /chorus/i.test(i.section || '')).length === 2, 'two chorus sections');
ok(repairFlats('Bb F7 Eb').flats === 0, 'sheets with flats left alone');
ok(repairFlats('C F G7 Dm A7 Em D7 Cdim').flats === 0, 'C song untouched');
ok(repairFlats('A A7 D F7 B7 Bm7 E7 A C7 F7 Am7 B7 E7 Bm7 A F7 E7').flats > 0, 'Ab song gets flats');
ok(repairFlats('E Cdim B7 E B7 E E Cdim B7 E B7 E D7 G C G C G B E B F7 B7 E Cdim B7 E B7 E').flats > 0, 'E chart with a bridge in G and no sharp chords gets flats');
for (const t of ['E A B7 E A B7 E', 'A D E7 A D E7 A', 'E G A E G A E', 'E A B7 E C#m F#m B7 E', 'A E F#m D A E D A']) ok(repairFlats(t).flats === 0, 'real sharp-key song left alone: ' + t);
ok(splitSongs('C G Am F').length === 1 && splitSongs('C G Am F')[0].title === null, 'plain paste is one song');
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
