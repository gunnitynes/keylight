# Keylight — piano chords

A phone-first web app for pianists: type any chord and see it on a keyboard, with its inversions and the theory behind it, or load a song and let the app listen and show the next chord.

**Open it:** https://gunnitynes.github.io/keylight/ (turn the phone sideways for the big keyboard)

- **Chord**: `Am7/F`, `Cmaj9`, `G/B`, `F#m7b5`, `C7(b9,#11)`, `Bbsus4`… with correct spelling, other names (Am7/F = Fmaj9), inversions, and a left-hand bass note.
- **Follow along**: the song shows as a lead sheet — chords over the lyrics, current chord lit, next chord outlined, the next lines already visible and scrolling up as you play. Chord-only songs show as bars. Tap any chord to jump there.
- **Song**: pick a built-in song or progression, or paste chords copied from any chord site (lyrics and section names are ignored). Transpose, smooth voice-leading, Roman numerals.
- **Songbook**: tap ☆ to keep any song (pasted songs are kept automatically); each song remembers its key. Edit ✎, remove ✕, and Back up / Restore the songbook as a file.
- **Listen**: the microphone (or a USB/Bluetooth MIDI keyboard) checks that you played the chord shown and moves on. Page-turner pedals (arrow / page keys) also work.

Plain HTML/JS, no build step. Tests: `node tests/chords.test.js`, `node tests/sheet.test.js`, `node tests/listen.test.js`.
