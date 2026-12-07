import {
  parseChord, voice, inversionCount, inversionLabel, alsoKnownAs, buildDescription, usesBass,
  smoothInversion, estimateKey, keyName, keyUsesFlats, transposeSymbol, romanNumeral, mod, respellSymbol, pcName,
} from './chords.js';
import { LIBRARY, parseSheet, parseSong, splitSongs, repairFlats } from './songs.js';
import { SYNC_STORE, DEFAULT_REPO, syncOnce, pick, SyncError } from './sync.js';
import { ChordMatcher, MicListener, MidiListener } from './listen.js';

const $ = id => document.getElementById(id);
const STORE = 'keylight.v1';

// ---------------- state ----------------
const S = Object.assign({
  mode: 'chord',
  chordText: 'Am7/F',
  inv: 0,
  lh: 'auto',
  recent: ['C', 'Am', 'F', 'G', 'Dm7', 'G7', 'Cmaj7', 'Am7/F'],
  mySongs: [],
  songRef: null,      // {lib: index} or {mine: id}
  transpose: 0,
  smooth: true,
  acc: 'auto',
  prepMode: 'ask', // before a song: 'ask' (offer) | 'always' | 'off'     // chord spelling: 'auto' (as the key spells it) | 'sharp' | 'flat'
  sens: 0.5,
  rotateDismissed: false,
  kbSize: 'm',
  txt: 'm',
  perform: false,
  installDismissed: false,
}, load());
if (S.mode === 'song') S.mode = 'songs';
const R = {               // runtime (not saved)
  chord: null,
  song: null,             // { title, artist, items:[{sym, section}], chords:[parsed], voicings, key, range }
  idx: 0,
  listening: false,
  listener: null,
  midi: null,
  matcher: new ChordMatcher(),
  heard: new Set(),
  held: new Set(),
  midiArmed: false,
  prep: null,             // { list:[{sym, idx, count, section, done}], i } while going over the chords
  prepPending: false,     // a song was just opened (may start with the chords)
  leftStart: false,       // the player has moved past the first chord
};

function load() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } }
function save() {
  const { mode, chordText, inv, lh, recent, mySongs, songRef, transpose, smooth, acc, prepMode, sens, rotateDismissed, kbSize, txt, perform, installDismissed } = S;
  try { localStorage.setItem(STORE, JSON.stringify({ mode, chordText, inv, lh, recent, mySongs, songRef, transpose, smooth, acc, prepMode, sens, rotateDismissed, kbSize, txt, perform, installDismissed })); } catch {}
  scheduleSync();
}

// ---------------- sync between my own devices (private GitHub repo) ----------------
const SY = { cfg: loadSync(), busy: false, again: false, timer: 0, status: '', cls: '' };
function loadSync() { try { return JSON.parse(localStorage.getItem(SYNC_STORE)) || {}; } catch { return {}; } }
function saveSync() { try { localStorage.setItem(SYNC_STORE, JSON.stringify(SY.cfg)); } catch {} }
const bookSig = () => JSON.stringify(S.mySongs.map(pick));
const syncOn = () => !!SY.cfg.token;
function scheduleSync(delay = 1500) {
  if (!syncOn() || bookSig() === SY.cfg.sig) return;
  clearTimeout(SY.timer);
  SY.timer = setTimeout(() => doSync(), delay);
}
function syncStatus(text, cls = '') {
  SY.status = text; SY.cls = cls;
  const el = $('syncStatus');
  if (el) { el.textContent = text; el.className = 'syncstatus ' + cls; }
}
async function doSync({ quiet = true } = {}) {
  if (!syncOn()) return;
  if (SY.busy) { SY.again = true; return; }
  SY.busy = true;
  syncStatus('Syncing…');
  const device = /iPhone|iPad|Android/i.test(navigator.userAgent) ? 'phone' : 'computer';
  try {
    const before = bookSig();
    const r = await syncOnce(SY.cfg, S.mySongs, device);
    // songs edited here while we were talking to GitHub win: sync again right after
    if (bookSig() !== before) SY.again = true;
    else {
      const opened = new Map(S.mySongs.map(x => [x.id, x.opened]));
      S.mySongs = r.songs.map(x => ({ ...x, opened: opened.get(x.id) ?? x.opened }));
    }
    Object.assign(SY.cfg, { base: r.base, sha: r.sha, last: Date.now(), sig: bookSig() });
    delete SY.cfg.pending;
    saveSync();
    try { localStorage.setItem(STORE, JSON.stringify({ ...load(), mySongs: S.mySongs })); } catch {}
    const changed = before !== bookSig();
    syncStatus(`✓ Synced ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · ${S.mySongs.length} song${S.mySongs.length === 1 ? '' : 's'}`, 'ok');
    if (changed) { if (S.mode === 'songs') renderSongList(); if (!quiet) toast('Songbook updated from your other device'); }
    else if (!quiet) toast('Songbook is up to date');
  } catch (e) {
    syncStatus(e instanceof SyncError ? e.message : 'Sync failed: ' + (e && e.message), e && e.kind === 'offline' ? '' : 'err');
    // a key that never worked is not kept: show the form again
    if (SY.cfg.pending && e && (e.kind === 'key' || e.kind === 'repo')) { const st = SY.status; SY.cfg = { repo: SY.cfg.repo }; saveSync(); SY.status = st; }
    if (!quiet || (e && e.kind !== 'offline')) toast(e.message || 'Sync failed');
  } finally {
    SY.busy = false;
    updateSyncSheet();
    if (S.mode === 'songs') renderSongList();
    if (SY.again) { SY.again = false; setTimeout(() => doSync(), 300); }
  }
}
function keyLink(repo) {
  const q = new URLSearchParams({ name: 'Keylight songbook', description: `Keylight: sync the songbook in ${repo}`, contents: 'write' });
  return 'https://github.com/settings/personal-access-tokens/new?' + q;
}
function updateSyncSheet() {
  const on = syncOn();
  $('syncOff').hidden = on;
  $('syncOn').hidden = !on;
  const repo = SY.cfg.repo || DEFAULT_REPO;
  $('syncRepo').value = repo;
  $('syncRepoName').textContent = repo.split('/').pop();
  $('syncKeyLink').href = keyLink(repo);
  if (!on && !(SY.cls === 'err' && SY.status)) syncStatus('Not connected on this device.');
  else if (SY.status) syncStatus(SY.status, SY.cls);
}
function openSync() { updateSyncSheet(); $('syncSheet').hidden = false; }

// ---------------- audio ----------------
let actx = null;
function audio() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state !== 'running') actx.resume();
  return actx;
}
function playMidis(midis, strum = 0.03) {
  const c = audio();
  const t0 = c.currentTime + 0.03;
  const master = c.createGain();
  master.gain.value = 0.42 / Math.sqrt(Math.max(1, midis.length));
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3800;
  master.connect(lp).connect(c.destination);
  midis.slice().sort((a, b) => a - b).forEach((m, i) => {
    const f = 440 * 2 ** ((m - 69) / 12);
    const t = t0 + i * strum;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 2.8);
    g.connect(master);
    for (const [h, a] of [[1, 1], [2, 0.4], [3, 0.14], [4, 0.07], [5, 0.03]]) {
      const o = c.createOscillator();
      o.frequency.value = f * h * (1 + 0.0003 * h * h);
      const og = c.createGain();
      og.gain.value = a * (m < 50 ? 1.2 : 1);
      o.connect(og).connect(g);
      o.start(t);
      o.stop(t + 2.9);
    }
  });
}

// ---------------- keyboard ----------------
const WHITE_PCS = [0, 2, 4, 5, 7, 9, 11];
const isWhite = m => WHITE_PCS.includes(mod(m));
const KW = 24, KH = 100, BW = 14.5, BH = 62;
const NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

