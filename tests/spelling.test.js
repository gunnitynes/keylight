// "Sharps and flats" song setting: chord roots/basses respelled, extensions untouched.
import { respellSymbol, parseChord } from '../js/chords.js';
let pass = 0, fail = 0;
const eq = (a, b, m) => { if (a === b) pass++; else { fail++; console.log('FAIL', m, a, '!==', b); } };
const sym = (x, mode) => parseChord(respellSymbol(x, mode)).symbol;
for (const [x, sh, fl] of [
  ['Ab', 'G♯', 'A♭'], ['Bbm7', 'A♯m7', 'B♭m7'], ['Eb/G', 'D♯/G', 'E♭/G'], ['G#', 'G♯', 'A♭'],
  ['C#m7b5/G#', 'C♯m7♭5/G♯', 'D♭m7♭5/A♭'], ['F', 'F', 'F'], ['Cb', 'B', 'B'], ['E#', 'F', 'F'],
  ['A7#9', 'A7♯9', 'A7♯9'], ['Bb7(b9,#11)', 'A♯7(♭9,♯11)', 'B♭7(♭9,♯11)'], ['Bbsus4', 'A♯sus4', 'B♭sus4'],
]) { eq(sym(x, 'sharp'), sh, x + ' sharp'); eq(sym(x, 'flat'), fl, x + ' flat'); }
eq(respellSymbol('Ab', 'auto'), 'Ab', 'auto leaves it');
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
