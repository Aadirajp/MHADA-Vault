import { openDB } from 'idb';

const DB_NAME = 'mhada-vault-db';
const DB_VERSION = 1;

const STORES = {
  MLAS: 'mlas',
  WORKS: 'works',
  DOCUMENTS: 'documents',
  BLOBS: 'blobs',
  META: 'meta',
};

let dbPromise = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORES.MLAS)) {
          const mlaStore = db.createObjectStore(STORES.MLAS, { keyPath: 'id' });
          mlaStore.createIndex('name', 'name');
          mlaStore.createIndex('driveId', 'driveId');
        }
        if (!db.objectStoreNames.contains(STORES.WORKS)) {
          const workStore = db.createObjectStore(STORES.WORKS, { keyPath: 'id' });
          workStore.createIndex('mlaId', 'mlaId');
          workStore.createIndex('workId', 'workId');
          workStore.createIndex('driveId', 'driveId');
        }
        if (!db.objectStoreNames.contains(STORES.DOCUMENTS)) {
          const docStore = db.createObjectStore(STORES.DOCUMENTS, { keyPath: 'id' });
          docStore.createIndex('workDbId', 'workDbId');
          docStore.createIndex('category', 'category');
          docStore.createIndex('driveId', 'driveId');
        }
        if (!db.objectStoreNames.contains(STORES.BLOBS)) {
          db.createObjectStore(STORES.BLOBS, { keyPath: 'docId' });
        }
        if (!db.objectStoreNames.contains(STORES.META)) {
          db.createObjectStore(STORES.META, { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

// --- Metadata helpers ---
export async function getMeta(key) {
  const db = await getDb();
  const record = await db.get(STORES.META, key);
  return record ? record.value : null;
}

export async function setMeta(key, value) {
  const db = await getDb();
  await db.put(STORES.META, { key, value });
}

// --- MLA CRUD ---
export async function listMlas() {
  const db = await getDb();
  const items = await db.getAll(STORES.MLAS);
  return items.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

export async function saveMla(mla) {
  const db = await getDb();
  await db.put(STORES.MLAS, mla);
  return mla;
}

export async function getMlaByDriveId(driveId) {
  if (!driveId) return null;
  const db = await getDb();
  return (await db.getFromIndex(STORES.MLAS, 'driveId', driveId)) || null;
}

export async function deleteMlaCascade(mlaId) {
  const db = await getDb();
  const works = await db.getAllFromIndex(STORES.WORKS, 'mlaId', mlaId);
  const tx = db.transaction([STORES.MLAS, STORES.WORKS, STORES.DOCUMENTS, STORES.BLOBS], 'readwrite');
  for (const work of works) {
    const docs = await tx.objectStore(STORES.DOCUMENTS).index('workDbId').getAll(work.id);
    for (const doc of docs) {
      await tx.objectStore(STORES.BLOBS).delete(doc.id);
      await tx.objectStore(STORES.DOCUMENTS).delete(doc.id);
    }
    await tx.objectStore(STORES.WORKS).delete(work.id);
  }
  await tx.objectStore(STORES.MLAS).delete(mlaId);
  await tx.done;
}

// --- Work CRUD ---
export async function listAllWorks() {
  const db = await getDb();
  return db.getAll(STORES.WORKS);
}

export async function listWorksByMla(mlaId) {
  const db = await getDb();
  const items = await db.getAllFromIndex(STORES.WORKS, 'mlaId', mlaId);
  return items.sort((a, b) => (a.workId || '').localeCompare(b.workId || '', undefined, { numeric: true }));
}

export async function saveWork(work) {
  const db = await getDb();
  await db.put(STORES.WORKS, work);
  return work;
}

export async function getWorkByDriveId(driveId) {
  if (!driveId) return null;
  const db = await getDb();
  return (await db.getFromIndex(STORES.WORKS, 'driveId', driveId)) || null;
}

export async function deleteWorkCascade(workDbId) {
  const db = await getDb();
  const docs = await db.getAllFromIndex(STORES.DOCUMENTS, 'workDbId', workDbId);
  const tx = db.transaction([STORES.WORKS, STORES.DOCUMENTS, STORES.BLOBS], 'readwrite');
  for (const doc of docs) {
    await tx.objectStore(STORES.BLOBS).delete(doc.id);
    await tx.objectStore(STORES.DOCUMENTS).delete(doc.id);
  }
  await tx.objectStore(STORES.WORKS).delete(workDbId);
  await tx.done;
}

// --- Document & Blob CRUD ---
export async function listAllDocuments() {
  const db = await getDb();
  return db.getAll(STORES.DOCUMENTS);
}

export async function listDocumentsByWork(workDbId) {
  const db = await getDb();
  const items = await db.getAllFromIndex(STORES.DOCUMENTS, 'workDbId', workDbId);
  return items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export async function saveDocument(doc, blob = null) {
  const db = await getDb();
  const tx = db.transaction([STORES.DOCUMENTS, STORES.BLOBS], 'readwrite');
  await tx.objectStore(STORES.DOCUMENTS).put(doc);
  if (blob) {
    await tx.objectStore(STORES.BLOBS).put({
      docId: doc.id,
      blob,
      mimeType: doc.mimeType || blob.type || 'application/octet-stream',
      cachedAt: Date.now(),
    });
  }
  await tx.done;
  return doc;
}

export async function getDocumentByDriveId(driveId) {
  if (!driveId) return null;
  const db = await getDb();
  return (await db.getFromIndex(STORES.DOCUMENTS, 'driveId', driveId)) || null;
}

export async function getDocumentBlob(docId) {
  const db = await getDb();
  const record = await db.get(STORES.BLOBS, docId);
  return record ? record.blob : null;
}

export async function cacheDocumentBlob(docId, blob, mimeType) {
  const db = await getDb();
  await db.put(STORES.BLOBS, {
    docId,
    blob,
    mimeType: mimeType || blob.type || 'application/octet-stream',
    cachedAt: Date.now(),
  });
}

export async function hasCachedBlob(docId) {
  const db = await getDb();
  const key = await db.getKey(STORES.BLOBS, docId);
  return Boolean(key);
}

export async function deleteDocument(docId) {
  const db = await getDb();
  const tx = db.transaction([STORES.DOCUMENTS, STORES.BLOBS], 'readwrite');
  await tx.objectStore(STORES.DOCUMENTS).delete(docId);
  await tx.objectStore(STORES.BLOBS).delete(docId);
  await tx.done;
}

export async function getVaultCounts() {
  const db = await getDb();
  const [works, docs] = await Promise.all([
    db.getAll(STORES.WORKS),
    db.getAll(STORES.DOCUMENTS),
  ]);
  const worksByMla = {};
  for (const work of works) {
    worksByMla[work.mlaId] = (worksByMla[work.mlaId] || 0) + 1;
  }
  const docsByWork = {};
  for (const doc of docs) {
    docsByWork[doc.workDbId] = (docsByWork[doc.workDbId] || 0) + 1;
  }
  return { worksByMla, docsByWork };
}

export async function clearAllVaultData() {
  const db = await getDb();
  const tx = db.transaction(
    [STORES.MLAS, STORES.WORKS, STORES.DOCUMENTS, STORES.BLOBS, STORES.META],
    'readwrite'
  );
  await Promise.all([
    tx.objectStore(STORES.MLAS).clear(),
    tx.objectStore(STORES.WORKS).clear(),
    tx.objectStore(STORES.DOCUMENTS).clear(),
    tx.objectStore(STORES.BLOBS).clear(),
    tx.objectStore(STORES.META).clear(),
  ]);
  await tx.done;
}
