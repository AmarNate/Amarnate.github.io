"use strict";
/* The Scribe · shelf.js: the shelf on the device: the sounds, the hums and the spare copy of the sketch */

/* =========================== KEPT ON THE DEVICE =========================
   0.23. Three shelves in IndexedDB: the sound recordings (so a reload or a new
   version never downloads them again), the hums, and a mirror of the autosave.
   Everything here is best-effort: if the shelf is missing the app still runs. */
let idbP = null;
/* opens the shelf on the device (the browser's own database), once */
function idb() {
  if (idbP) return idbP;
  idbP = new Promise((res) => {
    try {
      if (!window.indexedDB) {
        res(null);
        return;
      }
      const r = indexedDB.open("scribe", 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        ["packs", "hums", "state"].forEach((s) => {
          if (!d.objectStoreNames.contains(s)) d.createObjectStore(s);
        });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
      r.onblocked = () => res(null);
    } catch (e) {
      res(null);
    }
  });
  return idbP;
}
/* the shelf: reads one thing */
function kvGet(store, key) {
  return idb().then(
    (d) =>
      new Promise((res) => {
        if (!d) {
          res(undefined);
          return;
        }
        try {
          const q = d.transaction(store, "readonly").objectStore(store).get(key);
          q.onsuccess = () => res(q.result);
          q.onerror = () => res(undefined);
        } catch (e) {
          res(undefined);
        }
      }),
  );
}
/* the shelf: keeps one thing */
function kvPut(store, key, val) {
  return idb().then(
    (d) =>
      new Promise((res) => {
        if (!d) {
          res(false);
          return;
        }
        try {
          const tx = d.transaction(store, "readwrite");
          tx.objectStore(store).put(val, key);
          tx.oncomplete = () => res(true);
          tx.onerror = () => res(false);
          tx.onabort = () => res(false);
        } catch (e) {
          res(false);
        }
      }),
  );
}
/* the shelf: reads one thing, changes it and puts it back in one go, so nobody can slip in between */
function kvChange(store, key, change) {
  return idb().then(
    (d) =>
      new Promise((res) => {
        if (!d) {
          res(null);
          return;
        }
        try {
          const tx = d.transaction(store, "readwrite"),
            shelf = tx.objectStore(store),
            q = shelf.get(key);
          let v = null;
          q.onsuccess = () => {
            v = change(q.result);
            shelf.put(v, key);
          };
          tx.oncomplete = () => res(v);
          tx.onerror = () => res(null);
          tx.onabort = () => res(null);
        } catch (e) {
          res(null);
        }
      }),
  );
}
/* the shelf: throws one thing away */
function kvDel(store, key) {
  return idb().then(
    (d) =>
      new Promise((res) => {
        if (!d) {
          res(false);
          return;
        }
        try {
          const tx = d.transaction(store, "readwrite");
          tx.objectStore(store).delete(key);
          tx.oncomplete = () => res(true);
          tx.onerror = () => res(false);
          tx.onabort = () => res(false);
        } catch (e) {
          res(false);
        }
      }),
  );
}
/* the shelf: lists what is on it */
function kvKeys(store) {
  return idb().then(
    (d) =>
      new Promise((res) => {
        if (!d) {
          res([]);
          return;
        }
        try {
          const q = d.transaction(store, "readonly").objectStore(store).getAllKeys();
          q.onsuccess = () => res(q.result || []);
          q.onerror = () => res([]);
        } catch (e) {
          res([]);
        }
      }),
  );
}
/* which sounds are already on the shelf, for the dots in the picker before anything is decoded */
const KEPT = new Set();

/* start.js calls this: asks the browser to keep what is on the shelf, and reads which sounds are there */
function wireShelf() {
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  } catch (e) {}
  kvKeys("packs").then((ks) => {
    ks.forEach((k) => KEPT.add(k));
  });
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("shelf", "1.3.1c");
