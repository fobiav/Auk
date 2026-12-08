/* Фон (картинка или видео) хранится в IndexedDB: в localStorage он не помещается. */
(function () {
  const DB = 'suna-auction-bg', STORE = 'files';
  function open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function put(blob) {
    const db = await open();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(blob, 'bg');
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }
  async function get() {
    const db = await open();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE, 'readonly');
      const r = tx.objectStore(STORE).get('bg');
      r.onsuccess = () => res(r.result || null);
      r.onerror = () => rej(r.error);
    });
  }
  async function clear() {
    const db = await open();
    return new Promise((res) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete('bg');
      tx.oncomplete = () => res();
    });
  }
  window.BgStore = { put, get, clear };
})();
