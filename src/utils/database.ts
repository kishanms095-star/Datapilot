import type {
  LoginEvent,
  StoredDatasetRecord,
  UserAccount,
} from '../types';

const DB_NAME = 'datapilot_db_v1';
const DB_VERSION = 1;

const STORE_USERS = 'users';
const STORE_LOGIN_EVENTS = 'loginEvents';
const STORE_DATASETS = 'datasets';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_USERS)) {
        const userStore = db.createObjectStore(STORE_USERS, { keyPath: 'id' });
        userStore.createIndex('email', 'email', { unique: true });
      }

      if (!db.objectStoreNames.contains(STORE_LOGIN_EVENTS)) {
        const eventStore = db.createObjectStore(STORE_LOGIN_EVENTS, { keyPath: 'id' });
        eventStore.createIndex('timestamp', 'timestamp', { unique: false });
        eventStore.createIndex('email', 'email', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORE_DATASETS)) {
        const dsStore = db.createObjectStore(STORE_DATASETS, { keyPath: 'id' });
        dsStore.createIndex('ownerId', 'ownerId', { unique: false });
        dsStore.createIndex('uploadedAt', 'uploadedAt', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open local IndexedDB database.'));
    };
  });

  return dbPromise;
}

function wrapRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB operation failed.'));
  });
}

// ─── Users ───────────────────────────────────────────────────────────────────

export async function getAllUsers(): Promise<UserAccount[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_USERS, 'readonly');
  return wrapRequest(tx.objectStore(STORE_USERS).getAll());
}

export async function getUserByEmail(email: string): Promise<UserAccount | undefined> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_USERS, 'readonly');
  const index = tx.objectStore(STORE_USERS).index('email');
  return wrapRequest(index.get(email.trim().toLowerCase()));
}

export async function getUserById(id: string): Promise<UserAccount | undefined> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_USERS, 'readonly');
  return wrapRequest(tx.objectStore(STORE_USERS).get(id));
}

export async function saveUser(user: UserAccount): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_USERS, 'readwrite');
  await wrapRequest(tx.objectStore(STORE_USERS).put(user));
}

// ─── Login Events ────────────────────────────────────────────────────────────

export async function addLoginEvent(event: LoginEvent): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_LOGIN_EVENTS, 'readwrite');
  await wrapRequest(tx.objectStore(STORE_LOGIN_EVENTS).put(event));
}

export async function getAllLoginEvents(): Promise<LoginEvent[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_LOGIN_EVENTS, 'readonly');
  const events = await wrapRequest(tx.objectStore(STORE_LOGIN_EVENTS).getAll());
  return events.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export async function clearLoginEvents(): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_LOGIN_EVENTS, 'readwrite');
  await wrapRequest(tx.objectStore(STORE_LOGIN_EVENTS).clear());
}

// ─── Stored Datasets ─────────────────────────────────────────────────────────

export async function saveStoredDataset(record: StoredDatasetRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_DATASETS, 'readwrite');
  await wrapRequest(tx.objectStore(STORE_DATASETS).put(record));
}

export async function getStoredDatasetsByOwner(ownerId: string): Promise<StoredDatasetRecord[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_DATASETS, 'readonly');
  const index = tx.objectStore(STORE_DATASETS).index('ownerId');
  const records = await wrapRequest(index.getAll(ownerId));
  return records.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getAllStoredDatasets(): Promise<StoredDatasetRecord[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_DATASETS, 'readonly');
  const records = await wrapRequest(tx.objectStore(STORE_DATASETS).getAll());
  return records.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function deleteStoredDataset(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_DATASETS, 'readwrite');
  await wrapRequest(tx.objectStore(STORE_DATASETS).delete(id));
}
