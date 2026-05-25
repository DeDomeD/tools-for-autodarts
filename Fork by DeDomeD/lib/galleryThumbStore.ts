/** Theme-Galerie-Thumbnails (IndexedDB), kompatibel zu ADM `gallery-thumb-store.js`. */

const DB_NAME = "adm_theme_gallery_thumbs";
const STORE = "thumbs";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE);
        }
      };
    });
  }
  return dbPromise;
}

export async function galleryThumbPut(ref: string, dataUrl: string) {
  const key = String(ref || "").trim();
  const val = String(dataUrl || "").trim();
  if (!key || !val.startsWith("data:image/")) {
    throw new Error("bad_thumb_args");
  }
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.objectStore(STORE).put(val, key);
  });
}

export async function galleryThumbGet(ref: string): Promise<string> {
  const key = String(ref || "").trim();
  if (!key) return "";
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const rq = tx.objectStore(STORE).get(key);
    rq.onsuccess = () => resolve(String(rq.result || "").trim());
    rq.onerror = () => reject(rq.error);
  });
}

export async function galleryThumbDelete(ref: string) {
  const key = String(ref || "").trim();
  if (!key) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.objectStore(STORE).delete(key);
  });
}
