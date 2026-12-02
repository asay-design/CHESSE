// Almacenamiento local: IndexedDB (clave-valor) para partidas y progreso.
const DB_NAME = 'chesse';
let dbp = null;

function db() {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('kv');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbp;
}

async function tx(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction('kv', mode);
    const store = t.objectStore('kv');
    const r = fn(store);
    t.oncomplete = () => resolve(r && 'result' in r ? r.result : undefined);
    t.onerror = () => reject(t.error);
  });
}

export const store = {
  get: (k) => tx('readonly', (s) => s.get(k)),
  set: (k, v) => tx('readwrite', (s) => s.put(v, k)),
  del: (k) => tx('readwrite', (s) => s.delete(k)),
  async entries(prefix = '') {
    const d = await db();
    return new Promise((resolve, reject) => {
      const out = [];
      const range = prefix ? IDBKeyRange.bound(prefix, prefix + '￿') : null;
      const req = d.transaction('kv').objectStore('kv').openCursor(range);
      req.onsuccess = () => {
        const c = req.result;
        if (c) { out.push([c.key, c.value]); c.continue(); } else resolve(out);
      };
      req.onerror = () => reject(req.error);
    });
  },
  async clear() { return tx('readwrite', (s) => s.clear()); },
};

// ---------- partidas ----------
export async function saveGame(game) {
  await store.set('game:' + game.id, game);
}
export async function getGame(id) { return store.get('game:' + id); }
export async function deleteGame(id) { return store.del('game:' + id); }
export async function listGames() {
  const all = await store.entries('game:');
  return all.map(([, g]) => g).sort((a, b) => b.date - a.date);
}

// ---------- copia de seguridad ----------
export async function exportAll() {
  const all = await store.entries();
  const ls = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k.startsWith('chesse:')) ls[k] = localStorage.getItem(k);
  }
  return JSON.stringify({ app: 'chesse', version: 1, date: Date.now(), kv: all, ls });
}

export async function importAll(text) {
  const data = JSON.parse(text);
  if (data.app !== 'chesse') throw new Error('No es una copia de CHESSE');
  for (const [k, v] of data.kv) await store.set(k, v);
  for (const [k, v] of Object.entries(data.ls || {})) localStorage.setItem(k, v);
}

// ---------- ajustes ----------
const DEFAULTS = {
  depth: 14, sound: 'on', coords: 'on', botLevel: 5, botColor: 'w', time: 'inf', puzzleDifficulty: 0,
  botDelayMode: 'human', botDelay: 1.5, customMin: 10, customInc: 5, engine: 'auto',
  playMode: 'ladder', coach: 'on', ladderBot: 'pip', premove: 'on', openingMode: 'free', onlineSrc: 'lichess', onlineUser: '', batchDepth: 12, theme: 'dark', board: 'turquesa', pieces: 'staunty',
};
export const settings = {
  get(k) {
    const v = localStorage.getItem('chesse:' + k);
    if (v == null) return DEFAULTS[k];
    return typeof DEFAULTS[k] === 'number' ? +v : v;
  },
  set(k, v) { localStorage.setItem('chesse:' + k, String(v)); },
};
