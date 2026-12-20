const DB_NAME = 'iswachh-offline-db';
const DB_VERSION = 1;
const STORE_NAME = 'pending_checkins';

function openOfflineDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'local_id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function enqueueCheckin(payload) {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.add({
      ...payload,
      queued_at: new Date().toISOString(),
    });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getPendingCheckins() {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function removePendingCheckin(localId) {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(localId);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function syncPendingCheckins() {
  const items = await getPendingCheckins();
  let synced = 0;
  let failed = 0;

  for (const item of items) {
    try {
      const formData = new FormData();
      formData.append('zone_code', item.zone_code);
      formData.append('worker_id', String(item.worker_id));
      if (item.supervisor_id) formData.append('supervisor_id', String(item.supervisor_id));
      formData.append('capture_mode', item.capture_mode || 'qr_photo');
      formData.append('is_offline_synced', 'true');
      formData.append('cleaned_at', item.cleaned_at);
      if (item.photoBlob) {
        formData.append('photo', item.photoBlob, item.photoName || 'offline-proof.jpg');
      }

      const res = await fetch('/api/checkins', { method: 'POST', body: formData });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await removePendingCheckin(item.local_id);
      synced += 1;
    } catch (_err) {
      failed += 1;
    }
  }

  return { total: items.length, synced, failed };
}

window.OfflineQueue = {
  enqueueCheckin,
  getPendingCheckins,
  syncPendingCheckins,
};
