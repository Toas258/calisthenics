// Speicher für große Dateien (eigene Musik, Nacht-Ausschnitte) in IndexedDB.
// Alles bleibt auf dem Gerät. Bei Fehlern (privater Modus o. Ä.) liefern die Funktionen leere Ergebnisse.
const DB = 'wecker-media';
let dbPromise = null;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('music')) db.createObjectStore('music', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('clips')) db.createObjectStore('clips', { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }).catch((e) => { dbPromise = null; throw e; });
  }
  return dbPromise;
}

async function run(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const result = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(result?.result ?? result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

const all = (store) => run(store, 'readonly', (s) => s.getAll()).catch(() => []);
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

export const listMusic = () => all('music');
export const getMusic = (id) => run('music', 'readonly', (s) => s.get(id)).catch(() => null);
export const deleteMusic = (id) => run('music', 'readwrite', (s) => s.delete(id));
export async function addMusic(file) {
  const item = { id: newId(), name: file.name.replace(/\.[^.]+$/, ''), type: file.type, blob: file, addedAt: new Date().toISOString() };
  await run('music', 'readwrite', (s) => s.put(item));
  return item;
}

export async function addClip({ nightId, t, blob }) {
  await run('clips', 'readwrite', (s) => s.put({ id: newId(), nightId, t, blob, createdAt: new Date().toISOString() }));
}
export async function clipsFor(nightId) {
  return (await all('clips')).filter((c) => c.nightId === nightId).sort((a, b) => a.t - b.t);
}
/** Löscht Ausschnitte, die älter als `maxAgeDays` sind. */
export async function pruneClips(maxAgeDays = 7) {
  const limit = Date.now() - maxAgeDays * 86_400_000;
  const old = (await all('clips')).filter((c) => new Date(c.createdAt).getTime() < limit);
  if (old.length) await run('clips', 'readwrite', (s) => old.forEach((c) => s.delete(c.id))).catch(() => {});
}
