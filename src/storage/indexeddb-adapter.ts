export const DEFAULT_DB_NAME = 'semestra-db';
export const DB_VERSION = 1;

export const STORE_META = 'meta';
export const STORE_SEMESTRES = 'semestres';
export const STORE_MATERIAS = 'materias';

export interface IndexedDbOptions {
  indexedDB?: IDBFactory;
  dbName?: string;
}

function getFactory(customFactory?: IDBFactory): IDBFactory {
  if (customFactory) return customFactory;
  if (typeof globalThis !== 'undefined' && 'indexedDB' in globalThis && globalThis.indexedDB) {
    return globalThis.indexedDB;
  }
  throw new Error('IndexedDB não está disponível neste ambiente.');
}

export function openSemestraDatabase(options?: IndexedDbOptions): Promise<IDBDatabase> {
  const factory = getFactory(options?.indexedDB);
  const dbName = options?.dbName ?? DEFAULT_DB_NAME;

  return new Promise((resolve, reject) => {
    const request = factory.open(dbName, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_SEMESTRES)) {
        db.createObjectStore(STORE_SEMESTRES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_MATERIAS)) {
        const materiasStore = db.createObjectStore(STORE_MATERIAS, { keyPath: 'id' });
        materiasStore.createIndex('by_semestre', 'semestreId', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Falha ao abrir IndexedDB.'));
  });
}

export function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Erro em operação IndexedDB.'));
  });
}

export function transactionComplete(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Erro em transação IndexedDB.'));
    tx.onabort = () => reject(tx.error ?? new Error('Transação IndexedDB abortada.'));
  });
}
