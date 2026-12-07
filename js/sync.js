// Songbook sync between your own devices through a PRIVATE GitHub repository.
// The public site never holds the songbook: each device keeps it in localStorage, and
// with a key (a fine-grained GitHub token for that one repo) it reads and writes
// songbook.json in the private repo. Nothing is sent anywhere without a key.

export const SYNC_STORE = 'keylight.sync';
export const DEFAULT_REPO = 'gunnitynes/keylight-songbook';
const FILE = 'songbook.json';

// the fields that travel; `opened` (when you last opened a song) stays per device
const FIELDS = ['id', 'title', 'artist', 'cat', 'text', 'fromLib', 'transpose', 'added'];
export function pick(s) {
  const o = {};
  for (const f of FIELDS) if (s[f] !== undefined && s[f] !== '') o[f] = s[f];
  return o;
}
export const songHash = s => JSON.stringify(pick(s));
const tkey = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Three-way merge. base = {id: hash} as of the last sync on THIS device.
// A song changed on one side only takes that side; changed on both, this device wins.
// A song deleted on one side is deleted unless the other side changed it meanwhile.
export function mergeBooks(local, remote, base = {}) {
  const L = new Map(local.map(s => [s.id, s]));
  const Rm = new Map(remote.map(s => [s.id, s]));
  const out = [];
  const ids = [...new Set([...L.keys(), ...Rm.keys()])];
  for (const id of ids) {
    const l = L.get(id), r = Rm.get(id), b = base[id];
    if (l && r) {
      const lc = songHash(l) !== b, rc = songHash(r) !== b;
      out.push(rc && !lc ? { ...pick(r), opened: l.opened } : l);
    } else if (l) {
      if (b === undefined || songHash(l) !== b) out.push(l);      // new here, or deleted there but edited here
    } else if (r) {
      if (b === undefined || songHash(r) !== b) out.push({ ...r }); // new there, or deleted here but edited there
    }
  }
  // the same song added on two devices before they ever synced: keep one copy
  const seen = new Map();
  const result = [];
  for (const s of out) {
    const k = tkey(s.title);
    const j = seen.get(k);
    if (j === undefined) { seen.set(k, result.length); result.push(s); continue; }
    const o = result[j];
    if (base[o.id] === undefined && base[s.id] === undefined && (s.text || '').length > (o.text || '').length) result[j] = s;
  }
  return result;
}
export const baseOf = songs => Object.fromEntries(songs.map(s => [s.id, songHash(s)]));

// UTF-8 safe base64 for the GitHub contents API
function toB64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
const fromB64 = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));

export class SyncError extends Error {
  constructor(kind, msg) { super(msg); this.kind = kind; }
}

async function gh(cfg, method, body) {
  let res;
  try {
    res = await fetch(`https://api.github.com/repos/${cfg.repo}/contents/${FILE}`, {
      method,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new SyncError('offline', 'No connection — your songs are safe on this device and will sync later.');
  }
  if (res.status === 401) throw new SyncError('key', 'GitHub did not accept the key. It may be mistyped, expired or cancelled.');
  if (res.status === 403) throw new SyncError('key', 'The key may not change the songbook. Give it Contents: Read and write.');
  if (res.status === 404 && method === 'GET') return null; // no songbook yet (or no access — checked on write)
  if (res.status === 404) throw new SyncError('repo', `The key cannot see ${cfg.repo}. Pick that repository when making the key.`);
  if (res.status === 409 || res.status === 422) throw new SyncError('conflict', 'changed elsewhere');
  if (!res.ok) throw new SyncError('other', `GitHub answered ${res.status}. Try again in a moment.`);
  return res.json();
}

export async function pull(cfg) {
  const j = await gh(cfg, 'GET');
  if (!j) return { songs: [], sha: null };
  const d = JSON.parse(fromB64(j.content || ''));
  return { songs: Array.isArray(d.songs) ? d.songs : [], sha: j.sha };
}

export async function push(cfg, songs, sha, device) {
  const data = JSON.stringify({ app: 'keylight', kind: 'songbook', version: 1, saved: new Date().toISOString(), songs: songs.map(pick) }, null, 1);
  const j = await gh(cfg, 'PUT', {
    message: `Songbook: ${songs.length} songs (from ${device})`,
    content: toB64(data),
    ...(sha ? { sha } : {}),
  });
  return j.content.sha;
}

// pull → merge → push (only if something changed), retrying if another device wrote in between
export async function syncOnce(cfg, localSongs, device) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { songs: remote, sha } = await pull(cfg);
    const merged = mergeBooks(localSongs, remote, cfg.base || {});
    const remoteSame = JSON.stringify(remote.map(pick)) === JSON.stringify(merged.map(pick));
    try {
      const newSha = remoteSame && sha ? sha : await push(cfg, merged, sha, device);
      return { songs: merged, sha: newSha, base: baseOf(merged), pushed: !(remoteSame && sha) };
    } catch (e) {
      if (e.kind !== 'conflict') throw e;
    }
  }
  throw new SyncError('other', 'The songbook kept changing while syncing. Try again.');
}
