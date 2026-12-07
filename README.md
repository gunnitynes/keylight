# Keylight — piano chords

A phone-first web app for pianists: type any chord and see it on a keyboard, with its inversions and the theory behind it, or load a song and let the app listen and show the next chord.

**Open it:** https://gunnitynes.github.io/keylight/ (turn the phone sideways for the big keyboard)

- **Chord**: `Am7/F`, `Cmaj9`, `G/B`, `F#m7b5`, `C7(b9,#11)`, `Bbsus4`… with correct spelling, other names (Am7/F = Fmaj9), inversions, and a left-hand bass note.
- **Follow along**: the song shows as a lead sheet — chords over the lyrics, current chord lit, next chord outlined, the next lines already visible and scrolling up as you play. Chord-only songs show as bars. Tap any chord to jump there.
- **Two screens**: *Songs* is where you pick, search, paste or resume a song; *Play* is the music stand — NOW / NEXT / THEN, a section map, the lead sheet and the keyboard. ⤢ Perform mode hides every control (tap ⋯ to bring them back); ⋯ sets keyboard size (hidden → large), text size, and sharps and flats (Normal — as the key spells it, Always ♯, Always ♭). The screen stays awake while you play.
- **Your songbook lives in this browser**: songs you paste or star are saved on this device only (copyrighted lyrics never go to a server). To get them onto your phone, tap **Send to phone** above the Songbook and open the link there — the whole songbook rides inside the link's `#` part, which browsers never send to any server. Songs you already have with the same title are updated to the sent version. *Back up* / *Restore* do the same with a file.
- **Sync between your own devices** (⟳ Sync above the Songbook): the songbook is kept in a private GitHub repository (`gunnitynes/keylight-songbook`) that only its owner can see. Each device connects once with a fine-grained GitHub key limited to that one repository (Contents: read and write); after that songs added, edited or removed on one device appear on the others when Keylight is opened or brought back to the front. A three-way merge (`js/sync.js`) keeps edits and deletions from both sides. The public site never holds these songs.
- **Always fresh**: the service worker fetches every file from the network first, skipping the browser's HTTP cache, so new built-in songs and updates show up on the next load (the cache is only used offline).
- **Go over the chords first**: before a song, Keylight can walk you through every chord the song uses, one at a time, in order of first appearance — the symbol, its full name, how often it comes and where, ▶ Hear, and the keyboard. With 🎤 or MIDI on, each chord ticks off when you play it. ⋯ → *Before each song* chooses: offer it (a button on the first chord), always do it, or start right away; ⋯ → *Go over the chords* opens it any time.
- **Song**: pick a built-in song or progression, or paste chords copied from any chord site (lyrics and section names are kept and lined up). Transpose, smooth voice-leading, Roman numerals.
- **Full screen on a phone**: add it to the home screen (iPhone: Share → Add to Home Screen; Android: ⋮ → Install app / Add to Home screen) and it opens with no browser bars.
- **Many songs at once**: paste a whole collection where each song starts with its title between two `=====` lines, give it a category (e.g. CHRISTMAS) and every song is saved into that group. Chord sheets that lost their flat signs when copied (B for B♭) are repaired, and a lone “(Chorus)” repeats the chorus.
- **Songbook**: tap ☆ to keep any song (pasted songs are kept automatically); each song remembers its key. Edit ✎, remove ✕, and Back up / Restore the songbook as a file.
- **Listen**: the microphone (or a USB/Bluetooth MIDI keyboard) checks that you played the chord shown and moves on. It listens for the piano, not the room: a piano string holds one pitch on the piano's tuning, while a speaking voice glides, so voices nearby neither fake a chord nor hide one. Page-turner pedals (arrow / page keys) also work.

Plain HTML/JS, no build step. Tests: `node tests/chords.test.js`, `node tests/sheet.test.js`, `node tests/christmas.test.js`, `node tests/spelling.test.js`, `node tests/listen.test.js`, `node tests/voice.test.js` (synthetic piano with a synthetic talking voice; ~1 min).

Share preview: `og.png` (1200×630) is rendered from `tools/og.html` with headless Chrome:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --force-device-scale-factor=1 --virtual-time-budget=4000 --window-size=1200,630 --screenshot=og.png tools/og.html
```
