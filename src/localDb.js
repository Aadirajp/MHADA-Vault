import { openDB } from 'idb';

const DB_NAME = 'mhada-vault-db';
const DB_VERSION = 2;

const STORES = {
  MLAS: 'mlas',
  WORKS: 'works',
  DOCUMENTS: 'documents',
  BLOBS: 'blobs',
  META: 'meta',
  PENDING_UPLOADS: 'pendingUploads',
};

let dbPromise = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        // v1 stores (preserved safely across upgrades)
        if (oldVersion < 1) {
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
        }

        // v2 migration: add offline upload queue store without touching existing records
        if (oldVersion < 2) {
          if (!db.objectStoreNames.contains(STORES.PENDING_UPLOADS)) {
            const pendingStore = db.createObjectStore(STORES.PENDING_UPLOADS, {
              keyPath: 'id',
            });
            pendingStore.createIndex('type', 'type');
            pendingStore.createIndex('entityId', 'entityId');
            pendingStore.createIndex('createdAt', 'createdAt');
          }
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

export async function getMlaById(id) {
  if (!id) return null;
  const db = await getDb();
  return (await db.get(STORES.MLAS, id)) || null;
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
  const workIds = new Set(works.map((w) => w.id));
  const docIds = new Set();
  const tx = db.transaction(
    [STORES.MLAS, STORES.WORKS, STORES.DOCUMENTS, STORES.BLOBS, STORES.PENDING_UPLOADS],
    'readwrite'
  );
  for (const work of works) {
    const docs = await tx.objectStore(STORES.DOCUMENTS).index('workDbId').getAll(work.id);
    for (const doc of docs) {
      docIds.add(doc.id);
      await tx.objectStore(STORES.BLOBS).delete(doc.id);
      await tx.objectStore(STORES.DOCUMENTS).delete(doc.id);
    }
    await tx.objectStore(STORES.WORKS).delete(work.id);
  }
  await tx.objectStore(STORES.MLAS).delete(mlaId);
  const pending = await tx.objectStore(STORES.PENDING_UPLOADS).getAll();
  for (const item of pending) {
    if (item.entityId === mlaId || workIds.has(item.entityId) || docIds.has(item.entityId)) {
      await tx.objectStore(STORES.PENDING_UPLOADS).delete(item.id);
    }
  }
  await tx.done;
}

// --- Work CRUD ---
export async function listAllWorks() {
  const db = await getDb();
  return db.getAll(STORES.WORKS);
}

export async function getWorkById(id) {
  if (!id) return null;
  const db = await getDb();
  return (await db.get(STORES.WORKS, id)) || null;
}

export async function listWorksByMla(mlaId) {
  const db = await getDb();
  const items = await db.getAllFromIndex(STORES.WORKS, 'mlaId', mlaId);
  return items.sort((a, b) =>
    (a.workId || '').localeCompare(b.workId || '', undefined, { numeric: true })
  );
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
  const docIds = new Set(docs.map((d) => d.id));
  const tx = db.transaction(
    [STORES.WORKS, STORES.DOCUMENTS, STORES.BLOBS, STORES.PENDING_UPLOADS],
    'readwrite'
  );
  for (const doc of docs) {
    await tx.objectStore(STORES.BLOBS).delete(doc.id);
    await tx.objectStore(STORES.DOCUMENTS).delete(doc.id);
  }
  await tx.objectStore(STORES.WORKS).delete(workDbId);
  const pending = await tx.objectStore(STORES.PENDING_UPLOADS).getAll();
  for (const item of pending) {
    if (item.entityId === workDbId || docIds.has(item.entityId)) {
      await tx.objectStore(STORES.PENDING_UPLOADS).delete(item.id);
    }
  }
  await tx.done;
}

// --- Document & Blob CRUD ---
export async function listAllDocuments() {
  const db = await getDb();
  return db.getAll(STORES.DOCUMENTS);
}

export async function getDocumentById(id) {
  if (!id) return null;
  const db = await getDb();
  return (await db.get(STORES.DOCUMENTS, id)) || null;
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

export async function updateDocumentStageTag(docId, stageTag) {
  const db = await getDb();
  const existing = await db.get(STORES.DOCUMENTS, docId);
  if (!existing) return null;
  const updated = {
    ...existing,
    stageTag: stageTag || '',
    updatedAt: Date.now(),
  };
  await db.put(STORES.DOCUMENTS, updated);
  return updated;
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
  const tx = db.transaction([STORES.DOCUMENTS, STORES.BLOBS, STORES.PENDING_UPLOADS], 'readwrite');
  await tx.objectStore(STORES.DOCUMENTS).delete(docId);
  await tx.objectStore(STORES.BLOBS).delete(docId);
  const pending = await tx.objectStore(STORES.PENDING_UPLOADS).getAll();
  for (const item of pending) {
    if (item.entityId === docId) {
      await tx.objectStore(STORES.PENDING_UPLOADS).delete(item.id);
    }
  }
  await tx.done;
}

// --- Pending Offline Upload Queue ---
export async function enqueuePendingUpload(item) {
  const db = await getDb();
  await db.put(STORES.PENDING_UPLOADS, item);
  return item;
}

export async function listPendingUploads() {
  const db = await getDb();
  const items = await db.getAll(STORES.PENDING_UPLOADS);
  return items.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

export async function removePendingUpload(id) {
  const db = await getDb();
  await db.delete(STORES.PENDING_UPLOADS, id);
}

export async function removePendingUploadsByEntity(entityId, types = null) {
  const db = await getDb();
  const items = await db.getAllFromIndex(STORES.PENDING_UPLOADS, 'entityId', entityId);
  const tx = db.transaction(STORES.PENDING_UPLOADS, 'readwrite');
  for (const item of items) {
    if (!types || types.includes(item.type)) {
      await tx.store.delete(item.id);
    }
  }
  await tx.done;
}

export async function getPendingCount() {
  const db = await getDb();
  return db.count(STORES.PENDING_UPLOADS);
}

export async function getVaultCounts() {
  const db = await getDb();
  const [works, docs, pendingCount] = await Promise.all([
    db.getAll(STORES.WORKS),
    db.getAll(STORES.DOCUMENTS),
    db.count(STORES.PENDING_UPLOADS),
  ]);
  const worksByMla = {};
  for (const work of works) {
    worksByMla[work.mlaId] = (worksByMla[work.mlaId] || 0) + 1;
  }
  const docsByWork = {};
  for (const doc of docs) {
    docsByWork[doc.workDbId] = (docsByWork[doc.workDbId] || 0) + 1;
  }
  return { worksByMla, docsByWork, pendingCount };
}

export async function getGlobalSearchIndex() {
  const db = await getDb();
  const [mlas, works, docs] = await Promise.all([
    db.getAll(STORES.MLAS),
    db.getAll(STORES.WORKS),
    db.getAll(STORES.DOCUMENTS),
  ]);
  return { mlas, works, docs };
}

export async function clearAllVaultData() {
  const db = await getDb();
  const tx = db.transaction(
    [STORES.MLAS, STORES.WORKS, STORES.DOCUMENTS, STORES.BLOBS, STORES.META, STORES.PENDING_UPLOADS],
    'readwrite'
  );
  await Promise.all([
    tx.objectStore(STORES.MLAS).clear(),
    tx.objectStore(STORES.WORKS).clear(),
    tx.objectStore(STORES.DOCUMENTS).clear(),
    tx.objectStore(STORES.BLOBS).clear(),
    tx.objectStore(STORES.META).clear(),
    tx.objectStore(STORES.PENDING_UPLOADS).clear(),
  ]);
  await tx.done;
}
