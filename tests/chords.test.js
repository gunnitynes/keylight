import { parseChord, alsoKnownAs, voice, inversionLabel, buildDescription, estimateKey, romanNumeral, keyName, transposeSymbol } from '../js/chords.js';
const cases = ['C','Am','Am7/F','Fmaj9','Cmaj7','C7','Cm7b5','Bø7','Cdim7','Cdim','C+','Caug7','Csus4','Csus2','C7sus4','Cadd9','C6','Cm6','C6/9','C9','Cm9','C11','Cm11','C13','Cmaj13','C7b9','C7#9','C7(b9,#11)','C7alt','CmMaj7','Cm(maj7)','C5','F#m7','Bbmaj7','Ebm7b5','C/E','C/G','G/B','D/F#','Gm7/C','A7b13','Dm9','CΔ','C-7','Cmaj','Hello','Am7/X','Ab','Cb','E#'];
for (const c of cases) {
  const ch = parseChord(c);
  if (!ch) { console.log(c.padEnd(12), 'INVALID'); continue; }
  const v = voice(ch, 0, 'auto');
  console.log(c.padEnd(12), ch.symbol.padEnd(12), ch.tones.map(t=>t.name+'('+t.label+')').join(' ').padEnd(44), '|', ch.longName, '| aka', alsoKnownAs(ch).join(', '), '| v', v.all.map(n=>n.midi).join(','));
}
const ch = parseChord('Am7/F'); console.log(buildDescription(ch)); for (let i=0;i<4;i++) console.log(inversionLabel(ch,'auto',i), voice(ch,i).all.map(n=>n.name+n.midi).join(' '));
const prog = ['Am','F','C','G'].map(parseChord); const k=estimateKey(prog); console.log(keyName(k), prog.map(c=>romanNumeral(c,k)).join(' '));
const p2 = ['C','G','Am','F','Dm7','G7','Bbmaj7'].map(parseChord); const k2=estimateKey(p2); console.log(keyName(k2), p2.map(c=>romanNumeral(c,k2)).join(' '));
console.log(transposeSymbol('Am7/F', 3, true), transposeSymbol('F#m7b5', -1, true));