// notes: [{midi, hand, name, label}], ghost: [midi], heard: Set(pc), held: Set(midi)
// span: [lowest, highest] midi that must stay visible (whole song in song mode)
const lastKb = {};
function drawKeyboard(opts) {
  const id = opts.svg || 'kb';
  lastKb[id] = opts;
  let { lo, hi, notes = [], ghost = [], heard = new Set(), held = new Set(), span } = opts;
  const svg = $(id);
  const box = svg.getBoundingClientRect();
  const bw = box.width || 800, bh = box.height || 160;
  // On narrow screens show only the keys that matter
  if (bw < 620) {
    const ms = span || notes.map(n => n.midi).concat(ghost);
    if (ms.length) {
      let a = Math.min(...ms) - 1, z = Math.max(...ms) + 1;
      while (!isWhite(a)) a--;
      while (!isWhite(z)) z++;
      const whitesIn = () => { let c = 0; for (let m = a; m <= z; m++) if (isWhite(m)) c++; return c; };
      while (whitesIn() < 10) { z++; while (!isWhite(z)) z++; if (whitesIn() < 10) { a--; while (!isWhite(a)) a--; } }
      lo = Math.max(lo - 12, a); hi = Math.min(hi + 12, z);
    }
  }
  // A wide, short strip: add keys either side so it fills the width instead of floating in the middle
  {
    const countW = () => { let c = 0; for (let m = lo; m <= hi; m++) if (isWhite(m)) c++; return c; };
    const want = Math.min(36, Math.floor((bw / bh) * 80 / KW));
    let side = 0;
    while (countW() < want && (lo > 21 || hi < 108)) {
      if (side++ % 2 && lo > 21) { lo--; while (!isWhite(lo)) lo--; }
      else if (hi < 108) { hi++; while (!isWhite(hi)) hi++; }
      else { lo--; while (!isWhite(lo)) lo--; }
    }
  }
  svg.textContent = '';
  const whites = [];
  for (let m = lo; m <= hi; m++) if (isWhite(m)) whites.push(m);
  const W = whites.length * KW;
  // key length follows the space available, from stubby to real-piano proportions
  const KHd = Math.max(80, Math.min(KW * 6.2, W * (bh / bw)));
  const BHd = KHd * 0.62;
  const upp = Math.max(W / bw, KHd / bh); // svg units per css pixel
  const fsW = Math.min(KW * 0.44, 12.5 * upp), fsB = Math.min(BW * 0.5, 10.5 * upp);
  svg.setAttribute('viewBox', `0 0 ${W} ${KHd}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMax meet');
  const xOf = new Map();
  whites.forEach((m, i) => xOf.set(m, i * KW));
  const byMidi = new Map(notes.map(n => [n.midi, n]));
  const ghostSet = new Set(ghost);

  const gW = el('g', {}, svg), gB = el('g', {}, svg);
  for (let m = lo; m <= hi; m++) {
    const white = isWhite(m);
    let x, w, h;
    if (white) { x = xOf.get(m); w = KW; h = KHd; }
    else {
      const left = xOf.get(m - 1);
      if (left === undefined || m + 1 > hi) continue;
      const nudge = { 1: -1.6, 3: 1.6, 6: -2, 8: 0, 10: 2 }[mod(m)];
      x = left + KW - BW / 2 + nudge; w = BW; h = BHd;
    }
    const g = white ? gW : gB;
    const n = byMidi.get(m);
    el('rect', { x, y: -4, width: w, height: h + 4, rx: white ? 2.5 : 2, class: (white ? 'w' : 'b') + (n ? ' ' + n.hand : ''), 'data-m': m }, g);
    const cx = x + w / 2;
    const fs = white ? fsW : fsB;
    const ny = h - fs * 0.75;
    if (n) {
      el('text', { x: cx, y: ny, class: 'nm' + (white ? '' : ' onb'), 'font-size': fs }, g).textContent = n.name;
      el('text', { x: cx, y: ny - fs * 1.15, class: 'dg', 'font-size': fs * 0.7 }, g).textContent = n.label;
      if (heard.has(mod(m))) el('circle', { cx, cy: fs * 1.1, r: fs * 0.42, class: 'heard' }, g);
    } else if (mod(m) === 0 && white) {
      el('text', { x: cx, y: h - fs * 0.6, class: 'cmark', 'font-size': fs * 0.62 }, g).textContent = 'C' + (Math.floor(m / 12) - 1);
    }
    if (ghostSet.has(m)) el('circle', { cx, cy: ny - fs * 2.7, r: fs * 0.48, class: 'ghost', 'stroke-width': fs * 0.17 }, g);
    if (held.has(m)) el('rect', { x: x + 1.5, y: 1, width: w - 3, height: h - 2.5, rx: 2, class: 'held' }, g);
  }
}
function redrawKeyboards() { for (const k in lastKb) drawKeyboard(lastKb[k]); }
window.addEventListener('resize', () => requestAnimationFrame(() => { redrawKeyboards(); if (S.mode === 'play') updateLane(); }));

function rangeFor(withBass) { return withBass ? [40, 76] : [52, 76]; }

// ---------------- chord view ----------------
function setChord(text, { keepInv = false, addRecent = false } = {}) {
  const raw = text.trim();
  const fixed = raw ? raw[0].toUpperCase() + raw.slice(1) : '';
  const ch = parseChord(fixed);
  $('chordInput').classList.toggle('bad', !!raw && !ch);
  if (!ch) return false;
  ch.input = ch.symbol.replace(/♭/g, 'b').replace(/♯/g, '#'); // tidy: "dm7b5/ab" -> "Dm7b5/Ab"
  R.chord = ch;
  S.chordText = ch.input;
  if (!keepInv) S.inv = 0;
  if (addRecent) {
    S.recent = [ch.input].concat(S.recent.filter(r => r !== ch.input)).slice(0, 14);
  }
  save();
  renderChord();
  return true;
}

function renderChord() {
  const ch = R.chord;
  if (!ch) return;
  const n = inversionCount(ch, S.lh);
  S.inv = mod(S.inv, n);
  const v = voice(ch, S.inv, S.lh);
  $('cSym').textContent = ch.symbol;
  $('cLong').textContent = ch.longName;
  const aka = alsoKnownAs(ch);
  $('cAka').innerHTML = aka.length ? 'Also called ' + aka.map(a => `<b data-aka="${a}">${a}</b>`).join(' · ') : '';
  const inv = $('invs');
  inv.textContent = '';
  for (let i = 0; i < n; i++) {
    const lab = inversionLabel(ch, S.lh, i);
    const b = document.createElement('button');
    b.className = i === S.inv ? 'on' : '';
    b.innerHTML = `<span>${shortInv(lab.main)}</span><b>${lab.sub}</b>`;
    b.title = lab.main + ' — ' + lab.sub + ' at the bottom';
    b.onclick = () => { S.inv = i; save(); renderChord(); playMidis(voice(ch, i, S.lh).all.map(x => x.midi)); };
    inv.appendChild(b);
  }
  $('lhBtn').textContent = 'LH bass: ' + (ch.bass ? 'On' : { auto: 'Auto', on: 'On', off: 'Off' }[S.lh]);
  $('lhBtn').disabled = !!ch.bass;
  const recent = $('recent');
  recent.textContent = '';
  for (const r of S.recent) {
    const b = document.createElement('button');
    b.className = 'chip' + (r === ch.input ? ' on' : '');
    b.textContent = r.replace(/b(?=\d)/g, '♭').replace(/#/g, '♯');
    b.onclick = () => { $('chordInput').value = r; setChord(r, { addRecent: false }); };
    recent.appendChild(b);
  }
  const [lo, hi] = rangeFor(!!v.bass);
  drawKeyboard({ svg: 'kb', lo, hi, notes: v.all });
  if (!$('theorySheet').hidden) renderTheory();
  history.replaceState(null, '', '#' + encodeURIComponent(ch.input));
}

function shortInv(main) {
  return main.replace('Root position', 'Root').replace(' inversion', ' inv').replace(' at the bottom', ' low');
}

// ---------------- theory ----------------
function currentForTheory() {
  if (S.mode === 'play' && R.song && R.song.chords.length) {
    const i = R.idx;
    return { ch: R.song.chords[i], v: R.song.voicings[i], key: R.song.key };
  }
  if (!R.chord) return null;
  return { ch: R.chord, v: voice(R.chord, S.inv, S.lh), key: null };
}

function renderTheory() {
  const cur = currentForTheory();
  const body = $('theoryBody');
  if (!cur) { body.innerHTML = '<p class="th-p">Pick a chord first.</p>'; return; }
  const { ch, v, key } = cur;
  const notes = ch.tones.map(t => `<div class="th-note"><b>${t.name}</b><span>${t.label}</span></div>`).join('');
  const bassNote = ch.bass && !ch.tones.some(t => t.pc === ch.bass.pc)
    ? `<div class="th-note bass"><b>${ch.bass.name}</b><span>bass</span></div>` : '';
  const formula = ch.tones.map(t => t.label === 'R' ? '1' : t.label).join(' – ');
  const semis = ch.tones.map(t => mod(t.semis) + (t.semis >= 12 ? 12 : 0)).join(', ');
  const aka = alsoKnownAs(ch);
  const omitted = ch.tones.filter(t => !v.all.some(n => mod(n.midi) === t.pc));
  const lab = inversionLabel(ch, S.mode === 'play' ? 'auto' : S.lh, v.inv);
  let html = `<div class="th-sym">${ch.symbol}</div><div class="th-long">${ch.longName}</div>`;
  html += `<div class="th-sec"><h4>Notes</h4><div class="th-notes">${bassNote}${notes}</div></div>`;
  html += `<div class="th-sec"><h4>How it is built</h4><p class="th-p">${buildDescription(ch)}</p>
    <p class="th-p">Formula <span class="m">${formula}</span> · semitones above the root <span class="m">${semis}</span></p></div>`;
  if (aka.length) {
    html += `<div class="th-sec th-alias"><h4>Other names</h4><p class="th-p">The same notes can also be written ${aka.map(a => `<b>${a}</b>`).join(' or ')}. `
      + (ch.bass ? `Reading the whole stack from the bass note up gives a single chord name instead of a slash chord.` : `Which name a song uses depends on which note is in the bass and on the harmony around it.`) + `</p></div>`;
  }
  html += `<div class="th-sec"><h4>On the keyboard</h4><p class="th-p">`;
  html += v.bass ? `Left hand plays <b>${v.bass.name}</b> as the bass. ` : '';
  html += `Right hand: <span class="m">${v.rh.map(n => n.name).join(' ')}</span> (${lab.main.toLowerCase()}). `;
  html += `An inversion just changes which chord note is at the bottom of your hand — the chord keeps its name, but the sound gets a different weight and the hand moves less between chords.`;
  if (omitted.length) html += ` To keep it playable with one hand, ${omitted.map(t => t.name + ' (' + (t.label === 'R' ? 'root' : t.label) + ')').join(' and ')} ${omitted.length > 1 ? 'are' : 'is'} left out of the right hand${omitted.some(t => t.label === 'R') ? ' — the left hand already plays the root' : ''}.`;
  html += `</p></div>`;
  if (key) {
    html += `<div class="th-sec"><h4>In this song</h4><p class="th-p">The song is in <b>${keyName(key)}</b>. Here this chord works as <span class="m">${romanNumeral(ch, key)}</span> — the Roman numeral counts up the scale from the key note, so the same pattern can be played in any key.</p></div>`;
  }
  body.innerHTML = html;
}

// ---------------- song ----------------
function songSource(ref) {
  if (!ref) return null;
  if (ref.lib != null) return LIBRARY[ref.lib] || null;
  if (ref.mine != null) return S.mySongs.find(s => s.id === ref.mine) || null;
  return null;
}

function loadSong(ref, { resetTranspose = true } = {}) {
  const src = songSource(ref);
  if (!src) return false;
  S.songRef = ref;
  if (resetTranspose) S.transpose = ref.mine != null ? (src.transpose || 0) : 0;
  if (ref.mine != null) { src.transpose = S.transpose; src.opened = Date.now(); }
  const parsed = parseSong(src.text);
  const items0 = parsed.items;
  if (!items0.length) return false;
  const orig = items0.map(it => parseChord(it.sym)).filter(Boolean);
  const k0 = estimateKey(orig);
  const k1 = { tonic: mod(k0.tonic + S.transpose), minor: k0.minor };
  const flats = S.acc === 'sharp' ? false : S.acc === 'flat' ? true : keyUsesFlats(k1);
  const items = items0.map(it => ({ ...it, sym: respellSymbol(transposeSymbol(it.sym, S.transpose, flats), S.acc) }));
  const chords = items.map(it => parseChord(it.sym));
  const voicings = [];
  let prev = null;
  for (const ch of chords) {
    const inv = S.smooth ? smoothInversion(ch, 'auto', prev) : 0;
    const v = voice(ch, inv, 'auto');
    // always-sharp / always-flat: the keys are named the plain way too (G♯ chord: G♯ C D♯, not B♯)
    if (S.acc === 'sharp' || S.acc === 'flat') for (const n of [...v.all, ...v.rh, ...(v.bass ? [v.bass] : [])]) n.name = pcName(n.midi, S.acc === 'flat');
    voicings.push(v);
    prev = v.rh.map(n => n.midi);
  }
  const withBass = voicings.some(v => v.bass);
  const allM = voicings.flatMap(v => v.all.map(n => n.midi));
  const keyLabel = S.acc === 'sharp' || S.acc === 'flat' ? pcName(k1.tonic, S.acc === 'flat') + (k1.minor ? ' minor' : ' major') : keyName(k1);
  R.song = { title: src.title, artist: src.artist, items, lines: parsed.lines, chords, voicings, key: k1, keyLabel, range: rangeFor(withBass), span: [Math.min(...allM), Math.max(...allM)] };
  R.idx = 0;
  if (resetTranspose) { R.prep = null; document.body.classList.remove('prepping'); R.prepPending = true; R.leftStart = false; }
  else if (R.prep) { const keep = R.prep.i; R.prep.list = prepList(R.song); R.prep.i = Math.min(keep, R.prep.list.length - 1); }
  save();
  R.laneScrolled = false;
  buildLane();
  renderSong();
  return true;
}

function targetFor(i) {
  const v = R.song.voicings[i], ch = R.song.chords[i];
  const pcs = [...new Set(v.all.map(n => mod(n.midi)))];
  const fifth = ch.tones.find(t => t.deg === 5 && t.semis === 7);
  const bassPc = v.bass ? mod(v.bass.midi) : null;
  const required = pcs.filter(pc => !(fifth && pc === fifth.pc && pc !== bassPc));
  return { pcs, required };
}

// the song position being practised: the chord on screen, or the prep chord
function curIdx() { return R.prep ? R.prep.list[R.prep.i].idx : R.idx; }
function armTarget() {
  if (!R.song) return;
  const t = targetFor(curIdx());
  const prev = R.prep ? (R.prep.i > 0 ? targetFor(R.prep.list[R.prep.i - 1].idx).pcs : null)
    : R.idx > 0 ? targetFor(R.idx - 1).pcs : null;
  R.matcher.setTarget(t, prev);
  R.midiArmed = false;
  R.heard = new Set();
}

function goTo(i, { fromListen = false } = {}) {
  if (!R.song) return;
  const n = R.song.chords.length;
  if (i >= n) { i = 0; flashState('Song finished — back to the top', 'ok'); }
  R.idx = mod(i, n);
  if (R.idx > 0) R.leftStart = true;
  armTarget();
  renderSong();
  if (fromListen && navigator.vibrate) navigator.vibrate(12);
}

function renderSong() {
  const song = R.song;
  if (!song) {
    $('songTitle').textContent = 'Choose a song';
    $('keyName').textContent = '—';
    $('tAmt').textContent = '';
    $('sSym').textContent = '—';
    $('sRoman').textContent = '';
    $('sSub').textContent = 'Pick a song or progression, or paste chords from anywhere.';
    $('sNext').textContent = '—';
    $('lane').innerHTML = '<div class="empty">No song loaded — tap the song name to choose one.</div>';
    drawKeyboard({ svg: 'pkb', lo: 52, hi: 76 });
    return;
  }
  $('songTitle').textContent = song.title;
  updateMenu();
  $('keyName').textContent = song.keyLabel || keyName(song.key);
  $('tAmt').textContent = S.transpose ? (S.transpose > 0 ? '+' : '') + S.transpose + ' st' : 'original';
  const n = song.chords.length;
  updateLane();

  const ch = song.chords[R.idx];
  const v = song.voicings[R.idx];
  const nx = song.chords[(R.idx + 1) % n];
  const nv = song.voicings[(R.idx + 1) % n];
  $('sSym').textContent = ch.symbol;
  $('sRoman').textContent = romanNumeral(ch, song.key);
  const lab = inversionLabel(ch, 'auto', v.inv);
  $('sSub').textContent = `${ch.longName} · ${lab.main.toLowerCase()} · ${R.idx + 1}/${n}`;
  $('sNext').textContent = n > 1 ? nx.symbol : '—';
  $('sThen').textContent = n > 2 ? song.chords[(R.idx + 2) % n].symbol : '';
  const ghost = n > 1 ? nv.all.map(x => x.midi) : [];
  drawKeyboard({ svg: 'pkb', lo: song.range[0], hi: song.range[1], span: song.span, notes: v.all, ghost, heard: R.heard, held: R.held });
  const uniq = new Set(song.chords.map(c => c.symbol)).size;
  $('prepOffer').hidden = !!R.prep || R.leftStart || S.prepMode !== 'ask' || uniq < 2;
  $('prepOffer').textContent = `Go over the ${uniq} chords first ›`;
  if (R.prep) renderPrep();
  if (!$('theorySheet').hidden) renderTheory();
}

// ---------------- prepare: every chord of the song, one at a time ----------------
function prepList(song) {
  const by = new Map();
  let section = '';
  song.items.forEach((it, i) => {
    if (it.section) section = it.section;
    const sym = song.chords[i].symbol;
    if (!by.has(sym)) by.set(sym, { sym, idx: i, count: 0, section, done: false });
    by.get(sym).count++;
  });
  return [...by.values()];
}
function startPrep(i = 0) {
  if (!R.song) return;
  R.prep = { list: prepList(R.song), i };
  document.body.classList.add('prepping');
  $('prepView').hidden = false;
  armTarget();
  renderSong();
}
function endPrep() {
  R.prep = null;
  R.leftStart = true;
  document.body.classList.remove('prepping');
  $('prepView').hidden = true;
  R.laneScrolled = false;
  goTo(0);
  requestAnimationFrame(() => { R.laneScrolled = false; renderSong(); });
  flashState('Here we go — ' + R.song.chords[0].symbol + ' first', 'ok');
}
function prepGo(i) {
  if (!R.prep) return;
  R.prep.i = mod(i, R.prep.list.length);
  armTarget();
  renderSong();
}
function prepMatched() {
  const P = R.prep;
  P.list[P.i].done = true;
  if (navigator.vibrate) navigator.vibrate(12);
  const left = P.list.findIndex((c, k) => !c.done && k > P.i);
  const any = left >= 0 ? left : P.list.findIndex(c => !c.done);
  if (any >= 0) setTimeout(() => R.prep === P && prepGo(any), 350);
  else { armTarget(); renderSong(); }
}
function renderPrep() {
  const P = R.prep, song = R.song;
  const c = P.list[P.i], ch = song.chords[c.idx], v = song.voicings[c.idx];
  const n = P.list.length, done = P.list.filter(x => x.done).length;
  $('prepCount').textContent = `${n} chords${done ? ` · ${done} played` : ''}`;
  const box = $('prepChips');
  if (box.childElementCount !== n || box.dataset.song !== song.title + song.key.tonic) {
    box.textContent = '';
    box.dataset.song = song.title + song.key.tonic;
    P.list.forEach((x, k) => { const b = document.createElement('button'); b.textContent = x.sym; b.onclick = () => prepGo(k); box.appendChild(b); });
  }
  [...box.children].forEach((b, k) => {
    b.textContent = P.list[k].sym;
    b.classList.toggle('cur', k === P.i);
    b.classList.toggle('done', P.list[k].done && k !== P.i);
    b.classList.toggle('nx', n > 1 && k === (P.i + 1) % n && k !== P.i);
  });
  const cur = box.children[P.i];
  if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  $('prepSym').textContent = ch.symbol;
  const lab = inversionLabel(ch, 'auto', v.inv);
  $('prepLong').textContent = `${ch.longName} · ${lab.main.toLowerCase()}`;
  const where = c.section ? ` · first in ${c.section}` : '';
  $('prepMeta').textContent = `${romanNumeral(ch, song.key)} · played ${c.count}× in the song${where}`;
  const h = $('prepHint');
  if (done === n) { h.className = 'prephint ok'; h.textContent = `All ${n} chords played ✓ — you're ready. Start the song when you like.`; }
  else {
    h.className = 'prephint';
    h.textContent = R.listening
      ? 'Play each chord — it ticks off when it is heard. Tap a chord to practise it again.'
      : 'Look at each chord and try it out. Tap ▶ Hear to hear it, 🎤 to have it checked, or › for the next one.';
  }
  const nextI = n > 1 ? P.list[(P.i + 1) % n].idx : null;
  drawKeyboard({ svg: 'pkb', lo: song.range[0], hi: song.range[1], span: song.span, notes: v.all,
    ghost: nextI == null ? [] : song.voicings[nextI].all.map(x => x.midi), heard: R.heard, held: R.held });
}
function step(d) {
  if (!R.song) return;
  if (R.prep) prepGo(R.prep.i + d); else goTo(R.idx + d);
}

// ---------- lead sheet lane: the song as chords over lyrics ----------
function buildLane() {
  const lane = $('lane');
  lane.textContent = '';
  const song = R.song;
  song.lineOf = [];
  song.segEls = [];
  song.lineEls = song.lines.map((ln, li) => {
    const d = document.createElement('div');
    const chordsOnly = ln.segs.every(g => g.ci !== null && !g.text.trim());
    const lyricOnly = ln.segs.every(g => g.ci === null);
    d.className = 'ln' + (chordsOnly ? ' bars' : '') + (lyricOnly ? ' lyric' : '');
    if (ln.section) {
      const s = document.createElement('div');
      s.className = 'lsec';
      s.textContent = ln.section;
      d.appendChild(s);
    }
    const row = document.createElement('div');
    row.className = 'lrow';
    for (const g of ln.segs) {
      const sg = document.createElement('span');
      sg.className = 'sg';
      const c = document.createElement('span');
      c.className = 'c';
      const l = document.createElement('span');
      l.className = 'l';
      l.textContent = g.text;
      if (g.ci !== null) {
        c.textContent = song.chords[g.ci].symbol;
        c.onclick = e => { e.stopPropagation(); goTo(g.ci); };
        song.lineOf[g.ci] = li;
        song.segEls[g.ci] = sg;
      } else { c.innerHTML = '&nbsp;'; c.classList.add('none'); }
      sg.append(c, l);
      row.appendChild(sg);
    }
    d.appendChild(row);
    lane.appendChild(d);
    return d;
  });
  buildMap();
}

// Overview of the whole song: one block per section (or per line when there are none)
function buildMap() {
  const song = R.song, map = $('pmap');
  map.textContent = '';
  const blocks = [];
  const useSections = song.lines.filter(l => l.section).length >= 2;
  song.lines.forEach(ln => {
    const cis = ln.segs.filter(g => g.ci !== null).map(g => g.ci);
    if (!cis.length) return;
    const start = !blocks.length || (useSections ? !!ln.section : true);
    if (start) blocks.push({ name: useSections ? (ln.section || '') : '', from: cis[0], to: cis[cis.length - 1] });
    else blocks[blocks.length - 1].to = cis[cis.length - 1];
  });
  // too many little lines: merge neighbours so the bar stays readable
  while (blocks.length > 14) {
    for (let i = 0; i < blocks.length - 1; i++) { blocks[i].to = blocks[i + 1].to; blocks.splice(i + 1, 1); }
  }
  song.blocks = blocks;
  song.blockEls = blocks.map(b => {
    const el = document.createElement('button');
    el.className = 'blk';
    el.style.flexGrow = b.to - b.from + 1;
    el.innerHTML = '<i></i><span></span>';
    el.querySelector('span').textContent = b.name || song.chords[b.from].symbol;
    el.title = (b.name ? b.name + ' — ' : '') + 'jump here';
    el.onclick = () => goTo(b.from);
    map.appendChild(el);
    return el;
  });
  map.hidden = blocks.length < 2;
}

function updateMap() {
  const song = R.song;
  if (!song || !song.blockEls) return;
  song.blocks.forEach((b, i) => {
    const el = song.blockEls[i];
    const cur = R.idx >= b.from && R.idx <= b.to;
    el.classList.toggle('cur', cur);
    el.classList.toggle('done', R.idx > b.to);
    el.querySelector('i').style.width = cur ? ((R.idx - b.from + 1) / (b.to - b.from + 1) * 100) + '%' : '';
  });
}

function updateLane() {
  const song = R.song;
  if (!song || !song.segEls) return;
  const n = song.chords.length;
  song.segEls.forEach((el, i) => {
    if (!el) return;
    el.classList.toggle('past', i < R.idx);
    el.classList.toggle('now', i === R.idx);
    el.classList.toggle('nx', n > 1 && i === (R.idx + 1) % n && i !== R.idx);
  });
  updateMap();
  const cl = song.lineOf[R.idx];
  song.lineEls.forEach((el, li) => {
    el.classList.toggle('cur', li === cl);
    el.classList.toggle('ahead1', li === cl + 1);
    el.classList.toggle('ahead2', li === cl + 2);
  });
  const lane = $('lane');
  const curEl = song.lineEls[cl];
  if (curEl) {
    // keep the line before visible as a thin peek, current line near the top
    const top = Math.max(0, curEl.offsetTop - lane.clientHeight * 0.12);
    if (Math.abs(lane.scrollTop - top) > 2) lane.scrollTo({ top, behavior: R.laneScrolled ? 'smooth' : 'auto' });
    R.laneScrolled = true;
  }
}

function redrawSongKeys() {
  if (S.mode !== 'play' || !R.song) return;
  const song = R.song, n = song.chords.length;
  const v = song.voicings[curIdx()];
  const nextI = R.prep ? (R.prep.list.length > 1 ? R.prep.list[(R.prep.i + 1) % R.prep.list.length].idx : null) : (n > 1 ? (R.idx + 1) % n : null);
  const ghost = nextI == null ? [] : song.voicings[nextI].all.map(x => x.midi);
  drawKeyboard({ svg: 'pkb', lo: song.range[0], hi: song.range[1], span: song.span, notes: v.all, ghost, heard: R.heard, held: R.held });
}

// ---------------- listening ----------------
let stateTimer = null;
function flashState(text, cls = '') {
  const e = $('listenState');
  e.textContent = text;
  e.className = cls;
  clearTimeout(stateTimer);
  if (R.listening) stateTimer = setTimeout(() => { if (R.listening) idleState(); }, 1800);
}
function idleState() {
  const e = $('listenState');
  e.className = '';
  e.textContent = R.midi ? '🎹 MIDI keyboard — play the chord' : 'Listening — play the chord';
}

async function startListening() {
  if (!R.song) { setMode('songs'); return; }
  R.listening = true;
  $('listenBtn').classList.add('on');
  $('listenBar').hidden = false;
  $('sens').value = S.sens;
  R.matcher.sens = S.sens;
  armTarget();
  // Prefer a MIDI keyboard if one is plugged in
  const midi = new MidiListener();
  let haveMidi = false;
  try { haveMidi = await midi.start(); } catch {}
  if (haveMidi) {
    R.midi = midi;
    midi.onNoteOn = () => { R.midiArmed = true; };
    midi.onChange = held => onMidi(held);
    $('listenBtn').textContent = '🎹';
    idleState();
    return;
  }
  midi.stop();
  try {
    const l = new MicListener(audio());
    l.onFrame = onMicFrame;
    await l.start();
    R.listener = l;
    $('listenBtn').textContent = '🎤';
    idleState();
  } catch (e) {
    stopListening();
    $('listenBar').hidden = false;
    const el2 = $('listenState');
    el2.className = 'err';
    el2.textContent = 'Microphone not available — allow mic access for this site, or use ‹ › / tap the keys.';
  }
}

function stopListening() {
  R.listening = false;
  if (R.listener) R.listener.stop();
  if (R.midi) R.midi.stop();
  R.listener = null;
  R.midi = null;
  R.held = new Set();
  R.heard = new Set();
  $('listenBtn').classList.remove('on');
  $('listenBtn').textContent = '🎤';
  $('listenBar').hidden = true;
  redrawSongKeys();
}

let lastHeardKey = '';
function onMicFrame(chroma, levelDb, t, stable, all) {
  if (!R.listening || !R.song) return;
  const r = R.matcher.push(chroma, levelDb, t, stable, all);
  $('meterFill').style.width = Math.max(0, Math.min(100, (levelDb + 70) * 1.8)) + '%';
  const key = [...R.matcher.heard].sort().join(',');
  if (key !== lastHeardKey) { lastHeardKey = key; R.heard = new Set(R.matcher.heard); redrawSongKeys(); }
  if (r.matched) { flashState('✓ ' + R.song.chords[curIdx()].symbol, 'ok'); if (R.prep) prepMatched(); else goTo(R.idx + 1, { fromListen: true }); }
}

function onMidi(held) {
  R.held = new Set(held);
  if (!R.song) return;
  const t = targetFor(curIdx());
  const pcs = new Set([...held].map(m => mod(m)));
  R.heard = new Set([...pcs].filter(pc => t.pcs.includes(pc)));
  redrawSongKeys();
  if (!R.midiArmed) return;
  const allIn = t.required.every(pc => pcs.has(pc));
  const noWrong = [...pcs].every(pc => t.pcs.includes(pc) || isChordTone(pc, R.song.chords[curIdx()]));
  if (allIn && noWrong) {
    flashState('✓ ' + R.song.chords[curIdx()].symbol, 'ok');
    if (R.prep) prepMatched(); else goTo(R.idx + 1, { fromListen: true });
  }
}
function isChordTone(pc, ch) { return ch.tones.some(t => t.pc === pc); }

// ---------------- song sheet ----------------
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function openSongSheet() { setMode('songs'); }

function renderSongsScreen() {
  renderSongList();
  updateWebLinks();
  const r = $('resumeBtn');
  if (R.song) {
    r.hidden = false;
    r.innerHTML = `▶ <b></b><span></span>`;
    r.querySelector('b').textContent = 'Continue: ' + R.song.title;
    r.querySelector('span').textContent = `chord ${R.idx + 1} of ${R.song.chords.length}`;
  } else r.hidden = true;
  const tip = installText();
  $('installTip').hidden = !tip || S.installDismissed;
  if (tip) {
    $('installTip').innerHTML = `<span>${tip}</span><button aria-label="Dismiss">✕</button>`;
    $('installTip').querySelector('button').onclick = () => { S.installDismissed = true; save(); $('installTip').hidden = true; };
  }
}

function renderSongList() {
  const q = norm($('songSearch').value.trim());
  const list = $('songList');
  list.textContent = '';
  const match = s => !q || norm(s.title + ' ' + (s.artist || '')).includes(q);
  const book = S.mySongs.slice().sort((a, b) => (b.opened || b.added || 0) - (a.opened || a.added || 0));
  const bookFor = title => S.mySongs.find(x => x.fromLib === title || titleKey(x.title) === titleKey(title));
  const catKey = c => (c || '').trim().toUpperCase();
  const cats = [...new Set([...S.mySongs.map(x => catKey(x.cat)), ...LIBRARY.map(x => catKey(x.cat))].filter(Boolean))].sort();
  const libItem = (s, i) => ({ s, ref: { lib: i } });
  const groups = [
    ['Songbook', book.filter(x => !catKey(x.cat) && match(x)).map(s => ({ s, ref: { mine: s.id }, mine: true }))],
    ...cats.map(c => [c, [
      ...book.filter(x => catKey(x.cat) === c && match(x)).map(s => ({ s, ref: { mine: s.id }, mine: true })),
      ...LIBRARY.map(libItem).filter(x => catKey(x.s.cat) === c && !bookFor(x.s.title) && match(x.s)),
    ].sort((a, b) => a.s.title.localeCompare(b.s.title))]),
    ['Songs', LIBRARY.map(libItem).filter(x => !x.s.cat && x.s.artist !== 'Progression' && match(x.s))],
    ['Progressions', LIBRARY.map(libItem).filter(x => !x.s.cat && x.s.artist === 'Progression' && match(x.s))],
  ];
  $('catList').innerHTML = cats.map(c => `<option value="${c.replace(/"/g, '&quot;')}">`).join('');
  let any = false;
  for (const [name, items] of groups) {
    const isBook = name === 'Songbook';
    if (!items.length && !(isBook && !q)) continue;
    any = any || items.length > 0;
    const row = document.createElement('div');
    row.className = 'grprow';
    row.innerHTML = `<div class="grp"></div>`;
    row.firstChild.textContent = isBook ? `Songbook${S.mySongs.length ? ' · ' + S.mySongs.length : ''}` : name;
    if (isBook) {
      const act = document.createElement('div');
      act.className = 'grpact';
      const sb = mkBtn(syncOn() ? (SY.busy ? '⟳ Syncing' : '⟳ Synced') : '⟳ Sync', openSync);
      if (syncOn()) sb.classList.add('synced');
      act.appendChild(sb);
      if (S.mySongs.length && !syncOn()) act.appendChild(mkBtn('Send to phone', sendBook));
      if (S.mySongs.length) act.appendChild(mkBtn('Back up', exportBook));
      act.appendChild(mkBtn('Restore', () => $('restoreFile').click()));
      row.appendChild(act);
    }
    list.appendChild(row);
    if (isBook && !S.mySongs.length) {
      const h = document.createElement('div');
      h.className = 'bookhint';
      h.textContent = 'Your songbook is empty. Tap ☆ next to a song’s name to keep it here — songs you paste are saved automatically. Each song remembers its key.';
      list.appendChild(h);
    }
    for (const { s, ref, mine } of items) {
      const b = document.createElement('button');
      b.className = 'it';
      const saved = !mine && bookFor(s.title);
      b.innerHTML = `<span class="t"></span><span class="a"></span>`
        + (saved ? '<span class="mark" title="In your songbook">★</span>' : '')
        + (mine ? '<span class="ed" title="Edit chords">✎</span><span class="del" title="Remove from songbook">✕</span>' : '');
      b.querySelector('.t').textContent = s.title;
      const who = s.artist && s.artist !== 'Progression' ? s.artist : '';
      const key = mine && s.transpose ? `${s.transpose > 0 ? '+' : ''}${s.transpose} st` : '';
      b.querySelector('.a').textContent = [who, key].filter(Boolean).join(' · ');
      b.onclick = e => {
        if (e.target.classList.contains('del')) { removeFromBook(s.id, true); renderSongList(); return; }
        if (e.target.classList.contains('ed')) { editBookSong(s.id); return; }
        loadSong(saved ? { mine: saved.id } : ref);
        save();
        setMode('play');
      };
      list.appendChild(b);
    }
  }
  if (!any && q) {
    const d = document.createElement('div');
    d.className = 'none';
    d.textContent = `“${$('songSearch').value.trim()}” isn't in the built-in list. Use the chord-site links to find its chords, then paste them below.`;
    list.appendChild(d);
  }
}

function updateWebLinks() {
  const q = $('songSearch').value.trim();
  const box = $('webLinks');
  box.textContent = '';
  if (!q) { box.innerHTML = '<span class="hint">Type a song name in the search box to look it up on chord sites.</span>'; return; }
  const enc = encodeURIComponent(q);
  const links = [
    ['Ultimate Guitar', `https://www.ultimate-guitar.com/search.php?search_type=title&value=${enc}`],
    ['E-Chords', `https://www.e-chords.com/search-all/${enc}`],
    ['Web search', `https://duckduckgo.com/?q=${encodeURIComponent(q + ' chords')}`],
  ];
  for (const [name, url] of links) {
    const a = document.createElement('a');
    a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.textContent = name + ' ↗';
    box.appendChild(a);
  }
  if (!$('pasteTitle').value || $('pasteTitle').dataset.auto === '1') { $('pasteTitle').value = q; $('pasteTitle').dataset.auto = '1'; }
}

// "Let It Snow!" = "let it snow", "Theres No Place…" = "There's no place…"
const titleKey = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const textKey = t => String(t || '').replace(/\s+/g, ' ').trim();

// Each pasted song, flats repaired, marked against what is already here:
//   new     — not in the songbook or the built-in list
//   same    — already in the songbook (kept as it is: it may have your edits and key)
//   longer  — the songbook copy is a cut-off version of this one (it gets the full text)
//   builtin — one of the built-in songs
//   repeat  — appears twice in this paste
function pastedSongs() {
  const seen = new Set();
  const editing = $('pasteGo').dataset.edit;
  return splitSongs($('pasteText').value).map(x => {
    const r = { ...x, ...repairFlats(x.text) };
    const k = titleKey(r.title);
    if (!r.title || editing) return { ...r, status: 'new' };
    if (seen.has(k)) return { ...r, status: 'repeat' };
    seen.add(k);
    const mine = S.mySongs.find(m => titleKey(m.title) === k);
    if (mine) {
      const a = textKey(mine.text), b = textKey(r.text);
      if (a === b) return { ...r, status: 'same', mine };
      if (b.startsWith(a) && b.length > a.length) return { ...r, status: 'longer', mine };
      return { ...r, status: 'same', mine };
    }
    if (LIBRARY.some(l => titleKey(l.title) === k)) return { ...r, status: 'builtin' };
    return { ...r, status: 'new' };
  });
}

function pasteSummary(songs) {
  const n = st => songs.filter(x => x.status === st).length;
  const parts = [];
  if (n('same')) parts.push(`${n('same')} already in your songbook`);
  if (n('builtin')) parts.push(`${n('builtin')} built in`);
  if (n('repeat')) parts.push(`${n('repeat')} repeated`);
  return { add: n('new'), fix: n('longer'), skipped: parts.join(', ') };
}

function updatePasteCount() {
  const raw = $('pasteText').value;
  if (!raw.trim()) { $('pasteCount').textContent = ''; if (!$('pasteGo').dataset.edit) $('pasteGo').textContent = 'Save & play'; return; }
  const songs = pastedSongs();
  const fresh = songs.filter(x => x.status === 'new' || x.status === 'longer');
  const fixed = fresh.filter(x => x.flats).length;
  const fixNote = fixed ? ` · flats restored in ${fixed === 1 && songs.length === 1 ? 'the chords' : fixed + (fixed === 1 ? ' song' : ' songs')} (B → B♭…)` : '';
  if (songs.length > 1) {
    const sm = pasteSummary(songs);
    const list = songs.filter(x => x.status === 'new').map(x => x.title || 'Untitled');
    $('pasteCount').textContent = `${songs.length} songs found`
      + (list.length ? ` · new: ${list.join(', ')}` : ' · nothing new')
      + (sm.fix ? ` · ${sm.fix} cut-off ${sm.fix === 1 ? 'copy' : 'copies'} completed` : '')
      + (sm.skipped ? ` · skipped: ${sm.skipped}` : '') + fixNote;
    const lbl = [sm.add ? `Add ${sm.add} ${sm.add === 1 ? 'song' : 'songs'}` : '', sm.fix ? `${sm.add ? 'complete' : 'Complete'} ${sm.fix}` : ''].filter(Boolean).join(', ');
    $('pasteGo').textContent = $('pasteGo').dataset.edit ? 'Save changes' : lbl || 'Nothing to add';
    return;
  }
  if (!$('pasteGo').dataset.edit) $('pasteGo').textContent = songs[0] && songs[0].status === 'same' ? 'Open it' : 'Save & play';
  const items = songs.length ? parseSong(songs[0].text).items : [];
  $('pasteCount').textContent = items.length
    ? `${items.length} chords found: ${items.slice(0, 8).map(i => i.sym).join(' ')}${items.length > 8 ? '…' : ''}${fixNote}`
      + (songs[0].status === 'same' ? ' · already in your songbook' : songs[0].status === 'builtin' ? ' · also a built-in song' : '')
    : 'No chords found yet';
}

function savePasted() {
  const songs = pastedSongs();
  if (!songs.length) { $('pasteCount').textContent = 'No chords found — check the text'; return; }
  const cat = $('pasteCat').value.trim().toUpperCase() || undefined;
  const editing = $('pasteGo').dataset.edit;
  const ids = [];
  let opened = null;
  if (editing && songs.length === 1) {
    const s = S.mySongs.find(x => x.id === editing);
    if (s) { s.title = $('pasteTitle').value.trim() || songs[0].title || s.title; s.text = songs[0].text; s.cat = cat; ids.push(s.id); }
  } else if (songs.length === 1 && songs[0].status === 'same' && textKey(songs[0].mine.text) === textKey(songs[0].text)) {
    opened = songs[0].mine.id; // the very same song again: just open it
  } else {
    const t0 = Date.now().toString(36);
    songs.forEach((x, i) => {
      if (songs.length > 1 && x.status === 'longer') { x.mine.text = x.text; if (cat && !x.mine.cat) x.mine.cat = cat; ids.push(x.mine.id); return; }
      if (songs.length > 1 && x.status !== 'new') return;
      const title = (songs.length === 1 && $('pasteTitle').value.trim()) || x.title || $('pasteTitle').value.trim() || 'My song';
      const id = 's' + t0 + (songs.length > 1 ? '_' + i : '');
      S.mySongs.push({ id, title, artist: '', cat, text: x.text, added: Date.now() - i, transpose: 0 });
      ids.push(id);
    });
    if (ids.length) askPersist();
  }
  save();
  const sm = pasteSummary(songs);
  $('pasteText').value = '';
  $('pasteTitle').value = '';
  $('pasteCat').value = '';
  delete $('pasteGo').dataset.edit;
  $('pasteGo').textContent = 'Save & play';
  updatePasteCount();
  if (opened) { loadSong({ mine: opened }); setMode('play'); return; }
  if (songs.length === 1 && ids.length === 1) { loadSong({ mine: ids[0] }); setMode('play'); return; }
  renderSongList();
  toast(sm.add || sm.fix
    ? `${sm.add} new ${sm.add === 1 ? 'song' : 'songs'}${cat ? ' under ' + cat : ''}${sm.fix ? `, ${sm.fix} completed` : ''}${sm.skipped ? ' · skipped ' + sm.skipped : ''}`
    : `Nothing new — ${sm.skipped || 'all already here'}`);
  $('songSearch').scrollIntoView({ block: 'start' });
}

// ---------------- songbook ----------------
function mkBtn(label, fn) {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = e => { e.stopPropagation(); fn(); };
  return b;
}

let toastTimer = null;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 2200);
}

