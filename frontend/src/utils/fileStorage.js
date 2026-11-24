// IndexedDB utility for storing document files locally (no size limit)
// Firestore only stores metadata; actual file bytes live here.

const DB_NAME    = "docuflow-files";
const DB_VERSION = 1;
const STORE      = "files";

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      e.target.result.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror   = (e) => reject(e.target.error);
  });
}

/** Save a File object; returns a local id string */
export async function saveFileLocally(file) {
  const db  = await openDB();
  const id  = `file_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const buf = await file.arrayBuffer();
  await new Promise((resolve, reject) => {
    const tx  = db.transaction(STORE, "readwrite");
    const req = tx.objectStore(STORE).put({ id, name: file.name, type: file.type, buf });
    req.onsuccess = resolve;
    req.onerror   = () => reject(req.error);
  });
  return id;
}

/** Save/Update an existing or new Blob in IndexedDB with a specific id */
export async function saveBlobLocally(id, blob, name) {
  const db  = await openDB();
  const targetId = id || `file_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const buf = await blob.arrayBuffer();
  await new Promise((resolve, reject) => {
    const tx  = db.transaction(STORE, "readwrite");
    const req = tx.objectStore(STORE).put({ id: targetId, name, type: blob.type, buf });
    req.onsuccess = resolve;
    req.onerror   = () => reject(req.error);
  });
  return targetId;
}

/** Load a file by local id; returns a Blob URL (or null) */
export async function loadFileBlob(localId) {
  if (!localId) return null;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx  = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(localId);
    req.onsuccess = () => {
      if (!req.result) return resolve(null);
      const blob = new Blob([req.result.buf], { type: req.result.type });
      resolve(URL.createObjectURL(blob));
    };
    req.onerror = () => reject(req.error);
  });
}

/** Delete a file from IndexedDB */
export async function deleteFileLocally(localId) {
  if (!localId) return;
  const db = await openDB();
  await new Promise((resolve, reject) => {
    const tx  = db.transaction(STORE, "readwrite");
    const req = tx.objectStore(STORE).delete(localId);
    req.onsuccess = resolve;
    req.onerror   = () => reject(req.error);
  });
}
