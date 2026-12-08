import { gerarMatrizCurricularAutomatica } from '@/domain/matriz-migration';
import { Curso, Materia, MatrizCurricular, Semestre } from '@/domain/types';

export const DEFAULT_DB_NAME = 'semestra-db';
export const DB_VERSION = 2;

export const STORE_META = 'meta';
export const STORE_SEMESTRES = 'semestres';
export const STORE_MATERIAS = 'materias';
export const STORE_ATIVIDADES = 'atividades_complementares';

export interface IndexedDbOptions {
  indexedDB?: IDBFactory;
  dbName?: string;
}

interface MetaRecord<T = unknown> {
  key: string;
  value: T;
}

function getFactory(customFactory?: IDBFactory): IDBFactory {
  if (customFactory) return customFactory;
  if (typeof globalThis !== 'undefined' && 'indexedDB' in globalThis && globalThis.indexedDB) {
    return globalThis.indexedDB;
  }
  throw new Error('IndexedDB não está disponível neste ambiente.');
}

function migrarV1ParaV2NaTransacao(tx: IDBTransaction): void {
  const metaStore = tx.objectStore(STORE_META);
  const semestresStore = tx.objectStore(STORE_SEMESTRES);
  const materiasStore = tx.objectStore(STORE_MATERIAS);

  const cursoReq = metaStore.get('curso') as IDBRequest<MetaRecord<Partial<Curso>> | undefined>;
  cursoReq.onsuccess = () => {
    const cursoRecord = cursoReq.result;
    if (cursoRecord?.value) {
      const metaAtual = cursoRecord.value.metaHorasComplementares;
      if (typeof metaAtual !== 'number' || !Number.isFinite(metaAtual) || metaAtual < 0) {
        metaStore.put({
          key: 'curso',
          value: {
            ...cursoRecord.value,
            metaHorasComplementares: 0,
          },
        });
      }
    }
  };

  const matrizReq = metaStore.get('matrizCurricular') as IDBRequest<
    MetaRecord<MatrizCurricular> | undefined
  >;
  matrizReq.onsuccess = () => {
    if (matrizReq.result?.value) return;

    const semestresReq = semestresStore.getAll() as IDBRequest<Semestre[]>;
    semestresReq.onsuccess = () => {
      const semestres = semestresReq.result ?? [];
      const materiasReq = materiasStore.getAll() as IDBRequest<Materia[]>;
      materiasReq.onsuccess = () => {
        const materias = materiasReq.result ?? [];
        const { matrizCurricular, materias: materiasVinculadas } = gerarMatrizCurricularAutomatica(
          semestres,
          materias,
        );
        if (!matrizCurricular) return;

        metaStore.put({ key: 'matrizCurricular', value: matrizCurricular });
        for (const materia of materiasVinculadas) {
          materiasStore.put(materia);
        }
      };
    };
  };
}

export function openSemestraDatabase(options?: IndexedDbOptions): Promise<IDBDatabase> {
  const factory = getFactory(options?.indexedDB);
  const dbName = options?.dbName ?? DEFAULT_DB_NAME;

  return new Promise((resolve, reject) => {
    const request = factory.open(dbName, DB_VERSION);

    request.onupgradeneeded = (event) => {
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
      if (!db.objectStoreNames.contains(STORE_ATIVIDADES)) {
        db.createObjectStore(STORE_ATIVIDADES, { keyPath: 'id' });
      }

      if (event.oldVersion > 0 && event.oldVersion < 2 && request.transaction) {
        migrarV1ParaV2NaTransacao(request.transaction);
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