function askPersist() {
  // ask the browser not to clear the songbook when space runs low
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {}
}

function toggleBook() {
  if (!R.song || !S.songRef) return;
  if (S.songRef.mine != null) { removeFromBook(S.songRef.mine, true); return; }
  const src = songSource(S.songRef);
  let entry = S.mySongs.find(x => x.fromLib === src.title);
  if (!entry) {
    entry = { id: 's' + Date.now().toString(36), title: src.title, artist: src.artist === 'Progression' ? '' : (src.artist || ''),
      cat: src.cat, text: src.text, fromLib: src.title, added: Date.now(), transpose: S.transpose };
    S.mySongs.unshift(entry);
  }
  entry.transpose = S.transpose;
  S.songRef = { mine: entry.id };
  askPersist();
  save();
  renderSong();
  toast('Saved to your songbook');
}

function removeFromBook(id, ask) {
  const s = S.mySongs.find(x => x.id === id);
  if (!s) return;
  if (ask && !confirm(s.fromLib ? `Remove “${s.title}” from your songbook?` : `Remove “${s.title}” from your songbook? You pasted these chords yourself, so they will be deleted.`)) return;
  S.mySongs = S.mySongs.filter(x => x.id !== id);
  if (S.songRef && S.songRef.mine === id) {
    const li = s.fromLib ? LIBRARY.findIndex(x => x.title === s.fromLib) : -1;
    S.songRef = li >= 0 ? { lib: li } : null; // the song stays on screen
  }
  save();
  if (S.mode === 'play' && R.song) renderSong();
  toast('Removed from your songbook');
}

