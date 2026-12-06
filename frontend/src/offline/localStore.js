// Local Storage (IndexedDB): keeps results and cached content on the device.
const DB_NAME = 'ppdk-offline';
const DB_VERSION = 1;
let dbPromise;

// Open the database once and reuse it.
function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      // Runs the first time: create the two stores.
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore('results', { keyPath: 'id' });
        db.createObjectStore('cache', { keyPath: 'key' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return dbPromise;
}

// Helper: run one operation on one store and wait for the answer.
async function run(storeName, mode, action) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const store = db.transaction(storeName, mode).objectStore(storeName);
    const request = action(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export const put = (storeName, value) => run(storeName, 'readwrite', (s) => s.put(value));
export const get = (storeName, key) => run(storeName, 'readonly', (s) => s.get(key));
export const getAll = (storeName) => run(storeName, 'readonly', (s) => s.getAll());
export const remove = (storeName, key) => run(storeName, 'readwrite', (s) => s.delete(key));