function editBookSong(id) {
  const s = S.mySongs.find(x => x.id === id);
  if (!s) return;
  closeSheets();
  setMode('songs');
  $('pasteTitle').scrollIntoView({ block: 'center' });
  $('pasteTitle').value = s.title;
  $('pasteTitle').dataset.auto = '0';
  $('pasteText').value = s.text;
  $('pasteCat').value = s.cat || '';
  $('pasteGo').dataset.edit = id;
  $('pasteGo').textContent = 'Save changes';
  updatePasteCount();
  $('pasteText').focus();
}

function exportBook() {
  const data = JSON.stringify({ app: 'keylight', kind: 'songbook', version: 1, saved: new Date().toISOString(), songs: S.mySongs }, null, 1);
  const blob = new Blob([data], { type: 'application/json' });
  const name = `keylight-songbook-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  // phones: the share sheet lets you save to Files, AirDrop, mail…
  if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
    navigator.share({ files: [file], title: 'Keylight songbook' }).catch(() => {});
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

// ---- moving the songbook between devices: the whole book rides in the link's #fragment,
// which the browser never sends to any server ----
const b64url = bytes => { let t = ''; for (let i = 0; i < bytes.length; i += 0x8000) t += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64url = str => Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function squeeze(text, dir) {
  const stream = new Blob([text]).stream().pipeThrough(dir === 'in' ? new CompressionStream('deflate-raw') : new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function sendBook() {
  const songs = S.mySongs.map(({ id, title, artist, cat, text, fromLib, transpose }) => ({ id, title, artist, cat, text, fromLib, transpose }));
  const packed = b64url(await squeeze(JSON.stringify({ v: 1, songs }), 'in'));
  const url = location.origin + location.pathname + '#book=' + packed;
  const n = songs.length, title = `Keylight songbook · ${n} song${n > 1 ? 's' : ''}`;
  if (navigator.share) {
    try { await navigator.share({ title, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); toast(`Link copied — send it to your phone and open it there (${n} songs)`); }
  catch { prompt('Copy this link and open it on your phone:', url); }
}
async function receiveBook(packed) {
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const d = JSON.parse(new TextDecoder().decode(await squeeze(unb64url(packed), 'out')));
    const r = mergeSongs(d.songs);
    save();
    renderSongList();
    toast(r.added || r.updated ? `Songbook received: ${r.added} new${r.updated ? `, ${r.updated} updated` : ''}` : 'You already have all these songs');
  } catch { toast('That songbook link is cut off or broken — try sending it again'); }
}
// add songs; a song with the same title but different chords/lyrics is updated to the incoming version
function mergeSongs(songs) {
  if (!Array.isArray(songs)) throw new Error('no songs');
  let added = 0, updated = 0;
  for (const s of songs) {
    if (!s || typeof s.text !== 'string' || !parseSheet(s.text).length) continue;
    const same = S.mySongs.find(x => titleKey(x.title) === titleKey(s.title || ''));
    if (same) {
      if (same.text !== s.text) { same.text = s.text; if (s.cat) same.cat = String(s.cat); updated++; }
      continue;
    }
    const id = S.mySongs.some(x => x.id === s.id) || !s.id ? 's' + Date.now().toString(36) + added : String(s.id);
    S.mySongs.push({ id, title: String(s.title || 'Song'), artist: String(s.artist || ''), cat: s.cat ? String(s.cat) : undefined, text: s.text,
      fromLib: s.fromLib || undefined, added: s.added || Date.now() - added, opened: s.opened, transpose: +s.transpose || 0 });
    added++;
  }
  return { added, updated };
}

async function importBook(file) {
  try {
    const d = JSON.parse(await file.text());
    const songs = Array.isArray(d) ? d : d.songs;
    if (!Array.isArray(songs)) throw new Error('no songs');
    let added = 0;
    for (const s of songs) {
      if (!s || typeof s.text !== 'string' || !parseSheet(s.text).length) continue;
      const dup = S.mySongs.find(x => x.title === s.title && x.text === s.text);
      if (dup) continue;
      const id = S.mySongs.some(x => x.id === s.id) || !s.id ? 's' + Date.now().toString(36) + added : String(s.id);
      S.mySongs.push({ id, title: String(s.title || 'Song'), artist: String(s.artist || ''), cat: s.cat ? String(s.cat) : undefined, text: s.text,
        fromLib: s.fromLib || undefined, added: s.added || Date.now(), opened: s.opened, transpose: +s.transpose || 0 });
      added++;
    }
    save();
    renderSongList();
    toast(added ? `Restored ${added} song${added > 1 ? 's' : ''}` : 'Nothing new in that file');
  } catch {
    toast('That file is not a Keylight songbook');
  }
}

function closeSheets() {
  $('menuSheet').hidden = true;
  $('syncSheet').hidden = true;
  $('theorySheet').hidden = true;
}

// ---------------- mode ----------------
function setMode(m) {
  const was = S.mode;
  S.mode = m;
  save();
  const play = m === 'play';
  $('home').hidden = play;
  $('play').hidden = !play;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.mode === m));
  $('chordView').hidden = m !== 'chord';
  $('songsView').hidden = m !== 'songs';
  $('theoryBtn').hidden = m !== 'chord';
  document.body.classList.toggle('perform', play && S.perform);
  $('unperform').hidden = !(play && S.perform);
  if (!play) {
    if (R.prep) { R.prep = null; document.body.classList.remove('prepping'); }
    if (R.listening) stopListening();
    releaseWake();
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  }
  if (m === 'chord') renderChord();
  else if (m === 'songs') renderSongsScreen();
  else {
    if (!R.song && S.songRef) loadSong(S.songRef, { resetTranspose: false });
    if (!R.song) { setMode('songs'); return; }
    if (R.prepPending) { R.prepPending = false; if (S.prepMode === 'always' && R.song.chords.length > 1) startPrep(); }
    keepAwake();
    renderSong();
    // sizes are only known once the screen is visible
    requestAnimationFrame(() => { R.laneScrolled = false; renderSong(); });
  }
  if (was === 'play' && m !== 'play') window.scrollTo(0, 0);
}

// ---------- play screen helpers ----------
let wake = null;
async function keepAwake() {
  try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => (wake = null)); } } catch {}
}
function releaseWake() { try { wake && wake.release(); } catch {} wake = null; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.mode === 'play') keepAwake(); });

const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function installText() {
  if (isStandalone()) return '';
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (ios && /CriOS/.test(ua)) return '<b>Full screen on the music stand:</b> tap the Share button <b>⬆</b> in Chrome’s address bar, scroll down and choose <b>Add to Home Screen</b>. Open Keylight from its icon — no address bar.';
  if (ios) return '<b>Full screen on the music stand:</b> tap <b>Share ⬆</b> (in the ⋯ menu on newer iOS), then <b>Add to Home Screen</b>. Open Keylight from its icon — no address bar.';
  if (/Android/.test(ua)) return '<b>Full screen on the music stand:</b> open the browser menu ⋮ and choose <b>Add to Home screen</b> or <b>Install app</b>.';
  return '';
}

function setPerform(on) {
  S.perform = on;
  save();
  document.body.classList.toggle('perform', on && S.mode === 'play');
  $('unperform').hidden = !(on && S.mode === 'play');
  // Android & desktop can go truly full screen; iPhone needs the home-screen icon
  const el = document.documentElement;
  if (on && el.requestFullscreen && !isStandalone() && !/iPhone|iPad/.test(navigator.userAgent)) el.requestFullscreen().catch(() => {});
  if (!on && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  requestAnimationFrame(() => { redrawKeyboards(); updateLane(); });
}

function applyLook() {
  document.body.dataset.kb = S.kbSize;
  document.body.dataset.txt = S.txt;
}

function updateMenu() {
  const inBook = S.songRef && S.songRef.mine != null;
  $('bookBtn').textContent = inBook ? '★ In songbook — remove' : '☆ Add to songbook';
  $('editBtn').hidden = !inBook;
  document.querySelectorAll('#voiceSeg button').forEach(b => b.classList.toggle('on', (b.dataset.v === 'smooth') === S.smooth));
  document.querySelectorAll('#prepSeg button').forEach(b => b.classList.toggle('on', b.dataset.p === (S.prepMode || 'ask')));
  $('prepBtn').textContent = R.prep ? '▶ Start the song' : '🎹 Go over the chords';
  document.querySelectorAll('#accSeg button').forEach(b => b.classList.toggle('on', b.dataset.a === (S.acc || 'auto')));
  document.querySelectorAll('#kbSeg button').forEach(b => b.classList.toggle('on', b.dataset.k === S.kbSize));
  document.querySelectorAll('#txtSeg button').forEach(b => b.classList.toggle('on', b.dataset.t === S.txt));
  $('installHelp').innerHTML = installText();
}

function updateRotateHint() {
  const portrait = window.matchMedia('(orientation: portrait)').matches && window.innerWidth < 700;
  $('rotateHint').hidden = !portrait || S.rotateDismissed;
}

// ---------------- wire up ----------------
function init() {
  document.querySelectorAll('.tab').forEach(t => (t.onclick = () => setMode(t.dataset.mode)));

  const input = $('chordInput');
  input.addEventListener('input', () => setChord(input.value));
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { if (setChord(input.value, { addRecent: true })) input.blur(); }
  });
  input.addEventListener('change', () => setChord(input.value, { addRecent: true }));
  $('cAka').addEventListener('click', e => {
    const a = e.target.dataset && e.target.dataset.aka;
    if (a) { const plain = a.replace(/♭/g, 'b').replace(/♯/g, '#'); input.value = plain; setChord(plain, { addRecent: true }); }
  });
  $('hearBtn').onclick = () => R.chord && playMidis(voice(R.chord, S.inv, S.lh).all.map(x => x.midi));
  $('lhBtn').onclick = () => {
    S.lh = { auto: 'on', on: 'off', off: 'auto' }[S.lh];
    save();
    renderChord();
  };
  $('theoryBtn').onclick = () => { renderTheory(); $('theorySheet').hidden = false; };
  document.querySelectorAll('[data-close]').forEach(b => (b.onclick = closeSheets));
  document.querySelectorAll('.sheet').forEach(s => s.addEventListener('click', e => { if (e.target === s) closeSheets(); }));

  // keyboard taps: chord mode plays, song mode advances
  $('kb').addEventListener('click', () => { if (R.chord) playMidis(voice(R.chord, S.inv, S.lh).all.map(x => x.midi)); });
  $('pkb').addEventListener('click', () => step(1));

  // song controls
  $('backBtn').onclick = () => setMode('songs');
  $('performBtn').onclick = () => setPerform(true);
  $('unperform').onclick = () => setPerform(false);
  $('menuBtn').onclick = () => { updateMenu(); $('menuSheet').hidden = false; };
  $('theoryBtn2').onclick = () => { closeSheets(); renderTheory(); $('theorySheet').hidden = false; };
  $('editBtn').onclick = () => { if (S.songRef && S.songRef.mine) editBookSong(S.songRef.mine); };
  $('voiceSeg').onclick = e => {
    const v = e.target.dataset.v; if (!v) return;
    S.smooth = v === 'smooth'; save();
    if (R.song) { const i = R.idx; loadSong(S.songRef, { resetTranspose: false }); goTo(i); }
    updateMenu();
  };
  $('prepSeg').onclick = e => { const p = e.target.dataset.p; if (!p) return; S.prepMode = p; save(); updateMenu(); renderSong(); };
  $('prepBtn').onclick = () => { closeSheets(); if (R.prep) endPrep(); else startPrep(); };
  $('prepOffer').onclick = () => startPrep();
  $('prepStart').onclick = () => endPrep();
  $('prepPrev').onclick = () => step(-1);
  $('prepNext').onclick = () => step(1);
  $('prepHear').onclick = () => R.song && playMidis(R.song.voicings[curIdx()].all.map(x => x.midi));
  $('accSeg').onclick = e => {
    const a = e.target.dataset.a; if (!a) return;
    S.acc = a; save();
    if (R.song) { const i = R.idx; loadSong(S.songRef, { resetTranspose: false }); goTo(i); }
    updateMenu();
  };
  $('kbSeg').onclick = e => { const k = e.target.dataset.k; if (!k) return; S.kbSize = k; save(); applyLook(); updateMenu(); requestAnimationFrame(() => { redrawKeyboards(); updateLane(); }); };
  $('txtSeg').onclick = e => { const t = e.target.dataset.t; if (!t) return; S.txt = t; save(); applyLook(); updateMenu(); requestAnimationFrame(updateLane); };
  applyLook();
  $('songSearch').addEventListener('input', () => { renderSongList(); updateWebLinks(); });
  $('pasteText').addEventListener('input', updatePasteCount);
  $('pasteTitle').addEventListener('input', () => { $('pasteTitle').dataset.auto = '0'; });
  $('pasteGo').onclick = savePasted;
  const shift = d => { if (R.song) { S.transpose = mod(S.transpose + d + 6) - 6; const i = R.idx; loadSong(S.songRef, { resetTranspose: false }); save(); goTo(i); } };
  $('tUp').onclick = () => shift(1);
  $('tDown').onclick = () => shift(-1);
  $('bookBtn').onclick = () => { toggleBook(); updateMenu(); };
  $('restoreFile').addEventListener('change', e => { const f = e.target.files[0]; if (f) importBook(f); e.target.value = ''; });
  $('prevBtn').onclick = () => R.song && goTo(R.idx - 1);
  $('nextBtn').onclick = () => R.song && goTo(R.idx + 1);
  $('listenBtn').onclick = () => (R.listening ? stopListening() : startListening());
  $('sens').addEventListener('input', e => { S.sens = +e.target.value; R.matcher.sens = S.sens; save(); });
  $('sNext').onclick = () => R.song && goTo(R.idx + 1);
  $('sSym').onclick = () => R.song && playMidis(R.song.voicings[R.idx].all.map(x => x.midi));
  $('songTitle').parentElement.onclick = () => { updateMenu(); $('menuSheet').hidden = false; };

  // page-turner pedals and keyboards send arrows / page keys / space
  document.addEventListener('keydown', e => {
    if (e.target.matches('input, textarea')) { if (e.key === 'Escape') { e.target.blur(); closeSheets(); } return; }
    if (e.key === 'Escape') return closeSheets();
    if (S.mode !== 'play' || !R.song) return;
    if (['ArrowRight', 'PageDown', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); step(1); }
    if (['ArrowLeft', 'PageUp', 'ArrowUp'].includes(e.key)) { e.preventDefault(); step(-1); }
  });

  $('rotateX').onclick = () => { S.rotateDismissed = true; save(); updateRotateHint(); };
  window.addEventListener('resize', updateRotateHint);
  updateRotateHint();

  // start
  const bookLink = location.hash.startsWith('#book=') ? location.hash.slice(6) : '';
  if (bookLink) { S.mode = 'songs'; history.replaceState(null, '', location.pathname); }
  const hash0 = decodeURIComponent(location.hash.slice(1));
  const hash = hash0 && hash0 !== S.chordText && parseChord(hash0) ? hash0 : ''; // a shared chord link
  const startChord = hash || S.chordText;
  input.value = startChord;
  setChord(startChord, { keepInv: !hash });
  if (!S.songRef || !songSource(S.songRef)) S.songRef = { lib: LIBRARY.findIndex(x => x.title.startsWith('Pop progression')) };
  loadSong(S.songRef, { resetTranspose: false });
  setMode(hash ? 'chord' : S.mode);
  if (bookLink) receiveBook(bookLink);
  $('syncConnect').onclick = () => {
    const token = $('syncKey').value.trim();
    const repo = ($('syncRepo').value.trim() || DEFAULT_REPO).replace(/^https?:\/\/github\.com\//, '').replace(/\.git$|\/$/g, '');
    if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(token)) { syncStatus('That does not look like a GitHub key — it starts with github_pat_', 'err'); return; }
    SY.cfg = { token, repo, base: {}, sig: null, pending: true };
    saveSync();
    $('syncKey').value = '';
    updateSyncSheet();
    doSync({ quiet: false });
  };
  $('syncNow').onclick = () => doSync({ quiet: false });
  $('syncOffBtn').onclick = () => { SY.cfg = { repo: SY.cfg.repo }; saveSync(); SY.status = ''; updateSyncSheet(); renderSongList(); toast('This device is disconnected — your songs stay here'); };
  if (syncOn()) doSync();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && syncOn()) doSync(); });
  window.addEventListener('online', () => syncOn() && doSync());
  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#book=')) { const b = location.hash.slice(6); setMode('songs'); receiveBook(b); }
  });

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
}

init();
